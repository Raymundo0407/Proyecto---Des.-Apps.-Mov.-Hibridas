
<?php
ob_start();

require_once __DIR__ . '/cors.php';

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

header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

function responder($success, $message, $extra = [], $codigo = 200) {
    if (ob_get_length()) {
        ob_clean();
    }

    http_response_code($codigo);

    echo json_encode(
        array_merge([
            "success" => $success,
            "message" => $message
        ], $extra),
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responder(false, "Método no permitido.", [], 405);
}

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    responder(false, "JSON inválido.", [], 400);
}

$usuario = trim($data["usuario"] ?? "");
$password = $data["password"] ?? "";
$rol = $data["rol"] ?? "";

if (
    $usuario === "" ||
    !is_string($password) ||
    $password === "" ||
    !in_array($rol, ["alumno", "cafeteria"], true)
) {
    responder(false, "Datos de inicio de sesión inválidos.", [], 400);
}

try {
    // La conexión ahora se carga dentro del try.
    require_once __DIR__ . "/conexion.php";

    if (!isset($conexion) || !($conexion instanceof mysqli)) {
        throw new Exception("La conexión con la base de datos no está disponible.");
    }

    if ($rol === "alumno") {
        $sql = "SELECT id, nombre, numero_control, password
                FROM alumnos
                WHERE numero_control = ?";
    } else {
        $sql = "SELECT id, nombre, correo, password
                FROM usuarios
                WHERE correo = ?";
    }

    $stmt = $conexion->prepare($sql);
    $stmt->bind_param("s", $usuario);
    $stmt->execute();

    $datos = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$datos || !password_verify($password, $datos["password"])) {
        responder(false, "Usuario o contraseña incorrectos.", [], 401);
    }

    $token = bin2hex(random_bytes(32));
    $tokenHash = hash("sha256", $token);
    $usuario_id = (int)$datos["id"];

    $stmtSesion = $conexion->prepare(
        "INSERT INTO sesiones_api
            (token_hash, rol, usuario_id, expira_en)
         VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))"
    );

    $stmtSesion->bind_param("ssi", $tokenHash, $rol, $usuario_id);
    $stmtSesion->execute();
    $stmtSesion->close();

    if ($rol === "alumno") {
        responder(true, "Inicio de sesión correcto.", [
            "rol" => "alumno",
            "nombre" => $datos["nombre"],
            "matricula" => $datos["numero_control"],
            "universidad" => "Tecnológico de Cancún",
            "id" => $usuario_id,
            "token" => $token
        ]);
    }

    responder(true, "Inicio de sesión correcto.", [
        "rol" => "cafeteria",
        "nombre" => $datos["nombre"],
        "matricula" => "CAFETERIA",
        "universidad" => "Tecnológico de Cancún",
        "id" => $usuario_id,
        "token" => $token
    ]);

} catch (Throwable $error) {
    error_log("Error en login.php: " . $error->getMessage());

    responder(
        false,
        "No se pudo completar el inicio de sesión.",
        [],
        500
    );
}
