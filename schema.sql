-- VY E-Services : Cloudflare D1 database
-- Run: npx wrangler d1 execute vy-db --remote --file=schema.sql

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
  sort           INTEGER NOT NULL DEFAULT 0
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
