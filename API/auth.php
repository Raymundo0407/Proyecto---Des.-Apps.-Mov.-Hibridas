
<?php

/**
 * Comprueba el token de autenticación enviado por la aplicación.
 * Devuelve los datos del usuario autenticado.
 */

// ==========================================
// 1. AUTENTICAR SOLICITUD
// ==========================================

function autenticarSolicitud(
    mysqli $conexion,
    array $rolesPermitidos = []
): array {

    // ==========================================
    // 2. OBTENER ENCABEZADOS HTTP
    // ==========================================

    $encabezados = function_exists("getallheaders")
        ? getallheaders()
        : [];

    if (!is_array($encabezados)) {
        $encabezados = [];
    }

    // Normalizar nombres de encabezados.
    $encabezadosNormalizados = [];

    foreach ($encabezados as $nombre => $valor) {
        $encabezadosNormalizados[strtolower($nombre)] = $valor;
    }

    // Recuperar Authorization.
    $autorizacion =
        $encabezadosNormalizados["authorization"]
        ?? $_SERVER["HTTP_AUTHORIZATION"]
        ?? $_SERVER["REDIRECT_HTTP_AUTHORIZATION"]
        ?? "";

    // ==========================================
    // 3. VALIDAR FORMATO DEL TOKEN
    // ==========================================

    if (
        !is_string($autorizacion) ||
        !preg_match(
            '/^Bearer\s+([a-f0-9]{64})$/i',
            trim($autorizacion),
            $coincidencias
        )
    ) {

        responderAuth(
            false,
            "Token de autenticación requerido.",
            401
        );
    }

    $token = $coincidencias[1];

    // ==========================================
    // 4. CALCULAR HASH DEL TOKEN
    // ==========================================

    $tokenHash = hash("sha256", $token);

    // ==========================================
    // 5. BUSCAR SESIÓN ACTIVA
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT
            id,
            rol,
            usuario_id
         FROM sesiones_api
         WHERE token_hash = ?
           AND revocado = 0
           AND expira_en > UTC_TIMESTAMP()
         LIMIT 1"
    );

    $consulta->bind_param(
        "s",
        $tokenHash
    );

    $consulta->execute();

    $resultado = $consulta->get_result();

    $sesion = $resultado->fetch_assoc();

    $consulta->close();

    // ==========================================
    // 6. VERIFICAR EXISTENCIA DE SESIÓN
    // ==========================================

    if (!$sesion) {

        responderAuth(
            false,
            "Sesión inválida o expirada.",
            401
        );
    }

    // ==========================================
    // 7. VALIDAR PERMISOS DEL USUARIO
    // ==========================================

    if (
        !empty($rolesPermitidos) &&
        !in_array(
            $sesion["rol"],
            $rolesPermitidos,
            true
        )
    ) {

        responderAuth(
            false,
            "No tienes permiso para realizar esta operación.",
            403
        );
    }

    // ==========================================
    // 8. DEVOLVER DATOS DE SESIÓN
    // ==========================================

    return [
        "sesion_id" => (int)$sesion["id"],
        "rol" => $sesion["rol"],
        "usuario_id" => (int)$sesion["usuario_id"]
    ];
}

// ==========================================
// 9. RESPUESTA JSON DE AUTENTICACIÓN
// ==========================================

function responderAuth(
    bool $success,
    string $message,
    int $codigo
): void {

    http_response_code($codigo);

    header("Content-Type: application/json; charset=UTF-8");

    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

?>
