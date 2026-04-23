CREATE TABLE IF NOT EXISTS plaid_accounts (
    id SERIAL PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES plaid_items(item_id) ON DELETE CASCADE,
    account_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    mask TEXT,
    official_name TEXT,
    type TEXT NOT NULL,
    subtype TEXT,
    current_balance NUMERIC(12, 2),
    available_balance NUMERIC(12, 2),
    iso_currency_code TEXT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
