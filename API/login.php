
<?php

ob_start();

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// ==========================================
// FUNCIÓN DE RESPUESTA JSON
// ==========================================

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

// ==========================================
// 1. VALIDAR MÉTODO HTTP
// ==========================================

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responder(false, "Método no permitido.", [], 405);
}

// ==========================================
// 2. RECIBIR Y VALIDAR JSON
// ==========================================

$data = json_decode(
    file_get_contents("php://input"),
    true
);

if (!is_array($data)) {
    responder(false, "JSON inválido.", [], 400);
}

$usuarioLogin = $data["usuario"] ?? "";
$passwordLogin = $data["password"] ?? "";
$rol = $data["rol"] ?? "";

// ==========================================
// 3. VALIDAR CREDENCIALES
// ==========================================

if (
    !is_string($usuarioLogin) ||
    !is_string($passwordLogin) ||
    !is_string($rol)
) {
    responder(
        false,
        "Datos de inicio de sesión inválidos.",
        [],
        400
    );
}

$usuarioLogin = trim($usuarioLogin);

if (
    $usuarioLogin === "" ||
    $passwordLogin === "" ||
    !in_array($rol, ["alumno", "cafeteria"], true)
) {
    responder(
        false,
        "Datos de inicio de sesión inválidos.",
        [],
        400
    );
}

// ==========================================
// 4. CONEXIÓN A BASE DE DATOS
// ==========================================

$conexion = null;

try {

    require_once __DIR__ . "/conexion.php";

    if (!isset($conexion) || !($conexion instanceof mysqli)) {
        throw new RuntimeException(
            "Conexión a base de datos no disponible."
        );
    }

    // Configurar zona horaria UTC.
    $conexion->query("SET time_zone = '+00:00'");

    // ==========================================
    // 5. CONSULTAR USUARIO
    // ==========================================

    if ($rol === "alumno") {

        $sql = "
            SELECT
                id,
                nombre,
                numero_control,
                universidad,
                password
            FROM alumnos
            WHERE numero_control = ?
            LIMIT 1
        ";

    } else {

        $sql = "
            SELECT
                id,
                nombre,
                correo,
                password,
                universidad
            FROM usuarios
            WHERE correo = ?
            LIMIT 1
        ";
    }

    $stmt = $conexion->prepare($sql);

    $stmt->bind_param(
        "s",
        $usuarioLogin
    );

    $stmt->execute();

    $datos = $stmt->get_result()->fetch_assoc();

    $stmt->close();

    // ==========================================
    // 6. VERIFICAR CONTRASEÑA
    // ==========================================

    if (
        !$datos ||
        !isset($datos["password"]) ||
        !password_verify(
            $passwordLogin,
            $datos["password"]
        )
    ) {

        responder(
            false,
            "Usuario o contraseña incorrectos.",
            [],
            401
        );
    }

    // ==========================================
    // 7. GENERAR TOKEN SEGURO
    // ==========================================

    $token = bin2hex(random_bytes(32));

    // Guardar solamente el hash del token.
    $tokenHash = hash("sha256", $token);

    $usuario_id = (int)$datos["id"];

    // ==========================================
    // 8. REGISTRAR SESIÓN POR SIETE DÍAS
    // ==========================================

    $stmtSesion = $conexion->prepare(
        "INSERT INTO sesiones_api
            (token_hash, rol, usuario_id, expira_en)
         VALUES (
            ?,
            ?,
            ?,
            DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY)
         )"
    );

    $stmtSesion->bind_param(
        "ssi",
        $tokenHash,
        $rol,
        $usuario_id
    );

    $stmtSesion->execute();

    $stmtSesion->close();

    // ==========================================
    // 9. PREPARAR RESPUESTA DEL ALUMNO
    // ==========================================

    if ($rol === "alumno") {

        $respuesta = [
            "rol" => "alumno",
            "nombre" => $datos["nombre"],
            "matricula" => $datos["numero_control"],
            "universidad" => $datos["universidad"] ?? "Tecnológico de Cancún",
            "id" => $usuario_id,
            "token" => $token
        ];

    } else {

        // ==========================================
        // 10. PREPARAR RESPUESTA DE CAFETERÍA
        // ==========================================

        $respuesta = [
            "rol" => "cafeteria",
            "nombre" => $datos["nombre"],
            "matricula" => "CAFETERIA",
            "universidad" => $datos["universidad"] ?? "Tecnológico de Cancún",
            "id" => $usuario_id,
            "token" => $token
        ];
    }

    // ==========================================
    // 11. CERRAR CONEXIÓN
    // ==========================================

    $conexion->close();

    // ==========================================
    // 12. RESPUESTA EXITOSA
    // ==========================================

    responder(
        true,
        "Inicio de sesión correcto.",
        $respuesta
    );

} catch (Throwable $error) {

    error_log(
        "Error en login.php: " .
        $error->getMessage()
    );

    if ($conexion instanceof mysqli) {

        try {
            $conexion->close();
        } catch (Throwable $e) {
            error_log("Error cerrando conexión MySQL.");
        }
    }

    responder(
        false,
        "No se pudo completar el inicio de sesión.",
        [],
        500
    );
}

?>
