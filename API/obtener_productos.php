
<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/conexion.php";
require_once __DIR__ . "/auth.php";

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
    // 2. AUTENTICAR USUARIO
    // ==========================================

    $sesion = autenticarSolicitud(
        $conexion,
        ["alumno", "cafeteria"]
    );

    // ==========================================
    // 3. CONSULTAR PRODUCTOS
    // ==========================================

    if ($sesion["rol"] === "cafeteria") {

        $usuario_id = (int)$sesion["usuario_id"];

        $sql = "
            SELECT
                id,
                usuario_id,
                nombre,
                descripcion,
                precio,
                imagen,
                disponible
            FROM productos
            WHERE usuario_id = ?
              AND disponible = 1
            ORDER BY id DESC
        ";

        $consulta = $conexion->prepare($sql);

        $consulta->bind_param("i", $usuario_id);

        $consulta->execute();

        $resultado = $consulta->get_result();

    } else {

        $sql = "
            SELECT
                id,
                usuario_id,
                nombre,
                descripcion,
                precio,
                imagen,
                disponible
            FROM productos
            WHERE disponible = 1
            ORDER BY id DESC
        ";

        $resultado = $conexion->query($sql);
    }

    // ==========================================
    // 4. ORGANIZAR RESULTADOS
    // ==========================================

    $productos = [];

    while ($fila = $resultado->fetch_assoc()) {

        $productos[] = [
            "id" => (int)$fila["id"],
            "usuario_id" => (int)$fila["usuario_id"],
            "nombre" => $fila["nombre"],
            "descripcion" => $fila["descripcion"],
            "precio" => $fila["precio"],
            "imagen" => $fila["imagen"],
            "disponible" => (int)$fila["disponible"]
        ];
    }

    // ==========================================
    // 5. LIBERAR RECURSOS
    // ==========================================

    if (isset($consulta)) {
        $consulta->close();
    } else {
        $resultado->free();
    }

    // ==========================================
    // 6. RESPUESTA JSON
    // ==========================================

    echo json_encode(
        $productos,
        JSON_UNESCAPED_UNICODE
    );

} catch (Throwable $error) {

    error_log(
        "Error obtener_productos.php: " .
        $error->getMessage()
    );

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "No se pudieron obtener los productos."
    ], JSON_UNESCAPED_UNICODE);

}

?>
