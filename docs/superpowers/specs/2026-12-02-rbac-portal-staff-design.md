# RBAC Portal Staff: desain

Tanggal: 2026-12-02. Status: menunggu persetujuan pemilik.

## Maksud

Portal Staff sekarang hanya mengenal dua peran tetap (`admin`, `editor`, enum `public.staff_role`). Pemilik ingin pengaturan hak akses seperti SIMPEG dan SAKIP: Superadmin melihat matriks peran x hak akses, mencentang hak per peran, dan bisa membuat peran baru tanpa perubahan kode. Peran yang diminta: Superadmin, Editor konten, Pastoral, Ketua Jemaat, Sekretaris Jemaat, Bendahara.

## Tujuan

- Satu akun punya tepat satu peran (gaya SIMPEG).
- Hak akses berbentuk `modul.aksi`, dikelompokkan per modul, dicentang di halaman matriks.
- Superadmin bisa membuat, mengganti nama, dan menghapus peran non-sistem.
- Database (RLS) yang menegakkan hak, bukan hanya tampilan.
- Akun yang sudah ada tidak berubah perilakunya: `admin` menjadi Superadmin, `editor` menjadi Editor konten dengan hak efektif yang identik.
- Setiap perubahan peran, matriks, dan peran akun tercatat di audit lewat trigger DB.

## Bukan tujuan

- Modul keuangan (kas jemaat) untuk Bendahara. Bendahara dibuat sekarang dengan hak dasbor saja; modul keuangan adalah pekerjaan terpisah dengan spec sendiri, dan hak-haknya ditambahkan ke katalog saat modul itu dibuat.
- Hak per akun (grant/deny individual seperti SAKIP). Satu akun mengikuti perannya saja.
- Memisahkan "terbitkan" dari "kelola". Sekarang yang boleh mengubah konten juga boleh menerbitkan; memisahkannya butuh perubahan alur simpan dan ditunda.

## Anti-tujuan

- Superadmin terakhir terkunci keluar (tidak ada lagi yang bisa mengatur hak).
- Editor atau admin yang sekarang kehilangan atau mendapat hak setelah migrasi.
- Galat DB mentah sampai ke klien.

## Keadaan sekarang (inventaris)

Helper `private.is_admin()` dan `private.is_editor_or_admin()` dipakai di sekitar 109 tempat di migration. Kebijakan RLS per tabel:

| Tabel | Admin saja | Editor dan admin |
| --- | --- | --- |
| announcements, events, worship_services, schedules, schedule_exceptions, courses, course_lessons, departments, church_people, church_assignments, media_albums, media_assets, album_assets, storage.objects | DELETE | SELECT, INSERT, UPDATE |
| consent_records | DELETE | SELECT, INSERT |
| course_imports | UPDATE (setujui) | SELECT, INSERT |
| site_section_media | | ALL |
| prayer_requests, visitor_submissions, study_interest_leads | SELECT, UPDATE | |
| audit_logs, profiles, staff_roles | SELECT | |

Fungsi yang memakai helper: `approve_course_import`, `deactivate_staff`, `delete_staff`, `reactivate_staff`, `provision_invited_editor`, `expired_pastoral_counts`, `purge_expired_pastoral_data`, `record_pastoral_access`, `notification_category_counts`, `page_view_summary`, `sabbath_cache_read`, `sabbath_cache_write`.

Frontend: sekitar 25 pemeriksaan `role === "admin"` (StaffDashboard, ContentTable, MediaManager, ServantManager, WorshipServiceManager, CourseImportPanel, CourseManager, DashboardOverview, StaffManager, StaffTopbar, halaman `staff/(protected)/page.tsx`) dan `requireActiveAdmin` di route hapus konten, nonaktifkan staf, undang editor, dan lifecycle staf.

## Pendekatan

1. **Gaya SIMPEG: tabel peran + katalog hak + matriks (dipilih pemilik).** `roles`, `permissions`, `role_permissions`; `staff_roles` menunjuk ke `roles`. Fleksibel, peran baru tanpa kode.
2. Menambah nilai enum per peran baru. Ditolak: setiap peran baru butuh migration dan kode.
3. Grant/deny per akun gaya SAKIP. Ditolak untuk sekarang: lebih rumit dari kebutuhan gereja; bisa ditambah kelak.

## Model data

```
roles(code text pk, name text, description text, is_system bool, position int, created_at, updated_at)
permissions(code text pk, module text, label text, sensitive bool, position int)   -- katalog, hanya diisi migration
role_permissions(role_code fk roles on update cascade on delete cascade, permission_code fk permissions, primary key(role_code, permission_code))
staff_roles(user_id pk, role text fk roles(code))   -- enum diubah ke teks; nilai admin/editor tetap sah
```

`private.has_permission(p_code text) returns boolean`: `security definer`, `stable`, `search_path = ''`. Benar bila pengguna saat ini punya profil aktif dan perannya punya hak itu. Superadmin (`roles.code = 'admin'`) selalu benar untuk semua hak, sehingga hak baru di katalog otomatis dimiliki Superadmin.

## Katalog hak

| Modul | Hak | Menggantikan |
| --- | --- | --- |
| Dasbor | `dasbor.lihat`, `dasbor.statistik` | akses portal; `page_view_summary` |
| Konten (pengumuman, kegiatan) | `konten.lihat`, `konten.kelola`, `konten.hapus` | SELECT; INSERT/UPDATE + terbitkan; DELETE |
| Ibadah dan jadwal | `ibadah.lihat`, `ibadah.kelola`, `ibadah.hapus` | worship_services, schedules, schedule_exceptions, cache Sabat |
| Pelajaran | `pelajaran.lihat`, `pelajaran.kelola`, `pelajaran.hapus`, `pelajaran.setujui_impor` | courses, course_lessons, course_imports |
| Media | `media.lihat`, `media.kelola`, `media.hapus` | media_albums, media_assets, album_assets, storage.objects, site_section_media |
| Data jemaat | `jemaat.lihat`, `jemaat.kelola`, `jemaat.hapus` | church_people, church_assignments (Departemen sudah dihapus di #179; consent_records ikut modul Media) |
| Pastoral (sensitif) | `pastoral.doa`, `pastoral.kunjungan`, `pastoral.minat`, `pastoral.bersihkan` | prayer_requests, visitor_submissions, study_interest_leads; purge dan hitungan kedaluwarsa |
| Notifikasi | `notifikasi.kelola` | tab Notifikasi Jemaat, hitungan kategori |
| Audit | `audit.lihat` | audit_logs |
| Staf | `staf.kelola` | profiles, staff_roles, undang, nonaktifkan, aktifkan, hapus staf |
| Hak akses | `hak_akses.kelola` | halaman matriks; terkunci untuk Superadmin |

`lihat` tanpa `kelola` membuat tab tampil hanya baca. `kelola` tanpa `lihat` tidak bermakna; menyimpan matriks otomatis menambahkan `lihat` modul yang sama.

## Peran awal

| Peran | Sistem | Hak |
| --- | --- | --- |
| Superadmin | ya | semua (tidak bisa diubah) |
| Editor konten | ya | sama persis dengan editor sekarang: dasbor.lihat, dasbor.statistik, lihat+kelola untuk konten, ibadah, pelajaran, media, jemaat; notifikasi.kelola |
| Pastoral | tidak | dasbor.lihat, pastoral.doa, pastoral.kunjungan, pastoral.minat, jemaat.lihat |
| Ketua Jemaat | tidak | usulan: semua `lihat`, dasbor.statistik, pastoral.doa, pastoral.kunjungan, pastoral.minat, audit.lihat |
| Sekretaris Jemaat | tidak | usulan: Editor konten + jemaat.hapus + audit.lihat |
| Bendahara | tidak | dasbor.lihat (modul keuangan menyusul) |

Hak Ketua dan Sekretaris adalah usulan saya; pemilik bisa mengubahnya lewat matriks kapan saja tanpa kode.

## Pengaman

- Superadmin aktif terakhir tidak bisa diturunkan, dinonaktifkan, atau dihapus (fungsi DB memeriksa dengan `pg_advisory_xact_lock`).
- Akun tidak bisa mengubah perannya sendiri.
- Peran Superadmin tidak bisa diubah hak, dihapus, atau diganti kodenya. Peran sistem tidak bisa dihapus.
- Peran yang masih dipakai akun tidak bisa dihapus (FK `restrict`, pesan ramah).
- Semua perubahan lewat fungsi `security definer` (`save_role_permissions`, `create_role`, `update_role`, `delete_role`, `assign_staff_role`) yang memeriksa `hak_akses.kelola` atau `staf.kelola`; tabel tidak bisa ditulis langsung oleh `authenticated`.
- Setiap fungsi pengelolaan menulis satu baris audit berisi sebelum dan sesudah, seperti fungsi staf yang ada. Tabel tidak bisa ditulis langsung, jadi tidak ada perubahan yang lolos tanpa tercatat.
- Route API memetakan galat lewat `publicErrorMessage`.

## Tampilan

- Tab baru **Hak Akses** (grup Pengaturan, hanya dengan `hak_akses.kelola`): kolom = peran, baris = hak dikelompokkan per modul, kotak centang, tombol Simpan per perubahan. Kolom Superadmin terkunci dan tercentang. Hak sensitif bertanda. Di ponsel, matriks berganti menjadi pilih-peran lalu daftar hak (tabel lebar tidak muat).
- Tombol Buat peran, Ganti nama, Hapus (peran non-sistem).
- Kelola Staf: label peran berasal dari `roles.name`; dropdown ganti peran; undangan memilih peran (sekarang selalu editor).
- Frontend menerima daftar hak pengguna dari server dan memakai `can("modul.aksi")` sebagai pengganti `role === "admin"`. Server memakai `requirePermission(client, code)` sebagai pengganti `requireActiveAdmin`.

## Tahapan

1. **PR 1, fondasi (perilaku tidak berubah):** migration tabel, katalog, enam peran, pindah data admin/editor, `has_permission`, tulis ulang semua kebijakan RLS dan 12 fungsi, trigger audit, pengaman. Server dan frontend pindah ke `can()`/`requirePermission`. pgTAP membandingkan hak efektif admin dan editor sebelum dan sesudah pada setiap tabel dan perintah. Tes Node yang ada tetap hijau.
2. **PR 2, pengelolaan:** tab Hak Akses, kelola peran, dropdown peran di Kelola Staf, undang dengan peran. Tes matriks dan pengaman, cek tampilan ponsel.
3. **Production:** setelah PR 1 masuk development dan rilis disetujui, migration diterapkan dengan runbook (backup age terenkripsi, dry-run, push, verifikasi hak efektif tiap akun, catat di delivery record). Butuh izin pemilik.

## Diputuskan saya (bisa dikoreksi)

- Nama kode peran: `admin` (tampil "Superadmin") dan `editor` (tampil "Editor konten") dipertahankan dari enum lama supaya fungsi dan 20 berkas tes database tetap jalan tanpa diubah; peran baru `pastoral`, `ketua_jemaat`, `sekretaris_jemaat`, `bendahara`. `staff_roles.role` menjadi teks yang menunjuk `roles.code`.
- Hak usulan Ketua dan Sekretaris Jemaat di atas.
- Bendahara hanya dasbor sampai modul keuangan dibuat.
- `kelola` mencakup terbitkan.

## Untuk pembangun

Nama fungsi dan bentuk respons API mengikuti pola route staf yang sudah ada. Data uji memakai nama sintetis; tidak ada nama anggota asli di seed, tes, atau tangkapan layar.
