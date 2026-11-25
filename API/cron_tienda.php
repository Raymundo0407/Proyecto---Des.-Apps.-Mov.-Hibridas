<?php
require_once __DIR__ . '/cors.php';

date_default_timezone_set("America/Cancun");

if (PHP_SAPI !== "cli") {
    http_response_code(403);
    exit("Acceso no permitido.");
}

require_once "conexion.php";

$zona = new DateTimeZone("America/Cancun");
$ahora = new DateTimeImmutable("now", $zona);

try {

    $conexion->begin_transaction();

    $resultado = $conexion->query(
        "SELECT hora_apertura, hora_cierre, dias_abiertos,
                estado_manual, fin_estado_manual
         FROM configuracion_tienda
         WHERE id = 1
         LIMIT 1
         FOR UPDATE"
    );

    $tienda = $resultado->fetch_assoc();

    if (!$tienda) {
        throw new Exception("No existe configuración.");
    }

    $estadoManual = $tienda["estado_manual"];
    $finManual = $tienda["fin_estado_manual"];

    // Respetar el cambio manual hasta su vencimiento.
    if (
        in_array($estadoManual, ["abierto", "cerrado"], true) &&
        !empty($finManual)
    ) {

        $fechaFin = new DateTimeImmutable($finManual, $zona);

        if ($fechaFin > $ahora) {

            $stmt = $conexion->prepare(
                "UPDATE configuracion_tienda
                 SET estado_actual = ?
                 WHERE id = 1"
            );

            $stmt->bind_param("s", $estadoManual);
            $stmt->execute();
            $stmt->close();

            $conexion->commit();

            echo json_encode([
                "success" => true,
                "estado" => $estadoManual,
                "modo" => "manual",
                "fin_estado_manual" => $finManual
            ]);

            exit;
        }
    }

    // Calcular el estado según el horario.
    $diasAbiertos = array_map(
        "intval",
        explode(",", $tienda["dias_abiertos"])
    );

    $diaActual = (int)$ahora->format("N");
    $horaActual = $ahora->format("H:i:s");

    $estado = "cerrado";

    if (
        in_array($diaActual, $diasAbiertos, true) &&
        $horaActual >= $tienda["hora_apertura"] &&
        $horaActual < $tienda["hora_cierre"]
    ) {
        $estado = "abierto";
    }

    // Actualizar estado y eliminar modificación manual vencida.
    $stmt = $conexion->prepare(
        "UPDATE configuracion_tienda
         SET estado_actual = ?,
             estado_manual = 'ninguno',
             fin_estado_manual = NULL
         WHERE id = 1"
    );

    $stmt->bind_param("s", $estado);
    $stmt->execute();
    $stmt->close();

    $conexion->commit();

    echo json_encode([
        "success" => true,
        "estado" => $estado,
        "modo" => "automatico",
        "hora_revision" => $ahora->format("Y-m-d H:i:s")
    ]);

} catch (Throwable $e) {

    $conexion->rollback();

    fwrite(STDERR, "Error: " . $e->getMessage() . PHP_EOL);

    exit(1);
}

?>

