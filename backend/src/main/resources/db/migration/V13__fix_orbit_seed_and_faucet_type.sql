-- Ensure legacy FAUCET_CREDIT rows and Orbit Payments demo seeds are present on existing DBs
UPDATE ledger_transactions
SET type = 'FUNDING'
WHERE type = 'FAUCET_CREDIT';

UPDATE users
SET phone_number = '9876543210'
WHERE email = 'demo@genpay.com'
  AND (phone_number IS NULL OR phone_number = '');

ALTER TABLE ledger_transactions ALTER COLUMN id RESTART WITH 200;

INSERT INTO users (email, password_hash, display_name, payment_id, phone_number, pin_hash, pin_failed_attempts, pin_locked_until, role, status, created_at)
SELECT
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
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'arjun@orbitpay.com');

INSERT INTO accounts (user_id, type, currency, balance_minor, status, per_txn_limit_minor, daily_limit_minor, version, created_at)
SELECT
    u.id,
    'USER_WALLET',
    'INR',
    1000000,
    'ACTIVE',
    5000000,
    10000000,
    0,
    CURRENT_TIMESTAMP
FROM users u
WHERE u.email = 'arjun@orbitpay.com'
  AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = u.id);

UPDATE accounts
SET balance_minor = balance_minor - 1000000
WHERE id = 1
  AND EXISTS (
      SELECT 1 FROM users u
      JOIN accounts a ON a.user_id = u.id
      WHERE u.email = 'arjun@orbitpay.com'
  )
  AND NOT EXISTS (
      SELECT 1 FROM ledger_transactions WHERE reference_type = 'ORBIT_SEED' AND reference_id = 'ARJUN_OPENING'
  );

INSERT INTO ledger_transactions (type, reference_type, reference_id, description, created_at)
SELECT 'FUNDING', 'ORBIT_SEED', 'ARJUN_OPENING', 'Initial OrbitPay customer opening credit', CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM users WHERE email = 'arjun@orbitpay.com')
  AND NOT EXISTS (SELECT 1 FROM ledger_transactions WHERE reference_type = 'ORBIT_SEED' AND reference_id = 'ARJUN_OPENING');

INSERT INTO ledger_entries (ledger_transaction_id, account_id, direction, amount_minor, created_at)
SELECT lt.id, 1, 'DEBIT', 1000000, CURRENT_TIMESTAMP
FROM ledger_transactions lt
WHERE lt.reference_type = 'ORBIT_SEED'
  AND lt.reference_id = 'ARJUN_OPENING'
  AND NOT EXISTS (
      SELECT 1 FROM ledger_entries le WHERE le.ledger_transaction_id = lt.id AND le.direction = 'DEBIT'
  );

INSERT INTO ledger_entries (ledger_transaction_id, account_id, direction, amount_minor, created_at)
SELECT lt.id, a.id, 'CREDIT', 1000000, CURRENT_TIMESTAMP
FROM ledger_transactions lt
JOIN users u ON u.email = 'arjun@orbitpay.com'
JOIN accounts a ON a.user_id = u.id
WHERE lt.reference_type = 'ORBIT_SEED'
  AND lt.reference_id = 'ARJUN_OPENING'
  AND NOT EXISTS (
      SELECT 1 FROM ledger_entries le WHERE le.ledger_transaction_id = lt.id AND le.direction = 'CREDIT'
  );

INSERT INTO banks (manager_user_id, bank_name, organization_email, address, location_image_proof, status, form_schema_json, created_at, updated_at)
SELECT
    u.id,
    'Orbit National Bank',
    'support@orbitnational.local',
    'MG Road Financial District, Bengaluru',
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="120" height="60" fill="%231d1d1f"/><text x="12" y="36" fill="white" font-size="14">ORBIT BANK</text></svg>',
    'APPROVED',
    '[{"name":"full_name","label":"Full Name","type":"text","required":true},{"name":"mobile_number","label":"Mobile Number","type":"tel","required":true}]',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM users u
WHERE u.email = 'bank@genpay.local'
  AND NOT EXISTS (SELECT 1 FROM banks b WHERE b.manager_user_id = u.id);

INSERT INTO bank_account_requests (bank_id, customer_user_id, form_data_json, status, account_number, linked_account_id, reviewed_at, created_at)
SELECT
    b.id,
    u.id,
    '{"full_name":"Demo Merchant","mobile_number":"9876543210"}',
    'APPROVED',
    'ORBIT0100001',
    a.id,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM users u
JOIN accounts a ON a.user_id = u.id
JOIN banks b ON b.status = 'APPROVED'
WHERE u.email = 'demo@genpay.com'
  AND b.id = (SELECT MIN(b2.id) FROM banks b2 WHERE b2.status = 'APPROVED')
  AND NOT EXISTS (
      SELECT 1 FROM bank_account_requests bar WHERE bar.customer_user_id = u.id AND bar.status = 'APPROVED'
  );

INSERT INTO bank_account_requests (bank_id, customer_user_id, form_data_json, status, account_number, linked_account_id, reviewed_at, created_at)
SELECT
    b.id,
    u.id,
    '{"full_name":"Arjun Mehta","mobile_number":"9123456780"}',
    'APPROVED',
    'ORBIT0100002',
    a.id,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM users u
JOIN accounts a ON a.user_id = u.id
JOIN banks b ON b.status = 'APPROVED'
WHERE u.email = 'arjun@orbitpay.com'
  AND b.id = (SELECT MIN(b2.id) FROM banks b2 WHERE b2.status = 'APPROVED')
  AND NOT EXISTS (
      SELECT 1 FROM bank_account_requests bar WHERE bar.customer_user_id = u.id AND bar.status = 'APPROVED'
  );
