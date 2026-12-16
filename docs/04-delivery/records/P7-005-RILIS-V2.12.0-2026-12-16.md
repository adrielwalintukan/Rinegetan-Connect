# P7-005: migration production dan rilis v2.12.0 (2026-12-16)

PR fitur: #200, yang membawa nomor WhatsApp petugas, pesan pribadi ke petugas, kirim kegiatan ke grup, kirim ulang pesan petugas, ganti nomor bot dari portal, dan cron pembersihan nomor petugas. Migration-nya `20261216000000_p7_005_whatsapp_petugas.sql`. PR rilis: #201.

## Uji sebelum rilis

- CI #200 dan #201 hijau: Frontend Quality Gate & Build, Database pgTAP & RLS Tests, Browser regression (Playwright), Release source branch. Supabase Preview dilewati.
- Uji langsung di lokal dengan WAHA sungguhan (grup uji "Testing WAHA"), dikonfirmasi pemilik di HP:
  - Jadwal Pelayanan sampai ke grup. Satu petugas dengan dua peran menerima satu pesan pribadi berisi kedua perannya.
  - Kegiatan Terbit sampai ke grup. Penanggung jawabnya menerima pesan pribadi.
- Ganti nomor bot tidak diuji langsung di lokal. Pemilik memilih mengujinya di production karena alur itu memutus bot yang juga melayani production.
- Temuan Codex di #200 (3 × P2) diperbaiki di `ec8748a`:
  - Kirim ulang petugas hanya menghitung kiriman sukses setelah log gagal yang diulang.
  - Ganti bot mencatat nomor bot lama pada grup yang dipilih sebelum kolom `group_bot_id` ada.
  - Portal langsung menganggap `WORKING` pertama sebagai tersambung.
  - Tinjauan ulang Codex: tidak ada masalah besar.

## Penerapan migration production (16 Desember 2026)

Dijalankan sesi agent dengan Supabase CLI yang sudah login dan terhubung ke project production (`kjxkmmjumrpafdublrbk`).

| Langkah | Hasil |
| --- | --- |
| Status sebelum (`supabase migration list --linked`) | remote sampai `20261215000000`; hanya `20261216000000` yang belum diterapkan |
| Backup terenkripsi pra-migration | `rinegetan-20261216T140302Z.tar.age`, 396.584 B, SHA-256 `b601ebfa72fba781eb88328faae2e6a4c6f2b04ce11c8d427aaad1f5859d0f77`. Isi: roles, schema, data (`--use-copy`), tanpa manifest media. Dienkripsi ke public key pemilik backup (kunci privat tidak dibaca). Plaintext dihapus. Disimpan di folder backup pemilik bersama berkas `.sha256` |
| `supabase db push --linked --dry-run` | tepat `20261216000000_p7_005_whatsapp_petugas.sql`; tanpa seed dan roles |
| `supabase db push --linked --yes` | berhasil |
| Status sesudah (`supabase migration list --linked`) | `20261216000000` tercatat di remote |

Migration ini aditif:
- tabel `kontak_petugas` beserta RLS, audit, dan RPC `save_kontak_petugas`;
- fungsi `purge_expired_kontak_petugas` (hanya `service_role`);
- kind `petugas`, source `events`, dan kolom `contact_id` di `whatsapp_messages`;
- kolom `whatsapp_settings.group_bot_id`.

Kode lama tetap berjalan selama jeda antara push dan merge.

## Rilis `development` ke `main`

- PR #201 di-merge dengan merge commit pada 16 Desember 2026 14:04 UTC (22:04 WITA), sesudah migration. Commit `main`: `224ca3d`. Semua check CI hijau sebelum merge.
- Deployment Vercel Production untuk `224ca3d` berstatus sukses.
- Tag dan GitHub Release `v2.12.0` dibuat pada `224ca3d`.
- `frontend/vercel.json` di `main` memuat dua cron: `/api/internal/notifikasi/kirim` (`0 22 * * *`) dan `/api/internal/whatsapp/bersihkan` (`30 21 * * *`, 05.30 WITA).

## Smoke test production

Diperiksa agent tanpa login dan tanpa mengirim formulir:
- `/`, `/kegiatan`, `/pengumuman`, `/media`, `/kontak`, `/notifikasi` menjawab 200. Domain apex dialihkan (308) ke `www`.
- Route baru sudah aktif dan menolak permintaan tanpa izin:
  - `/api/internal/whatsapp/bersihkan` menjawab 401 tanpa `CRON_SECRET`.
  - `/api/staff/whatsapp/status` menjawab 401 tanpa login.
  - `/api/staff/whatsapp/petugas` menjawab 400 tanpa parameter.

## Belum dilakukan

- Smoke test Portal Staff, yang butuh login pemilik:
  - simpan nomor petugas di Jadwal Pelayanan dan Kegiatan;
  - Kirim ke grup beserta petugas;
  - Kirim ulang;
  - Ganti nomor bot. Siapkan HP bot dulu, karena notifikasi berhenti sampai QR di-scan.
- Melihat cron `/api/internal/whatsapp/bersihkan` di Vercel → Settings → Cron Jobs. Agent tidak login ke Vercel.
- Menunggu hasil cron pembersihan pertama (17 Desember 2026, 05.30 WITA) di log Vercel.
- Salinan kedua arsip backup ke lokasi yang disetujui pemilik backup ([runbook backup](../BACKUP-RESTORE-RUNBOOK.md#salinan-kedua-arsip-terenkripsi)).
