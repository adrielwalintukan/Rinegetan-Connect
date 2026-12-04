# P6-015: Flyer, Kelompok Kecil, dan detail kegiatan delivery (2026-12-04)

Rancangan: `docs/superpowers/specs/2026-12-04-kegiatan-flyer-kelompok-kecil-design.md`. Rencana: `docs/superpowers/plans/2026-12-04-kegiatan-flyer-kelompok-kecil.md`. PR: #184 (di-merge ke `development` sebagai 2b06f40).

## Penerapan migration production (4 Desember 2026)
Dikerjakan oleh sesi agent atas permintaan eksplisit pemilik ("Ya, terapkan") setelah #184 di-merge ke `development`.

| Langkah | Hasil |
| --- | --- |
| Status sebelum | `migration list`: remote sampai `20261210000000`; hanya `20261211000000` yang belum diterapkan |
| Backup terenkripsi pra-migration | `rinegetan-20261204T102701Z.tar.age`, 332.056 B, SHA-256 `3c00f3e27bfc210bc347585e6bbf63db6fb1e9f693e48d30b0a436536708c27f`; roles + schema + data (`--use-copy`) + manifest; dienkripsi ke public key pemilik backup (kunci privat tidak dibaca); plaintext dihapus; uji dekripsi oleh pemilik belum dilakukan; media tidak disertakan karena migration tidak menyentuh Storage |
| `supabase db push --linked --dry-run` | tepat `20261211000000_p6_015_flyer_kelompok_kecil`; tanpa seed dan roles |
| `supabase db push --linked` | berhasil; `migration list` menunjukkan `20261211000000` lokal dan remote sama |

Verifikasi read-only di production:
- `worship_services.small_group` (text) dan `worship_services.flyer_asset_id` (uuid) ada; FK ke `media_assets` dengan `on delete set null`; index `worship_services_flyer_asset_id_idx` ada.
- `media_assets.show_in_gallery` boolean `not null default true`; 7 aset, 0 tersembunyi dari galeri (galeri tidak berubah).

## Kode production saat penerapan
Vercel production masih menjalankan rilis v2.7.0 (`main` efe92cb), belum memuat #184. Kolom baru hanya ditambahkan, jadi kode lama tidak terpengaruh. Setelah push, `/`, `/kegiatan`, `/media`, `/sekolah-sabat` menjawab 200.

Belum dilakukan: rilis `development` ke `main` (butuh persetujuan pemilik).
