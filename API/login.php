<?php

header("Content-Type: application/json");

include("conexion.php");

/* JSON */

$data = json_decode(
    file_get_contents("php://input"),
    true
);

/* DATOS */

$usuario =
$data["usuario"];

$password =
$data["password"];

$rol =
$data["rol"];

/* =========================================
   ALUMNO
========================================= */

if($rol == "alumno"){

    $sql = "
    SELECT * FROM alumnos
    WHERE numero_control='$usuario'
    ";

    $resultado =
    $conexion->query($sql);

    if($resultado->num_rows > 0){

        $datos =
        $resultado->fetch_assoc();

        if(
            password_verify(
                $password,
                $datos["password"]
            )
        ){

            echo json_encode([

                "success" => true,

                "rol" => "alumno",

                /* NOMBRE */

                "nombre" =>
                $datos["nombre"],

                /* MATRICULA */

                "matricula" =>
                $datos["numero_control"],

                /* UNIVERSIDAD */

                "universidad" =>
                "Tecnológico de Cancún",

                /* ID */

                "id" =>
                $datos["id"]

            ]);

        }

        else{

            echo json_encode([

                "success" => false,

                "message" =>
                "Contraseña incorrecta"

            ]);

        }

    }

    else{

        echo json_encode([

            "success" => false,

            "message" =>
            "Usuario no encontrado"

        ]);

    }

}

/* =========================================
   CAFETERIA
========================================= */

else{

    $sql = "
    SELECT * FROM usuarios
    WHERE correo='$usuario'
    ";

    $resultado =
    $conexion->query($sql);

    if($resultado->num_rows > 0){

        $datos =
        $resultado->fetch_assoc();

        if(
            password_verify(
                $password,
                $datos["password"]
            )
        ){

            echo json_encode([

                "success" => true,

                "rol" => "cafeteria",

                /* NOMBRE */

                "nombre" =>
                $datos["nombre"],

                /* MATRICULA */

                "matricula" =>
                "CAFETERIA",

                /* UNIVERSIDAD */

                "universidad" =>
                "Tecnológico de Cancún",

                /* ID */

                "id" =>
                $datos["id"]

            ]);

        }

        else{

            echo json_encode([

                "success" => false,

                "message" =>
                "Contraseña incorrecta"

            ]);

        }

    }

    else{

        echo json_encode([

            "success" => false,

            "message" =>
            "Usuario no encontrado"

        ]);

    }

}

?>