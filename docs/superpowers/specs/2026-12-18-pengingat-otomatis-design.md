# Pengingat WhatsApp otomatis H-1 (desain singkat)

Disetujui pemilik dalam percakapan 18 Desember 2026.

## Maksud

Sekarang tidak ada yang mengingatkan jemaat dan petugas sebelum ibadah atau kegiatan, dan staf sering lupa menekan "Kirim ke grup" dalam mode pengingat (v2.13.0). Fitur ini membuat pengingat terkirim sendiri pada H-1 pagi untuk konten yang dipilih staf.

## Keputusan pemilik

- **Dinyalakan per konten (pilihan B).** Kotak "Kirim pengingat otomatis (H-1 pagi)" di form Kegiatan dan Jadwal Pelayanan, **kosong secara bawaan**. Pilihan "selalu aktif" ditolak agar grup tidak ramai.
- **Waktu: H-1 pagi** untuk semua konten, sekitar 06.00 WITA. Tidak ada pilihan waktu per konten.
- Penerima, teks, aturan sekali kirim, dan catatan log di bawah ini sudah dikonfirmasi pemilik ("Sudah sesuai").

## Perilaku

- **Yang diingatkan:** kegiatan (`events`) dan jadwal ibadah (`worship_services`) yang berstatus Terbit, kotaknya dicentang, dan tanggal acaranya **besok menurut WITA (Asia/Makassar)**. Untuk kegiatan, tanggal diambil dari `starts_at` dalam WITA. Untuk jadwal ibadah, tanggal diambil dari `service_date`.
- **Penerima:** grup jemaat (`whatsapp_settings.group_chat_id`) dan **semua** petugas yang punya nomor di konten itu. Satu nomor dengan beberapa peran tetap menerima satu pesan, sama seperti kirim manual.
- **Teks:** sama dengan mode pengingat manual. Grup menerima `reminderText(...)`, dan flyer kegiatan ikut bila boleh dikirim. Petugas menerima `petugasText({..., reminder: true})`.
- **Sekali per tanggal acara:** satu konten diingatkan otomatis sekali untuk tanggal acaranya. Kalau tanggal diubah setelah pengingat terkirim, pengingat untuk tanggal baru tetap terkirim pada H-1 tanggal baru itu. Cron yang terpicu ulang di hari yang sama tidak boleh mengirim dua kali.
- **Log:** kiriman tercatat di `whatsapp_messages` seperti kirim manual, dengan `sent_by` kosong, dan tampil sebagai "Sistem".
  - Kiriman petugas yang gagal bisa dikirim ulang dari tab WhatsApp seperti biasa.
  - Kiriman grup yang gagal tidak diulang oleh cron. Staf mengirim manual lewat "Kirim ke grup".
- **Dialog "Kirim ke grup":** bila kotak pengingat dicentang dan acaranya belum lewat, tampil keterangan kecil "Pengingat otomatis terjadwal: <hari, tanggal H-1>".
- **Tidak termasuk:** Pengumuman, karena tidak punya tanggal acara.

## Pendekatan

Dipilih: satu kolom boolean `auto_reminder` (default `false`) di `events` dan `worship_services` lewat satu migration aditif, ditambah satu route cron harian baru yang memakai ulang logika kirim di `src/lib/whatsapp/group-post.mjs` dalam mode `pengingat`.

Ditolak:
- **Tabel jadwal kirim terpisah dengan jam bebas.** Vercel Hobby hanya menjalankan cron sekali sehari, jadi jam bebas tidak bisa dipenuhi.
- **Menumpang di cron `/api/internal/notifikasi/kirim`.** Gangguan WhatsApp tidak boleh ikut menggagalkan Web Push.

## Batasan

- Vercel Hobby: cron sekali sehari dengan presisi jam. Jadwal baru di `frontend/vercel.json` pada `0 22 * * *` (06.00 WITA). Autentikasi `Authorization: Bearer <CRON_SECRET>` sama dengan cron lain. Tidak ada env baru.
- WAHA berjalan di laptop pemilik. Bila laptop mati saat cron berjalan, kiriman tercatat gagal. Ini diterima.
- Migration harus diterapkan ke production sebelum kode yang membacanya di-merge ke `main`, sesuai pola rilis.
- Cron tanpa sesi login memakai service client dan tidak boleh membocorkan nomor ke log. Nomor di error tetap teks tetap, seperti `sendPetugas`.

## Diserahkan ke pembangun

- Cara memfaktorkan ulang `sendGroupPost` dan `sendPetugas` agar bisa dipanggil tanpa `userId` dan dengan semua kontak, tanpa mengubah perilaku kirim manual.
- Cara mencegah kirim ganda pada hari yang sama, misalnya dengan memeriksa log `group_post` otomatis (`sent_by` kosong) untuk sumber yang sama dalam 20 jam terakhir.
- Letak kotak di `ContentMutationDialog.tsx` (Kegiatan) dan `WorshipServiceDialog.tsx`, serta penyimpanannya lewat jalur simpan yang ada (termasuk RPC/route terkait dan audit).
- Ringkasan hasil cron (jumlah terkirim/gagal) di respons route, tanpa nomor.
