<?php

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

require_once "conexion.php";

function responder($success, $message, $status = 200) {
    http_response_code($status);
    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responder(false, "Método no permitido. Utiliza POST.", 405);
}

$datos = json_decode(file_get_contents("php://input"), true);

if (!is_array($datos)) {
    responder(false, "Solicitud JSON inválida.", 400);
}

$usuario_id = filter_var(
    $datos["usuario_id"] ?? null,
    FILTER_VALIDATE_INT
);

$token = trim($datos["expo_push_token"] ?? "");
$plataforma = strtolower(trim($datos["plataforma"] ?? ""));

if (!$usuario_id || $usuario_id <= 0) {
    responder(false, "Identificador de usuario inválido.", 400);
}

if (
    strlen($token) > 255 ||
    !preg_match('/^(Exponent|Expo)PushToken\[[^\]]+\]$/', $token)
) {
    responder(false, "Token de Expo inválido.", 400);
}

if (!in_array($plataforma, ["ios", "android"], true)) {
    responder(false, "Plataforma inválida.", 400);
}

try {
    $consulta = $conexion->prepare(
        "SELECT id FROM alumnos WHERE id = ? LIMIT 1"
    );

    if (!$consulta) {
        throw new Exception("No se pudo validar el usuario.");
    }

    $consulta->bind_param("i", $usuario_id);
    $consulta->execute();

    $resultado = $consulta->get_result();
    $alumnoExiste = $resultado->num_rows > 0;

    $consulta->close();

    if (!$alumnoExiste) {
        responder(false, "El alumno no existe.", 404);
    }

    $sql = "INSERT INTO dispositivos_push
                (usuario_id, expo_push_token, plataforma, activo)
            VALUES (?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE
                usuario_id = VALUES(usuario_id),
                plataforma = VALUES(plataforma),
                activo = 1,
                ultima_actualizacion = CURRENT_TIMESTAMP";

    $stmt = $conexion->prepare($sql);

    if (!$stmt) {
        throw new Exception("No se pudo preparar el registro.");
    }

    $stmt->bind_param("iss", $usuario_id, $token, $plataforma);

    if (!$stmt->execute()) {
        throw new Exception("No se pudo guardar el dispositivo.");
    }

    $stmt->close();

    responder(true, "Dispositivo registrado correctamente.");

} catch (Throwable $e) {
    error_log("Error registrar_dispositivo: " . $e->getMessage());
    responder(false, "Error interno al registrar el dispositivo.", 500);
}

?>
