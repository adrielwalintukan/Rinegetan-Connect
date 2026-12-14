# Menjalankan WAHA lewat Podman. Aman dijalankan berulang (idempoten).
$ErrorActionPreference = 'Stop'
$Image = 'docker.io/devlikeapro/waha:gows-2026.11.1'
$EnvFile = Join-Path $PSScriptRoot 'waha.env'

if (-not (Test-Path $EnvFile)) {
    Write-Error "waha.env tidak ditemukan. Salin waha.env.example menjadi waha.env di $PSScriptRoot lalu isi nilainya."
}

# Mesin Podman: nyalakan hanya bila belum berjalan.
$machineRunning = (podman machine list --format '{{.Running}}') -contains 'true'
if (-not $machineRunning) { podman machine start }

$exists = podman ps -a --filter 'name=^waha$' --format '{{.Names}}'
if ($exists -eq 'waha') {
    podman start waha
} else {
    podman run -d --name waha --restart=always -p 127.0.0.1:3100:3000 `
        --env-file $EnvFile -v waha-sessions:/app/.sessions $Image
}
if ($LASTEXITCODE -ne 0) { Write-Error 'Gagal menjalankan container waha.' }
Write-Host 'WAHA berjalan di http://127.0.0.1:3100'
