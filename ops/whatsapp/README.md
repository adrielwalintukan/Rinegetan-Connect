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
Isi `WAHA_API_KEY` (string acak panjang), `WAHA_DASHBOARD_USERNAME`, dan `WAHA_DASHBOARD_PASSWORD`.
Berkas ini di-ignore git; jangan dibagikan atau di-commit.

## 3. Jalankan
```powershell
./ops/whatsapp/start.ps1
./ops/whatsapp/status.ps1
```
Skrip aman dijalankan berulang. Container memakai `--restart=always` dan hanya mendengarkan `127.0.0.1:3000`.

## 4. Scan QR
Buka `http://127.0.0.1:3000/dashboard`, login dengan akun dashboard, mulai sesi `default`, lalu scan QR
dari WhatsApp di HP nomor bot (Perangkat tertaut). Status sesi menjadi `WORKING`.

## 5. Tailscale Funnel
```powershell
tailscale funnel --bg 3000
```
Catat alamat `https://<host>.<tailnet>.ts.net` yang ditampilkan. Semua permintaan ke WAHA wajib memakai header `X-Api-Key`.

## 6. Variabel di Vercel dan lokal
Isi di Vercel (Production dan Preview) serta `frontend/.env.local`:
- `WAHA_URL` = alamat Funnel (lokal boleh `http://127.0.0.1:3000`)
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
- **Cadangan sesi:** `./ops/whatsapp/backup-session.ps1` menyimpan `%USERPROFILE%\waha-backup\<tanggal>.tar`.
