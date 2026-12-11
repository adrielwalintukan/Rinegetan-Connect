# Integrasi WhatsApp lewat WAHA — rancangan

Tanggal: 11 Desember 2026. Status: menunggu persetujuan pemilik.

## Permintaan pemilik

Menghubungkan WhatsApp dengan gmahkrinegetan.web.id untuk notifikasi dan pengumuman, memakai perangkat lunak open source yang gratis.

## Keputusan pemilik (11 Desember 2026)

1. **Jalur tidak resmi, open source:** memakai WAHA (WhatsApp HTTP API), bukan WhatsApp Cloud API resmi. PRD, ROADMAP, SPRINT-PLAN, ISSUE-BACKLOG (P5-006), ARCHITECTURE, ZERO-COST-PILOT-AND-DEPLOYMENT, dan DEPLOYMENT-RUNBOOK diperbarui supaya sesuai. Pemilik yang menulis dokumen itu, jadi tidak perlu persetujuan pihak lain.
2. **Penerima:** (A) grup WhatsApp jemaat yang sudah ada, dan (C) staf atau pelayan tertentu. Tidak ada pesan ke nomor pribadi jemaat (opsi B ditolak).
3. **Hosting:** container WAHA berjalan di **laptop pemilik** dengan **Podman** (bukan Docker), dipakai seterusnya. Kalau laptop mati, WhatsApp ikut mati. Pemilik menerima risiko ini untuk sekarang. Oracle Cloud ditunda.
4. **Penerima notifikasi staf diatur dari portal**, dan setiap formulir punya daftar penerima sendiri.
5. **Isi notifikasi staf lengkap:** nama, kontak, dan isi kiriman, ditambah tautan ke portal.
6. **Pesan ke grup hanya dikirim lewat tombol staf**, dengan konfirmasi dan pratinjau. Tidak ada pengiriman otomatis ke grup.
7. **Persetujuan dan retensi:** pemilik menyerahkan kebijakan kepada usulan pembuat desain (lihat Bagian 4). Semua formulir, termasuk permohonan doa anonim, tetap dikirim lengkap.
8. **Pengumuman boleh punya gambar flyer**, dan flyer itu ikut terkirim ke grup.

## Pendekatan yang dipertimbangkan

| | Isi | Hasil |
| --- | --- | --- |
| A. WAHA (`devlikeapro/waha`) | Satu container dengan API HTTP, dasbor QR, dan sesi tersimpan di volume. Engine tanpa browser (GOWS atau NOWEB). Sejak 2026.6.1 semua fitur Plus gratis, tanpa cek lisensi. | **Dipilih.** Kode bot yang harus dirawat paling sedikit. |
| B. Evolution API | Mirip WAHA, mendukung banyak nomor, biasanya butuh Postgres dan Redis | Ditolak: lebih berat, dan fiturnya tidak terpakai. |
| C. Layanan Baileys buatan sendiri | Sekitar 150 baris Node | Ditolak untuk sekarang: urusan sambung ulang dan sesi jadi tanggung jawab kita. Ini jalur cadangan. Web hanya bergantung pada satu modul klien, jadi mudah dipindah. |
| Paparan ke internet: Tailscale Funnel | URL `*.ts.net` tetap, gratis, tidak menyentuh DNS | **Dipilih.** DNS domain ada di idwebhost (`ns1/ns2.idwebhost.id`). Cloudflare Tunnel dengan nama tetap mengharuskan nameserver dipindah. Quick tunnel URL-nya berubah setiap kali dijalankan. |

## Batasan

- **Jalur tidak resmi:** nomor bot bisa diblokir WhatsApp. Pakai **nomor khusus bot**, bukan nomor pribadi pemilik. Volume kirim rendah: satu pesan grup per pengumuman, dan beberapa pesan per kiriman formulir.
- **Formulir publik tidak boleh gagal karena WhatsApp.** Kiriman tersimpan dulu. Notifikasi berjalan sesudah respons terkirim ke jemaat (`after()` dari `next/server`, pola yang sudah dipakai di `app/api/media/download/*`).
- Kontak jemaat (nomor WhatsApp atau email) dikirim seperti diisi (karakter format WhatsApp dinetralkan, maksimal 254 karakter). Kontak itu tetap tersimpan di baris formulir seperti sebelumnya, dan tidak ada daftar terpisah nomor jemaat. Nomor yang disimpan sebagai daftar terpisah hanya milik penerima notifikasi staf, di tabel yang hanya bisa dibaca dan diubah admin.
- Rahasia (kunci API WAHA, URL Funnel) hanya ada di environment Vercel dan `.env.local`. Tidak pernah di-commit dan tidak pernah dikirim ke browser.
- Migration hanya lewat repo. pgTAP wajib untuk tabel, RLS, dan RPC baru. Nama dan nomor di test dan fixture harus fiktif.

## Arsitektur

```
Jemaat ─ form ─▶ Vercel (Next.js) ─ insert ─▶ Supabase
                    │  after(): kirim notifikasi
Staf ─ tombol ─▶    │
                    ▼  HTTPS + header X-Api-Key
             Tailscale Funnel (https://<laptop>.<tailnet>.ts.net)
                    ▼
             Podman: container WAHA (127.0.0.1:3100, engine GOWS, volume sesi)
                    ▼
                 WhatsApp
```

### Bagian 1: container WAHA di laptop (ops, di luar kode aplikasi)

- Image `devlikeapro/waha`, dijalankan dengan Podman: port hanya di `127.0.0.1:3100` (port host 3100, port container 3000), volume bernama untuk `/app/.sessions`, `--restart=always`. Port host 3000 dipakai `next dev`, jadi WAHA memakai 3100.
- Environment container (nama variabel diperiksa di dokumentasi WAHA saat implementasi): kunci API wajib (`WAHA_API_KEY`), engine `GOWS` (cadangan `NOWEB`), login dasbor dengan username dan password, dan sesi `default` yang dimulai otomatis saat container hidup.
- Podman machine di WSL harus otomatis menyala saat Windows login. Caranya: Task Scheduler menjalankan `podman machine start`, lalu container ikut hidup karena ada restart policy. Pembuat memverifikasi dengan reboot laptop sungguhan.
- `tailscale funnel` diarahkan ke `127.0.0.1:3100`. Pemilik membuat akun Tailscale sendiri.
- Berkas yang di-commit: `ops/whatsapp/` berisi skrip PowerShell (start, stop, status, cadangan volume sesi) dan `README.md` langkah demi langkah dalam bahasa Indonesia: pasang, scan QR, aktifkan Funnel, isi env Vercel, dan pulihkan bila nomor terputus.

### Bagian 2: modul klien di web

`frontend/src/lib/whatsapp/client.mjs` (+ `.ts` re-export, mengikuti pola repo):

- `isConfigured()`: bernilai true bila `WAHA_URL` dan `WAHA_API_KEY` ada. Kalau tidak ada, semua fitur WhatsApp di portal tampil sebagai "belum dikonfigurasi", dan formulir tetap berjalan normal.
- `sendText(chatId, text)`, `sendImage(chatId, { mimetype, filename, base64 }, caption)`, `listGroups()`. Gambar dikirim sebagai base64 dari server, jadi WAHA tidak perlu mengambil URL publik dan bucket media tidak perlu dibuka., `sessionStatus()`. Semuanya memakai `fetch` dengan timeout (misalnya 10 detik) dan header kunci API.
- Nomor `08xx`/`+628xx` dinormalisasi ke `628xx@c.us`. ID grup (`…@g.us`) dipakai apa adanya.
- Tanpa dependensi baru.

### Bagian 3: data (migration baru)

- `whatsapp_settings` (satu baris): `group_chat_id`, `group_name`, `updated_by`, `updated_at`.
- `whatsapp_recipients` (**tidak** terhubung ke `profiles`, karena penerima boleh bukan pengguna portal, sesuai keputusan pemilik): `id`, `name`, `phone` (dinormalisasi dan divalidasi format Indonesia), `notify_prayer`, `notify_visit`, `notify_study_interest`, `active`, timestamp.
- `whatsapp_messages` (log kirim): `id`, `kind` (`staff_notification` | `group_post` | `test`), `source_table`, `source_id`, `recipient_id` atau `chat_id`, `status` (`sent` | `failed`), `error` (pesan ringkas, tanpa isi), `sent_by`, `created_at`. Log ini **tidak menyimpan isi pesan**. Pesan yang gagal dikirim ulang dengan menyusun teksnya lagi dari baris sumber.
- RLS: ketiga tabel hanya untuk admin, kecuali `whatsapp_messages` jenis `group_post` yang boleh dibaca editor supaya riwayat "terakhir dikirim" tampil di tombol. Penulisan dari server memakai admin client. Setiap perubahan pengaturan dan penerima masuk `audit_logs`, mengikuti `lib/staff/audit.mjs`.

### Bagian 4: notifikasi staf (C)

- Titik kait tunggal: `lib/forms/public-form-route.mjs` (`postPublicForm`). Setelah `insertRow` berhasil, `after()` memanggil `notifyStaff(table, row)`. Untuk itu `insertRow` perlu mengembalikan id baris. Ketiga route (`/api/doa`, `/api/kunjungan`, `/api/minat-belajar`) tidak berubah.
- Tautan portal hanya berguna bagi admin (tab doa, kunjungan, dan minat belajar khusus admin). Penerima lain tetap mendapat isi lengkap di pesan itu sendiri. SECURITY-PRIVACY mencatat bahwa data pastoral kini sampai ke orang yang tidak bisa melihatnya di portal.
- `notifyStaff` membaca penerima aktif yang dicentang untuk formulir itu, menyusun teks per jenis formulir, mengirimnya satu per satu, lalu mencatat hasilnya di `whatsapp_messages`.
- Contoh teks permohonan doa:
  ```
  🙏 Permohonan doa baru
  Nama: <nama atau "Anonim">
  Kontak: <kontak atau "-">
  Ingin dihubungi: Ya/Tidak
  <isi permohonan>

  Portal (admin): https://gmahkrinegetan.web.id/staff?tab=prayer
  ```
  Kunjungan dan minat belajar memakai pola yang sama dengan field masing-masing.
- **Teks persetujuan** di formulir doa dan kunjungan (dan teks setara di minat belajar) menjadi: *"Data diteruskan lewat WhatsApp kepada pelayan yang bertugas dan disimpan di sistem paling lama 24 bulan, lalu dihapus. Pelayan diminta menghapus pesan WhatsApp setelah ditindaklanjuti."* Versi consent formulir dinaikkan dan disimpan di baris seperti sekarang. SECURITY-PRIVACY mencatat bahwa salinan di WhatsApp berada di luar penghapusan otomatis.
- Setiap pesan notifikasi diakhiri dengan: *"Mohon hapus pesan ini setelah ditindaklanjuti."*

### Bagian 5: kirim ke grup (A)

- Tombol **"Kirim ke grup"** ada di dua tempat: di samping "Salin teks WhatsApp" pada `WorshipServiceManager`, dan pada pengumuman berstatus Terbit di pengelola konten.
- **Flyer pengumuman:** tabel `announcements` belum punya gambar. Migration menambah `cover_asset_id` (FK ke `media_assets`, sama seperti `events`), dan pemilih sampul yang sudah ada untuk acara di `ContentMutationDialog` dipakai juga untuk pengumuman. Aturan consent media yang berlaku untuk sampul acara berlaku juga di sini. Halaman pengumuman publik menampilkan flyer bila ada.
- Saat dikirim ke grup, pengumuman dengan flyer dikirim sebagai **gambar dengan teks sebagai keterangan**. Tanpa flyer, pengumuman dikirim sebagai teks saja. Server membaca file dari Storage memakai admin client, lalu mengirimnya ke WAHA sebagai base64.
- Klik tombol membuka dialog konfirmasi dengan pratinjau teks. Untuk jadwal ibadah, teksnya dari `whatsappText()` yang sudah ada. Untuk pengumuman, teksnya judul, ringkasan, dan tautan. Tombol menampilkan "Terakhir dikirim <tanggal> oleh <nama>" dari log, dan dialog memperingatkan bila item yang sama sudah pernah dikirim.
- Route baru `POST /api/staff/whatsapp/group-post` (staf yang login, admin atau editor). Pola auth sama dengan route staf lain.

### Bagian 6: halaman WhatsApp di portal (admin)

- Bagian baru "WhatsApp" di portal staf yang sudah ada, hanya untuk admin. Isinya:
  - **Status sesi:** terhubung, perlu scan QR, atau tidak terjangkau.
  - **Kirim pesan uji.**
  - **Pemilih grup** dari `listGroups()`.
  - **Tabel penerima:** tambah, ubah, nonaktifkan, hapus, ditambah centang per formulir.
  - **Daftar kiriman gagal** 7 hari terakhir dengan tombol **"Kirim ulang"**.
- Route-route di bawah `/api/staff/whatsapp/*`. Scan QR tetap dilakukan di dasbor WAHA di laptop dan tidak diproksikan lewat situs.

## Pembaruan dokumen

DATA-MODEL-AND-RLS juga mencatat kolom `announcements.cover_asset_id`. PRD (bagian WhatsApp dan anggaran), ROADMAP, SPRINT-PLAN (S5.3), ISSUE-BACKLOG (P5-006), ARCHITECTURE (batas fase), ZERO-COST-PILOT-AND-DEPLOYMENT (baris Notifikasi), DEPLOYMENT-RUNBOOK (env baru dan larangan flag), SECURITY-PRIVACY (nomor staf, data formulir di WhatsApp, dan risiko jalur tidak resmi), DATA-MODEL-AND-RLS (tabel baru).

## Di luar lingkup

- Pesan ke nomor pribadi jemaat dan langganan WhatsApp untuk jemaat.
- Pengiriman otomatis terjadwal ke grup.
- Bot yang membalas atau membaca pesan masuk (tidak ada webhook masuk).
- Pindah ke Oracle Cloud atau VPS (cukup pindah container dan ganti `WAHA_URL`).

## Diserahkan ke pembuat

- Detail nama env WAHA, endpoint, dan bentuk respons, diverifikasi di dokumentasi WAHA versi yang dipakai.
- Susunan teks pesan kunjungan dan minat belajar.
- Tata letak bagian WhatsApp di portal, mengikuti komponen portal yang ada.
- Pembagian PR. Usulan: (1) migration, klien, dan ops; (2) notifikasi staf, persetujuan, dan halaman admin; (3) flyer pengumuman dan tombol kirim ke grup; (4) pembaruan dokumen. Ini boleh digabung.
