# Pengumuman: sorotan beranda, halaman pengumuman, dan pengumuman dari kegiatan/ibadah

Tanggal: 15-12-2026 · Status: disetujui pemilik (desain), menunggu plan

## Mengapa

Saat ini pita "Pengumuman Jemaat" di beranda hanya memuat 1 jadwal ibadah bercentang "umumkan" dan 1 pengumuman terbaru,
dengan isi dipotong dua baris. Jemaat tidak bisa membaca pengumuman utuh dan tidak ada tempat untuk melihat semua pengumuman.
Staf juga harus mengetik ulang kegiatan atau jadwal ibadah bila ingin mengumumkannya, dan form pengumuman membingungkan
(perbedaan "Ringkasan" dan "Isi Lengkap" tidak jelas).

Hasil yang diinginkan pemilik:
- Beranda menampilkan **judul** pengumuman saja, besar, berganti otomatis, dan bisa diklik.
- Ada **halaman pengumuman sendiri** yang berisi semua pengumuman dan isi lengkapnya.
- Kegiatan dan jadwal ibadah yang sudah terbit bisa **dijadikan pengumuman tanpa mengetik ulang**: lewat checkbox di form
  Kegiatan, atau lewat tombol di tab Pengumuman.
- Form pengumuman di portal **lengkap dan jelas**.
- Tampilan **wajib rapi dan bagus**, mengikuti gaya situs (navy `#0A2540`, emas sabbath, judul serif italic Cormorant
  Garamond, label mono JetBrains Mono).

## Keputusan pemilik

1. **Ditautkan, bukan disalin.** Pengumuman dari kegiatan/ibadah selalu menampilkan data terbaru sumbernya; jam atau tempat
   yang diubah di kegiatan ikut berubah di pengumuman. Klik membuka halaman sumbernya.
2. **Tampilan beranda: pilihan C** dari mockup: kiri sorotan besar yang berputar (flyer + label jenis + judul serif +
   tanggal + titik penanda), kanan daftar judul lain yang bisa diklik dan tautan "Semua pengumuman →". Di HP menjadi satu
   kolom (sorotan di atas, daftar di bawah).
3. **Halaman `/pengumuman`** berisi semua pengumuman aktif dalam kartu, dengan filter Semua · Kegiatan · Ibadah · Pengumuman.
4. **Isi sorotan**:
   - pengumuman biasa berstatus Terbit, sampai tanggal "Tampil sampai" lewat bila diisi; bila kosong, sampai 30 hari setelah
     `published_at`. Aturan ini juga berlaku untuk pengumuman lama, jadi tidak perlu mengisi data lama;
   - kegiatan Terbit yang dicentang "Jadikan pengumuman", sampai kegiatannya selesai (`ends_at`);
   - jadwal ibadah Terbit yang dicentang "umumkan", sampai tanggal ibadahnya lewat.
   - **Urutan dan batas beranda:** paling banyak 3 acara (kegiatan/ibadah, tanggal terdekat dulu), lalu pengumuman biasa
     terbaru sampai total 6. Bila satu jenis kurang dari jatahnya, sisa tempat diisi jenis lain.
   - **`/pengumuman`** menampilkan semua item aktif dengan urutan yang sama: acara terdekat dulu, lalu pengumuman terbaru.
5. **Form pengumuman** dibuka dengan dua pilihan: "Tulis pengumuman baru" dan "Ambil dari Kegiatan / Jadwal Ibadah".
   - Tulis baru: Judul (tampil besar di beranda), Ringkasan (1–2 kalimat, tampil di daftar), Isi lengkap, Flyer (opsional),
     Tampil sampai (opsional), Status. Tiap isian diberi penjelasan singkat; ada pratinjau kecil tampilan di beranda.
   - Ambil dari: daftar kegiatan dan jadwal ibadah Terbit yang belum diumumkan dan belum lewat; satu klik menyalakan
     pengumumannya.
6. **Form Kegiatan** mendapat checkbox "Jadikan pengumuman (tampil di sorotan beranda)".
7. **Daftar di tab Pengumuman portal** menampilkan juga kegiatan/ibadah yang sedang diumumkan, berlabel "Kegiatan"/"Ibadah",
   dengan aksi "Cabut dari pengumuman" (mematikan centang; kegiatan/ibadahnya tidak terhapus).

## Pendekatan

| | A. Centang di sumber (dipilih) | B. Baris pengumuman bertaut |
|---|---|---|
| Cara | `events.announce` seperti `worship_services.announce`; tampilan menggabungkan tiga sumber | `announcements.event_id` / `worship_service_id`; baris baru per tautan |
| Kelebihan | tidak ada data ganda, cabut = matikan centang, kedaluwarsa otomatis, pola sudah ada | satu tabel untuk semua |
| Kekurangan | daftar portal menggabungkan tiga tabel | dua tempat harus sinkron; aturan hapus/arsip sumber; pola ibadah harus diubah |

Pemilik memilih **A**.

## Bentuk solusi

### Database (satu migration baru, versi setelah `20261213000000`)
- `events.announce boolean not null default false`, dengan komentar seperti `worship_services.announce`.
- `announcements.visible_until date` (nullable). Pengumuman dianggap aktif bila `visible_until >= hari ini` atau, bila
  kosong, `published_at` tidak lebih dari 30 hari yang lalu (tanggal menurut Asia/Makassar). Tanpa pengisian data lama.
- Hak akses mengikuti RBAC yang ada: mengubah `events.announce` = `konten.kelola`; `worship_services.announce` =
  `ibadah.kelola`; `announcements` = `konten.kelola`. Tidak ada hak baru. Kebijakan baca publik tidak berubah (kolom baru
  ikut terbaca lewat policy yang sudah ada). Perubahan tercatat di audit seperti kolom lain.
- pgTAP: kolom ada, default false/null, editor tanpa `konten.kelola` tidak bisa mengubah `events.announce`.

### Data publik
- Satu fungsi gabungan (mis. `getAnnouncementFeed()` di `lib/public/queries.mjs`) yang mengembalikan item seragam:
  `{ kind: "pengumuman"|"kegiatan"|"ibadah", id, title, summary, date_label, sort_at, href, image_url, image_alt }`.
  - pengumuman → `href = /pengumuman/[slug]`, gambar dari `cover_asset_id` (sudah ada `attachCoverUrls`).
  - kegiatan → `href = /kegiatan/[slug]`, gambar dari flyer kegiatan.
  - ibadah → `href` ke `/kegiatan` pada jadwal ibadah itu, gambar dari `flyer_asset_id` bila ada; ringkasan dari daftar
    petugas (`rosterText`).
  - urutan dan batas sesuai keputusan 4 (beranda: maks. 3 acara + pengumuman biasa sampai 6).
- Gambar hanya yang memenuhi aturan tampil publik yang sudah berlaku untuk media.

### Halaman publik
- Beranda: `AnnouncementBanner` diganti komponen sorotan pilihan C. Berganti otomatis ±6 detik; berhenti saat kursor di
  atasnya, saat fokus keyboard di dalamnya, dan bila pengguna memilih "kurangi gerakan" (prefers-reduced-motion). Ada
  tombol sebelumnya/berikutnya dan titik penanda yang bisa diklik, area live yang sopan untuk pembaca layar, dan seluruh
  sorotan dapat diklik. Satu item saja: tanpa rotasi dan tanpa titik. Nol item: bagian tidak tampil.
- `/pengumuman`: judul halaman, filter jenis, kartu (label jenis, judul, ringkasan, tanggal, flyer kecil bila ada).
  Kosong: pesan ramah. Masuk sitemap.
- `/pengumuman/[slug]`: hanya untuk pengumuman biasa yang aktif: judul, tanggal, flyer utuh, isi lengkap (teks biasa
  dengan paragraf, seperti sekarang), tautan kembali. Metadata SEO/OG seperti halaman kegiatan. Tidak aktif/tidak ada → 404.
- Navigasi situs: tambahkan "Pengumuman" bila menu punya tempat yang wajar (keputusan builder, ikuti gaya menu yang ada).

### Portal staf
- Tab Pengumuman: daftar gabungan (pengumuman + kegiatan/ibadah yang diumumkan) dengan label jenis dan status
  aktif/kedaluwarsa; aksi Edit untuk pengumuman, "Cabut dari pengumuman" untuk kegiatan/ibadah.
- Tombol "Tambah" membuka pilihan "Tulis pengumuman baru" / "Ambil dari Kegiatan / Jadwal Ibadah" (keputusan 5).
- Form Kegiatan: checkbox keputusan 6.
- Form Jadwal Ibadah: centang "umumkan" yang sudah ada tetap; labelnya diseragamkan menjadi
  "Jadikan pengumuman (tampil di sorotan beranda)".
- Semua tombol mengikuti hak yang ada (`konten.kelola`, `ibadah.kelola`).

## Batas
- Pengumuman tanpa "Tampil sampai" berhenti tampil 30 hari setelah terbit (keputusan pemilik 15-12-2026).
- Tidak ada pengumuman terjadwal tampil-mulai (hanya "Tampil sampai").
- Tidak ada editor teks kaya; isi tetap teks biasa.
- WhatsApp "Kirim ke grup" tetap untuk pengumuman biasa dan ibadah seperti sekarang; kegiatan tidak ditambahkan.
- Tidak mengubah notifikasi Web Push yang sudah ada.

## Anti-tujuan
- Pengumuman menampilkan jadwal/jam yang sudah tidak berlaku.
- Teks pengumuman terpotong tanpa jalan untuk membaca utuh.
- Carousel yang tidak bisa dihentikan atau diakses keyboard/pembaca layar.
- Tampilan yang tidak rapi di HP (lebar 320–375 px).

## Yang diserahkan ke builder
- Nama komponen, letak berkas, dan pembagian modul (ikuti pola `lib/public/queries.mjs`, `components/sections/`).
- Cara menautkan ibadah ke `/kegiatan` (anchor atau parameter), selama mendarat di jadwal yang benar.
- Bentuk persis pratinjau kecil di form pengumuman.
- Pembaruan tes yang ada (visual Playwright, tes beranda) sesuai tampilan baru.
