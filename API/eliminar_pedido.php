<?php
require_once __DIR__ . '/cors.php';

include("conexion.php");

$id = $_GET["id"];

/* =========================================
   ELIMINAR DETALLES
========================================= */

$sqlDetalles = "
DELETE FROM detalle_pedido
WHERE pedido_id='$id'
";

mysqli_query(
    $conexion,
    $sqlDetalles
);

/* =========================================
   ELIMINAR PEDIDO
========================================= */

$sqlPedido = "
DELETE FROM pedidos
WHERE id='$id'
";

mysqli_query(
    $conexion,
    $sqlPedido
);

echo json_encode([

    "success"=>true

]);
?>
