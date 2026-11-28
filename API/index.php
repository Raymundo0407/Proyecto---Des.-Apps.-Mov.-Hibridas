<?php
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

http_response_code(200);

echo json_encode([
    "success" => true,
    "message" => "API de Hambreados funcionando",
    "version" => "1.0",
    "status" => "online"
], JSON_UNESCAPED_UNICODE);
