# Roadmap Delivery

## Urutan fase yang disetujui

| Fase | Nama | Status | Hasil utama |
| --- | --- | --- | --- |
| 1 | Website resmi | Selesai, perlu dipertahankan/didokumentasikan | Rute publik dan identitas visual |
| 2 | CMS dan fondasi platform | Selesai; rilis production 2026-10-16 (PR #31) dan tindak lanjut 2026-10-23 (PR #39) | Refactor Next.js, Supabase, Admin/Editor, CMS, galeri |
| 3 | Pelayanan digital | Selesai dirilis: P3-001–P3-006 semuanya menjadi leluhur `main` lewat PR #99 (`4c13fed`, 2026-11-14); dua dari delapan migration production terbukti diterapkan lewat uji HTTP | Course Alkitab, form doa/pengunjung/interest, retensi pastoral |
| 4 | Sekolah Sabat digital | Berjalan: P4-001, P4-002, P4-003, P4-006 dirilis production; P4-004 kontrak paket lokal merge ke `development` dengan gate tertutup | Integrasi Adventech; cache materi dan offline hanya setelah izin tertulis (P4-005) |
| 5 | PWA dan notifikasi | Berjalan: P5-001 dan P5-002 selesai dan terverifikasi di production (installability, shell offline, banner pembaruan, penanda salinan tersimpan). P5-003 (preference centre) selesai dan terverifikasi di production 2026-11-28 | Installability, Web Push, preferensi |

Tidak ada fase Community/Member. Pengalaman publik tetap tanpa akun; progres pembelajaran disimpan lokal pada perangkat pengguna.

## Exit criteria Phase 1

- Rute publik dan mobile layout terdokumentasi.
- Token dan aturan Creation Grid terkodifikasi.
- Tidak ada perubahan visual tak disengaja saat refactor.

## Exit criteria Phase 2

- Next.js/TypeScript menggantikan runtime React/CRACO tanpa memutus rute publik penting.
- Supabase Singapore aktif; environment development dan production dipisahkan sesuai kuota/anggaran.
- Auth staff invitation/reset berfungsi, tanpa public sign-up.
- Admin/Editor diatur melalui RLS yang diuji.
- CMS mengelola announcement, event, schedule/exception, department, media album/aset.
- Media public menggunakan consent + derivative JPEG, galeri dan download sesuai policy.
- Audit, backup runbook, test, accessibility, dan rollback deploy dipraktikkan.

## Exit criteria Phase 3

- Course/Lesson publik dalam Bahasa Indonesia dengan progres browser lokal.
- Import course terlindungi, draft-only, dan menjalani pemeriksaan lisensi.
- Form doa/pengunjung/interest memakai consent, Turnstile server verification, rate limit, dan akses Admin-only.
- Retensi dan operasional pastoral disetujui.

## Exit criteria Phase 4

- Cache dan UI Sekolah Sabat Indonesia menunjukkan kelas hanya bila konten tersedia.
- Sumber/atribusi dan perilaku failure jelas.
- Cache materi dan fitur offline tidak aktif sebelum bukti izin tertulis disetujui (P4-005); urutan dependensi ada di [Issue Backlog](ISSUE-BACKLOG.md#phase-4--sekolah-sabat-digital).
- Paket lokal dapat diperbarui manual tanpa menghapus progres lokal.

## Exit criteria Phase 5

- PWA memenuhi checklist offline/update/installability.
- Web Push memakai consent eksplisit, category preference, unsubscribe, dan frequency cap.
- WhatsApp hanya dapat ditambahkan sesudah persetujuan anggaran/legal/operasional yang baru. Digantikan keputusan pemilik 11-12-2026: WhatsApp memakai WAHA (jalur tidak resmi, di-host di laptop pemilik dengan Podman) tanpa anggaran berbayar. Pemilik menerima risiko WhatsApp ikut mati saat laptop mati; risiko nomor bot diblokir karena jalur tidak resmi tercatat di spec ([spec WAHA](../superpowers/specs/2026-12-11-whatsapp-waha-design.md)).

## Risiko urutan

| Risiko | Mitigasi |
| --- | --- |
| Refactor mengubah desain Phase 1 | Visual regression dan design review sebelum release |
| Kuota gratis habis karena galeri | JPEG derivative, kuota 1 GB, threshold, batas ZIP |
| Data pastoral terbuka | Skema terpisah, RLS deny-by-default, test privasi |
| API Sekolah Sabat/izin berubah | Adapter server/cache dan gate izin tertulis |
| Domain belum tersedia | Jangan mengaktifkan final SEO/email redirect sampai domain dikonfirmasi |
