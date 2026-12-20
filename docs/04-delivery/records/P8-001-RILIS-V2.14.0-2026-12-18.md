# P8-001: migration production dan rilis v2.14.0 (2026-12-18)

PR fitur dan perawatan:
- #207: pengingat WhatsApp otomatis H-1. Migration-nya `20261218000000_p8_001_pengingat_otomatis.sql`.
- #206: npm audit bersih, menutup #163.

PR rilis: #208.

Spec dan plan:
- `docs/superpowers/specs/2026-12-18-pengingat-otomatis-design.md`
- `docs/superpowers/plans/2026-12-18-pengingat-otomatis.md`

## Uji sebelum rilis

- #207, di lokal:
  - `npm test` 879 lolos, 0 gagal. Typecheck bersih, lint 0 error (1 peringatan lama), dan `npm run build` berhasil.
  - pgTAP `p8_001_pengingat_otomatis` lolos di lokal.
- Tinjauan kode #207:
  - Setiap tugas ditinjau, lalu seluruh branch ditinjau sekali lagi.
  - Tinjauan akhir meminta perbaikan, dan semuanya dikerjakan di `b9c9330`. Tinjauan ulang menyatakan semuanya sudah ditangani.
  - Dialog tidak lagi menulis "terjadwal" bila H-1 sudah lewat.
  - `maxDuration = 60` untuk route cron.
  - Import melingkar dihapus.
  - Alasan kegagalan per konten kini dicatat di log tanpa nomor.
  - "Duplikat ke minggu berikut" menyalin centang pengingat.
- CI hijau untuk #206, #207, dan #208: Frontend Quality Gate & Build, Database pgTAP & RLS Tests, Browser regression (Playwright), dan Release source branch. Supabase Preview dilewati.
- `p5_004_push_outbox` gagal di lokal karena sisa data uji (sudah ada 1 baris outbox `ibadah`). Tes itu lolos di CI dengan database bersih.
- Belum diuji langsung dengan WAHA dan data sungguhan.

## Penerapan migration production (18 Desember 2026)

Dijalankan sesi agent dengan Supabase CLI yang sudah login dan terhubung ke project production (`kjxkmmjumrpafdublrbk`).

| Langkah | Hasil |
| --- | --- |
| Backup terenkripsi pra-migration | `rinegetan-20261218T142105Z.tar.age`, 422.184 B, SHA-256 `6e2d4c129b4ef814016373a7899ef7da6f5ee5319d5fac242cd8216e2d97dc43`. Isinya roles, schema, dan data (`--use-copy`), tanpa manifest media. Dienkripsi ke public key pemilik backup; kunci privat tidak dibaca dan plaintext dihapus. Disimpan di folder backup pemilik bersama berkas `.sha256`. |
| Status sebelum (`supabase migration list --linked`) | Remote sampai `20261216000000`. Hanya `20261218000000` yang belum diterapkan. |
| `supabase db push --linked --dry-run` | Tepat `20261218000000_p8_001_pengingat_otomatis.sql`, tanpa seed dan roles. |
| `supabase db push --linked --yes` | Percobaan pertama gagal karena koneksi ke database timeout, dan tidak ada yang diterapkan. Percobaan kedua berhasil. |
| Status sesudah | `20261218000000` tercatat di remote. |

Migration ini aditif: dua kolom `auto_reminder boolean not null default false` beserta komentarnya. Kode lama tetap berjalan selama jeda antara push dan merge.

## Rilis `development` ke `main`

- PR #206 dan #207 di-squash-merge ke `development`: `25e2cef` dan `7aeba3e`. #207 di-merge sesudah migration.
- PR #208 di-merge dengan merge commit pada 18 Desember 2026 15:05 UTC (23:05 WITA). Commit `main`: `552e3c6`. Semua check CI hijau sebelum merge.
- Deployment Vercel Production untuk `552e3c6` berstatus sukses.
- Tag dan GitHub Release `v2.14.0` dibuat pada `552e3c6`.
- `frontend/vercel.json` di `main` memuat tiga cron:
  - `/api/internal/notifikasi/kirim` (`0 22 * * *`)
  - `/api/internal/whatsapp/bersihkan` (`30 21 * * *`)
  - `/api/internal/whatsapp/pengingat` (`0 22 * * *`, 06.00 WITA)

## Smoke test production

Diperiksa agent tanpa login dan tanpa mengirim pesan:
- `/`, `/kegiatan`, `/pengumuman`, dan `/kontak` menjawab 200.
- `/api/internal/whatsapp/pengingat` menjawab 401 tanpa secret dan dengan secret yang salah.

## Belum dilakukan

- Melihat cron `/api/internal/whatsapp/pengingat` di Vercel → Settings → Cron Jobs, dan memastikan paket Vercel menerima cron ketiga. Agent tidak login ke Vercel.
- Smoke test Portal Staff, yang butuh login pemilik:
  - Centang pengingat di Kegiatan atau Jadwal Pelayanan, simpan, lalu buka lagi.
  - Pastikan keterangan "Pengingat otomatis terjadwal: …" tampil di dialog Kirim ke grup.
- Menunggu hasil cron pengingat pertama (pagi berikutnya, sekitar 06.00 WITA, dengan laptop WAHA menyala) di tab WhatsApp dan log Vercel.
- Salinan kedua arsip backup ke lokasi yang disetujui pemilik backup ([runbook backup](../BACKUP-RESTORE-RUNBOOK.md#salinan-kedua-arsip-terenkripsi)).
