# P8: rilis v2.13.0 (2026-12-18)

PR fitur: #203, yang membawa:
- mode "Kirim sebagai pengingat" di dialog Kirim ke grup;
- satu bilah simpan di Hak Akses;
- tabel untuk Doa, Kunjungan, dan Minat Belajar;
- komponen tabel reusable dengan pagination 10/25/50/100 untuk semua tabel portal staf.

PR rilis: #204. Tidak ada migration database dan tidak ada env baru.

Spec dan plan: `docs/superpowers/specs/2026-12-17-pengingat-dan-tabel-portal-design.md`, `docs/superpowers/plans/2026-12-17-pengingat-dan-tabel-portal.md`.

## Uji sebelum rilis

- `npm test`: 862 lolos, 0 gagal. Typecheck dan lint bersih. `npm run build` berhasil.
- Dicek di build production lokal (800px dan 1366px) dengan data fiktif yang dihapus lagi sesudahnya:
  - tabel Doa;
  - pagination dan ganti jumlah baris;
  - dialog Detail;
  - bilah Hak Akses beserta Batal.
- CI #203 pertama gagal di dua tes Playwright (`staff-courses.spec.ts`), karena tes masih mencari baris pastoral sebagai `listitem`. Diperbaiki di `c210a0f`: tes mencari `row` tabel. Kedua tes lolos di lokal, lalu CI #203 hijau.
- CI #204 hijau: Frontend Quality Gate & Build, Database pgTAP & RLS Tests, Browser regression (Playwright), Release source branch. Supabase Preview dilewati.
- Dialog Kirim ke grup mode pengingat tidak dicoba langsung di lokal, karena tidak ada kegiatan dan pengaturan WhatsApp lokal. Bagian ini hanya diuji tes otomatis (p7-006).

## Rilis `development` ke `main`

- PR #204 di-merge dengan merge commit pada 17 Desember 2026 16:24 UTC (18 Desember 00:24 WITA). Commit `main`: `01ef72a`.
- Deployment Vercel Production untuk `01ef72a` berstatus sukses.
- Tag dan GitHub Release `v2.13.0` dibuat pada `01ef72a`.

## Smoke test production

Diperiksa agent tanpa login dan tanpa mengirim pesan:
- `/`, `/kegiatan`, `/pengumuman`, `/kontak`, `/pelajari-alkitab` menjawab 200. `/staff` dialihkan (307) ke halaman masuk.
- `POST /api/staff/whatsapp/group-post` dengan `mode: "pengingat"` tanpa login menjawab 401.

## Belum dilakukan

- Smoke test Portal Staff yang butuh login pemilik:
  - Kirim ke grup dalam mode pengingat untuk konten yang pernah dikirim. Pratinjau harus diawali `📢 Mengingatkan kembali:`, dan grup serta petugas menerima pesannya.
  - Hak Akses: bilah simpan, Batal, dan Simpan perubahan.
  - Doa, Kunjungan, Minat Belajar: tabel, pagination, dialog Detail, dan ubah status.
- Sisa kecil yang sengaja dibiarkan:
  - header kolom centang di tabel penerima WhatsApp kurang lurus;
  - border ganda di kartu WhatsApp;
  - nama kolom "Permohonan" (di spec "Isi permohonan");
  - alasan dari server tidak ditampilkan saat simpan Hak Akses gagal;
  - prop `headingId` di `PastoralManagers.tsx` tidak terpakai.
