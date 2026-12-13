# Kegiatan, flyer, dan Kelompok Kecil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agenda publik tampil benar (Kelompok Kecil, rentang multi-hari, petugas, flyer utuh + perbesar, halaman detail kegiatan) dan staf bisa unggah flyer langsung dari form tanpa masuk galeri.

**Architecture:** Satu migration menambah tiga kolom. Logika tampilan tetap di `lib/worship/services.mjs` dan `lib/public/queries.mjs` (diuji `node --test`). Satu komponen staf `FlyerField` dipakai tiga form; satu komponen publik `FlyerImage` dipakai kartu dan halaman detail.

**Tech Stack:** Next.js 16 App Router, Supabase (pgTAP), node:test, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-04-kegiatan-flyer-kelompok-kecil-design.md`

## Global Constraints
- Migration hanya lewat repo; production lewat runbook dengan izin pemilik.
- Nama di tes/fixture sintetis ("Sdr. Contoh A").
- Galat DB ke klien lewat `publicErrorMessage`/`clientErrorMessage`.
- 375 px tanpa geser samping; navy/amber; `OFFLINE_ENABLED` tetap false; jangan sentuh `remotion/` dan `AdventistSymbol`.
- Commit tanpa atribusi AI.

## Review Focus
- Flyer yang dihapus dari Media: kartu/detail tanpa gambar, tidak error (FK `on delete set null`).
- Kegiatan tanpa `ends_at` atau berakhir lewat tengah malam WITA: label tanggal benar.
- Slug kegiatan draf atau tak dikenal: 404, bukan halaman kosong.
- Ibadah Sabat tanpa Khotbah terisi: ringkasan kosong, bukan petugas acak.
- Aset lama: tetap tampil di galeri (default `true`).

---

### Task 1: Migration kolom baru
**Files:** Create `supabase/migrations/20261211000000_p6_015_flyer_kelompok_kecil.sql`, Test `supabase/tests/p6_015_flyer_kelompok_kecil.test.sql`
- [ ] Tes pgTAP: kolom `worship_services.small_group text null`, `worship_services.flyer_asset_id uuid` FK `media_assets(id) on delete set null`, `media_assets.show_in_gallery boolean not null default true`; aset yang ada bernilai true; menghapus aset membuat `flyer_asset_id` null. Jalankan `npx supabase test db` → FAIL.
- [ ] Tulis migration; tes → PASS. Commit.

### Task 2: Logika ibadah
**Files:** Modify `frontend/src/lib/worship/services.mjs` (+ `.ts` re-export bila perlu), Test `frontend/tests/p6-015-agenda.test.mjs`
- Produces: `SMALL_GROUPS = ["Yakub","Israel","Abigail","Debora","Maranatha","Imanuel"]` (saran awal); `smallGroupSuggestions(services): string[]` = SMALL_GROUPS + nilai `small_group` yang pernah disimpan, unik tanpa beda huruf besar, urutan SMALL_GROUPS dulu; `serviceTitle(service): string` ("Kelompok Kecil Israel" bila `kelompok_kecil` + `small_group`, selain itu label jenis); `leadRoles` hanya Khotbah/Pembawa Renungan; `otherRoles(service)` = `filledRoles` minus lead; `homeAgenda` kartu ibadah: `title: serviceTitle`, `summary: rosterText(lead) || notes || ""`, `href: "/kegiatan#ibadah-<id>"`, `image_url` dari `service.flyer_url`; kartu kegiatan `href: "/kegiatan/<slug>"`; `normalizeWorshipForm` menyimpan `small_group` (teks dipangkas, spasi ganda dirapikan, maks 60 karakter, kosong → null; null bila jenis bukan kelompok_kecil) dan `flyer_asset_id` (string atau null); `whatsappText` memakai `serviceTitle`.
- [ ] Tes: Sabat tanpa Khotbah → `leadRoles` kosong, summary dari notes; `otherRoles` tidak memuat Khotbah yang sudah di ringkasan; judul "Kelompok Kecil Israel"; `small_group` baru "Betania" tersimpan dan muncul di `smallGroupSuggestions`; jenis lain → null. FAIL → implementasi → PASS (`npm test`). Perbarui asersi lama di `p6-014-ibadah-satu-input.test.mjs` yang bergantung pada cadangan dua petugas. Commit.

### Task 3: Kueri publik
**Files:** Modify `frontend/src/lib/public/queries.mjs`, Test `frontend/tests/p6-015-agenda.test.mjs`
- Produces: `formatEventWita` tanggal "16–18 Desember 2026" / "30 Desember 2026 – 2 Januari 2027" dan waktu "16 Des 09.00 – 18 Des 09.00 WITA" bila tanggal WITA berbeda; `getPublishedEventBySlug(slug)` → event terbit berbentuk sama dengan `getPublishedEvents` atau null; `getUpcomingWorshipServices` menambah `flyer_url` dari aset terbit; `getPublicMediaAssets` (dan kueri galeri/beranda lain yang membaca `media_assets` untuk galeri) memfilter `show_in_gallery = true`.
- [ ] Tes `formatEventWita` satu hari tak berubah, multi-hari, beda tahun; FAIL → implementasi → PASS. Commit.

### Task 4: Staf — unggah flyer, Kelompok Kecil, sakelar galeri
**Files:** Create `frontend/src/components/staff/FlyerField.tsx`; Modify `ContentMutationDialog.tsx` (events, announcements; ganti select sampul), `WorshipServiceDialog.tsx`, `MediaManager.tsx`, `frontend/src/app/api/staff/media/upload/route.ts`, `frontend/src/lib/staff/content-mutations.mjs` (`worship_services` boleh `small_group`, `flyer_asset_id`), `frontend/src/types/media.ts`
- `FlyerField({ value, onChange, assets, title, disabled })`: pilih dari Media (aset terbit+approved) atau unggah (centang izin wajib, dikecilkan dengan `scaleToFit` 1600 px, tanpa crop agar potret utuh), kategori `umum`, `auto_publish`, `show_in_gallery=false`; pratinjau `object-contain`; tombol hapus pilihan. Route upload menyimpan `show_in_gallery` dari form (default true).
- WorshipServiceDialog: input teks "Kelompok" (aria-label "Kelompok Kecil", `list` ke datalist `smallGroupSuggestions(services)`) tampil hanya untuk jenis kelompok_kecil.
- MediaManager: sakelar per item "Tampilkan di galeri" (update `show_in_gallery`, butuh `media.kelola`).
- [ ] Tes kontrak (`p6-015-flyer-field.test.mjs`): route upload meneruskan `show_in_gallery`; ALLOWED_FIELDS memuat kolom baru; dialog memakai `FlyerField`. FAIL → implementasi → PASS; `npx tsc --noEmit`, `npx eslint src`. Commit.

### Task 5: Publik — kartu, detail, Sabat, jarak
**Files:** Create `frontend/src/components/sections/FlyerImage.tsx`, `frontend/src/app/(public)/kegiatan/[slug]/page.tsx`; Modify `EventsSection.jsx` (kartu jadi tautan bila `href`; gambar lewat `FlyerImage`), `KegiatanPage.*` (kartu ke detail, flyer bisa diperbesar, filter `mt-8`), `WorshipScheduleSection.tsx` (`id="ibadah-<id>"`, `serviceTitle`, flyer, `otherRoles` di "Lihat semua petugas"), `SabbathSection.jsx` + `HomePage` + `app/(public)/page.tsx` (jadwal rutin via `getPublishedSchedules`, cadangan `SABBATH.items`)
- `FlyerImage({ src, alt, zoomable })`: bingkai 16:9, latar gambar sama `object-cover blur-xl scale-110`, depan `object-contain`; `zoomable` membuka `MediaLightbox`.
- Detail: `notFound()` bila null; `generateMetadata` dengan OG flyer; isi lengkap `whitespace-pre-line`; tautan kembali ke `/kegiatan`.
- Periksa jarak pola filter yang sama di `MediaPage`, `ServantsPage`, dan halaman publik lain; rapikan bila menempel.
- [ ] Tes smoke (`p6-015-public.test.mjs`): halaman detail memanggil `notFound`, EventsSection merender tautan, SabbathSection menerima jadwal. FAIL → implementasi → PASS. Commit.

### Task 6: Verifikasi
- [ ] `npx supabase test db`, `npm test`, `npx tsc --noEmit`, `npx eslint src` hijau.
- [ ] Browser lokal (akun sintetis) 1280 px dan 375 px: kartu beranda menuju detail; flyer potret utuh dan bisa diperbesar; acara 3 hari tampil rentang; Kelompok Kecil Israel; Sabat tanpa dobel; galeri tidak memuat flyer form; sakelar galeri bekerja; filter berjarak.
- [ ] Buka PR ke `development` (squash, tanpa atribusi AI).
