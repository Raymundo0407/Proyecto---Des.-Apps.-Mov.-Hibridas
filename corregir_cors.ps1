
$ErrorActionPreference = "Stop"

$dir = "C:\xampp\htdocs\cafeteria\API"
$fecha = Get-Date -Format "yyyyMMdd_HHmmss"
$backup = Join-Path $dir "respaldo_$fecha"

New-Item -ItemType Directory -Path $backup -Force | Out-Null

# Crear respaldo de los PHP actuales
Get-ChildItem $dir -Filter "*.php" -File |
    Copy-Item -Destination $backup

# Crear cors.php
$cors = @'
<?php
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';

$permitidos = [
    'http://localhost:8081',
    'http://localhost:19006',
    'http://127.0.0.1:8081',
    'http://127.0.0.1:19006',
    'http://192.168.3.123:8081',
    'http://192.168.3.123:19006'
];

if (in_array($origen, $permitidos, true)) {
    header("Access-Control-Allow-Origin: " . $origen);
}

header("Vary: Origin");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Accept");
header("Access-Control-Max-Age: 86400");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}
'@

Set-Content -Path (Join-Path $dir "cors.php") -Value $cors -Encoding UTF8

# Agregar CORS a los endpoints PHP
$excluir = @("cors.php", "conexion.php", "auth.php")

Get-ChildItem $dir -Filter "*.php" -File |
    Where-Object { $_.Name -notin $excluir } |
    ForEach-Object {
        $archivo = $_
        $contenido = Get-Content $archivo.FullName -Raw

        if ($contenido -notmatch 'require_once\s+__DIR__\s*\.\s*["'']/cors\.php["'']') {
            $nuevo = [regex]::Replace(
                $contenido,
                '<\?php',
                '<?php' + "`r`nrequire_once __DIR__ . '/cors.php';",
                1
            )

            if ($nuevo -ne $contenido) {
                Set-Content -Path $archivo.FullName -Value $nuevo -Encoding UTF8
                Write-Host "CORS agregado: $($archivo.Name)" -ForegroundColor Green
            }
        }
        else {
            Write-Host "Ya tenía CORS: $($archivo.Name)" -ForegroundColor Yellow
        }
    }

Write-Host ""
Write-Host "Proceso terminado." -ForegroundColor Green
Write-Host "Respaldo guardado en: $backup"
