# Demostración del control de concurrencia:
# dos clientes intentan reservar EXACTAMENTE el mismo horario al mismo tiempo.
# Resultado esperado: una solicitud responde 201 (creada) y la otra 409 (horario ocupado).
#
# Uso (con la API encendida):
#   powershell -ExecutionPolicy Bypass -File scripts\prueba-concurrencia.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\prueba-concurrencia.ps1 -Api http://192.168.1.93:5080

param(
    [string]$Api = "http://localhost:5080",
    [int]$ServicioId = 1
)

$ErrorActionPreference = "Stop"

function Get-Token($correo, $password) {
    $cuerpo = @{ correo = $correo; password = $password } | ConvertTo-Json
    (Invoke-RestMethod -Method Post -Uri "$Api/auth/login" -ContentType "application/json" -Body $cuerpo).token
}

$tokenA = Get-Token "cliente01@demo.com" "Cliente123!"
$tokenB = Get-Token "cliente02@demo.com" "Cliente123!"

# Buscar el primer horario libre de los próximos días.
$espacio = $null
for ($i = 1; $i -le 14 -and -not $espacio; $i++) {
    $fecha = (Get-Date).AddDays($i).ToString("yyyy-MM-dd")
    $disp = Invoke-RestMethod -Uri "$Api/disponibilidad?servicioId=$ServicioId&fecha=$fecha" -Headers @{ Authorization = "Bearer $tokenA" }
    if ($disp.espacios.Count -gt 0) { $espacio = $disp.espacios[0].inicio }
}
if (-not $espacio) { throw "No se encontró ningún horario libre." }
Write-Host "Horario a disputar: $espacio" -ForegroundColor Cyan

$bloque = {
    param($Api, $Token, $ServicioId, $Inicio)
    $cuerpo = @{ servicioId = $ServicioId; fechaHoraInicio = $Inicio } | ConvertTo-Json
    try {
        $r = Invoke-WebRequest -Method Post -Uri "$Api/citas" -ContentType "application/json" -Body $cuerpo `
            -Headers @{ Authorization = "Bearer $Token" } -UseBasicParsing
        "$($r.StatusCode) $($r.Content)"
    } catch {
        $resp = $_.Exception.Response
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
        "$([int]$resp.StatusCode) $($sr.ReadToEnd())"
    }
}

# Lanzar las dos reservas en paralelo.
$j1 = Start-Job -ScriptBlock $bloque -ArgumentList $Api, $tokenA, $ServicioId, $espacio
$j2 = Start-Job -ScriptBlock $bloque -ArgumentList $Api, $tokenB, $ServicioId, $espacio
$resultados = Receive-Job -Job $j1, $j2 -Wait -AutoRemoveJob

Write-Host "`nCliente 01 -> $($resultados[0])"
Write-Host "Cliente 02 -> $($resultados[1])"
