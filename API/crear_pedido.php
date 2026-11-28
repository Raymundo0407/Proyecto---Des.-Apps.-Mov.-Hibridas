
<?php

require_once __DIR__ . "/cors.php";

date_default_timezone_set("America/Cancun");

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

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

// Convertir un precio decimal a centavos sin usar float.
function precioACentavos($precio) {

    $precio = trim((string)$precio);

    if (!preg_match('/^\d+(?:\.\d{1,2})?$/', $precio)) {
        throw new DomainException("El precio de un producto es inválido.");
    }

    $partes = explode(".", $precio);

    $pesos = (int)$partes[0];

    $centavos = isset($partes[1])
        ? (int)str_pad($partes[1], 2, "0")
        : 0;

    if ($pesos > intdiv(PHP_INT_MAX - $centavos, 100)) {
        throw new DomainException("El precio de un producto es demasiado alto.");
    }

    return ($pesos * 100) + $centavos;
}

// Formatear centavos como cantidad decimal.
function centavosADecimal($centavos) {

    return intdiv($centavos, 100) . "." .
        str_pad((string)($centavos % 100), 2, "0", STR_PAD_LEFT);
}

// ==========================================
// VARIABLES DE CONTROL
// ==========================================

$transaccionIniciada = false;
$solicitud_id = null;
$usuario_id = null;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderPedido(false, "Método no permitido.", [], 405);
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

    $data = json_decode($contenido, true);

    if (!is_array($data)) {
        responderPedido(false, "JSON inválido.", [], 400);
    }

    // ==========================================
    // 4. VALIDAR IDENTIFICADOR DE SOLICITUD
    // ==========================================

    if (!isset($data["solicitud_id"]) ||
        !is_string($data["solicitud_id"])) {

        responderPedido(
            false,
            "Identificador de solicitud inválido.",
            [],
            400
        );
    }

    $solicitud_id = trim($data["solicitud_id"]);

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

    // ==========================================
    // 5. COMPROBAR PEDIDO DUPLICADO
    // ==========================================

    $stmtExistente = $conexion->prepare(
        "SELECT id, cafeteria_id, total, estado
         FROM pedidos
         WHERE solicitud_id = ?
           AND usuario_id = ?
         LIMIT 1"
    );

    $stmtExistente->bind_param(
        "si",
        $solicitud_id,
        $usuario_id
    );

    $stmtExistente->execute();

    $pedidoExistente = $stmtExistente
        ->get_result()
        ->fetch_assoc();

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

    // ==========================================
    // 6. VALIDAR MÉTODO DE PAGO
    // ==========================================

    $metodo_pago_id = filter_var(
        $data["metodo_pago_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (!$metodo_pago_id || $metodo_pago_id <= 0) {
        responderPedido(
            false,
            "Método de pago inválido.",
            [],
            400
        );
    }

    // ==========================================
    // 7. VALIDAR PRODUCTOS
    // ==========================================

    if (
        !isset($data["productos"]) ||
        !is_array($data["productos"]) ||
        count($data["productos"]) === 0
    ) {
        responderPedido(
            false,
            "El carrito está vacío.",
            [],
            400
        );
    }

    if (count($data["productos"]) > 50) {
        responderPedido(
            false,
            "Demasiados productos.",
            [],
            400
        );
    }

    // ==========================================
    // 8. UNIFICAR PRODUCTOS Y CANTIDADES
    // ==========================================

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
            !$producto_id ||
            $producto_id <= 0 ||
            !$cantidad ||
            $cantidad <= 0 ||
            $cantidad > 99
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

    // Ordenar IDs para reducir el riesgo de bloqueos simultáneos.
    ksort($productosSolicitados, SORT_NUMERIC);

    // ==========================================
    // 9. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();

    $transaccionIniciada = true;

    // ==========================================
    // 10. VERIFICAR QUE EL ALUMNO EXISTA
    // ==========================================

    $stmtAlumno = $conexion->prepare(
        "SELECT id
         FROM alumnos
         WHERE id = ?
         LIMIT 1"
    );

    $stmtAlumno->bind_param("i", $usuario_id);

    $stmtAlumno->execute();

    if ($stmtAlumno->get_result()->num_rows === 0) {
        $stmtAlumno->close();

        throw new Exception("El alumno de la sesión no existe.");
    }

    $stmtAlumno->close();

    // ==========================================
    // 11. VERIFICAR MÉTODO DE PAGO
    // ==========================================

    $stmtMetodo = $conexion->prepare(
        "SELECT id
         FROM metodos_pago
         WHERE id = ?
         LIMIT 1"
    );

    $stmtMetodo->bind_param("i", $metodo_pago_id);

    $stmtMetodo->execute();

    if ($stmtMetodo->get_result()->num_rows === 0) {
        $stmtMetodo->close();

        responderPedido(
            false,
            "El método de pago no existe.",
            [],
            400
        );
    }

    $stmtMetodo->close();

    // ==========================================
    // 12. VERIFICAR SI LA CAFETERÍA ESTÁ ABIERTA
    // ==========================================

    $zona = new DateTimeZone("America/Cancun");

    $ahora = new DateTimeImmutable("now", $zona);

    $consultaTienda = $conexion->query(
        "SELECT
            hora_apertura,
            hora_cierre,
            dias_abiertos,
            estado_actual,
            estado_manual,
            fin_estado_manual
         FROM configuracion_tienda
         WHERE id = 1
         LIMIT 1
         FOR UPDATE"
    );

    $tienda = $consultaTienda->fetch_assoc();

    $consultaTienda->free();

    if (!$tienda) {
        throw new Exception(
            "No existe la configuración de la cafetería."
        );
    }

    if (
        empty($tienda["hora_apertura"]) ||
        empty($tienda["hora_cierre"]) ||
        empty($tienda["dias_abiertos"])
    ) {
        throw new Exception(
            "La configuración de horarios está incompleta."
        );
    }

    $horaApertura = $tienda["hora_apertura"];
    $horaCierre = $tienda["hora_cierre"];

    if (
        !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $horaApertura) ||
        !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $horaCierre)
    ) {
        throw new Exception("Los horarios configurados no son válidos.");
    }

    if (strlen($horaApertura) === 5) {
        $horaApertura .= ":00";
    }

    if (strlen($horaCierre) === 5) {
        $horaCierre .= ":00";
    }

    $dias = array_map(
        "intval",
        explode(",", $tienda["dias_abiertos"])
    );

    $dias = array_values(array_unique(array_filter(
        $dias,
        function ($dia) {
            return $dia >= 1 && $dia <= 7;
        }
    )));

    if (empty($dias)) {
        throw new Exception("No hay días de apertura configurados.");
    }

    $horaActual = $ahora->format("H:i:s");
    $numeroDia = (int)$ahora->format("N");

    $horarioAbierto =
        in_array($numeroDia, $dias, true) &&
        $horaActual >= $horaApertura &&
        $horaActual < $horaCierre;

    $estadoProgramado = $horarioAbierto
        ? "abierto"
        : "cerrado";

    // Comprobar si existe un estado manual vigente.
    $manualActivo = false;

    if (
        in_array(
            $tienda["estado_manual"],
            ["abierto", "cerrado"],
            true
        ) &&
        !empty($tienda["fin_estado_manual"])
    ) {

        $finManual = new DateTimeImmutable(
            $tienda["fin_estado_manual"],
            $zona
        );

        $manualActivo = $finManual > $ahora;
    }

    if ($manualActivo) {

        $estadoTienda = $tienda["estado_manual"];

    } else {

        $estadoTienda = $estadoProgramado;

        // Restablecer el horario automático cuando vence el manual.
        $actualizarTienda = $conexion->prepare(
            "UPDATE configuracion_tienda
             SET estado_actual = ?,
                 estado_manual = 'ninguno',
                 fin_estado_manual = NULL
             WHERE id = 1"
        );

        $actualizarTienda->bind_param(
            "s",
            $estadoTienda
        );

        $actualizarTienda->execute();
        $actualizarTienda->close();
    }

    if ($estadoTienda !== "abierto") {

        throw new DomainException(
            "La cafetería está cerrada. No se pueden realizar pedidos en este momento."
        );
    }

    // ==========================================
    // 13. BLOQUEAR Y VALIDAR PRODUCTOS
    // ==========================================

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

        $stmtProducto->bind_param(
            "i",
            $producto_id
        );

        $stmtProducto->execute();

        $productoBD = $stmtProducto
            ->get_result()
            ->fetch_assoc();

        if (!$productoBD) {
            throw new DomainException(
                "Uno de los productos ya no existe."
            );
        }

        if ((int)$productoBD["disponible"] !== 1) {
            throw new DomainException(
                "Uno de los productos ya no está disponible."
            );
        }

        $propietario = (int)$productoBD["usuario_id"];

        if ($propietario <= 0) {
            throw new DomainException(
                "Un producto no tiene cafetería asignada."
            );
        }

        if ($cafeteria_id === null) {

            $cafeteria_id = $propietario;

        } elseif ($cafeteria_id !== $propietario) {

            throw new DomainException(
                "No puedes combinar productos de diferentes cafeterías."
            );
        }

        // Calcular precio exacto en centavos.
        $precioCentavos = precioACentavos(
            $productoBD["precio"]
        );

        if ($precioCentavos <= 0) {
            throw new DomainException(
                "El precio de un producto es inválido."
            );
        }

        $subtotalCentavos = $precioCentavos * $cantidad;

        if ($subtotalCentavos > PHP_INT_MAX - $totalCentavos) {
            throw new DomainException(
                "El total del pedido es demasiado alto."
            );
        }

        $totalCentavos += $subtotalCentavos;

        $productosValidos[] = [
            "id" => (int)$producto_id,
            "cantidad" => (int)$cantidad,
            "subtotal" => centavosADecimal($subtotalCentavos)
        ];
    }

    $stmtProducto->close();

    if ($cafeteria_id === null) {
        throw new DomainException(
            "No se pudo identificar la cafetería."
        );
    }

    $total = centavosADecimal($totalCentavos);

    // ==========================================
    // 14. CREAR PEDIDO
    // ==========================================

    $stmtPedido = $conexion->prepare(
        "INSERT INTO pedidos
            (
                usuario_id,
                cafeteria_id,
                total,
                estado,
                metodo_pago_id,
                solicitud_id
            )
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

    // ==========================================
    // 15. REGISTRAR DETALLES DEL PEDIDO
    // ==========================================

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

    // ==========================================
    // 16. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();

    $transaccionIniciada = false;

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

    // ==========================================
    // 17. REVERTIR TRANSACCIÓN
    // ==========================================

    if ($transaccionIniciada) {

        try {
            $conexion->rollback();
        } catch (Throwable $rollbackError) {
            error_log(
                "Error rollback crear_pedido.php: " .
                $rollbackError->getMessage()
            );
        }
    }

    // ==========================================
    // 18. DETECTAR SOLICITUD DUPLICADA
    // ==========================================

    if (
        $error instanceof mysqli_sql_exception &&
        (int)$error->getCode() === 1062 &&
        $solicitud_id !== null &&
        $usuario_id !== null
    ) {

        try {

            $stmtDuplicado = $conexion->prepare(
                "SELECT id, cafeteria_id, total, estado
                 FROM pedidos
                 WHERE solicitud_id = ?
                   AND usuario_id = ?
                 LIMIT 1"
            );

            $stmtDuplicado->bind_param(
                "si",
                $solicitud_id,
                $usuario_id
            );

            $stmtDuplicado->execute();

            $pedidoDuplicado = $stmtDuplicado
                ->get_result()
                ->fetch_assoc();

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

    // ==========================================
    // 19. RESPONDER SEGÚN EL TIPO DE ERROR
    // ==========================================

    error_log(
        "Error crear_pedido.php: " .
        $error->getMessage()
    );

    if ($error instanceof DomainException) {

        responderPedido(
            false,
            $error->getMessage(),
            [],
            409
        );
    }

    responderPedido(
        false,
        "No se pudo crear el pedido. Inténtalo nuevamente.",
        [],
        500
    );
}

?>
