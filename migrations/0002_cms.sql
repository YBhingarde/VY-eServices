-- VY E-Services: upgrade an existing database to the CMS version (run ONCE)
--   Live:  npm run migrate:remote
--   Local: npm run migrate:local

-- Website display fields for services
ALTER TABLE services ADD COLUMN icon TEXT DEFAULT 'ti-file-text';
ALTER TABLE services ADD COLUMN color TEXT DEFAULT '#FF7A00,#FF4D00';
ALTER TABLE services ADD COLUMN show_web INTEGER NOT NULL DEFAULT 1;
ALTER TABLE services ADD COLUMN show_price INTEGER NOT NULL DEFAULT 0;
ALTER TABLE services ADD COLUMN desc_mr TEXT;
ALTER TABLE services ADD COLUMN desc_hi TEXT;
ALTER TABLE services ADD COLUMN desc_en TEXT;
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
