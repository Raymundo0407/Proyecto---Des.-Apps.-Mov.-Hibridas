
<?php
require_once __DIR__ . '/cors.php';
header("Content-Type: application/json; charset=UTF-8");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once("conexion.php");
require_once("auth.php");

function responderPedido($success, $message, $extra = [], $codigo = 200) {
    http_response_code($codigo);

    echo json_encode(
        array_merge([
            "success" => $success,
            "message" => $message
        ], $extra),
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responderPedido(false, "Método no permitido.", [], 405);
}

try {
    // 1. Autenticar al alumno mediante su token.
    $sesion = autenticarSolicitud($conexion, ["alumno"]);
    $usuario_id = (int)$sesion["usuario_id"];

    // 2. Leer los datos enviados por la aplicación.
    $data = json_decode(file_get_contents("php://input"), true);

    if (!is_array($data)) {
        responderPedido(false, "JSON inválido.", [], 400);
    }

    // 3. Validar identificador único de la solicitud.
    $solicitud_id = trim((string)($data["solicitud_id"] ?? ""));

    if (
        strlen($solicitud_id) < 16 ||
        strlen($solicitud_id) > 64 ||
        !preg_match('/^[A-Za-z0-9_-]+$/', $solicitud_id)
    ) {
        responderPedido(
            false,
            "Identificador de solicitud inválido.",
            [],
            400
        );
    }

    // 4. Comprobar si esta solicitud ya generó un pedido.
    $stmtExistente = $conexion->prepare(
        "SELECT id, cafeteria_id, total, estado
         FROM pedidos
         WHERE solicitud_id = ? AND usuario_id = ?
         LIMIT 1"
    );

    $stmtExistente->bind_param("si", $solicitud_id, $usuario_id);
    $stmtExistente->execute();

    $pedidoExistente = $stmtExistente->get_result()->fetch_assoc();
    $stmtExistente->close();

    if ($pedidoExistente) {
        responderPedido(
            true,
            "Este pedido ya había sido registrado.",
            [
                "pedido_id" => (int)$pedidoExistente["id"],
                "cafeteria_id" => (int)$pedidoExistente["cafeteria_id"],
                "total" => $pedidoExistente["total"],
                "estado" => $pedidoExistente["estado"],
                "duplicado" => true
            ]
        );
    }

    // 5. Validar método de pago.
    $metodo_pago_id = filter_var(
        $data["metodo_pago_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$metodo_pago_id || $metodo_pago_id <= 0) {
        responderPedido(false, "Método de pago inválido.", [], 400);
    }

    // 6. Validar productos.
    if (
        !isset($data["productos"]) ||
        !is_array($data["productos"]) ||
        count($data["productos"]) === 0
    ) {
        responderPedido(false, "El carrito está vacío.", [], 400);
    }

    if (count($data["productos"]) > 50) {
        responderPedido(false, "Demasiados productos.", [], 400);
    }

    // 7. Unificar productos repetidos y validar cantidades.
    $productosSolicitados = [];

    foreach ($data["productos"] as $producto) {
        if (!is_array($producto)) {
            responderPedido(false, "Producto inválido.", [], 400);
        }

        $producto_id = filter_var(
            $producto["id"] ?? null,
            FILTER_VALIDATE_INT
        );

        $cantidad = filter_var(
            $producto["cantidad"] ?? null,
            FILTER_VALIDATE_INT
        );

        if (
            !$producto_id || $producto_id <= 0 ||
            !$cantidad || $cantidad <= 0 || $cantidad > 99
        ) {
            responderPedido(
                false,
                "Producto o cantidad inválidos.",
                [],
                400
            );
        }

        if (!isset($productosSolicitados[$producto_id])) {
            $productosSolicitados[$producto_id] = 0;
        }

        $productosSolicitados[$producto_id] += $cantidad;

        if ($productosSolicitados[$producto_id] > 99) {
            responderPedido(
                false,
                "Cantidad máxima excedida.",
                [],
                400
            );
        }
    }

    // 8. Iniciar transacción.
    $conexion->begin_transaction();

    // Verificar que el alumno exista.
    $stmtAlumno = $conexion->prepare(
        "SELECT id FROM alumnos WHERE id = ?"
    );

    $stmtAlumno->bind_param("i", $usuario_id);
    $stmtAlumno->execute();

    if ($stmtAlumno->get_result()->num_rows === 0) {
        throw new Exception("El alumno de la sesión no existe.");
    }

    $stmtAlumno->close();

    // Verificar método de pago.
    $stmtMetodo = $conexion->prepare(
        "SELECT id FROM metodos_pago WHERE id = ?"
    );

    $stmtMetodo->bind_param("i", $metodo_pago_id);
    $stmtMetodo->execute();

    if ($stmtMetodo->get_result()->num_rows === 0) {
        throw new Exception("El método de pago no existe.");
    }

    $stmtMetodo->close();

    // 9. Bloquear productos durante la creación del pedido.
    $stmtProducto = $conexion->prepare(
        "SELECT id, precio, usuario_id, disponible
         FROM productos
         WHERE id = ?
         FOR UPDATE"
    );

    $productosValidos = [];
    $cafeteria_id = null;
    $totalCentavos = 0;

    foreach ($productosSolicitados as $producto_id => $cantidad) {
        $stmtProducto->bind_param("i", $producto_id);
        $stmtProducto->execute();

        $productoBD = $stmtProducto->get_result()->fetch_assoc();

        if (!$productoBD) {
            throw new Exception("Uno de los productos ya no existe.");
        }

        if ((int)$productoBD["disponible"] !== 1) {
            throw new Exception("Uno de los productos no está disponible.");
        }

        $propietario = (int)$productoBD["usuario_id"];

        if ($propietario <= 0) {
            throw new Exception("Un producto no tiene cafetería asignada.");
        }

        if ($cafeteria_id === null) {
            $cafeteria_id = $propietario;
        } elseif ($cafeteria_id !== $propietario) {
            throw new Exception(
                "No puedes combinar productos de diferentes cafeterías."
            );
        }

        $precioCentavos = (int)round(
            (float)$productoBD["precio"] * 100
        );

        if ($precioCentavos <= 0) {
            throw new Exception("El precio de un producto es inválido.");
        }

        $subtotalCentavos = $precioCentavos * $cantidad;
        $totalCentavos += $subtotalCentavos;

        $productosValidos[] = [
            "id" => (int)$producto_id,
            "cantidad" => (int)$cantidad,
            "subtotal" => number_format(
                $subtotalCentavos / 100,
                2,
                ".",
                ""
            )
        ];
    }

    $stmtProducto->close();

    if ($cafeteria_id === null) {
        throw new Exception("No se pudo identificar la cafetería.");
    }

    $total = number_format(
        $totalCentavos / 100,
        2,
        ".",
        ""
    );

    // 10. Crear pedido con identificador único.
    $stmtPedido = $conexion->prepare(
        "INSERT INTO pedidos
            (usuario_id, cafeteria_id, total, estado, metodo_pago_id, solicitud_id)
         VALUES (?, ?, ?, 'pendiente', ?, ?)"
    );

    $stmtPedido->bind_param(
        "iisis",
        $usuario_id,
        $cafeteria_id,
        $total,
        $metodo_pago_id,
        $solicitud_id
    );

    $stmtPedido->execute();

    $pedido_id = $conexion->insert_id;
    $stmtPedido->close();

    // 11. Registrar detalles del pedido.
    $stmtDetalle = $conexion->prepare(
        "INSERT INTO detalle_pedido
            (pedido_id, producto_id, cantidad, subtotal)
         VALUES (?, ?, ?, ?)"
    );

    foreach ($productosValidos as $producto) {
        $producto_id = $producto["id"];
        $cantidad = $producto["cantidad"];
        $subtotal = $producto["subtotal"];

        $stmtDetalle->bind_param(
            "iiis",
            $pedido_id,
            $producto_id,
            $cantidad,
            $subtotal
        );

        $stmtDetalle->execute();
    }

    $stmtDetalle->close();

    // 12. Confirmar transacción.
    $conexion->commit();

    responderPedido(
        true,
        "Pedido realizado correctamente.",
        [
            "pedido_id" => $pedido_id,
            "cafeteria_id" => $cafeteria_id,
            "total" => $total,
            "estado" => "pendiente",
            "duplicado" => false
        ]
    );

} catch (Throwable $error) {

    // Deshacer cualquier operación incompleta.
    try {
        $conexion->rollback();
    } catch (Throwable $rollbackError) {
        error_log($rollbackError->getMessage());
    }

    // 13. Detectar si otra solicitud registró el mismo identificador.
    if (
        $error instanceof mysqli_sql_exception &&
        (int)$error->getCode() === 1062 &&
        isset($solicitud_id, $usuario_id)
    ) {
        try {
            $stmtDuplicado = $conexion->prepare(
                "SELECT id, cafeteria_id, total, estado
                 FROM pedidos
                 WHERE solicitud_id = ? AND usuario_id = ?
                 LIMIT 1"
            );

            $stmtDuplicado->bind_param(
                "si",
                $solicitud_id,
                $usuario_id
            );

            $stmtDuplicado->execute();

            $pedidoDuplicado = $stmtDuplicado->get_result()->fetch_assoc();
            $stmtDuplicado->close();

            if ($pedidoDuplicado) {
                responderPedido(
                    true,
                    "Este pedido ya había sido registrado.",
                    [
                        "pedido_id" => (int)$pedidoDuplicado["id"],
                        "cafeteria_id" => (int)$pedidoDuplicado["cafeteria_id"],
                        "total" => $pedidoDuplicado["total"],
                        "estado" => $pedidoDuplicado["estado"],
                        "duplicado" => true
                    ]
                );
            }

        } catch (Throwable $consultaError) {
            error_log(
                "Error consultando pedido duplicado: " .
                $consultaError->getMessage()
            );
        }
    }

    error_log(
        "Error crear_pedido.php: " . $error->getMessage()
    );

    responderPedido(
        false,
        "No se pudo crear el pedido. Verifica los productos e inténtalo nuevamente.",
        [],
        400
    );
}
?>

