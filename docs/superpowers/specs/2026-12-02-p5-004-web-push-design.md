# P5-004: Pengiriman Web Push (rancangan)

Issue: #58. Bergantung pada P5-003 (langganan dan preferensi sudah ada: `notification_subscriptions`, halaman `/notifikasi`, kunci VAPID di env).

## Tujuan
Jemaat yang sudah memilih kategori di `/notifikasi` menerima notifikasi di perangkatnya, juga saat situs tidak dibuka, ketika konten terkait terbit.

## Keputusan pemilik (2026-12-02)
- Pemicu: **otomatis saat konten terbit**.
- Batas kirim: maks 1 notifikasi per perangkat per kategori per 6 jam; percobaan ulang 3 kali (1, 5, 30 menit) untuk gagal sementara; perangkat yang dijawab 404/410 oleh layanan push dihapus otomatis; tanpa digest.

## Non-tujuan
WhatsApp/SMS/email; kirim tanpa persetujuan; isi pastoral di notifikasi atau log; digest; tombol "mendesak" (lihat Dilewati).

## Pendekatan
1. **Outbox di database (dipilih).** Trigger pada tabel yang punya status terbit mencatat satu baris `notification_outbox` saat status berubah menjadi `published` untuk pertama kalinya. Alasan: konten diterbitkan lewat jalur campuran (sebagian lewat API server, sebagian langsung dari browser Staff ke Supabase), jadi satu titik di database menangkap semuanya.
2. Panggilan dari tiap rute terbit: tidak dipilih, melewatkan jalur langsung dari browser.
3. Supabase webhook (pg_net): tidak dipilih, perlu infrastruktur dan rahasia tambahan.

## Rancangan
- **Sumber:** `announcements` menjadi `pengumuman`, `worship_services` menjadi `ibadah`, `courses` menjadi `pelajari-alkitab`. `sekolah-sabat` belum punya peristiwa terbit sehingga belum dikirim.
- **Tabel baru:** `notification_outbox` (kategori, judul, url, `source_table`, `source_id` unik sehingga terbit ulang tidak mengirim lagi) dan `notification_deliveries` (outbox, endpoint, status `pending|sent|failed|gone|skipped_cap`, percobaan, `next_attempt_at`, kode status terakhir). Tidak ada kolom PII; endpoint sudah menjadi identitas langganan.
- **Fungsi SECURITY DEFINER khusus `service_role`:** `notification_fan_out()` (mengubah outbox menjadi pengiriman per perangkat yang berlangganan kategori itu, menerapkan batas 6 jam), `notification_due_deliveries(limit)`, `notification_mark_delivery(id, status, kode)`. Kunci push tidak pernah dibaca peran lain.
- **Pengirim:** `lib/notifications/sender.mjs` memakai pustaka `web-push` (satu dependensi baru; enkripsi aes128gcm dan tanda tangan VAPID tidak layak ditulis sendiri). Isi pesan hanya `{judul, url}`; log hanya mencatat id dan kode status, tidak pernah endpoint atau kunci.
- **Penjadwal:** rute `GET/POST /api/internal/notifikasi/kirim` dijaga `Authorization: Bearer CRON_SECRET`; menjalankan fan-out, mengirim yang jatuh tempo, menjadwalkan ulang yang gagal sementara. Dipanggil oleh Vercel Cron.
- **Service worker:** tambah penanganan `push` (tampilkan notifikasi) dan `notificationclick` (buka url di situs yang sama).
- **Portal Staff:** ringkasan "Notifikasi" (antrean, terkirim, gagal, perangkat dihapus) dan tombol **Kirim sekarang** yang memanggil pengirim; hanya Admin/Editor.
- **Uji:** Node (batas 6 jam, percobaan ulang, 404/410 menghapus langganan, tanpa PII di log, rahasia tidak di bundle klien); pgTAP (hak akses, trigger hanya pada terbit pertama, hanya service_role); pengirim diuji dengan pustaka push yang dipalsukan.

## Yang perlu dilakukan pemilik setelah rilis
Mengisi `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` di Vercel, dan menerapkan migration ke production lewat runbook (backup, dry-run, push).

## Dilewati dan batasnya
- **Kecepatan:** cron Vercel paket Hobby hanya boleh sekali sehari; notifikasi baru terkirim saat cron berikutnya atau saat Staff menekan **Kirim sekarang**. Paket Pro bisa memakai jadwal tiap menit (ubah satu baris di `vercel.json`). Percobaan ulang 1/5/30 menit hanya setepat jadwal itu.
- **Mendesak:** tidak ada kolom atau tombol mendesak; semua pesan memakai batas 6 jam.
- **iOS:** push hanya bekerja bila situs dipasang di Home Screen (iOS 16.4 ke atas).
- Tidak diuji ke layanan push sungguhan dari sini; hanya pengirim palsu dan uji manual di browser setelah kunci terisi.
