# Spesifikasi Final Refactor UI Publik (C14)

Tanggal: 16 Desember 2026. Dasar: handoff pemilik 16-12, mockup C14 (kumulatif C7–C14), audit
`2026-12-16-refactor-ui-publik-audit.md`. Spesifikasi ini hanya mengubah tampilan dan interaksi halaman publik.
Data, query, API, skema, RLS, RBAC, PWA, dan portal staf tidak berubah.

## Prinsip
1. Mockup adalah acuan visual dan interaksi, bukan sumber kode atau data. Next.js App Router, server component, dan
   query `lib/public/queries.mjs` tetap menjadi sumber kebenaran.
2. Satu bahasa visual: kepala navy datar + kertas `#FCFAF6`, baris bergaris tipis alih-alih kartu bertumpuk, judul
   tebal dengan satu aksen serif italic, overline mono uppercase.
3. Mobile-first; desktop menambah kolom, bukan konten.
4. Isi tidak pernah bergantung pada JavaScript untuk terlihat.

## Token (globals.css, `@layer components`)
| Token/kelas | Nilai |
|---|---|
| `--paper` | `#FCFAF6` (latar body publik) |
| `--rule` | `rgb(21 43 69 / .16)` di kertas, `rgb(255 255 255 / .22)` di navy |
| `--accent` | `#87530B` di kertas, `#F5C464` di navy (`.on-navy`) |
| `.eyebrow-c14` | mono 10–11 px, `0.2em`, uppercase, warna `--accent` |
| `.title-accent` / `em` dalam judul | serif italic 600, 1,13–1,22×, warna `--accent` |
| `.link-arrow` | teks 14 px 700 emas tua, panah bergeser 3 px saat hover |
| `.row` | baris ≥ 61 px dengan garis atas, panah di kanan |
| `.wrap` | maks 1240 px, padding `clamp(19px,5vw,70px)` |
| `.arriving` | animasi `liftIn` 720 ms `cubic-bezier(.22,1,.36,1)` + `--delay` |

Font tetap stack yang ada (keputusan OPS-FONT); lihat K-1 di audit.

## Komponen bersama (dipakai ulang)
| Komponen | Berkas | Kontrak |
|---|---|---|
| `Reveal` | `components/motion/Reveal.jsx` | API lama (`delay`, `className`) + animasi berulang via observer bersama (`lib/motion/arrive.js`) |
| `PageHero` | `components/sections/PageHero.jsx` | API lama + `back={{ href, label }}`; navy datar C14, satu `h1` |
| `Accent` | sama | serif italic emas |
| `RowLink` | `components/ui/RowLink.jsx` | `{ href, children, meta? }` baris dengan panah |
| `SectionTitle` | `components/ui/SectionTitle.jsx` | `{ overline, children, id, tone }` → overline + `h2` |
| `sabbathTime(schedules)` | `lib/weekly-schedule.*` | waktu Sekolah Sabat dari Jadwal Rutin terbit, fallback `SABBATH` |
| `PhotoViewer` | `components/media/MediaLightbox.tsx` | penampil layar penuh C12, API lama |

## Halaman
- **Header/menu**: sesuai C14. Desktop ≥1280: baris utilitas (Kunjungi Gereja, Notifikasi, Menu) + tiga grup serif +
  CTA Pelajari Alkitab. Panel dropdown kertas berbaris; Pelayan Jemaat membuka submenu (Semua + enam kelompok) saat
  hover/fokus/klik/ketuk. HP: tombol bulat → menu layar penuh: Beranda, Tentang Kami (lipat; berisi Tentang Kami dan
  Pelayan Jemaat bertingkat), Pengumuman, Kegiatan, Media, Pelayanan, Sekolah Sabat, Kontak; bawah: lambang + waktu
  Sabat, Pelajari Alkitab, Saya Ingin Berkunjung, Notifikasi. Ukuran baris `clamp(…dvh…)` agar Notifikasi terlihat
  di layar 568–700 px saat submenu tertutup; daftar tetap dapat digulir.
- **Beranda**: hero (foto `home_hero`/bawaan, kalimat C7, tombol Pelajaran Sekolah Sabat + Jadwal, rail Sabat dari
  data) → sorotan pengumuman (navy) → `#jadwal` Beribadah bersama (Jadwal Rutin + ayat) → agenda (navy, baris
  kegiatan) → galeri (grid 1 besar + 2) → pelayanan digital (tiga kartu foto slot) → datang (rute, FAQ, model 3D).
- **Halaman dalam**: `PageHero` C14 dengan tautan kembali ke induk. Isi memakai baris dan grid C14 per halaman sesuai
  hash C14 terkait (lihat audit §1).
- **Media**: penampil foto C12 — layar penuh tanpa bingkai, thumbnail, geser kiri/kanan, ketuk dua kali 2,4×,
  pinch hingga 5×, pan, geser turun menutup saat skala 1, panah keyboard, `+`/`-`/`0`, Escape, fokus kembali.
  Navigasi mengikuti daftar terfilter. Tombol unduh hanya bila server menyatakan boleh (`public_download_enabled`).
- **3D**: `three` dimuat dinamis (±480 px sebelum viewport), geometri dari `model2.js` C14, rotasi terbatas,
  zoom + reset di bawah kanvas, `touch-action: pan-y`, dibersihkan saat unmount. Gagal WebGL → foto `home_visit`.
  Teks menyatakan model adalah perkiraan dari satu foto.

## Keadaan
Kosong, memuat (`loading.tsx` yang ada), gagal (`error.tsx`), 404 (`not-found.tsx`), tanpa media (stamp navy dengan
ikon), teks panjang (`overflow-wrap:anywhere` pada judul baris).

## Uji
Unit `node --test` untuk kontrak komponen (render statis) dan helper; Playwright untuk overflow lima viewport, menu,
reduced motion, penampil foto; `test:a11y` axe; `test:all`. Snapshot visual diperbarui hanya setelah inspeksi.

## Rollback
Setiap bagian satu commit. Revert commit bagian tersebut mengembalikan tampilan lama tanpa migrasi data.
