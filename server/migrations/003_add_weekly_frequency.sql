ALTER TABLE transactions DROP CONSTRAINT transactions_frequency_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_frequency_check CHECK (frequency IN ('once', 'weekly', 'biweekly', 'monthly', 'quarterly', 'semiannually', 'annually'));
