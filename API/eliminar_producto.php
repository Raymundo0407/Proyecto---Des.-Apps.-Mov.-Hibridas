<?php
require_once __DIR__ . '/cors.php';
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once("conexion.php");
require_once("auth.php");

function responderEliminacion(bool $success, string $message, int $status = 200): void {
    http_response_code($status);
    echo json_encode(["success" => $success, "message" => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") responderEliminacion(false, "Método no permitido.", 405);

try {
    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);
    $cafeteria_id = (int)$sesion["usuario_id"];
    $datos = json_decode(file_get_contents("php://input"), true);
    if (!is_array($datos)) throw new Exception("No se recibieron datos válidos.");
    $id = filter_var($datos["id"] ?? null, FILTER_VALIDATE_INT);
    if (!$id || $id <= 0) throw new Exception("ID de producto inválido.");

    // Verificar propietario y existencia antes de modificar.
    $verificar = $conexion->prepare("SELECT id FROM productos WHERE id = ? AND usuario_id = ? LIMIT 1");
    $verificar->bind_param("ii", $id, $cafeteria_id);
    $verificar->execute();
    $existe = $verificar->get_result()->fetch_assoc();
    $verificar->close();
    if (!$existe) responderEliminacion(false, "El producto no existe o no pertenece a tu cafetería.", 404);

    // Si el producto aparece en pedidos, conservarlo para proteger el historial.
    $referencias = $conexion->prepare("SELECT COUNT(*) AS total FROM detalle_pedido WHERE producto_id = ?");
    $referencias->bind_param("i", $id);
    $referencias->execute();
    $totalReferencias = (int)$referencias->get_result()->fetch_assoc()["total"];
    $referencias->close();

    if ($totalReferencias > 0) {
        $retirar = $conexion->prepare("UPDATE productos SET disponible = 0 WHERE id = ? AND usuario_id = ?");
        $retirar->bind_param("ii", $id, $cafeteria_id);
        $retirar->execute();
        $retirar->close();
        responderEliminacion(true, "El producto ya tenía pedidos asociados. Se retiró del catálogo, pero se conservó en la base de datos para proteger el historial.");
    }

    // Si nunca se usó en un pedido, se puede borrar físicamente.
    $borrar = $conexion->prepare("DELETE FROM productos WHERE id = ? AND usuario_id = ?");
    $borrar->bind_param("ii", $id, $cafeteria_id);
    $borrar->execute();
    $afectados = $borrar->affected_rows;
    $borrar->close();
    if ($afectados !== 1) responderEliminacion(false, "No se pudo eliminar el producto.", 409);

    responderEliminacion(true, "Producto eliminado de la base de datos correctamente.");
} catch (Throwable $error) {
    error_log("eliminar_producto.php: " . $error->getMessage());
    responderEliminacion(false, $error->getMessage(), 400);
}
?>
