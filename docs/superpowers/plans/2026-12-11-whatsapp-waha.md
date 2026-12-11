# Integrasi WhatsApp lewat WAHA — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Situs mengirim notifikasi formulir ke staf dan pengumuman/jadwal ibadah ke grup WhatsApp jemaat, lewat container WAHA yang berjalan di laptop pemilik.

**Architecture:** WAHA (`devlikeapro/waha`, engine GOWS) berjalan di Podman pada laptop dan dibuka ke internet lewat Tailscale Funnel. Next.js di Vercel memanggil WAHA dengan `fetch` dan header kunci API lewat satu modul klien `lib/whatsapp/`. Data pengaturan, penerima, dan log ada di tiga tabel Supabase khusus admin. Notifikasi formulir berjalan di `after()`, jadi formulir publik tidak pernah gagal karena WhatsApp.

**Tech Stack:** Next.js 16 (route handlers, `after` dari `next/server`), Supabase Postgres + RLS + pgTAP, `node:test`, `sharp` (sudah terpasang) untuk konversi flyer ke JPEG, Podman, Tailscale Funnel, PowerShell.

**Spec:** `docs/superpowers/specs/2026-12-11-whatsapp-waha-design.md`

## Global Constraints

- Tidak ada dependensi npm baru. HTTP lewat `fetch`, konversi gambar lewat `sharp`.
- Formulir publik (`/api/doa`, `/api/kunjungan`, `/api/minat-belajar`) mengembalikan status dan body yang **sama persis** seperti sekarang, baik WAHA hidup, mati, maupun belum dikonfigurasi.
- Rahasia hanya di env: `WAHA_URL` (tanpa garis miring di akhir), `WAHA_API_KEY`, `WAHA_SESSION` (default `default`). Tidak pernah memakai prefix `NEXT_PUBLIC_`, dan tidak pernah dikirim ke browser.
- Nama dan nomor di test, fixture, dan screenshot harus fiktif (contoh: `Pdt. Contoh`, `081234567890`).
- Migration hanya lewat repo. Setiap tabel, kolom, RLS, dan trigger baru punya pgTAP di `supabase/tests/`.
- Log `whatsapp_messages` tidak pernah menyimpan isi pesan. Kolom `error` paling panjang 200 karakter.
- Teks consent baru (persis): `Data diteruskan lewat WhatsApp kepada pelayan yang bertugas dan disimpan di sistem paling lama 24 bulan, lalu dihapus. Pelayan diminta menghapus pesan WhatsApp setelah ditindaklanjuti.`
- Penutup setiap notifikasi staf (persis): `Mohon hapus pesan ini setelah ditindaklanjuti.`
- Versi consent baru untuk ketiga formulir: `2026-12-11-wa`.
- Tautan portal: `https://gmahkrinegetan.web.id/staff?tab=prayer`, `?tab=visit`, `?tab=interest`.
- Kode baru mengikuti pola repo: logika di `.mjs` dengan JSDoc, re-export `.ts` bila diimpor dari TypeScript, test `frontend/tests/p7-0xx-*.test.mjs`.

## Review Focus

1. **WAHA lambat atau menggantung:** formulir tetap selesai cepat. Setiap `fetch` ke WAHA punya timeout 10 detik (`AbortSignal.timeout`), dan `after()` menelan semua error. → test di Task 2 (timeout) dan Task 5 (formulir tetap 201).
2. **Nomor penerima ditulis dalam berbagai bentuk** (`0812-3456-7890`, `+62 812…`, `62812…`, spasi atau titik): semuanya menjadi `6281234567890@c.us`. Nomor bukan Indonesia atau terlalu pendek ditolak dengan pesan dalam bahasa Indonesia. → test di Task 3.
3. **Isi formulir memuat format WhatsApp** (`*`, `_`, `~`, baris kosong panjang, teks 1000 karakter): pesan tetap terbaca dan tidak memecah format label. Caranya: karakter `*_~` di nilai jemaat di-escape dengan menyisipkan zero-width space, dan isi dipotong ke panjang field asli. → test di Task 3.
4. **Staf menekan "Kirim ke grup" dua kali atau grup belum dipilih:** klik kedua dalam 60 detik untuk item yang sama ditolak (409). Bila grup belum dipilih, route mengembalikan 409 dengan pesan "Grup WhatsApp belum dipilih." → test di Task 10.
5. **Flyer berformat PNG/WebP atau berukuran besar:** dikonversi ke JPEG, dengan lebar maksimal 1600 px dan kualitas 80, sebelum dikirim sebagai base64. Aset yang tidak Terbit, consent-nya bukan `granted`, atau disembunyikan tidak pernah dikirim; pengumuman terkirim sebagai teks saja. → test di Task 10.

---

### Task 1: Container WAHA di laptop (ops)

**Files:**
- Create: `ops/whatsapp/README.md`, `ops/whatsapp/start.ps1`, `ops/whatsapp/status.ps1`, `ops/whatsapp/backup-session.ps1`, `ops/whatsapp/waha.env.example`
- Modify: `.gitignore` (tambah `ops/whatsapp/waha.env`)

**Interfaces:**
- Produces: WAHA yang bisa dijangkau di `http://127.0.0.1:3000` dan `https://<host>.<tailnet>.ts.net`, dengan sesi `default` yang sudah login. Swagger WAHA di `/` dipakai Task 2 untuk memastikan bentuk API.

- [ ] **Step 1:** `waha.env.example` berisi kunci tanpa nilai: `WAHA_API_KEY=`, `WHATSAPP_DEFAULT_ENGINE=GOWS`, `WAHA_DASHBOARD_USERNAME=`, `WAHA_DASHBOARD_PASSWORD=`, `WHATSAPP_START_SESSION=default`. Sebelum dipakai, cocokkan setiap nama variabel dengan dokumentasi WAHA versi yang di-pull, lalu catat versi image di README.
- [ ] **Step 2:** `start.ps1` berjalan **idempoten**: `podman machine start` bila mesin belum jalan. Bila container `waha` belum ada, jalankan `podman run -d --name waha --restart=always -p 127.0.0.1:3000:3000 --env-file ops/whatsapp/waha.env -v waha-sessions:/app/.sessions docker.io/devlikeapro/waha:<tag versi tetap>`. Bila container sudah ada, jalankan `podman start waha`. Skrip berhenti dengan pesan jelas bila `waha.env` tidak ada.
- [ ] **Step 3:** `status.ps1` mencetak status container dan hasil `GET /api/sessions/default` dengan header `X-Api-Key`. `backup-session.ps1` mengekspor volume `waha-sessions` ke `%USERPROFILE%\waha-backup\<tanggal>.tar`.
- [ ] **Step 4:** README ditulis dalam bahasa Indonesia, berurutan:
  1. Pasang.
  2. Isi `waha.env`.
  3. `start.ps1`.
  4. Scan QR di `http://127.0.0.1:3000/dashboard` memakai nomor bot.
  5. Pasang Tailscale dan jalankan `tailscale funnel --bg 3000`.
  6. Isi `WAHA_URL`, `WAHA_API_KEY`, dan `WAHA_SESSION` di Vercel (Production dan Preview) serta `frontend/.env.local`.
  7. Daftarkan `start.ps1` di Task Scheduler dengan pemicu "At log on".
  8. Pemulihan bila sesi logout (scan ulang) dan bila nomor diblokir (nomor baru, lalu pilih ulang grup di portal).
- [ ] **Step 5 (manual, bersama pemilik):** jalankan `start.ps1`, scan QR, lalu `curl -H "X-Api-Key: …" https://<funnel>/api/sessions/default`. Expected: status `WORKING`. Reboot laptop, login, dan tanpa menyentuh apa pun `status.ps1` menunjukkan `WORKING`.
- [ ] **Step 6:** Commit `ops(whatsapp): skrip Podman dan panduan WAHA di laptop`.

### Task 2: Modul klien WAHA

**Files:**
- Create: `frontend/src/lib/whatsapp/client.mjs`, `frontend/src/lib/whatsapp/client.ts` (re-export)
- Test: `frontend/tests/p7-001-whatsapp-client.test.mjs`

**Interfaces:**
- Produces:
  - `isConfigured(env = process.env): boolean`
  - `createWahaClient({ url, apiKey, session = "default", fetchImpl = fetch, timeoutMs = 10000 })` → `{ sendText(chatId: string, text: string): Promise<void>, sendImage(chatId: string, file: { mimetype: string, filename: string, data: string }, caption: string): Promise<void>, listGroups(): Promise<{ id: string, name: string }[]>, sessionStatus(): Promise<{ status: string, me: string | null }> }`
  - `wahaFromEnv(env = process.env)` → klien, atau `null` bila belum dikonfigurasi
  - `class WahaError extends Error { status: number | null }`. Pesannya pendek dan tidak memuat isi pesan WhatsApp maupun kunci.

- [ ] **Step 1: Test yang gagal** dengan `fetchImpl` palsu yang merekam `[url, init]`:
  - `sendText("6281234567890@c.us","halo")` memanggil `POST {url}/api/sendText`. Header `X-Api-Key` sama dengan kunci, body JSON `{session:"default",chatId:"6281234567890@c.us",text:"halo"}`.
  - `sendImage` memanggil `POST {url}/api/sendImage` dengan body `{session, chatId, file:{mimetype,filename,data}, caption}`.
  - `listGroups()` memetakan respons WAHA menjadi `[{id:"123@g.us",name:"Grup Contoh"}]`. Sumber nama grup diambil dari Swagger (Task 1). Path endpoint grup disalin dari Swagger ke konstanta yang sama.
  - Respons 401 melempar `WahaError` dengan `status===401`, dan `message` tidak memuat kunci.
  - Fetch yang menggantung dibatalkan setelah `timeoutMs` (pakai `timeoutMs: 20`) dan melempar `WahaError`.
  - `isConfigured({WAHA_URL:"x"})===false`. `wahaFromEnv({})===null`.
- [ ] **Step 2:** Jalankan `node --test tests/p7-001-whatsapp-client.test.mjs`. Expected: FAIL (modul tidak ada).
- [ ] **Step 3:** Implementasi. Gunakan `AbortSignal.timeout(timeoutMs)`. Status non-2xx berarti `WahaError`. Bila Swagger berbeda dari bentuk di atas, ikuti Swagger, ubah test-nya, lalu catat perbedaannya di pesan commit.
- [ ] **Step 4:** Test PASS.
- [ ] **Step 5:** Commit `feat(whatsapp): klien HTTP WAHA dengan timeout`.

### Task 3: Nomor dan teks pesan

**Files:**
- Create: `frontend/src/lib/whatsapp/messages.mjs`, `frontend/src/lib/whatsapp/messages.ts`
- Test: `frontend/tests/p7-002-whatsapp-messages.test.mjs`

**Interfaces:**
- Produces:
  - `normalizePhone(raw: string): string`, mengembalikan `628…@c.us`, atau melempar `PublicInputError` dengan pesan `Nomor WhatsApp tidak valid.`
  - `staffNotificationText(table: "prayer_requests" | "visitor_submissions" | "study_interest_leads", row: object): string`
  - `worshipGroupText(service): string`, yaitu `whatsappText(service)` dari `lib/worship/services.mjs` ditambah baris kosong dan `https://gmahkrinegetan.web.id/kegiatan` (halaman yang me-render `WorshipScheduleSection`).
  - `announcementGroupText(announcement): string`, berisi judul tebal, ringkasan atau isi tanpa HTML (pakai `sanitize-html` dengan `allowedTags: []`), dan tautan beranda.

- [ ] **Step 1: Test yang gagal:**
  - `normalizePhone`:
    - `"0812-3456-7890"`, `"+62 812 3456 7890"`, `"6281234567890"`, dan `"0812.3456.7890"` semuanya menjadi `"6281234567890@c.us"`.
    - `"12345"`, `"+1 415 555 0100"`, dan `""` melempar error.
  - `staffNotificationText("prayer_requests", {name:null, contact:null, request:"Doakan *kesehatan*", wants_contact:false, created_at})`:
    - memuat `Nama: Anonim`, `Kontak: -`, dan `Ingin dihubungi: Tidak`;
    - teks permohonan tidak lagi memuat `*kesehatan*` sebagai format tebal (ada karakter `​` setelah `*`);
    - diakhiri `Mohon hapus pesan ini setelah ditindaklanjuti.`;
    - memuat `/staff?tab=prayer`.
  - Kunjungan memuat `Tanggal kunjungan` dan `Jumlah orang` bila ada, lalu `?tab=visit`. Minat belajar memuat `?tab=interest`.
  - `announcementGroupText({title:"Rapat", body:"<p>Isi</p>"})` memuat `*Rapat*` dan `Isi` tanpa tag.
- [ ] **Step 2:** Test FAIL.
- [ ] **Step 3:** Implementasi. Gunakan `escapeWa(text)` lokal yang menyisipkan `​` setelah `*`, `_`, `~`, dan `` ` ``, lalu mengganti lebih dari 2 baris kosong berturut-turut menjadi 1.
- [ ] **Step 4:** Test PASS.
- [ ] **Step 5:** Commit `feat(whatsapp): format nomor dan teks pesan`.

### Task 4: Skema database

**Files:**
- Create: `supabase/migrations/20261211000000_p7_001_whatsapp.sql`, `supabase/tests/p7_001_whatsapp.test.sql`

**Interfaces:**
- Produces:
  - **`public.whatsapp_settings`**:
    - `id smallint primary key default 1 check (id = 1)`
    - `group_chat_id text check (group_chat_id ~ '@g\.us$')`
    - `group_name text`
    - `updated_by uuid references auth.users on delete set null`
    - `updated_at timestamptz not null default now()`
    - Baris `id=1` di-seed.
  - **`public.whatsapp_recipients`**:
    - `id uuid pk default gen_random_uuid()`
    - `name text not null check (char_length between 1 and 100)`
    - `phone text not null unique check (phone ~ '^62[0-9]{8,13}@c\.us$')`
    - `notify_prayer bool not null default false`, `notify_visit bool not null default false`, `notify_study_interest bool not null default false`
    - `active bool not null default true`
    - `created_at`, `updated_at`
  - **`public.whatsapp_messages`**:
    - `id uuid pk`
    - `kind text check in ('staff_notification','group_post','test')`
    - `source_table text check in ('prayer_requests','visitor_submissions','study_interest_leads','announcements','worship_services')` (nullable)
    - `source_id uuid`
    - `recipient_id uuid references whatsapp_recipients on delete set null`
    - `chat_id text`
    - `status text check in ('sent','failed')`
    - `error text check (char_length(error) <= 200)`
    - `sent_by uuid references auth.users on delete set null`
    - `created_at timestamptz default now()`
    - Index `(kind, source_table, source_id, created_at desc)`.
  - **`public.announcements`**: tambah `cover_asset_id uuid references public.media_assets(id) on delete set null`.
  - **RLS dan trigger:**
    - RLS aktif di ketiga tabel. Select, insert, update, dan delete untuk `private.is_admin()`. Tambahan select di `whatsapp_messages` untuk `private.is_editor_or_admin()` bila `kind = 'group_post'`. `anon` tidak punya hak apa pun.
    - Trigger audit untuk `whatsapp_settings` dan `whatsapp_recipients` mengikuti `private.record_church_audit()` di `20261204000000_p6_008_church_servants.sql`. Kolom `phone` di `changes` disamarkan menjadi 4 digit terakhir.

- [ ] **Step 1: pgTAP yang gagal:**
  - ketiga tabel ada;
  - `anon` dan editor tidak bisa select `whatsapp_recipients`;
  - editor bisa select `whatsapp_messages` jenis `group_post`, tetapi tidak bisa select jenis `staff_notification`;
  - admin bisa insert penerima;
  - `phone` `'0812'` ditolak oleh check;
  - insert kedua di `whatsapp_settings` dengan `id=2` ditolak;
  - insert penerima menulis satu baris `audit_logs` yang tidak memuat nomor lengkap;
  - kolom `announcements.cover_asset_id` ada.
- [ ] **Step 2:** `npm run supabase -- test db`. Expected: FAIL.
- [ ] **Step 3:** Tulis migration-nya.
- [ ] **Step 4:** `npm run supabase -- db reset`, lalu `npm run supabase -- test db`. Expected: semua PASS, termasuk test lama.
- [ ] **Step 5:** Commit `feat(db): tabel WhatsApp dan flyer pengumuman`.

### Task 5: Notifikasi staf setelah formulir tersimpan

**Files:**
- Create: `frontend/src/lib/whatsapp/notify.mjs`, `frontend/src/lib/whatsapp/notify.ts`
- Modify: `frontend/src/lib/forms/public-form-route.mjs` (insert mengembalikan baris dan menjadwalkan notifikasi), `frontend/src/app/api/minat-belajar/route.ts` (sama untuk `insertLead`)
- Test: `frontend/tests/p7-003-whatsapp-notify.test.mjs`; perbarui `tests/p3-005-prayer-visit-route.test.mjs` dan `tests/p3-004-study-interest-route.test.mjs` bila stub `insert` perlu `.select().single()`

**Interfaces:**
- Consumes: `wahaFromEnv`, `staffNotificationText`.
- Produces:
  - `RECIPIENT_FLAG = { prayer_requests: "notify_prayer", visitor_submissions: "notify_visit", study_interest_leads: "notify_study_interest" }`
  - `notifyStaff(admin, table, row, { waha = wahaFromEnv() } = {}): Promise<{ sent: number, failed: number }>`. Fungsi ini tidak pernah melempar error.
  - `sendStaffNotification(admin, waha, table, row, recipient): Promise<boolean>`. Dipakai ulang oleh tombol "Kirim ulang" di Task 6. Fungsi ini menulis satu baris `whatsapp_messages`.
  - `postPublicForm` dan route minat belajar memanggil `after(() => notifyStaff(admin, table, insertedRow))` hanya setelah insert berhasil.

- [ ] **Step 1: Test yang gagal:**
  - Penerima aktif dengan `notify_prayer=true` mendapat tepat satu `sendText`. Penerima nonaktif, atau yang tidak mencentang, tidak mendapat apa pun.
  - Setiap kiriman menulis `whatsapp_messages` dengan `kind:'staff_notification'`, `source_table`, `source_id`, `recipient_id`, dan `status:'sent'`. Tidak ada kolom yang memuat teks permohonan.
  - `sendText` yang melempar `WahaError` menghasilkan baris `status:'failed'` dengan `error` ≤ 200 karakter, lalu penerima berikutnya tetap dikirimi.
  - `waha` bernilai `null` (belum dikonfigurasi) menghasilkan `{sent:0, failed:0}`, tanpa query log.
  - Gagal membaca penerima menghasilkan resolve `{sent:0, failed:0}`, tanpa throw.
  - Test route: dengan `after` di-mock untuk merekam callback, POST doa yang valid tetap mengembalikan 201 dengan body yang sama seperti test lama, dan tepat satu callback terjadwal. Bila insert gagal, tidak ada callback.
- [ ] **Step 2:** Test FAIL.
- [ ] **Step 3:** Implementasi.
  - Insert diubah menjadi `.insert(row).select("*").single()`.
  - `after` diimpor dari `next/server`. Untuk test, ikuti cara test media download me-mock `next/server`; lihat `tests/media-album-download.test.mjs`.
  - Pengiriman ke penerima dilakukan berurutan, bukan paralel, supaya beban ke nomor bot tetap rendah.
- [ ] **Step 4:** Test PASS, ditambah `npm run test` hijau seluruhnya.
- [ ] **Step 5:** Commit `feat(whatsapp): notifikasi staf untuk formulir doa, kunjungan, minat belajar`.

### Task 6: Teks dan versi consent

**Files:**
- Modify: `frontend/src/components/forms/PrayerRequestForm.tsx:67`, `frontend/src/components/forms/VisitForm.tsx:67`, kalimat retensi di `frontend/src/components/learning/StudyInterestForm.tsx`, serta `PRAYER_CONSENT_VERSION`, `VISIT_CONSENT_VERSION`, dan `STUDY_INTEREST_CONSENT_VERSION` menjadi `"2026-12-11-wa"`
- Test: perbarui assertion versi dan copy di `tests/p3-005-prayer-visit*.test.mjs` dan `tests/p3-004-study-interest*.test.mjs`

- [ ] **Step 1:** Ubah test yang memeriksa versi dan copy ke nilai baru, termasuk teks consent persis dari Global Constraints. Expected: FAIL.
- [ ] **Step 2:** Ubah copy dan konstanta. Komentar "draft … awaiting church approval" diganti dengan catatan bahwa pemilik menyetujui versi ini pada 11-12-2026.
- [ ] **Step 3:** `npm run test`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(forms): consent baru untuk penerusan lewat WhatsApp`.

### Task 7: API admin WhatsApp

**Files:**
- Create: `frontend/src/lib/whatsapp/admin.mjs` (+ `.ts`); route `frontend/src/app/api/staff/whatsapp/status/route.ts` (GET), `groups/route.ts` (GET), `settings/route.ts` (POST), `recipients/route.ts` (POST), `recipients/[id]/route.ts` (PATCH, DELETE), `test/route.ts` (POST), `retry/route.ts` (POST)
- Test: `frontend/tests/p7-004-whatsapp-admin-routes.test.mjs`

**Interfaces:**
- Consumes: `requireActiveAdmin` (`lib/staff/server.ts`), `staffAccessResponse`, `normalizePhone`, `wahaFromEnv`, `sendStaffNotification`.
- Produces (respons JSON):
  - `GET status` → `{ configured: boolean, status: "WORKING"|"SCAN_QR_CODE"|"STOPPED"|"FAILED"|"UNREACHABLE"|"NOT_CONFIGURED", me: string|null }`
  - `GET groups` → `{ groups: {id,name}[] }`
  - `POST settings {group_chat_id, group_name}` → `{ success: true }`
  - `POST recipients {name, phone, notify_prayer, notify_visit, notify_study_interest}` → `{ success: true, data: recipient }`. `PATCH` menerima field yang sama, ditambah `active`.
  - `POST test {recipient_id}` → mengirim `Pesan uji dari gmahkrinegetan.web.id.` lalu mencatat `kind:'test'`.
  - `POST retry {message_id}` → membaca baris log yang gagal, membaca ulang baris sumber, lalu memanggil `sendStaffNotification`. Bila baris sumber sudah terhapus oleh retensi, hasilnya 410 dengan pesan `Data asli sudah dihapus.`
  - Semua route hanya untuk admin: editor 403, anonim 401. Body hanya JSON; tipe lain 415.

- [ ] **Step 1: Test yang gagal:**
  - Editor ke setiap route mendapat 403.
  - `POST recipients` dengan nomor `"0812-3456-7890"` menyimpan `6281234567890@c.us`. Nomor `"123"` mendapat 400 dengan pesan `Nomor WhatsApp tidak valid.`
  - `GET status` saat WAHA melempar error menghasilkan `UNREACHABLE` dengan status 200, sedangkan env kosong menghasilkan `NOT_CONFIGURED`.
  - `POST settings` dengan id tanpa `@g.us` mendapat 400.
  - `retry` untuk sumber yang sudah terhapus mendapat 410.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(whatsapp): API admin untuk status, grup, penerima, uji, kirim ulang`.

### Task 8: Tab WhatsApp di portal

**Files:**
- Create: `frontend/src/components/staff/WhatsAppManager.tsx`
- Modify: `frontend/src/components/staff/StaffDashboard.tsx` (`TabType` tambah `"whatsapp"`, props baru, render), `frontend/src/components/staff/StaffSidebar.tsx` (menu "WhatsApp", hanya admin), `frontend/src/app/staff/(protected)/page.tsx` (tambah `"whatsapp"` ke daftar tab khusus admin di baris 29; untuk admin, muat `whatsapp_settings`, `whatsapp_recipients`, dan `whatsapp_messages` gagal 7 hari terakhir dengan blok `try` mandiri seperti `worshipRes`)
- Test: `frontend/tests/p7-005-whatsapp-portal-ui.test.mjs` (gaya test UI yang ada, misalnya `p6-003-worship-services.test.mjs`)

**Interfaces:**
- Consumes: route dari Task 7.
- Produces: props `initialWhatsAppSettings`, `initialWhatsAppRecipients`, `initialWhatsAppFailures`, `whatsAppError`.

- [ ] **Step 1: Test yang gagal:**
  - Editor yang membuka `?tab=whatsapp` diarahkan ke `announcements`.
  - Sidebar tidak menampilkan menu WhatsApp untuk editor.
  - `WhatsAppManager` me-render status, pemilih grup, tabel penerima dengan tiga centang (`Doa`, `Kunjungan`, `Minat belajar`), dan daftar gagal dengan tombol `Kirim ulang`.
  - Saat status `NOT_CONFIGURED` tampil `WhatsApp belum dikonfigurasi` bersama tautan ke panduan di README ops.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi dengan komponen dan pola notifikasi (`onNotification`) yang sama dengan `WorshipServiceManager`. Status dimuat di sisi klien dari `GET status` saat tab dibuka, bukan di `page.tsx`, supaya portal tidak melambat saat laptop mati. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(staff): tab WhatsApp untuk admin`.

### Task 9: Flyer pengumuman

**Files:**
- Modify: `frontend/src/lib/staff/content-mutations.mjs` (tambah `cover_asset_id` ke field `announcements` di sekitar baris 78; normalisasi `""` menjadi `null` mengikuti events di baris 221), `frontend/src/components/staff/ContentMutationDialog.tsx` (pemilih sampul di baris 241–290 juga tampil untuk `announcements`, dengan label `Flyer (opsional)`), `frontend/src/lib/public/queries.mjs` (pengumuman publik mendapat `image_url` dari aset sampul, dengan pola yang sama seperti events di baris 94–120, diekstrak menjadi helper bersama `attachCoverUrls(client, rows)`), `frontend/src/components/sections/AnnouncementBanner.tsx` (tampilkan flyer bila ada `image_url`, dengan `alt` dari `alt_text`)
- Test: perbarui `tests/p2-303-staff-cms-mutation.test.mjs` dan `tests/p2-304-public-queries-metadata.test.mjs`

- [ ] **Step 1: Test yang gagal:**
  - Mutasi pengumuman menerima dan menyimpan `cover_asset_id`, dan string kosong menjadi `null`.
  - Query publik pengumuman mengembalikan `image_url` untuk aset sampul.
  - Pengumuman tanpa sampul mendapat `image_url: null`.
  - Query events tetap sama seperti sebelumnya.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(content): flyer opsional untuk pengumuman`.

### Task 10: Kirim ke grup

**Files:**
- Create: `frontend/src/lib/whatsapp/group-post.mjs` (+ `.ts`), `frontend/src/app/api/staff/whatsapp/group-post/route.ts`, `frontend/src/components/staff/GroupPostDialog.tsx`
- Modify: `frontend/src/components/staff/WorshipServiceManager.tsx:141` (tombol `Kirim ke grup` di samping `Salin teks WhatsApp`), `frontend/src/components/staff/ContentTable.tsx` (tombol pada baris pengumuman berstatus `published`)
- Test: `frontend/tests/p7-006-whatsapp-group-post.test.mjs`

**Interfaces:**
- Consumes: `worshipGroupText`, `announcementGroupText`, `wahaFromEnv`, `whatsapp_settings`.
- Produces:
  - `POST /api/staff/whatsapp/group-post {source_table: "announcements"|"worship_services", source_id}` untuk admin atau editor. Respons: `{ success: true }`.
  - `GET /api/staff/whatsapp/group-post?source_table=&source_id=` → `{ preview: string, hasImage: boolean, last: { created_at, sent_by_name } | null }` untuk isi dialog.
  - `loadFlyerJpeg(admin, assetId): Promise<{mimetype:"image/jpeg", filename, data} | null>`. Aset hanya dipakai bila `status='published'`, `consent_status='granted'`, dan `hidden_at is null`. File diunduh dari bucket `media`, lalu `sharp().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 80 })`.

- [ ] **Step 1: Test yang gagal:**
  - Pengumuman `draft` mendapat 409.
  - Grup belum dipilih mendapat 409 dengan pesan `Grup WhatsApp belum dipilih.`
  - Pengumuman dengan flyer yang lolos syarat memanggil `sendImage` dengan `mimetype:"image/jpeg"` dan caption sama dengan `announcementGroupText`. Flyer dengan consent `pending` hanya memanggil `sendText`.
  - Kiriman kedua untuk item yang sama dalam 60 detik mendapat 409. Pengecekannya dari `whatsapp_messages` (`kind='group_post'`, `status='sent'`).
  - Berhasil kirim mencatat `kind:'group_post'` dengan `sent_by`. WAHA error mendapat 502 dengan pesan `Gagal mengirim ke WhatsApp. Coba lagi nanti.` dan baris log `failed`.
  - Anonim mendapat 401.
  - Dialog menampilkan pratinjau dan `Terakhir dikirim …` bila ada riwayat.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. Gunakan fixture PNG kecil yang dibuat di test dengan `sharp` untuk membuktikan konversi ke JPEG. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(whatsapp): kirim jadwal ibadah dan pengumuman ke grup`.

### Task 11: Pembaruan dokumen

**Files:**
- Modify: `docs/01-product/PRD.md` (baris 99 dan 116), `docs/04-delivery/ROADMAP.md:49`, `docs/04-delivery/SPRINT-PLAN.md` (S5.3 dan baris Phase 5), `docs/04-delivery/ISSUE-BACKLOG.md` (P5-006), `docs/03-architecture/ARCHITECTURE.md:97`, `docs/04-delivery/ZERO-COST-PILOT-AND-DEPLOYMENT.md:16`, `docs/04-delivery/DEPLOYMENT-RUNBOOK.md` (env `WAHA_*` dan baris 135), `docs/03-architecture/SECURITY-PRIVACY.md` (nomor staf, salinan di WhatsApp di luar retensi otomatis, penerima bukan pengguna portal, dan risiko jalur tidak resmi), `docs/03-architecture/DATA-MODEL-AND-RLS.md` (tiga tabel dan `announcements.cover_asset_id`)

- [ ] **Step 1:** Ubah setiap baris yang menyebut WhatsApp "tidak diimplementasikan", "provider resmi", atau "berbayar" supaya sesuai keputusan pemilik 11-12-2026, dengan tautan ke spec. Jangan menghapus riwayat keputusan lama; tandai sebagai digantikan.
- [ ] **Step 2:** `grep -rn -i "whatsapp" docs` dan baca setiap hasilnya. Expected: tidak ada lagi pernyataan yang bertentangan dengan spec.
- [ ] **Step 3:** Commit `docs: WhatsApp lewat WAHA menggantikan rencana provider resmi`.

### Task 12: Verifikasi akhir

- [ ] **Step 1:** `cd frontend && npm run test:all`. Expected: typecheck, lint, build, dan test semua hijau.
- [ ] **Step 2:** `npm run supabase -- test db`. Expected: semua pgTAP PASS.
- [ ] **Step 3 (manual, dengan WAHA di laptop menyala dan `.env.local` terisi):** jalankan `npm run dev`, lalu:
  1. Kirim formulir doa uji. Penerima uji menerima pesan berisi `Mohon hapus pesan ini setelah ditindaklanjuti.`
  2. Matikan container (`podman stop waha`), kirim formulir lagi. Formulir tetap 201, dan tab WhatsApp menampilkan 1 gagal.
  3. Nyalakan lagi container, lalu tekan `Kirim ulang`. Pesan sampai.
  4. Kirim pengumuman ber-flyer ke grup uji. Gambar dan keterangan sampai.
- [ ] **Step 4:** Ambil screenshot tab WhatsApp dengan data fiktif sebagai bukti.

## Pembagian PR

1. Task 1–4: fondasi (ops, klien, pesan, skema).
2. Task 5–8: notifikasi staf, consent, API, dan tab admin.
3. Task 9–10: flyer dan kirim ke grup.
4. Task 11: dokumen (boleh digabung ke PR 3).
