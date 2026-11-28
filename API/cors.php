
<?php

// ==========================================
// CONFIGURACIÓN CORS
// ==========================================

$origenesPermitidos = [
    "http://localhost:8081",
    "http://localhost:19006"
];

$origen = $_SERVER["HTTP_ORIGIN"] ?? "";

// Indicar que la respuesta depende del origen.
header("Vary: Origin");

// Autorizar únicamente los orígenes registrados.
if (in_array($origen, $origenesPermitidos, true)) {
    header("Access-Control-Allow-Origin: " . $origen);
}

// Métodos permitidos.
header(
    "Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS"
);

// Encabezados permitidos.
header(
    "Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With"
);

// Caché de solicitudes OPTIONS.
header("Access-Control-Max-Age: 86400");

// ==========================================
// RESPONDER SOLICITUDES OPTIONS
// ==========================================

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

?>
