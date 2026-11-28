
<?php

require_once __DIR__ . "/cors.php";

date_default_timezone_set("America/Cancun");

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

$transaccionIniciada = false;

try {

    // ==========================================
    // 1. VALIDAR MÉTODO HTTP
    // ==========================================

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        http_response_code(405);

        throw new Exception("Método no permitido.");
    }

    // ==========================================
    // 2. AUTENTICAR CAFETERÍA
    // ==========================================

    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);

    // ==========================================
    // 3. RECIBIR Y VALIDAR DATOS
    // ==========================================

    $contenido = file_get_contents("php://input");
    $data = json_decode($contenido, true);

    if (!is_array($data)) {
        http_response_code(400);
        throw new Exception("Los datos recibidos no son válidos.");
    }

    $estado = $data["estado"] ?? "";

    if (!is_string($estado) ||
        !in_array($estado, ["abierto", "cerrado"], true)) {

        http_response_code(400);
        throw new Exception("El estado indicado no es válido.");
    }

    // ==========================================
    // 4. OBTENER FECHA Y HORA DE CANCÚN
    // ==========================================

    $zona = new DateTimeZone("America/Cancun");
    $ahora = new DateTimeImmutable("now", $zona);

    // ==========================================
    // 5. INICIAR TRANSACCIÓN
    // ==========================================

    $conexion->begin_transaction();
    $transaccionIniciada = true;

    // ==========================================
    // 6. OBTENER CONFIGURACIÓN DE LA TIENDA
    // ==========================================

    $consulta = $conexion->prepare(
        "SELECT hora_apertura, hora_cierre, dias_abiertos
         FROM configuracion_tienda
         WHERE id = 1
         LIMIT 1
         FOR UPDATE"
    );

    $consulta->execute();

    $config = $consulta->get_result()->fetch_assoc();

    $consulta->close();

    if (!$config) {
        throw new Exception("No existe la configuración de la cafetería.");
    }

    // ==========================================
    // 7. VALIDAR HORARIOS
    // ==========================================

    if (
        empty($config["hora_apertura"]) ||
        empty($config["hora_cierre"]) ||
        empty($config["dias_abiertos"])
    ) {
        throw new Exception("La configuración de horarios está incompleta.");
    }

    $dias = array_map(
        "intval",
        explode(",", $config["dias_abiertos"])
    );

    $dias = array_values(array_filter(
        $dias,
        function ($dia) {
            return $dia >= 1 && $dia <= 7;
        }
    ));

    if (empty($dias)) {
        throw new Exception("No hay días de apertura configurados.");
    }

    // ==========================================
    // 8. CALCULAR FIN DEL ESTADO MANUAL
    // ==========================================

    /*
       Si se cierra manualmente:
       Permanece cerrada hasta la próxima apertura.

       Si se abre manualmente:
       Permanece abierta hasta el próximo cierre.
    */

    $horaObjetivo = $estado === "cerrado"
        ? $config["hora_apertura"]
        : $config["hora_cierre"];

    $diaObjetivo = null;

    for ($i = 0; $i <= 8; $i++) {

        $dia = $ahora->modify("+{$i} days");
        $numeroDia = (int)$dia->format("N");

        if (!in_array($numeroDia, $dias, true)) {
            continue;
        }

        $transicion = new DateTimeImmutable(
            $dia->format("Y-m-d") . " " . $horaObjetivo,
            $zona
        );

        if ($transicion > $ahora) {
            $diaObjetivo = $transicion;
            break;
        }
    }

    if (!$diaObjetivo) {
        throw new Exception(
            "No se encontró el próximo horario de transición."
        );
    }

    $finManual = $diaObjetivo->format("Y-m-d H:i:s");

    // ==========================================
    // 9. ACTUALIZAR ESTADO DE LA TIENDA
    // ==========================================

    $actualizacion = $conexion->prepare(
        "UPDATE configuracion_tienda
         SET estado_actual = ?,
             estado_manual = ?,
             fin_estado_manual = ?
         WHERE id = 1"
    );

    $actualizacion->bind_param(
        "sss",
        $estado,
        $estado,
        $finManual
    );

    $actualizacion->execute();

    if ($actualizacion->affected_rows !== 1) {
        $actualizacion->close();

        throw new Exception(
            "No se pudo actualizar el estado de la cafetería."
        );
    }

    $actualizacion->close();

    // ==========================================
    // 10. CONFIRMAR TRANSACCIÓN
    // ==========================================

    $conexion->commit();
    $transaccionIniciada = false;

    http_response_code(200);

    echo json_encode([
        "success" => true,
        "message" => $estado === "cerrado"
            ? "La cafetería se cerró correctamente."
            : "La cafetería se abrió correctamente.",
        "estado" => $estado,
        "estado_manual" => $estado,
        "fin_estado_manual" => $finManual
    ], JSON_UNESCAPED_UNICODE);

} catch (Throwable $error) {

    if ($transaccionIniciada) {
        try {
            $conexion->rollback();
        } catch (Throwable $ignorado) {
        }
    }

    if (http_response_code() < 400) {
        http_response_code(500);
    }

    error_log(
        "Error cambiar_estado.php: " . $error->getMessage()
    );

    echo json_encode([
        "success" => false,
        "message" => http_response_code() === 500
            ? "No se pudo actualizar el estado de la cafetería."
            : $error->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}

?>
