<?php
require_once __DIR__ . '/cors.php';
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once("conexion.php");
require_once("auth.php");

function responderEdicion(bool $success, string $message, int $status = 200): void {
    http_response_code($status);
    echo json_encode(["success" => $success, "message" => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    responderEdicion(false, "Método no permitido.", 405);
}

try {
    $sesion = autenticarSolicitud($conexion, ["cafeteria"]);
    $cafeteria_id = (int)$sesion["usuario_id"];

    $datos = json_decode(file_get_contents("php://input"), true);
    if (!is_array($datos)) throw new Exception("No se recibieron datos JSON válidos.");

    $id = filter_var($datos["id"] ?? null, FILTER_VALIDATE_INT);
    $nombre = trim((string)($datos["nombre"] ?? ""));
    $descripcion = trim((string)($datos["descripcion"] ?? ""));
    $precioTexto = str_replace(",", ".", (string)($datos["precio"] ?? ""));
    $categoria = trim((string)($datos["categoria"] ?? ""));

    if (!$id || $id <= 0) throw new Exception("ID de producto inválido.");
    if ($nombre === "" || mb_strlen($nombre) > 100) throw new Exception("El título es obligatorio y debe tener máximo 100 caracteres.");
    if ($descripcion === "") throw new Exception("La descripción es obligatoria.");
    if (!is_numeric($precioTexto) || (float)$precioTexto <= 0) throw new Exception("El precio debe ser mayor a cero.");
    if (!in_array($categoria, ["Alimento", "Bebida", "Botana"], true)) throw new Exception("La categoría seleccionada no es válida.");

    $verificar = $conexion->prepare("SELECT id, imagen FROM productos WHERE id = ? AND usuario_id = ? AND disponible = 1 LIMIT 1");
    $verificar->bind_param("ii", $id, $cafeteria_id);
    $verificar->execute();
    $producto = $verificar->get_result()->fetch_assoc();
    $verificar->close();
    if (!$producto) responderEdicion(false, "No se encontró el producto activo o no pertenece a tu cafetería.", 404);

    $imagenRelativa = (string)($producto["imagen"] ?? "");
    $base64 = $datos["imagen_base64"] ?? null;

    if (is_string($base64) && $base64 !== "") {
        // Acepta Base64 puro o un Data URI.
        if (preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,/', $base64, $coincidencias)) {
            $base64 = substr($base64, strpos($base64, ",") + 1);
            $mime = strtolower($coincidencias[1]);
        } else {
            $mime = strtolower((string)($datos["imagen_mime"] ?? "image/jpeg"));
            $mime = str_replace("image/", "", $mime);
        }

        $mimeMap = ["jpeg" => ["image/jpeg", "jpg"], "jpg" => ["image/jpeg", "jpg"], "png" => ["image/png", "png"], "webp" => ["image/webp", "webp"]];
        if (!isset($mimeMap[$mime])) throw new Exception("Formato de imagen no permitido. Usa JPG, PNG o WEBP.");
        $binario = base64_decode($base64, true);
        if ($binario === false || strlen($binario) === 0) throw new Exception("La fotografía Base64 no es válida.");
        if (strlen($binario) > 5 * 1024 * 1024) throw new Exception("La fotografía no debe superar 5 MB.");

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeReal = $finfo->buffer($binario);
        if ($mimeReal !== $mimeMap[$mime][0]) throw new Exception("El contenido de la fotografía no coincide con su formato.");

        $directorio = dirname(__DIR__) . DIRECTORY_SEPARATOR . "imagenes";
        if (!is_dir($directorio) && !mkdir($directorio, 0775, true)) throw new Exception("No se pudo crear la carpeta de imágenes.");
        if (!is_writable($directorio)) throw new Exception("La carpeta de imágenes no tiene permisos de escritura.");

        $nombreArchivo = "producto_" . $cafeteria_id . "_" . bin2hex(random_bytes(8)) . "." . $mimeMap[$mime][1];
        $destino = $directorio . DIRECTORY_SEPARATOR . $nombreArchivo;
        if (file_put_contents($destino, $binario) === false) throw new Exception("No se pudo guardar la fotografía en el servidor.");
        $imagenRelativa = "imagenes/" . $nombreArchivo;
    }

    $precio = (float)$precioTexto;
    $actualizar = $conexion->prepare("UPDATE productos SET nombre = ?, descripcion = ?, precio = ?, categoria = ?, imagen = ? WHERE id = ? AND usuario_id = ? AND disponible = 1");
    $actualizar->bind_param("ssdssii", $nombre, $descripcion, $precio, $categoria, $imagenRelativa, $id, $cafeteria_id);
    $actualizar->execute();
    $actualizar->close();

    responderEdicion(true, "Producto actualizado correctamente.");
} catch (Throwable $error) {
    error_log("editar_producto.php: " . $error->getMessage());
    responderEdicion(false, $error->getMessage(), 400);
}
?>
