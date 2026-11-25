
<?php
ob_start();

require_once __DIR__ . '/cors.php';

header("Content-Type: application/json; charset=UTF-8");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once("conexion.php");
require_once("auth.php");

function responder($codigo, $datos) {
    http_response_code($codigo);

    // Evita que avisos o texto de archivos incluidos contaminen el JSON.
    if (ob_get_length()) {
        ob_clean();
    }

    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responder(405, [
        "success" => false,
        "message" => "Método no permitido."
    ]);
}

try {
    $sesion = autenticarSolicitud($conexion, ["alumno"]);
    $usuario_id = (int)$sesion["usuario_id"];

    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        throw new Exception("Datos inválidos.");
    }

    $pedido_id = filter_var(
        $data["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$pedido_id || $pedido_id <= 0) {
        throw new Exception("ID de pedido inválido.");
    }

    // Comprobar que el pedido pertenece al alumno.
    $consulta = $conexion->prepare(
        "SELECT estado FROM pedidos WHERE id = ? AND usuario_id = ?"
    );

    $consulta->bind_param("ii", $pedido_id, $usuario_id);
    $consulta->execute();

    $resultado = $consulta->get_result();
    $pedido = $resultado->fetch_assoc();

    $consulta->close();

    if (!$pedido) {
        responder(404, [
            "success" => false,
            "message" => "No se encontró el pedido."
        ]);
    }

    // Si ya está completado, responder correctamente.
    if ($pedido["estado"] === "completado") {
        responder(200, [
            "success" => true,
            "message" => "El pedido ya estaba completado.",
            "estado" => "completado"
        ]);
    }

    // Solo se permite completar pedidos listos.
    if ($pedido["estado"] !== "listo") {
        responder(409, [
            "success" => false,
            "message" => "El pedido todavía no está listo para recoger."
        ]);
    }

    // Actualizar el pedido.
    $sql = "UPDATE pedidos
            SET estado = 'completado'
            WHERE id = ? AND usuario_id = ? AND estado = 'listo'";

    $consulta = $conexion->prepare($sql);
    $consulta->bind_param("ii", $pedido_id, $usuario_id);
    $consulta->execute();

    $cambios = $consulta->affected_rows;
    $consulta->close();

    if ($cambios !== 1) {
        responder(409, [
            "success" => false,
            "message" => "No se pudo confirmar la recogida. Actualiza tus pedidos e intenta nuevamente."
        ]);
    }

    responder(200, [
        "success" => true,
        "message" => "Pedido completado correctamente.",
        "estado" => "completado"
    ]);

} catch (Throwable $error) {

    error_log("Error completar_pedido.php: " . $error->getMessage());

    responder(500, [
        "success" => false,
        "message" => "Ocurrió un error al completar el pedido."
    ]);
}
?>
