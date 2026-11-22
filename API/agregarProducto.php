<?php

header("Content-Type: application/json");

include("conexion.php");

/* DATOS */

$nombre =
$_POST["nombre"];

$descripcion =
$_POST["descripcion"];

$precio =
$_POST["precio"];

$categoria =
$_POST["categoria"];

$usuario_id =
$_POST["usuario_id"];

$cafeteria =
$_POST["cafeteria"];

/* VALIDAR IMAGEN */

if(!isset($_FILES["imagen"])){

    echo json_encode([
        "success"=>false,
        "error"=>"No llegó imagen"
    ]);

    exit;
}

/* CARPETA */

$carpeta =
dirname(__DIR__) .
"/imagenes/";

/* CREAR SI NO EXISTE */

if(!file_exists($carpeta)){

    mkdir(
        $carpeta,
        0777,
        true
    );

}

/* NOMBRE IMAGEN */

$nombreImagen =
time() .
"_".
basename(
    $_FILES["imagen"]["name"]
);

/* RUTAS */

$rutaServidor =
$carpeta .
$nombreImagen;

$rutaBD =
"./imagenes/" .
$nombreImagen;

/* SUBIR */

if(

    move_uploaded_file(
        $_FILES["imagen"]["tmp_name"],
        $rutaServidor
    )

){

    $sql = "
    INSERT INTO productos
    (
        nombre,
        descripcion,
        precio,
        imagen,
        disponible,
        usuario_id,
        categoria,
        cafeteria
    )
    VALUES
    (
        '$nombre',
        '$descripcion',
        '$precio',
        '$rutaBD',
        1,
        '$usuario_id',
        '$categoria',
        '$cafeteria'
    )
    ";

    if(
        $conexion->query($sql)
    ){

        echo json_encode([
            "success"=>true
        ]);

    }else{

        echo json_encode([
            "success"=>false,
            "error"=>$conexion->error
        ]);

    }

}else{

    echo json_encode([
        "success"=>false,
        "error"=>"No se pudo mover archivo"
    ]);

}
?>