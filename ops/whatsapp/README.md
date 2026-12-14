# WAHA WhatsApp di laptop (Podman)

WAHA (WhatsApp HTTP API) berjalan sebagai container di laptop pemilik, memakai nomor bot khusus.
Image yang dipakai: `docker.io/devlikeapro/waha:gows-2026.11.1` (engine GOWS). Nama variabel lingkungan
sudah dicocokkan dengan dokumentasi WAHA; ganti versi image hanya setelah memeriksa ulang dokumentasinya.

Semua perintah dijalankan dari akar repo di PowerShell.

## 1. Pasang
- Podman Desktop atau Podman CLI, lalu `podman machine init` (sekali saja).
- Tailscale (https://tailscale.com/download), login, dan aktifkan Funnel untuk tailnet.

## 2. Isi `waha.env`
```powershell
Copy-Item ops/whatsapp/waha.env.example ops/whatsapp/waha.env
```
Isi semua kredensial: `WAHA_API_KEY`, `WAHA_DASHBOARD_USERNAME`, `WAHA_DASHBOARD_PASSWORD`,
`WHATSAPP_SWAGGER_USERNAME`, dan `WHATSAPP_SWAGGER_PASSWORD`. Semuanya harus terisi sebelum Funnel (langkah 5) dinyalakan,
karena Funnel membuka WAHA ke internet termasuk Swagger.
`WAHA_API_KEY` harus string acak biasa (plain), bukan bentuk `sha512:...`, karena skrip dan portal mengirimnya apa adanya sebagai `X-Api-Key`.
Berkas ini di-ignore git; jangan dibagikan atau di-commit.

Setiap kali `waha.env` diubah, jalankan `podman rm -f waha` lalu `./ops/whatsapp/start.ps1` lagi
(`podman start` tidak membaca ulang env-file; sesi tetap aman di volume `waha-sessions`).

## 3. Jalankan
```powershell
./ops/whatsapp/start.ps1
./ops/whatsapp/status.ps1
```
Skrip aman dijalankan berulang. Port host 3100 (3000 dipakai `next dev`). Container memakai `--restart=always` dan hanya mendengarkan `127.0.0.1:3100`.

## 4. Scan QR
Buka `http://127.0.0.1:3100/dashboard`, login dengan akun dashboard. Bila baris worker WAHA bertanda ✕ merah,
klik Edit (pensil) dan isi API Key dengan `WAHA_API_KEY`. Pakai sesi `default` (jangan "Start New"), klik ikon QR,
lalu scan dari WhatsApp di HP nomor bot (Perangkat tertaut). Status sesi menjadi `WORKING`.

## 5. Tailscale Funnel
```powershell
tailscale funnel --bg 3100
```
Catat alamat `https://<host>.<tailnet>.ts.net` yang ditampilkan. Semua permintaan ke WAHA wajib memakai header `X-Api-Key`.

## 6. Variabel di Vercel dan lokal
Isi di Vercel (Production dan Preview) serta `frontend/.env.local`:
- `WAHA_URL` = alamat Funnel (lokal boleh `http://127.0.0.1:3100`)
- `WAHA_API_KEY` = nilai yang sama dengan di `waha.env`
- `WAHA_SESSION` = `default`

## 7. Otomatis saat login (Task Scheduler)
Buat task baru: pemicu "At log on", aksi program `powershell.exe`, argumen
`-NoProfile -ExecutionPolicy Bypass -File "<path repo>\ops\whatsapp\start.ps1"`, dan "Start in" ke akar repo.
Setelah reboot dan login, `status.ps1` harus menampilkan `WORKING` tanpa tindakan lain.

## 8. Pemulihan
- **Sesi logout / status `SCAN_QR_CODE` atau `FAILED`:** coba restart sesi di dashboard; bila tetap, scan ulang QR (langkah 4).
- **Nomor diblokir WhatsApp:** siapkan nomor bot baru, hapus volume lama (`podman rm -f waha; podman volume rm waha-sessions`),
  jalankan `start.ps1`, scan QR dengan nomor baru, lalu pilih ulang grup tujuan di portal.
- **Port 3100 tidak menjawab padahal container `Up`** (terjadi 11-12-2026 setelah `podman machine` di-restart):
  `podman machine ssh "podman network reload waha"`, lalu cek `status.ps1`. Sesi tidak perlu scan ulang.
- **Cadangan sesi:** `./ops/whatsapp/backup-session.ps1` menyimpan `%USERPROFILE%\waha-backup\<tanggal>.tar`.
