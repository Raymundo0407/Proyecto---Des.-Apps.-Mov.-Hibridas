<?php
require_once __DIR__ . '/cors.php';
header("Content-Type: application/json; charset=UTF-8");
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once("conexion.php");
require_once("auth.php");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["success" => false, "message" => "Método no permitido."], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);
    $cafeteria_id = (int)$sesion["usuario_id"];
    $data = json_decode(file_get_contents("php://input"), true);
    if (!is_array($data)) throw new Exception("Datos inválidos.");

    $pedido_id = filter_var($data["pedido_id"] ?? null, FILTER_VALIDATE_INT);
    $estado = (string)($data["estado"] ?? "");
    $motivo = trim((string)($data["motivo_cancelacion"] ?? ""));

    if (!$pedido_id || $pedido_id <= 0) throw new Exception("ID de pedido inválido.");
    $permitidos = ["aceptado", "en_preparacion", "listo", "cancelado"];
    if (!in_array($estado, $permitidos, true)) throw new Exception("Estado no permitido.");
    if ($estado === "cancelado" && $motivo === "") throw new Exception("Selecciona un motivo de cancelación.");

    $conexion->begin_transaction();

    $consulta = $conexion->prepare("SELECT estado FROM pedidos WHERE id = ? AND cafeteria_id = ? FOR UPDATE");
    $consulta->bind_param("ii", $pedido_id, $cafeteria_id);
    $consulta->execute();
    $fila = $consulta->get_result()->fetch_assoc();
    $consulta->close();

    if (!$fila) throw new Exception("El pedido no existe o no pertenece a esta cafetería.");
    $actual = $fila["estado"];
    $transiciones = [
        "pendiente" => ["aceptado", "cancelado"],
        "aceptado" => ["en_preparacion", "cancelado"],
        "en_preparacion" => ["listo", "cancelado"]
    ];
    if (!in_array($estado, $transiciones[$actual] ?? [], true)) {
        throw new Exception("No se puede cambiar el pedido de '$actual' a '$estado'.");
    }

    if ($estado === "cancelado") {
        $sql = "UPDATE pedidos SET estado = ?, motivo_cancelacion = ? WHERE id = ? AND cafeteria_id = ?";
        $consulta = $conexion->prepare($sql);
        $consulta->bind_param("ssii", $estado, $motivo, $pedido_id, $cafeteria_id);
    } else {
        $sql = "UPDATE pedidos SET estado = ? WHERE id = ? AND cafeteria_id = ?";
        $consulta = $conexion->prepare($sql);
        $consulta->bind_param("sii", $estado, $pedido_id, $cafeteria_id);
    }
    $consulta->execute();
    $consulta->close();
    $conexion->commit();

    echo json_encode([
        "success" => true,
        "message" => "Pedido actualizado correctamente.",
        "estado" => $estado,
        "motivo_cancelacion" => $estado === "cancelado" ? $motivo : null
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    if (isset($conexion) && $conexion instanceof mysqli) {
        try { $conexion->rollback(); } catch (Throwable $ignorado) {}
    }
    error_log("Error cambiar_estado_pedido_cafeteria.php: " . $error->getMessage());
    http_response_code(400);
    echo json_encode(["success" => false, "message" => $error->getMessage()], JSON_UNESCAPED_UNICODE);
}
?>
