<?php

$conexion = new mysqli(
    "localhost",
    "gabriel",
    "1234",
    "WEB"
);

if($conexion->connect_error){

    die("Error de conexión");

}

$conexion->set_charset(
    "utf8mb4"
);

?>