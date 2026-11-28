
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

function responderEstado($success, $message, $status = 200, $extra = []) {

    http_response_code($status);

    echo json_encode(
        array_merge([
            "success" => $success,
            "message" => $message
        ], $extra),
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

$transaccionIniciada = false;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderEstado(false, "Método no permitido.", 405);
    }

    // ==========================================
    // 2. AUTENTICAR CAFETERÍA
    // ==========================================

    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);

    $cafeteria_id = (int)$sesion["usuario_id"];

    // ==========================================
    // 3. LEER Y VALIDAR JSON
    // ==========================================

    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        responderEstado(false, "Datos recibidos no válidos.", 400);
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
        responderEstado(false, "El ID del pedido no es válido.", 400);
    }

    // ==========================================
    // 5. VALIDAR ESTADO SOLICITADO
    // ==========================================

    $estado = $data["estado"] ?? "";

    if (!is_string($estado)) {
        responderEstado(false, "El estado indicado no es válido.", 400);
    }

    $estadosPermitidos = [
        "aceptado",
        "en_preparacion",
        "listo",
        "rechazado",
        "cancelado"
    ];

    if (!in_array($estado, $estadosPermitidos, true)) {
        responderEstado(false, "El estado indicado no es válido.", 400);
    }

    // ==========================================
    // 6. VALIDAR MOTIVO
    // ==========================================

    $motivo = $data["motivo_cancelacion"] ?? "";

    if (!is_string($motivo)) {
        responderEstado(false, "El motivo indicado no es válido.", 400);
    }

    $motivo = trim($motivo);

    if (in_array($estado, ["rechazado", "cancelado"], true)) {

        if ($motivo === "") {
            responderEstado(
                false,
                "Debes indicar el motivo del rechazo o cancelación.",
                400
            );
        }

        if (mb_strlen($motivo, "UTF-8") > 255) {
            responderEstado(
                false,
                "El motivo no puede superar los 255 caracteres.",
                400
            );
        }
    }

    // ==========================================
    // 7. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();

    $transaccionIniciada = true;

    // ==========================================
    // 8. VERIFICAR PROPIEDAD DEL PEDIDO
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT id, estado
         FROM pedidos
         WHERE id = ?
           AND cafeteria_id = ?
         LIMIT 1
         FOR UPDATE"
    );

    $consulta->bind_param(
        "ii",
        $pedido_id,
        $cafeteria_id
    );

    $consulta->execute();

    $pedido = $consulta->get_result()->fetch_assoc();

    $consulta->close();

    if (!$pedido) {

        $conexion->rollback();

        $transaccionIniciada = false;

        responderEstado(
            false,
            "El pedido no existe o no pertenece a tu cafetería.",
            404
        );
    }

    // ==========================================
    // 9. DEFINIR TRANSICIONES PERMITIDAS
    // ==========================================

    $transiciones = [
        "pendiente" => [
            "aceptado",
            "rechazado"
        ],

        "aceptado" => [
            "en_preparacion",
            "cancelado"
        ],

        "en_preparacion" => [
            "listo",
            "cancelado"
        ]
    ];

    $estadoActual = $pedido["estado"];

    if (!in_array(
        $estado,
        $transiciones[$estadoActual] ?? [],
        true
    )) {

        $conexion->rollback();

        $transaccionIniciada = false;

        responderEstado(
            false,
            "No se puede cambiar el pedido de '$estadoActual' a '$estado'.",
            409
        );
    }

    // ==========================================
    // 10. ACTUALIZAR PEDIDO
    // ==========================================

    if (in_array($estado, ["rechazado", "cancelado"], true)) {

        $sql = "
            UPDATE pedidos
            SET estado = ?,
                motivo_cancelacion = ?
            WHERE id = ?
              AND cafeteria_id = ?
        ";

        $actualizacion = $conexion->prepare($sql);

        $actualizacion->bind_param(
            "ssii",
            $estado,
            $motivo,
            $pedido_id,
            $cafeteria_id
        );

    } else {

        $sql = "
            UPDATE pedidos
            SET estado = ?,
                motivo_cancelacion = NULL
            WHERE id = ?
              AND cafeteria_id = ?
        ";

        $actualizacion = $conexion->prepare($sql);

        $actualizacion->bind_param(
            "sii",
            $estado,
            $pedido_id,
            $cafeteria_id
        );
    }

    $actualizacion->execute();

    if ($actualizacion->affected_rows !== 1) {

        $actualizacion->close();

        throw new Exception("No se pudo actualizar el pedido.");
    }

    $actualizacion->close();

    // ==========================================
    // 11. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();

    $transaccionIniciada = false;

    // ==========================================
    // 12. RESPUESTA EXITOSA
    // ==========================================

    responderEstado(
        true,
        "El estado del pedido se actualizó correctamente.",
        200,
        [
            "estado" => $estado,
            "motivo_cancelacion" =>
                in_array($estado, ["rechazado", "cancelado"], true)
                    ? $motivo
                    : null
        ]
    );

} catch (Throwable $error) {

    // ==========================================
    // 13. REVERTIR TRANSACCIÓN SI HAY ERROR
    // ==========================================

    if ($transaccionIniciada) {

        try {
            $conexion->rollback();
        } catch (Throwable $ignorado) {
        }
    }

    error_log(
        "Error cambiar_estado_pedido.php: " .
        $error->getMessage()
    );

    responderEstado(
        false,
        "No se pudo actualizar el estado del pedido.",
        500
    );
}

?>
