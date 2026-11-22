<?php

include("conexion.php");

$data = json_decode(
    file_get_contents("php://input"),
    true
);

$id =
$data["id"];

$nombre =
$data["nombre"];

$sql = "
UPDATE productos
SET nombre='$nombre'
WHERE id='$id'
";

if($conexion->query($sql)){

    echo json_encode([
        "success"=>true
    ]);

}
?>