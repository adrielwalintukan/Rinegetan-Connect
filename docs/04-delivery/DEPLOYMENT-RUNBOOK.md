# Runbook Deployment Phase 2

## Tujuan

Men-deploy pilot secara repeatable tanpa membocorkan rahasia, melewati migration tanpa perubahan manual tak terlacak, dan menyediakan rollback yang realistis.

## Prasyarat

- Project Supabase Singapore aktif dan project reference tersimpan di vault operasional.
- Domain produksi belum menjadi prasyarat pilot preview, tetapi wajib sebelum rilis publik produksi.
- Admin gereja telah menetapkan pemilik deployment, pemilik database, dan pemilik backup.
- Semua migration, RLS test, lint, typecheck, unit test, E2E penting, dan build lulus di commit kandidat rilis.
- Vercel dan Supabase berada pada paket yang masih sesuai batas/persyaratan penggunaan.

## Urutan deploy

1. Pastikan working tree bersih dan kandidat rilis memiliki commit yang dapat diidentifikasi.
2. Periksa environment target: URL Supabase dan publishable key benar; service-role key hanya ada di server bila memang dipakai.
3. Jalankan backup terenkripsi bila ada migration yang menyentuh struktur atau data.
4. Terapkan migration dari repository dengan Supabase CLI pada project target. Jangan menempel SQL yang tidak masuk source control ke production.
5. Jalankan test RLS terhadap environment yang aman dan lakukan smoke test role Admin/Editor.
6. Buat preview deployment Vercel; cek rute publik, login staff, publish/archival, dan galeri.
7. Promote ke production hanya setelah penanggung jawab menyetujui bukti hasil dan perubahan konten.
8. Catat commit, waktu, actor, migration terakhir, dan hasil smoke test dalam delivery record.

## Region fungsi untuk deployment berikutnya

Root deployment Next.js adalah `frontend/`. File `frontend/vercel.json` menetapkan satu region fungsi, `sin1` (Singapore), agar dekat dengan database Singapore. Ini konfigurasi source untuk deployment berikutnya; menambah file lokal tidak memindahkan fungsi production. Perubahan ini tidak memindahkan database, tidak menentukan region CDN statis, dan tidak memerlukan perubahan paket.

Sebelum promote, reviewer memeriksa preview dari commit kandidat, deployment summary yang menunjukkan region fungsi `sin1`, rute dinamis/proxy media, kontrol akses, dan smoke test. Header respons saja belum cukup membuktikan semua fungsi berpindah. Promote production memerlukan persetujuan eksplisit penanggung jawab; jangan melakukan promote hanya karena konfigurasi telah di-merge. Catat region yang benar-benar teramati pada preview dan setelah promote yang disetujui.

Acuan resmi, diperiksa 18 Oktober 2026: [konfigurasi region fungsi Vercel](https://vercel.com/docs/functions/configuring-functions/region) dan [daftar region Vercel](https://vercel.com/docs/regions).

## Penanda rilis Phase 2

Tag anotasi lokal `v2.0.0` dibuat pada commit rilis `main` `0615e638e902a310c9d7d5d61fc7876f51bb0ffb`. Tag lokal belum berarti tersedia di remote. Tag ini dipublikasikan ke remote pada 24 Oktober 2026 setelah persetujuan pemilik (OPS-005); langkah di bawah tetap menjadi acuan verifikasi. Verifikasi dari root repository dengan PowerShell 5.1:

```powershell
$phase2ReleaseCommit = '0615e638e902a310c9d7d5d61fc7876f51bb0ffb'
$phase2TagCommit = git rev-parse 'v2.0.0^{commit}'
if ($LASTEXITCODE -ne 0) { throw 'Tag lokal tidak dapat dibaca.' }
if ($phase2TagCommit -ne $phase2ReleaseCommit) { throw 'Target tag lokal tidak cocok dengan rilis Phase 2.' }
$phase2TagType = git cat-file -t refs/tags/v2.0.0
if ($LASTEXITCODE -ne 0) { throw 'Tipe tag lokal tidak dapat dibaca.' }
if ($phase2TagType -ne 'tag') { throw 'v2.0.0 harus berupa tag anotasi.' }
git ls-remote --tags origin refs/tags/v2.0.0 'refs/tags/v2.0.0^{}'
if ($LASTEXITCODE -ne 0) { throw 'Status tag remote belum dapat diperiksa.' }
```

Jika remote belum memiliki tag dan publikasi tag sudah disetujui, jalankan perintah berikut setelah verifikasi di atas. Bila nama tag sudah dipakai target lain, hentikan dan review; jangan gunakan force atau memindahkan tag rilis.

```powershell
git push origin refs/tags/v2.0.0
if ($LASTEXITCODE -ne 0) { throw 'Publikasi tag gagal; periksa hasil tanpa force push.' }
git ls-remote --tags origin refs/tags/v2.0.0 'refs/tags/v2.0.0^{}'
if ($LASTEXITCODE -ne 0) { throw 'Publikasi tag belum terverifikasi di remote.' }
```

## Smoke test produksi

- Beranda dan enam rute Phase 1 merespons serta navigasi mobile berfungsi.
- Konten Draft/Archived tidak muncul melalui halaman publik.
- Editor dapat membuat dan menerbitkan konten, tetapi tidak masuk halaman staff Admin dan tidak dapat hard-delete.
- Admin dapat membaca audit log dan mengelola staff.
- Media tanpa consent/yang di-hide tidak muncul, termasuk pada koleksi unduhan baru.
- Tidak ada error yang menampilkan detail database atau rahasia.

## SEO dan metadata

Diperiksa setiap kali rilis, cukup dengan permintaan HTTP biasa:

```powershell
foreach ($p in @('/sitemap.xml','/robots.txt','/opengraph-image','/icon.svg','/icon-192.png','/icon-48.png')) {
  $r = Invoke-WebRequest "https://www.gmahkrinegetan.web.id$p" -UseBasicParsing
  "$p -> $($r.StatusCode) $($r.Headers['Content-Type']) $($r.RawContentLength)"
}
```

- `/sitemap.xml` harus 200 `application/xml`, seluruh `<loc>` memakai domain produksi, dan hanya memuat kursus/pelajaran berstatus Published.
- `/robots.txt` harus 200 dan memuat baris `Sitemap:` yang benar.
- `/opengraph-image` harus 200 `image/png` sekitar 60 KB.
- `/icon-192.png` dan `/icon-48.png` harus 200 `image/png` dengan ukuran persis 192 dan 48 piksel. Keduanya persegi dan kelipatan 48, syarat ikon Google Search. `/icon.svg` harus 200 `image/svg+xml` untuk tab peramban dan `logo` structured data.
- Pada HTML setiap halaman publik, `rel="canonical"` harus sama persis dengan `og:url`, dan `og:image` harus menunjuk `/opengraph-image`. Ini berlaku juga untuk rute dinamis reader Sekolah Sabat (`/sekolah-sabat/[quarterId]` dan turunannya); tanpa itu Google mengindeks materi reader di bawah URL beranda.
- Rute dinamis dengan identifier invalid harus menjawab 404, dan metadata-nya tidak boleh memakai `canonical` yang bisa dirayapi.
- Judul beranda harus deskriptif (`GMAHK Rinegetan — Gereja Advent Tondano, Minahasa`), bukan `Beranda | GMAHK Rinegetan`.
- Setiap halaman harus memuat satu blok `application/ld+json` bertipe `Church` berisi `address`, `geo`, `hasMap`, dan `openingHoursSpecification`. Blok ini tidak boleh memuat `telephone`, `email`, atau nomor jalan sampai gereja mengonfirmasinya.
- `NEXT_PUBLIC_SITE_URL` di-inline saat build. Mengubahnya wajib diikuti redeploy, bukan sekadar disimpan di dashboard.

### Pemeriksaan rilis PWA (P5-001)

- `/manifest.webmanifest` harus 200 `application/manifest+json` dan memuat `start_url: "/"`, `display: "standalone"`, serta ikon 192 `any`, 512 `any`, dan 512 `maskable`.
- `/icon-512.png`, `/icon-maskable-512.png`, dan `/apple-icon-180.png` harus 200 dengan ukuran persis sesuai namanya. Ketiganya dihasilkan dari `public/icon.svg` lewat `node scripts/generate-pwa-icons.mjs`; jangan menyunting PNG-nya langsung.
- `/sw.js` harus 200 dengan `Cache-Control: no-cache` dan `Service-Worker-Allowed: /`. Skrip worker yang ter-cache akan memaku pengunjung pada shell lama.
- `/offline` harus 200 dan tidak boleh `noindex`-nya hilang.
- Setelah rilis, buka situs di peramban yang mendukung PWA: service worker harus berstatus `activated` dan prompt instalasi tersedia. `node tests/helpers/check-installability.mjs <origin>` mencetak penilaian Chrome (`INSTALLABLE: yes`) tanpa perlu UI.
- `node tests/helpers/check-offline-shell.mjs <origin>` membuktikan shell bekerja offline di origin itu: tepat satu cache bernama build id, tidak ada entri `/staff`/`/api`/`/auth`/reader, halaman shell dirender dari cache saat jaringan diputus, dan `/staff` tidak pernah diputar dari cache.
- `node tests/helpers/check-update-banner.mjs <origin>` membuktikan banner "Versi baru" muncul saat worker diganti dan tombol "Muat ulang" mengganti controller dengan tepat satu reload dokumen.
- `node tests/helpers/check-stored-copy-notice.mjs <origin>` membuktikan penanda salinan tersimpan (P5-002): tidak muncul pada kunjungan segar, menyebut umur salinan, menampilkan **Perbarui** saja di bawah 24 jam, menambah **Pulihkan** pada salinan ≥ 24 jam, dan kedua tombol benar-benar menghapus penanda.
- `node tests/helpers/check-offline-fallback-stable.mjs <origin>` membuktikan halaman offline tetap tampil setelah hidrasi. Tanpa ini, chunk yang tidak ter-cache membuat `ChunkLoadError` dan error boundary menimpa halaman offline dengan "Halaman belum dapat ditampilkan".
- Muat ulang halaman sekali dan pastikan tidak ada banner "Versi baru" pada kunjungan biasa; banner hanya boleh muncul setelah build baru benar-benar terpasang.
- Jika shell rusak di lapangan, jalur pemulihannya adalah `RESET_CACHE` (menghapus semua cache) lalu muat ulang. Cache juga diberi nama menurut build id, sehingga rilis berikutnya menghapus cache lama secara otomatis.
- Batas: cache tidak boleh memuat `/staff`, `/api`, `/auth`, `/sekolah-sabat`, atau `/pelajari-alkitab`. Uji ini otomatis di `tests/visual/pwa.spec.ts`, tetapi periksa juga setelah mengubah daftar rute.


Pemeriksaan cepat structured data setelah rilis:

```powershell
$h = (Invoke-WebRequest "https://www.gmahkrinegetan.web.id" -UseBasicParsing).Content
[regex]::Match($h,'<title>([^<]*)</title>').Groups[1].Value
([regex]::Matches($h,'application/ld\+json')).Count
```

Untuk validasi semantik, tempel URL produksi ke **Rich Results Test** (`search.google.com/test/rich-results`) atau **Schema Markup Validator** (`validator.schema.org`).

Pengiriman sitemap ke Google Search Console (dilakukan pemilik, sekali per properti):

1. Buka `search.google.com/search-console` dan pilih properti domain `gmahkrinegetan.web.id`.
2. Menu **Indexing** lalu **Sitemaps**.
3. Isi `sitemap.xml`, klik **Submit**.
4. Status awal "Couldn't fetch" atau "Discovered" adalah normal; pemrosesan butuh beberapa jam sampai beberapa hari.

Cache pratinjau tautan pada WhatsApp/Facebook dapat bertahan setelah `og:image` berubah. Untuk memaksa ambil ulang, gunakan Sharing Debugger Facebook atau kirim ulang tautan dengan parameter kueri baru.

## WhatsApp lewat WAHA

- Env server-only, diisi di Vercel (Production dan Preview) serta `frontend/.env.local`: `WAHA_URL` (alamat Tailscale Funnel, atau `http://127.0.0.1:3100` secara lokal), `WAHA_API_KEY`, dan `WAHA_SESSION` (`default`). Ketiganya tidak boleh memakai prefiks `NEXT_PUBLIC_`, tidak pernah di-commit, dan tidak pernah dikirim ke browser.
- Tanpa `WAHA_URL` atau `WAHA_API_KEY`, fitur WhatsApp tampil sebagai "belum dikonfigurasi" dan formulir tetap berjalan normal.
- WAHA berjalan sebagai container Podman di laptop pemilik dengan port host `3100` (container 3000), hanya mendengarkan `127.0.0.1`. Tailscale Funnel membuka port `3100`. Langkah pasang, scan QR, dan pemulihan ada di [ops/whatsapp/README.md](../../ops/whatsapp/README.md).
- Bila laptop mati, tidak ada pesan WhatsApp yang terkirim. Formulir tetap tersimpan, kegagalan dicatat, dan admin dapat menekan "Kirim ulang" setelah WAHA hidup kembali.
- Pesan ke grup hanya dikirim lewat tombol staf dengan konfirmasi dan pratinjau. Tidak ada pengiriman otomatis ke grup.

## Supabase lokal di Windows dengan Podman

Container runtime di laptop pemilik adalah Podman, bukan Docker. Dengan Podman di Windows, Supabase CLI membutuhkan `DOCKER_HOST` yang menunjuk ke pipe API Podman. Fakta yang tercatat di laptop pemilik:

- Pada 11-12-2026, `supabase start`, `supabase db reset`, dan `supabase test db` berhasil dengan `DOCKER_HOST=npipe:////./pipe/docker_engine`, setelah `podman machine stop` lalu `podman machine start`. Output start mengumumkan "API forwarding listening on: npipe:////./pipe/docker_engine".
- Sebelum restart itu, tidak ada pipe podman maupun docker yang tersedia.
- Pada 2026-11-17, pipe `npipe:////./pipe/podman-machine-default` dipakai untuk dump ([catatan P5-003](records/P5-003-NOTIFICATION-PREFERENCES-2026-11-17.md)).
- Saran: bila CLI tidak dapat tersambung, restart podman machine (`podman machine stop`, lalu `podman machine start`), kemudian pakai pipe yang diumumkan oleh `podman machine start`.

## Rollback

1. Jika masalah ada pada kode tanpa perubahan schema yang tidak kompatibel, rollback deployment Vercel ke commit sebelumnya (±2 detik pada drill P2-502; operator memilih deployment terverifikasi melalui alur rollback Vercel). Setelah rollback, Vercel berhenti auto-promote: deployment berikutnya wajib di-promote manual (`vercel promote`).
2. Jika masalah terkait konten, archive/hide konten melalui CMS dan tunggu revalidation.
3. Jika migration gagal, hentikan deploy berikutnya dan gunakan migration forward-only yang sudah direview. Jangan menghapus/menulis ulang migration yang pernah diterapkan.
4. Restore backup hanya setelah dampak, titik pemulihan, dan pemilik keputusan disetujui gereja. Lakukan terlebih dahulu pada environment nonproduksi bila memungkinkan.
5. Catat insiden, dampak, dan test regresi yang ditambahkan.

## Larangan

- Jangan deploy dari mesin yang berisi .env yang belum ditinjau.
- Jangan mengaktifkan fitur WhatsApp, push, form pastoral, atau offline Sekolah Sabat melalui flag tersembunyi. Digantikan keputusan pemilik 11-12-2026 untuk WhatsApp: WhatsApp aktif hanya lewat env `WAHA_URL` dan `WAHA_API_KEY`, bukan flag tersembunyi ([spec WAHA](../superpowers/specs/2026-12-11-whatsapp-waha-design.md)).
- Jangan mencetak, mengirim chat, atau menaruh service-role key dalam tiket/commit.
