CREATE TABLE IF NOT EXISTS admin_analytics_runs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    source VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    property_key VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    report_date DATE NOT NULL,
    status ENUM('running','data','empty','failed') NOT NULL,
    error_code VARCHAR(32) NULL,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at DATETIME NULL,
    INDEX ix_analytics_runs (source,property_key,report_date,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS admin_analytics_daily (
    source VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    property_key VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    report_date DATE NOT NULL,
    source_timezone VARCHAR(64) NOT NULL,
    status ENUM('data','empty') NOT NULL,
    metrics_json JSON NULL,
    run_id BIGINT UNSIGNED NOT NULL,
    collected_at DATETIME NOT NULL,
    PRIMARY KEY (source,property_key,report_date),
    CONSTRAINT fk_analytics_run FOREIGN KEY (run_id) REFERENCES admin_analytics_runs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
