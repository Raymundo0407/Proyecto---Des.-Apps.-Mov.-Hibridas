
<?php
require_once __DIR__ . "/cors.php";

date_default_timezone_set("America/Cancun");

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";

$transaccionIniciada = false;

try {
    if ($_SERVER["REQUEST_METHOD"] !== "GET") {
        http_response_code(405);

        echo json_encode([
            "success" => false,
            "message" => "Método no permitido."
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    $zona = new DateTimeZone("America/Cancun");
    $ahora = new DateTimeImmutable("now", $zona);

    $conexion->begin_transaction();
    $transaccionIniciada = true;

    $consulta = $conexion->query(
        "SELECT hora_apertura, hora_cierre, dias_abiertos,
                estado_actual, estado_manual, fin_estado_manual
         FROM configuracion_tienda
         WHERE id = 1
         LIMIT 1
         FOR UPDATE"
    );

    $tienda = $consulta->fetch_assoc();

    if (!$tienda) {
        throw new Exception(
            "No existe la configuración de la cafetería."
        );
    }

    $dias = array_map(
        "intval",
        explode(",", $tienda["dias_abiertos"])
    );

    $horaActual = $ahora->format("H:i:s");
    $numeroDia = (int)$ahora->format("N");

    $horarioAbierto =
        in_array($numeroDia, $dias, true) &&
        $horaActual >= $tienda["hora_apertura"] &&
        $horaActual < $tienda["hora_cierre"];

    $estadoProgramado = $horarioAbierto
        ? "abierto"
        : "cerrado";

    $manualActivo =
        !empty($tienda["estado_manual"]) &&
        !empty($tienda["fin_estado_manual"]) &&
        $tienda["fin_estado_manual"] > $ahora->format("Y-m-d H:i:s");

    if ($manualActivo) {
        // Respetar el cambio manual mientras no venza.
        $estado = $tienda["estado_manual"];
    } else {
        // Al vencer el cambio manual, regresar al horario.
        $estado = $estadoProgramado;

        $stmt = $conexion->prepare(
            "UPDATE configuracion_tienda
             SET estado_actual = ?,
                 estado_manual = NULL,
                 fin_estado_manual = NULL
             WHERE id = 1"
        );

        $stmt->bind_param("s", $estado);
        $stmt->execute();
        $stmt->close();

        $tienda["estado_manual"] = null;
        $tienda["fin_estado_manual"] = null;
    }

    $conexion->commit();
    $transaccionIniciada = false;

    echo json_encode([
        "success" => true,
        "estado" => $estado,
        "hora_apertura" => $tienda["hora_apertura"],
        "hora_cierre" => $tienda["hora_cierre"],
        "dias_abiertos" => $tienda["dias_abiertos"],
        "estado_manual" => $tienda["estado_manual"],
        "fin_estado_manual" => $tienda["fin_estado_manual"]
    ], JSON_UNESCAPED_UNICODE);

} catch (Throwable $error) {
    if ($transaccionIniciada) {
        try {
            $conexion->rollback();
        } catch (Throwable $ignorado) {
        }
    }

    error_log(
        "Error obtener_estado_tienda.php: " . $error->getMessage()
    );

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "No se pudo consultar el estado de la cafetería."
    ], JSON_UNESCAPED_UNICODE);
}
?>
