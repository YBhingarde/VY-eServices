-- VY E-Services: Cloudflare D1 database (full schema for a NEW database)
-- Run: npm run db:remote   (existing databases: run the files in migrations/ instead, see README)

-- Recruitments / schemes / admissions (cards + banners shown on the website)
CREATE TABLE IF NOT EXISTS bharti (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  category      TEXT NOT NULL DEFAULT 'bharti',   -- bharti | admission | yojana | certificate
  title_mr      TEXT NOT NULL,
  title_hi      TEXT,
  title_en      TEXT,
  subtitle      TEXT,                              -- उदा. "(Staff Nurse)"
  posts         TEXT,                              -- जागा, उदा. "3911"
  last_date     TEXT,                              -- YYYY-MM-DD
  fee_note      TEXT,                              -- उदा. "शासकीय फी: ₹1000"
  docs_mr       TEXT,                              -- एका ओळीत एक कागदपत्र
  docs_hi       TEXT,
  docs_en       TEXT,
  official_link TEXT,
  image         TEXT,                              -- optional: images/banners/xyz.jpg
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Services and their default charges (auto-filled when creating a bill)
CREATE TABLE IF NOT EXISTS services (
  key            TEXT PRIMARY KEY,
  name_mr        TEXT NOT NULL,
  name_hi        TEXT,
  name_en        TEXT,
  govt_fee       REAL NOT NULL DEFAULT 0,
  service_charge REAL NOT NULL DEFAULT 0,
  sort           INTEGER NOT NULL DEFAULT 0,
  icon           TEXT DEFAULT 'ti-file-text',
  color          TEXT DEFAULT '#FF7A00,#FF4D00',
  show_web       INTEGER NOT NULL DEFAULT 1,
  show_price     INTEGER NOT NULL DEFAULT 0,
  desc_mr        TEXT,
  desc_hi        TEXT,
  desc_en        TEXT
);

-- Bills / receipts + work status (this is also the order register)
CREATE TABLE IF NOT EXISTS bills (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_no     TEXT UNIQUE,
  bill_date      TEXT NOT NULL,                    -- YYYY-MM-DD
  customer_name  TEXT NOT NULL,
  mobile         TEXT NOT NULL,
  address        TEXT,
  service_key    TEXT,
  service_name   TEXT NOT NULL,
  ref_no         TEXT,                             -- सरकारी Application / Ack No.
  govt_fee       REAL NOT NULL DEFAULT 0,
  service_charge REAL NOT NULL DEFAULT 0,
  other_charge   REAL NOT NULL DEFAULT 0,
  other_label    TEXT,
  discount       REAL NOT NULL DEFAULT 0,
  total          REAL NOT NULL DEFAULT 0,
  paid           REAL NOT NULL DEFAULT 0,
  payment_mode   TEXT DEFAULT 'UPI',               -- UPI | Cash | Bank
  pay_status     TEXT NOT NULL DEFAULT 'pending',  -- paid | partial | pending
  work_status    TEXT NOT NULL DEFAULT 'received', -- received | in_progress | done
  note           TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bills_date   ON bills(bill_date);
CREATE INDEX IF NOT EXISTS idx_bills_mobile ON bills(mobile);
CREATE INDEX IF NOT EXISTS idx_bharti_active ON bharti(active, last_date);

-- Initial services (charges set to 0, update them in Admin > Price List)
INSERT OR IGNORE INTO services (key, name_mr, name_hi, name_en, sort) VALUES
 ('bharti',    'भरती ऑनलाईन अर्ज',            'भर्ती ऑनलाइन आवेदन',            'Recruitment Online Form', 1),
 ('pan',       'पॅन कार्ड',                    'पैन कार्ड',                      'PAN Card', 2),
 ('udyam',     'उद्योग नोंदणी (Udyam)',         'उद्यम पंजीकरण',                  'Udyam Registration', 3),
 ('admission', 'कॉलेज प्रवेश फॉर्म',            'कॉलेज प्रवेश फॉर्म',              'College Admission Form', 4),
 ('project',   'कॉलेज प्रोजेक्ट आणि रिपोर्ट्स',  'कॉलेज प्रोजेक्ट और रिपोर्ट्स',    'College Project & Reports', 5),
 ('dl',        'ड्रायव्हिंग लायसन्स',            'ड्राइविंग लाइसेंस',               'Driving Licence', 6),
 ('pf',        'पीएफ (भविष्य निर्वाह निधी)',     'पीएफ (भविष्य निधि)',               'PF (Provident Fund)', 7),
 ('dsc',       'डिजिटल सही (DSC)',              'डिजिटल सिग्नेचर (DSC)',            'Digital Signature (DSC)', 8),
 ('website',   'वेबसाईट डेव्हलपमेंट',            'वेबसाइट डेवलपमेंट',               'Website Development', 9),
 ('recharge',  'मोबाईल रिचार्ज आणि बिल पेमेंट',   'मोबाइल रिचार्ज और बिल पेमेंट',     'Mobile Recharge & Bill Payment', 10),
 ('other',     'इतर ऑनलाईन सेवा',               'अन्य ऑनलाइन सेवाएँ',               'Other Online Services', 11);

-- First recruitment (sample)
INSERT INTO bharti (category, title_mr, title_hi, title_en, subtitle, posts, last_date, docs_mr, docs_hi, docs_en, image)
SELECT 'bharti',
 'DMER अधिपरिचारिका भरती 2026', 'DMER स्टाफ नर्स भर्ती 2026', 'DMER Staff Nurse Recruitment 2026',
 '(Staff Nurse)', '3911', '2026-11-27',
 'आधार कार्ड
पासपोर्ट साईझ फोटो
सही (Signature)
10वी / 12वी गुणपत्रक
GNM / B.Sc नर्सिंग प्रमाणपत्र
महाराष्ट्र नर्सिंग कौन्सिल नोंदणी
अधिवास प्रमाणपत्र (Domicile)
जात प्रमाणपत्र व वैधता (लागू असल्यास)
नॉन-क्रिमीलेयर (लागू असल्यास)
ई-मेल आणि मोबाईल नंबर',
 'आधार कार्ड
पासपोर्ट साइज फोटो
हस्ताक्षर (Signature)
10वीं / 12वीं अंकपत्र
GNM / B.Sc नर्सिंग प्रमाणपत्र
महाराष्ट्र नर्सिंग काउंसिल पंजीकरण
अधिवास प्रमाणपत्र (Domicile)
जाति प्रमाणपत्र व वैधता (यदि लागू हो)
नॉन-क्रीमीलेयर (यदि लागू हो)
ई-मेल और मोबाइल नंबर',
 'Aadhaar Card
Passport size photo
Signature
10th / 12th marksheet
GNM / B.Sc Nursing certificate
Maharashtra Nursing Council registration
Domicile certificate
Caste certificate & validity (if applicable)
Non-creamy layer (if applicable)
Email and mobile number',
 'images/banners/dmer-staff-nurse-2026.jpg'
WHERE NOT EXISTS (SELECT 1 FROM bharti);

-- Service icons and colours
UPDATE services SET icon = 'ti-briefcase', color = '#FF7A00,#FF4D00' WHERE key = 'bharti';
UPDATE services SET icon = 'ti-id', color = '#163C8C,#0A2463' WHERE key = 'pan';
UPDATE services SET icon = 'ti-building-factory-2', color = '#12A150,#0B7A3B' WHERE key = 'udyam';
UPDATE services SET icon = 'ti-school', color = '#6D4AFF,#4A2BD6' WHERE key = 'admission';
UPDATE services SET icon = 'ti-chart-bar', color = '#FF7A00,#E85D00' WHERE key = 'project';
UPDATE services SET icon = 'ti-car', color = '#1E6BFF,#0A4BD6' WHERE key = 'dl';
UPDATE services SET icon = 'ti-users', color = '#FF8A3D,#F26A00' WHERE key = 'pf';
UPDATE services SET icon = 'ti-signature', color = '#5B3FD9,#3E25B0' WHERE key = 'dsc';
UPDATE services SET icon = 'ti-code', color = '#0E9F6E,#047857' WHERE key = 'website';
UPDATE services SET icon = 'ti-device-mobile', color = '#2563EB,#1D4ED8' WHERE key = 'recharge';
UPDATE services SET icon = 'ti-dots', color = '#FF7A00,#FF4D00' WHERE key = 'other';
UPDATE services SET name_mr = 'कॉलेज प्रवेश फॉर्म (11वी, CAP, CET)', name_hi = 'कॉलेज प्रवेश फॉर्म (11वीं, CAP, CET)', name_en = 'College Admission (11th, CAP, CET)' WHERE key = 'admission' AND name_mr = 'कॉलेज प्रवेश फॉर्म';

-- Site settings (editable from Admin > Settings)
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);
INSERT OR IGNORE INTO settings (key, value) VALUES
 ('phone', '9325099752'), ('whatsapp', '919325099752'), ('email', 'yashbhingarde3@gmail.com'),
 ('upi_id', ''), ('google_review_link', ''), ('work_start', '9'), ('work_end', '21'),
 ('announce_mr', ''), ('announce_hi', ''), ('announce_en', ''),
 ('popup_on', '1'), ('reviews_auto', '1');

-- FAQs shown on the website
CREATE TABLE IF NOT EXISTS faqs (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  q_mr   TEXT NOT NULL, a_mr TEXT NOT NULL,
  q_hi   TEXT, a_hi TEXT,
  q_en   TEXT, a_en TEXT,
  sort   INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
INSERT INTO faqs (q_mr, a_mr, q_hi, a_hi, q_en, a_en, sort)
SELECT * FROM (
  SELECT 'मला दुकानात यावे लागेल का?', 'नाही. सर्व काम ऑनलाईन होते. कागदपत्रे WhatsApp वर पाठवा.', 'क्या मुझे दुकान आना होगा?', 'नहीं. सारा काम ऑनलाइन होता है. दस्तावेज़ WhatsApp पर भेजें.', 'Do I need to visit a shop?', 'No. Everything is online. Send your documents on WhatsApp.', 1
  UNION ALL SELECT 'फी किती लागेल?', 'शासकीय फी (असल्यास) आणि आमचे सेवा शुल्क वेगवेगळे पावतीवर दाखवले जाते. कोणतेही लपलेले शुल्क नाही.', 'फीस कितनी लगेगी?', 'सरकारी फीस (यदि हो) और हमारा सेवा शुल्क रसीद पर अलग-अलग दिखाया जाता है. कोई छिपा शुल्क नहीं.', 'How much will it cost?', 'Government fee (if any) and our service charge are shown separately on the receipt. No hidden charges.', 2
  UNION ALL SELECT 'माझी कागदपत्रे सुरक्षित आहेत का?', 'हो. कागदपत्रे फक्त तुमच्या कामासाठी वापरली जातात आणि वेबसाईटवर साठवली जात नाहीत.', 'क्या मेरे दस्तावेज़ सुरक्षित हैं?', 'हाँ. दस्तावेज़ सिर्फ़ आपके काम के लिए उपयोग होते हैं और वेबसाइट पर सेव नहीं होते.', 'Are my documents safe?', 'Yes. Documents are used only for your work and are not stored on the website.', 3
  UNION ALL SELECT 'पेमेंट कसे करायचे?', 'UPI, Google Pay, PhonePe किंवा कॅश.', 'भुगतान कैसे करें?', 'UPI, Google Pay, PhonePe या कैश.', 'How do I pay?', 'UPI, Google Pay, PhonePe or cash.', 4
) WHERE NOT EXISTS (SELECT 1 FROM faqs);

-- Customer reviews (from the tools page and the website)
CREATE TABLE IF NOT EXISTS reviews (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  rating     INTEGER NOT NULL,
  comment    TEXT,
  tool       TEXT,
  lang       TEXT,
  status     TEXT NOT NULL DEFAULT 'approved',  -- approved | pending | hidden
  ip_hash    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status, id);
CREATE INDEX IF NOT EXISTS idx_reviews_ip ON reviews(ip_hash, created_at);

-- Images uploaded from the admin panel (banners etc.), stored as base64
CREATE TABLE IF NOT EXISTS media (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  mime       TEXT NOT NULL,
  data       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ===== Business tables (same as migrations/0003_business.sql) =====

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

-- ===== 0004: security =====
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

-- ===== Website growth (same as migrations/0005_growth.sql) =====
-- Yojana (schemes) and blog articles, 3 languages, each gets an SEO page /yojana/<id>-<slug> or /blog/<id>-<slug>
CREATE TABLE IF NOT EXISTS posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  kind          TEXT NOT NULL DEFAULT 'blog',      -- yojana | blog
  slug          TEXT,                              -- latin words for the URL (auto from the English title)
  title_mr      TEXT NOT NULL,
  title_hi      TEXT,
  title_en      TEXT,
  summary_mr    TEXT, summary_hi TEXT, summary_en TEXT,
  body_mr       TEXT, body_hi TEXT, body_en TEXT,  -- plain text, blank line = new paragraph, "- " = list item
  official_link TEXT,
  image         TEXT,
  min_age       INTEGER,                           -- yojana eligibility (all optional)
  max_age       INTEGER,
  gender        TEXT NOT NULL DEFAULT 'all',       -- all | f | m
  max_income    INTEGER,                           -- yearly family income limit, ₹
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_posts_kind ON posts(kind, active, id);

-- Important links (official portals), grouped
CREATE TABLE IF NOT EXISTS links (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  grp      TEXT NOT NULL DEFAULT 'other',          -- job | edu | id | other
  title_mr TEXT NOT NULL,
  title_hi TEXT,
  title_en TEXT,
  url      TEXT NOT NULL,
  sort     INTEGER NOT NULL DEFAULT 0,
  active   INTEGER NOT NULL DEFAULT 1
);
INSERT INTO links (grp, title_mr, title_hi, title_en, url, sort)
SELECT * FROM (
  SELECT 'job', 'MPSC (महाराष्ट्र लोकसेवा आयोग)', 'MPSC (महाराष्ट्र लोक सेवा आयोग)', 'MPSC (Maharashtra Public Service Commission)', 'https://mpsc.gov.in/', 1
  UNION ALL SELECT 'job', 'SSC (कर्मचारी निवड आयोग)', 'SSC (कर्मचारी चयन आयोग)', 'SSC (Staff Selection Commission)', 'https://ssc.gov.in/', 2
  UNION ALL SELECT 'id', 'आपले सरकार', 'आपले सरकार', 'Aaple Sarkar', 'https://aaplesarkar.mahaonline.gov.in/', 3
  UNION ALL SELECT 'id', 'आधार (UIDAI)', 'आधार (UIDAI)', 'Aadhaar (UIDAI)', 'https://uidai.gov.in/', 4
  UNION ALL SELECT 'other', 'महाडीबीटी (शिष्यवृत्ती / योजना)', 'महाडीबीटी (छात्रवृत्ति / योजना)', 'MahaDBT (scholarships / schemes)', 'https://mahadbt.maharashtra.gov.in/', 5
) WHERE NOT EXISTS (SELECT 1 FROM links);

-- Eligibility data for a recruitment (one row per bharti, optional)
CREATE TABLE IF NOT EXISTS bharti_elig (
  bharti_id INTEGER PRIMARY KEY,
  min_age   INTEGER,
  max_age   INTEGER,                               -- open category; relaxations come from the calculator settings
  qual      INTEGER NOT NULL DEFAULT 0,            -- 0 any, 1 10th, 2 12th/ITI, 3 diploma, 4 graduate, 5 post-graduate
  gender    TEXT NOT NULL DEFAULT 'all'            -- all | f | m
);

-- How many times each website tool was opened
CREATE TABLE IF NOT EXISTS tool_usage (
  tool    TEXT PRIMARY KEY,
  n       INTEGER NOT NULL DEFAULT 0,
  last_at TEXT
);
-- Per-IP daily limit for the usage counter (hashed IP + day)
CREATE TABLE IF NOT EXISTS usage_ip (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
