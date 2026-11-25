<?php

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {

    $conexion = new mysqli(
       "localhost",
    "gabriel",
    "1234",
    "WEB"
    );

    echo "Conexión correcta";

} catch (Exception $e) {

    echo $e->getMessage();

}

?>