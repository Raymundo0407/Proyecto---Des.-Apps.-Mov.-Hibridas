
<?php

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// ==========================================
// 1. CONFIGURACIÓN DE CONEXIÓN
// ==========================================

$archivoLocal = __DIR__ . "/config.local.php";
$configLocal = [];

if (file_exists($archivoLocal)) {

    $configLocal = require $archivoLocal;

    if (!is_array($configLocal)) {
        $configLocal = [];
    }
}

// Variables de entorno
$envHost = getenv("DB_HOST");
$envUser = getenv("DB_USER");
$envPassword = getenv("DB_PASSWORD");
$envName = getenv("DB_NAME");
$envPort = getenv("DB_PORT");
$envSSL = getenv("DB_SSL");
$envCA = getenv("DB_SSL_CA");

// Prioridad: variables de entorno > config.local.php
$host = $envHost !== false
    ? $envHost
    : ($configLocal["host"] ?? "localhost");

$usuario = $envUser !== false
    ? $envUser
    : ($configLocal["usuario"] ?? "gabriel");

$password = $envPassword !== false
    ? $envPassword
    : ($configLocal["password"] ?? "");

$baseDatos = $envName !== false
    ? $envName
    : ($configLocal["baseDatos"] ?? "WEB");

$puerto = (int)(
    $envPort !== false
        ? $envPort
        : ($configLocal["puerto"] ?? 3306)
);

$ssl = $envSSL !== false
    ? filter_var($envSSL, FILTER_VALIDATE_BOOLEAN)
    : (bool)($configLocal["ssl"] ?? false);

$certificadoCA = $envCA !== false
    ? $envCA
    : ($configLocal["ca"] ?? null);

// ==========================================
// 2. VALIDAR CONFIGURACIÓN
// ==========================================

if (
    !is_string($host) ||
    trim($host) === "" ||
    !is_string($usuario) ||
    trim($usuario) === "" ||
    !is_string($password) ||
    !is_string($baseDatos) ||
    trim($baseDatos) === "" ||
    $puerto < 1 ||
    $puerto > 65535
) {

    error_log("Configuración MySQL inválida.");

    http_response_code(500);

    header("Content-Type: application/json; charset=UTF-8");

    die(json_encode([
        "success" => false,
        "message" => "La configuración de la base de datos no es válida."
    ], JSON_UNESCAPED_UNICODE));
}

// ==========================================
// 3. ESTABLECER CONEXIÓN
// ==========================================

$conexion = null;

try {

    $conexion = mysqli_init();

    if (!$conexion) {
        throw new RuntimeException(
            "No se pudo inicializar MySQLi."
        );
    }

    // Tiempo máximo de conexión
    $conexion->options(
        MYSQLI_OPT_CONNECT_TIMEOUT,
        15
    );

    $flags = 0;

    // ======================================
    // 4. CONFIGURAR TLS PARA ENZONIC
    // ======================================

    if ($ssl) {

        if (
            !defined("MYSQLI_CLIENT_SSL") ||
            !defined("MYSQLI_CLIENT_SSL_VERIFY_SERVER_CERT")
        ) {
            throw new RuntimeException(
                "PHP no dispone de las opciones necesarias para verificar TLS."
            );
        }

        // Validar certificado CA personalizado, si existe.
        if (
            $certificadoCA !== null &&
            $certificadoCA !== ""
        ) {

            if (
                !is_string($certificadoCA) ||
                !is_file($certificadoCA) ||
                !is_readable($certificadoCA)
            ) {
                throw new RuntimeException(
                    "El certificado CA no existe o no se puede leer."
                );
            }
        }

        // Configurar certificado CA.
        $conexion->ssl_set(
            null,
            null,
            $certificadoCA ?: null,
            null,
            null
        );

        // Exigir conexión cifrada y verificación del certificado.
        $flags |= MYSQLI_CLIENT_SSL;
        $flags |= MYSQLI_CLIENT_SSL_VERIFY_SERVER_CERT;
    }

    // ======================================
    // 5. CONECTAR A MYSQL
    // ======================================

    mysqli_real_connect(
        $conexion,
        $host,
        $usuario,
        $password,
        $baseDatos,
        $puerto,
        null,
        $flags
    );

    // ======================================
    // 6. CONFIGURAR CARACTERES
    // ======================================

    $conexion->set_charset("utf8mb4");

    // ======================================
    // 7. CONFIGURAR ZONA HORARIA UTC
    // ======================================

    $conexion->query("SET time_zone = '+00:00'");

} catch (Throwable $error) {

    // Registrar error real en Apache.
    error_log(
        "Error de conexión MySQL: " .
        $error->getMessage()
    );

    if ($conexion instanceof mysqli) {

        try {
            $conexion->close();
        } catch (Throwable $ignorado) {
        }
    }

    http_response_code(500);

    header("Content-Type: application/json; charset=UTF-8");

    die(json_encode([
        "success" => false,
        "message" => "Error de conexión con la base de datos."
    ], JSON_UNESCAPED_UNICODE));
}

