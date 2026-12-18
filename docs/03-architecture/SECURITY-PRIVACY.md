# Keamanan dan Privasi

## Klasifikasi data

| Kelas | Contoh | Pengendalian |
| --- | --- | --- |
| Publik | Pengumuman Published, jadwal, artikel, foto berizin | RLS read-only anon, validasi publish |
| Internal | Draft, audit ringkas, profil staff | RLS staff; least privilege |
| Privat pastoral | Permohonan doa, respons pastoral, data kunjungan | Admin saja; tidak dicari/diekspor Editor. Digantikan keputusan pemilik 11-12-2026 untuk isinya: isi formulir juga dikirim lewat WhatsApp ke penerima notifikasi staf (lihat bagian Notifikasi WhatsApp di bawah) |
| Sensitif operasional | Password, access token, service-role key, SMTP key | Hanya secret manager/server; tidak pernah client/log |

## Auth dan staff

- Tidak ada pendaftaran publik maupun OAuth pada Phase 2.
- Admin pertama dibuat melalui dashboard Supabase oleh pemilik project dan dipetakan ke role Admin melalui migration/prosedur bootstrap yang terdokumentasi.
- Admin mengundang Editor; undangan mengarah ke set-password melalui alur Auth resmi.
- Reset password memakai email; tidak ada staff yang melihat atau menyalin password orang lain.
- Session dipastikan server-side untuk halaman staff; setiap operasi mutasi memverifikasi user, role, dan status aktif.
- Nonaktifkan staff dengan pencabutan role/status; jangan menghapus audit history.

## Proteksi form Phase 3

Semua form publik yang memproses data pastoral harus:

1. Menampilkan tujuan pemrosesan, periode retensi, dan checkbox persetujuan yang tidak tercentang default.
2. Divalidasi di server dengan schema yang ketat dan batas panjang.
3. Memverifikasi Cloudflare Turnstile di server; token tidak dianggap cukup di browser.
4. Memakai rate limit, honeypot, dan respons generik agar tidak menjadi oracle spam.
5. Tidak mengirim detail sensitif lewat email atau log. Email hanya memberi sinyal bahwa ada permintaan baru. Digantikan keputusan pemilik 11-12-2026: detail formulir kini dikirim lewat WhatsApp kepada penerima notifikasi staf (lihat bagian Notifikasi WhatsApp di bawah).

Form minat belajar (P3-004) menerapkan ini sebagai berikut:

- Route `POST /api/minat-belajar` mewajibkan `Content-Type: application/json`, body maksimal 8 KB UTF-8 ketat, dan daftar kunci yang diizinkan; checkbox persetujuan tidak tercentang default dan versi copy (`2026-10-29`) disimpan bersama lead. Digantikan keputusan pemilik 11-12-2026: versi consent untuk form ini menjadi `2026-12-11-wa`.
- Honeypot terisi mendapat respons sukses generik tanpa penyimpanan. Batas percobaan 20 per jam per hash IP sebelum Turnstile, lalu 5 submit tersimpan per jam setelah Turnstile.
- Turnstile fail-closed: tanpa secret server route menjawab 503; verifikasi gagal atau timeout 5 detik ditolak.
- Hash IP memakai HMAC-SHA256 berkunci server, bukan SHA-256 polos, dan event rate dihapus setelah 24 jam.
- Isi form tidak masuk log, audit, atau email; tidak ada email notifikasi. Lead hanya terbaca Admin aktif. Digantikan keputusan pemilik 11-12-2026: isi form juga dikirim lewat WhatsApp kepada penerima notifikasi staf, sehingga lead tidak lagi hanya terbaca Admin aktif.
- Test key Turnstile Cloudflare hanya dipakai lokal/CI; key production diisi pemilik di Vercel.

Form doa dan kunjungan (P3-005) memakai alur yang sama lewat helper bersama `lib/forms/public-form.mjs`:

- Route `POST /api/doa` dan `POST /api/kunjungan` dengan aturan body, honeypot, Turnstile, dan HMAC IP yang sama. Rate limit terpisah per form: `prayer_attempt`/`prayer` dan `visit_attempt`/`visit`, masing-masing 20 percobaan dan 5 submit tersimpan per jam per hash IP.
- Doa: nama dan kontak opsional; "Saya ingin dihubungi" hanya berlaku bila kontak diisi. Kunjungan: tanggal tidak boleh lewat menurut Asia/Makassar, jumlah orang 1-20.
- Versi consent `draft-2026-11-02` disimpan per baris sampai copy disahkan gereja. Tidak ada email notifikasi; isi doa dan data kunjungan tidak masuk log atau audit dan hanya terbaca Admin aktif. Digantikan keputusan pemilik 11-12-2026: isi doa dan data kunjungan juga dikirim lewat WhatsApp kepada penerima notifikasi staf, dan versi consent menjadi `2026-12-11-wa` (lihat bagian Notifikasi WhatsApp di bawah).

## Notifikasi WhatsApp lewat WAHA (keputusan 11-12-2026)

Keputusan pemilik 11-12-2026 menetapkan jalur ini. Rancangan lengkapnya ada di [spec WAHA](../superpowers/specs/2026-12-11-whatsapp-waha-design.md).

- **Jalur tidak resmi:** WAHA (open source) berjalan di laptop pemilik dengan Podman, bukan WhatsApp Cloud API resmi. Nomor bot dapat diblokir WhatsApp. Karena itu dipakai nomor khusus bot, bukan nomor pribadi, dan volume kirim dibuat rendah.
- **Ketersediaan:** bila laptop mati, WhatsApp ikut mati dan tidak ada pesan yang terkirim. Pemilik menerima risiko ini untuk sekarang. Formulir tetap tersimpan dan berhasil; kegagalan dicatat, dan admin dapat mengirim ulang dari portal.
- **Penerima:** nomor staf atau pelayan di tabel `whatsapp_recipients`, diatur admin di tab WhatsApp portal. Penerima tidak perlu akun portal dan tidak terhubung ke `profiles`. Tabel ini hanya dapat dibaca dan diubah admin; audit hanya mencatat empat digit terakhir nomor.
- **Isi pesan:** nama, kontak, dan isi kiriman lengkap, ditambah tautan portal yang hanya berguna bagi admin. Data pastoral dengan demikian sampai ke penerima yang tidak bisa melihatnya di portal. Kontak jemaat (nomor WhatsApp atau email) dikirim seperti diisi (karakter format WhatsApp dinetralkan, maksimal 254 karakter). Kontak itu tetap tersimpan di baris formulir seperti sebelumnya, dan tidak ada daftar terpisah nomor jemaat. Tidak ada pesan ke nomor pribadi jemaat.
- **Salinan:** salinan di ponsel penerima berada di luar penghapusan otomatis 24 bulan. Setiap pesan diakhiri dengan "Mohon hapus pesan ini setelah ditindaklanjuti."
- **Persetujuan:** formulir doa, kunjungan, dan minat belajar memakai versi consent `2026-12-11-wa` dengan kalimat: "Data diteruskan lewat WhatsApp kepada pelayan yang bertugas dan disimpan di sistem paling lama 24 bulan, lalu dihapus. Pelayan diminta menghapus pesan WhatsApp setelah ditindaklanjuti."
- **Log:** `whatsapp_messages` hanya mencatat jenis, sumber, status, dan error ringkas (maksimal 200 karakter). Isi pesan tidak disimpan. Kolom `chat_id` berisi nomor lengkap penerima staf (`62…@c.us`) untuk notifikasi staf, atau id grup untuk `group_post`. Baris log belum ada penghapusan otomatis; titik terbuka. Editor hanya dapat membaca baris `group_post`.
- **Nomor petugas (keputusan 16-12-2026):** nomor WhatsApp orang yang bertugas pada ibadah atau kegiatan disimpan di tabel `kontak_petugas` agar bot dapat mengirim pesan pribadi berisi peran mereka. Rancangan: [spec petugas dan ganti bot](../superpowers/specs/2026-12-16-whatsapp-petugas-ganti-bot-design.md). Nomor hanya dapat dibaca dan diubah staf dengan hak `ibadah.kelola` (kontak ibadah) atau `konten.kelola` (kontak kegiatan); tidak ada akses anon dan nomor tidak pernah tampil di halaman publik. Staf yang mengisi diminta memastikan petugas setuju dihubungi lewat WhatsApp. Tampilan staf dan audit hanya menampilkan `***` dan empat digit terakhir; log kirim (`whatsapp_messages.chat_id`) menyimpan nomor lengkap sampai pembersihan harian, 7 hari setelah acara (atau bila data asal sudah dihapus), lalu disamarkan.
- **Retensi nomor petugas:** baris kontak dihapus otomatis 7 hari setelah acara (tanggal ibadah atau tanggal berakhir kegiatan, zona Asia/Makassar) oleh cron harian `/api/internal/whatsapp/bersihkan`. Sebelum dihapus, `chat_id` pada log `petugas` acara itu disamarkan menjadi `***` dan empat digit terakhir.
- **Log `petugas`:** `whatsapp_messages` jenis `petugas` (satu baris per pesan pribadi, dengan `contact_id`) hanya dapat dibaca pemegang `hak_akses.kelola` (Superadmin); Editor tidak melihatnya. Isi pesan tidak disimpan.
- **Grup jemaat:** kiriman ke grup hanya lewat tombol staf, dengan konfirmasi dan pratinjau. Tombol "Kirim ke grup" memiliki penjaga duplikat 60 detik. Penjaga ini tidak mengunci, sehingga dua klik pada saat yang sama tetap bisa mengirim dua kali. Pengiriman otomatis hanya lewat pengingat H-1 di bawah. Flyer pengumuman ikut terkirim hanya bila aset Published, consent `approved`, dan tidak hidden.
- **Pengingat otomatis (H-1):** cron harian `/api/internal/whatsapp/pengingat` (06.00 WITA, dijaga `CRON_SECRET`) mengirim pengingat ke grup dan ke semua petugas bernomor untuk kegiatan atau ibadah yang dicentang staf; sekali per tanggal acara. Log di `whatsapp_messages` memakai `sent_by` null (tampil "Sistem"). Respons dan log konsol hanya berisi jumlah, tidak pernah nomor. Vercel kadang mengirim satu event cron dua kali; dua proses yang tumpang tindih bisa sama-sama lolos cek dedupe 20 jam, sehingga kiriman ganda yang jarang terjadi mungkin muncul dan diterima.
- **Rahasia:** `WAHA_API_KEY` dan URL Funnel hanya ada di env server (Vercel dan `.env.local`), tidak pernah dikirim ke browser.

## Foto, anak, dan unduhan

- Setiap aset menyimpan bukti/rujukan persetujuan sebelum Published.
- Foto anak perlu izin orang tua/wali yang dicatat.
- Admin dapat hide aset seketika; query publik dan unduhan ZIP harus menghormati hidden/revoked state.
- Derivative publik adalah JPEG teroptimasi tanpa EXIF/geolocation. Original tidak disimpan pada pilot.
- Unduhan satu aset, album, atau kategori hanya memasukkan aset Published + approved consent + public_download_enabled.
- Job ZIP memiliki batas jumlah file/ukuran, rate limit, masa hidup singkat, dan URL bertanda tangan pendek bila Storage dipakai.

## Cache perangkat dan service worker (P5-001)

- Service worker hanya didaftarkan dari layout publik. Area staff tidak pernah memiliki service worker, sehingga halaman terautentikasi tidak dapat tersimpan di perangkat dan diputar ulang ke pengguna lain.
- `/staff`, `/api`, `/auth`, `/sekolah-sabat`, dan `/pelajari-alkitab` ada di daftar tolak di dalam worker: tidak pernah ditulis ke cache dan tidak pernah dilayani dari cache. Daftar ini ditegakkan di dalam worker, bukan disimpulkan dari rute yang kebetulan tidak di-precache.
- Hanya navigasi halaman ke rute shell publik yang di-cache. `fetch()` ke URL yang sama tidak disimpan, sehingga respons API tidak ikut terseret.
- Cache perangkat tidak memuat PII, data pastoral, atau materi Sekolah Sabat. Offline materi tetap tertutup oleh gate P4-005.
- Cache diberi nama menurut build id dan dihapus seluruhnya saat build baru aktif. Jalur pemulihan `RESET_CACHE` menghapus semua cache bila shell rusak.
- Catatan pribadi Sekolah Sabat (P4-006) tetap berada di `window.localStorage`, bukan di cache service worker, dan tidak pernah dikirim ke server.

### Kejujuran salinan tersimpan (P5-002)

- Halaman publik bersifat *network-first* dan dirender server, sehingga salinan tersimpan sudah berisi pengumuman dan agenda. P5-002 **tidak** menambah cache data baru: yang ditambahkan hanya cap waktu dan pemberitahuan, karena jemaat berhak tahu ketika yang dibacanya bukan halaman terbaru.
- Setiap halaman yang disimpan diberi cap waktu pengambilan. Cap itu hanya menempel pada salinan yang disimpan; respons yang diterima halaman tidak diubah.
- Salinan berumur ≥ 24 jam dinyatakan **lama**, bukan sekadar tersimpan, dan menawarkan **Pulihkan** yang menjalankan `RESET_CACHE`.
- Penanda tidak muncul untuk salinan yang baru diambil, agar tidak dilatih untuk diabaikan.
- Pertanyaan "berapa umur salinan ini" dijawab hanya dengan stempel waktu. Isi respons tidak pernah dikembalikan lewat jalur itu, sehingga penanda tidak dapat dipakai membaca salinan terlarang.
- Umur salinan **tidak** disimpulkan dari `navigator.onLine`: status online tidak memberi tahu apakah halaman datang dari jaringan atau dari cache.
- Batas yang diketahui: jam perangkat yang salah membuat umur salah (tidak ada waktu server sebagai pembanding), dan cap di masa depan diperlakukan sebagai usang. Salinan yang tersimpan sebelum rilis ini tidak bercap sehingga tidak memberi penanda sampai kunjungan online berikutnya.

## Impor course (P3-003)
- Berkas impor diperlakukan sebagai input tak tepercaya: batas 2 MB dibaca secara streaming, UTF-8 ketat, daftar kunci yang diizinkan, dan URL hanya `https://` tanpa userinfo.
- Kontrak yang sama ditegakkan di database (`course_imports_payload_contract`) sehingga insert langsung lewat Data API tidak melewati validasi.
- Hasil impor hanya menjadi Draft setelah Admin meninjau sumber dan lisensi; audit tidak menyimpan payload. Anonim tidak dapat membaca staging maupun course Draft.

## RLS, key, dan secrets

- Aktifkan RLS dan grants minimum pada semua tabel exposed.
- Publishable key boleh berada di aplikasi; service-role key hanya server/Edge Function.
- Jangan percaya role dari browser atau user_metadata.
- Storage buckets memakai policy terpisah dari metadata tabel.
- Secret environment dimasukkan langsung ke provider, tidak ke repository, fixture, atau dokumentasi nilai nyata.
- Rotasi key bila terpapar, lalu audit logs dan deployment history.

## Retensi, backup, dan pemulihan

- Doa, pengunjung, dan lead: retensi tetap paling lama 24 bulan; retensi data yang sudah dikumpulkan tidak dapat diubah atau diperpanjang. Lead minat belajar (consent `2026-10-29`, "paling lama 24 bulan") serta permohonan doa dan data kunjungan (copy "paling lama 24 bulan") dihapus pada cut-off tetap 24 bulan dikurangi 120 hari agar salinan backup (paling lama 90 hari) juga hilang sebelum 24 bulan ([runbook retensi](../04-delivery/RETENTION-DELETION-RUNBOOK.md)). Periode lain hanya berlaku untuk pengumpulan baru dengan copy dan versi consent baru yang disahkan, lewat issue terpisah. Sejak P3-006, Admin menjalankan penghapusan mingguan lewat tombol **Hapus data kedaluwarsa** di tab Log Audit; portal tidak menyediakan ubah retensi atau ekspor (keputusan pemilik 2026-11-03). Salinan di WhatsApp (lihat bagian Notifikasi WhatsApp di atas) berada di luar penghapusan otomatis ini (keputusan pemilik 11-12-2026).
- Akses data pastoral diaudit: setiap muat portal Admin menulis satu `pastoral.viewed` berisi jumlah baris per tabel, dan data tidak ditampilkan bila audit gagal. Audit penghapusan (`*.purged`) berisi jumlah dan cut-off saja.
- Konten publik archived tetap dipertahankan hingga Admin melakukan penghapusan sesuai kebijakan.
- Backup manual terenkripsi: bulanan dan sebelum migration yang mengubah struktur/data.
- Backup dikuasai gereja pada lokasi akses-terbatas. Catat tanggal, cakupan, checksum, penyimpanan, dan penanggung jawab.
- Uji pemulihan minimal setiap enam bulan pada lingkungan nonproduksi; catat hasil dan perbaikan.

## Insiden

1. Hentikan akses yang diduga bocor: cabut role, rotate secret, atau nonaktifkan endpoint sesuai dampak.
2. Lindungi bukti: audit log, deployment reference, waktu, dan cakupan; jangan menyebarkan PII.
3. Nilai data yang terkena dan informasikan pimpinan gereja sesuai prosedur internal.
4. Perbaiki policy/kode, tambahkan test regresi, lalu review ulang sebelum membuka layanan.

## Gate sebelum produksi

- Kebijakan cookie/consent dan penilaian koneksi pihak ketiga masih memerlukan keputusan gereja. [Inventaris awal P1-004](../04-delivery/records/P1-004-2026-11-08.md) mencatat batas pengujian serta dependensi eksternal; inventaris itu bukan persetujuan kebijakan atau bukti perilaku production.

- Domain dan sender email resmi tersedia; SPF/DKIM/DMARC dinilai.
- Project production/backup/restore telah diuji.
- Privacy notice, consent copy, dan kontak pengelola data disetujui gereja.
- RLS test, dependency scan, dan kontrol akses Admin disetujui.
- Penggunaan Vercel dan Supabase sesuai paket/anggaran yang berlaku.
