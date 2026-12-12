CREATE DATABASE IF NOT EXISTS db_smartfish
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE db_smartfish;

CREATE TABLE IF NOT EXISTS telemetry_data (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    device_id VARCHAR(50) NOT NULL,
    session_id VARCHAR(100) NOT NULL DEFAULT '-',
    packet_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
    object_count INT UNSIGNED NOT NULL DEFAULT 0,
    total_object INT UNSIGNED NOT NULL DEFAULT 0,
    current_ma DECIMAL(10, 2) NOT NULL DEFAULT 0,
    rssi INT NOT NULL DEFAULT -100,
    signal_status VARCHAR(50) NOT NULL DEFAULT '-',
    gps_status VARCHAR(50) NOT NULL DEFAULT '-',
    latitude DECIMAL(10, 6) NOT NULL DEFAULT 0,
    longitude DECIMAL(10, 6) NOT NULL DEFAULT 0,
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_device_time (device_id, timestamp),
    INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB;