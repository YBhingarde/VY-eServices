# VY E-Services

Website and admin panel for **VY E-Services**, an online e-seva service (government job applications, PAN, Udyam, DSC, college admissions and more), available in **Marathi, Hindi and English**.

**Stack:** HTML + CSS + vanilla JavaScript (frontend) · Cloudflare Worker (backend API, `src/worker.js`) · Cloudflare D1 / SQLite (database). Runs entirely on Cloudflare's free plan.

## Features

- **Website:** glass UI, 3 languages, live recruitment cards (countdown, document checklist → WhatsApp), services, work-status tracking, welcome popup, mobile tab bar
- **21 free tools** (all client-side, nothing is uploaded): photo/signature resize to KB, signature cleaner, passport photo sheet (4×6 / A4), name & date on photo, images → PDF, compress PDF, merge PDF, split PDF pages, PDF → JPG, image compress/convert, age calculator, percentage/CGPA, amount & date in words, land area (guntha/acre/hectare), typing speed test, word counter, interest/FD, GST, EMI, day counter, QR code
- **Admin panel** (`/admin/`, password protected): dashboard, bills/receipts with government fee and service charge shown separately, work status, recruitment manager with photo upload and an automatic banner maker (post + status sizes), CSV export
- **Content from the admin panel (no code changes needed):** services (name, icon, colour, description, fees, show/hide), contact details, UPI ID, working hours, announcements, welcome popup on/off, FAQs
- **Reviews:** visitors are asked for a review after using a tool; reviews appear on the website with the reviewer's name (auto-publish or manual approval, rate-limited, links blocked) and can be hidden or deleted from the admin panel

## Project structure

```
vy-eservices/
├── public/                  # Static website
│   ├── index.html           # Main site
│   ├── tools.html           # Free tools
│   ├── css/style.css
│   ├── js/config.js         # Phone, WhatsApp, email, UPI ID: edit here
│   ├── js/i18n.js           # All text in 3 languages
│   ├── js/main.js, tools.js
│   ├── js/vendor/           # qrcode, pdf-lib, pdf.js (bundled locally)
│   ├── data/bharti.json     # Fallback data if the API is unavailable
│   ├── images/              # logo, hero photo, banners
│   ├── frames/              # Optional hero animation frames
│   └── admin/               # Admin panel, receipt page, banner maker
├── src/worker.js            # Worker entry: serves public/ and routes /api/*
├── functions/api/           # API handlers
├── lib/                     # Shared helpers (auth, validation, billing)
├── schema.sql               # D1 tables + seed data (new databases)
├── migrations/              # One-time upgrades for existing databases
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

## Upgrading an existing database

If your database was created before the CMS version, run the migration **once**:

```bash
npm run migrate:remote     # live database
npm run migrate:local      # local test database
```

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

## Security notes

- Admin API requires a signed, HttpOnly session cookie (7 days).
- Keep `ADMIN_PASSWORD` strong. Never commit `.dev.vars` (already in `.gitignore`).
- Customer documents (Aadhaar, PAN etc.) are never stored on the website; collect them on WhatsApp only.

---

Designed & developed by [Yash Bhingarde](https://yashbhingarde.vercel.app/)
