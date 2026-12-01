# Catatan Pengiriman P6 — Portal Staff, Jadwal Pelayanan, PDF Lesson

Tanggal: 1 Desember 2026. Dikerjakan oleh sesi agent atas persetujuan pemilik (migration production diminta eksplisit oleh pemilik).

## Cakupan

PR #153 sampai #160 di `development`, dirilis lewat PR #161 (rencana tag `v2.3.0`).

## Migration production

| Langkah | Hasil |
| --- | --- |
| Project target | `GMAHK Rinegetan Project` (`kjxkmmjumrpafdublrbk`, Singapore), sudah terhubung (`supabase/.temp`) |
| `supabase migration list --linked` sebelum push | 27 dari 30 sudah ada di remote; tertunda hanya tiga migration di bawah |
| Backup terenkripsi pra-migration | `rinegetan-20261201T024847Z.tar.age`, 194.792 B, SHA-256 `44fc79aa005f1151ef831b938b5cc69a023e05f1e136c24e823757cad3d049bd`; roles + schema + data (`--use-copy`) + manifest; dienkripsi ke public key pemilik backup (kunci privat tidak pernah dibaca); plaintext dihapus; media tidak disertakan karena migration tidak menyentuh objek Storage yang ada. Uji dekripsi oleh pemilik belum dilakukan |
| Isi data saat backup | `auth.users` 3, `media_assets` 6, `audit_logs` 63, `prayer_requests` 1, `course_lessons` 0 |
| `supabase db push --linked --dry-run` | hanya `20261201000000`, `20261202000000`, `20261203000000`; tanpa seed dan roles |
| `supabase db push --linked` | berhasil; `migration list` 30/30, tidak ada yang tertunda |

## Pemeriksaan pasca-push (query baca saja)

- `worship_services` dan `page_view_daily` ada dengan RLS aktif.
- Bucket `course-files`: privat, batas 20.971.520 B, hanya `application/pdf`.
- `course_lessons` memiliki kolom `attachment_path`, `attachment_size`, `attachment_source`; `course_lessons_published_body_check` memuat syarat `attachment_path IS NOT NULL`.
- `anon` hanya dapat membaca `attachment_size`, tidak `attachment_path`.
- `record_page_view`: `service_role` boleh, `anon` tidak. `page_view_summary`: `anon` tidak boleh.
- `authenticated` tetap tidak dapat insert ke `audit_logs`.
- Env Vercel Production memuat `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` (hanya nama diperiksa).
- Situs production (kode lama) tetap 200 pada `/`, `/kegiatan`, `/pelajari-alkitab`, `/sekolah-sabat`, `/kontak`, `/sitemap.xml` setelah migration.

## Catatan

- `course_lessons` production kosong, sehingga perubahan constraint `p6_004` tidak menolak data yang ada.
- Kode baru memilih `attachment_size` di halaman lesson publik, jadi migration `p6_004` wajib sudah masuk sebelum frontend baru dipromosikan. Syarat ini sudah terpenuhi.
- Rilis frontend (merge #161 dan promote Vercel) beserta smoke test staff dilakukan sesudah catatan ini; tambahkan hasilnya di sini.
- Arsip backup baru ini masih hanya di laptop pemilik backup (lihat tindak lanjut salinan kedua di runbook).
