# Mengekspor volume waha-sessions ke %USERPROFILE%\waha-backup\<tanggal>.tar
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:USERPROFILE 'waha-backup'
New-Item -ItemType Directory -Force $dir | Out-Null
$out = Join-Path $dir ("{0}.tar" -f (Get-Date -Format 'yyyy-MM-dd'))
podman volume export waha-sessions --output $out
if ($LASTEXITCODE -ne 0) { Write-Error 'Ekspor volume gagal.' }
Write-Host "Cadangan tersimpan: $out"
