# Kegiatan, flyer, dan Kelompok Kecil: rancangan

Tanggal: 2026-12-04. Permintaan pemilik di sesi yang sama (8 tangkapan layar production v2.7.0).

## Tujuan
Agenda jemaat di beranda dan `/kegiatan` harus tampil benar dan lengkap: nama Kelompok Kecil, rentang tanggal acara multi-hari, flyer potret maupun landscape yang utuh dan bisa diperbesar, petugas ibadah yang tidak salah atau dobel, serta halaman detail untuk setiap kegiatan. Staf bisa mengunggah flyer langsung dari form tanpa flyer itu masuk ke galeri Media.

## Bukan tujuan
- Halaman detail untuk jadwal ibadah (kartu ibadah cukup diarahkan ke kartunya di `/kegiatan`).
- Mengubah tampilan tombol "Rencanakan kunjungan".
- Menu khusus untuk mengelola daftar Kelompok Kecil (saran diambil dari nama yang pernah dipakai).

## Keputusan
| No | Bagian | Keputusan |
| --- | --- | --- |
| 1 | Kelompok Kecil | Kolom baru `worship_services.small_group text null`. Form jenis "Kelompok Kecil (Care Group)" menampilkan input teks "Kelompok" dengan saran (datalist): Yakub, Israel, Abigail, Debora, Maranatha, Imanuel (dari pemilik) ditambah nama yang pernah disimpan. Kelompok baru cukup diketik; tidak perlu ubah kode (keputusan pemilik 2026-12-04). Nilai dipangkas, maksimal 60 karakter. Judul publik dan teks WhatsApp menjadi "Kelompok Kecil Israel"; tanpa pilihan tetap "Kelompok Kecil (Care Group)". |
| 2 | Waktu multi-hari | `formatEventWita` menulis "16 Des 09.00 – 18 Des 09.00 WITA" dan tanggal "16–18 Desember 2026" bila tanggal mulai dan selesai berbeda (WITA). Satu hari tetap seperti sekarang. |
| 3 | Flyer di kartu | Bingkai tetap 16:9, gambar `object-contain` di atas salinan gambar yang sama `object-cover` + blur, sehingga potret dan landscape utuh. Gambar bisa diklik untuk diperbesar memakai `MediaLightbox` yang sudah ada (di halaman detail dan kartu `/kegiatan`; di beranda kartu menuju detail). |
| 4 | Petugas ibadah | `leadRoles` hanya mengembalikan Khotbah/Pembawa Renungan, tanpa cadangan dua petugas pertama. Ringkasan kartu beranda: pengkhotbah bila ada, selain itu catatan ibadah, selain itu kosong. Di `/kegiatan`, "Lihat semua petugas" tidak mengulang peran yang sudah tampil di ringkasan. |
| 5 | Kartu Sabat beranda | `SabbathSection` memakai jadwal rutin terbit (`getPublishedSchedules`) dengan baris seperti kartu "Jadwal ibadah mingguan" di Sekolah Sabat; bila galat/kosong memakai isi tetap yang ada sekarang. Tombol tetap. |
| 6 | Jarak filter | Filter kategori `/kegiatan` diberi jarak atas dari garis bagian sebelumnya; halaman publik lain dengan pola sama ikut diperiksa dan dirapikan. |
| 7 | Unggah flyer di form | Form Kegiatan, Pengumuman, dan Jadwal Ibadah mendapat isian "Flyer (opsional)": pilih dari Media seperti sekarang, atau unggah langsung (lewat `/api/staff/media/upload`, dikecilkan di peramban seperti foto Pelayan, dengan centang izin wajib). Kolom baru `worship_services.flyer_asset_id` (FK ke `media_assets`, `on delete set null`). |
| 7b | Galeri Media | Kolom baru `media_assets.show_in_gallery boolean not null default true`. Unggahan dari form disimpan `false`. Galeri publik dan beranda hanya memuat `true`. Kelola Media mendapat sakelar "Tampilkan di galeri" per item. Aset lama tetap `true`. |
| 8 | Detail kegiatan | Halaman baru `/kegiatan/[slug]` untuk kegiatan terbit: flyer utuh (klik untuk perbesar), judul, tanggal/waktu, lokasi, ringkasan, isi lengkap (teks biasa, baris dipertahankan), tombol kembali. 404 untuk slug tak dikenal/draf. Metadata dan gambar OG dari flyer. Kartu kegiatan di beranda dan `/kegiatan` menuju halaman ini; kartu ibadah menuju `/kegiatan#ibadah-<id>`. |

## Pendekatan yang dipertimbangkan
- Detail kegiatan: (A) halaman baru, dipilih pemilik; (B) gulir ke kartu di `/kegiatan`, ditolak karena isi lengkap tetap tidak tampil.
- Flyer di luar galeri: kategori media baru seperti `pelayan` (tanpa sakelar) vs kolom `show_in_gallery` (dipilih: sesuai usul pemilik ada pilihan tampil/tidak di Kelola Media).
- Bingkai flyer: rasio mengikuti gambar (grid tidak rata) vs bingkai tetap dengan latar blur (dipilih).

## Batasan
- Migration hanya lewat repo; ke production lewat runbook dengan izin pemilik.
- Tidak ada nama anggota asli di tes/fixture; galat DB tidak sampai ke klien.
- Mobile wajib (375 px tanpa geser samping); desain navy/amber.
- RLS: anon tetap hanya membaca aset `published` + `approved`; flyer hasil unggah form mengikuti pola foto Pelayan (izin dicentang → `approved`, terbit otomatis).

## Diserahkan ke pembangun
Nama komponen, letak sakelar di Kelola Media, teks label kecil, dan susunan halaman detail selama mengikuti gaya halaman publik yang ada.
