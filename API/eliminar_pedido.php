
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

function responderCancelacion($success, $message, $status = 200) {

    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

$transaccionIniciada = false;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderCancelacion(
            false,
            "Método no permitido.",
            405
        );
    }

    // ==========================================
    // 2. AUTENTICAR AL ALUMNO
    // ==========================================

    $sesion = autenticarSolicitud(
        $conexion,
        ["alumno"]
    );

    $usuario_id = (int)$sesion["usuario_id"];

    // ==========================================
    // 3. LEER Y VALIDAR JSON
    // ==========================================

    $contenido = file_get_contents("php://input");

    $data = json_decode($contenido, true);

    if (!is_array($data)) {
        responderCancelacion(
            false,
            "Los datos recibidos no son válidos.",
            400
        );
    }

    // ==========================================
    // 4. VALIDAR ID DEL PEDIDO
    // ==========================================

    $pedido_id = filter_var(
        $data["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (
        $pedido_id === false ||
        $pedido_id === null ||
        $pedido_id <= 0
    ) {
        responderCancelacion(
            false,
            "El ID del pedido no es válido.",
            400
        );
    }

    // ==========================================
    // 5. CONFIGURAR ZONA HORARIA UTC
    // ==========================================

    $conexion->query("SET time_zone = '+00:00'");

    // ==========================================
    // 6. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();

    $transaccionIniciada = true;

    // ==========================================
    // 7. VERIFICAR PROPIEDAD DEL PEDIDO
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT id, estado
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

        responderCancelacion(
            false,
            "El pedido no existe o no te pertenece.",
            404
        );
    }

    // ==========================================
    // 8. VERIFICAR ESTADO DEL PEDIDO
    // ==========================================

    if ($pedido["estado"] !== "pendiente") {

        $conexion->rollback();
        $transaccionIniciada = false;

        responderCancelacion(
            false,
            "No puedes cancelar este pedido porque ya fue procesado.",
            409
        );
    }

    // ==========================================
    // 9. CANCELAR SOLAMENTE DENTRO DE 60 SEGUNDOS
    // ==========================================

    $actualizacion = $conexion->prepare(
        "UPDATE pedidos
         SET estado = 'cancelado'
         WHERE id = ?
           AND usuario_id = ?
           AND estado = 'pendiente'
           AND fecha >= DATE_SUB(
               UTC_TIMESTAMP(),
               INTERVAL 60 SECOND
           )
           AND fecha <= UTC_TIMESTAMP()"
    );

    $actualizacion->bind_param(
        "ii",
        $pedido_id,
        $usuario_id
    );

    $actualizacion->execute();

    $cancelado = $actualizacion->affected_rows === 1;

    $actualizacion->close();

    if (!$cancelado) {

        $conexion->rollback();
        $transaccionIniciada = false;

        responderCancelacion(
            false,
            "El tiempo para cancelar terminó. Solamente puedes cancelar durante los primeros 60 segundos.",
            409
        );
    }

    // ==========================================
    // 10. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();

    $transaccionIniciada = false;

    responderCancelacion(
        true,
        "El pedido se canceló correctamente."
    );

} catch (Throwable $error) {

    // ==========================================
    // 11. REVERTIR SI OCURRE UN ERROR
    // ==========================================

    if ($transaccionIniciada) {

        try {
            $conexion->rollback();
        } catch (Throwable $ignorado) {
        }
    }

    error_log(
        "Error eliminar_pedido.php: " .
        $error->getMessage()
    );

    responderCancelacion(
        false,
        "No se pudo cancelar el pedido. Inténtalo nuevamente.",
        500
    );
}

?>
