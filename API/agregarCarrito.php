
<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

/**
 * Enviar respuesta JSON y finalizar.
 */
function responderCarrito($codigo, $datos) {
    http_response_code($codigo);

    echo json_encode(
        $datos,
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

try {

    // Comprobar método HTTP
    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        responderCarrito(405, [
            "success" => false,
            "message" => "Método no permitido."
        ]);
    }

    // Comprobar autenticación del alumno
    $sesion = autenticarSolicitud($conexion, ["alumno"]);

    // Obtener el ID del alumno desde la sesión autenticada
    $alumno_id = (int)$sesion["usuario_id"];

    // Leer los datos enviados en JSON
    $data = json_decode(
        file_get_contents("php://input"),
        true
    );

    if (!is_array($data)) {
        responderCarrito(400, [
            "success" => false,
            "message" => "Los datos enviados no son válidos."
        ]);
    }

    // Obtener y validar el producto
    $producto_id = filter_var(
        $data["producto_id"] ?? null,
        FILTER_VALIDATE_INT
    );

    if ($producto_id === false || $producto_id === null || $producto_id <= 0) {
        responderCarrito(400, [
            "success" => false,
            "message" => "El producto no es válido."
        ]);
    }

    // Comprobar que el producto existe y está disponible
    $consultaProducto = $conexion->prepare(
        "SELECT id
         FROM productos
         WHERE id = ? AND disponible = 1
         LIMIT 1"
    );

    $consultaProducto->bind_param("i", $producto_id);
    $consultaProducto->execute();

    $resultadoProducto = $consultaProducto->get_result();

    if ($resultadoProducto->num_rows === 0) {
        $consultaProducto->close();

        responderCarrito(404, [
            "success" => false,
            "message" => "El producto no existe o no está disponible."
        ]);
    }

    $consultaProducto->close();

    // Insertar el producto o aumentar su cantidad si ya existe
    $consulta = $conexion->prepare(
        "INSERT INTO carrito
            (alumno_id, producto_id, cantidad)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE
            cantidad = cantidad + 1"
    );

    $consulta->bind_param(
        "ii",
        $alumno_id,
        $producto_id
    );

    $consulta->execute();
    $consulta->close();

    // Respuesta exitosa
    responderCarrito(200, [
        "success" => true,
        "message" => "Producto agregado al carrito."
    ]);

} catch (Throwable $error) {

    // Registrar el error en los logs del servidor
    error_log(
        "Error agregarCarrito.php: " . $error->getMessage()
    );

    responderCarrito(500, [
        "success" => false,
        "message" => "No se pudo agregar el producto al carrito."
    ]);
}

?>
