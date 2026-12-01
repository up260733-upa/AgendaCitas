# Inicia PostgreSQL portátil para la Agenda de Citas.
# La primera vez crea el clúster de datos, el usuario "agenda" y la base "agenda_citas".
#
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\bd-iniciar.ps1
#
# Por defecto busca PostgreSQL en %USERPROFILE%\AgendaCitasDB\pgsql (fuera de OneDrive,
# porque la sincronización bloquea los archivos de la base de datos).

param(
    [string]$Raiz = (Join-Path $env:USERPROFILE "AgendaCitasDB"),
    [int]$Puerto = 5432
)

$ErrorActionPreference = "Stop"
$bin = Join-Path $Raiz "pgsql\bin"
$datos = Join-Path $Raiz "data"
$log = Join-Path $Raiz "postgres.log"

if (-not (Test-Path (Join-Path $bin "pg_ctl.exe"))) {
    throw "No se encontró PostgreSQL en $bin. Descarga el ZIP de binarios de https://www.enterprisedb.com/download-postgresql-binaries y descomprímelo en $Raiz."
}

if (-not (Test-Path (Join-Path $datos "PG_VERSION"))) {
    Write-Host "Creando el clúster de datos en $datos ..." -ForegroundColor Cyan
    $pw = Join-Path $Raiz "pw.tmp"
    Set-Content -Path $pw -Value "agenda123" -NoNewline -Encoding ascii
    & (Join-Path $bin "initdb.exe") -D $datos -U agenda --pwfile=$pw -E UTF8 --locale=C --auth=scram-sha-256 | Out-Null
    Remove-Item $pw
    $nuevo = $true
}

& (Join-Path $bin "pg_ctl.exe") status -D $datos *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Host "PostgreSQL ya estaba en ejecución (puerto $Puerto)." -ForegroundColor Green
} else {
    # Se lanza en un proceso aparte para que el servidor no se quede ligado a esta consola.
    Start-Process -FilePath (Join-Path $bin "pg_ctl.exe") -ArgumentList @("start", "-D", "`"$datos`"", "-l", "`"$log`"", "-o", "`"-p $Puerto`"") -WindowStyle Hidden
    $listo = $false
    for ($i = 0; $i -lt 30 -and -not $listo; $i++) {
        Start-Sleep -Seconds 1
        & (Join-Path $bin "pg_isready.exe") -h localhost -p $Puerto *> $null
        $listo = ($LASTEXITCODE -eq 0)
    }
    if (-not $listo) { throw "No se pudo iniciar PostgreSQL. Revisa $log" }
    Write-Host "PostgreSQL iniciado en el puerto $Puerto." -ForegroundColor Green
}

$env:PGPASSWORD = "agenda123"
$existe = & (Join-Path $bin "psql.exe") -U agenda -h localhost -p $Puerto -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'agenda_citas'"
if ($existe -ne "1") {
    & (Join-Path $bin "createdb.exe") -U agenda -h localhost -p $Puerto agenda_citas
    Write-Host "Base de datos agenda_citas creada (usuario agenda / agenda123)." -ForegroundColor Green
}
