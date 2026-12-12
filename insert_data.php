<?php
header("Content-Type: application/json; charset=UTF-8");
require_once 'koneksi.php';

$input = json_decode(file_get_contents('php://input'), true);

$node_id     = $_POST['node_id']     ?? $input['node_id']     ?? $_GET['node_id']     ?? $_POST['device_id']     ?? $input['device_id']     ?? $_GET['device_id']     ?? null;
$pir_objects = $_POST['pir_objects'] ?? $input['pir_objects'] ?? $_GET['pir_objects'] ?? $_POST['total_object']  ?? $input['total_object']  ?? $_GET['total_object']  ?? null;
$current_ma  = $_POST['current_ma']  ?? $input['current_ma']  ?? $_GET['current_ma']  ?? null;
$rssi_dbm    = $_POST['rssi_dbm']    ?? $input['rssi_dbm']    ?? $_GET['rssi_dbm']    ?? $_POST['rssi']    ?? $input['rssi']    ?? $_GET['rssi']    ?? null;
$latitude    = $_POST['latitude']    ?? $input['latitude']    ?? $_GET['latitude']    ?? null;
$longitude   = $_POST['longitude']   ?? $input['longitude']   ?? $_GET['longitude']   ?? null;

if ($node_id !== null && $pir_objects !== null && $current_ma !== null && $rssi_dbm !== null) {
    try {
        $sql = "INSERT INTO telemetry_data
                    (device_id, object_count, total_object, current_ma, rssi, latitude, longitude)
                VALUES
                    (:device_id, :object_count, :total_object, :current_ma, :rssi, :latitude, :longitude)";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':device_id'   => $node_id,
            ':object_count' => (int) $pir_objects,
            ':total_object' => (int) $pir_objects,
            ':current_ma'  => (float) $current_ma,
            ':rssi'        => (int) $rssi_dbm,
            ':latitude'    => (float) ($latitude ?? -5.397140),
            ':longitude'   => (float) ($longitude ?? 105.266789)
        ]);

        echo json_encode([
            "status"  => "success",
            "message" => "Data telemetri tersimpan ke MySQL"
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            "status"  => "error",
            "message" => $e->getMessage()
        ]);
    }
} else {
    http_response_code(400);
    echo json_encode([
        "status"  => "error",
        "message" => "Parameter wajib: node_id, pir_objects, current_ma, rssi_dbm"
    ]);
}
?>