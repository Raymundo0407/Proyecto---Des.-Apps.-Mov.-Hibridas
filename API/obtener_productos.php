<?php

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once("conexion.php");
require_once("auth.php");

try {

    $sesion = autenticarSolicitud($conexion, ["alumno", "cafeteria"]);

    if ($sesion["rol"] === "cafeteria") {

        $usuario_id = (int)$sesion["usuario_id"];

        $consulta = $conexion->prepare(
            "SELECT * FROM productos
             WHERE usuario_id = ? AND disponible = 1
             ORDER BY id DESC"
        );

        $consulta->bind_param("i", $usuario_id);
        $consulta->execute();

        $resultado = $consulta->get_result();

    } else {

        $resultado = $conexion->query(
            "SELECT * FROM productos
             WHERE disponible = 1
             ORDER BY id DESC"
        );

    }

    $productos = [];

    while ($fila = $resultado->fetch_assoc()) {
        $productos[] = $fila;
    }

    echo json_encode($productos, JSON_UNESCAPED_UNICODE);

} catch (Throwable $error) {

    error_log("obtener_productos.php: " . $error->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "No se pudieron obtener los productos."
    ], JSON_UNESCAPED_UNICODE);

}

?>
