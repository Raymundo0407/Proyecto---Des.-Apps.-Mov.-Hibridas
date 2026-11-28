
<?php

ob_start();

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

function responderCompletar($codigo, $datos) {

    if (ob_get_length()) {
        ob_clean();
    }

    http_response_code($codigo);

    echo json_encode(
        $datos,
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

$transaccionIniciada = false;

try {

    // 1. Verificar método HTTP.
    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderCompletar(405, [
            "success" => false,
            "message" => "Método no permitido."
        ]);
    }

    // 2. Autenticar alumno.
    $sesion = autenticarSolicitud($conexion, ["alumno"]);
    $usuario_id = (int)$sesion["usuario_id"];

    // 3. Leer JSON.
    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        responderCompletar(400, [
            "success" => false,
            "message" => "Datos inválidos."
        ]);
    }

    // 4. Validar ID del pedido.
    $pedido_id = filter_var(
        $data["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$pedido_id || $pedido_id <= 0) {
        responderCompletar(400, [
            "success" => false,
            "message" => "ID de pedido inválido."
        ]);
    }

    // 5. Iniciar transacción.
    $conexion->begin_transaction();
    $transaccionIniciada = true;

    // 6. Verificar propiedad y bloquear el pedido.
    $consulta = $conexion->prepare(
        "SELECT estado
         FROM pedidos
         WHERE id = ?
           AND usuario_id = ?
         LIMIT 1
         FOR UPDATE"
    );

    $consulta->bind_param(
        "ii",
        $pedido_id,
        $usuario_id
    );

    $consulta->execute();

    $pedido = $consulta->get_result()->fetch_assoc();

    $consulta->close();

    if (!$pedido) {

        $conexion->rollback();
        $transaccionIniciada = false;

        responderCompletar(404, [
            "success" => false,
            "message" => "No se encontró el pedido."
        ]);
    }

    // 7. Comprobar si ya estaba completado.
    if ($pedido["estado"] === "completado") {

        $conexion->commit();
        $transaccionIniciada = false;

        responderCompletar(200, [
            "success" => true,
            "message" => "El pedido ya estaba completado.",
            "estado" => "completado"
        ]);
    }

    // 8. Solamente permitir pedidos listos.
    if ($pedido["estado"] !== "listo") {

        $conexion->rollback();
        $transaccionIniciada = false;

        responderCompletar(409, [
            "success" => false,
            "message" => "El pedido todavía no está listo para recoger."
        ]);
    }

    // 9. Actualizar estado.
    $actualizacion = $conexion->prepare(
        "UPDATE pedidos
         SET estado = 'completado'
         WHERE id = ?
           AND usuario_id = ?
           AND estado = 'listo'"
    );

    $actualizacion->bind_param(
        "ii",
        $pedido_id,
        $usuario_id
    );

    $actualizacion->execute();

    $cambios = $actualizacion->affected_rows;

    $actualizacion->close();

    if ($cambios !== 1) {
        throw new Exception("No se pudo actualizar el pedido.");
    }

    // 10. Confirmar transacción.
    $conexion->commit();
    $transaccionIniciada = false;

    responderCompletar(200, [
        "success" => true,
        "message" => "Pedido completado correctamente.",
        "estado" => "completado"
    ]);

} catch (Throwable $error) {

    if ($transaccionIniciada) {
        try {
            $conexion->rollback();
        } catch (Throwable $ignorado) {
        }
    }

    error_log(
        "Error completar_pedido.php: " . $error->getMessage()
    );

    responderCompletar(500, [
        "success" => false,
        "message" => "Ocurrió un error al completar el pedido."
    ]);
}

?>
