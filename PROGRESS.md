# VY E-Services upgrade: progress

Status legend: `todo` · `done` · `skipped (reason)`

**Next step:** none – all done. Owner reviews, runs the remote migrations and deploys (see REPORT.md)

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

## Phase 3 – Security (committed together with Phase 4, see Decisions)
- [done] Login lockout: 5 wrong tries per IP+user or 20 per IP → 15 min lock (429 + friendly message), D1 table `login_fails` (hashed IP), migration `0004_security.sql`
- [done] Optional TOTP 2FA for the owner (Settings → QR / secret, confirm with a code, disable with a code); RFC 6238, ±30 s, replay blocked; secret in new table `secure_kv` (never in settings, public API or backup)
- [done] All /api/admin routes re-checked: route audit test parses `src/worker.js` (33 routes × GET/POST/PUT/DELETE → 401 anonymous, 403 staff on admin-only), guard now runs before the 405 check; PUT settings with no known key → 400
- [done] Bug found and fixed: admin login error / OTP prompt never showed (the 401 handler swallowed the login response)
- [done] Tests: `tests/api-phase3.mjs` (48 checks), `tests/ui-phase3.mjs` (23 checks)

## Phase 4 – Calculators (commit "Phase 3 + 4")
- [done] 16 new tools in `js/tools-calc.js` + strings in `js/i18n-calc.js`: bharti age (relaxation list, eligible DOB range), SIP/RD/PPF, income tax old vs new, salary/HRA/gratuity/EPF, loan prepayment, stamp duty, BMI, discount, % change, units, IFSC/PIN lookup, password, case converter, remove duplicates, WhatsApp link + QR, UPI QR with amount (43 tools total)
- [done] Admin-editable rates (Settings → "Website कॅल्क्युलेटर दर"): age relaxations, Maharashtra stamp duty, tax slabs JSON; validated server-side (`lib/calc.js`), empty = defaults; public `GET /api/calc-config`
- [done] IFSC / PIN via Worker proxy `GET /api/lookup` (Razorpay IFSC, postalpincode.in), strict format check, Cache API 7 days, friendly "not found / service down" messages
- [done] Tools page: search box (all 3 languages) + category chips
- [done] Tests: `tests/ui-phase4.mjs` (101 checks incl. tax maths, admin → website round trip, mobile), `tests/i18n-check.mjs` (710 keys × 3 languages), smoke 3 langs × 3 sizes

## Phase 5 – Website growth (commit "Phase 5")
- [done] Worker-rendered SEO pages `/bharti`, `/bharti/<id>-<slug>` (title, description, canonical, hreflang mr/hi/en + x-default, Open Graph, JSON-LD breadcrumbs / ItemList / BlogPosting), wrong slug → 301, hidden/unknown → 404 noindex, list pagination + category filter (`lib/pages.js`, text in `lib/pages-i18n.js`)
- [done] `/sitemap.xml` and `/robots.txt` generated by the Worker (static robots.txt removed so the Sitemap line has the real domain)
- [done] Yojana + blog (`posts` table, 3 languages, plain-text body with paragraphs / "- " lists / "## " headings), important links (`links` table, 5 official portals as starters), admin page "योजना / ब्लॉग / लिंक"
- [done] Eligibility checker tool (`js/tools-elig.js`): DOB + category relaxation (from the calculator settings) + education + gender + income vs. open bharti (new `bharti_elig` table, fields in the bharti form) and yojana eligibility
- [done] Telegram auto-post on new bharti / yojana / blog: `TELEGRAM_BOT_TOKEN` secret, chat id + on/off in `secure_kv` (private), sent with waitUntil (never blocks or fails a save), skipped when unset; Settings box with a test button
- [done] Tool usage counter (`tool_usage`, once per tool per visit via sendBeacon, 200/IP/day with hashed IP, allow-list `lib/tool-ids.js` checked by `tests/i18n-check.mjs`), admin "टूल वापर" table
- [done] PWA: `manifest.webmanifest`, 512 + maskable icons, versioned `sw.js` (network-first, offline fallback page, never /api or /admin, OCR files not cached), install button on all pages
- [done] Migration `0005_growth.sql` (+ schema.sql, `migrate5:*` scripts); backup includes posts/links/bharti_elig/tool_usage
- [done] Tests: `tests/api-phase5.mjs` (74 checks), `tests/ui-phase5.mjs` (107 checks: 3 languages × 6 pages × 2 viewports, eligibility logic, offline, install prompt, admin screens)
- [done] Bugs found and fixed: offline page never showed (`/offline.html` redirects to `/offline`, and a redirected response cannot answer a navigation); cross-page view transition aborted by the saved-language redirect (console error) → transitions off on the Worker pages
- [done] Regression: phase-2 UI test had timing flakes (a late smooth scroll moved the canvas before a drag; fixed sleeps; a late result from the previous file). Test helpers now wait for real conditions (pointer target check, new download link); passes 5/5 runs

## Phase 6 – PDF tools (commit "Phase 6")
- [done] Organize pages (`js/tools-pdf.js`): pdf.js thumbnails with progress, drag to reorder (mouse on the thumbnail, touch on the grip so the page still scrolls), ◀ ▶ buttons, rotate one / all, delete / restore, reset; pdf-lib writes the new PDF
- [done] Signature / photo on PDF: page preview, drag + corner-resize box (keeps the image shape), white background removal for signatures, one page or all pages; correct place and upright also on pages with /Rotate
- [done] Watermark (any language: text drawn on a canvas → PNG, centre diagonal / straight / tiled, colour, opacity) + page numbers ("1", "1 / N", "Page 1 of N" with Helvetica; "पान 1 / N" as an image), start number, live preview
- [done] Remove password: pdf.js opens the file with the password (friendly "needed" / "wrong" messages), pages redrawn at 3 quality levels into a new PDF; owner-restricted PDFs (no open password) also handled
- [done] Password-protected / restricted PDFs in the edit tools give a 3-language message pointing to the unlock tool
- [done] Tests: `tests/make-pdf-fixtures.cjs` (5-page PDF with one rotated page, RC4-encrypted PDFs written by hand since pdf-lib cannot encrypt, 2-colour signature), `tests/ui-phase6.mjs` (57 checks: every output PDF re-opened and checked: page order by colour, rotations, signature position + orientation via pixels, watermark pixels, page-number text position, unlock)
- [done] Bugs found and fixed while testing: element ids clashed with older tools (`pgGo`, `sg*`) → new prefixes `og` / `pv`

## Phase 7 – Marathi/Hindi tools (commit "Phase 7")
- [done] Kruti Dev 010 ↔ Unicode converter (`js/lang-core.js` logic, `js/tools-lang.js` UI): live conversion both ways, example, copy, "use result as input" (round trip), font note. Kruti → Unicode follows the ISC-licensed kru2uni table (credited in the code); Unicode → Kruti written for this site (ि before the cluster, reph र् → Z after the syllable, ligature glyphs {k K J | } ) = …, half letters without a glyph as letter + ~)
- [done] Phonetic typing (Roman → Devanagari, live): conjuncts from consonant runs, aa/ii/uu matras, M/H/.N marks, | → ।, {English} kept, optional ०-९ digits, Marathi (z = झ) / Hindi (z = ज़) mode, key-help table generated from the same tables
- [done] Typing test: language select English / मराठी / हिंदी with 4 passages each, comparison letter-by-letter as the eye sees it (conjunct + matra = one letter, colour spans never split a conjunct), NFC normalising, keyboard note for Devanagari
- [done] Tests: `tests/lang-unit.mjs` (112 checks: क्ष ज्ञ श्र र्य र्का, all matras, nukta, digits, 40 round-trip words, phonetic, graphemes) and `tests/ui-phase7.mjs` (69 checks desktop + mobile, clipboard, 3 languages, no horizontal scroll)
- [done] Bugs found while testing: the original kru2uni clean-up "्र्" → "र्" broke त्र्य (स्वातंत्र्य) → removed; reph inside त्र्य was mis-detected → look-behind; nukta letters normalised (NFC) both ways; ç / Ý (प्र / फ्र glyphs) replaced by the common iz / Qz

## Phase 8 – Document generators (commit "Phase 8")
- [done] `js/tools-docs.js` + `js/i18n-docs.js`: 4 tools sharing one form builder, live A4 preview (scaled to the column, sticky on desktop), print via `window.print()` with `@page A4` and a print-only copy of the document (`#docPrint`); the PDF file name comes from the person's name (page title during printing)
- [done] Resume / biodata: photo (centre-cropped 3:4), contact, objective, education / experience / extra as one-line-per-entry lists, skills, personal table, declaration, place / date / signature
- [done] Lagna biodata: editable top line (॥ श्री गणेशाय नमः ॥ / English), photo, personal / kundali (2 pairs per row) / family / contact / expectations; a fully filled biodata fits on one A4 page (checked with Chrome's PDF output)
- [done] Hamipatra: residence / income / own text, man / woman verb forms (देतो / देते, करता / करती हूँ), empty values print as ______ to fill by hand, income in Indian format, financial year pre-filled
- [done] Arj: samples (leave, certificate, bonafide, complaint, blank) fill subject + text in the document language; प्रति / विषय / संदर्भ / महोदय / आपला–आपली विश्वासू / सोबत layout
- [done] Every document can be made in मराठी / हिंदी / English independent of the site language; form details + photo are saved only in the browser (localStorage), "clear all" button
- [done] Tests: `tests/ui-phase8.mjs` (83 checks desktop + mobile: preview, saving + reload, reset, print mode shows only the document, Chrome PDF = 1 A4 page with the text, HTML injection, gender forms, language switches)
- [done] Bugs found while testing: a full biodata ran onto page 2 → compact rows + 2-column kundali table; the last change before leaving the page could be lost to the save delay → flush on pagehide / visibilitychange

## Last – Dark mode (commit "Dark mode")
- [done] `css/dark.css` (variables + overrides for surfaces that are hard-coded white) and `js/theme.js` (in `<head>`, applied before the first paint, saved as `vy_theme`); moon / sun button in the header of the home page, tools page, every server-rendered page (bharti / yojana / blog / links) and the offline page
- [done] Light stays the default, also when the phone prefers dark. Browser bar colour (`theme-color`) follows. Button label translated (server pages get it from `PT`, others from `I18N`)
- [done] Kept light on purpose: A4 document previews / printouts, image and PDF previews (black signatures on transparent), QR codes; logo gets a light backing
- [done] Tests: `tests/ui-dark.mjs` (47 checks desktop + 360 px: default, toggle, saved, labels in 3 languages, tool fields, paper stays white in preview and print, SSR pages, back to light)
- [skipped] Admin panel dark mode: internal screen, not asked for; it keeps the light theme

## Final (commit "Final: README, REPORT, regression")
- [done] Migrations on an old-format DB and a fresh DB, twice each (`tests/db-check.mjs`)
- [done] Full regression on a fresh DB (schema.sql + migrations): every suite; `api-phase1` re-run on the migrated old-format DB because it checks bills seeded by `seed-old.sql` (documented at the top of the test)
- [done] Second full regression on the migrated old-format DB (the real deploy case): every suite passes, incl. api-phase1 96/96 and ui-phase1 69/69. Test-only fixes: picker search now uses "income tax" ("income" correctly also finds hamipatra); UPI QR check waits for the async download button; raw /sitemap.xml dropped from the visual smoke list (Chrome XML viewer, content covered by api-phase5)
- [done] README (features, structure, migrations in order, `TELEGRAM_BOT_TOKEN`, settings, tests, 2FA recovery, credits), REPORT.md (Marathi summary first), `.gitignore` + `.wrangler-fresh/`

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
- Phase 3 and Phase 4 are one commit because they share files (`src/worker.js`, `settings.js`, `admin2.js`, `index.html`).
- Tax defaults FY 2026-27 = FY 2025-26 slabs (Budget 2026 made no slab change per news reports): new regime 0–4 L nil, 5…30 % in 4 L steps, std 75k, 87A up to 12 L (₹60k) with marginal relief; old regime 2.5/5/10 L (60+: 3 L, 80+: 5 L), std 50k, rebate 5 L. Marked "please verify" on the website until the admin ticks "verified".
- Stamp duty defaults (Maharashtra: Mumbai 6 %, other corporations/nagar parishad 7 %, gram panchayat 6 %, women −1 %, registration 1 % max ₹30,000) also marked "please verify". PPF 7.1 %, EPF 8.25 %, gratuity cap ₹20 L are editable inputs in the tool with a verify note.
- IFSC/PIN proxy has no D1 counter (read-only, strict input format, edge-cached), so it adds no DB writes.
- 2FA recovery if the phone is lost: run `DELETE FROM secure_kv WHERE k LIKE 'totp%';` on D1 (documented in README/REPORT).
- The old receipt UPI QR stays; the new public "UPI QR" tool lets anyone make a QR for any UPI ID + amount.
- SEO pages are rendered by the Worker (no client JS needed for content). Language via `?lang=hi|en`; a visitor's saved language (`vy_lang`) redirects once to the matching version. Slugs come from the English title (latin), else the Marathi words.
- Telegram chat id lives in `secure_kv` ("private settings"): never in `/api/site`, the settings screen API or backups.
- Usage counter over the daily per-IP limit answers 200 `counted:false` (not 429) so tool pages never log console errors.
- Service worker is network-first for everything it handles, so a deploy is visible at once online; bump `VERSION` in `public/sw.js` when the cached core files change.
- PDF tools: pdf-lib only writes Latin text (page numbers "Page 1 of N"); every Devanagari text (watermark, "पान 1 / N") is drawn on a canvas and embedded as an image (hard rule 8).
- Remove password re-draws pages as JPEG images (text no longer selectable), told to the user. This is the only way in the browser without a decryption library.
- Kruti Dev: the site cannot ship the Kruti Dev font (licence), so Kruti text is shown as typed (Latin letters) with a note to pick "Kruti Dev 010" in Word. ASCII digits stay as they are; Devanagari digits map to the Kruti digit glyphs.
- Typing test WPM for Marathi / Hindi uses the same rule as English (5 characters = 1 word, Unicode characters), errors counted per visible letter.
- Phonetic typing: a consonant at the end of a word keeps its "a" (kamal → कमल); `~` gives a halant. Text in {braces} is not converted.
- Documents print through the browser (`window.print()`), not a PDF library: this shapes Devanagari correctly everywhere and "Save as PDF" is built into Chrome / Android. The hamipatra closing line says "action as per law" without quoting IPC/BNS section numbers (please verify wording for your office).
