-- ============================================================================
-- OrbitPay Consolidated MySQL 8.0 Schema & Seed Migration
-- ============================================================================

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    payment_id VARCHAR(100) NOT NULL UNIQUE,
    phone_number VARCHAR(32),
    pin_hash VARCHAR(255),
    pin_failed_attempts INT NOT NULL DEFAULT 0,
    pin_locked_until DATETIME(6),
    role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER',
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_users_email (email),
    INDEX idx_users_payment_id (payment_id),
    INDEX idx_users_phone (phone_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Accounts / Wallets
CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT,
    type VARCHAR(32) NOT NULL DEFAULT 'USER_WALLET',
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    balance_minor BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    freeze_type VARCHAR(32),
    freeze_reason VARCHAR(500),
    frozen_until DATETIME(6),
    per_txn_limit_minor BIGINT NOT NULL DEFAULT 5000000,
    daily_limit_minor BIGINT NOT NULL DEFAULT 10000000,
    version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_accounts_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_accounts_user_id (user_id),
    INDEX idx_accounts_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Ledger Transactions
CREATE TABLE IF NOT EXISTS ledger_transactions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(32) NOT NULL,
    reference_type VARCHAR(64),
    reference_id VARCHAR(128),
    description VARCHAR(500),
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_ledger_transactions_type (type),
    INDEX idx_ledger_transactions_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Ledger Entries (Append-only)
CREATE TABLE IF NOT EXISTS ledger_entries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ledger_transaction_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    direction VARCHAR(16) NOT NULL,
    amount_minor BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ledger_entries_txn FOREIGN KEY (ledger_transaction_id) REFERENCES ledger_transactions(id),
    CONSTRAINT fk_ledger_entries_acc FOREIGN KEY (account_id) REFERENCES accounts(id),
    INDEX idx_ledger_entries_account (account_id),
    INDEX idx_ledger_entries_txn (ledger_transaction_id),
    INDEX idx_ledger_entries_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. P2P Transfers
CREATE TABLE IF NOT EXISTS transfers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sender_account_id BIGINT NOT NULL,
    receiver_account_id BIGINT NOT NULL,
    amount_minor BIGINT NOT NULL,
    note VARCHAR(500),
    status VARCHAR(32) NOT NULL DEFAULT 'CREATED',
    failure_code VARCHAR(64),
    ledger_transaction_id BIGINT,
    idempotency_key VARCHAR(128) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at DATETIME(6),
    CONSTRAINT fk_transfers_sender FOREIGN KEY (sender_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_transfers_receiver FOREIGN KEY (receiver_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_transfers_ledger FOREIGN KEY (ledger_transaction_id) REFERENCES ledger_transactions(id),
    INDEX idx_transfers_sender (sender_account_id),
    INDEX idx_transfers_receiver (receiver_account_id),
    INDEX idx_transfers_status (status),
    INDEX idx_transfers_idempotency (idempotency_key),
    INDEX idx_transfers_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Money Requests
CREATE TABLE IF NOT EXISTS money_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    requester_account_id BIGINT NOT NULL,
    payer_account_id BIGINT NOT NULL,
    amount_minor BIGINT NOT NULL,
    note VARCHAR(500),
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    transfer_id BIGINT,
    expires_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_req_requester FOREIGN KEY (requester_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_req_payer FOREIGN KEY (payer_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_req_transfer FOREIGN KEY (transfer_id) REFERENCES transfers(id),
    INDEX idx_money_requests_requester (requester_account_id),
    INDEX idx_money_requests_payer (payer_account_id),
    INDEX idx_money_requests_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Idempotency Records
CREATE TABLE IF NOT EXISTS idempotency_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    endpoint VARCHAR(255) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_status INT,
    response_body LONGTEXT,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    expires_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_idemp_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT uk_user_idempotency_key UNIQUE (user_id, idempotency_key),
    INDEX idx_idempotency_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    type VARCHAR(64) NOT NULL,
    message VARCHAR(500) NOT NULL,
    reference_id VARCHAR(128),
    `read` BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_notifications_user_read (user_id, `read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT,
    action VARCHAR(64) NOT NULL,
    target_type VARCHAR(64),
    target_id VARCHAR(128),
    details LONGTEXT,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id),
    INDEX idx_audit_log_actor (actor_user_id),
    INDEX idx_audit_log_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Banks
CREATE TABLE IF NOT EXISTS banks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    manager_user_id BIGINT NOT NULL UNIQUE,
    bank_name VARCHAR(150) NOT NULL,
    organization_email VARCHAR(255) NOT NULL,
    address VARCHAR(500) NOT NULL,
    location_image_proof LONGTEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
    server_paused BOOLEAN NOT NULL DEFAULT FALSE,
    rejection_reason VARCHAR(500),
    reviewed_by_admin_id BIGINT,
    reviewed_at DATETIME(6),
    form_schema_json LONGTEXT,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_banks_manager FOREIGN KEY (manager_user_id) REFERENCES users(id),
    CONSTRAINT fk_banks_reviewer FOREIGN KEY (reviewed_by_admin_id) REFERENCES users(id),
    INDEX idx_banks_status (status),
    INDEX idx_banks_manager (manager_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Bank Account Requests
CREATE TABLE IF NOT EXISTS bank_account_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    bank_id BIGINT NOT NULL,
    customer_user_id BIGINT NOT NULL,
    form_data_json LONGTEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    account_number VARCHAR(32),
    linked_account_id BIGINT,
    rejection_reason VARCHAR(500),
    reviewed_by_user_id BIGINT,
    reviewed_at DATETIME(6),
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_bar_bank FOREIGN KEY (bank_id) REFERENCES banks(id),
    CONSTRAINT fk_bar_customer FOREIGN KEY (customer_user_id) REFERENCES users(id),
    CONSTRAINT fk_bar_account FOREIGN KEY (linked_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_bar_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id),
    INDEX idx_bank_req_bank_status (bank_id, status),
    INDEX idx_bank_req_customer (customer_user_id),
    INDEX idx_bank_req_acc_no (account_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. UPI Profiles & Chats
CREATE TABLE IF NOT EXISTS upi_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    bank_id BIGINT NOT NULL,
    bank_account_request_id BIGINT NOT NULL,
    phone_number VARCHAR(32) NOT NULL,
    upi_id VARCHAR(128) NOT NULL UNIQUE,
    qr_payload VARCHAR(500) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_upi_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_upi_bank FOREIGN KEY (bank_id) REFERENCES banks(id),
    CONSTRAINT fk_upi_bar FOREIGN KEY (bank_account_request_id) REFERENCES bank_account_requests(id),
    INDEX idx_upi_profiles_user_id (user_id),
    INDEX idx_upi_profiles_upi_id (upi_id),
    INDEX idx_upi_profiles_phone (phone_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS upi_chat_messages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sender_user_id BIGINT NOT NULL,
    recipient_user_id BIGINT NOT NULL,
    message_type VARCHAR(32) NOT NULL DEFAULT 'TEXT',
    text_content VARCHAR(1000) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_upi_chat_sender FOREIGN KEY (sender_user_id) REFERENCES users(id),
    CONSTRAINT fk_upi_chat_recipient FOREIGN KEY (recipient_user_id) REFERENCES users(id),
    INDEX idx_upi_chat_sender_rec (sender_user_id, recipient_user_id, created_at),
    INDEX idx_upi_chat_rec_sender (recipient_user_id, sender_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Platform Settings
CREATE TABLE IF NOT EXISTS platform_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Internal Portal Mail
CREATE TABLE IF NOT EXISTS portal_emails (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sender_user_id BIGINT NOT NULL,
    recipient_user_id BIGINT NOT NULL,
    subject VARCHAR(255) NOT NULL,
    body LONGTEXT NOT NULL,
    parent_email_id BIGINT,
    cc_emails VARCHAR(1000),
    attachments_json LONGTEXT,
    read_by_recipient BOOLEAN NOT NULL DEFAULT FALSE,
    starred_by_sender BOOLEAN NOT NULL DEFAULT FALSE,
    starred_by_recipient BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_by_sender BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_by_recipient BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_mail_sender FOREIGN KEY (sender_user_id) REFERENCES users(id),
    CONSTRAINT fk_mail_recipient FOREIGN KEY (recipient_user_id) REFERENCES users(id),
    INDEX idx_portal_emails_recipient (recipient_user_id, deleted_by_recipient, created_at),
    INDEX idx_portal_emails_sender (sender_user_id, deleted_by_sender, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Virtual Cards
CREATE TABLE IF NOT EXISTS virtual_cards (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    bank_id BIGINT NOT NULL,
    bank_account_request_id BIGINT NOT NULL UNIQUE,
    customer_user_id BIGINT NOT NULL,
    account_number VARCHAR(32) NOT NULL,
    card_number VARCHAR(19) NOT NULL UNIQUE,
    card_holder_name VARCHAR(120) NOT NULL,
    expiry_month VARCHAR(2) NOT NULL,
    expiry_year VARCHAR(4) NOT NULL,
    cvv VARCHAR(4) NOT NULL,
    network VARCHAR(24) NOT NULL DEFAULT 'RUPAY',
    status VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_vc_bank FOREIGN KEY (bank_id) REFERENCES banks(id) ON DELETE CASCADE,
    CONSTRAINT fk_vc_bar FOREIGN KEY (bank_account_request_id) REFERENCES bank_account_requests(id) ON DELETE CASCADE,
    CONSTRAINT fk_vc_user FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Orbit Payments (Offline SMS Banking)
CREATE TABLE IF NOT EXISTS orbit_sms_sessions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    session_key VARCHAR(64) NOT NULL UNIQUE,
    phone_number VARCHAR(32),
    user_id BIGINT,
    state VARCHAR(48) NOT NULL DEFAULT 'IDLE',
    pending_recipient_user_id BIGINT,
    pending_recipient_acc_no VARCHAR(64),
    pending_recipient_mobile VARCHAR(32),
    pending_amount_minor BIGINT,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_orbit_sms_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_orbit_sms_session_key (session_key),
    INDEX idx_orbit_sms_session_phone (phone_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orbit_sms_messages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    session_id BIGINT NOT NULL,
    sender VARCHAR(16) NOT NULL,
    body LONGTEXT NOT NULL,
    masked BOOLEAN NOT NULL DEFAULT FALSE,
    menu_state VARCHAR(48),
    options_json LONGTEXT,
    metadata_json LONGTEXT,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_orbit_sms_msg_session FOREIGN KEY (session_id) REFERENCES orbit_sms_sessions(id) ON DELETE CASCADE,
    INDEX idx_orbit_sms_msg_session (session_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Seed Data (Idempotent, Balanced Double-Entry Ledger)
-- ============================================================================

INSERT INTO platform_settings (setting_key, setting_value) VALUES
    ('auto_freeze_enabled', 'true'),
    ('auto_freeze_max_txns', '5'),
    ('auto_freeze_window_hours', '24'),
    ('auto_freeze_days', '3')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- System Funding Account (ID 1)
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (1, NULL, 'SANDBOX_FUNDING', 'INR', -3500000, 'ACTIVE', 1000000000, 1000000000, 0, CURRENT_TIMESTAMP(6));

-- Admin User (ID 1)
INSERT INTO users (id, email, password_hash, display_name, payment_id, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
VALUES (
    1,
    'admin@genpay.local',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'GenPay System Admin',
    'admin@genpay',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'ADMIN',
    'ACTIVE',
    CURRENT_TIMESTAMP(6)
);
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (2, 1, 'USER_WALLET', 'INR', 0, 'ACTIVE', 100000000, 500000000, 0, CURRENT_TIMESTAMP(6));

-- Demo Merchant (ID 2, Phone: 9876543210, PIN: 1234)
INSERT INTO users (id, email, password_hash, display_name, payment_id, phone_number, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
VALUES (
    2,
    'demo@genpay.com',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'Demo Merchant',
    'demo@genpay',
    '9876543210',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'CUSTOMER',
    'ACTIVE',
    CURRENT_TIMESTAMP(6)
);
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (3, 2, 'USER_WALLET', 'INR', 2500000, 'ACTIVE', 5000000, 10000000, 0, CURRENT_TIMESTAMP(6));

-- Bank Management User (ID 3)
INSERT INTO users (id, email, password_hash, display_name, payment_id, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
VALUES (
    3,
    'bank@genpay.local',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'GenPay Bank Manager',
    'bank@genpay',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'BANK_MANAGEMENT',
    'ACTIVE',
    CURRENT_TIMESTAMP(6)
);
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (4, 3, 'USER_WALLET', 'INR', 0, 'ACTIVE', 100000000, 500000000, 0, CURRENT_TIMESTAMP(6));

-- Second Customer: Arjun Mehta (ID 4, Phone: 9123456780, PIN: 1234)
INSERT INTO users (id, email, password_hash, display_name, payment_id, phone_number, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
VALUES (
    4,
    'arjun@orbitpay.com',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'Arjun Mehta',
    'arjun@orbitpay',
    '9123456780',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'CUSTOMER',
    'ACTIVE',
    CURRENT_TIMESTAMP(6)
);
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (5, 4, 'USER_WALLET', 'INR', 1000000, 'ACTIVE', 5000000, 10000000, 0, CURRENT_TIMESTAMP(6));

-- Balanced Ledger Transactions for Demo Merchant (₹25,000) & Arjun Mehta (₹10,000)
INSERT INTO ledger_transactions (id, type, reference_type, reference_id, description, created_at)
VALUES
    (1, 'FUNDING', 'ACCOUNT', '3', 'Initial Demo Merchant sandbox wallet credit', CURRENT_TIMESTAMP(6)),
    (2, 'FUNDING', 'ORBIT_SEED', 'ARJUN_OPENING', 'Initial OrbitPay customer opening credit', CURRENT_TIMESTAMP(6));

INSERT INTO ledger_entries (ledger_transaction_id, account_id, direction, amount_minor, created_at)
VALUES
    (1, 1, 'DEBIT', 2500000, CURRENT_TIMESTAMP(6)),
    (1, 3, 'CREDIT', 2500000, CURRENT_TIMESTAMP(6)),
    (2, 1, 'DEBIT', 1000000, CURRENT_TIMESTAMP(6)),
    (2, 5, 'CREDIT', 1000000, CURRENT_TIMESTAMP(6));

-- Default Approved Bank & Approved Customer Bank Accounts
INSERT INTO banks (id, manager_user_id, bank_name, organization_email, address, location_image_proof, status, form_schema_json, created_at, updated_at)
VALUES (
    1,
    3,
    'Orbit National Bank',
    'support@orbitnational.local',
    'MG Road Financial District, Bengaluru',
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="120" height="60" fill="%231d1d1f"/><text x="12" y="36" fill="white" font-size="14">ORBIT BANK</text></svg>',
    'APPROVED',
    '[{"name":"full_name","label":"Full Name","type":"text","required":true},{"name":"mobile_number","label":"Mobile Number","type":"tel","required":true}]',
    CURRENT_TIMESTAMP(6),
    CURRENT_TIMESTAMP(6)
);

INSERT INTO bank_account_requests (bank_id, customer_user_id, form_data_json, status, account_number, linked_account_id, reviewed_at, created_at)
VALUES
    (1, 2, '{"full_name":"Demo Merchant","mobile_number":"9876543210"}', 'APPROVED', 'ORBIT0100001', 3, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6)),
    (1, 4, '{"full_name":"Arjun Mehta","mobile_number":"9123456780"}', 'APPROVED', 'ORBIT0100002', 5, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6));
