
<?php
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store");

mysqli_report(MYSQLI_REPORT_OFF);

$host = getenv("DB_HOST");
$user = getenv("DB_USER");
$password = getenv("DB_PASSWORD");
$database = getenv("DB_NAME");
$port = (int)(getenv("DB_PORT") ?: 3306);
$ssl = filter_var(getenv("DB_SSL"), FILTER_VALIDATE_BOOLEAN);

if (!$host || !$user || !$password || !$database) {
    echo json_encode([
        "success" => false,
        "message" => "Faltan variables de entorno"
    ]);
    exit;
}

$conn = mysqli_init();
$conn->options(MYSQLI_OPT_CONNECT_TIMEOUT, 10);

$flags = $ssl ? MYSQLI_CLIENT_SSL : 0;

$result = @$conn->real_connect(
    $host,
    $user,
    $password,
    $database,
    $port,
    null,
    $flags
);

if (!$result) {
    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Error de conexión MySQL",
        "error" => $conn->connect_error
    ]);

    exit;
}

echo json_encode([
    "success" => true,
    "message" => "Conexión MySQL exitosa desde Render",
    "database" => $database,
    "ssl" => $ssl
]);

$conn->close();

