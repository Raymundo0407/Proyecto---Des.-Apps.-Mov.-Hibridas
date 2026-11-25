
<?php

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// Valores predeterminados
$host = getenv("DB_HOST") ?: "localhost";
$usuario = getenv("DB_USER") ?: "gabriel";
$password = getenv("DB_PASSWORD") ?: "";
$baseDatos = getenv("DB_NAME") ?: "WEB";
$puerto = (int)(getenv("DB_PORT") ?: 3306);

// Configuración privada para XAMPP local
$archivoLocal = __DIR__ . "/config.local.php";

if (file_exists($archivoLocal)) {
    $configLocal = require $archivoLocal;

    if (is_array($configLocal)) {
        $host = getenv("DB_HOST") ?: ($configLocal["host"] ?? $host);
        $usuario = getenv("DB_USER") ?: ($configLocal["usuario"] ?? $usuario);
        $password = getenv("DB_PASSWORD") ?: ($configLocal["password"] ?? $password);
        $baseDatos = getenv("DB_NAME") ?: ($configLocal["baseDatos"] ?? $baseDatos);
        $puerto = (int)(getenv("DB_PORT") ?: ($configLocal["puerto"] ?? $puerto));
    }
}

try {
    $conexion = new mysqli(
        $host,
        $usuario,
        $password,
        $baseDatos,
        $puerto
    );

    $conexion->set_charset("utf8mb4");

} catch (mysqli_sql_exception $e) {

    error_log("Error de conexión MySQL: " . $e->getMessage());

    http_response_code(500);
    header("Content-Type: application/json; charset=UTF-8");

    die(json_encode([
        "success" => false,
        "message" => "Error de conexión con la base de datos."
    ]));
}
