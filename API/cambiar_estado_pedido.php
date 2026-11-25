<?php
require_once __DIR__ . '/cors.php';

header("Content-Type: application/json");

ini_set('display_errors',1);

error_reporting(E_ALL);

include("conexion.php");

/* JSON */

$data =
json_decode(
    file_get_contents("php://input"),
    true
);

/* DATOS */

$pedido_id =
$data["pedido_id"];

$estado =
$data["estado"];

/* SQL */

$sql = "
UPDATE pedidos
SET estado='$estado'
WHERE id='$pedido_id'
";

/* ERROR */

if(!$conexion->query($sql)){

    echo json_encode([

        "success"=>false,

        "message"=>$conexion->error

    ]);

    exit;

}

/* OK */

echo json_encode([

    "success"=>true

]);

?>
