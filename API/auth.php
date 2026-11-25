
<?php

/**
 * Comprueba el token de autenticación enviado por la aplicación.
 * Devuelve los datos del usuario autenticado.
 */
function autenticarSolicitud(
    mysqli $conexion,
    array $rolesPermitidos = []
): array {

    // Obtener encabezados HTTP.
    $encabezados = function_exists("getallheaders")
        ? getallheaders()
        : [];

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

    // Comprobar formato Bearer y token hexadecimal de 64 caracteres.
    if (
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

    // Buscar el hash del token en la base de datos.
    $tokenHash = hash("sha256", $token);

    $consulta = $conexion->prepare(
        "SELECT id, rol, usuario_id
         FROM sesiones_api
         WHERE token_hash = ?
           AND revocado = 0
           AND expira_en > NOW()
         LIMIT 1"
    );

    $consulta->bind_param("s", $tokenHash);
    $consulta->execute();

    $resultado = $consulta->get_result();
    $sesion = $resultado->fetch_assoc();

    $consulta->close();

    if (!$sesion) {
        responderAuth(
            false,
            "Sesión inválida o expirada.",
            401
        );
    }

    // Comprobar permisos del rol.
    if (
        !empty($rolesPermitidos) &&
        !in_array($sesion["rol"], $rolesPermitidos, true)
    ) {
        responderAuth(
            false,
            "No tienes permiso para realizar esta operación.",
            403
        );
    }

    return [
        "sesion_id" => (int)$sesion["id"],
        "rol" => $sesion["rol"],
        "usuario_id" => (int)$sesion["usuario_id"]
    ];
}

/**
 * Respuesta JSON para errores de autenticación.
 */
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
