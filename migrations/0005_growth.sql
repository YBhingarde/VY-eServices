-- Phase 5: website growth (yojana + blog posts, important links, bharti eligibility, tool usage counter)
-- Idempotent: safe to run more than once. Only new tables, existing data is not touched.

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
