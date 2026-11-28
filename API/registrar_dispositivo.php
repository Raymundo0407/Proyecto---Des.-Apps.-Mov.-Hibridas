
<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

// ==========================================
// FUNCIÓN DE RESPUESTA JSON
// ==========================================

function responder($success, $message, $status = 200) {

    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responder(false, "Método no permitido.", 405);
    }

    // ==========================================
    // 2. AUTENTICAR AL ALUMNO
    // ==========================================

    $sesion = autenticarSolicitud($conexion, ["alumno"]);

    $usuario_id = (int)$sesion["usuario_id"];

    // ==========================================
    // 3. LEER Y VALIDAR JSON
    // ==========================================

    $contenido = file_get_contents("php://input");

    $datos = json_decode($contenido, true);

    if (!is_array($datos)) {
        responder(false, "Solicitud JSON inválida.", 400);
    }

    // ==========================================
    // 4. VALIDAR TOKEN DE EXPO
    // ==========================================

    $token = $datos["expo_push_token"] ?? "";

    if (!is_string($token)) {
        responder(false, "Token de Expo inválido.", 400);
    }

    $token = trim($token);

    if (
        $token === "" ||
        strlen($token) > 255 ||
        !preg_match('/^(Exponent|Expo)PushToken\[[^\]]+\]$/', $token)
    ) {
        responder(false, "Token de Expo inválido.", 400);
    }

    // ==========================================
    // 5. VALIDAR PLATAFORMA
    // ==========================================

    $plataforma = $datos["plataforma"] ?? "";

    if (!is_string($plataforma)) {
        responder(false, "Plataforma inválida.", 400);
    }

    $plataforma = strtolower(trim($plataforma));

    if (!in_array($plataforma, ["ios", "android"], true)) {
        responder(false, "Plataforma inválida.", 400);
    }

    // ==========================================
    // 6. VERIFICAR EXISTENCIA DEL ALUMNO
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT id
         FROM alumnos
         WHERE id = ?
         LIMIT 1"
    );

    $consulta->bind_param("i", $usuario_id);

    $consulta->execute();

    $alumnoExiste = $consulta->get_result()->num_rows > 0;

    $consulta->close();

    if (!$alumnoExiste) {
        responder(false, "El alumno no existe.", 404);
    }

    // ==========================================
    // 7. REGISTRAR O ACTUALIZAR DISPOSITIVO
    // ==========================================

    $sql = "
        INSERT INTO dispositivos_push (
            usuario_id,
            expo_push_token,
            plataforma,
            activo
        )
        VALUES (?, ?, ?, 1)

        ON DUPLICATE KEY UPDATE
            usuario_id = VALUES(usuario_id),
            plataforma = VALUES(plataforma),
            activo = 1,
            ultima_actualizacion = CURRENT_TIMESTAMP
    ";

    $stmt = $conexion->prepare($sql);

    $stmt->bind_param(
        "iss",
        $usuario_id,
        $token,
        $plataforma
    );

    $stmt->execute();

    $stmt->close();

    // ==========================================
    // 8. RESPUESTA EXITOSA
    // ==========================================

    responder(
        true,
        "Dispositivo registrado correctamente."
    );

} catch (Throwable $error) {

    error_log(
        "Error registrar_dispositivo.php: " .
        $error->getMessage()
    );

    responder(
        false,
        "Error interno al registrar el dispositivo.",
        500
    );
}

?>
