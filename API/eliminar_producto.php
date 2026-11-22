<?php

error_reporting(E_ALL);
ini_set('display_errors',1);

include("conexion.php");

if(!isset($_GET["id"])){

    die("ID no recibido");

}

$id = intval($_GET["id"]);

/* ELIMINAR DETALLES RELACIONADOS */

$sqlDetalle = "
DELETE FROM detalle_pedido
WHERE producto_id = $id
";

mysqli_query($conexion,$sqlDetalle);

/* ELIMINAR PRODUCTO */

$sqlProducto = "
DELETE FROM productos
WHERE id = $id
";

$resultado = mysqli_query($conexion,$sqlProducto);

/* RESPUESTA */

if($resultado){

    echo json_encode([
        "success"=>true,
        "mensaje"=>"Producto eliminado"
    ]);

}else{

    echo json_encode([
        "success"=>false,
        "error"=>mysqli_error($conexion)
    ]);

}
?>