# Audit Refactor UI Publik (C14) — Tahap 1–4

Tanggal: 16 Desember 2026. Cakupan: seluruh halaman `frontend/src/app/(public)`, navigasi, footer, dan komponen
bersama. Pembanding: situs produksi (sebelum), branch `development` di `2e0c130` (lokal, data uji fiktif), dan
mockup C14 (kumulatif C7–C14) yang disetujui pemilik. Bukti tangkapan layar disimpan di luar repo (folder bukti
pratinjau milik pemilik), bukan di dokumen ini.

Label sumber keputusan: **[P]** keputusan pemilik (handoff 16-12 atau spec terdahulu), **[B]** asumsi builder,
**[U]** usulan baru yang menunggu persetujuan.

## 1. Inventaris route publik (19 pola)

| Route | Hash pratinjau C14 | Kondisi yang wajib ada |
|---|---|---|
| `/` | `#atas` | sorotan 0/1/banyak item, tanpa foto galeri, tanpa kegiatan, jadwal mingguan kosong (fallback) |
| `/pengumuman` | `#pengumuman` | filter jenis, kosong |
| `/pengumuman/[slug]` | `#pengumuman/paduan-suara` | flyer/tanpa flyer, tidak aktif → 404 |
| `/kegiatan` | `#kegiatan`, `#kegiatan/jadwal` | tab Kegiatan/Jadwal Ibadah, anchor ibadah lama, kosong |
| `/kegiatan/[slug]` | `#kegiatan/<slug>` | poster utuh/zoom, sepanjang hari, .ics, bagikan, 404 |
| `/tentang-kami` | `#tentang-kami` | foto staf (slot), identitas, nilai |
| `/tentang-kami/pelayan-jemaat` | `#…/pelayan-jemaat` | pencarian, periode terbit, kosong |
| `/tentang-kami/pelayan-jemaat/[kelompok]` | enam hash kelompok | izin foto → inisial, kelompok berikutnya, 404 |
| `/media` | `#media`, `#media/album`, `#media/album/pemuda`, `#media/video` | kategori, album, unduh sesuai izin, kosong |
| `/pelayanan` | `#pelayanan` | tiga kartu slot `home_card_*` |
| `/pelajari-alkitab` | `#pelajari-alkitab` | tanpa seri terbit, minat belajar |
| `/pelajari-alkitab/[courseSlug]` | `#…/kasih` | progres lokal, 404 |
| `/pelajari-alkitab/[courseSlug]/[lessonSlug]` | `#…/kasih/1` | selesai/penanda, PDF, ukuran teks |
| `/sekolah-sabat` | `#sekolah-sabat` | katalog Adventech, gagal/memuat |
| `/sekolah-sabat/[quarterId]` | `#sekolah-sabat/2026-04` | daftar pelajaran, salinan tersimpan |
| `/sekolah-sabat/[quarterId]/[lessonId]` | `#…/12` | tujuh hari, hari ini WITA |
| `/sekolah-sabat/[q]/[l]/[dayId]` | `#…/12/01–07` | pembaca, catatan, sebelum/berikut |
| `/kontak` | `#kontak`, `/kontak#berkunjung`, `/kontak#permohonan-doa` | anchor lama tetap jalan |
| `/notifikasi` | `#notifikasi` | tidak didukung, izin ditolak, langganan lama |

Hash C14 `#kontak/sambutan` dan `#kontak/berkunjung` hanyalah pembagian simulasi atas satu route `/kontak`; anchor
publik `/kontak#berkunjung` dan `/kontak#permohonan-doa` dipertahankan. Tidak ada hash router yang dibawa ke produksi.

## 2. Temuan (prioritas, dampak, lokasi, usulan, status)

P1 = merusak keputusan pemilik atau aksesibilitas; P2 = inkonsistensi visual/alur yang terlihat; P3 = penghalusan.

| ID | P | Temuan | Lokasi | Usulan | Status |
|---|---|---|---|---|---|
| A1 | P1 | Waktu Sabat di rail hero, menu HP, dan footer diambil dari konstanta `SABBATH.items[0].time` | `Hero.jsx`, `GlobalNav.jsx`, `GlobalFooter.jsx` | ambil dari Jadwal Rutin terbit (`schedules`), fallback konstanta bila kosong [P] | selesai (belum di-commit) |
| A2 | P1 | Hero belum memuat kalimat C7 dan tombol Jadwal; tes lama melarang tombol jadwal (keputusan 28-11) | `Hero.jsx`, `tests/landing-adventist.test.mjs` | tombol "Jadwal" ke `#jadwal` di beranda; ubah tes dengan alasan keputusan 16-12 [P] | selesai (belum di-commit) |
| A3 | P1 | Sorotan pengumuman hanya jeda saat hover/fokus/reduced motion; tidak ada cara menghentikan rotasi yang mudah ditemukan (WCAG 2.2.2) | `AnnouncementBanner.tsx` | pilihan pengguna (titik, panah, geser) menghentikan rotasi otomatis selama kunjungan; titik aktif memberi tanda "berjalan" [B] — tanpa tombol play/pause terpisah [P] | selesai (belum di-commit) |
| A4 | P1 | Lightbox foto hanya keyboard: tanpa geser, ketuk dua kali, pinch hingga 5×, pan, geser turun menutup, thumbnail | `MediaLightbox.tsx` | penampil layar penuh C12 [P] | selesai (belum di-commit) |
| A5 | P1 | Fokus `#c48723` di mockup ±2,6:1 di atas kertas (gagal 1.4.11) | mockup `P.css` | pertahankan warna fokus aplikasi `#92661c` (≥3:1) [B] | dipertahankan |
| A6 | P2 | Kepala halaman dalam memakai gelombang dan bola blur; tidak ada tautan kembali yang konsisten | `PageHero.jsx` + 13 halaman | satu komponen kepala C14: navy datar, tautan kembali, overline mono, judul + aksen serif [P] | selesai (belum di-commit) |
| A7 | P2 | Animasi masuk hanya sekali (framer `whileInView once`) | `Reveal.jsx` | animasi berulang dua arah, reset setelah keluar 48 px, tanpa menyembunyikan isi bila JS gagal [P] | selesai (belum di-commit) |
| A8 | P2 | Menu HP: judul 30 px tetap → pada layar pendek (≤ 700 px) Notifikasi terdorong ke bawah; Pelayan Jemaat hanya chip | `GlobalNav.jsx` | ukuran berbasis `dvh`, submenu Pelayan Jemaat bertingkat, chevron SVG sejajar [P] | selesai (belum di-commit) |
| A9 | P2 | Dropdown desktop Pelayan Jemaat berupa flyout samping; C14 memakai submenu bertingkat di panel yang sama | `GlobalNav.jsx` | buka saat hover/fokus/klik/ketuk [P] | selesai (belum di-commit) |
| A10 | P2 | Footer tanpa "Buka rute", "Hubungi jemaat", "Kembali ke atas" | `GlobalFooter.jsx` | ikuti C14 [P] | selesai (belum di-commit) |
| A11 | P2 | Beranda: gelombang, kartu poster 4:5 berlapis, marquee; C14 memakai baris editorial | `components/sections/*` | ikuti urutan C14: hero → sorotan → jadwal → agenda → galeri → pelayanan digital → datang [P] | selesai (belum di-commit) |
| A12 | P2 | Bagian datang memakai foto `home_visit`; C14 memakai model 3D tanpa foto pembuka | `VisitCTA.jsx` | model 3D lazy, foto `home_visit` menjadi fallback bila WebGL gagal [P]/[B] | selesai (belum di-commit) |
| A13 | P2 | Webfont tidak dimuat; mockup merender Noto Sans/Cormorant/JetBrains, aplikasi jatuh ke font sistem | `tailwind.config.ts` | tetap fallback sesuai keputusan OPS-FONT 17-11 [P]; memuat font OFL = keputusan baru **K-1** [U] | menunggu keputusan |
| A14 | P3 | `html{scroll-behavior:smooth}` di mockup mengganggu pemulihan posisi App Router | mockup | tidak dibawa; smooth hanya untuk anchor dalam halaman [B] | dipertahankan |
| A15 | P3 | Label 8 px di rail mockup pada 320 px | mockup | minimal 9 px [B] | selesai (belum di-commit) |
| A16 | P3 | `/pengumuman` belum ada di produksi (hanya di `development`) | deploy | tidak berubah; dicatat untuk rilis | info |

### Kekurangan mockup yang tidak dibawa
Data, foto (`demo9.png`, Unsplash), video `ilustrasi11.mp4`, tanggal contoh 16/19 Desember, teks "Pratinjau"/"Contoh",
simulasi sukses formulir, simulasi notifikasi, redirect pelajaran lain ke domain produksi, jam 08.45 tertulis tetap,
dan `.ics` berawalan "[Contoh]". Semuanya diganti integrasi asli atau keadaan kosong.

## 3. Animasi dan transisi (tahap 2)

- Header: transparan di atas hero, solid setelah 24 px; tinggi 72 px (HP), 120 px dengan baris utilitas (≥1280).
- Menu layar penuh: latar memudar 280 ms, tautan naik bertahap 55–60 ms per butir, ikon tutup berputar; tutup memudar
  300 ms (langsung bila reduced motion). Escape menutup dan fokus kembali ke tombol menu.
- Judul hero: tiga baris naik bertahap, garis emas "Bersama" tumbuh dari kiri. Foto HP sedikit membesar (≤1,9 %) saat
  scroll; desktop parallax ringan. Keduanya mati saat reduced motion.
- Bagian: kelas `arriving` ditambahkan saat masuk viewport, dihapus setelah keluar lebih dari 48 px (observer bersama,
  satu instans per halaman). Isi selalu terlihat tanpa JS karena animasi memakai `animation-fill-mode: backwards`.
- Rotasi sorotan berhenti saat tab tidak aktif (`document.hidden`), dialog terbuka, hover mouse, fokus keyboard,
  reduced motion, atau setelah pengguna memilih item.

## 4. Tipografi, warna, spacing, aksesibilitas, performa (tahap 3)

- Warna: navy `#0A2540`/`#081F37`, emas `#ECAE40`, kertas `#FCFAF6`, aksen teks emas tua `#87530B` (≥4,5:1 di kertas),
  aksen di navy `#F5C464`. Garis `#152B4529`.
- Tipografi: judul 780–900 dengan `letter-spacing` negatif, aksen `em` serif italic 1,13–1,22×, overline mono
  uppercase 10–11 px `0.2em`. Isi 16 px / 1,63–1,75. Tidak ada font tambahan (A13).
- Target sentuh ≥ 44 px untuk semua tombol, titik sorotan, tab, chip; fokus terlihat 2–3 px.
- Overflow: tidak memakai `overflow-x:hidden` global; elemen lebar (`.mountain` 220 %) dipotong oleh section.
- Performa: halaman tetap server component; hanya hero, nav, sorotan, galeri, model 3D, dan penampil foto yang client.
  Three.js dimuat dinamis hanya saat model ±480 px dari viewport, tidak masuk bundle route lain.

## 5. Matriks fitur lama → target (tahap 4)

| Fitur | Keputusan | Perilaku target | Tes |
|---|---|---|---|
| Menu desktop tiga grup + CTA Pelajari Alkitab | [P] | tetap; Pelayan Jemaat bertingkat dengan enam kelompok | `landing-adventist`, `p6-007`, visual nav |
| Utilitas Kunjungi Gereja + Notifikasi | [P] | tetap di baris atas desktop dan di menu HP | `p6-mobile-nav-notifications` |
| Header transparan hanya bila ada hero (CSS `:has`) | [P] p6-007 | tetap | `p6-007` |
| Menu HP: Tentang Kami bisa dilipat, Escape menutup | [P] | tetap + Pelayan Jemaat bertingkat | `p6-mobile-nav…`, visual |
| Skip link, `main#konten-utama` | [P] | tetap | `p1-002-a11y` |
| Sorotan: urutan, jatah 3+6, aturan WITA, href sumber | [P] spec 15-12 | tidak berubah (hanya tampilan) | `p6-017`, `announcements.spec` |
| Rotasi ±6 dtk, jeda hover/fokus, titik, reduced motion | [P] | tetap + berhenti setelah pilihan pengguna | unit baru |
| Tiga kartu pelayanan `home_card_*` + `sectionImage` | [P] | tetap, gaya C14 | `p6-016-site-polish` |
| Galeri beranda klik membuka foto, tanpa ikon kotak | [P] | tetap, penampil C12 | `p6-016-site-polish` |
| Jadwal Rutin dari portal (`schedules`) | [P] | dipakai di hero, jadwal beranda, menu, footer | unit baru |
| Agenda beranda (`homeAgenda`) | [P] | baris kegiatan C14 ke detail kegiatan | `p6-015-public` |
| Flyer utuh, zoom poster, .ics WITA, bagikan URL asli | [P] | tetap, tata letak C14 (fakta sebelum poster di HP) | `p6-015`, `p6-016-poster-card` |
| Pelayan: periode, izin foto, inisial, pencarian | [P] | kartu 4:5 dua kolom, sorot hasil pilihan | `p6-009`, `p6-012`, `p6-013` |
| Media: kategori, album, unduh satuan/ZIP sesuai izin server | [P] | tetap; tampilan tab C14 | tes `media-*` |
| Pembaca Alkitab: progres, penanda, PDF, ukuran teks | [P] | tetap | `p3-002-*`, `p6-004` |
| Sekolah Sabat: semua triwulan/minggu/hari di dalam situs | [P] | route Adventech yang ada, desain C14 | `p4-*`, `sabbath-reader.spec` |
| Kontak: Turnstile, persetujuan, retensi, validasi server | [P] | tetap; tampilan C14 | `p3-005-*` |
| Notifikasi: 4 kategori, default mati, berhenti semua | [P] | tetap; sakelar C14 | `p5-003-*` |
| PWA, service worker, salinan tersimpan | [P] | tidak disentuh | `p5-001`, `pwa.spec` |
| Portal staf, RBAC, RLS, skema | [P] | tidak disentuh | `p2-*`, `p7-*`, pgTAP |

## 6. Keputusan terbuka
- **K-1** Memuat Noto Sans, Cormorant Garamond, JetBrains Mono (lisensi OFL, di-host sendiri lewat `next/font`) agar
  tampilan sama dengan mockup di semua perangkat. Bertentangan dengan keputusan OPS-FONT 17-11, jadi tidak dikerjakan.
- **K-2** Sumber video resmi: belum ada tabel video; tab Video memakai tautan kanal YouTube resmi dan keadaan kosong.
  Integrasi daftar video memerlukan usulan backend terpisah.
