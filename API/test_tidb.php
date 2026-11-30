<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/conexion.php";

$resultado = $conexion->query("SELECT VERSION() AS version, DATABASE() AS base_datos");

$fila = $resultado->fetch_assoc();

echo json_encode([
    "success" => true,
    "message" => "Conexion con TiDB Cloud exitosa",
    "database" => $fila["base_datos"],
    "version" => $fila["version"]
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

$conexion->close();