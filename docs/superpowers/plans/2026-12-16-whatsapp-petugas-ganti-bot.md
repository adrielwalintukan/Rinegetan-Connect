# WhatsApp ke Petugas dan Ganti Nomor Bot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Petugas jadwal ibadah/kegiatan menerima WhatsApp pribadi saat "Kirim ke grup"; kegiatan bisa dikirim ke grup; Superadmin bisa mengganti nomor bot dari tab WhatsApp.

**Architecture:** Tabel staf-saja `kontak_petugas` (satu baris per orang, sumber ibadah *atau* kegiatan) disimpan lewat RPC transaksional dan route sendiri setelah form disimpan. `group-post` diperluas ke `events` dan mengirim pesan pribadi per nomor setelah grup terkirim. Ganti nomor memakai API sesi WAHA lewat route server; QR diproksikan sebagai gambar. Nomor dihapus otomatis oleh cron Vercel harian.

**Tech Stack:** Next.js 16 App Router (TS/`.mjs`), Supabase Postgres + RLS (`private.has_permission`), pgTAP, `node:test`, WAHA GOWS.

**Spec:** `docs/superpowers/specs/2026-12-16-whatsapp-petugas-ganti-bot-design.md`

## Global Constraints

- Tanpa atribusi AI di commit/PR. Tidak push. Jangan `git stash`, `git reset --hard`, `git checkout -- <file>`, `git clean`. Jangan sentuh `remotion/` dan `.superpowers/`.
- Nomor tidak pernah ke anon/publik dan tidak ke komponen publik; tampilan staf/log/audit memakai `***` + 4 digit terakhir.
- Policy baru memakai `private.has_permission(...)`, **tidak pernah** `private.is_admin()` / `is_editor_or_admin()` (tes RBAC menolaknya).
- Hak: kontak ibadah = `ibadah.kelola`, kontak kegiatan = `konten.kelola`; ganti nomor bot dan "Kirim ulang" = `hak_akses.kelola`.
- Nomor dinormalisasi dengan `normalizePhone()` (`frontend/src/lib/whatsapp/messages.mjs`) ke `628…@c.us`; format DB `^62[0-9]{8,13}@c\.us$`.
- Teks pembuka pesan petugas persis: `Shalom, <nama>. Anda bertugas sebagai *<peran>* pada <ibadah|kegiatan> ini.` lalu baris kosong lalu teks grup yang sama. Beberapa peran digabung `, ` dalam satu pesan.
- Catatan di samping kolom nomor persis: `Pastikan petugas setuju dihubungi lewat WhatsApp. Nomor dihapus otomatis 7 hari setelah acara.`
- Retensi: baris kontak dihapus bila `(service_date atau tanggal WITA ends_at) + 7 hari < hari ini (Asia/Makassar)`.
- Urutan kirim: grup dulu; bila grup gagal, pesan pribadi **tidak** dikirim.
- pgTAP di Windows: dari `frontend/`, `DOCKER_HOST=npipe:////./pipe/docker_engine npm run supabase -- db reset > /dev/null 2>&1` lalu `... npm run supabase -- test db`. Output reset selalu dibuang (mencetak kunci lokal).

## Review Focus

1. Nomor petugas tanpa format valid (`0812-xxx`, spasi, `+62`) → tersimpan ternormalisasi; nomor rumah/sampah → 400 dengan "Nomor WhatsApp tidak valid." (Task 3)
2. Satu nomor di dua peran pada satu ibadah → satu pesan berisi kedua peran; dua nomor berbeda bernama sama → dua pesan. (Task 2, Task 4)
3. Grup gagal terkirim (WAHA mati) → 502, tidak ada pesan pribadi, tidak ada baris `petugas` (Task 4)
4. Staf hanya `ibadah.lihat` membaca `kontak_petugas` → 0 baris; anon → ditolak. (Task 1)
5. Ganti nomor saat WAHA tidak terjangkau → pesan jelas, grup tersimpan tidak dihapus. (Task 6)

---

### Task 1: Migration dan pgTAP

**Files:**
- Create: `supabase/migrations/20261216000000_p7_005_whatsapp_petugas.sql` (pakai versi lebih baru bila sudah terpakai; cek `ls supabase/migrations`)
- Create: `supabase/tests/p7_005_whatsapp_petugas.test.sql`

**Interfaces:**
- Produces: tabel `public.kontak_petugas(id uuid, worship_service_id uuid null fk cascade, event_id uuid null fk cascade, role text, name text, phone text, position int, created_at, updated_at)`; check tepat satu sumber; unique `(coalesce sumber), role, name`.
- Produces: `public.save_kontak_petugas(p_source_table text, p_source_id uuid, p_contacts jsonb) returns setof public.kontak_petugas` (SECURITY INVOKER, jadi RLS berlaku): `p_contacts` = `[{role, name, phone, position}]` dengan phone sudah ternormalisasi; perbarui baris yang (role,name) sama (id tetap), hapus yang hilang, sisipkan yang baru. `p_source_table in ('worship_services','events')`, lainnya `22023`.
- Produces: `public.purge_expired_kontak_petugas() returns integer` SECURITY DEFINER, execute hanya `service_role`.
- Produces: `whatsapp_messages.kind` menerima `'petugas'`; `source_table` menerima `'events'`; kolom baru `contact_id uuid references kontak_petugas(id) on delete set null`.
- Produces: `whatsapp_settings.group_bot_id text` (nullable): `me.id` bot saat grup dipilih.

- [ ] **Step 1: Tulis pgTAP yang gagal**, minimal:
  - `has_table('public','kontak_petugas')`, check satu-sumber menolak dua-duanya null dan dua-duanya terisi;
  - phone `0812…` ditolak, `62812…@c.us` diterima;
  - sebagai pengguna `ibadah.kelola`: insert/select kontak ibadah lolos, kontak kegiatan 0 baris;
  - sebagai pengguna hanya `ibadah.lihat`: select 0 baris; anon: `throws_ok`/0 baris;
  - `save_kontak_petugas`: panggilan kedua dengan (role,name) sama mempertahankan `id`, menghapus yang tidak dikirim;
  - audit: `audit_logs.changes->>'phone'` = `***` + 4 digit terakhir;
  - purge: ibadah `service_date = current_date - 8` terhapus, `- 6` tetap, kegiatan `ends_at` 8 hari lalu terhapus; `authenticated` tidak bisa execute purge;
  - `whatsapp_messages` menerima `kind='petugas', source_table='events'`; staf `ibadah.lihat` tidak bisa membaca baris `petugas`.
  Ikuti gaya fixture pengguna/peran di `supabase/tests/p7_003_whatsapp.test.sql`.
- [ ] **Step 2:** jalankan pgTAP (Global Constraints) → FAIL (tabel belum ada).
- [ ] **Step 3: Tulis migration.** Audit memperluas `private.record_whatsapp_audit()` (`create or replace`) dengan cabang `kontak_petugas` (title = name, phone tersamar, role). RLS `for all` dengan `using/with check`: `(worship_service_id is not null and has_permission('ibadah.kelola')) or (event_id is not null and has_permission('konten.kelola'))`. Grant `select, insert, update, delete` ke `authenticated`, tidak ke `anon`. Ganti check `whatsapp_messages_kind_check` dan `whatsapp_messages_source_table_check` (drop + add). Policy select `whatsapp_messages` tidak diubah (baris `petugas` sudah hanya untuk `hak_akses.kelola`).
- [ ] **Step 4:** pgTAP → semua PASS (termasuk tes lama).
- [ ] **Step 5: Commit** `feat(whatsapp): tabel kontak petugas, RPC simpan, dan pembersihan 7 hari`.

### Task 2: Teks pesan, pengelompokan nomor, klien WAHA sesi

**Files:**
- Modify: `frontend/src/lib/whatsapp/messages.mjs`, `frontend/src/lib/whatsapp/client.mjs` (+ `.ts` re-export bila ada pola itu)
- Create: `frontend/src/lib/whatsapp/petugas.mjs` (+ `petugas.ts` re-export mengikuti pola `notify.ts`)
- Test: `frontend/tests/p7-007-whatsapp-petugas-lib.test.mjs`

**Interfaces:**
- Produces: `eventGroupText(event: {title, slug, starts_at, ends_at, all_day, venue, summary}): string` → `*<judul>*`, baris tanggal/jam WITA (format `id-ID`, zona `Asia/Makassar`, mis. `Sabtu, 20 Desember 2026, 18.30 WITA`; `all_day` tanpa jam), `Tempat: <venue>`, baris kosong, ringkasan (escapeWa, maks 1000 dengan `…`), baris kosong, `https://gmahkrinegetan.web.id/kegiatan/<slug>`.
- Produces: `petugasText({ name, roles: string[], kind: "ibadah"|"kegiatan", groupText }): string` (teks persis di Global Constraints; name/roles di-escapeWa).
- Produces: `parseContacts(input: unknown): {role,name,phone,position}[]` → validasi array ≤ 40, role 1–80, name 1–120 (trim), phone kosong = baris diabaikan, phone diisi → `normalizePhone`; melempar `PublicInputError` dengan pesan normalizePhone.
- Produces: `groupByPhone(contacts: {id,name,role,phone}[]): {phone, name, roles: string[], contactIds: string[]}[]` (nama dari kontak pertama; urutan stabil).
- Produces di klien WAHA: `logout(): Promise<void>` (`POST /api/sessions/{s}/logout`), `start(): Promise<void>` (`POST /api/sessions/{s}/start`), `qrImage(): Promise<{ mimetype: string, data: Buffer }>` (`GET /api/{s}/auth/qr?format=image`, minta biner, bukan JSON).

- [ ] **Step 0: Verifikasi path WAHA.** WAHA lokal di `http://127.0.0.1:3100` (kunci di `ops/whatsapp/waha.env`, jangan dicetak). Baca `/-json` (Swagger) dan pastikan ketiga path dan metode di atas ada untuk versi terpasang; bila berbeda, pakai yang ada di Swagger dan catat di laporan. Bila WAHA tidak berjalan, pakai path di atas dan laporkan sebagai belum terverifikasi.
- [ ] **Step 1: Tes gagal:**
  - `eventGroupText` memuat judul tebal, `Tempat: Gereja`, tautan `/kegiatan/kkr-desember`, dan ringkasan 1200 karakter terpotong berakhiran `…`;
  - `petugasText({name:"Adriel", roles:["Renungan","Doa"], kind:"ibadah", groupText:"X"})` === `"Shalom, Adriel. Anda bertugas sebagai *Renungan, Doa* pada ibadah ini.\n\nX"`; nama `*A*` ter-escape;
  - `parseContacts` menormalisasi `"0812-3456-7890"` → `"6281234567890@c.us"`, mengabaikan phone kosong, menolak `"021555"` dengan "Nomor WhatsApp tidak valid.", menolak 41 baris;
  - `groupByPhone` menggabungkan satu nomor dua peran, memisahkan dua nomor bernama sama;
  - klien: stub `fetchImpl` menerima `POST …/sessions/default/logout`, `POST …/start`; `qrImage` mengembalikan Buffer dan mimetype dari header `content-type`; HTTP 500 → `WahaError`.
- [ ] **Step 2:** `node --test tests/p7-007-whatsapp-petugas-lib.test.mjs` → FAIL.
- [ ] **Step 3:** implementasi. `qrImage` memakai jalur fetch dengan timeout yang sama tetapi membaca `arrayBuffer()`; refactor minimal `call()` bila perlu tanpa mengubah perilaku method lama.
- [ ] **Step 4:** tes baru + `tests/p7-001*.test.mjs` `tests/p7-002*.test.mjs` → PASS.
- [ ] **Step 5: Commit** `feat(whatsapp): teks kegiatan dan petugas, klien sesi WAHA`.

### Task 3: Route kontak dan isian di form Jadwal Ibadah / Kegiatan

**Files:**
- Create: `frontend/src/app/api/staff/whatsapp/petugas/route.ts` (GET `?source_table=&source_id=`, PUT `{source_table, source_id, contacts}`)
- Modify: `frontend/src/components/staff/WorshipServiceDialog.tsx` (kolom nomor per nama petugas), `frontend/src/components/staff/ContentMutationDialog.tsx` (bagian "Penanggung jawab / yang bertugas" untuk `events`)
- Test: `frontend/tests/p7-008-whatsapp-petugas-route.test.mjs`

**Interfaces:**
- Consumes: `parseContacts` (Task 2), RPC `save_kontak_petugas` (Task 1).
- Produces: GET → `{ data: [{id, role, name, phone_masked, phone}] }` (phone lengkap hanya untuk prefill form staf berhak); PUT → `{ data: same }`. Hak: `ibadah.kelola` untuk `worship_services`, `konten.kelola` untuk `events` via `requirePermission` (pola `group-post/route.ts`). Client = client pengguna (RLS berlaku), bukan service role.

- [ ] **Step 1: Tes route gagal** (pola stub `tests/p7-004-whatsapp-admin-routes.test.mjs`): tanpa hak → 403; `source_table` lain → 400; nomor tidak valid → 400 "Nomor WhatsApp tidak valid."; PUT memanggil RPC dengan phone ternormalisasi; GET menyamarkan `phone_masked`.
- [ ] **Step 2:** FAIL. **Step 3:** route. 
- [ ] **Step 4: Form.** Setelah simpan konten berhasil (butuh id baris baru dari respons save), form memanggil PUT kontak. Kolom "No. WhatsApp (opsional)" di samping tiap nama petugas ibadah (kunci = peran + nama); bagian kegiatan berupa daftar baris nama/peran/nomor dengan tombol tambah/hapus. Teks catatan persis dari Global Constraints. Kolom nomor hanya dirender bila pengguna punya hak `kelola` modul itu. Gagal simpan kontak → konten tetap tersimpan, tampilkan error di form agar bisa diulang.
- [ ] **Step 5:** `npm run typecheck && npm run lint` dan tes p7-008, `tests/p6-003-worship-services.test.mjs`, `tests/staff-audit-regression.test.mjs` → PASS.
- [ ] **Step 6: Commit** `feat(whatsapp): isian nomor petugas di jadwal ibadah dan kegiatan`.

### Task 4: Kirim ke grup untuk kegiatan + pesan pribadi petugas

**Files:**
- Modify: `frontend/src/lib/whatsapp/group-post.mjs`, `frontend/src/app/api/staff/whatsapp/group-post/route.ts`, `frontend/src/components/staff/GroupPostDialog.tsx`, `frontend/src/components/staff/ContentTable.tsx` (tombol pada kegiatan Terbit)
- Test: `frontend/tests/p7-006-whatsapp-group-post.test.mjs` (perluas)

**Interfaces:**
- Consumes: `eventGroupText`, `petugasText`, `groupByPhone` (Task 2); tabel kontak (Task 1).
- Produces: `TABLES.events = { columns: "id, title, slug, summary, starts_at, ends_at, all_day, venue, status, cover_asset_id", text: eventGroupText }`; flyer untuk `announcements` **dan** `events` lewat `loadFlyerJpeg`.
- Produces: `groupPostPreview(...)` menambah `petugas: { phone_masked, name, roles: string[], contactIds: string[] }[]` (hanya untuk `worship_services`/`events`).
- Produces: `sendGroupPost(admin, waha, table, id, userId, contactIds?: string[])` → `{ petugas: { sent: number, failed: number } }`. Setelah grup sukses: untuk tiap grup nomor dari `groupByPhone` yang punya minimal satu id di `contactIds`, kirim `petugasText` (kind `ibadah` untuk worship, `kegiatan` untuk events); log `kind:'petugas', source_table, source_id, contact_id:<id pertama>, chat_id:<phone>`; setelah satu `WahaError` status null, sisanya dicatat gagal "WAHA tidak terjangkau" tanpa mencoba (pola `notifyStaff`).
- Route: `GROUP_POST_PERMISSION.events = "konten.kelola"`; POST menerima `contact_ids` (array string, opsional, ≤ 40).

- [ ] **Step 1: Tes gagal:**
  - events: pratinjau memuat tautan `/kegiatan/<slug>`; kegiatan Draft → 409; tanpa `konten.kelola` → 403;
  - petugas: 3 kontak (satu nomor dua peran + satu lain), `contact_ids` semua → 2 `sendText` pribadi setelah 1 kirim grup, teks diawali `Shalom,`;
  - `contact_ids` kosong → hanya grup;
  - grup gagal → 502, 0 pesan pribadi;
  - kegagalan pribadi pertama status null → sisanya dicatat gagal tanpa dipanggil;
  - pratinjau tidak memuat nomor lengkap.
- [ ] **Step 2:** FAIL. **Step 3:** implementasi lib + route.
- [ ] **Step 4: UI.** Dialog: daftar centang "Kirim juga ke petugas" (nama, peran, `***1234`, default tercentang); setelah kirim tampilkan "Terkirim ke grup · n petugas terkirim · m gagal". Tombol "Kirim ke grup" di baris kegiatan Terbit bagi pemegang `konten.kelola`.
- [ ] **Step 5:** tes p7-006, p7-005, `tests/staff-audit-regression.test.mjs`, typecheck, lint → PASS.
- [ ] **Step 6: Commit** `feat(whatsapp): kirim kegiatan ke grup dan pesan pribadi petugas`.

### Task 5: Kirim ulang untuk pesan petugas

**Files:**
- Modify: `frontend/src/lib/whatsapp/admin.mjs` (`retryMessage`), `frontend/src/app/staff/(protected)/page.tsx` (daftar gagal memuat jenis `petugas`), `frontend/src/components/staff/WhatsAppManager.tsx` (label)
- Test: `frontend/tests/p7-004-whatsapp-admin-routes.test.mjs` (perluas)

**Interfaces:**
- Consumes: `petugasText`, `worshipGroupText`/`eventGroupText`, kontak.
- Produces: `retryMessage` menerima log `kind:'petugas'`: baca kontak (`contact_id`; null/terhapus → 410 "Kontak petugas sudah dihapus."), sumber (tidak ada → 410 "Data asli sudah dihapus."), semua kontak sumber dengan nomor yang sama untuk menyusun peran, kirim, log baru dengan `sent_by`. Sudah ada log `sent` untuk (source, chat_id) → 409 "Pesan ini sudah terkirim.". Daftar gagal menyembunyikan yang sudah terkirim (pola yang ada, kunci `source_id`+`chat_id` untuk petugas) dan menampilkan "Petugas · <nama> (<peran>)".

- [ ] **Step 1: Tes gagal** untuk 410 kontak terhapus, 409 sudah terkirim, sukses mengirim teks berawalan `Shalom,` dan log `sent_by`.
- [ ] **Step 2:** FAIL. **Step 3:** implementasi. **Step 4:** tes p7-004, p7-005 → PASS.
- [ ] **Step 5: Commit** `feat(whatsapp): kirim ulang pesan petugas`.

### Task 6: Ganti nomor bot dari portal

**Files:**
- Create: `frontend/src/app/api/staff/whatsapp/session/route.ts` (POST `{action:"ganti"}` → logout lalu start), `frontend/src/app/api/staff/whatsapp/qr/route.ts` (GET gambar, `Cache-Control: no-store`)
- Modify: `frontend/src/app/api/staff/whatsapp/settings/route.ts` (simpan `group_bot_id` = `me` dari status saat grup dipilih), `frontend/src/lib/whatsapp/admin.mjs` (`whatsappStatus` mengembalikan juga `group_needs_reselect: boolean`), `frontend/src/components/staff/WhatsAppManager.tsx`
- Test: `frontend/tests/p7-009-whatsapp-ganti-bot.test.mjs`

**Interfaces:**
- Consumes: `logout`, `start`, `qrImage` (Task 2), `whatsapp_settings.group_bot_id` (Task 1).
- Produces: semua route di atas `requirePermission(client, "hak_akses.kelola")` (pola route WhatsApp admin lain); error WAHA → `adminFailure` (pesan tanpa rahasia). QR saat sesi bukan `SCAN_QR_CODE` → 409 "QR belum tersedia.".
- `group_needs_reselect` = `group_chat_id` terisi dan `group_bot_id` terisi dan `me` ≠ `group_bot_id`.

- [ ] **Step 1: Tes gagal:** tanpa hak → 403 di tiga route; `ganti` memanggil logout lalu start berurutan; WAHA tak terjangkau → 503 dengan pesan, settings tidak berubah; QR mengembalikan `image/png` + `no-store`; status dengan `me` berbeda dari `group_bot_id` → `group_needs_reselect: true`.
- [ ] **Step 2:** FAIL. **Step 3:** route + lib.
- [ ] **Step 4: UI.** Tombol "Ganti nomor bot" → dialog konfirmasi ("Nomor bot sekarang akan diputus. Siapkan HP nomor baru untuk scan QR.") → tampilkan `<img src="/api/staff/whatsapp/qr?t=…">` yang dimuat ulang tiap 15 detik dan status dicek tiap 3 detik sampai `WORKING` (batas 3 menit lalu tombol "Coba lagi") → "Tersambung: …1234". Bila `group_needs_reselect`, tampilkan peringatan di bagian grup: "Nomor bot berganti. Pilih ulang grup jemaat."
- [ ] **Step 5:** tes p7-009, p7-004, p7-005, typecheck, lint → PASS.
- [ ] **Step 6: Commit** `feat(whatsapp): ganti nomor bot dari portal`.

### Task 7: Pembersihan harian lewat cron dan dokumen

**Files:**
- Create: `frontend/src/app/api/internal/whatsapp/bersihkan/route.ts` (pola `api/internal/notifikasi/kirim/route.ts`: `Authorization: Bearer <CRON_SECRET>`, `timingSafeEqual`, GET/POST; panggil RPC `purge_expired_kontak_petugas` dengan service role; balas `{ success: true, data: { deleted } }`)
- Modify: `frontend/vercel.json` (tambah `{ "path": "/api/internal/whatsapp/bersihkan", "schedule": "30 21 * * *" }`), `docs/03-architecture/SECURITY-PRIVACY.md`, `docs/03-architecture/DATA-MODEL-AND-RLS.md`, `docs/04-delivery/RETENTION-DELETION-RUNBOOK.md`, `ops/whatsapp/README.md`
- Test: `frontend/tests/p7-010-whatsapp-bersihkan.test.mjs`

- [ ] **Step 1: Tes gagal:** tanpa/salah secret → 401 dan RPC tidak dipanggil; secret benar → 200 dengan `deleted`; secret tidak diset → 401.
- [ ] **Step 2:** FAIL. **Step 3:** route + `vercel.json`. **Step 4:** PASS.
- [ ] **Step 5: Dokumen:** SECURITY-PRIVACY (data nomor petugas, siapa membaca, retensi 7 hari, log `petugas` hanya Superadmin), DATA-MODEL (tabel + matriks RLS + perubahan `whatsapp_messages`/`whatsapp_settings`), RETENTION runbook (cron harian), README ops (ganti nomor lewat portal; dashboard WAHA tetap cadangan). Gaya tabel dan bahasa mengikuti isi yang ada.
- [ ] **Step 6: Commit** `feat(whatsapp): pembersihan harian nomor petugas dan dokumen`.

### Task 8: Verifikasi akhir

- [ ] `cd frontend && npm run test:all` → exit 0 (lint 0 error).
- [ ] pgTAP penuh (Global Constraints) → `Result: PASS`.
- [ ] Uji langsung bersama pemilik dengan WAHA lokal dan data fiktif: simpan jadwal ibadah dengan nomor uji di satu peran, "Kirim ke grup" → grup uji + pesan pribadi; ganti nomor bot lalu sambungkan kembali nomor bot semula.
- [ ] Ingatkan pemilik: terapkan migration ke production dan pastikan `CRON_SECRET` di Vercel sudah ada (dipakai cron notifikasi).
