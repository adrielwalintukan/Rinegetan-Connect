# Pengingat WhatsApp Otomatis H-1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kegiatan dan Jadwal Pelayanan yang dicentang "Kirim pengingat otomatis" diingatkan sendiri ke grup WhatsApp dan petugas pada H-1 sekitar 06.00 WITA.

**Architecture:** Kolom `auto_reminder boolean not null default false` di `events` dan `worship_services`. Cron harian baru `/api/internal/whatsapp/pengingat` memanggil `runAutoReminders`, yang memilih konten Terbit, dicentang, dan berlangsung besok (WITA). Fungsi itu memakai ulang `sendGroupPost` dalam mode `pengingat`, dengan semua petugas dan tanpa `userId`. Form menyimpan kolom itu lewat whitelist `ALLOWED_FIELDS`, dan pratinjau "Kirim ke grup" menampilkan tanggal pengingat terjadwal.

**Tech Stack:** Next.js 16 route handlers, Supabase (Postgres + pgTAP), WAHA client yang sudah ada, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-18-pengingat-otomatis-design.md`

## Global Constraints

- Kotak bawaan **kosong**: `auto_reminder` default `false`. Label: `Kirim pengingat otomatis (H-1 pagi)`.
- Waktu kirim: H-1, cron `0 22 * * *` (06.00 WITA). Tidak ada pilihan waktu per konten.
- "Besok" dihitung menurut zona `Asia/Makassar` (+08:00). Kegiatan memakai tanggal `starts_at` dalam WITA. Jadwal ibadah memakai `service_date`.
- Hanya `events` dan `worship_services`; Pengumuman tidak termasuk.
- Penerima: grup (`whatsapp_settings.group_chat_id`) dan **semua** petugas bernomor. Satu nomor menerima satu pesan.
- Teks: grup menerima `reminderText(base)` (flyer kegiatan ikut bila boleh); petugas menerima `petugasText({..., reminder: true})`. Persis sama dengan kirim manual mode `pengingat`.
- Sekali per tanggal acara. Cron yang terpicu ulang di hari yang sama tidak mengirim dua kali.
- Log di `whatsapp_messages` dengan `sent_by` null; nama tampil `Sistem`.
- Kiriman grup yang gagal tidak diulang oleh cron.
- Autentikasi cron `Authorization: Bearer <CRON_SECRET>` dengan `timingSafeEqual`, sama seperti `/api/internal/whatsapp/bersihkan`. Tidak ada env baru.
- Nomor telepon tidak pernah muncul di respons, log konsol, atau kolom `error`.
- Perilaku kirim manual (`POST /api/staff/whatsapp/group-post`) tidak berubah; semua tes p7-006 tetap lolos tanpa diubah.
- Data uji fiktif saja.
- Lokal memakai Podman: perintah Supabase CLI butuh `DOCKER_HOST=npipe:////./pipe/podman-machine-default`. Jangan cetak output `supabase status`/`start` karena memuat kunci lokal, dan jangan jalankan pgTAP bersamaan.

## Review Focus

1. Batas tengah malam WITA: kegiatan pukul 00.30 WITA lusa tidak boleh terkirim hari ini, kegiatan 23.30 WITA besok harus terkirim. Ditangani dengan tes di Task 2.
2. Cron terpicu dua kali di hari yang sama: tidak ada pengingat ganda. Ditangani dengan tes di Task 2.
3. Satu konten gagal (WAHA error, grup belum dipilih, konten 404): konten lain tetap diproses dan ringkasan menghitungnya. Ditangani dengan tes di Task 2.
4. WAHA tidak dikonfigurasi: route menjawab 503 dan tidak menulis log. Ditangani dengan tes di Task 3.
5. Log lama yang `sent_by`-nya null karena pengguna dihapus akan ikut tampil sebagai "Sistem". Ini diterima dan dicatat sebagai ruling, tanpa tes.

---

### Task 1: Migration kolom `auto_reminder`

**Files:**
- Create: `supabase/migrations/20261218000000_p8_001_pengingat_otomatis.sql`
- Test: `supabase/tests/p8_001_pengingat_otomatis.test.sql`

**Interfaces:**
- Produces: `public.events.auto_reminder` dan `public.worship_services.auto_reminder`, `boolean not null default false`, masing-masing dengan `comment on column` dalam bahasa Inggris (contoh pola: `worship_services.announce` di `20261208000000_p6_014_ibadah_satu_input.sql`). Grant tabel yang sudah ada mencakup kolom baru; jangan menambah grant.

- [ ] **Step 1: Tulis tes pgTAP** (pola fixture `supabase/tests/p7_005_whatsapp_petugas.test.sql`, `begin; select no_plan(); … rollback;`):
  - `has_column` untuk kedua kolom; `col_not_null`; `col_default_is(..., 'false')`.
  - Baris baru `events` dan `worship_services` yang tidak mengisi kolom itu bernilai `false`.
  - Pengguna dengan `konten.kelola` dapat `update public.events set auto_reminder = true`. Pengguna dengan `ibadah.kelola` dapat melakukan hal yang sama pada `worship_services`. `anon` tidak dapat mengubah keduanya (0 baris berubah atau error izin).
- [ ] **Step 2: Jalankan dan pastikan gagal.** Dari root repo (jangan bersamaan dengan pgTAP lain): `npx --prefix frontend supabase test db`. Harapan: gagal di `has_column`.
- [ ] **Step 3: Tulis migration** (dua `alter table … add column auto_reminder boolean not null default false;` beserta komentar), lalu terapkan ke DB lokal: `npx --prefix frontend supabase migration up`.
- [ ] **Step 4: Jalankan tes pgTAP lagi.** Harapan: semua lolos, termasuk berkas lama.
- [ ] **Step 5: Commit** `feat(db): kolom auto_reminder untuk pengingat otomatis`.

### Task 2: Logika pengingat otomatis

**Files:**
- Modify: `frontend/src/lib/whatsapp/group-post.mjs` (`sendGroupPost`, `sendPetugas`, `TABLES.events.columns`)
- Create: `frontend/src/lib/whatsapp/auto-reminder.mjs`, `frontend/src/lib/whatsapp/auto-reminder.ts` (re-export, pola `group-post.ts`)
- Test: `frontend/tests/p8-003-pengingat-otomatis.test.mjs`

**Interfaces:**
- Consumes: kolom dari Task 1.
- Produces:
  - `sendGroupPost(admin, waha, table, id, userId: string | null, contactIds: string[] | "all" = [], mode = "biasa")`. `"all"` berarti semua grup nomor dari `loadPetugas`. `userId` null ditulis sebagai `sent_by: null` di semua log.
  - `witaDate(now: Date): string`, tanggal `YYYY-MM-DD` di Asia/Makassar.
  - `addDays(date: string, n: number): string`.
  - `runAutoReminders(admin, waha, now = new Date()): Promise<{ due: number, sent: number, failed: number, skipped: number, petugas: { sent: number, failed: number } }>`.
  - Konstanta `AUTO_DEDUPE_MS = 20 * 60 * 60 * 1000`.
  - `TABLES.events.columns` ikut memuat `auto_reminder`.

- [ ] **Step 1: Tulis tes yang gagal.** Pakai fake admin berantai seperti di `tests/p7-006-whatsapp-group-post.test.mjs` yang mencatat filter per tabel; fake WAHA dari berkas yang sama.
  - `witaDate(new Date("2026-12-17T22:00:00Z")) === "2026-12-18"`, `witaDate(new Date("2026-12-17T15:59:00Z")) === "2026-12-17"`, `addDays("2026-12-31", 1) === "2027-01-01"`.
  - `runAutoReminders` dengan `now = 2026-12-17T22:00:00Z`:
    - Query `events` memakai `.eq("status","published")`, `.eq("auto_reminder", true)`, `.gte("starts_at","2026-12-19T00:00:00+08:00")`, dan `.lt("starts_at","2026-12-20T00:00:00+08:00")`.
    - Query `worship_services` memakai `.eq("status","published")`, `.eq("auto_reminder", true)`, dan `.eq("service_date","2026-12-19")`.
  - Satu ibadah dan satu kegiatan jatuh tempo; masing-masing punya dua kontak, dan satu nomor dipakai dua peran.
    - Grup menerima `reminderText(...)`. Setiap nomor petugas menerima tepat satu `petugasText({..., reminder: true})`.
    - Semua insert log `whatsapp_messages` memiliki `sent_by === null`.
    - Hasilnya `{ due: 2, sent: 2, failed: 0, skipped: 0, petugas: { sent: …, failed: 0 } }`.
  - **Dedupe:** bila query log (`kind group_post`, `sent_by` null, `created_at >= now - AUTO_DEDUPE_MS`) untuk satu sumber mengembalikan baris, sumber itu tidak dikirim. Hasilnya `skipped: 1` dan WAHA tidak dipanggil untuk sumber itu.
  - **Isolasi kegagalan:** WAHA melempar error untuk konten pertama. Konten kedua tetap terkirim, hasilnya `failed: 1, sent: 1`, dan fungsi tidak melempar.
  - Tidak ada yang jatuh tempo: `{ due: 0, sent: 0, failed: 0, skipped: 0, petugas: { sent: 0, failed: 0 } }` dan WAHA tidak dipanggil.
  - `sendGroupPost(..., "user-1", "all", "pengingat")` mengirim ke semua nomor kontak. `sendGroupPost(..., "user-1")` tanpa kontak tidak mengirim pesan pribadi (perilaku lama).
- [ ] **Step 2: Jalankan dan pastikan gagal:** `cd frontend && node --test tests/p8-003-pengingat-otomatis.test.mjs` (modul belum ada).
- [ ] **Step 3: Implementasi.**
  - `sendPetugas` menerima `contactIds === "all"`. Mode kirim manual tidak berubah.
  - `runAutoReminders` memproses sumber satu per satu, berurutan. Error `AdminError`/lainnya dari `sendGroupPost` dihitung sebagai `failed` tanpa menghentikan loop.
  - Petugas dijumlahkan dari hasil `sendGroupPost`.
  - Batas waktu kegiatan dibentuk sebagai string `${tanggal}T00:00:00+08:00`.
- [ ] **Step 4: Jalankan tes ini dan p7-006:** `node --test tests/p8-003-pengingat-otomatis.test.mjs tests/p7-006-whatsapp-group-post.test.mjs tests/p7-007-whatsapp-petugas-lib.test.mjs`. Harapan: semua lolos, dan p7-006 tidak diubah.
- [ ] **Step 5: Commit** `feat(whatsapp): logika pengingat otomatis H-1`.

### Task 3: Route cron dan jadwal Vercel

**Files:**
- Create: `frontend/src/app/api/internal/whatsapp/pengingat/route.ts`
- Modify: `frontend/vercel.json`, `frontend/tests/p5-004-sender.test.mjs:87`
- Modify: `docs/03-architecture/SECURITY-PRIVACY.md` (satu butir di dekat baris 58 tentang cron pengingat: siapa yang menerima, log `sent_by` null, nomor tidak dicatat di respons)
- Test: `frontend/tests/p8-003-pengingat-otomatis.test.mjs` (tambahan)

**Interfaces:**
- Consumes: `runAutoReminders` (Task 2), `wahaFromEnv`, `createSupabaseAdminClient`.
- Produces: `GET`/`POST /api/internal/whatsapp/pengingat`.
  - Tanpa secret atau secret salah: 401 `{ error: "Tidak diizinkan." }`.
  - Admin client atau WAHA tidak tersedia: 503 `{ error: "Layanan belum dikonfigurasi." }`.
  - Berhasil: 200 `{ success: true, data: <ringkasan> }`.
  - Error tak terduga: 500 `GENERIC_ERROR_MESSAGE`, dan `console.error` hanya mencetak `error.message`.

- [ ] **Step 1: Tulis tes yang gagal.** Pola `tests/p7-010-whatsapp-bersihkan.test.mjs` dengan `loadTypeScript` dan modul tiruan untuk `@/lib/supabase/admin`, `@/lib/whatsapp/client`, dan `@/lib/whatsapp/auto-reminder`. Kasus:
  - Secret salah, kosong, atau `CRON_SECRET` tidak diset → 401, dan `runAutoReminders` tidak dipanggil.
  - `wahaFromEnv()` null → 503, dan `runAutoReminders` tidak dipanggil.
  - Sukses (GET dan POST) → 200 dengan ringkasan.
  - `runAutoReminders` melempar → 500 tanpa isi error.
  - `vercel.json` memuat `{ "path": "/api/internal/whatsapp/pengingat", "schedule": "0 22 * * *" }`.
- [ ] **Step 2: Jalankan dan pastikan gagal.**
- [ ] **Step 3: Implementasi route** dengan fungsi `authorised` yang sama seperti `bersihkan`, ditambah entri cron di `vercel.json` sesudah `bersihkan`. Perbarui ekspektasi daftar path di `p5-004-sender.test.mjs:87` agar memuat path ketiga.
- [ ] **Step 4: Jalankan** `node --test tests/p8-003-pengingat-otomatis.test.mjs tests/p5-004-sender.test.mjs tests/p7-010-whatsapp-bersihkan.test.mjs`. Harapan: lolos.
- [ ] **Step 5: Commit** `feat(whatsapp): cron pengingat otomatis harian`.

### Task 4: Form, simpan, dan keterangan di dialog

**Files:**
- Modify: `frontend/src/lib/staff/content-mutations.mjs` (`ALLOWED_FIELDS.events`, `ALLOWED_FIELDS.worship_services`, validasi boolean di `sanitizeSavePayload`)
- Modify: `frontend/src/components/staff/ContentMutationDialog.tsx` (kotak untuk `events`, di bawah kotak "Jadikan pengumuman")
- Modify: `frontend/src/components/staff/WorshipServiceDialog.tsx` (state `auto_reminder: initialData?.auto_reminder ?? false`, kotak di dekat kotak `announce`)
- Modify: `frontend/src/types/content.ts` (`EventItem.auto_reminder?: boolean`) dan tipe baris jadwal ibadah yang dipakai `WorshipServiceDialog`
- Modify: `frontend/src/lib/whatsapp/group-post.mjs` (`groupPostPreview`) dan `frontend/src/components/staff/GroupPostDialog.tsx`
- Test: `frontend/tests/p8-004-pengingat-otomatis-ui.test.mjs`

**Interfaces:**
- Consumes: kolom Task 1, `witaDate`/`addDays` dari Task 2.
- Produces:
  - `groupPostPreview` mengembalikan field tambahan `autoReminder: { date: string } | null`, dengan `date` = tanggal H-1 (`YYYY-MM-DD`). Nilainya bukan null hanya bila `table` adalah `events` atau `worship_services`, `row.auto_reminder === true`, dan tanggal acara (WITA) > `witaDate(new Date())`.
  - `last.sent_by_name` bernilai `"Sistem"` bila `last.sent_by` null.

- [ ] **Step 1: Tulis tes yang gagal:**
  - `sanitizeSavePayload("events", { title: "x", auto_reminder: true })` mempertahankan `auto_reminder: true`; hal yang sama untuk `worship_services`.
  - `auto_reminder: "ya"` melempar `UserFacingError` dengan pesan `Pilihan pengingat otomatis tidak valid.`
  - `sanitizeSavePayload("announcements", { auto_reminder: true })` membuang field itu.
  - `groupPostPreview` (fake admin p7-006) untuk ibadah `service_date` lusa dengan `auto_reminder: true` → `autoReminder.date` = besok. Hasilnya `null` bila `auto_reminder` false, bila acaranya hari ini, atau untuk pengumuman.
  - `groupPostPreview` dengan log terakhir ber-`sent_by` null → `last.sent_by_name === "Sistem"`.
  - Render (`tsxLoader` + `renderToStaticMarkup`, pola p8-002):
    - `WorshipServiceDialog` dan `ContentMutationDialog` (`entityType="events"`) memuat kotak berlabel `Kirim pengingat otomatis (H-1 pagi)` yang tidak tercentang secara bawaan.
    - `ContentMutationDialog` untuk `announcements` tidak memuat kotak itu.
    - `GroupPostDialog` dengan `initialData.autoReminder = { date: "2026-12-19" }` memuat teks `Pengingat otomatis terjadwal: Sabtu, 19 Desember 2026, sekitar 06.00 WITA.`
- [ ] **Step 2: Jalankan dan pastikan gagal:** `node --test tests/p8-004-pengingat-otomatis-ui.test.mjs`.
- [ ] **Step 3: Implementasi.**
  - Teks bantuan di bawah kotak: `Grup dan petugas yang punya nomor menerima pengingat sehari sebelum acara, sekitar pukul 06.00 WITA.`
  - Tanggal di dialog diformat dengan `toLocaleDateString("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })` dari `${date}T00:00:00Z`.
  - Keterangan ditaruh di bawah teks "Terakhir dikirim …".
- [ ] **Step 4: Jalankan seluruh tes dan pemeriksaan:** `cd frontend && npm test && npm run typecheck && npm run lint`. Harapan: semua lolos (lint boleh 1 peringatan lama).
- [ ] **Step 5: Commit** `feat(staff): kotak pengingat otomatis dan jadwalnya di dialog Kirim ke grup`.
