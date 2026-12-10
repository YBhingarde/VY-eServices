# VY E-Services

Website and admin panel for **VY E-Services**, an online e-seva service (government job applications, PAN, Udyam, DSC, college admissions and more), available in **Marathi, Hindi and English**.

**Stack:** HTML + CSS + vanilla JavaScript (frontend) · Cloudflare Worker (backend API, `src/worker.js`) · Cloudflare D1 / SQLite (database). Runs entirely on Cloudflare's free plan.

## Features

**Website (Marathi / हिंदी / English, light + dark mode, installable as an app)**
- Glass UI, live recruitment (bharti) cards with countdown and document checklist → WhatsApp, services, rate card, work-status tracking, callback form, reviews, welcome popup, mobile tab bar
- Server-rendered SEO pages: `/bharti`, `/yojana`, `/blog`, `/links` (each item has its own page with title, description, hreflang, Open Graph, JSON-LD), `/sitemap.xml`, `/robots.txt`
- PWA: manifest, offline page, install button; dark mode toggle in the header (light is the default)
- Optional Telegram auto-post of new bharti / yojana / blog posts

**54 free tools — everything runs in the visitor's browser, no file is uploaded**
- Photo & signature: resize to KB (decrease and increase), signature cleaner, passport photo sheet, name & date on photo, crop / rotate / filters, resize by cm / mm / inch with DPI, photo + signature in one image, Aadhaar masking, image compress / convert (JPG / PNG output), OCR (Marathi / Hindi / English)
- PDF: images → PDF, compress, merge, split, PDF → JPG, organize pages (rotate / delete / reorder), signature or photo on PDF, watermark + page numbers, remove password
- Calculators: age, bharti age with relaxations, eligibility checker, percentage / CGPA, GST, EMI, interest / FD, SIP / RD / PPF, income tax old vs new, salary / HRA / gratuity / EPF, loan prepayment, stamp duty, BMI, discount, unit converter, land area, day counter
- Text & language: amount / date in words, word counter, typing test (English / मराठी / हिंदी), Kruti Dev ↔ Unicode, Marathi / Hindi phonetic typing, case converter, remove duplicate lines, password generator, IFSC / PIN lookup, QR code, UPI QR with amount, WhatsApp link
- Documents (print / save as PDF on A4): resume, marriage biodata, hamipatra / self-declaration, application letter (arj) — each in Marathi, Hindi or English

**Admin panel** (`/admin/`; owner password + optional 2FA, staff accounts with a PIN)
- Dashboard, bills / receipts (government fee and service charge separate, UPI QR, 58 mm thermal print), payments (part-paid, pending list with WhatsApp reminder), customers with history, daily cash book, monthly income report + CSV
- Bharti manager (photo, banner maker, eligibility fields, website page link), yojana / blog / important links, services and their document checklists, FAQs, reviews, leads (callback requests), to-do / pending work, last-date reminders
- Settings: contact details, UPI ID, hours, announcements, calculator rates (age relaxations, stamp duty, tax slabs), Telegram, 2FA; activity log; JSON backup + restore; tool usage counts

## Project structure

```
vy-eservices/
├── public/                  # Static website
│   ├── index.html           # Main site
│   ├── tools.html           # Free tools
│   ├── offline.html, sw.js, manifest.webmanifest   # PWA
│   ├── css/style.css, tools.css, pages.css, dark.css
│   ├── js/config.js         # Fallback contact values
│   ├── js/i18n.js           # Site text + tool list in 3 languages (tool text: js/i18n-*.js)
│   ├── js/main.js, tools.js, tools-*.js   # site + tool modules (img, calc, elig, pdf, lang, docs)
│   ├── js/theme.js          # light / dark mode
│   ├── js/vendor/           # qrcode, pdf-lib, pdf.js, tesseract (bundled locally, loaded on demand)
│   ├── data/bharti.json     # Fallback data if the API is unavailable
│   ├── images/              # logo, hero photo, banners
│   ├── frames/              # Optional hero animation frames
│   └── admin/               # Admin panel, receipt page, banner maker
├── src/worker.js            # Worker entry: serves public/ and routes /api/*
├── functions/api/           # API handlers
├── lib/                     # Shared helpers (auth, validation, billing, SSR pages, backup, Telegram)
├── schema.sql               # D1 tables + seed data (new databases)
├── migrations/              # Upgrades for existing databases (safe to run twice)
├── tests/                   # API, UI (Playwright), migration and i18n tests
└── wrangler.toml            # Cloudflare config
```

## Deploy (one time)

```bash
npm install
npx wrangler login
npx wrangler d1 create vy-db             # paste the printed database_id into wrangler.toml
npm run db:remote                        # create tables
```

**Auto-deploy from GitHub:** Cloudflare Dashboard → Workers & Pages → Create application → From Git repository → GitHub → select this repo → project name `vy-eservices` (must match `name` in wrangler.toml) → deploy command `npx wrangler deploy` → Deploy. Every `git push` then redeploys the site.

**Or deploy from the terminal:** `npm run deploy`

**Admin secrets** (after the first deploy):

```bash
npx wrangler secret put ADMIN_PASSWORD   # strong password
npx wrangler secret put SESSION_SECRET   # 32+ random characters
```

Site: `https://vy-eservices.<your-subdomain>.workers.dev` · Admin: `/admin/`

**Optional secret** for Telegram auto-posts:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN   # token from @BotFather
```

Then in **Admin → Settings → Telegram** enter the channel / group chat id (e.g. `@mychannel` or `-100…`, the bot must be an admin there), switch it on and press the test button. Without the token nothing is sent and saving still works.

## Upgrading an existing database

A new database gets everything from `schema.sql`. An existing database needs the migrations **in this order**. Every migration is idempotent (safe to run again), so if you are unsure whether one was applied, just run it.

```bash
npm run migrate:remote     # 0002_cms.sql      (only if your DB is older than the CMS version; "duplicate column" = already applied)
npm run migrate3:remote    # 0003_business.sql (customers, payments, cash book, staff, leads, activity, …)
npm run migrate4:remote    # 0004_security.sql (login lockout, 2FA store)
npm run migrate5:remote    # 0005_growth.sql   (yojana / blog / links, eligibility, tool usage)
```

Use the `:local` versions (`migrate3:local` …) for the local database.

## Local development

```bash
cp .dev.vars.example .dev.vars           # set ADMIN_PASSWORD and SESSION_SECRET
npm run db:local
npm run dev                              # http://localhost:8788
```

## Configuration (`public/js/config.js`)

Contact details, UPI ID, review link and working hours are managed in **Admin → Settings**. `config.js` only holds fallback values and:

| Key | Purpose |
|---|---|
| `frames.count` | Number of hero animation frames in `public/frames/` |

## Tests

Tests run against a separate local database (`.wrangler-test/`) and a test-only password, never `.dev.vars`:

```bash
npm run dev:test                         # needs tests/.env.test with ADMIN_PASSWORD / SESSION_SECRET for testing
node tests/make-fixtures.mjs && node tests/make-pdf-fixtures.cjs
node tests/api-phase1.mjs                # … api-phase3/5, ui-phase1…8, ui-dark, lang-unit, i18n-check, smoke
npm run test:db                          # migrations on an old and a fresh DB, twice each (stop dev:test first)
```

## Security notes

- Admin API requires a signed, HttpOnly session cookie (7 days). Every `/api/admin` route answers 401 without login and 403 for staff on owner-only screens.
- Login lockout after repeated wrong passwords (per IP + user). Optional 2FA (Settings). **Lost the 2FA phone?** Run on D1: `npx wrangler d1 execute vy-db --remote --command "DELETE FROM secure_kv WHERE k LIKE 'totp%';"` and log in with the password only.
- Public forms (reviews, callback, usage counter) have per-IP daily limits with hashed IPs and block links / HTML.
- Keep `ADMIN_PASSWORD` strong. Never commit `.dev.vars` (already in `.gitignore`).
- Customer documents (Aadhaar, PAN etc.) are never stored on the website; collect them on WhatsApp only. Tool files never leave the visitor's device.

## Credits

- Kruti Dev → Unicode mapping adapted from [kru2uni](https://github.com/ltrc/kru2uni) via the ISC-licensed npm package `@anthro-ai/krutidev-unicode`.
- Bundled libraries: pdf-lib, pdf.js, tesseract.js, qrcode (see `public/js/vendor/`).

---

Designed & developed by [Yash Bhingarde](https://yashbhingarde.vercel.app/)
