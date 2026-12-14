-- ============================================================================
-- Flyway Migration V14: Remove all mock/demo/seed user & bank accounts
-- Preserves the system SANDBOX_FUNDING account (id = 1, user_id IS NULL)
-- required for double-entry ledger accounting, and preserves any real accounts
-- created through registration.
-- ============================================================================

-- 1. Remove SMS messages & sessions belonging to seeded demo users
DELETE FROM orbit_sms_messages
WHERE session_id IN (
    SELECT id FROM orbit_sms_sessions
    WHERE user_id IN (
        SELECT id FROM users
        WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
);

DELETE FROM orbit_sms_sessions
WHERE user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

-- 2. Remove virtual cards linked to seeded demo users or seeded bank
DELETE FROM virtual_cards
WHERE customer_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
)
OR bank_id IN (
    SELECT id FROM banks WHERE organization_email = 'support@orbitnational.local'
);

-- 3. Remove UPI chats & profiles for seeded demo users
DELETE FROM upi_chat_messages
WHERE sender_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
)
OR recipient_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

DELETE FROM upi_profiles
WHERE user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

-- 4. Remove internal mails involving seeded demo users
DELETE FROM portal_emails
WHERE sender_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
)
OR recipient_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

-- 5. Remove notifications and audit logs for seeded demo users
DELETE FROM notifications
WHERE user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

DELETE FROM audit_log
WHERE actor_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

-- 6. Remove seeded bank account requests & seeded demo bank
DELETE FROM bank_account_requests
WHERE customer_user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
)
OR bank_id IN (
    SELECT id FROM banks WHERE organization_email = 'support@orbitnational.local'
);

DELETE FROM banks
WHERE organization_email = 'support@orbitnational.local'
   OR manager_user_id IN (
       SELECT id FROM users WHERE email IN ('bank@genpay.local', 'admin@genpay.local')
   );

-- 7. Remove money requests, transfers, idempotency records & seeded ledger entries for demo accounts
DELETE FROM money_requests
WHERE requester_account_id IN (
    SELECT id FROM accounts WHERE user_id IN (
        SELECT id FROM users WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
)
OR payer_account_id IN (
    SELECT id FROM accounts WHERE user_id IN (
        SELECT id FROM users WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
);

DELETE FROM transfers
WHERE sender_account_id IN (
    SELECT id FROM accounts WHERE user_id IN (
        SELECT id FROM users WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
)
OR receiver_account_id IN (
    SELECT id FROM accounts WHERE user_id IN (
        SELECT id FROM users WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
);

DELETE FROM idempotency_records
WHERE user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

DELETE FROM ledger_entries
WHERE account_id IN (
    SELECT id FROM accounts WHERE user_id IN (
        SELECT id FROM users WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
    )
)
OR ledger_transaction_id IN (
    SELECT id FROM ledger_transactions
    WHERE reference_type = 'ORBIT_SEED'
       OR description = 'Initial Demo Merchant sandbox wallet credit'
);

DELETE FROM ledger_transactions
WHERE reference_type = 'ORBIT_SEED'
   OR description = 'Initial Demo Merchant sandbox wallet credit';

-- 8. Remove wallet accounts of seeded demo users (keeps SANDBOX_FUNDING id=1)
DELETE FROM accounts
WHERE user_id IN (
    SELECT id FROM users
    WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local')
);

-- 9. Finally remove the seeded mock/demo users
DELETE FROM users
WHERE email IN ('demo@genpay.com', 'arjun@orbitpay.com', 'bank@genpay.local', 'admin@genpay.local');
