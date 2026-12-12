<?php
header('Content-Type: application/json; charset=UTF-8');

$host = getenv('MYSQL_HOST') ?: '127.0.0.1';
$port = getenv('MYSQL_PORT') ?: '3306';
$dbname = getenv('MYSQL_DATABASE') ?: 'db_smartfish';
$username = getenv('MYSQL_USER');
$password = getenv('MYSQL_PASSWORD');

if ($username === false || $username === '' || $password === false) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Konfigurasi MYSQL_USER dan MYSQL_PASSWORD belum diatur.'
    ]);
    exit;
}

try {
    $dsn = "mysql:host=$host;port=$port;dbname=$dbname;charset=utf8mb4";
    $pdo = new PDO($dsn, $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Koneksi MySQL gagal: ' . $e->getMessage()
    ]);
    exit;
}
?>