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
