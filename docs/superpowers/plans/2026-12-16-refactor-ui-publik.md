# Rencana Implementasi Refactor UI Publik (C14)

Spec: `docs/superpowers/specs/2026-12-16-refactor-ui-publik-design.md`. Branch lokal `feat/refactor-ui-publik` dari
`development` `2e0c130` (sudah memuat PR #194). Tidak ada push/PR/deploy tanpa instruksi pemilik.

Setiap tugas: tulis/ubah tes yang gagal → implementasi → `npm run test:routes` + tes terkait → cek visual di
`npm run dev` (390×844 dan 1440×900) → commit konvensional berbahasa Indonesia.

| # | Tugas | Berkas utama | Tes | Commit |
|---|---|---|---|---|
| 1 | Token, `Reveal` berulang, `PageHero` C14, `RowLink`, `SectionTitle` | `globals.css`, `motion/Reveal.jsx`, `lib/motion/arrive.js`, `sections/PageHero.jsx`, `ui/*` | `refactor-ui-fondasi.test.mjs` (baru), `p6-016-site-polish` | `feat(ui): fondasi visual C14 dan animasi masuk berulang` |
| 2 | Waktu Sabat dari data | `lib/weekly-schedule.*`, `layout/*`, `(public)/layout.tsx` | unit `sabbathTime` | `feat(jadwal): ambil waktu Sabat dari jadwal rutin` |
| 3 | Header, dropdown, menu HP, footer | `layout/GlobalNav.jsx`, `layout/GlobalFooter.jsx` | `landing-adventist`, `p6-007`, `p6-mobile-nav…`, `p6-010`, visual nav | `feat(navigasi): header, menu, dan footer C14` |
| 4 | Hero + sorotan | `sections/Hero.jsx`, `sections/AnnouncementBanner.tsx` | `landing-adventist` (tombol Jadwal), unit sorotan | `feat(beranda): hero dan sorotan pengumuman C14` |
| 5 | Jadwal, agenda, galeri, pelayanan digital, datang + 3D | `sections/*`, `pages/HomePage.jsx`, `three` | `p6-016-site-polish`, `p6-015-public` | `feat(beranda): bagian jadwal, agenda, galeri, dan kunjungan C14` |
| 6 | Tentang Kami, Pelayan Jemaat | `pages/TentangKamiPage.jsx`, `pages/ServantsPage.tsx`, `sections/ServantCard.tsx` | `p6-009`, `p6-012`, `p6-013` | `feat(tentang): halaman tentang dan pelayan C14` |
| 7 | Pengumuman, Kegiatan, detail | `pengumuman/*`, `pages/KegiatanPage.jsx`, `kegiatan/[slug]` | `p6-015`, `p6-016-poster-card`, `p6-017`, `announcements.spec` | `feat(kegiatan): daftar dan detail bulletin C14` |
| 8 | Media + penampil C12 | `pages/MediaPage.tsx`, `media/MediaLightbox.tsx` | tes `media-*`, unit penampil | `feat(media): galeri dan penampil foto C12` |
| 9 | Pelayanan, Pelajari Alkitab, Sekolah Sabat | `pages/PelayananPage.jsx`, `pelajari-alkitab/*`, `pages/Sabbath*`, `SekolahSabatPage.jsx` | `p3-*`, `p4-*`, `sabbath-*.spec`, `bible-reader.spec` | `feat(belajar): pembelajaran dan Sekolah Sabat C14` |
| 10 | Kontak, notifikasi | `pages/KontakPage.jsx`, `forms/*`, `notifications/NotificationCentre.tsx` | `p3-005-*`, `p5-003-*` | `feat(kontak): kontak, kunjungan, doa, dan notifikasi C14` |
| 11 | Integrasi akhir | — | `test:all`, `playwright test`, `test:a11y`, konfigurasi reader/PWA | `test(ui): perbarui acuan visual setelah refactor C14` |

## Data uji
Supabase lokal (Podman) berisi data fiktif berlabel "contoh" untuk QA: kegiatan (sepanjang hari/berjam, dengan/tanpa
poster), pengumuman, ibadah, jadwal rutin, lima pelayan tanpa foto, album dan lima foto turunan foto gedung, satu
seri pelajaran. Tidak ada data asli, tidak ada pengiriman formulir atau notifikasi ke layanan luar.

## Risiko
| Risiko | Mitigasi |
|---|---|
| Snapshot visual lama berubah | perbarui setelah inspeksi, alasan di commit |
| Tes kontrak sumber mengunci kelas lama | ganti assertion dengan kontrak setara untuk desain baru, bukan dihapus |
| Three.js menambah bundle | impor dinamis di satu komponen client; ukur bundle beranda |
| Font fallback membuat tampilan beda dari mockup | K-1 menunggu keputusan pemilik |

## Status implementasi (16-12-2026)
Tugas 1–11 selesai di branch lokal, **belum di-commit** atas instruksi pemilik ("jangan push atau commit dulu"). Satu-satunya
commit branch ini adalah dokumen tahap 1 (`02b6835`). Pemecahan commit per tugas di tabel di atas tetap berlaku saat
pemilik mengizinkan commit.

### Keputusan teknis selama implementasi
| Keputusan | Alasan |
|---|---|
| `three@0.181.2` (versi tetap) untuk model gereja 3D, diimpor dinamis saat bagian kunjungan mendekati layar (rootMargin 480 px) | tidak menambah bundle awal; foto `home_visit` menjadi fallback bila WebGL gagal |
| Tidak ada `revalidate` berbasis waktu di `(public)/layout.tsx`; menerbitkan Jadwal Rutin memanggil `revalidatePath("/", "layout")` | `revalidate` di layout mengubah halaman statis (mis. `/kontak`) menjadi ISR dengan `stale-while-revalidate`; Chrome lalu menyajikan salinan basi dari cache HTTP saat offline, melewati halaman offline service worker (tertangkap `pwa.spec`) |
| `PageHero` menerima `back` berupa satu tautan, larik jejak (`nav` "Jejak halaman"), atau `null` | satu komponen kepala untuk semua halaman dalam; breadcrumb pelajaran tetap ada |
| `ReaderTypeTools` (A−/A+) di pembaca pelajaran dan Sekolah Sabat; preferensi di `localStorage` dalam `try` | browser yang menolak penyimpanan tetap bisa membaca (tertangkap `bible-reader.spec`, `sabbath-notes.spec`) |
| Rel hari Sekolah Sabat (`lib/sabbath/week.mjs`) dihitung dari periode triwulan Adventech | pelajaran dan bacaan harian minggu ini dibuka di situs sendiri, tanpa tanggal contoh |
| Komponen lama `SabbathMarquee`, `WaveEdge`, `CreationGrid`/`GridGuides`, `KineticLines` tidak dihapus | masih dirujuk tes kontrak lama; penghapusan perlu keputusan terpisah |

### Tes yang diubah (dengan alasan)
| Tes | Perubahan | Alasan |
|---|---|---|
| `landing-adventist.test.mjs` | kartu aksi tidak lagi memakai `wave-edge` | C14 memakai bagian datar (mockup disetujui pemilik 16-12) |
| `p6-016-site-polish.test.mjs` | lencana kunjungan → tautan rute + model 3D dengan fallback foto | bagian "Datang" C14 |
| `public-routes.spec.ts` (menu HP) | viewport 390×420 | menu C14 setinggi 548 px muat penuh di 620 px; layar pendek tetap menguji gulir menu di bawah Lenis |
| `public-routes.spec.ts` (Lenis setelah navigasi) | halaman awal `/notifikasi` | `/kontak` C14 kini lebih panjang dari `/tentang-kami` |
| `sabbath-reader.spec.ts` | tunggu `load` sebelum mengukur lebar | sebelum stylesheet fixture dimuat, tabel tanpa gaya selebar 3969 px di semua viewport |
| `public-routes.spec.ts-snapshots/home-desktop` | acuan diperbarui setelah inspeksi | beranda C14 |
| Ditambahkan | `refactor-ui-fondasi.test.mjs` (7 tes), `site-section-media-queries.test.mjs` (revalidasi layout) | fondasi, pencarian pelayan, `.ics`, gestur penampil, minggu Sekolah Sabat |

### Hasil verifikasi (build produksi lokal, Supabase lokal di Podman)
| Suite | Hasil |
|---|---|
| `npm run test:all` (typecheck, lint, build, `node --test`) | lulus; 806/806; lint 0 error, 1 warning lama di `media-manager-album-ui.test.mjs` |
| `public-routes`, `sabbath-reader`, `announcements`, `pwa`, `pwa-stored-copy` | 86/87 pada putaran terakhir; `announcements` gagal sekali lalu lulus 3/3 saat diulang (flaky) |
| `bible-reader.config` | 11/11 |
| `staff-courses.config` | 22/22 |
| `sabbath-notes.config` | 6/6 |
| `test:a11y` (axe WCAG 2.2 AA, lokal, tanpa performa) | 37/37 |
| Sapuan overflow 16 route × 10 ukuran (320–1440, termasuk 844×390) + reduced motion | 192 pemeriksaan, tanpa overflow dan tanpa teks tak terlihat |

Belum diuji: HP fisik (hanya emulasi Chromium), Safari/Firefox, performa di perangkat kelas menengah nyata, Turnstile
asli (kunci lokal tidak ada), dan pengiriman formulir/notifikasi sungguhan (sengaja tidak dilakukan).
