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

## Tambahan 1 Desember 2026 (siang): Pelayan Jemaat (migration p6_008 dan p6_011)

Dikerjakan oleh sesi agent atas permintaan eksplisit pemilik ("merge dan lakukan migration").

| Langkah | Hasil |
| --- | --- |
| Kode | PR #165 (data dan Portal Staff), #166 (halaman publik dan kelompok Pendeta), dan #167 (Instagram dan YouTube) di `development` (commit `9e6cfbc`); CI hijau sebelum merge |
| `supabase migration list --linked` sebelum push | hanya `20261204000000` dan `20261205000000` tertunda |
| Backup terenkripsi pra-migration | `rinegetan-20261201T054648Z.tar.age`, 225.528 B, SHA-256 `d04d0f1b5c00164ff7327797384b9f9320752cf97681fd6433b3b83e3227a57e`; roles + schema + data (`--use-copy`) + manifest; dienkripsi ke public key pemilik backup (kunci privat tidak dibaca); plaintext dihapus; uji dekripsi oleh pemilik belum dilakukan |
| Isi data saat backup | `auth.users` 3, `media_assets` 4, `audit_logs` 98, `course_lessons` 1, `page_view_daily` 8 |
| `supabase db push --linked --dry-run` | tepat `p6_008_church_servants` dan `p6_011_church_pastors`, tanpa seed dan roles |
| `supabase db push --linked` | berhasil; `migration list` sinkron, tidak ada yang tertunda |

Pemeriksaan pasca-push (query baca saja):
- `church_people` dan `church_assignments` ada dengan RLS aktif; keduanya kosong (0/0).
- Constraint kategori memuat `pendeta`, `pimpinan`, `majelis`, `departemen`, `diakon`, `diakones`.
- `import_church_assignments`: `authenticated` boleh, `anon` tidak.
- `anon` hanya `select` pada `church_assignments` (RLS membatasi ke yang Terbit) dan tidak bisa insert ke `church_people`.
- `authenticated` tetap tidak bisa insert ke `audit_logs`.

Catatan:
- Kode baru baru dideploy ke production setelah PR rilis `development` ke `main` di-merge. Sampai saat itu situs production belum memiliki halaman Pelayan Jemaat atau menu impor.
- Daftar pelayan jemaat 2027 belum diimpor; Admin menempelkannya lewat Portal Staff setelah rilis, memeriksa pratinjau (termasuk peringatan ejaan mirip), lalu menerbitkan.

## Tambahan 1 Desember 2026 (sore): foto potret Pelayan Jemaat (migration p6_012)

Dikerjakan oleh sesi agent atas persetujuan eksplisit pemilik ("merge dan terapkan").

| Langkah | Hasil |
| --- | --- |
| Kode | PR #171 (unggah foto di form Pelayan Jemaat) di `development` (commit `9d9f749`); CI hijau sebelum merge |
| `supabase migration list --linked` sebelum push | hanya `20261206000000` tertunda |
| Backup terenkripsi pra-migration | `rinegetan-20261201T065229Z.tar.age`, 266.504 B, SHA-256 `aefa34a504e10485ae853e6f50c96c17ba8bfdfc344ff326e8b6fba960ad369f`; roles + schema + data (`--use-copy`) + manifest; dienkripsi ke public key pemilik backup (kunci privat tidak dibaca); plaintext dihapus; uji dekripsi oleh pemilik belum dilakukan |
| Isi data saat backup | `auth.users` 3, `media_assets` 4, `audit_logs` 170, `church_people` 35, `church_assignments` 35, `course_lessons` 1 |
| `supabase db push --linked --dry-run` | tepat `p6_012_media_category_pelayan` |
| `supabase db push --linked` | berhasil; `migration list` sinkron |

Pemeriksaan pasca-push (query baca saja):
- Enum `media_category` memuat `pelayan` setelah `umum`.
- Aset media yang ada tidak berubah (`pemuda` 2, `umum` 2).
- Data Pelayan Jemaat utuh (35 orang, 35 penugasan, semuanya Draft saat diperiksa).

Catatan:
- Kode unggah foto baru dideploy ke production setelah PR rilis `development` ke `main` di-merge. Sampai saat itu, foto tetap bisa diatur lewat Media & Galeri.
- Foto potret berkategori `pelayan` dikecualikan dari galeri publik dan beranda oleh `getPublicMediaAssets`.
