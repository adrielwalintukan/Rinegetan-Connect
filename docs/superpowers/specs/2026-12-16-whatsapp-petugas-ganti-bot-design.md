# WhatsApp: pesan pribadi ke petugas dan ganti nomor bot dari portal

Tanggal: 16-12-2026 · Status: disetujui pemilik (desain), menunggu plan
Melanjutkan: `docs/superpowers/specs/2026-12-11-whatsapp-waha-design.md` (WAHA, tab WhatsApp, "Kirim ke grup").

## Mengapa

1. **Ganti nomor bot.** Saat ini nomor bot hanya bisa diganti lewat dashboard WAHA di laptop. Superadmin ingin melakukannya
   dari tab WhatsApp di Portal Staff.
2. **Petugas ikut diberi tahu.** Saat jadwal ibadah dikirim ke grup jemaat, orang yang mengambil bagian (mis. pembawa
   renungan) juga perlu menerima pesan pribadi, supaya tidak terlewat di grup yang ramai.

## Keputusan pemilik

1. Nomor WhatsApp petugas **diisi manual** di form masing-masing, terpisah dari data lain:
   - Form **Jadwal Ibadah**: kolom "No. WhatsApp (opsional)" di samping setiap nama petugas.
   - Form **Kegiatan**: bagian baru "Penanggung jawab / yang bertugas", berupa daftar nama + peran + No. WhatsApp yang
     bisa ditambah satu per satu (kegiatan tidak punya daftar petugas).
2. Nomor petugas disimpan di **tabel terpisah yang hanya dibaca staf** yang berhak atas modulnya; tidak pernah tampil
   publik. Log dan audit menyamarkan nomor menjadi 4 digit terakhir.
3. **"Kirim ke grup"** pada jadwal ibadah dan kegiatan: pratinjau memuat daftar centang "Kirim juga ke petugas" (petugas
   yang punya nomor, semua tercentang secara default, bisa dicabut satu per satu). Grup menerima pesan seperti sekarang;
   tiap petugas tercentang menerima pesan pribadi: baris pembuka
   `Shalom, <nama>. Anda bertugas sebagai *<peran>* pada <ibadah/kegiatan> ini.` lalu isi pengumuman yang sama.
   Kegagalan kirim ke petugas tercatat dan bisa "Kirim ulang" seperti notifikasi staf.
4. Nomor petugas **dihapus otomatis 7 hari setelah tanggal ibadah/kegiatan lewat**.
5. **Kegiatan mendapat "Kirim ke grup"** (baru), sama seperti jadwal ibadah: pratinjau, flyer kegiatan ikut bila lolos
   aturan tampil publik, penjaga duplikat 60 detik, lalu pesan pribadi ke petugas. Hak: `konten.kelola`.
6. Tab WhatsApp mendapat tombol **"Ganti nomor bot"** (Superadmin): konfirmasi → nomor lama diputus → QR baru tampil di
   portal → scan dengan HP nomor baru → status "Tersambung: …1234". Setelah ganti nomor, portal mengingatkan untuk memilih
   ulang grup jemaat (nomor baru belum tentu ada di grup yang sama).

## Pendekatan

**Kontak petugas**

| | A. Satu tabel `kontak_petugas` (dipilih) | B. Tabel pendamping per sumber (JSON) |
|---|---|---|
| Bentuk | satu baris per orang: sumber (ibadah *atau* kegiatan), peran, nama, nomor | satu baris per jadwal/kegiatan, kontak dalam satu kolom JSON |
| Kelebihan | validasi nomor per baris, satu aturan hapus otomatis, RLS dan audit sederhana | lebih sedikit baris |
| Kekurangan | perlu menyelaraskan baris dengan daftar petugas di form | validasi JSON rumit, dua tempat RLS/retensi, audit per nomor sulit |

Ditolak sejak awal: menyimpan nomor di kolom `roles` jadwal ibadah, karena kolom itu terbaca publik.
Pemilik memilih **A**.

**Ganti nomor bot.** Satu cara masuk akal: server portal memanggil API WAHA (putus sesi, mulai ulang, ambil QR sebagai
gambar) dan portal menampilkan QR serta memeriksa status berkala. Menyematkan dashboard WAHA di portal ditolak karena
membuka akses penuh WAHA ke browser.

## Bentuk solusi

### Database (migration baru, versi setelah migration terakhir yang ada)
- Tabel `public.kontak_petugas`:
  - `id uuid pk`, `worship_service_id uuid null references worship_services on delete cascade`,
    `event_id uuid null references events on delete cascade`, tepat satu dari keduanya terisi (check);
  - `role text` (1–80, trim), `name text` (1–120, trim), `phone text` dengan format yang sama dengan
    `whatsapp_recipients.phone` (`^62[0-9]{8,13}@c\.us$`, dinormalisasi di server dari `08…`/`628…`), `position int`
    untuk urutan tampil;
  - `created_at`, `updated_at`.
- RLS: baca/ubah untuk `private.has_permission('ibadah.kelola')` pada baris jadwal ibadah dan
  `private.has_permission('konten.kelola')` pada baris kegiatan. Tidak ada akses anon/publik. Tidak memakai
  `private.is_admin()` di policy (tes RBAC menolaknya).
- Audit perubahan dengan nomor disamarkan (`***1234`), meniru `private.record_whatsapp_audit()`.
- Retensi: baris dihapus bila tanggal (WITA) dari `service_date` atau `ends_at` kegiatan + 7 hari sudah lewat. Fungsi
  pembersihan `security definer` yang hanya boleh dipanggil `service_role`, dijalankan harian oleh **cron Vercel** lewat
  route internal yang dilindungi `CRON_SECRET`, meniru `/api/internal/notifikasi/kirim` dan entri `crons` di
  `frontend/vercel.json`. (Keputusan controller: belum ada pembersihan terjadwal; pembersihan pastoral masih manual.)
- `whatsapp_messages.source_table` ditambah nilai `events` (untuk "Kirim ke grup" kegiatan).
- RLS `whatsapp_messages`: baris `kind='petugas'` hanya terbaca pemegang `hak_akses.kelola` (Superadmin); policy baca
  `group_post` yang ada tidak berubah.
- `whatsapp_messages.kind` ditambah nilai `petugas`; `recipient_id` tetap null untuk jenis ini, `chat_id` menyimpan nomor
  tujuan (seperti `staff_notification`), dan ada rujukan ke baris `kontak_petugas` (kolom nullable, `on delete set null`)
  agar "Kirim ulang" tahu kontaknya. Isi pesan tidak disimpan.
- pgTAP: struktur dan check satu-sumber; staf tanpa hak modul tidak bisa membaca/mengubah; anon tidak bisa membaca;
  retensi menghapus yang lewat 7 hari dan menyisakan yang belum; audit menyamarkan nomor.

### Server
- Simpan kontak bersama form: route simpan jadwal ibadah dan kegiatan menerima daftar kontak, menormalisasi nomor
  (pakai `normalizePhone` yang ada), menolak nomor tidak valid dengan pesan jelas, dan menyimpan set kontak sumber itu
  lewat satu fungsi RPC (transaksi). Kontak diselaraskan dengan kunci (peran, nama): yang sama diperbarui di tempat
  (id tetap, agar "Kirim ulang" tetap bekerja), yang hilang dihapus, yang baru ditambah. (Keputusan controller.)
- Satu nomor yang memegang beberapa peran pada satu sumber menerima **satu** pesan berisi semua perannya.
- `group-post`: tambahkan `events` (teks kegiatan: judul, tanggal/jam, tempat, ringkasan, tautan `/kegiatan/[slug]`;
  flyer dari `cover_asset_id` dengan aturan yang sama). GET pratinjau mengembalikan juga daftar petugas bernomor (nama, peran, nomor tersamar); POST menerima
  daftar id kontak yang dicentang. Urutan: kirim ke grup dulu; bila berhasil, kirim pribadi ke tiap petugas satu per satu
  (WAHA tak terjangkau → sisanya dicatat gagal tanpa mencoba, seperti `notifyStaff`). Hasil dilaporkan: terkirim ke grup,
  n petugas terkirim, m gagal.
- "Kirim ulang" di tab WhatsApp mendukung jenis `petugas` (membaca ulang kontak dan sumber; kontak terhapus → 410).
- Ganti nomor bot gagal di tengah jalan: `group_chat_id` lama tetap tersimpan tetapi ditandai perlu dipilih ulang setelah
  nomor berganti (bandingkan `me.id` dengan nomor yang tersimpan saat grup dipilih); selama sesi tidak WORKING, kiriman
  tercatat gagal dan bisa dikirim ulang. Perilaku logout/start/QR GOWS diverifikasi terhadap versi WAHA yang dipakai;
  route QR adalah GET tanpa cache (`no-store`). (Keputusan controller.)
- Ganti nomor bot (hanya pemegang `hak_akses.kelola`, sama seperti route WhatsApp admin lain): route baru untuk
  logout + start sesi, dan route yang mengembalikan QR sebagai gambar dari WAHA. Kunci WAHA tetap di server.

### Portal
- Form Jadwal Ibadah: kolom nomor per nama petugas; form Kegiatan: bagian "Penanggung jawab / yang bertugas".
  Kolom nomor hanya tampil bagi staf yang berhak menyimpan; data nomor tidak ikut ke komponen publik.
- Tombol "Kirim ke grup" di daftar Kegiatan (kegiatan Terbit saja).
- Dialog "Kirim ke grup": daftar centang petugas (nama, peran, `***1234`) dan ringkasan hasil kirim.
- Tab WhatsApp: tombol "Ganti nomor bot" dengan dialog konfirmasi, tampilan QR yang diperbarui otomatis sampai status
  WORKING, lalu pengingat memilih ulang grup.
- Daftar pesan gagal menampilkan jenis `petugas` dengan nama dan peran.

### Persetujuan dan dokumen
- Di samping kolom nomor: catatan singkat "Pastikan petugas setuju dihubungi lewat WhatsApp. Nomor dihapus otomatis 7 hari
  setelah acara."
- Perbarui SECURITY-PRIVACY.md (data baru, retensi 7 hari), DATA-MODEL-AND-RLS.md, RETENTION-DELETION-RUNBOOK.md,
  dan `ops/whatsapp/README.md` (ganti nomor lewat portal).

## Batas
- Pesan pribadi hanya dikirim saat staf menekan "Kirim ke grup"; tidak ada pengingat otomatis terjadwal.
- Tidak mencocokkan nama petugas dengan data Pelayan Jemaat; nomor selalu diisi manual.
- Ganti nomor bot tetap butuh laptop WAHA menyala dan HP nomor baru di tangan Superadmin.

## Anti-tujuan
- Nomor jemaat terbaca publik atau oleh staf tanpa hak modulnya.
- Nomor tertinggal di database setelah acara lewat.
- Petugas menerima pesan dobel dari satu klik.
- Grup gagal terkirim tetapi pesan pribadi tetap terkirim (urutannya grup dulu).

## Yang diserahkan ke builder
- Nama berkas, komponen, dan route; letak kolom nomor di form selama rapi di HP.
- Interval pemeriksaan status QR dan batas waktunya.
- Cara menyelaraskan kontak dengan petugas di form jadwal ibadah (mis. kunci peran + nama).
- Bila migration penjaga atomik dan retensi log WhatsApp dari pekerjaan rapi-rapi sudah ada saat dibangun, ikuti pola itu.
