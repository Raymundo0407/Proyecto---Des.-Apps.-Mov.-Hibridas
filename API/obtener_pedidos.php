
<?php
require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "message" => "Método no permitido."
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $sesion = autenticarSolicitud($conexion, ["alumno"]);
    $usuario_id = (int)$sesion["usuario_id"];

    $sql = "
        SELECT
            p.id AS pedido_id,
            p.usuario_id,
            p.estado,
            p.total,

            DATE_FORMAT(
                p.fecha,
                '%Y-%m-%dT%H:%i:%sZ'
            ) AS fecha,

            p.motivo_cancelacion,
            a.nombre AS alumno_nombre,
            mp.nombre AS metodo_pago,
            pr.id AS producto_id,
            pr.nombre AS producto_nombre,
            pr.imagen,
            dp.cantidad,
            dp.subtotal

        FROM pedidos p

        INNER JOIN alumnos a
            ON p.usuario_id = a.id

        LEFT JOIN metodos_pago mp
            ON p.metodo_pago_id = mp.id

        LEFT JOIN detalle_pedido dp
            ON p.id = dp.pedido_id

        LEFT JOIN productos pr
            ON dp.producto_id = pr.id

        WHERE p.usuario_id = ?

        ORDER BY
            p.fecha DESC,
            p.id DESC,
            dp.id ASC
    ";

    $consulta = $conexion->prepare($sql);
    $consulta->bind_param("i", $usuario_id);
    $consulta->execute();

    $resultado = $consulta->get_result();
    $pedidos = [];

    while ($fila = $resultado->fetch_assoc()) {

        $id = (int)$fila["pedido_id"];

        if (!isset($pedidos[$id])) {
            $pedidos[$id] = [
                "id" => $id,
                "usuario_id" => (int)$fila["usuario_id"],
                "estado" => $fila["estado"],
                "total" => $fila["total"],
                "fecha" => $fila["fecha"],
                "nombre" => $fila["alumno_nombre"],
                "metodo_pago" => $fila["metodo_pago"],
                "motivo_cancelacion" => $fila["motivo_cancelacion"],
                "productos" => []
            ];
        }

        if ($fila["producto_id"] !== null) {
            $pedidos[$id]["productos"][] = [
                "id" => (int)$fila["producto_id"],
                "nombre" => $fila["producto_nombre"],
                "imagen" => $fila["imagen"],
                "cantidad" => (int)$fila["cantidad"],
                "subtotal" => $fila["subtotal"]
            ];
        }
    }

    $consulta->close();

    echo json_encode(
        array_values($pedidos),
        JSON_UNESCAPED_UNICODE
    );

} catch (Throwable $error) {

    error_log(
        "Error obtener_pedidos.php: " . $error->getMessage()
    );

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "No se pudieron consultar los pedidos."
    ], JSON_UNESCAPED_UNICODE);
}
?>
