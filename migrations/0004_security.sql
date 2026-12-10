-- 0004: login lockout + private key/value store (2FA secret etc.). Safe to run many times.
-- Run: npm run migrate4:local  (and later npm run migrate4:remote)

-- Failed logins per (hashed IP + username) and per hashed IP. 5 failures for one user / 20 for one IP → locked 15 min.
CREATE TABLE IF NOT EXISTS login_fails (
  k TEXT PRIMARY KEY,                       -- 'u:<iphash>:<username>' or 'i:<iphash>'
  fails INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL,                -- unix seconds of the first failure in the current window
  locked_until INTEGER NOT NULL DEFAULT 0   -- unix seconds
);

-- Private values that must never reach any public API or the normal settings screen (TOTP secret, Telegram chat id…)
CREATE TABLE IF NOT EXISTS secure_kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);
