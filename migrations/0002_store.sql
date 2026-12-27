CREATE TABLE ingredient (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT NOT NULL,
  stock REAL NOT NULL DEFAULT 0, unit_cost REAL NOT NULL DEFAULT 0,
  low_threshold REAL NOT NULL DEFAULT 0
);
CREATE TABLE product (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, sizes TEXT NOT NULL
);
CREATE TABLE addon (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  prices TEXT NOT NULL, recipe TEXT NOT NULL
);
CREATE TABLE promo (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  buy_qty INTEGER NOT NULL, free_qty INTEGER NOT NULL, free_product_id TEXT NOT NULL,
  free_size TEXT NOT NULL, qualifying TEXT NOT NULL
);
CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sale (
  id TEXT PRIMARY KEY, number TEXT NOT NULL, created_at INTEGER NOT NULL,
  cashier_id TEXT NOT NULL, cashier_name TEXT NOT NULL,
  channel TEXT NOT NULL, payment TEXT NOT NULL,
  subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, total INTEGER NOT NULL,
  commission INTEGER NOT NULL, cogs INTEGER NOT NULL, cups INTEGER NOT NULL,
  cash_received INTEGER, promo_name TEXT,
  voided_at INTEGER, voided_by TEXT, void_reason TEXT
);
CREATE INDEX sale_created ON sale (created_at);
CREATE TABLE sale_line (
  id TEXT PRIMARY KEY, sale_id TEXT NOT NULL REFERENCES sale (id), position INTEGER NOT NULL,
  product_id TEXT NOT NULL, product_name TEXT NOT NULL, size TEXT NOT NULL,
  sugar TEXT NOT NULL, ice TEXT NOT NULL, addons TEXT NOT NULL,
  quantity INTEGER NOT NULL, unit_price INTEGER NOT NULL,
  discount INTEGER NOT NULL, total INTEGER NOT NULL
);
CREATE INDEX sale_line_sale ON sale_line (sale_id);
CREATE TABLE stock_movement (
  id TEXT PRIMARY KEY, ingredient_id TEXT NOT NULL, quantity REAL NOT NULL,
  kind TEXT NOT NULL, sale_id TEXT, note TEXT, cost INTEGER,
  actor TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX stock_movement_sale ON stock_movement (sale_id);
CREATE INDEX stock_movement_created ON stock_movement (created_at);
CREATE TABLE expense (
  id TEXT PRIMARY KEY, spent_at INTEGER NOT NULL, category TEXT NOT NULL,
  note TEXT NOT NULL, amount INTEGER NOT NULL, actor TEXT NOT NULL
);
CREATE INDEX expense_spent ON expense (spent_at);
