# Arsitektur Target dan Strategi Refactor

## Keputusan arsitektur

Refactor langsung dari aplikasi React 19/CRACO ke Next.js App Router + TypeScript. Template FastAPI dan MongoDB tidak menjadi runtime produk. Strategi ini menjaga tampilan serta rute publik Phase 1, tetapi memindahkan data dari file JavaScript ke Supabase secara bertahap dan dapat diuji.

Stack:

| Lapisan | Pilihan |
| --- | --- |
| Web | Next.js App Router, React, TypeScript |
| UI | Tailwind CSS, komponen yang telah disederhanakan dari Phase 1 |
| Data/auth/storage | Supabase Postgres, Auth, Storage, RLS |
| Batas server | Next.js Server Components, Route Handlers, Server Actions bila cocok |
| Proses tepercaya | Supabase Edge Functions atau Route Handler server-only |
| Hosting pilot | Vercel Hobby hanya bila penggunaan tetap sesuai syarat; evaluasi ulang sebelum produksi |
| Zona waktu | Simpan timestamp sebagai UTC; presentasi dan aturan jadwal memakai Asia/Makassar |

Supabase menggunakan Postgres sebagai inti dan menggabungkan Auth, Storage, Functions, serta API di sekitar database. Referensi: [Supabase Architecture](https://supabase.com/docs/guides/getting-started/architecture).

## Batas kepercayaan

~~~text
Pengunjung browser
  │ publik read-only / form terbatas
  ▼
Next.js di Vercel
  ├─ Server Components: query publik dan rendering
  ├─ Route Handlers: validasi, rate limit, Turnstile, unduhan ZIP
  └─ Admin UI: sesi staff melalui Supabase Auth
       │
       ▼
Supabase
  ├─ Auth: Admin/Editor via undangan
  ├─ Postgres: konten, peran, audit, data privat
  ├─ Storage: derivative JPEG, dokumen, thumbnail
  └─ RLS/grants: penegak akses utama
       │
       └─ Integrasi masa depan: Adventech melalui server/cache
~~~

Browser hanya menerima publishable key. Service-role key hanya berada di secret environment server/Edge Function, tidak pernah di bundle klien. Semua aktivitas yang melibatkan data privat atau pekerjaan istimewa tetap melewati server.

## Struktur aplikasi target

~~~text
app/
  (public)/            rute publik dan metadata
  (staff)/admin/       UI Admin/Editor, diproteksi server
  auth/                callback, reset, sign-in
  api/                 route handler validasi/form/unduhan
components/
  identity/ layout/ sections/ ui/
features/
  content/ gallery/ schedules/ auth/
lib/
  supabase/ validation/ authz/ time/
supabase/
  migrations/ tests/ seed.sql
~~~

Tetapkan satu kontrak tipe untuk status konten, kategori, role, dan payload form. Server Component membaca konten publik yang sudah ditapis; Client Component hanya dipakai untuk filter, dialog, upload UI, atau perilaku interaktif.

## Strategi refactor

1. Inventaris seluruh rute, token, asset, dan data contoh Phase 1.
2. Buat aplikasi Next.js/TypeScript di branch kerja terpisah dan bawa desain token, simbol resmi, serta komponen layout yang masih relevan.
3. Pertahankan URL publik Phase 1. Tambah redirect hanya bila URL harus berubah dan uji canonical/metadata.
4. Konfigurasikan client Supabase browser/server secara terpisah, tanpa menyimpan rahasia.
5. Buat migration database, policy RLS, Storage policy, dan seed development sebelum UI CMS bergantung padanya.
6. Pindahkan jenis konten satu per satu: pengumuman dan acara, kemudian jadwal/departemen, lalu media/album.
7. Buat admin shell, invitation flow, audit log, dan validation boundary.
8. Jalankan uji visual, aksesibilitas, unit, integrasi, dan RLS sebelum mematikan sumber data lama.
9. Arsipkan FastAPI/MongoDB dari jalur runtime hanya setelah fitur setara telah diverifikasi; jangan hapus data tanpa backup dan persetujuan Admin.

## Cache dan konsistensi

- Konten Published dapat di-cache/revalidate setelah mutasi CMS.
- Draft dan admin page tidak di-cache sebagai konten publik.
- Semua mutasi mencatat actor, target, waktu, ringkasan sebelum/sesudah yang telah disanitasi.
- Cache Adventech kelak bersifat server-side dengan TTL, version/etag bila tersedia, dan fallback tampilan terakhir yang legal.

## PWA dan application shell (P5-001)

`/manifest.webmanifest` dan service worker `public/sw.js` menjadikan situs dapat diinstal dan menyediakan shell publik saat offline. Worker tidak memakai library: kebijakannya ada di `src/lib/pwa/shell.mjs` dan `public/sw.js` dihasilkan dari modul itu oleh `scripts/generate-sw.mjs`, sehingga berkas yang dikirim ke browser tidak bisa berbeda dari yang diuji.

Batas privasi ditegakkan sebagai daftar tolak di dalam worker, bukan sebagai akibat dari rute yang kebetulan tidak di-precache. `/staff`, `/api`, `/auth`, `/sekolah-sabat`, dan `/pelajari-alkitab` tidak pernah masuk cache dan tidak pernah dilayani dari cache. Hanya navigasi halaman (`request.mode === "navigate"`) ke rute shell yang di-cache; `fetch()` ke URL yang sama tidak disimpan.

Worker didaftarkan hanya dari `src/app/(public)/layout.tsx`. Root layout tidak mendaftarkannya, karena root layout juga menaungi area staff dan mendaftarkannya di sana akan memberi halaman terautentikasi sebuah service worker.

Versioning memakai build id dari commit (`generateBuildId`), bukan konstanta yang di-bump manual. Nama cache memuat build id, `activate` menghapus seluruh cache lain, dan `/sw.js` dikirim `no-cache` agar rilis tidak bisa dipaku pada shell lama. HTML memakai network-first supaya perubahan konten terlihat pada kunjungan berikutnya; `/_next/static/*` memakai cache-first karena namanya memuat hash isi.

Offline materi tetap tertutup: reader Sekolah Sabat dan `/pelajari-alkitab` berada di daftar tolak, dan gate `OFFLINE_ENABLED` P4-004 tetap `false`. Pengelolaan data offline lanjutan adalah lingkup P5-002.

## Batas fase

Phase 2 tidak menjalankan form pastoral, pelajaran Sekolah Sabat dari API, PWA, push, maupun WhatsApp. Batas ini mencegah fondasi CMS menjadi terlalu lebar sebelum keamanan, migrasi, dan operasi konten stabil. Bagian WhatsApp pada kalimat di atas digantikan keputusan pemilik 11-12-2026: WhatsApp lewat WAHA yang berjalan di laptop pemilik (Podman), dihubungkan ke Vercel lewat Tailscale Funnel, dengan modul klien `frontend/src/lib/whatsapp/client.mjs` ([spec WAHA](../superpowers/specs/2026-12-11-whatsapp-waha-design.md)).

## Reader Alkitab P3-002

Tiga rute `/pelajari-alkitab`, `/pelajari-alkitab/[courseSlug]`, dan `/pelajari-alkitab/[courseSlug]/[lessonSlug]` memakai Server Components. `connection()` menunda query dan metadata sampai ada request. Build tidak menyamarkan kegagalan database reader menjadi katalog kosong. Fetch anonim terpisah dari sesi staff memakai Data Cache eksplisit `force-cache`, revalidate 60 detik dan tag `public-courses`; tidak memakai `force-dynamic` yang membatalkan cache data.

Query memakai proyeksi publik tanpa actor, pagination 500 baris sampai lengkap, filter Published dan parent course sebelum lesson. RLS tetap menegakkan akses. Body hanya dibaca untuk lesson yang dibuka; navigasi memakai metadata berurutan, termasuk posisi bercelah. Error query menuju boundary aman, berbeda dari kosong dan tidak ditemukan.

Sesudah mutasi CMS committed, invalidator mengakhiri tag segera dan menginvalidasi katalog serta pola course/lesson. Kegagalan invalidasi mengembalikan sukses simpan dengan warning, tanpa mengulang mutasi. Perubahan langsung melalui Data API/SQL tidak memanggil hook CMS dan mengikuti kebijakan revalidasi 60 detik untuk cache; setiap query baru tetap tunduk RLS. Halaman yang sudah diterima/tab/riwayat browser tidak dapat ditarik kembali. Link reader menonaktifkan prefetch agar lesson yang belum dibuka tidak diambil lebih awal.

Client Components hanya menyimpan ID progres lokal setelah mount. HTML awal berisi daftar lesson tanpa snapshot personal. Tidak ada mutasi progres ke server, konten offline, endpoint publik baru, schema, atau dependency baru.

## Reader Sekolah Sabat P4-003

Tiga rute publik `/sekolah-sabat/[quarterId]`, `/sekolah-sabat/[quarterId]/[lessonId]`, dan `/sekolah-sabat/[quarterId]/[lessonId]/[dayId]` adalah Server Components yang memanggil `connection()` sebelum loader. Katalog P4-002 menjadi daftar sumber tepercaya: triwulan dan pelajaran harus anggota katalog aktif, hari harus anggota lesson tervalidasi. Path upstream dikonstruksikan dari ID yang tervalidasi; URL dari payload tidak dipakai sebagai tujuan fetch.

Isi harian berupa HTML disanitasi dengan `sanitize-html` sebelum dirender. Hanya tag semantik baca, `sup`/`sub`, dan tautan HTTPS tanpa kredensial yang dipertahankan; script, resource remote, event handler, style, class, dan id dibuang. `h1` diturunkan ke `h2` agar hierarki halaman tetap satu `h1`. Konten Alkitab popup, PDF, cover, dan unduhan tidak dirender.

Hasil valid di-cache Next.js satu jam dengan key tanggal WITA; kegagalan upstream menjadi `unavailable` di luar cache, sedangkan identifier invalid atau bukan anggota menjadi `not-found`. Tidak ada sesi Supabase, penyimpanan progres/identitas, analytics isi, atau cache PostgreSQL privat pada jalur reader. Snapshot cache bersifat best-effort dan dapat hilang saat cache dingin atau deploy baru.

## Kontrak paket lokal P4-004

`frontend/src/lib/sabbath/offline.mjs` adalah modul murni tanpa I/O: tidak melakukan `fetch`, tidak membuka IndexedDB/Cache Storage, dan tidak menyentuh jaringan. Isinya kontrak manifest lokal (version, size estimate, created_at, label terlihat), perbandingan versi untuk pesan "Update tersedia", dan pemindahan progres berdasarkan lesson ID stabil.

Gate aktivasi berupa konstanta modul `OFFLINE_ENABLED = false`, bukan parameter fungsi, sehingga tidak ada pemanggil yang dapat membukanya dengan argumen. Selama gate tertutup tidak ada UI unduh/offline, tidak ada paket yang dibangun, dan tidak ada route baru. Format arsip, skema IndexedDB, dan transport unduhan belum ditetapkan karena masih menunggu keputusan pemilik; lihat [catatan P4-004](../04-delivery/records/P4-004-OFFLINE-2026-11-11.md).
