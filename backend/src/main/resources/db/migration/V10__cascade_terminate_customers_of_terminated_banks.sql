-- Ensure any customer linked to an already-terminated bank is also terminated
UPDATE users u
SET status = 'TERMINATED'
WHERE u.role = 'CUSTOMER'
  AND u.status <> 'TERMINATED'
  AND u.id IN (
      SELECT DISTINCT up.user_id
      FROM upi_profiles up
      JOIN banks b ON b.id = up.bank_id
      WHERE b.status = 'TERMINATED'
      UNION
      SELECT DISTINCT bar.customer_user_id
      FROM bank_account_requests bar
      JOIN banks b ON b.id = bar.bank_id
      WHERE bar.status = 'APPROVED' AND b.status = 'TERMINATED'
  );

UPDATE accounts a
SET status = 'CLOSED',
    freeze_type = 'TERMINATED',
    freeze_reason = COALESCE(a.freeze_reason, 'Parent institution terminated by Super Admin')
WHERE a.user_id IN (SELECT id FROM users WHERE role = 'CUSTOMER' AND status = 'TERMINATED')
  AND a.status <> 'CLOSED';

UPDATE upi_profiles up
SET active = FALSE
WHERE up.user_id IN (SELECT id FROM users WHERE role = 'CUSTOMER' AND status = 'TERMINATED')
  AND up.active = TRUE;
