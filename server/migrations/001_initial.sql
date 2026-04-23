-- Cashflow — initial schema

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO settings (key, value) VALUES
  ('starting_balance',  '0'),
  ('cushion_threshold', '500')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS transactions (
  id          SERIAL PRIMARY KEY,
  label       TEXT         NOT NULL,
  type        TEXT         NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  frequency   TEXT         NOT NULL CHECK (frequency IN (
                'once', 'biweekly', 'monthly',
                'quarterly', 'semiannually', 'annually'
              )),
  start_date  DATE         NOT NULL,
  end_date    DATE,
  note        TEXT,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS installment_plans (
  id               SERIAL PRIMARY KEY,
  label            TEXT          NOT NULL,
  total_amount     NUMERIC(12,2) NOT NULL CHECK (total_amount > 0),
  num_installments INT           NOT NULL CHECK (num_installments >= 2),
  interval         TEXT          NOT NULL CHECK (interval IN ('weekly', 'biweekly', 'monthly')),
  start_date       DATE          NOT NULL,
  note             TEXT,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txn_start  ON transactions (start_date);
CREATE INDEX IF NOT EXISTS idx_inst_start ON installment_plans (start_date);
