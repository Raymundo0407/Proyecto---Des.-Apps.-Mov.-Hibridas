
<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

// ==========================================
// FUNCIÓN DE RESPUESTA JSON
// ==========================================

function responderLogout($success, $message, $status = 200) {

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
        responderLogout(
            false,
            "Método no permitido.",
            405
        );
    }

    // ==========================================
    // 2. AUTENTICAR USUARIO
    // ==========================================

    // Permite cerrar sesión tanto a alumnos
    // como a usuarios de cafetería.

    $sesion = autenticarSolicitud($conexion);

    $sesion_id = (int)$sesion["sesion_id"];

    // ==========================================
    // 3. REVOCAR SESIÓN
    // ==========================================

    $consulta = $conexion->prepare(
        "UPDATE sesiones_api
         SET revocado = 1
         WHERE id = ?
           AND revocado = 0"
    );

    $consulta->bind_param(
        "i",
        $sesion_id
    );

    $consulta->execute();

    $sesionRevocada = $consulta->affected_rows === 1;

    $consulta->close();

    // ==========================================
    // 4. VERIFICAR RESULTADO
    // ==========================================

    if (!$sesionRevocada) {
        responderLogout(
            false,
            "La sesión ya no está activa.",
            401
        );
    }

    // ==========================================
    // 5. RESPUESTA EXITOSA
    // ==========================================

    responderLogout(
        true,
        "Sesión cerrada correctamente."
    );

} catch (Throwable $error) {

    error_log(
        "Error logout.php: " .
        $error->getMessage()
    );

    responderLogout(
        false,
        "No se pudo cerrar la sesión.",
        500
    );
}

?>
