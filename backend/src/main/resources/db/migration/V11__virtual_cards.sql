CREATE TABLE IF NOT EXISTS virtual_cards (
    id BIGSERIAL PRIMARY KEY,
    bank_id BIGINT NOT NULL REFERENCES banks(id) ON DELETE CASCADE,
    bank_account_request_id BIGINT NOT NULL UNIQUE REFERENCES bank_account_requests(id) ON DELETE CASCADE,
    customer_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_number VARCHAR(32) NOT NULL,
    card_number VARCHAR(19) NOT NULL UNIQUE,
    card_holder_name VARCHAR(120) NOT NULL,
    expiry_month VARCHAR(2) NOT NULL,
    expiry_year VARCHAR(4) NOT NULL,
    cvv VARCHAR(4) NOT NULL,
    network VARCHAR(24) NOT NULL DEFAULT 'RUPAY',
    status VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
