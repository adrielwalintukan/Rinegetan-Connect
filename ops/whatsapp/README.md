# WAHA WhatsApp di laptop (Podman)

WAHA (WhatsApp HTTP API) berjalan sebagai container di laptop pemilik, memakai nomor bot khusus.
Image yang dipakai: `docker.io/devlikeapro/waha:gows-2026.11.1` (engine GOWS). Nama variabel lingkungan
sudah dicocokkan dengan dokumentasi WAHA; ganti versi image hanya setelah memeriksa ulang dokumentasinya.

Alurnya: Vercel memanggil alamat Tailscale Funnel → Funnel meneruskan ke `127.0.0.1:3100` di laptop → container WAHA.
Bila laptop mati, WhatsApp tidak terkirim; formulir tetap tersimpan dan admin bisa menekan "Kirim ulang".

Semua perintah dijalankan dari akar repo di PowerShell. Langkah 1 sampai 7 cukup sekali; setelah itu pakai
bagian [Setelah laptop mati atau restart](#setelah-laptop-mati-atau-restart).

## 1. Pasang
- Podman Desktop atau Podman CLI, lalu `podman machine init` (sekali saja).
- Tailscale:
  ```powershell
  winget install --id Tailscale.Tailscale -e
  ```
  Tutup lalu buka PowerShell baru agar perintah `tailscale` dikenali (atau pakai
  `& "C:\Program Files\Tailscale\tailscale.exe"`). Login lewat ikon Tailscale di taskbar atau `tailscale up`.
  Tailscale berjalan sebagai service Windows dan menyala sendiri setelah restart.

## 2. Isi `waha.env`
```powershell
Copy-Item ops/whatsapp/waha.env.example ops/whatsapp/waha.env
```
Isi semua kredensial: `WAHA_API_KEY`, `WAHA_DASHBOARD_USERNAME`, `WAHA_DASHBOARD_PASSWORD`,
`WHATSAPP_SWAGGER_USERNAME`, dan `WHATSAPP_SWAGGER_PASSWORD`. Semuanya harus terisi sebelum Funnel (langkah 5) dinyalakan,
karena Funnel membuka WAHA ke internet termasuk Swagger.
`WAHA_API_KEY` harus string acak biasa (plain), bukan bentuk `sha512:...`, karena skrip dan portal mengirimnya apa adanya sebagai `X-Api-Key`.
Berkas ini di-ignore git; jangan dibagikan atau di-commit.

Buat `WAHA_API_KEY` tanpa menampilkannya di layar (lihat [Ganti API key](#ganti-api-key)). Jangan menempel kunci ke chat,
issue, atau tangkapan layar; kunci yang sempat tampil dianggap bocor dan harus diganti.

Setiap kali `waha.env` diubah, jalankan `podman rm -f waha` lalu `./ops/whatsapp/start.ps1` lagi
(`podman start` tidak membaca ulang env-file; sesi tetap aman di volume `waha-sessions`).

## 3. Jalankan
```powershell
./ops/whatsapp/start.ps1
./ops/whatsapp/status.ps1
```
Skrip aman dijalankan berulang. Port host 3100 (3000 dipakai `next dev`); jangan menjalankan server lain di 3100.
Container memakai `--restart=always` dan hanya mendengarkan `127.0.0.1:3100`.
WAHA butuh sekitar 20 detik untuk siap: "connection was closed unexpectedly" sesaat setelah start berarti tunggu lalu ulangi `status.ps1`.

## 4. Scan QR
Buka `http://127.0.0.1:3100/dashboard`, login dengan akun dashboard. Bila baris worker WAHA bertanda ✕ merah,
klik Edit (pensil) dan isi API Key dengan `WAHA_API_KEY`. Pakai sesi `default` (jangan "Start New"), klik ikon QR,
lalu scan dari WhatsApp di HP nomor bot (Perangkat tertaut). Status sesi menjadi `WORKING`.

## 5. Tailscale Funnel
```powershell
tailscale funnel --bg 3100
```
Pertama kali, Tailscale menampilkan "Funnel is not enabled on your tailnet" beserta tautan. Buka tautan itu dengan akun
Tailscale yang sama, setujui, dan perintah lanjut sendiri. Catat alamat `https://<host>.<tailnet>.ts.net` yang ditampilkan.
Dengan `--bg`, Funnel tersimpan dan aktif lagi setelah restart. Matikan dengan `tailscale funnel --https=443 off`.

Cek dari luar bahwa hanya `/ping` yang terbuka; semua yang lain wajib `X-Api-Key` atau login:
```powershell
foreach ($p in '/ping', '/api/sessions', '/dashboard/', '/api/') {
  try { $c = (Invoke-WebRequest "https://<host>.<tailnet>.ts.net$p" -UseBasicParsing).StatusCode } catch { $c = $_.Exception.Response.StatusCode.value__ }
  "$p $c"
}
```
Hasil yang benar: `/ping 200`, sisanya `401`.

## 6. Variabel di Vercel dan lokal
Isi di Vercel (Settings → Environment Variables → Add Environment Variable) serta `frontend/.env.local`:
- `WAHA_URL` = alamat Funnel tanpa garis miring di akhir (lokal boleh `http://127.0.0.1:3100`)
- `WAHA_API_KEY` = nilai yang sama dengan di `waha.env`, tipe **Secret**
- `WAHA_SESSION` = `default`

Pilih Environments **Production dan Preview**. Variabel baru hanya terbaca oleh deployment baru: setelah Save,
buka Deployments lalu **Redeploy** deployment production terakhir. Cek di Portal Staff > WhatsApp bahwa
tulisan "belum dikonfigurasi" sudah hilang.

## 7. Otomatis saat login (Task Scheduler)
Jalankan sekali dari akar repo:
```powershell
$repo = (Get-Location).Path; Register-ScheduledTask -TaskName "WAHA Rinegetan" -Trigger (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME) -Action (New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$repo\ops\whatsapp\start.ps1`"" -WorkingDirectory $repo)
```
Hasilnya task `WAHA Rinegetan` berstatus `Ready`: setiap login Windows, `start.ps1` menyalakan mesin Podman dan container WAHA.
Task tidak berjalan sebelum login. Uji tanpa restart (aman, `start.ps1` idempoten):
```powershell
Start-ScheduledTask -TaskName "WAHA Rinegetan"; Start-Sleep 10; Get-ScheduledTaskInfo -TaskName "WAHA Rinegetan" | Select-Object LastRunTime, LastTaskResult
```
`LastTaskResult` `0` berarti berhasil. Hapus task dengan `Unregister-ScheduledTask -TaskName "WAHA Rinegetan"`.

## Setelah laptop mati atau restart
Dengan task di langkah 7, cukup:
1. Login ke Windows, tunggu sekitar satu menit.
2. Cek sesi, harus `WORKING`:
   ```powershell
   ./ops/whatsapp/status.ps1
   ```
3. Cek Funnel, harus `(Funnel on)` dengan `proxy http://127.0.0.1:3100`:
   ```powershell
   tailscale funnel status
   ```
   Bila kosong: `tailscale funnel --bg 3100`.

Tanpa task otomatis, jalankan `./ops/whatsapp/start.ps1` dulu sebelum langkah 2.
Bila salah satu gagal, lihat [Pemulihan](#8-pemulihan).

## Ganti API key
Buat kunci baru dengan generator kriptografis, tulis ke `waha.env` dan `frontend/.env.local`, lalu salin ke clipboard
tanpa menampilkannya:
```powershell
$b = New-Object byte[] 24; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $k = -join ($b | ForEach-Object { $_.ToString('x2') })
foreach ($f in "ops\whatsapp\waha.env", "frontend\.env.local") {
  $p = Join-Path (Get-Location) $f
  $lines = [Collections.Generic.List[string]][IO.File]::ReadAllLines($p)
  $i = $lines.FindIndex({ param($l) $l -match '^WAHA_API_KEY=' })
  if ($i -ge 0) { $lines[$i] = "WAHA_API_KEY=$k" } else { $lines.Add("WAHA_API_KEY=$k") }
  [IO.File]::WriteAllLines($p, $lines, (New-Object Text.UTF8Encoding($false)))
  "diperbarui: $f"
}
Set-Clipboard $k; Remove-Variable k, b
```
Lalu:
1. `podman rm -f waha`, `./ops/whatsapp/start.ps1`, dan `./ops/whatsapp/status.ps1` (harus `WORKING`, bukan 401).
2. Bila worker di dashboard bertanda ✕ merah, isi ulang API Key-nya (langkah 4).
3. Ganti `WAHA_API_KEY` di Vercel (Production dan Preview) dengan isi clipboard, lalu Redeploy.

## Fitur petugas dan ganti nomor bot dari portal
- **Kirim ke grup untuk kegiatan:** tombol di editor kegiatan mengirim pengumuman ke grup yang dipilih. Pesan grup dikirim dulu; bila gagal, pesan pribadi tidak dikirim.
- **Pesan pribadi ke petugas:** nomor petugas diisi di editor ibadah dan kegiatan; setelah grup berhasil, bot mengirim satu pesan pribadi per nomor (beberapa peran digabung). Nomor dihapus otomatis 7 hari setelah acara oleh cron harian `30 21 * * *` UTC (`/api/internal/whatsapp/bersihkan`, memakai `CRON_SECRET` yang sama dengan notifikasi).
- **Kirim ulang:** pesan `petugas` yang gagal dapat dikirim ulang dari log di tab WhatsApp (hak `hak_akses.kelola`).
- **Ganti nomor bot lewat portal:** di tab WhatsApp, pilih ganti nomor bot, scan QR dengan nomor baru, lalu pilih ulang grup. Bila WAHA tidak terjangkau, portal menampilkan pesan jelas dan grup tersimpan tidak dihapus. Dashboard WAHA dan langkah di [Pemulihan](#8-pemulihan) tetap menjadi **cadangan** bila portal tidak dapat dipakai.

## 8. Pemulihan
- **`status.ps1` 401 Unauthorized:** container masih memakai kunci lama. `podman rm -f waha` lalu `start.ps1`.
- **"connection was closed unexpectedly" atau "Unable to connect":** WAHA masih startup atau mati. Tunggu 20 detik;
  bila tetap, jalankan `start.ps1`.
- **Sesi logout / status `SCAN_QR_CODE` atau `FAILED`:** coba restart sesi di dashboard; bila tetap, scan ulang QR (langkah 4).
- **Nomor diblokir WhatsApp:** siapkan nomor bot baru, hapus volume lama (`podman rm -f waha; podman volume rm waha-sessions`),
  jalankan `start.ps1`, scan QR dengan nomor baru, lalu pilih ulang grup tujuan di portal.
- **Port 3100 tidak menjawab padahal container `Up`** (terjadi 11-12-2026 setelah `podman machine` di-restart):
  `podman machine ssh "podman network reload waha"`, lalu cek `status.ps1`. Sesi tidak perlu scan ulang.
- **`tailscale` tidak dikenali:** buka PowerShell baru, atau pakai `& "C:\Program Files\Tailscale\tailscale.exe"`.
- **Funnel kosong atau Tailscale logout:** login lewat ikon Tailscale di taskbar, lalu `tailscale funnel --bg 3100`.
- **Portal Staff masih "belum dikonfigurasi":** cek ketiga variabel di Vercel ada untuk Production, lalu Redeploy.
- **Cadangan sesi:** `./ops/whatsapp/backup-session.ps1` menyimpan `%USERPROFILE%\waha-backup\<tanggal>.tar`.
