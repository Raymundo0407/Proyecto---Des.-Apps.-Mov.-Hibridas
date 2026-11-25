<?php

header("Content-Type: application/json");

include("conexion.php");

/* JSON */

$data = json_decode(
    file_get_contents("php://input"),
    true
);

/* DATOS */

$rol =
$data['rol'];

$nombre =
$data['nombre'];

$dato =
$data['dato'];

$universidad =
$data['universidad'];

$numeroActivacion =
$data['numeroActivacion'];

$passwordOriginal =
$data['password'];

/* =========================================
   ENCRIPTAR PASSWORD
========================================= */

$password =
password_hash(
    $passwordOriginal,
    PASSWORD_DEFAULT
);

/* =========================================
   ALUMNO
========================================= */

if($rol === "alumno"){

    $sql = "
    INSERT INTO alumnos
    (
        nombre,
        numero_control,
        universidad,
        password
    )
    VALUES
    (
        '$nombre',
        '$dato',
        '$universidad',
        '$password'
    )
    ";

    if($conexion->query($sql)){

        echo json_encode([

            "success" => true,

            "message" =>
            "Alumno registrado"

        ]);

    }

    else{

        echo json_encode([

            "success" => false,

            "message" =>
            "Error al registrar alumno"

        ]);

    }

}

/* =========================================
   CAFETERIA
========================================= */

else{

    $sql = "
    INSERT INTO usuarios
    (
        nombre,
        correo,
        password,
        universidad,
        numero_activacion
    )
    VALUES
    (
        '$nombre',
        '$dato',
        '$password',
        '$universidad',
        '$numeroActivacion'
    )
    ";

    if($conexion->query($sql)){

        echo json_encode([

            "success" => true,

            "message" =>
            "Cafetería registrada"

        ]);

    }

    else{

        echo json_encode([

            "success" => false,

            "message" =>
            "Error al registrar cafetería"

        ]);

    }

}

?>