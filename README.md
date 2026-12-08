# VY E-Services

Website and admin panel for **VY E-Services**, an online e-seva service (government job applications, PAN, Udyam, DSC, college admissions and more), available in **Marathi, Hindi and English**.

**Stack:** HTML + CSS + vanilla JavaScript (frontend) · Cloudflare Worker (backend API, `src/worker.js`) · Cloudflare D1 / SQLite (database). Runs entirely on Cloudflare's free plan.

## Features

- **Website:** glass UI, 3 languages, live recruitment cards (countdown, document checklist → WhatsApp), services, work-status tracking, welcome popup, mobile tab bar
- **11 free tools** (all client-side, nothing is uploaded): photo/signature resize to KB, signature cleaner, name & date on photo, images → PDF, merge PDF, compress PDF, age calculator, percentage/CGPA, EMI, day counter, QR code
- **Admin panel** (`/admin/`, password protected): dashboard, bills/receipts with government fee and service charge shown separately, work status, recruitment manager with an automatic banner maker (post + status sizes), price list, CSV export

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
├── schema.sql               # D1 tables + seed data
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

## Local development

```bash
cp .dev.vars.example .dev.vars           # set ADMIN_PASSWORD and SESSION_SECRET
npm run db:local
npm run dev                              # http://localhost:8788
```

## Configuration (`public/js/config.js`)

| Key | Purpose |
|---|---|
| `phone`, `whatsapp`, `email` | Contact details |
| `upiId` | Shows a UPI QR for the balance on receipts |
| `googleReviewLink` | Shows a Google review QR on receipts |
| `workHours` | Hours for the "Online now" badge |
| `frames.count` | Number of hero animation frames in `public/frames/` |

## Security notes

- Admin API requires a signed, HttpOnly session cookie (7 days).
- Keep `ADMIN_PASSWORD` strong. Never commit `.dev.vars` (already in `.gitignore`).
- Customer documents (Aadhaar, PAN etc.) are never stored on the website; collect them on WhatsApp only.

---

Designed & developed by [Yash Bhingarde](https://yashbhingarde.vercel.app/)
