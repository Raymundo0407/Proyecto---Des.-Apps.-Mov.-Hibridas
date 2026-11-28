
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

$conn->close();
    "database" => $database,
    "ssl" => $ssl
]);

if (!$result) {
    http_response_code(500);
    "success" => true,
    "message" => "Conexión MySQL exitosa desde Render",
    echo json_encode([
}

echo json_encode([
        "success" => false,
        "message" => "Error de conexión MySQL",
        "error" => $conn->connect_error
    exit;

