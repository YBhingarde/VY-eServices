# VY E-Services upgrade: progress

Status legend: `todo` · `done` · `skipped (reason)`

**Next step:** Phase 3 – Security

## Step 0
- [done] Read codebase, backup `.wrangler/state` → `../vy-backup/state-20261210-1221`
- [done] npm install, db:local, migrate:local (duplicate column = already applied), dev server, baseline smoke test passes (`tests/smoke.mjs`)

## Phase 1 – Admin / business (commit "Phase 1")
- [done] Customers (table, backfill from bills, search, customer page with history, pick/create in bill form)
- [done] Payments table (paid/partial/pending), backfill, pending-payments screen + wa.me reminder (3 langs)
- [done] WhatsApp share: receipt + work status
- [done] Monthly income report (govt vs service, top services, SVG chart, CSV)
- [done] Daily cash book (income/expense, day close, net profit day/month)
- [done] Rate card page on website (services with show_price)
- [done] Staff role (PBKDF2 PIN, admin creates/disables, API-enforced restrictions)
- [done] To-do / pending work screen + sidebar badge
- [done] Receipt: UPI QR exact amount (hidden if no UPI ID), 58 mm thermal layout
- [done] Callback form → leads admin (new/called/done) + badge
- [done] Activity log (admin-only, filters)
- [done] Backup JSON download + restore (validate, counts, INSERT OR IGNORE in batches)
- [done] Document checklist per service (admin, 3 langs) + website tick → wa.me
- [done] Last-date reminder helper (today / overdue / next 3 days, wa.me)
- [done] Tests: `tests/db-check.mjs` (old + fresh DB, migrations twice), `tests/api-phase1.mjs` (96 checks: 401/403/400/success), `tests/ui-phase1.mjs` (69 checks desktop+mobile), smoke 3 langs × 3 sizes
- [done] Bugs found by tests and fixed: website doc checklist crashed when ticking (`$` vs `$$`); admin bill form was 816 px wide on phones (grid column without `min-width:0` + 760 px payments table)

## Phase 2 – Image tools (commit "Phase 2")
- [done] Hard rule 7 for all existing image tools: shared loader `js/imgkit.js` (format sniffing, HEIC/TIFF/PDF/other → friendly 3-language message under the drop zone, decode + shrink in a Web Worker `js/img-worker.js` with OffscreenCanvas, main-thread fallback, busy state). Image compress now outputs JPG/PNG only (WEBP output removed per rule 7).
- [done] Increase KB (best quality under target, then JPEG comment padding to just under the target)
- [done] Crop (drag box / corners, ratios free · 1:1 · passport · 4:3) / rotate / flip / grey / B&W / brightness, JPG or PNG
- [done] Resize by cm / mm / inch with DPI written into the file (JFIF density for JPG, pHYs for PNG)
- [done] Photo + signature in one image (side by side or stacked, max KB)
- [done] Aadhaar mask: image or PDF (pdf.js rasterizes up to 10 pages), drag black boxes, undo, output JPG/PNG/PDF
- [done] OCR: tesseract.js 7 + core 7 (LSTM builds) + tessdata_fast mar/hin/eng vendored in `js/vendor/tesseract/`, loaded only on click, progress bar
- [skipped] Background remover (spec says skip)
- [done] Tests: `tests/make-fixtures.mjs` (real files incl. 6000×4000 19 MB JPEG, PNG with alpha, WEBP, BMP, GIF, fake HEIC, PDF, OCR image), `tests/ui-phase2.mjs` (desktop 41 + mobile 38 checks, 3-language errors), smoke now opens every tool at 3 sizes × 3 languages
- [done] Bugs found and fixed: crop box covering the whole photo could not be redrawn by dragging; 4 old tools (GST, interest, EMI, days) overflowed on 360–390 px phones (grid children without min-width:0)

## Phase 3 – Security
- [todo] Login rate limit + lockout · optional TOTP 2FA · re-check all admin routes

## Phase 4 – Calculators
- [todo] Bharti age + relaxations · SIP/RD/PPF · income tax old vs new · salary/HRA/gratuity/EPF · loan prepayment · stamp duty · BMI/discount/%change/units · IFSC/Pincode · password/case/dedupe/wa-link/UPI QR

## Phase 5 – Website growth
- [todo] Bharti SEO pages + sitemap · yojana · important links · blog · eligibility checker · Telegram auto-post · usage counter · PWA

## Phase 6 – PDF tools
- [todo] Organize pages · sign/photo on PDF · watermark + page numbers · remove password

## Phase 7 – Marathi/Hindi tools
- [todo] Kruti Dev ↔ Unicode · phonetic typing · Marathi/Hindi typing test

## Phase 8 – Document generators
- [todo] Biodata/resume · lagna biodata · hamipatra · Marathi arj

## Last
- [todo] Dark mode toggle

## Decisions
- Testing: `wrangler dev --env-file tests/.env.test` (test-only password, `.dev.vars` is never opened). Test DB lives in `.wrangler-test/` (`--persist-to`), so the owner's local DB only receives the migrations.
- The admin panel UI stays in Marathi (as it is today, no language switch there). Everything customers see (website, tools, WhatsApp messages, receipts) is in 3 languages via `i18n.js` / receipt strings.
- Customers are linked to bills by **mobile number** (no ALTER on `bills`). Changing a customer's mobile moves their bills too.
- `bills.paid` stays as a cached sum of the new `payments` table (old pages keep working). Old bills get one "opening" payment row. An admin edit of "paid" stores a correction row (note `edit`).
- Due dates live in a new `work_due` table, doc checklists in `service_docs` (new tables instead of ALTER).
- Net profit = service charge + other charge − discount (govt fee is pass-through, not profit) + manual cash income − cash expenses.
- Staff can: create bills, view bills/customers/to-do/dues/leads/reminders, add payments, change work status/ref no/note/due date. Staff cannot: change amounts, delete anything, see reports/cash/settings/staff/activity/backup/website CMS. Enforced in the API (`src/worker.js` access levels), the UI only hides.
- Login: empty username or `admin` = owner password (unchanged). Staff = username + PIN (PBKDF2-SHA256, 5000 iterations, to stay inside the free-plan CPU limit). Disabling staff or changing the PIN logs them out (session carries `pin_ver`).
- Backup does not include staff PIN hashes. Media is downloaded separately in pages of 5.
- UPI QR on receipt uses only the UPI ID from settings; no ID → no QR.
- Callback form: 3 requests per IP per day (hashed IP), links blocked.
- Tool-specific strings live in `js/i18n-tools.js` (same I18N object, 3 languages) so the home page does not download them; tool names/descriptions stay in `i18n.js`. New tool modules (`js/tools-*.js`) add their own sections into `#moreTools` and use helpers exposed by `tools.js` as `window.VYT`.
- OCR: tesseract's WASM engine prints "Warning: Parameter not found …" via console.error inside its own worker while loading the fast language data. This is harmless third-party output; tests ignore exactly that message.
