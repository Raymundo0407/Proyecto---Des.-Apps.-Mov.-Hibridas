
<?php
require_once __DIR__ . '/cors.php';
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once("conexion.php");
require_once("auth.php");

function responderCrear(
    bool $success,
    string $message,
    int $status = 200,
    array $extra = []
): void {
    http_response_code($status);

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
    responderCrear(false, "Método no permitido.", 405);
}

try {

    // Verificar que el usuario tenga una sesión de cafetería.
    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);

    $cafeteria_id = (int)$sesion["usuario_id"];

    // Recibir información JSON.
    $datos = json_decode(file_get_contents("php://input"), true);

    if (!is_array($datos)) {
        throw new Exception("No se recibieron datos JSON válidos.");
    }

    // Obtener datos del producto.
    $nombre = trim((string)($datos["nombre"] ?? ""));
    $descripcion = trim((string)($datos["descripcion"] ?? ""));
    $precioTexto = str_replace(",", ".", (string)($datos["precio"] ?? ""));
    $categoria = trim((string)($datos["categoria"] ?? ""));

    // Validaciones.
    if ($nombre === "" || mb_strlen($nombre) > 100) {
        throw new Exception("El nombre es obligatorio y debe tener máximo 100 caracteres.");
    }

    if ($descripcion === "") {
        throw new Exception("La descripción es obligatoria.");
    }

    if (!is_numeric($precioTexto) || (float)$precioTexto <= 0) {
        throw new Exception("El precio debe ser mayor a cero.");
    }

    if (!in_array($categoria, ["Alimento", "Bebida", "Botana"], true)) {
        throw new Exception("La categoría seleccionada no es válida.");
    }

    $precio = (float)$precioTexto;
    $disponible = 1;
    $imagenRelativa = "";

    // Procesar fotografía Base64 si se recibió.
    $base64 = $datos["imagen_base64"] ?? null;

    if (is_string($base64) && trim($base64) !== "") {

        $base64 = trim($base64);

        // Detectar si viene como Data URI.
        if (preg_match(
            '/^data:image\/(jpeg|jpg|png|webp);base64,/i',
            $base64,
            $coincidencia
        )) {
            $tipo = strtolower($coincidencia[1]);
            $base64 = substr($base64, strpos($base64, ",") + 1);

        } else {
            $mime = strtolower((string)($datos["imagen_mime"] ?? "image/jpeg"));
            $tipo = str_replace("image/", "", $mime);
        }

        $mapa = [
            "jpeg" => ["image/jpeg", "jpg"],
            "jpg"  => ["image/jpeg", "jpg"],
            "png"  => ["image/png", "png"],
            "webp" => ["image/webp", "webp"]
        ];

        if (!isset($mapa[$tipo])) {
            throw new Exception("Usa una fotografía JPG, PNG o WEBP.");
        }

        // Decodificar fotografía.
        $binario = base64_decode($base64, true);

        if ($binario === false || strlen($binario) === 0) {
            throw new Exception("La fotografía no es válida.");
        }

        if (strlen($binario) > 5 * 1024 * 1024) {
            throw new Exception("La fotografía no debe superar 5 MB.");
        }

        // Comprobar el tipo real del archivo.
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeReal = $finfo->buffer($binario);

        if ($mimeReal !== $mapa[$tipo][0]) {
            throw new Exception("El contenido de la fotografía no coincide con su formato.");
        }

        // Carpeta: cafeteria/imagenes
        $directorio = dirname(__DIR__) . DIRECTORY_SEPARATOR . "imagenes";

        if (!is_dir($directorio)) {
            if (!mkdir($directorio, 0775, true)) {
                throw new Exception("No se pudo crear la carpeta de imágenes.");
            }
        }

        if (!is_writable($directorio)) {
            throw new Exception("La carpeta de imágenes no tiene permisos de escritura.");
        }

        // Nombre único para evitar reemplazar fotografías.
        $archivo = "producto_" . $cafeteria_id . "_" .
            bin2hex(random_bytes(8)) . "." . $mapa[$tipo][1];

        $rutaCompleta = $directorio . DIRECTORY_SEPARATOR . $archivo;

        if (file_put_contents($rutaCompleta, $binario) === false) {
            throw new Exception("No se pudo guardar la fotografía.");
        }

        $imagenRelativa = "imagenes/" . $archivo;
    }

    // Registrar producto asociado a la cafetería autenticada.
    $sql = "INSERT INTO productos
        (nombre, descripcion, precio, imagen, disponible, usuario_id, categoria)
        VALUES (?, ?, ?, ?, ?, ?, ?)";

    $consulta = $conexion->prepare($sql);

    $consulta->bind_param(
        "ssdsiis",
        $nombre,
        $descripcion,
        $precio,
        $imagenRelativa,
        $disponible,
        $cafeteria_id,
        $categoria
    );

    $consulta->execute();

    $nuevoId = $consulta->insert_id;

    $consulta->close();

    responderCrear(
        true,
        "Producto publicado correctamente.",
        200,
        ["id" => $nuevoId]
    );

} catch (Throwable $error) {

    error_log("agregarProducto.php: " . $error->getMessage());

    responderCrear(
        false,
        $error->getMessage(),
        400
    );
}
?>
