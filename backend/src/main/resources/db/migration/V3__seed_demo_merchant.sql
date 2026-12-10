-- ============================================================================
-- Flyway Migration V3: Seed Demo Merchant User
-- ============================================================================

-- 1. Demo Merchant User (ID 2)
-- Email: demo@genpay.com
-- Password: Admin@12345
-- PIN: 1234
INSERT INTO users (id, email, password_hash, display_name, payment_id, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
VALUES (
    2,
    'demo@genpay.com',
    '$2a$10$p1/3yZcb2H7dm1YvAfgZVOWwIuT3oW7JQUd8JfNcMdQU1XkjsTrzm',
    'Demo Merchant',
    'demo@genpay',
    '$2a$10$dTlil.nY1iSuIbUARTdYVeScCVrS0Gzt21OkYfvETFmofAJHA701K',
    0,
    NULL,
    'USER',
    'ACTIVE',
    CURRENT_TIMESTAMP
);

-- 2. Demo Merchant Wallet Account (ID 3)
INSERT INTO accounts (id, user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
VALUES (3, 2, 'USER_WALLET', 'INR', 2500000, 'ACTIVE', 5000000, 10000000, 0, CURRENT_TIMESTAMP);

-- 3. Maintain system ledger invariant: debit sandbox central funding account
UPDATE accounts SET balance_minor = balance_minor - 2500000 WHERE id = 1;

-- 4. Record ledger transaction & double-entry lines
INSERT INTO ledger_transactions (id, type, reference_type, reference_id, description, created_at)
VALUES (1, 'FAUCET_CREDIT', 'ACCOUNT', '3', 'Initial Demo Merchant sandbox wallet credit', CURRENT_TIMESTAMP);

INSERT INTO ledger_entries (ledger_transaction_id, account_id, direction, amount_minor, created_at)
VALUES (1, 1, 'DEBIT', 2500000, CURRENT_TIMESTAMP);

INSERT INTO ledger_entries (ledger_transaction_id, account_id, direction, amount_minor, created_at)
VALUES (1, 3, 'CREDIT', 2500000, CURRENT_TIMESTAMP);

