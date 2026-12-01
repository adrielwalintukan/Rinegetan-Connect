# Rancangan: Refactor Portal Staff (`/staff`)

Tanggal: 2026-12-01. Status: draf, menunggu persetujuan pemilik.

## 1. Maksud dan alasan

Pemilik dan staff jemaat mengelola situs lewat Portal Staff. Saat ini navigasinya berupa 12 tab horizontal yang terpotong di kanan. Beberapa form juga meminta isian teknis ("slug") yang tidak dipahami pemilik. Selain itu, jadwal petugas ibadah masih disebar manual lewat WhatsApp dan belum bisa dilihat jemaat di situs, padahal salah satu tujuan situs adalah membantu anggota jemaat melihat jadwal.

Hasil yang diinginkan:
- Portal terasa seperti dashboard biasa: sidebar kiri, halaman awal berisi ringkasan, nyaman di HP.
- Staff bisa mengisi susunan petugas per ibadah dengan form yang sesuai jenisnya. Jemaat bisa melihatnya di situs, dan staff bisa menyalinnya sebagai teks WhatsApp.
- Form tidak lagi meminta slug.
- Materi Pelajari Alkitab bisa berupa PDF.

## 2. Sasaran, bukan sasaran, anti-sasaran

Sasaran:
1. Sidebar kiri di desktop dan drawer di mobile, menggantikan tab horizontal.
2. Menu **Dashboard** sebagai halaman awal, berisi ringkasan dan diagram dari data nyata.
3. Penghitung kunjungan halaman milik sendiri, tanpa cookie dan tanpa IP.
4. Menu **Jadwal Pelayanan** untuk susunan petugas ibadah per tanggal, form per jenis, tampilan publik, dan tombol salin teks WhatsApp.
5. Slug dibuat otomatis dan disembunyikan di semua form.
6. Lampiran PDF untuk lesson Pelajari Alkitab.

Bukan sasaran:
- Mengubah tampilan beranda publik atau halaman publik lain selain bagian jadwal pelayanan di `/kegiatan` dan tombol PDF di halaman lesson.
- Memecah portal menjadi banyak URL (`/staff/pengumuman`, dan sebagainya).
- Menghitung orang unik, sumber trafik, atau perangkat.
- Mengubah `OFFLINE_ENABLED` atau gate P4-005 (unduhan offline Sekolah Sabat).

Anti-sasaran (gagal walau secara teknis jalan):
- Fitur lama ada yang hilang atau berubah perilaku, termasuk tautan `?tab=...` yang sudah tersimpan.
- Data pastoral (doa, kunjungan, minat) terlihat oleh Editor.
- Halaman publik jadi berantakan karena daftar petugas yang panjang.
- Data pribadi pengunjung tersimpan.
- Nama jemaat asli muncul di seed, fixture, test, atau tangkapan layar.

## 3. Batasan mengikat

Berasal dari `.ai-context/handoff.md` §1, §6, §8 dan pemilik:
- RLS menentukan akses. Peran diambil dari `staff_roles` lewat `private.is_admin()` dan `private.is_editor_or_admin()`.
- Audit lewat trigger DB. `authenticated` tidak boleh insert ke `audit_logs`.
- Error DB mentah tidak sampai ke klien: server memakai `publicErrorMessage`, klien memakai `clientErrorMessage`.
- Logika di `.mjs` dengan shim `.ts`. Test Node meng-import `.mjs`.
- Migration hanya lewat repo. Penerapan ke production hanya setelah konfirmasi pemilik.
- Design system navy/amber dipertahankan dan logo Advent (`AdventistSymbol`) tidak diubah. Target sentuh minimal 44 px (`min-h-11`). Mobile wajib.
- Branch fitur dari `development`, PR `--squash`, tanpa atribusi AI. `remotion/` tidak disentuh.

## 4. Pendekatan yang dipertimbangkan dan yang dipilih

| Bagian | Dipilih | Alternatif yang ditolak |
| --- | --- | --- |
| Navigasi | Tetap satu halaman `/staff?tab=`; hanya navigasi yang diganti | URL per menu: harus memecah pemuatan data 12 menu, risiko besar tanpa manfaat yang terlihat pemilik |
| Penyimpanan petugas | Satu tabel `worship_services`, petugas di kolom `jsonb` berurutan yang divalidasi DB | Tabel petugas terpisah (query dan audit berlipat); satu kolom per peran (gagal saat ada peran baru) |
| PDF lesson | Bucket privat baru `course-files` khusus PDF, disajikan lewat route server | Memakai bucket `media` (khusus foto dan terikat aturan izin foto jemaat) |
| Pengunjung | Penghitung sendiri (agregat harian per path) | Vercel Web Analytics (angka hanya di dasbor Vercel); tidak ada sama sekali |
| Diagram | Batang CSS/SVG buatan sendiri | Library chart (dependensi baru untuk 3 diagram sederhana) |

Keputusan pemilik (2026-12-01): pendekatan di atas disetujui; jenis ibadah seperti §7.1; susunan petugas boleh tampil publik asalkan rapi; pengunjung dihitung sendiri; PDF boleh untuk semua materi karena gereja menyatakan punya izin.

## 5. PR 1: Sidebar dan Dashboard

### 5.1 Navigasi
- `StaffDashboard.tsx` tetap memegang state. Bagian `<nav>` horizontal diganti komponen baru `StaffSidebar.tsx`.
- Kelompok menu (yang khusus admin tetap disembunyikan dari Editor, seperti sekarang):
  - **Ringkasan**: Dashboard
  - **Konten**: Pengumuman, Kegiatan, Jadwal Rutin, Jadwal Pelayanan (mulai PR 3), Departemen, Pelajari Alkitab
  - **Media**: Media & Galeri, Banner Halaman
  - **Jemaat** (admin): Minat belajar, Doa, Kunjungan. Ada badge jumlah status `new`.
  - **Pengaturan** (admin): Log Audit, Kelola Staff
- Desktop (`lg` ke atas): sidebar tetap di kiri, lebar sekitar 256 px, latar navy dengan item aktif amber. Logo dan "Portal Staff" ada di atas; email, peran, dan Keluar ada di bawah.
- Mobile dan tablet: top bar berisi logo, judul menu aktif, dan tombol menu. Tombol membuka drawer dari kiri dengan latar gelap. Fokus terkunci di dalam drawer dan Esc atau ketuk latar menutupnya. Drawer tertutup otomatis setelah menu dipilih. Pola drawer meniru `GlobalNav.jsx` dan `Modal` yang sudah ada.
- Tab baru `dashboard` menjadi bawaan **hanya bila** tidak ada `?tab=` dan tidak ada tab tersimpan di `localStorage`. Nilai `?tab=` lama tetap valid. Cek `role !== "admin"` di `page.tsx` dan `handleTabChange` tetap.
- Tombol "Tambah ..." pindah ke header konten menu aktif. Perilakunya sama.

### 5.2 Isi Dashboard
Semuanya dari data yang sudah dimuat `page.tsx`, kecuali dua RPC baru.

| Kartu/diagram | Sumber | Siapa |
| --- | --- | --- |
| Permohonan doa, kunjungan, dan minat belajar **baru** (status `new`) beserta tautan ke menunya | `initialPrayerRequests`, `initialVisits`, `initialStudyInterest` | Admin |
| Konten Draft/Terbit/Arsip per jenis (Pengumuman, Kegiatan, Jadwal Rutin, Departemen, Course), batang bertumpuk | data konten yang sudah dimuat | Semua staff |
| Agenda 7 hari ke depan: Kegiatan Terbit (`starts_at`) dan, sejak PR 3, Jadwal Pelayanan | data yang sudah dimuat | Semua staff |
| Langganan notifikasi per kategori | RPC `notification_category_counts()` | Semua staff |
| Kunjungan halaman 30 hari (batang harian) dan 10 halaman teratas | RPC `page_view_summary(30)` | Semua staff |

Bila RPC gagal, kartunya menampilkan "Data belum tersedia" tanpa pesan error mentah, dan kartu lain tetap tampil. Saat datanya nol, kartu menampilkan keadaan kosong yang jelas, bukan diagram kosong.

### 5.3 Migration PR 1
- `public.notification_category_counts()` mengembalikan `(category text, total bigint)`. `security definer`, `search_path = ''`. Isinya: bila `not private.is_editor_or_admin()` maka raise; selain itu `select unnest(categories), count(*) ... group by 1`. Hasilnya tidak memuat endpoint maupun kunci. `execute` hanya untuk `authenticated`.
- Tabel `public.page_view_daily (day date, path text, views bigint not null default 0, primary key (day, path))`. Ada check panjang `path` 1 sampai 200, harus diawali `/`, dan tanpa `?` atau `#`. RLS aktif, semua hak dicabut dari `anon` dan `authenticated`.
- `public.record_page_view(p_path text)`: `security definer`, upsert `views = views + 1` untuk `current_date` zona `Asia/Makassar`. `execute` hanya untuk `service_role`.
- `public.page_view_summary(p_days int)`: staff saja (dicek seperti di atas). Mengembalikan total harian dan 10 path teratas untuk `p_days` hari terakhir, dengan `p_days` dibatasi 1 sampai 90.
- Penghitung bukan konten editorial, jadi tidak perlu trigger audit. Ini keputusan builder dan perlu dicatat di PR.
- pgTAP `p6_001_staff_dashboard.test.sql` menguji:
  - `anon` dan `authenticated` non-staff ditolak untuk kedua RPC ringkasan.
  - Staff menerima jumlah yang benar.
  - `record_page_view` menolak `authenticated`, sedangkan `service_role` bisa menaikkan angka.
  - Check `path` menolak `?`.

### 5.4 Pencatat kunjungan
- Route `POST /api/statistik/tayang` menerima body `{ path }`. Nama `/api/kunjungan` **tidak dipakai** karena sudah dipakai form permohonan kunjungan pastoral.
  - Path dinormalisasi: tanpa query, tanpa garis miring di akhir.
  - Path wajib cocok dengan daftar prefix publik yang diizinkan, yaitu path dari folder `app/(public)`. `/staff`, `/api`, dan `/auth` ditolak.
  - Permintaan dilewati (204) bila User-Agent cocok dengan pola bot umum atau header `Sec-Purpose`/`Purpose` berisi `prefetch`.
  - Pemanggilan memakai klien `service_role` yang sudah ada di server. Bila RPC gagal, route tetap membalas 204 dan error dicatat di server, karena hitungan tidak boleh mengganggu pengunjung.
- Klien: komponen kecil di `app/(public)/layout.tsx` yang memanggil `navigator.sendBeacon` setiap `usePathname` berubah.
- Kunjungan staff tidak dihitung. Saat Portal Staff dibuka, `localStorage` diberi penanda `rc_staff_device=1`, dan komponen pencatat tidak mengirim apa pun bila penanda itu ada. Penandanya hanya per perangkat, tanpa data pribadi, dan tidak perlu cek sesi di server.
- Tidak ada cookie, IP, atau User-Agent yang disimpan, jadi tidak ada data pribadi.
- `shortcut: siapa pun bisa menaikkan angka dengan memanggil route berulang; data tidak bocor tetapi angka bisa tidak akurat. Tambah rate limit (pola form_rate_events) bila angka terlihat dipalsukan.`
- Test Node mencakup normalisasi path, penolakan prefix, dan deteksi bot.

## 6. PR 2: Slug otomatis dan form lebih rapi

Fakta: slug Pengumuman, Kegiatan, Jadwal Rutin, dan Departemen **tidak dipakai di URL publik**; slug hanya kunci unik. Slug Course dan Lesson **dipakai di URL** `/pelajari-alkitab/<course>/<lesson>`.

- **Konten non-course**: field slug dihapus dari `ContentMutationDialog`. Server (`/api/staff/content/save`) membuat slug dari judul atau nama saat **insert**:
  - huruf kecil, aksen dilepas, karakter selain `a-z0-9` menjadi `-`, maksimal 120 atau 220 karakter sesuai check DB;
  - bila hasilnya kosong, slug menjadi `konten`;
  - bila bentrok, ditambah akhiran `-2`, `-3`, dan seterusnya.

  Saat **update**, slug tidak diubah. Penjelasan untuk pemilik: "Slug adalah nama pendek untuk alamat/penanda data. Sekarang dibuat otomatis, Anda tidak perlu mengisinya."
- **Course/Lesson**: input slug diganti teks pratinjau "Alamat halaman: /pelajari-alkitab/…" yang terisi otomatis dari judul. Tautan kecil "Ubah alamat" membuka input untuk yang ingin mengubahnya. Slug tetap terkunci setelah terbit pertama, seperti sekarang. Validasi server tidak berubah.
- Pencarian di daftar konten tetap mencocokkan judul dan slug. Placeholder diubah menjadi "Cari judul…".
- Kerapian form:
  - Label pakai Bahasa Indonesia sehari-hari, misalnya "Status Awal" menjadi "Tampilkan di situs?" dengan pilihan Draft/Terbit/Arsip beserta penjelasannya.
  - Keterangan "(opsional)" diberi pada field yang tidak wajib.
  - Ukuran teks input dinaikkan dari `text-xs` ke `text-sm` supaya terbaca di HP.
  - Tombol Simpan menempel di bawah pada mobile.
  - Perilaku dan validasi tidak berubah.
- Test: unit test pembuat slug (aksen, simbol, kosong, akhiran bentrok); test route save yang tidak lagi mewajibkan `slug` dari klien.

## 7. PR 3: Jadwal Pelayanan Ibadah

### 7.1 Jenis ibadah (dari pemilik)

| Kode | Label | Jam bawaan | Petugas bawaan |
| --- | --- | --- | --- |
| `sabat` | Ibadah Sabat (pagi dan khotbah) | tetap (lihat §7.4) | lihat 7.2 |
| `pemuda_advent` | Pemuda Advent / Tutup Sabat | manual | susunan umum |
| `rabu_malam` | Ibadah Rabu Malam | tetap (lihat §7.4) | susunan umum |
| `dorkas_rumah_tangga` | Dorkas & Rumah Tangga | manual | susunan umum |
| `adventist_pria` | Adventist Pria | manual | susunan umum |
| `bwa` | Bakti Wanita Advent (BWA) | manual | atas nama, di rumah |
| `kelompok_kecil` | Kelompok Kecil (Care Group) | manual | susunan umum |

**Susunan umum** (dari contoh Rabu Malam): Pembawa Acara/MC, Doa Buka (opsional), Lagu Pujian (opsional), Pembawa Renungan/Pengkhotbah. Semua jenis punya field Tempat, Jam, Keterangan (opsional), "Atas nama keluarga" (opsional), dan tombol **"+ Tambah petugas lain"** (peran bebas + nama).

Catatan: pemilik menyebut BWA bisa memakai susunan umum. Contoh WhatsApp BWA hanya berisi atas nama dan di rumah, jadi form BWA menampilkan kedua field itu di atas, dan susunan umumnya opsional.

### 7.2 Bagian Ibadah Sabat (dari contoh pemilik)
1. Acara Rumah Tangga: keluarga
2. Acara Sekolah Sabat: petugas
3. Lagu Special Khotbah
4. Acara Khotbah: Khotbah, Pembawa Acara, Doa Syafaat, Doa Penatalayanan, Ayat Tema, Bacaan Penatalayanan, Ayat Bersahutan
5. Pelayanan Persembahan: daftar bernomor, satu peran dengan banyak nama

Pemilik juga menyebut "Anggota Bekerja" sebagai bagian Sabat pagi. Bagian itu ditambahkan sebagai peran opsional di bagian 1–2. Ini keputusan builder dan bisa dikoreksi.

### 7.3 Skema
```
public.worship_services
  id uuid pk
  service_type text not null check (in daftar kode 7.1)
  service_date date not null
  start_time time not null, end_time time null (check end > start)
  location text not null        -- "Gereja GMAHK Rinegetan" atau "Rumah Kel. ..."
  host_family text null         -- "atas nama"
  notes text null               -- keterangan
  roles jsonb not null default '[]'  -- [{ "section": "Acara Khotbah", "role": "Khotbah", "names": ["..."] }, ...]
  status public.content_status not null default 'draft'
  published_at, created_at, updated_at, created_by, updated_by
```
- Fungsi check `private.worship_roles_valid(jsonb)`:
  - berupa array dengan maksimal 40 elemen;
  - setiap elemen punya `role` (1–80 karakter, sudah di-trim);
  - `names` berupa array berisi 0–20 string (1–120 karakter, sudah di-trim). Peran tanpa nama boleh disimpan supaya draf dan hasil duplikat tetap memuat daftar perannya. Tampilan publik dan teks WhatsApp melewati peran yang belum punya nama.
  - `section` opsional (maksimal 80 karakter);
  - tidak ada kunci lain.

  Pola `revoke` dan `grant` ikut jebakan §6 handoff: `service_role` butuh `execute` dan `USAGE` pada skema `private`.
- Check teks sama dengan tabel konten lain: di-trim, dengan batas panjang.
- RLS:
  - `anon` hanya `select` baris `status = 'published'`;
  - `authenticated` yang `private.is_editor_or_admin()` boleh `select`, `insert`, dan `update`;
  - hapus permanen hanya admin, lewat `delete_content_with_reason` yang sudah ada (tabel ini ditambahkan ke daftar yang diizinkan).
- Trigger audit memakai pola `record_content_mutation_audit` yang sudah ada.
- Hari tidak disimpan; nama hari dihitung dari `service_date`.
- Tidak ada unique constraint, karena dua Kelompok Kecil bisa berlangsung di hari yang sama. Daftar staff menandai entri dengan jenis, tanggal, dan jam yang sama sebagai "Kemungkinan ganda".
- pgTAP `p6_003_worship_services.test.sql` menguji:
  - RLS `anon`: draft tidak terlihat;
  - Editor boleh insert;
  - `roles` yang salah bentuk ditolak;
  - audit tercatat;
  - hapus dengan alasan.

### 7.4 Portal staff
- Menu "Jadwal Pelayanan" di kelompok Konten.
- Daftar dikelompokkan per tanggal, dengan filter jenis dan filter "Akan datang/Lewat".
- Tombol aksi per baris:
  - **Duplikat ke minggu berikut**: tanggal +7 hari, petugas dikosongkan;
  - Edit;
  - Status;
  - **Salin teks WhatsApp**.
- Form: pilih jenis terlebih dulu, lalu field petugas muncul sesuai jenisnya. Jam bawaan diambil dari entri **terakhir dengan jenis yang sama**. Bila belum ada, field dibiarkan kosong. Tidak ada pencocokan ke Jadwal Rutin, karena tabel `schedules` tidak punya kolom jenis.
- Teks WhatsApp dibuat di modul `.mjs` dan diuji dengan nama contoh fiktif, menghasilkan format seperti contoh pemilik, misalnya:
  ```
  📢 Jadwal Pelayanan Ibadah Sabat
  Sabat, 5 Desember 2026:
  ACARA RUMAH TANGGA:
  Kel. Contoh
  ...
  Pelayanan Persembahan
  1. Nama A
  2. Nama B
  ```
  Teks untuk BWA:
  ```
  📢 INFO IBADAH BWA:
  Senin, 7 Desember 2026
  Jam 19.00
  atas nama Kel. Contoh
  di rumah Kel. Contoh
  ```
  Jam ditulis "19.00 WITA". Pemilik bisa mengedit teksnya sebelum dikirim.

### 7.5 Tampilan publik
- Bagian "Jadwal Pelayanan" di `/kegiatan`, di atas daftar kegiatan, berisi ibadah Terbit dari hari ini sampai 14 hari ke depan.
- Kartu per ibadah memuat jenis, hari dan tanggal, jam, tempat, serta 1–2 petugas utama (Pengkhotbah/Pembawa Renungan, atau "atas nama" untuk BWA).
- Tombol "Lihat semua petugas" memakai `<details>` bawaan, jadi tetap aksesibel tanpa JavaScript.
- Satu kolom di mobile dan grid di desktop, dengan gaya kartu yang sama seperti kegiatan.
- Bila tidak ada data, bagian ini tidak dirender.
- Query lewat `lib/public/queries.mjs` dengan `revalidate` yang sama.

## 8. PR 4: Lampiran PDF lesson

- Bucket privat baru `course-files`: `public = false`, `allowed_mime_types = ['application/pdf']`, `file_size_limit = 20 MB`.
- Kolom baru di `course_lessons`:
  - `attachment_path text null`;
  - `attachment_source text null`, yaitu sumber/izin materi, wajib diisi bila `attachment_path` ada (check);
  - `attachment_size bigint null`.
- Check `course_lessons_published_body_check` dilonggarkan: Terbit boleh bila `body` berisi teks **atau** `attachment_path` tidak null.
- Unggah lewat route staff baru dengan klien sesi:
  - validasi tipe dan ukuran di server, termasuk byte awal `%PDF-`;
  - nama objek `lessons/<lesson_id>/<uuid>.pdf`;
  - policy `storage.objects` hanya mengizinkan `insert` dan `delete` untuk `is_editor_or_admin`.
- Penyajian lewat route `/api/pelajari-alkitab/file/[lessonId]`:
  - diizinkan hanya bila lesson dan course-nya Terbit;
  - membaca dengan service role setelah status dicek;
  - header `Content-Type: application/pdf` dan `Content-Disposition: inline`;
  - Staff boleh melihat draft: route mengecek `private.is_editor_or_admin()` lewat klien sesi, lalu membaca objek dengan service role. Tidak ada policy `select` di `storage.objects` untuk bucket ini.
- Halaman lesson publik menampilkan tombol "Buka PDF (x MB)" di atas teks. Bila hanya ada PDF, tampil pesan pendek beserta tombolnya.
- Mengganti atau menghapus PDF juga menghapus objek lama.
- Audit `course_lessons` yang sudah ada otomatis mencatat perubahan kolom.
- `OFFLINE_ENABLED` dan P4-005 tidak disentuh. PDF tidak dimasukkan ke cache service worker.
- pgTAP `p6_004_course_attachments.test.sql` menguji:
  - check sumber wajib;
  - lesson Terbit hanya-PDF diterima;
  - `anon` tidak bisa membaca bucket langsung.

## 9. Di luar cakupan (dicatat agar tidak tertinggal)
- **Notifikasi push saat jadwal pelayanan terbit.** Kategori `ibadah` sudah ada, tetapi pengirim push adalah P5-004 (#58) yang belum dibangun. Sambungannya ikut P5-004, bukan rancangan ini.
- **Urutan penerapan ke production.** Keempat PR digabung ke `development` seperti biasa. Migration PR 1 sampai PR 4 diterapkan ke production **setelah** migration yang tertunda (P5-003, `delete_content_with_reason`), dan hanya dengan konfirmasi pemilik.

## 10. Verifikasi setiap PR
- `npm test`, `npm run typecheck`, `npm run lint`, dan `npm run build` lulus. `npm run test:routes` dijalankan setelah build.
- pgTAP berjalan di CI.
- Browser lokal (`next start`) diperiksa di desktop 1440 px dan mobile 375 px. Tangkapan layar memakai data contoh fiktif, bukan nama jemaat.
- Setiap migration hanya masuk lewat repo. Penerapan ke production menunggu konfirmasi pemilik.

## 11. Yang diserahkan ke builder
- Ikon menu (lucide yang sudah dipakai), jarak dan ukuran persis, animasi drawer (hormati `prefers-reduced-motion`).
- Pola regex bot dan daftar prefix publik yang persis.
- Nama file migration sesuai konvensi tanggal.
- Urutan kartu di Dashboard.
