-- Money in and out that is neither a Sale nor an Expense.
CREATE TABLE cash_entry (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  category TEXT NOT NULL,
  note TEXT NOT NULL,
  amount INTEGER NOT NULL,
  actor TEXT NOT NULL
);
CREATE INDEX cash_entry_at ON cash_entry (at);
-- Expenses are now either OPEX or CAPEX.
UPDATE expense SET category = 'OPEX' WHERE category NOT IN ('OPEX', 'CAPEX');
