# Struktur Repository Final

## Keputusan

Repository memakai struktur root-level yang sederhana:

~~~text
frontend/        Next.js App Router + TypeScript, aplikasi web produksi
supabase/        migration, RLS, seed, database test, Edge Functions bila diperlukan
docs/            produk, desain, sprint, issue, runbook
~~~

Folder frontend-next adalah scaffold sementara, bukan struktur rilis. Setelah frontend Phase 1 dipindahkan aman ke archive/phase-1-web, aplikasi Next.js dipromosikan menjadi frontend/ di root.

## Status refactor

Next.js telah dipromosikan sebagai aplikasi `frontend/` dan menjadi target CI/deployment. Foundation Supabase (migrasi, RLS, pgTAP) sudah tervalidasi dan berjalan di production, sehingga `archive/phase-1-web/` (React/CRACO) dan `backend/` (FastAPI/MongoDB) dihapus dari repository pada Desember 2026. Keduanya dapat dipulihkan dari git history bila diperlukan; job CI `Backend syntax` ikut dihapus.

## Batas runtime

Supabase adalah backend produk: Auth, Postgres, Storage, RLS, dan Edge Functions. Tidak ada API FastAPI yang aktif pada arsitektur target. Route Handler Next.js hanya menangani pekerjaan server-side yang dekat dengan web, misalnya validasi form, verifikasi Turnstile, dan unduhan koleksi media.

## Aturan migrasi

1. PR dokumentasi ini masuk ke `development` terlebih dahulu. Setelahnya, buat branch implementasi baru dari `development`; jangan memakai branch dokumentasi sebagai dasar cutover kode.
2. Kode lama yang sudah tidak dipakai boleh dihapus melalui PR yang ditinjau; git history menjadi fallback.
3. Pindahkan frontend baru ke `frontend/` hanya setelah aplikasi dapat build dan rute Phase 1 memiliki test kontrak.
4. FastAPI/MongoDB dihapus setelah Supabase foundation tervalidasi (selesai).
5. Jangan commit node_modules, .next, build, .env, backup, atau data gereja.
6. CI root menyesuaikan working-directory dari frontend lama ke aplikasi Next.js setelah promosi selesai.

## Alasan

Struktur ini memenuhi kebutuhan pemisahan yang jelas tanpa menambah monorepo abstractions yang belum diperlukan. Developer membuka frontend dan supabase langsung dari root; deployment Vercel menunjuk frontend dan migrasi database tetap berdekatan dengan kode.
