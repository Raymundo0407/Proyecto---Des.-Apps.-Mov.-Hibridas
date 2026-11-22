<?php

header("Content-Type: application/json");

include("conexion.php");

$sql = "
SELECT
pedidos.id,
pedidos.usuario_id,
pedidos.estado,
pedidos.total,
pedidos.fecha,
alumnos.nombre
FROM pedidos
INNER JOIN alumnos
ON pedidos.usuario_id = alumnos.id
ORDER BY pedidos.id DESC
";

$resultado =
$conexion->query($sql);

$pedidos = [];

while(
    $pedido =
    $resultado->fetch_assoc()
){

    $pedido_id =
    $pedido["id"];

    $sqlProductos = "
    SELECT
    productos.nombre,
    productos.imagen,
    detalle_pedido.cantidad,
    detalle_pedido.subtotal
    FROM detalle_pedido
    INNER JOIN productos
    ON detalle_pedido.producto_id = productos.id
    WHERE detalle_pedido.pedido_id = '$pedido_id'
    ";

    $resultadoProductos =
    $conexion->query(
        $sqlProductos
    );

    $productos = [];

    while(
        $producto =
        $resultadoProductos
        ->fetch_assoc()
    ){

        $productos[] =
        $producto;

    }

    $pedido["productos"] =
    $productos;

    $pedidos[] =
    $pedido;

}

echo json_encode(
    $pedidos
);

?>