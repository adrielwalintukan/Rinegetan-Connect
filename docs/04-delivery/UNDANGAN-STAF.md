# Undangan Portal Staf GMAHK Rinegetan

Portal memanggil `inviteUserByEmail` untuk semua peran. Supabase Auth mengatur pengirim di tingkat proyek. Pengaturan SMTP juga berlaku untuk email Auth lain, termasuk pemulihan kata sandi.

## Konfigurasi produksi

1. Verifikasi alamat pengirim resmi pada penyedia email, termasuk izin kirim dan autentikasi domain sesuai petunjuk penyedia. Matikan pelacakan klik agar tautan sekali pakai tetap utuh.
2. Di Supabase Authentication, periksa Site URL dan pastikan mengarah ke `https://www.gmahkrinegetan.web.id` agar tautan undangan membuka portal produksi.
3. Di Emails, buka SMTP Settings dan aktifkan Custom SMTP. Isi Sender name dengan **GMAHK Jemaat Rinegetan** dan Sender email dengan alamat yang telah diverifikasi. Masukkan host, port, username dan kredensial SMTP langsung di dashboard dari pengelola akun.
4. Di Email Templates, pilih Invite user. Salin subjek **Undangan aktivasi akun staf GMAHK Rinegetan** dan isi [invite.html](../../supabase/templates/invite.html). Simpan. Pengaturan lokal di [config.toml](../../supabase/config.toml) berlaku pada stack pengembangan.
5. Uji dengan akun penerima khusus pengujian yang disetujui. Periksa nama dan alamat pengirim, subjek, keterbacaan di ponsel dan tombol **Aktifkan akun**. Tautan mengarah ke `/auth/callback`, lalu ke `/staff/update-password`. Pastikan penerima dapat membuat kata sandi dan masuk sesuai peran. Uji pemulihan kata sandi dengan akun yang sama. Samarkan alamat dan tautan pada bukti QA.

Panduan resmi [SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp) dan [template email](https://supabase.com/docs/guides/auth/auth-email-templates).
