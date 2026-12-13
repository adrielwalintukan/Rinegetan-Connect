# RBAC Portal Staff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ganti dua peran tetap (`admin`, `editor`) dengan peran + katalog hak `modul.aksi` yang ditegakkan RLS, lalu beri Superadmin halaman matriks untuk mengatur peran.

**Architecture:** Tiga tabel baru (`roles`, `permissions`, `role_permissions`) dan satu pemeriksa `private.has_permission(code)` menggantikan `private.is_editor_or_admin()` serta sebagian besar `private.is_admin()` di kebijakan RLS dan fungsi. Server membaca daftar hak pengguna sekali (`my_permissions()`), lalu route dan komponen memeriksa hak, bukan nama peran. PR 1 tidak mengubah perilaku; PR 2 menambah pengelolaan.

**Tech Stack:** Supabase Postgres (RLS, pgTAP), Next.js 16 App Router, node:test.

**Spec:** `docs/superpowers/specs/2026-12-02-rbac-portal-staff-design.md`

## Global Constraints

- Kode peran lama dipertahankan: Superadmin = `admin`, Editor konten = `editor` (koreksi atas spec; lihat bagian "Keputusan" di spec). Peran baru: `pastoral`, `ketua_jemaat`, `sekretaris_jemaat`, `bendahara`.
- `staff_roles.role` berubah dari enum `public.staff_role` menjadi `text references public.roles(code)`; nilai `admin`/`editor` tetap sah sehingga fixture dan fungsi lama tetap jalan. Enum `staff_role` tidak dihapus di rencana ini.
- `private.is_admin()` tetap ada dan berarti "Superadmin" (role `admin`).
- Galat DB mentah tidak boleh sampai ke klien (`publicErrorMessage` / `clientErrorMessage`).
- Data uji sintetis saja; tidak ada nama anggota asli.
- Migration hanya lewat repo. Production butuh izin pemilik + runbook (backup age, dry-run, push, verifikasi, delivery record).
- Tampilan ponsel wajib; desain navy/amber.
- Commit dan PR tanpa atribusi AI.

## Review Focus

1. Editor yang sekarang kehilangan satu aksi setelah PR 1 (mis. unggah foto Pelayan Jemaat ke bucket `media`). Harus tetap bisa: semua aksi editor hari ini tetap lolos.
2. Superadmin terakhir menonaktifkan, menghapus, atau menurunkan dirinya / Superadmin lain sehingga tidak ada Superadmin aktif.
3. Akun nonaktif yang perannya punya hak: `has_permission` harus salah.
4. Peran dihapus saat masih dipakai akun, atau hak `kelola` tanpa `lihat` disimpan.
5. Pengguna dengan `pastoral.doa` saja membuka tab Kunjungan lewat URL `?tab=visit`.

---

## PR 1: fondasi (perilaku tidak berubah)

Branch `feat/rbac-fondasi` dari `development`.

### Task 1: Tabel peran, katalog hak, dan `has_permission`

**Files:**
- Create: `supabase/migrations/20261209000000_p7_001_rbac_foundation.sql`
- Test: `supabase/tests/p7_001_rbac_foundation.test.sql`

**Interfaces:**
- Produces: `public.roles(code text pk, name text, description text, is_system bool, position int, created_at, updated_at)`, `public.permissions(code text pk, module text, label text, sensitive bool, position int)`, `public.role_permissions(role_code text fk roles on update cascade on delete cascade, permission_code text fk permissions, pk(role_code, permission_code))`, `private.has_permission(p_code text) returns boolean`, `public.my_permissions() returns text[]` (grant execute ke `authenticated`).

- [ ] **Step 1: Tulis tes pgTAP yang gagal**

```sql
select is((select array_agg(code order by position) from public.roles),
  array['admin','editor','pastoral','ketua_jemaat','sekretaris_jemaat','bendahara'], 'six starting roles');
select is((select name from public.roles where code = 'admin'), 'Superadmin', 'admin is shown as Superadmin');
select is((select count(*)::int from public.permissions), 26, 'catalog size');
-- editor keeps exactly today's rights
select is((select array_agg(permission_code order by permission_code) from public.role_permissions where role_code = 'editor'),
  array['dasbor.lihat','dasbor.statistik','ibadah.kelola','ibadah.lihat','jemaat.kelola','jemaat.lihat','konten.kelola','konten.lihat',
        'media.kelola','media.lihat','notifikasi.kelola','pelajaran.kelola','pelajaran.lihat'], 'editor preset');
-- has_permission: superadmin always, inactive never, unknown code false
-- (fixtures: synthetic auth.users + profiles + staff_roles for admin, editor, inactive editor, bendahara; set request.jwt.claims per case)
select ok(private.has_permission('hak_akses.kelola'), 'superadmin has everything');            -- as admin
select ok(not private.has_permission('konten.hapus'), 'editor cannot delete');                  -- as editor
select ok(not private.has_permission('konten.lihat'), 'inactive account has nothing');          -- as inactive editor
select is(public.my_permissions(), array['dasbor.lihat'], 'bendahara sees only the dashboard'); -- as bendahara
select ok(not has_table_privilege('authenticated', 'public.role_permissions', 'insert'), 'no direct writes');
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx supabase test db` → FAIL, `relation "public.roles" does not exist`.

- [ ] **Step 3: Tulis migration**
  - Tabel di atas, RLS aktif, `revoke all` dari `anon, authenticated`; `grant select` pada ketiganya ke `authenticated` (dibutuhkan UI PR 2; isinya bukan rahasia).
  - Katalog 26 hak persis seperti tabel "Katalog hak" di spec dikurangi Departemen (modul Data jemaat = church_people, church_assignments): dasbor (lihat, statistik), konten (lihat, kelola, hapus), ibadah (lihat, kelola, hapus), pelajaran (lihat, kelola, hapus, setujui_impor), media (lihat, kelola, hapus), jemaat (lihat, kelola, hapus), pastoral (doa, kunjungan, minat, bersihkan; `sensitive = true`), notifikasi.kelola, audit.lihat, staf.kelola, hak_akses.kelola. Hitung ulang jumlahnya dan samakan dengan tes.
  - Peran: admin "Superadmin" (sistem), editor "Editor konten" (sistem), pastoral "Pastoral", ketua_jemaat "Ketua Jemaat", sekretaris_jemaat "Sekretaris Jemaat", bendahara "Bendahara". Superadmin tidak punya baris `role_permissions` (implisit semua).
  - Preset: editor seperti tes; pastoral = dasbor.lihat, pastoral.doa, pastoral.kunjungan, pastoral.minat, jemaat.lihat; ketua_jemaat = semua `*.lihat` + dasbor.statistik + pastoral.doa/kunjungan/minat + audit.lihat; sekretaris_jemaat = preset editor + jemaat.hapus + audit.lihat; bendahara = dasbor.lihat.
  - `alter table public.staff_roles alter column role type text using role::text`, lalu FK ke `roles(code) on update cascade on delete restrict`.
  - `private.has_permission`: `security definer stable set search_path = ''`; benar bila profil aktif dan (`role = 'admin'` atau ada baris `role_permissions`).
  - `public.my_permissions()`: Superadmin → semua kode katalog; lainnya → hak perannya; tidak aktif → `{}`.

- [ ] **Step 4: Jalankan** — `npx supabase db reset --local && npx supabase test db` → PASS, termasuk semua berkas tes lama.

- [ ] **Step 5: Commit** — `feat(rbac): tabel peran, katalog hak, has_permission`

### Task 2: Tulis ulang RLS dan fungsi ke `has_permission`

**Files:**
- Modify: `supabase/migrations/20261209000000_p7_001_rbac_foundation.sql` (bagian kedua)
- Test: `supabase/tests/p7_001_rbac_policies.test.sql`

**Interfaces:**
- Consumes: `private.has_permission(text)` dari Task 1.

Pemetaan (semua kebijakan yang sekarang memanggil helper; nama kebijakan dipertahankan, `drop policy` + `create policy`):

| Tabel | SELECT staf | INSERT / UPDATE | DELETE |
| --- | --- | --- | --- |
| announcements, events | konten.lihat | konten.kelola | konten.hapus |
| worship_services, schedules, schedule_exceptions | ibadah.lihat | ibadah.kelola | ibadah.hapus |
| courses, course_lessons | pelajaran.lihat | pelajaran.kelola | pelajaran.hapus |
| course_imports | pelajaran.lihat | INSERT pelajaran.kelola, UPDATE pelajaran.setujui_impor | |
| media_albums, media_assets, album_assets, consent_records, storage `media` bucket | media.lihat | media.kelola | media.hapus |
| site_section_media (ALL) | | media.kelola | |
| storage `course-files` INSERT | | pelajaran.kelola | |
| church_people, church_assignments | jemaat.lihat | jemaat.kelola | jemaat.hapus |
| prayer_requests | pastoral.doa (SELECT, UPDATE) | | |
| visitor_submissions | pastoral.kunjungan (SELECT, UPDATE) | | |
| study_interest_leads | pastoral.minat (SELECT, UPDATE) | | |
| audit_logs | audit.lihat | | |
| profiles, staff_roles | baris sendiri bila `dasbor.lihat`, semua baris bila `staf.kelola` | | |

Fungsi: `approve_course_import` → pelajaran.setujui_impor; `deactivate_staff`, `delete_staff`, `reactivate_staff`, `provision_invited_editor` → staf.kelola; `expired_pastoral_counts`, `purge_expired_pastoral_data` → pastoral.bersihkan; `record_pastoral_access` → salah satu pastoral.doa/kunjungan/minat; `notification_category_counts` → notifikasi.kelola; `page_view_summary` → dasbor.statistik; `sabbath_cache_read/write` tetap `is_admin()`. Fungsi di-`create or replace` dengan isi yang sama kecuali baris pemeriksaan hak. Kebijakan publik (published) tidak disentuh. Setelah itu `drop function private.is_editor_or_admin()`.

- [ ] **Step 1: Tulis tes yang gagal**

```sql
-- No policy or function still uses the old editor helper.
select is((select count(*)::int from pg_policies where qual ilike '%is_editor_or_admin%' or with_check ilike '%is_editor_or_admin%'), 0, 'policies moved');
select ok(to_regprocedure('private.is_editor_or_admin()') is null, 'old helper dropped');
-- Behaviour, one synthetic account per role (as authenticated with jwt claims):
--  editor: insert announcement ok; delete announcement affects 0 rows; select prayer_requests returns 0 rows;
--          upload row into storage.objects bucket 'media' ok (Review Focus 1)
--  pastoral: select prayer_requests sees the fixture; insert announcement throws 42501
--  ketua_jemaat: select announcements drafts ok; update announcement throws/0 rows
--  bendahara: select church_people returns 0 rows
--  admin: delete announcement removes the row; select audit_logs ok
```

- [ ] **Step 2: Jalankan** → FAIL (`policies moved` 74 ≠ 0).
- [ ] **Step 3: Tulis ulang kebijakan dan fungsi sesuai tabel.**
- [ ] **Step 4: Jalankan semua pgTAP** → PASS. Tes lama yang memakai fixture `admin`/`editor` harus tetap lulus tanpa diubah; bila ada yang gagal, itu perubahan perilaku dan harus diperbaiki di migration, bukan di tes.
- [ ] **Step 5: Commit** — `feat(rbac): RLS dan fungsi memakai has_permission`

### Task 3: Server memeriksa hak, bukan peran

**Files:**
- Create: `frontend/src/lib/staff/permissions.mjs`, `frontend/src/lib/staff/permissions.ts` (tipe)
- Modify: `frontend/src/lib/staff/server.ts`, `lib/staff/content-mutations.mjs`, `lib/staff/lifecycle-route.ts`, semua route di `app/api/staff/**` yang memanggil `requireActiveAdmin`, `assertCanMutateStatus`, `assertCanDeletePermanently` atau `staff.role`, serta `lib/courses/*`, `lib/forms/*-admin.mjs`, `lib/church/servant-import-action.mjs`, `lib/staff/audit.mjs`, `lib/staff/content-deletion.mjs`
- Test: `frontend/tests/p7-001-permissions.test.mjs`

**Interfaces:**
- Produces:
  - `can(permissions: string[], code: string): boolean`
  - `ENTITY_MODULE: Record<ContentEntityType, "konten"|"ibadah"|"media"|"jemaat">` (announcements, events → konten; schedules, worship_services → ibadah; media_assets → media; church_people, church_assignments → jemaat)
  - `TAB_PERMISSION: Record<TabType, string>` (dashboard dasbor.lihat; announcements, events konten.lihat; schedules, worship ibadah.lihat; servants jemaat.lihat; courses pelajaran.lihat; media, banners media.lihat; push notifikasi.kelola; interest pastoral.minat; prayer pastoral.doa; visit pastoral.kunjungan; audit audit.lihat; staff staf.kelola; akses hak_akses.kelola)
  - `ActiveStaff = { user: User; role: string; permissions: string[] }`
  - `requirePermission(client, code): Promise<ActiveStaff>` melempar `StaffAccessError("forbidden")`
- `requireActiveStaff` membaca `my_permissions()`; akun tanpa `dasbor.lihat` = `not_staff`. `requireActiveAdmin` dihapus; setiap pemanggil memakai `requirePermission` dengan kode dari tabel Task 2. `forbidden` dipetakan ke 403 di semua tempat yang sekarang memetakan `not_admin`.
- `assertCanMutateStatus(role)` / `assertCanDeletePermanently(role)` menjadi `assertCan(permissions, code)`; pemanggil menyusun kode dari `ENTITY_MODULE[entity] + ".kelola" | ".hapus"`.

- [ ] **Step 1: Tes yang gagal** — `can(["konten.lihat"], "konten.hapus") === false`; `ENTITY_MODULE.worship_services === "ibadah"`; setiap `TabType` punya entri `TAB_PERMISSION`; sumber `lib/staff/server.ts` tidak lagi memuat `requireActiveAdmin`; tidak ada `role === "admin"` / `role !== "admin"` di `src/app/api` dan `src/lib`.
- [ ] **Step 2: Jalankan** `node --test tests/p7-001-permissions.test.mjs` → FAIL.
- [ ] **Step 3: Implementasi; perbarui stub dan tes route yang ada agar memakai `permissions`.**
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit`, `npx eslint src` → hijau.
- [ ] **Step 5: Commit** — `feat(rbac): route staf memeriksa hak`

### Task 4: Portal Staff memakai hak

**Files:**
- Modify: `app/staff/(protected)/page.tsx`, `components/staff/StaffDashboard.tsx`, `StaffSidebar.tsx`, `StaffTopbar.tsx`, `DashboardOverview.tsx`, `ContentTable.tsx`, `CourseImportPanel.tsx`, `CourseManager.tsx`, `MediaManager.tsx`, `ServantManager.tsx`, `WorshipServiceManager.tsx`, `lib/staff/portal-header.mjs`
- Test: `frontend/tests/p7-001-portal-permissions.test.mjs`

**Interfaces:**
- Consumes: `can`, `TAB_PERMISSION`, `ENTITY_MODULE`, `ActiveStaff.permissions`.
- Prop `role: "admin" | "editor"` diganti `permissions: string[]` di setiap komponen di atas. Topbar menampilkan `roles.name` (dibaca server bersama `my_permissions`).
- Tab tampil hanya bila `can(permissions, TAB_PERMISSION[tab])`; `?tab=` yang tidak diizinkan jatuh ke tab pertama yang diizinkan (Review Focus 5). Data pastoral di `page.tsx` dimuat per hak (doa, kunjungan, minat masing-masing).
- Tombol hapus: `${ENTITY_MODULE}.hapus` (pelajaran.hapus untuk kursus, media.hapus untuk media); setujui impor: `pelajaran.setujui_impor`. Tombol tambah/edit hilang bila tidak punya `.kelola` (mode baca untuk Ketua Jemaat).

- [ ] **Step 1: Tes yang gagal** — render `StaffDashboard` (pola `p6-001-staff-shell.test.mjs`) dengan izin preset editor: tab dan tombol sama dengan render `role: "editor"` hari ini (bandingkan daftar tab: dashboard, courses, announcements, events, schedules, worship, servants, media, banners, push); dengan izin preset pastoral: hanya dashboard, prayer, visit, interest, servants dan tanpa tombol Tambah di servants; `?tab=visit` dengan hanya `pastoral.doa` jatuh ke `dashboard`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi; sesuaikan tes lama yang mengirim `role`.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`; cek manual di browser lokal sebagai admin dan editor sintetis (desktop dan 375 px): tab, tombol hapus, setujui impor sama seperti sebelumnya.
- [ ] **Step 5: Commit, push, buka PR 1 ke `development`.**

---

## PR 2: pengelolaan peran

Branch `feat/rbac-kelola` dari `development` setelah PR 1 masuk.

### Task 5: Fungsi pengelolaan dan pengaman

**Files:**
- Create: `supabase/migrations/20261210000000_p7_002_rbac_admin.sql`
- Test: `supabase/tests/p7_002_rbac_admin.test.sql`

**Interfaces (semua `security definer`, memeriksa `hak_akses.kelola` kecuali disebut lain, galat berupa kode pendek `raise exception using errcode = 'P0001', message = '<kode>'`, dan menulis satu baris `audit_logs` dengan `changes` sebelum/sesudah):**
- `public.create_role(p_name text, p_description text) returns text` — kode = slug nama (huruf kecil, `_`), unik; galat `role_exists`.
- `public.update_role(p_code text, p_name text, p_description text) returns void` — kode tidak berubah; `admin` ditolak (`role_locked`).
- `public.delete_role(p_code text) returns void` — `role_system` untuk admin/editor, `role_in_use` bila masih dipakai.
- `public.save_role_permissions(p_code text, p_permissions text[]) returns void` — `admin` ditolak; kode tak dikenal `permission_unknown`; otomatis menambah `<modul>.lihat` untuk setiap `<modul>.kelola|hapus` (Review Focus 4); satu audit per simpan.
- `public.assign_staff_role(p_user_id uuid, p_role_code text) returns void` — butuh `staf.kelola`; hanya Superadmin yang boleh memberi/mencabut `admin`; `cannot_change_self`; `last_superadmin` bila menurunkan Superadmin aktif terakhir (advisory lock 20320310).
- `provision_invited_editor` mendapat parameter `p_role_code text default 'editor'` (Superadmin saja untuk `admin`).
- `deactivate_staff`, `delete_staff`: target boleh peran apa pun kecuali diri sendiri; target Superadmin butuh Superadmin aktif lain (`last_superadmin`), dengan lock yang sudah ada.

- [ ] **Step 1: Tes yang gagal** — setiap kode galat di atas; urutan aman Review Focus 2 (dua Superadmin: nonaktifkan satu OK, yang terakhir ditolak); simpan `{konten.kelola}` menghasilkan `{konten.kelola, konten.lihat}`; satu audit per panggilan; editor memanggil `save_role_permissions` → `forbidden`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** semua pgTAP PASS. **Step 5:** Commit.

### Task 6: Tab Hak Akses dan Kelola Staf

**Files:**
- Create: `frontend/src/components/staff/AccessMatrix.tsx`, `frontend/src/app/api/staff/access/route.ts` (GET roles+permissions+matrix; POST aksi `create|update|delete|save`), `frontend/src/app/api/staff/role/route.ts` (POST assign)
- Modify: `StaffDashboard.tsx` (tab `akses`, grup Pengaturan, ikon `ShieldCheck`), `StaffSidebar.tsx`, `StaffManager.tsx` (label `roles.name`, dropdown ganti peran, undangan memilih peran), `app/api/staff/invite-editor/route.ts`
- Test: `frontend/tests/p7-002-access-matrix.test.mjs`

**Interfaces:**
- Route memakai `requirePermission(client, "hak_akses.kelola")` / `"staf.kelola"` dan memetakan kode galat Task 5 ke pesan Indonesia lewat `publicErrorMessage`.
- `AccessMatrix` props: `{ roles, permissions, matrix: Record<roleCode, string[]> }`. Desktop (≥ md): tabel, kolom = peran, baris dikelompokkan per modul, kolom Superadmin tercentang dan nonaktif, hak `sensitive` bertanda. Ponsel: dropdown pilih peran lalu daftar centang per modul. Tombol Simpan per peran, Buat peran, Ganti nama, Hapus (non-sistem).

- [ ] **Step 1: Tes yang gagal** — render `AccessMatrix` dengan data sintetis: kolom Superadmin nonaktif; mencentang `konten.hapus` lalu simpan mengirim payload berisi `konten.lihat`; tombol Hapus tidak ada untuk admin/editor; teks pesan untuk `last_superadmin` dan `role_in_use` dalam bahasa Indonesia.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi.
- [ ] **Step 4:** `npm test`, `tsc`, `eslint`, browser lokal: buat peran "Tim Media", centang media.*, tetapkan ke akun sintetis, login sebagai akun itu → hanya tab Media dan Banner; desktop dan 375 px tanpa geser samping.
- [ ] **Step 5:** Commit, push, PR 2 ke `development`.

---

## Production (setelah rilis disetujui pemilik)

1. Migration p6_014 (Departemen) sudah harus diterapkan lebih dulu.
2. Backup age terenkripsi → `db push --dry-run` → push p7_001 (dan p7_002 bersama PR 2) → verifikasi read-only: setiap akun staf, `role` sebelum = sesudah, dan `my_permissions()` admin/editor sama dengan preset → catat di `docs/04-delivery/records/`.
3. Kode dirilis setelah migration, karena `requireActiveStaff` memanggil `my_permissions()`.
