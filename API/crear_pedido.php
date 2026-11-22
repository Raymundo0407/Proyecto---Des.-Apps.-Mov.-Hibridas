<?php

header("Content-Type: application/json");

ini_set('display_errors',1);

ini_set('display_startup_errors',1);

error_reporting(E_ALL);

mysqli_report(
    MYSQLI_REPORT_ERROR |
    MYSQLI_REPORT_STRICT
);

include("conexion.php");

/* =========================================
   OBTENER JSON
========================================= */

$json =
file_get_contents(
    "php://input"
);

/* =========================================
   DECODIFICAR
========================================= */

$data =
json_decode(
    $json,
    true
);

/* =========================================
   VALIDAR JSON
========================================= */

if(!$data){

    echo json_encode([

        "success" => false,

        "message" => "No llegaron datos"

    ]);

    exit;

}

/* =========================================
   VALIDAR USUARIO
========================================= */

if(
    !isset($data["usuario_id"])
){

    echo json_encode([

        "success" => false,

        "message" => "Falta usuario_id"

    ]);

    exit;

}

/* =========================================
   VALIDAR PRODUCTOS
========================================= */

if(
    !isset($data["productos"])
    ||
    !is_array($data["productos"])
    ||
    count($data["productos"]) <= 0
){

    echo json_encode([

        "success" => false,

        "message" => "Carrito vacío"

    ]);

    exit;

}

/* =========================================
   VALIDAR METODO PAGO
========================================= */

if(
    !isset($data["metodo_pago_id"])
){

    echo json_encode([

        "success" => false,

        "message" => "Falta metodo de pago"

    ]);

    exit;

}

/* =========================================
   DATOS
========================================= */

$usuario_id =
$conexion->real_escape_string(
    $data["usuario_id"]
);

$metodo_pago_id =
$conexion->real_escape_string(
    $data["metodo_pago_id"]
);

$productos =
$data["productos"];

/* =========================================
   VALIDAR USUARIO EXISTE
========================================= */

$sqlUsuario = "
SELECT id
FROM alumnos
WHERE id = '$usuario_id'
";

$resultadoUsuario =
$conexion->query(
    $sqlUsuario
);

if(
    $resultadoUsuario->num_rows <= 0
){

    echo json_encode([

        "success" => false,

        "message" => "El usuario no existe"

    ]);

    exit;

}

/* =========================================
   TOTAL
========================================= */

$total = 0;

foreach($productos as $producto){

    $cantidad =
    isset($producto["cantidad"])
    ?
    intval($producto["cantidad"])
    :
    1;

    $precio =
    isset($producto["precio"])
    ?
    floatval($producto["precio"])
    :
    0;

    $total +=
    $precio
    *
    $cantidad;

}

/* =========================================
   INSERT PEDIDO
========================================= */

try{

    $sqlPedido = "
    INSERT INTO pedidos
    (
        usuario_id,
        total,
        estado,
        metodo_pago_id
    )
    VALUES
    (
        '$usuario_id',
        '$total',
        'pendiente',
        '$metodo_pago_id'
    )
    ";

    $conexion->query(
        $sqlPedido
    );

}

catch(Exception $e){

    echo json_encode([

        "success" => false,

        "message" => $e->getMessage()

    ]);

    exit;

}

/* =========================================
   ID PEDIDO
========================================= */

$pedido_id =
$conexion->insert_id;

/* =========================================
   DETALLES
========================================= */

foreach($productos as $producto){

    $producto_id =
    $conexion->real_escape_string(
        $producto["id"]
    );

    $cantidad =
    isset($producto["cantidad"])
    ?
    intval($producto["cantidad"])
    :
    1;

    $precio =
    floatval(
        $producto["precio"]
    );

    $subtotal =
    $precio
    *
    $cantidad;

    $sqlDetalle = "
    INSERT INTO detalle_pedido
    (
        pedido_id,
        producto_id,
        cantidad,
        subtotal
    )
    VALUES
    (
        '$pedido_id',
        '$producto_id',
        '$cantidad',
        '$subtotal'
    )
    ";

    $conexion->query(
        $sqlDetalle
    );

}

/* =========================================
   RESPUESTA
========================================= */

echo json_encode([

    "success" => true,

    "message" =>
    "Pedido realizado correctamente",

    "pedido_id" =>
    $pedido_id

]);

?>