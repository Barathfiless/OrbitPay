-- ============================================================================
-- Flyway Migration V2: System Accounts and Initial Admin Seed
-- ============================================================================

-- 1. System Account: Sandbox Central Funding Account (ID 1)
-- Represents the source/sink of all sandbox test money issued.
-- May go negative as test funds are credited into user accounts.
-- System invariant: Sum of all accounts (including this) == 0.
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (1, NULL, 'SANDBOX_FUNDING', 'INR', 0, 'ACTIVE', 1000000000, 1000000000, 0, CURRENT_TIMESTAMP);

-- 2. Seed Default Administrator User (ID 1)
-- Email: admin@genpay.local
-- Password: Admin@12345
-- PIN: 1234
-- Payment ID: admin@genpay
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
    CURRENT_TIMESTAMP
);

-- 3. Administrator Personal Wallet Account (ID 2)
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (2, 1, 'USER_WALLET', 'INR', 0, 'ACTIVE', 100000000, 500000000, 0, CURRENT_TIMESTAMP);

