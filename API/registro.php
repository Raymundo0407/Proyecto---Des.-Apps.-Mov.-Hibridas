
<?php

ob_start();

require_once __DIR__ . "/cors.php";

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// ==========================================
// 1. FUNCIÓN DE RESPUESTA JSON
// ==========================================

function responderRegistro($success, $message, $codigo = 200) {

    if (ob_get_length()) {
        ob_clean();
    }

    http_response_code($codigo);

    echo json_encode([
        "success" => $success,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);

    exit;
}

// ==========================================
// 2. VALIDAR MÉTODO HTTP
// ==========================================

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responderRegistro(false, "Método no permitido.", 405);
}

// ==========================================
// 3. RECIBIR Y VALIDAR JSON
// ==========================================

$data = json_decode(
    file_get_contents("php://input"),
    true
);

if (!is_array($data)) {
    responderRegistro(
        false,
        "Los datos enviados no son JSON válido.",
        400
    );
}

// ==========================================
// 4. VALIDAR TIPOS DE DATOS
// ==========================================

$camposTexto = [
    "rol",
    "nombre",
    "dato",
    "universidad",
    "numeroActivacion"
];

foreach ($camposTexto as $campo) {

    if (
        isset($data[$campo]) &&
        !is_string($data[$campo])
    ) {
        responderRegistro(
            false,
            "El campo '$campo' no tiene un formato válido.",
            400
        );
    }
}

if (
    !isset($data["password"]) ||
    !is_string($data["password"])
) {
    responderRegistro(
        false,
        "La contraseña no tiene un formato válido.",
        400
    );
}

// ==========================================
// 5. OBTENER DATOS
// ==========================================

$rol = trim($data["rol"] ?? "");
$nombre = trim($data["nombre"] ?? "");
$dato = trim($data["dato"] ?? "");
$universidad = trim($data["universidad"] ?? "");
$numeroActivacion = trim($data["numeroActivacion"] ?? "");

$passwordOriginal = $data["password"];

// ==========================================
// 6. BLOQUEAR REGISTRO DE CAFETERÍAS
// ==========================================

if ($rol === "cafeteria") {

    responderRegistro(
        false,
        "El registro de cafeterías está deshabilitado temporalmente para el fin de una buena exposicion. Contacta al administrador.",
        403
    );
}

// ==========================================
// 7. VALIDAR CAMPOS OBLIGATORIOS
// ==========================================

if (
    $nombre === "" ||
    $dato === "" ||
    $universidad === "" ||
    $passwordOriginal === "" ||
    !in_array($rol, ["alumno", "cafeteria"], true)
) {

    responderRegistro(
        false,
        "Faltan datos obligatorios o el rol no es válido.",
        400
    );
}

// ==========================================
// 8. VALIDAR CONTRASEÑA
// ==========================================

if (strlen($passwordOriginal) < 6) {

    responderRegistro(
        false,
        "La contraseña debe tener al menos 6 caracteres.",
        400
    );
}

if (strlen($passwordOriginal) > 4096) {

    responderRegistro(
        false,
        "La contraseña es demasiado larga.",
        400
    );
}

// ==========================================
// 9. VALIDAR DATOS DEL ALUMNO
// ==========================================

if ($rol === "alumno") {

    if (!preg_match('/^\d+$/', $dato)) {

        responderRegistro(
            false,
            "El número de control debe contener solamente números.",
            400
        );
    }
}

// ==========================================
// 10. VALIDAR DATOS DE CAFETERÍA
// ==========================================

if ($rol === "cafeteria") {

    if (!filter_var($dato, FILTER_VALIDATE_EMAIL)) {

        responderRegistro(
            false,
            "El correo electrónico no es válido.",
            400
        );
    }

    if ($numeroActivacion === "") {

        responderRegistro(
            false,
            "Falta el número de activación.",
            400
        );
    }
}

// ==========================================
// 11. CONEXIÓN A BASE DE DATOS
// ==========================================

try {

    require_once __DIR__ . "/conexion.php";

    if (
        !isset($conexion) ||
        !($conexion instanceof mysqli)
    ) {
        throw new RuntimeException(
            "La conexión con la base de datos no está disponible."
        );
    }

    // ==========================================
    // 12. GENERAR HASH DE CONTRASEÑA
    // ==========================================

    $passwordHash = password_hash(
        $passwordOriginal,
        PASSWORD_DEFAULT
    );

    if ($passwordHash === false) {
        throw new RuntimeException(
            "No se pudo generar el hash de la contraseña."
        );
    }

    // ==========================================
    // 13. REGISTRAR ALUMNO
    // ==========================================

    if ($rol === "alumno") {

        $sql = "
            INSERT INTO alumnos (
                nombre,
                numero_control,
                password,
                universidad
            )
            VALUES (?, ?, ?, ?)
        ";

        $stmt = $conexion->prepare($sql);

        $stmt->bind_param(
            "ssss",
            $nombre,
            $dato,
            $passwordHash,
            $universidad
        );

        $stmt->execute();

        $stmt->close();

        responderRegistro(
            true,
            "Alumno registrado correctamente."
        );
    }

    // ==========================================
    // 14. REGISTRAR CAFETERÍA
    // ==========================================

    $sql = "
        INSERT INTO usuarios (
            nombre,
            correo,
            password,
            universidad,
            numero_activacion
        )
        VALUES (?, ?, ?, ?, ?)
    ";

    $stmt = $conexion->prepare($sql);

    $stmt->bind_param(
        "sssss",
        $nombre,
        $dato,
        $passwordHash,
        $universidad,
        $numeroActivacion
    );

    $stmt->execute();

    $stmt->close();

    responderRegistro(
        true,
        "Cafetería registrada correctamente."
    );

} catch (mysqli_sql_exception $error) {

    error_log(
        "Error SQL en registro.php: " .
        $error->getMessage()
    );

    // Código 1062: registro duplicado.
    if ((int)$error->getCode() === 1062) {

        responderRegistro(
            false,
            $rol === "alumno"
                ? "Ese número de control ya está registrado."
                : "Ese correo ya está registrado.",
            409
        );
    }

    responderRegistro(
        false,
        "No se pudo guardar el registro. Revisa la estructura de la base de datos.",
        500
    );

} catch (Throwable $error) {

    error_log(
        "Error en registro.php: " .
        $error->getMessage()
    );

    responderRegistro(
        false,
        "No se pudo completar el registro.",
        500
    );
}

?>
