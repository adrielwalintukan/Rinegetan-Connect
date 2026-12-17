# Desain: pengingat WhatsApp, tabel portal reusable, Hak Akses, dan halaman pastoral

Tanggal: 2026-12-17. Status: menunggu persetujuan pemilik.

## Maksud

Pemilik sering mengirim ulang info ibadah atau kegiatan ke grup jemaat dengan pembuka "📢 Mengingatkan kembali:". Sekarang ia harus menyalin teksnya sendiri. Di portal staf, tabel juga tidak seragam: setiap halaman membuat tabelnya sendiri, tanpa pagination. Tabel Hak Akses punya tombol Simpan di setiap kolom yang terlihat janggal. Halaman Kunjungan, Doa, dan Minat Belajar menampilkan judul dua kali dan memakai kartu, bukan tabel.

## Tujuan

1. **Pengingat:** konten yang bisa dikirim ke grup (Pengumuman, Jadwal Pelayanan, Kegiatan) bisa dikirim sebagai pengingat dari dialog "Kirim ke grup" yang sama.
2. **Komponen tabel dan pagination:** satu komponen tabel dan satu komponen pagination (10/25/50/100) yang dipakai semua tabel data di portal staf.
3. **Halaman pastoral:** Kunjungan, Doa, dan Minat Belajar memakai tabel dengan aksi di kanan. Judul kecil yang dobel dihapus.
4. **Hak Akses:** tombol Simpan per kolom diganti satu bilah Simpan yang menempel saat digulir.

## Bukan tujuan

- Pengingat otomatis atau terjadwal (mis. H-1). Pengiriman ke grup tetap manual dengan pratinjau.
- Mengubah Jadwal Pelayanan, Pelayan Jemaat, Staf, Pelajari Alkitab, dan Media. Halaman-halaman ini berupa kartu atau grid, bukan tabel.
- Pagination di server, pencarian baru, atau sortir kolom baru.
- Migration database atau API baru untuk Hak Akses.

## Anti-tujuan (gagal walau berjalan)

- Pesan pengingat mengubah atau meringkas isi konten. Isinya harus sama persis dengan pesan biasa; hanya pembukanya yang berbeda.
- Tombol Simpan di Hak Akses menyimpan sebagian peran tanpa staf tahu peran mana yang gagal.
- Data pastoral (nama, kontak, isi doa) bocor ke tempat baru. Kolomnya tetap hanya untuk pemegang hak yang sama seperti sekarang.
- Tabel tidak bisa dipakai di HP.

## Cara yang dipertimbangkan

**Pengingat**
- **A1 (dipilih pemilik):** satu dialog "Kirim ke grup" dengan dua mode, *Kirim biasa* dan *Kirim sebagai pengingat*. Satu tombol per baris, riwayat dan penahan kirim dobel tetap sama.
- A2: tombol "Ingatkan" terpisah per baris. Ditolak karena tombol dan dialognya menjadi ganda.
- Pengingat otomatis: di luar permintaan.

**Simpan di Hak Akses**
- **B1 (dipilih pemilik):** satu bilah Simpan di bawah tabel yang menempel saat digulir dan menyimpan semua peran yang berubah.
- B2: tombol Simpan per peran berupa ikon kecil di header. Ditolak karena tombolnya tetap banyak dan staf harus menyimpan per kolom.

**Tabel:** hanya ada satu cara yang masuk akal. Satu komponen `DataTable` dengan kolom ditentukan pemanggil, dan `Pagination` terpisah yang berjalan di browser. Semua data tabel sudah dimuat utuh dari server dengan batas yang ada (paling banyak beberapa ratus baris).

## Keputusan

### 1. Pengingat (semua konten)

- **Dialog `GroupPostDialog`:**
  - Mendapat pilihan mode di atas pratinjau: **Kirim biasa** / **Kirim sebagai pengingat**.
  - Mode pengingat otomatis terpilih bila konten pernah dikirim ke grup (sudah ada data "Terakhir dikirim"). Bila belum pernah, mode biasa yang terpilih. Kedua mode tetap bisa dipilih.
  - Pratinjau berubah sesuai mode.
- **Teks pengingat ke grup** = baris `📢 Mengingatkan kembali:`, lalu teks grup yang sama persis seperti kiriman biasa, dibangun dari isi form saat ini. Contoh untuk Ibadah Adventist Pria:
  ```
  📢 Mengingatkan kembali:
  *INFO ADVENTIST PRIA:*

  _Kamis, 17 Desember 2026_
  _Jam 18.00 WITA_
  di *Kel. Kasingku - Tambalean*
  ...
  ```
  - Bila teks asli diawali `📢 ` (jadwal ibadah), emoji itu dibuang dari baris pertama teks asli supaya tidak ada dua 📢.
  - Pengumuman dan Kegiatan tidak diawali emoji, jadi teks aslinya ditempel apa adanya.
- **Flyer** ikut terkirim seperti kiriman biasa, dengan teks pengingat sebagai caption.
- **Petugas:**
  - Daftar centang petugas tetap ada di mode pengingat, sama seperti mode biasa.
  - Pesan pribadinya: `Shalom, <nama>. Mengingatkan kembali, Anda bertugas sebagai *<peran>* pada <ibadah|kegiatan> ini.` lalu teks grup **biasa** (tanpa baris pengingat ganda).
- **API:**
  - `POST /api/staff/whatsapp/group-post` menerima field opsional `mode: "biasa" | "pengingat"` (default `"biasa"`). Nilai lain ditolak 400.
  - `GET` (pratinjau) menerima `mode` yang sama lewat query.
- **Log:**
  - Kiriman pengingat dicatat di `whatsapp_messages` seperti kiriman grup biasa (kind `group_post` / `petugas`).
  - Tidak ada kolom baru. "Terakhir dikirim" mencakup keduanya.
  - Penahan kirim dobel 60 detik berlaku untuk keduanya.
- **Kirim ulang petugas yang gagal** (tab WhatsApp) mengirim pesan petugas **biasa** dari data terkini, karena mode tidak disimpan. Isinya tetap lengkap.
- **Hak akses:** sama seperti sekarang (Pengumuman dan Kegiatan `konten.kelola`, Jadwal Pelayanan `ibadah.kelola`).

### 2. Komponen tabel dan pagination

- **`DataTable` (di `src/components/staff/`):**
  - Props: `columns` (judul, isi sel per baris, perataan opsional, mis. kanan untuk aksi), `rows`, `rowKey`, `empty` (teks kosong), `caption` (untuk pembaca layar), dan opsional `pageSizes`.
  - **Desktop (md ke atas):** tabel biasa dengan gaya yang sama seperti `ContentTable` sekarang: header abu, garis antar-baris, kolom aksi rata kanan.
  - **HP:** setiap baris menjadi kartu, dengan label kolom di kiri dan nilainya di kanan, aksinya di bawah. Pola ini sudah dipakai `ContentTable` (`block md:table`).
- **`Pagination`:**
  - Ukuran 10/25/50/100, default 10.
  - Menampilkan "1–10 dari 37", tombol Sebelumnya/Berikutnya, dan pilihan jumlah per halaman.
  - Disembunyikan bila baris ≤ 10.
  - Halaman kembali ke 1 saat filter atau pencarian berubah. Saat data diperbarui, mis. setelah status diubah, halaman tetap. Bila baris berkurang (mis. setelah hapus), halaman dijepit ke halaman terakhir yang ada.
- **Dipakai di:**
  - `ContentTable` (Pengumuman, Kegiatan), dengan filter dan pencarian yang ada tetap di atas tabel;
  - `AuditLogViewer`;
  - tabel penerima dan daftar kegagalan di `WhatsAppManager`;
  - tiga halaman pastoral (bagian 3).
- **Tidak dipakai di:** tabel Hak Akses, karena berupa matriks centang dan bukan daftar data.

### 3. Kunjungan, Doa, Minat Belajar

- **Judul:** `h2` di dalam komponen (`Kunjungan`, `Permohonan doa`, `Minat belajar`) dihapus, karena judul halaman sudah ada. Section tetap berlabel lewat `aria-label`. Kalimat "Hanya Admin yang dapat melihat data ini…" tetap ada.
- **Kolom tabel:**
  - **Doa:** Nama · Kontak · Isi permohonan (dipotong 2 baris, bisa dibuka penuh) · Masuk (tanggal WITA + umur) · Status · Aksi.
  - **Kunjungan:** Nama · Kontak · Rencana kunjungan (tanggal, jumlah orang) · Pesan · Masuk · Status · Aksi.
  - **Minat Belajar:** Nama · Kontak · Pesan · Masuk · Status · Aksi.
  - Tanda "Ingin dihubungi" pada doa tampil sebagai label kecil di sel Nama.
- **Aksi di kanan:**
  - Pilihan status (dropdown yang sama, nilainya Baru / Sudah didoakan atau Sudah dihubungi / Selesai), lalu tombol **Detail** untuk membuka isi lengkap dalam dialog.
  - Tidak ada aksi hapus baru. Penghapusan tetap lewat retensi.
- Error dan keadaan kosong tetap seperti sekarang.

### 4. Hak Akses (B1)

- **Header tabel** hanya berisi nama peran. Peran yang punya perubahan belum tersimpan diberi titik kecil berwarna dengan teks pembaca layar "belum disimpan".
- **Bilah bawah** muncul saat ada perubahan. Bilah menempel di bawah layar (`sticky bottom-0`) di dalam area tabel, berisi:
  - teks "Ada perubahan pada N peran";
  - tombol **Batal** (kembalikan centang ke data tersimpan);
  - tombol **Simpan perubahan**.
- **Simpan** memanggil API yang ada (`action: "save"` per peran) satu per satu untuk setiap peran yang berubah.
  - Bila satu peran gagal, proses berhenti.
  - Peran yang sudah tersimpan tidak lagi bertanda.
  - Toast menyebut peran yang gagal.
  - Sisa perubahan tetap ada untuk dicoba lagi.
- **Tampilan HP** (pilih satu peran) memakai bilah yang sama, bukan tombol "Simpan hak X" sendiri.
- **Navigasi:** pengguna yang meninggalkan halaman dengan perubahan belum tersimpan tidak dicegah. Itu di luar cakupan.

## Batasan

- Next.js 16, Tailwind, gaya portal yang ada (navy, slate, `min-h-11` untuk target sentuh). Tanpa dependensi baru.
- Teks WhatsApp memakai fungsi pembuat teks yang ada (`worshipGroupText`, `eventGroupText`, `announcementGroupText`, `petugasText`).
- Tes memakai nama dan nomor fiktif.
- Aksesibilitas: tabel memakai `<th scope>`, pagination dan bilah Simpan bisa dipakai lewat keyboard, status dibacakan pembaca layar.

## Keputusan tambahan (keputusan penulis desain, dari pemeriksaan reviewer)

- **Pesan petugas:** `petugasText` mendapat opsi `reminder` (default `false`). Kirim ulang petugas yang gagal tetap memanggil tanpa opsi itu, jadi tes yang ada tetap berlaku.
- **Penahan kirim dobel 60 detik:** sengaja berlaku untuk kedua mode, untuk mencegah klik ganda ke grup. Kirim biasa lalu pengingat dalam 60 detik ditolak dengan pesan yang sama seperti sekarang.
- **"Terakhir dikirim":** tidak membedakan kiriman biasa dari pengingat. Itu cukup, karena gunanya hanya untuk memilih mode awal.
- **Emoji 📢:** dibuang dari awal kedua bentuk teks ibadah (`Jadwal Pelayanan …` dan `INFO …`).
- **Format jam:** tidak diubah. Contoh "18.00 WITA" di atas hanya ilustrasi dari format yang ada.
- **Simpan Hak Akses:**
  - Setelah satu peran tersimpan, hanya draft peran itu yang diganti dengan data server. Perubahan peran lain yang belum tersimpan tidak boleh hilang.
  - Ganti nama, tambah peran, dan hapus peran tetap memakai jalur yang ada, tetapi juga tidak boleh menghapus centang yang belum disimpan.
- **Halaman pastoral:**
  - Status langsung tersimpan saat dropdown diubah, seperti sekarang.
  - Dialog **Detail** hanya menampilkan isi lengkap, tanpa aksi baru. Isi panjang dibuka lewat dialog itu, tanpa ekspansi di dalam sel.
- **Log Audit:** pagination berjalan pada log yang sudah dimuat server. Batas jumlah log dari server tidak berubah.

## Diserahkan ke pembangun

- Bentuk persis props `DataTable` dan `Pagination`, nama berkas, dan cara menguji (unit tes untuk logika pagination dan teks pengingat wajib ada).
- Detail gaya, selama konsisten dengan `ContentTable` sekarang.
- Urutan pengerjaan: komponen tabel dan pagination → halaman pastoral → tabel lama → Hak Akses → pengingat.
