<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once 'koneksi.php';

try {
    $nodes = $pdo->query(
        "SELECT DISTINCT device_id AS node_id, device_id AS node_name
         FROM telemetry_data ORDER BY device_id ASC"
    )->fetchAll(PDO::FETCH_ASSOC);

    $nodeFilter = $_GET['node_id'] ?? '';
    $where = $nodeFilter !== '' ? 'WHERE device_id = :node_id' : '';
    $sql = "SELECT * FROM (
                SELECT id, device_id AS node_id, device_id AS node_name,
                       COALESCE(total_object, object_count, 0) AS pir_objects,
                       current_ma, rssi AS rssi_dbm, latitude, longitude,
                       DATE_FORMAT(timestamp, '%Y-%m-%d %H:%i:%s') AS timestamp
                FROM telemetry_data
                $where
                ORDER BY id DESC
                LIMIT 100
            ) AS recent
            ORDER BY id ASC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($nodeFilter !== '' ? [':node_id' => $nodeFilter] : []);

    $records = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($records as &$row) {
        $row['id']          = (int) $row['id'];
        $row['pir_objects'] = (int) $row['pir_objects'];
        $row['current_ma']  = (float) $row['current_ma'];
        $row['rssi_dbm']    = (int) $row['rssi_dbm'];
        $row['latitude']    = (float) $row['latitude'];
        $row['longitude']   = (float) $row['longitude'];
    }

    echo json_encode([
        "status"   => "success",
        "database" => "db_smartfish",
        "nodes"    => $nodes,
        "records"  => $records
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "status"  => "error",
        "message" => $e->getMessage()
    ]);
}
?>