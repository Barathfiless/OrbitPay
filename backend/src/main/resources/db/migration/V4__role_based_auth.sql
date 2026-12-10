-- ============================================================================
-- Flyway Migration V4: Role-Based Auth (CUSTOMER, BANK_MANAGEMENT, ADMIN)
-- ============================================================================

-- 1. Migrate legacy USER role to CUSTOMER
UPDATE users SET role = 'CUSTOMER' WHERE role = 'USER';

-- 2. Update default role on users table
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'CUSTOMER';

-- 3. Advance identity sequences past seeded/existing rows before inserting
ALTER TABLE users ALTER COLUMN id RESTART WITH 100;
ALTER TABLE accounts ALTER COLUMN id RESTART WITH 100;

-- 4. Seed Bank Management User (Email: bank@genpay.local / Password: Admin@12345 / PIN: 1234)
INSERT INTO users (email, password_hash, display_name, payment_id, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
SELECT
    'bank@genpay.local',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'GenPay Bank Manager',
    'bank@genpay',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'BANK_MANAGEMENT',
    'ACTIVE',
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'bank@genpay.local');

-- 5. Create Wallet Account for Bank Management User
INSERT INTO accounts (user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
SELECT
    u.id,
    'USER_WALLET',
    'INR',
    0,
    'ACTIVE',
    100000000,
    500000000,
    0,
    CURRENT_TIMESTAMP
FROM users u
WHERE u.email = 'bank@genpay.local'
  AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = u.id);
