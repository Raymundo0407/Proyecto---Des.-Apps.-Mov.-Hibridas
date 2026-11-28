
<?php

// ==========================================
// CONFIGURACIÓN CORS
// ==========================================

$origenesPermitidos = [
    "http://localhost:8081",
    "http://localhost:19006",
    "http://localhost:8082",
    "http://127.0.0.1:8081",
    "http://127.0.0.1:19006"
];

$origen = $_SERVER["HTTP_ORIGIN"] ?? "";

header("Vary: Origin");

// Autorizar únicamente orígenes permitidos.
if (in_array($origen, $origenesPermitidos, true)) {
    header("Access-Control-Allow-Origin: " . $origen);
}

// Métodos permitidos.
header(
    "Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS"
);

// Encabezados permitidos.
header(
    "Access-Control-Allow-Headers: Content-Type, Authorization, Accept, Cache-Control, X-Requested-With"
);

header("Access-Control-Max-Age: 86400");

// Responder solicitudes OPTIONS.
if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}


