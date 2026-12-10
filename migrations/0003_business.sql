-- VY E-Services 0003: customers, payments, cash book, staff, leads, reminders, activity log
-- Safe to run more than once (new tables only, CREATE ... IF NOT EXISTS, INSERT OR IGNORE / NOT EXISTS).
--   Local:  npm run migrate3:local
--   Live:   npm run migrate3:remote

-- Customers (one row per mobile number). Bills keep their own copy of name/mobile, linked by mobile.
CREATE TABLE IF NOT EXISTS customers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  mobile     TEXT NOT NULL UNIQUE,
  address    TEXT,                                  -- address / village
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
-- Backfill from existing bills: newest name/address per mobile
INSERT OR IGNORE INTO customers (name, mobile, address, created_at, updated_at)
SELECT b.customer_name, b.mobile, b.address, b.created_at, b.updated_at FROM bills b
 WHERE length(b.mobile) = 10 AND b.id = (SELECT MAX(id) FROM bills b2 WHERE b2.mobile = b.mobile);

-- Payments against a bill. bills.paid / bills.pay_status stay as a cached total of these rows.
CREATE TABLE IF NOT EXISTS payments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id    INTEGER NOT NULL,
  amount     REAL NOT NULL,                         -- negative only for corrections
  mode       TEXT NOT NULL DEFAULT 'UPI',           -- UPI | Cash | Bank
  pay_date   TEXT NOT NULL,                         -- YYYY-MM-DD
  note       TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_bill ON payments(bill_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(pay_date);
-- Backfill: one opening payment per old bill that already had money paid (totals stay exactly the same)
INSERT INTO payments (bill_id, amount, mode, pay_date, note, created_by)
SELECT id, paid, COALESCE(payment_mode, 'UPI'), bill_date, 'opening', 'migration' FROM bills
 WHERE paid > 0 AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.bill_id = bills.id);

-- Optional "finish work by" date per bill (to-do list)
CREATE TABLE IF NOT EXISTS work_due (
  bill_id  INTEGER PRIMARY KEY,
  due_date TEXT NOT NULL
);

-- Daily cash book
CREATE TABLE IF NOT EXISTS cash_entries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_date TEXT NOT NULL,
  kind       TEXT NOT NULL,                         -- in | out
  amount     REAL NOT NULL,
  category   TEXT,
  note       TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_cash_date ON cash_entries(entry_date);
CREATE TABLE IF NOT EXISTS cash_days (
  day         TEXT PRIMARY KEY,                     -- YYYY-MM-DD, closed day snapshot
  earn        REAL NOT NULL DEFAULT 0,              -- service charge + other - discount of that day's bills
  income      REAL NOT NULL DEFAULT 0,              -- manual income entries
  expense     REAL NOT NULL DEFAULT 0,
  collected   REAL NOT NULL DEFAULT 0,              -- all payments received that day
  net         REAL NOT NULL DEFAULT 0,              -- earn + income - expense
  note        TEXT,
  closed_by   TEXT,
  closed_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Staff users (admin creates / disables them). PIN is stored as PBKDF2 hash + salt.
CREATE TABLE IF NOT EXISTS staff (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  username   TEXT NOT NULL UNIQUE,
  pin_hash   TEXT NOT NULL,
  salt       TEXT NOT NULL,
  pin_ver    INTEGER NOT NULL DEFAULT 0,            -- bumped on PIN change: old sessions stop working
  active     INTEGER NOT NULL DEFAULT 1,
  last_login TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Call-back requests from the website
CREATE TABLE IF NOT EXISTS leads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  mobile     TEXT NOT NULL,
  service    TEXT,
  message    TEXT,
  lang       TEXT,
  status     TEXT NOT NULL DEFAULT 'new',           -- new | called | done
  ip_hash    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status, id);
CREATE INDEX IF NOT EXISTS idx_leads_ip ON leads(ip_hash, created_at);

-- Reminders (e.g. "call Ramesh before the last date")
CREATE TABLE IF NOT EXISTS reminders (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  mobile     TEXT,
  title      TEXT NOT NULL,
  due_date   TEXT NOT NULL,
  note       TEXT,
  done       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(done, due_date);

-- Document checklist per service (3 languages, one document per line)
CREATE TABLE IF NOT EXISTS service_docs (
  service_key TEXT PRIMARY KEY,
  docs_mr     TEXT,
  docs_hi     TEXT,
  docs_en     TEXT
);

-- Activity log
CREATE TABLE IF NOT EXISTS activity (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  at        TEXT NOT NULL DEFAULT (datetime('now')),
  actor     TEXT NOT NULL,
  role      TEXT,
  action    TEXT NOT NULL,                          -- create | update | delete | login | restore ...
  entity    TEXT,
  entity_id TEXT,
  detail    TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_at ON activity(at);
