# WhatsApp pastoral Implementation Plan
**Goal** Tambahkan pemulihan pengiriman dari tabel pastoral.
**Architecture** Gunakan PastoralManager dan pengirim WAHA yang ada.
**Tech Stack** Next.js, Supabase dan node:test.

- [x] Uji POST dengan klien tiruan di p7-004 termasuk riwayat campuran dan penolakan akses.
- [x] Tambah route whatsapp/pastoral dengan izin WhatsApp dan kategori, baca riwayat sukses sebelum mengirim.
- [x] Hubungkan aksi dan hasil di PastoralManager. Jalankan pengujian WhatsApp, TypeScript dan ESLint tanpa pesan nyata.
- [x] Tambahkan DELETE bersama, konfirmasi dan migrasi. Uji PostgreSQL 18 dengan tabel dan izin tiruan. Verifikasi 169 tes terkait, TypeScript dan ESLint.
