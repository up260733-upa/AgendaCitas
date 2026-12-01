# Detiene PostgreSQL portátil.
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\bd-detener.ps1

param([string]$Raiz = (Join-Path $env:USERPROFILE "AgendaCitasDB"))

& (Join-Path $Raiz "pgsql\bin\pg_ctl.exe") stop -D (Join-Path $Raiz "data") -m fast
