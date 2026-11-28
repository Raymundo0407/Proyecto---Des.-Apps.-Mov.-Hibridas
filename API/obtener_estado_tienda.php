
<?php

require_once __DIR__ . "/cors.php";

date_default_timezone_set("America/Cancun");

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";

$transaccionIniciada = false;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "GET") {

        http_response_code(405);

        echo json_encode([
            "success" => false,
            "message" => "Método no permitido."
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    // ==========================================
    // 2. OBTENER FECHA Y HORA DE CANCÚN
    // ==========================================

    $zona = new DateTimeZone("America/Cancun");

    $ahora = new DateTimeImmutable("now", $zona);

    $horaActual = $ahora->format("H:i:s");

    $numeroDia = (int)$ahora->format("N");

    // ==========================================
    // 3. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();

    $transaccionIniciada = true;

    // ==========================================
    // 4. CONSULTAR CONFIGURACIÓN DE LA TIENDA
    // ==========================================

    $consulta = $conexion->query(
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

    $tienda = $consulta->fetch_assoc();

    $consulta->free();

    if (!$tienda) {
        throw new Exception(
            "No existe la configuración de la cafetería."
        );
    }

    // ==========================================
    // 5. VALIDAR HORARIOS
    // ==========================================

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

    // ==========================================
    // 6. VALIDAR FORMATO DE HORARIOS
    // ==========================================

    if (
        !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $horaApertura) ||
        !preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $horaCierre)
    ) {
        throw new Exception(
            "El formato de los horarios no es válido."
        );
    }

    $horaApertura = strlen($horaApertura) === 5
        ? $horaApertura . ":00"
        : $horaApertura;

    $horaCierre = strlen($horaCierre) === 5
        ? $horaCierre . ":00"
        : $horaCierre;

    // ==========================================
    // 7. VALIDAR DÍAS DE APERTURA
    // ==========================================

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
        throw new Exception(
            "No hay días de apertura configurados."
        );
    }

    // ==========================================
    // 8. CALCULAR ESTADO SEGÚN HORARIO
    // ==========================================

    $horarioAbierto =
        in_array($numeroDia, $dias, true) &&
        $horaActual >= $horaApertura &&
        $horaActual < $horaCierre;

    $estadoProgramado = $horarioAbierto
        ? "abierto"
        : "cerrado";

    // ==========================================
    // 9. VERIFICAR ESTADO MANUAL
    // ==========================================

    $manualActivo =
        in_array(
            $tienda["estado_manual"],
            ["abierto", "cerrado"],
            true
        ) &&
        !empty($tienda["fin_estado_manual"]) &&
        $tienda["fin_estado_manual"] > $ahora->format("Y-m-d H:i:s");

    if ($manualActivo) {

        // Respetar el estado manual mientras no venza.

        $estado = $tienda["estado_manual"];

    } else {

        // ==========================================
        // 10. RESTABLECER ESTADO PROGRAMADO
        // ==========================================

        $estado = $estadoProgramado;

        $actualizacion = $conexion->prepare(
            "UPDATE configuracion_tienda
             SET estado_actual = ?,
                 estado_manual = 'ninguno',
                 fin_estado_manual = NULL
             WHERE id = 1"
        );

        $actualizacion->bind_param(
            "s",
            $estado
        );

        $actualizacion->execute();

        $actualizacion->close();

        // Reflejar el estado sin modificación manual
        // en la respuesta de la API.

        $tienda["estado_manual"] = null;
        $tienda["fin_estado_manual"] = null;
    }

    // ==========================================
    // 11. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();

    $transaccionIniciada = false;

    // ==========================================
    // 12. RESPUESTA JSON
    // ==========================================

    http_response_code(200);

    echo json_encode([
        "success" => true,
        "estado" => $estado,
        "hora_apertura" => $horaApertura,
        "hora_cierre" => $horaCierre,
        "dias_abiertos" => $tienda["dias_abiertos"],
        "estado_manual" => $tienda["estado_manual"],
        "fin_estado_manual" => $tienda["fin_estado_manual"]
    ], JSON_UNESCAPED_UNICODE);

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
        "Error obtener_estado_tienda.php: " .
        $error->getMessage()
    );

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "No se pudo consultar el estado de la cafetería."
    ], JSON_UNESCAPED_UNICODE);
}

?>
