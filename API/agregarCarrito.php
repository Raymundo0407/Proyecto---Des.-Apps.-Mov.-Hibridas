<?php
require_once __DIR__ . '/cors.php';

header("Content-Type: application/json");

include("conexion.php");

/* JSON */

$data = json_decode(
    file_get_contents("php://input"),
    true
);

/* DATOS */

$alumno =
$data["alumno"];

$producto_id =
$data["producto_id"];

/* INSERT */

$sql = "
INSERT INTO carrito
(

alumno,
producto_id

)

VALUES
(

'$alumno',
'$producto_id'

)
";

/* RESPUESTA */

if($conexion->query($sql)){

    echo json_encode([

        "success" => true

    ]);

}

else{

    echo json_encode([

        "success" => false,

        "error" =>
        $conexion->error

    ]);

}

?>
