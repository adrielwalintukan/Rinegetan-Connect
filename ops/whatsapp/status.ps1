# Mencetak status container waha dan status sesi 'default'.
$ErrorActionPreference = 'Stop'
$EnvFile = Join-Path $PSScriptRoot 'waha.env'
if (-not (Test-Path $EnvFile)) { Write-Error "waha.env tidak ditemukan di $PSScriptRoot." }

podman ps -a --filter 'name=^waha$' --format 'Container {{.Names}}: {{.Status}}'

$line = Get-Content $EnvFile | Where-Object { $_ -match '^WAHA_API_KEY=' } | Select-Object -First 1
$key = if ($line) { $line.Substring('WAHA_API_KEY='.Length).Trim() } else { '' }
try {
    Invoke-RestMethod -Uri 'http://127.0.0.1:3100/api/sessions/default' -Headers @{ 'X-Api-Key' = $key } |
        Select-Object name, status, engine | Format-List
} catch {
    Write-Host "Sesi tidak terjangkau: $($_.Exception.Message)"
    exit 1
}
