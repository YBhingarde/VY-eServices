# VY E-Services – full upgrade: final report

## मराठी सारांश

सर्व 8 टप्पे आणि dark mode पूर्ण झाले आहेत. प्रत्येक टप्प्याचा स्वतंत्र local git commit आहे. **काहीही push किंवा deploy केलेले नाही, remote database ला हात लावलेला नाही.** `.dev.vars`, `wrangler.toml`, `ADMIN_PASSWORD` आणि `SESSION_SECRET` बदललेले नाहीत.

**काय नवीन आहे:**
- **Admin व व्यवसाय:** ग्राहक यादी व इतिहास, अर्धवट / बाकी पेमेंट आणि WhatsApp आठवण, रोजचा रोकड हिशोब, मासिक उत्पन्न अहवाल, staff login (PIN), कामांची यादी, callback विनंत्या, activity log, backup / restore, सेवांची कागदपत्र यादी, 58 mm पावती आणि UPI QR.
- **सुरक्षा:** चुकीच्या password वर login lock, ऐच्छिक 2FA (Google Authenticator), सर्व admin API ची तपासणी.
- **टूल्स 21 वरून 54:** फोटो (KB वाढवा, crop, cm/inch, आधार mask, OCR), PDF (पाने व्यवस्थित करा, PDF वर सही, watermark, password काढा), 16 कॅल्क्युलेटर (income tax, stamp duty, SIP, पगार …), पात्रता तपासणी, Kruti Dev ↔ Unicode, मराठी / हिंदी फोनेटिक टायपिंग, मराठी / हिंदी टायपिंग टेस्ट, Resume, लग्नाचा बायोडाटा, हमीपत्र आणि अर्ज (A4 print / PDF).
- **Website वाढ:** भरती / योजना / ब्लॉग / महत्त्वाच्या लिंकची Google-friendly स्वतंत्र पाने, sitemap, Telegram वर आपोआप पोस्ट, टूल वापराची मोजणी, app म्हणून install (PWA), offline पान, dark mode बटण (मूळ light च राहते).
- सर्व मजकूर मराठी, हिंदी आणि English मध्ये. सर्व टूल्स मोबाईलमध्येच चालतात, फाईल कुठेही upload होत नाही.

**तुम्ही करायचे:** खालील "तपासून घ्या" यादीतील दर (कर, stamp duty, वयोमर्यादा सवलत इ.) अधिकृत स्रोतावरून तपासा आणि Admin → Settings मध्ये "verified" करा. त्यानंतर खालील क्रमाने remote migrations चालवा आणि deploy करा. Telegram हवे असल्यास `TELEGRAM_BOT_TOKEN` secret टाका.

---

## Additions per phase

| Commit | Phase | What was added |
|---|---|---|
| `9b08747` | 1 – Admin / business | Customers (backfilled from bills) with history; payments table (paid / partial / pending, backfilled) + pending list with wa.me reminder; WhatsApp share of receipt / work status; monthly income report + CSV; daily cash book; website rate card; staff role (PBKDF2 PIN, API-enforced); to-do screen; receipt UPI QR + 58 mm thermal layout; callback form → leads; activity log; JSON backup + restore; document checklist per service; last-date reminders |
| `83ba802` | 2 – Image tools | Shared image loader with a Web Worker (JPG / PNG / WEBP in, JPG / PNG out, friendly errors for HEIC etc.); increase KB; crop / rotate / filters; resize by cm / mm / inch with DPI; photo + signature in one image; Aadhaar masking (image or PDF); OCR (tesseract, Marathi / Hindi / English, loaded on demand) |
| `262db5d` | 3 + 4 – Security, calculators | Login lockout (D1 `login_fails`, hashed IP); optional TOTP 2FA; route audit (401 / 403 / 400 on every `/api/admin` route); 16 new tools (bharti age, SIP / RD / PPF, income tax old vs new, salary / HRA / gratuity / EPF, prepayment, stamp duty, BMI, discount, % change, units, IFSC / PIN, password, case converter, dedupe, WhatsApp link, UPI QR); admin-editable rates; tools search + categories |
| `958c072` | 5 – Website growth | Worker-rendered SEO pages (bharti / yojana / blog / links) with hreflang, Open Graph, JSON-LD; sitemap + robots; posts and links admin; eligibility checker; Telegram auto-post; tool usage counter; PWA (manifest, service worker, offline page, install button) |
| `428ba3c` | 6 – PDF tools | Organize pages (drag, rotate, delete); signature / photo on PDF (also on rotated pages); watermark in any language + page numbers; remove password |
| `d06399b` | 7 – Marathi / Hindi | Kruti Dev 010 ↔ Unicode (tested on क्ष, ज्ञ, श्र, र्य, र्का, all matras, nukta, digits, 40 round-trip words); phonetic typing (Roman → Devanagari, Marathi / Hindi modes); typing test in English / मराठी / हिंदी with conjunct-aware scoring |
| `3caee52` | 8 – Documents | Resume, marriage biodata, hamipatra (residence / income / own text, man / woman verb forms), application letter (5 samples); live A4 preview, document language independent of the site language, details saved only on the device, print / "Save as PDF" on one A4 page |
| `1da9a1c` | Last – Dark mode | Header toggle on every public page, applied before first paint, saved per device; light is the default (the phone's dark setting is not followed); paper previews and printouts stay white |

New database tables (all through migrations, no existing table was altered destructively): customers, payments, cash_days, cash_entries, staff, leads, activity, service_docs, reminders, work_due (0003); login_fails, secure_kv (0004); posts, links, bharti_elig, tool_usage, usage_ip (0005).

## Tests

All run locally against a separate test database (`.wrangler-test/`) with a test-only password. Desktop 1366×860 and mobile 390×844, every page in mr / hi / en, no console errors.

| Suite | Old database, migrated (your real case) | Fresh database (schema.sql + migrations) |
|---|---|---|
| i18n-check (982 keys × 3 languages, 54 tools, 75 page-text keys) | OK | OK |
| lang-unit (Kruti / phonetic) | 112 / 112 | 112 / 112 |
| api-phase1 | 96 / 96 | – (needs the old bills from the old-format DB) |
| api-phase3 | 48 / 48 | 48 / 48 |
| api-phase5 | 74 / 74 | 74 / 74 |
| ui-phase1 | 69 / 69 | – (same reason) |
| ui-phase2 | 75 / 75 | 75 / 75 |
| ui-phase3 | 23 / 23 | 23 / 23 |
| ui-phase4 | 101 / 101 | 99 / 101 (the 2 "income" search checks, fixed in the test afterwards) |
| ui-phase5 | 107 / 107 | 107 / 107 |
| ui-phase6 | 57 / 57 | 57 / 57 |
| ui-phase7 | 69 / 69 | 69 / 69 |
| ui-phase8 | 83 / 83 | 83 / 83 |
| ui-dark | 47 / 47 | 47 / 47 |
| smoke (all public + admin pages, 3 widths × 3 languages, no horizontal scroll, no console errors) | OK | OK, except the raw /sitemap.xml, which Chrome shows in its own XML viewer (2–32 px wider than the screen; not a page visitors see; dropped from the visual check, its content is tested in api-phase5) |

Two test fixes were made in the final run; neither needed an app change. The "income" picker search now also correctly finds the new hamipatra tool, so the test now searches "income tax". The UPI QR test now waits for the download button instead of a fixed 300 ms.

Migrations (`tests/db-check.mjs`): run **twice** on an old-format database with real-looking data (bills / bharti / services / reviews unchanged, payments and customers backfilled once) and twice on a fresh database: all pass.

Bugs found by the tests and fixed along the way (details in `PROGRESS.md`): website document checklist crash; admin bill form 816 px wide on phones; 4 old tools overflowing at 360 px; crop box could not be redrawn; admin login error / 2FA prompt never showed; offline page never showed; console error from view transitions; PDF tool id clashes; Kruti clean-up rule breaking त्र्य; biodata running onto 2 pages; last form change lost when leaving the page.

## Skipped

- Background remover for photos (the spec said to skip it).
- Dark mode for the admin panel (internal screen, not asked for; it stays light).

## Please verify before relying on them

These defaults are marked "please verify" on the website until you tick **verified** in Admin → Settings → "Website कॅल्क्युलेटर दर":

- **Income tax FY 2026-27** – assumed the same slabs as FY 2025-26: new regime 0–4 L nil, then 5 % … 30 % in 4 L steps, standard deduction ₹75,000, 87A rebate up to ₹12 L (max ₹60,000, marginal relief); old regime 2.5 / 5 / 10 L (60+: 3 L, 80+: 5 L), standard deduction ₹50,000, rebate up to ₹5 L; cess 4 %.
- **Maharashtra stamp duty** – Mumbai 6 %, other municipal corporations / nagar parishad 7 %, gram panchayat 6 %, women buyers −1 %, registration 1 % (max ₹30,000).
- **Bharti age relaxations** – Maharashtra backward class / orphan / EWS +5, SC / ST (central) +5, OBC (central) +3, PwD Maharashtra +7, PwD central +10, ex-servicemen +5 (approximate; actually service period + 3 years), sportsperson +5.
- **Rates typed into the tools** – PPF 7.1 %, EPF 8.25 %, gratuity cap ₹20 lakh (editable by the visitor, with a note).
- **Hamipatra wording** – the closing line says "action as per law" without IPC / BNS section numbers; check it against what your tahsil / office expects.
- **IFSC / PIN lookup** depends on the free Razorpay IFSC and postalpincode.in services (cached 7 days); if they change, the tool shows "service down".
- **Kruti Dev** – conversion follows the common Kruti Dev 010 layout; seeing Kruti text correctly needs the Kruti Dev 010 font in Word (the site cannot ship that font).

## Remote steps (run them yourself, in this order)

```bash
# 1. database (each migration is safe to run again)
npm run migrate:remote      # 0002_cms.sql – only if the live DB is older than the CMS version ("duplicate column" = already applied)
npm run migrate3:remote     # 0003_business.sql
npm run migrate4:remote     # 0004_security.sql
npm run migrate5:remote     # 0005_growth.sql

# 2. optional: Telegram auto-posts
npx wrangler secret put TELEGRAM_BOT_TOKEN

# 3. deploy
npm run deploy
```

After deploying: Admin → Settings → verify the calculator rates, optionally turn on 2FA and Telegram (chat id + test button). If the 2FA phone is ever lost: `npx wrangler d1 execute vy-db --remote --command "DELETE FROM secure_kv WHERE k LIKE 'totp%';"`.

**Config changes:** none. `wrangler.toml` (including `database_id`) is unchanged; no new binding was needed (the new features use the existing D1 database, the Cache API and an optional secret). `package.json` only gained npm scripts (`migrate3/4/5:*`, `test:db`, `test:smoke`, `dev:test`) and Playwright as a dev dependency for the tests.

**Credits:** the Kruti Dev → Unicode table is adapted from [kru2uni](https://github.com/ltrc/kru2uni) via the ISC-licensed npm package `@anthro-ai/krutidev-unicode` (credited in `public/js/lang-core.js` and the README).
