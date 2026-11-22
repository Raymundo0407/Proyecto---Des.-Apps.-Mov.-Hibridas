<?php

header("Content-Type: application/json");

/* RECIBIR DATOS */

$data =
json_decode(
    file_get_contents(
        "php://input"
    ),
    true
);

/* VALIDAR */

if(isset($data["estado"])){

    $estado =
    trim($data["estado"]);

    /* RUTA */

    $archivo =
    __DIR__ . "/../estado_tienda.txt";

    /* GUARDAR */

    file_put_contents(
        $archivo,
        $estado
    );

    echo json_encode([
        "success"=>true,
        "estado"=>$estado
    ]);

}

else{

    echo json_encode([
        "success"=>false
    ]);

}

?>