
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

    $datos = json_decode($contenido, true);

    if (!is_array($datos)) {
        responderCancelacion(
            false,
            "Datos JSON inválidos.",
            400
        );
    }

    // ==========================================
    // 4. VALIDAR IDENTIFICADOR DEL PEDIDO
    // ==========================================

    $pedido_id = filter_var(
        $datos["pedido_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if (
        $pedido_id === false ||
        $pedido_id === null ||
        $pedido_id <= 0
    ) {
        responderCancelacion(
            false,
            "Pedido no válido.",
            400
        );
    }

    // ==========================================
    // 5. CONFIGURAR ZONA HORARIA UTC EN MYSQL
    // ==========================================

    $conexion->query("SET time_zone = '+00:00'");

    // ==========================================
    // 6. CANCELAR PEDIDO
    // ==========================================

    /*
       Condiciones obligatorias:

       - El pedido debe existir.
       - Debe pertenecer al alumno autenticado.
       - Debe estar pendiente.
       - No deben haber transcurrido más de 60 segundos.
       - La fecha no puede estar en el futuro.

       La actualización se realiza en una sola
       consulta para evitar condiciones de carrera.
    */

    $sql = "
        UPDATE pedidos
        SET estado = 'cancelado'
        WHERE id = ?
          AND usuario_id = ?
          AND estado = 'pendiente'
          AND fecha >= DATE_SUB(
              UTC_TIMESTAMP(),
              INTERVAL 60 SECOND
          )
          AND fecha <= UTC_TIMESTAMP()
    ";

    $consulta = $conexion->prepare($sql);

    $consulta->bind_param(
        "ii",
        $pedido_id,
        $usuario_id
    );

    $consulta->execute();

    $cancelado = $consulta->affected_rows === 1;

    $consulta->close();

    // ==========================================
    // 7. VERIFICAR RESULTADO
    // ==========================================

    if (!$cancelado) {

        responderCancelacion(
            false,
            "El tiempo para cancelar terminó o el pedido ya cambió de estado.",
            409
        );
    }

    // ==========================================
    // 8. RESPUESTA EXITOSA
    // ==========================================

    responderCancelacion(
        true,
        "Pedido cancelado correctamente."
    );

} catch (Throwable $error) {

    error_log(
        "Error cancelar_pedido.php: " .
        $error->getMessage()
    );

    responderCancelacion(
        false,
        "Ocurrió un error al cancelar el pedido.",
        500
    );
}

?>
