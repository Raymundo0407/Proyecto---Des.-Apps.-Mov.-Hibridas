<?php
require_once __DIR__ . '/cors.php';

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once "conexion.php";
require_once "auth.php";

function responderCancelacion($success, $message, $status = 200) {
    http_response_code($status);
    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responderCancelacion(false, "Metodo no permitido.", 405);
}

try {
    $sesion = autenticarSolicitud($conexion, ["alumno"]);
    $usuario_id = (int)$sesion["usuario_id"];

    $datos = json_decode(file_get_contents("php://input"), true);

    $pedido_id = filter_var(
        $datos["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$pedido_id || $pedido_id <= 0) {
        responderCancelacion(false, "Pedido no valido.", 400);
    }

    $sql = "UPDATE pedidos
            SET estado = 'cancelado'
            WHERE id = ?
              AND usuario_id = ?
              AND estado = 'pendiente'
              AND fecha >= DATE_SUB(NOW(), INTERVAL 60 SECOND)
              AND fecha <= NOW()";

    $consulta = $conexion->prepare($sql);
    $consulta->bind_param("ii", $pedido_id, $usuario_id);
    $consulta->execute();

    if ($consulta->affected_rows !== 1) {
        $consulta->close();
        responderCancelacion(
            false,
            "El tiempo para cancelar termino o el pedido ya cambio de estado.",
            409
        );
    }

    $consulta->close();

    responderCancelacion(true, "Pedido cancelado correctamente.");

} catch (Throwable $error) {
    error_log("Error cancelar_pedido.php: " . $error->getMessage());

    responderCancelacion(
        false,
        "Ocurrio un error al cancelar el pedido.",
        500
    );
}

?>
