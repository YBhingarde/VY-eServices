# VY E-Services: Website + Admin (Cloudflare Pages + D1)

**Stack:** HTML + CSS + vanilla JavaScript (frontend) · Cloudflare Pages Functions, JavaScript (backend API) · Cloudflare D1, SQL (database).
सगळं **free** plan वर चालतं. PHP / MySQL / वेगळा server लागत नाही.

---

## 📁 Folder रचना

```
vy-eservices/
├── public/                  ← Website (हेच live होते)
│   ├── index.html           ← मुख्य साईट (मराठी · हिंदी · English)
│   ├── tools.html           ← ११ मोफत टूल्स (फोटो/सही, PDF, वय, %, EMI, दिवस, QR)
│   ├── css/style.css        ← Glass (iPhone style) design
│   ├── js/config.js         ← ⭐ फोन, WhatsApp, email, UPI इथे बदला
│   ├── js/i18n.js           ← ३ भाषांचा सगळा text
│   ├── js/main.js           ← साईटचे logic
│   ├── js/tools.js
│   ├── js/vendor/           ← QR, pdf-lib, pdf.js (PDF tools साठी, local)
│   ├── data/bharti.json     ← backup (API चालत नसेल तेव्हाच वापरला जातो)
│   ├── images/logo/         ← vy-logo.png, favicon.png
│   ├── images/hero/         ← तुमचा photo (yash.webp, yash-avatar.png)
│   ├── images/banners/      ← भरतीचे banner images
│   ├── frames/              ← hero animation frames (optional)
│   └── admin/               ← Admin Panel (password ने सुरक्षित)
│       ├── index.html       ← डॅशबोर्ड, बिल, भरती + Banner Maker, Price list
│       ├── receipt.html     ← Classic पावती (Print / PDF / WhatsApp)
│       ├── admin.js, banner.js, receipt.js, admin.css
├── functions/api/           ← Backend API (Cloudflare Functions)
├── lib/                     ← API चे helpers
├── schema.sql               ← Database tables
├── wrangler.toml            ← Cloudflare setting
└── package.json
```

---

## 🚀 Live करायच्या स्टेप्स (एकदाच)

**लागेल:** Cloudflare account (free) आणि कॉम्प्युटरवर Node.js (nodejs.org वरून LTS).

```bash
# 1) folder मध्ये जा आणि install करा
cd vy-eservices
npm install

# 2) Cloudflare ला login (browser उघडेल)
npx wrangler login

# 3) Database बनवा
npx wrangler d1 create vy-db
#    → आलेला "database_id" copy करून wrangler.toml मध्ये paste करा

# 4) Database मध्ये tables + सुरुवातीचा data
npm run db:remote

# 5) Pages project बनवा आणि deploy करा
npx wrangler pages project create vy-eservices --production-branch main
npm run deploy
#    → https://vy-eservices.pages.dev असा link मिळेल

# 6) Admin password सेट करा (Secret, कुठेही code मध्ये दिसत नाही)
npx wrangler pages secret put ADMIN_PASSWORD --project-name vy-eservices
npx wrangler pages secret put SESSION_SECRET --project-name vy-eservices
#    SESSION_SECRET = कोणतीही लांब random अक्षरे (32+), उदा. password generator वापरा

# 7) Secret नंतर एकदा पुन्हा deploy
npm run deploy
```

✅ झालं! Website: `https://vy-eservices.pages.dev` · Admin: `https://vy-eservices.pages.dev/admin/`

**नंतर code बदलला की फक्त:** `npm run deploy`

**स्वतःचं domain (उदा. vyeservices.in):** Cloudflare Dashboard → Workers & Pages → vy-eservices → Custom domains → Set up.

---

## 💻 आपल्या कॉम्प्युटरवर test करायला

```bash
cp .dev.vars.example .dev.vars     # त्यात password लिहा
npm run db:local
npm run dev                        # → http://localhost:8788
```

---

## ⚙️ रोजचं काम कसं करायचं

| काम | कुठे |
|---|---|
| नवीन भरती टाकणे + Banner बनवणे | Admin → **भरती + Banner** → माहिती भरा → Save (साईटवर लगेच live) → PNG Download / Caption Copy |
| बिल / पावती बनवणे | Admin → **नवीन बिल** → सेवा निवडा (charges आपोआप) → Save → पावती उघडेल → Print/PDF किंवा WhatsApp |
| कामाचा status बदलणे | Admin → **बिल्स / कामे** → "काम" column मधून बदला. Customer साईटवर Receipt No. + मोबाईलने बघू शकतो |
| सेवांचे charges | Admin → **Price List** |
| महिन्याचा हिशोब Excel मध्ये | Admin → डॅशबोर्ड → तारखा निवडा → **Excel Download** |

---

## 🔧 Settings (`public/js/config.js`)

- `phone`, `whatsapp`, `email`: संपर्क
- `upiId`: उदा. `yourname@okaxis` टाकला की पावतीवर बाकी रकमेचा **UPI QR** आपोआप येतो
- `googleReviewLink`: Google Business review link टाकला की पावतीवर **Review QR**
- `workHours`: "आता Online / Offline" साठी वेळ
- `frames.count`: hero animation frames (खाली पहा)

### Animation frames
`public/frames/` मध्ये `frame-0001.jpg, frame-0002.jpg …` टाका (80–120 frames, प्रत्येकी 100KB पेक्षा कमी), आणि `config.js` मध्ये `frames.count: 120` लिहा. Hero मध्ये scroll सोबत animation चालेल. Frame नावाचा pattern वेगळा असेल तर `frames.path` बदला.

### भरतीसोबत image
Image `public/images/banners/` मध्ये टाका, deploy करा, आणि Admin मध्ये "Image path" ला `images/banners/naav.jpg` लिहा. Image नसेल तरी website वर design केलेला card आपोआप दिसतो.

---

## 🔒 Security

- Admin API password शिवाय उघडत नाही (signed cookie, 7 दिवस login राहते).
- **ADMIN_PASSWORD मजबूत ठेवा** (12+ अक्षरे, अंक आणि चिन्हांसह).
- `.dev.vars` कधीही GitHub वर टाकू नका (`.gitignore` मध्ये आधीच आहे).
- Customer चे Aadhaar/PAN documents website वर साठवले जात नाहीत. ते फक्त WhatsApp वर घ्या.
- अजून सुरक्षा हवी असेल तर Cloudflare Zero Trust → Access ने `/admin/*` फक्त तुमच्या email ला उघडेल असं करता येतं (free).
