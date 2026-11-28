
<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

// ==========================================
// RESPUESTA JSON
// ==========================================

function responderEstado(
    bool $success,
    string $message,
    int $status = 200,
    array $extra = []
): void {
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

// ==========================================
// VARIABLES
// ==========================================

$transaccion = false;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderEstado(
            false,
            "Método no permitido.",
            405
        );
    }

    // ==========================================
    // 2. AUTENTICAR CAFETERÍA
    // ==========================================

    $sesion = autenticarSolicitud(
        $conexion,
        ["cafeteria"]
    );

    $cafeteria_id = (int)$sesion["usuario_id"];

    // ==========================================
    // 3. RECIBIR JSON
    // ==========================================

    $contenido = file_get_contents("php://input");
    $datos = json_decode($contenido, true);

    if (!is_array($datos)) {
        responderEstado(
            false,
            "Los datos recibidos no son válidos.",
            400
        );
    }

    // ==========================================
    // 4. VALIDAR PEDIDO
    // ==========================================

    $pedido_id = filter_var(
        $datos["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$pedido_id || $pedido_id <= 0) {
        responderEstado(
            false,
            "El número de pedido no es válido.",
            400
        );
    }

    // ==========================================
    // 5. VALIDAR ESTADO SOLICITADO
    // ==========================================

    $nuevoEstado = strtolower(
        trim((string)($datos["estado"] ?? ""))
    );

    $estadosPermitidos = [
        "aceptado",
        "en_preparacion",
        "listo",
        "cancelado"
    ];

    if (!in_array($nuevoEstado, $estadosPermitidos, true)) {
        responderEstado(
            false,
            "El estado solicitado no es válido.",
            400
        );
    }

    // ==========================================
    // 6. VALIDAR MOTIVO DE CANCELACIÓN
    // ==========================================

    $motivo = trim(
        (string)($datos["motivo_cancelacion"] ?? "")
    );

    if ($nuevoEstado === "cancelado") {

        if ($motivo === "") {
            responderEstado(
                false,
                "Debes seleccionar un motivo para cancelar el pedido.",
                400
            );
        }

        if (mb_strlen($motivo) > 255) {
            responderEstado(
                false,
                "El motivo de cancelación es demasiado largo.",
                400
            );
        }
    } else {
        $motivo = "";
    }

    // ==========================================
    // 7. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();
    $transaccion = true;

    // ==========================================
    // 8. CONSULTAR Y BLOQUEAR PEDIDO
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT id, cafeteria_id, estado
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

    $pedido = $consulta
        ->get_result()
        ->fetch_assoc();

    $consulta->close();

    if (!$pedido) {
        throw new DomainException(
            "El pedido no existe o no pertenece a tu cafetería."
        );
    }

    // ==========================================
    // 9. VALIDAR TRANSICIONES
    // ==========================================

    $estadoActual = strtolower(
        trim((string)$pedido["estado"])
    );

    $transiciones = [
        "pendiente" => [
            "aceptado",
            "cancelado"
        ],

        "aceptado" => [
            "en_preparacion",
            "cancelado"
        ],

        "en_preparacion" => [
            "listo",
            "cancelado"
        ],

        "listo" => [],

        "completado" => [],

        "cancelado" => []
    ];

    if (!isset($transiciones[$estadoActual])) {
        throw new DomainException(
            "El pedido tiene un estado desconocido."
        );
    }

    if (!in_array(
        $nuevoEstado,
        $transiciones[$estadoActual],
        true
    )) {
        throw new DomainException(
            "No se puede cambiar el pedido de " .
            $estadoActual .
            " a " .
            $nuevoEstado .
            "."
        );
    }

    // ==========================================
    // 10. ACTUALIZAR PEDIDO
    // ==========================================

    if ($nuevoEstado === "cancelado") {

        $actualizar = $conexion->prepare(
            "UPDATE pedidos
             SET estado = ?,
                 motivo_cancelacion = ?
             WHERE id = ?
               AND cafeteria_id = ?"
        );

        $actualizar->bind_param(
            "ssii",
            $nuevoEstado,
            $motivo,
            $pedido_id,
            $cafeteria_id
        );

    } else {

        $actualizar = $conexion->prepare(
            "UPDATE pedidos
             SET estado = ?
             WHERE id = ?
               AND cafeteria_id = ?"
        );

        $actualizar->bind_param(
            "sii",
            $nuevoEstado,
            $pedido_id,
            $cafeteria_id
        );
    }

    $actualizar->execute();
    $actualizar->close();

    // ==========================================
    // 11. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();
    $transaccion = false;

    // ==========================================
    // 12. RESPUESTA
    // ==========================================

    $mensajes = [
        "aceptado" => "El pedido fue aceptado correctamente.",
        "en_preparacion" => "El pedido pasó a preparación.",
        "listo" => "El pedido está listo para recoger.",
        "cancelado" => "El pedido fue cancelado correctamente."
    ];

    responderEstado(
        true,
        $mensajes[$nuevoEstado],
        200,
        [
            "pedido_id" => $pedido_id,
            "estado_anterior" => $estadoActual,
            "estado" => $nuevoEstado,
            "motivo_cancelacion" => $nuevoEstado === "cancelado"
                ? $motivo
                : null
        ]
    );

} catch (DomainException $error) {

    if ($transaccion) {
        $conexion->rollback();
        $transaccion = false;
    }

    responderEstado(
        false,
        $error->getMessage(),
        409
    );

} catch (Throwable $error) {

    if ($transaccion) {
        try {
            $conexion->rollback();
        } catch (Throwable $rollbackError) {
            error_log(
                "Error rollback cambiar_estado_pedido_cafeteria.php: " .
                $rollbackError->getMessage()
            );
        }
    }

    error_log(
        "Error cambiar_estado_pedido_cafeteria.php: " .
        $error->getMessage()
    );

    responderEstado(
        false,
        "Ocurrió un error al actualizar el pedido.",
        500
    );
}

?>
