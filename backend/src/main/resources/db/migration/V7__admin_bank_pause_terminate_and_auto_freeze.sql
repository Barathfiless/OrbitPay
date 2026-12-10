ALTER TABLE banks ADD COLUMN IF NOT EXISTS server_paused BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS freeze_type VARCHAR(32);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS freeze_reason VARCHAR(500);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS frozen_until TIMESTAMP;

CREATE TABLE IF NOT EXISTS platform_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL
);

MERGE INTO platform_settings (setting_key, setting_value) KEY(setting_key) VALUES ('auto_freeze_enabled', 'true');
MERGE INTO platform_settings (setting_key, setting_value) KEY(setting_key) VALUES ('auto_freeze_max_txns', '5');
MERGE INTO platform_settings (setting_key, setting_value) KEY(setting_key) VALUES ('auto_freeze_window_hours', '24');
MERGE INTO platform_settings (setting_key, setting_value) KEY(setting_key) VALUES ('auto_freeze_days', '3');
