
<?php

$origen = $_SERVER["HTTP_ORIGIN"] ?? "";

$origenesPermitidos = [
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://192.168.3.123:8081"
];

if (in_array($origen, $origenesPermitidos, true)) {
    header("Access-Control-Allow-Origin: " . $origen);
    header("Vary: Origin");
}

header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Accept, Cache-Control, X-Requested-With");
header("Access-Control-Max-Age: 86400");

// Solamente OPTIONS debe terminar con HTTP 204.
if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

// Para GET y POST, permitir que el archivo PHP continúe.
