// Calculator settings the admin can edit (stored as JSON text in the settings table).
// Defaults: income tax FY 2026-27 (same slabs as FY 2025-26 per Budget 2026 reports), Maharashtra stamp duty,
// bharti age relaxations. All are marked "please verify" on the website until the admin ticks "verified".
export const CALC_KEYS = ['calc_age', 'calc_tax', 'calc_stamp'];

export const DEFAULT_AGE = [
  { y: 0, mr: 'खुला (General)', hi: 'सामान्य (General)', en: 'Open / General' },
  { y: 5, mr: 'मागासवर्गीय / अनाथ / EWS (महाराष्ट्र शासन)', hi: 'पिछड़ा वर्ग / अनाथ / EWS (महाराष्ट्र शासन)', en: 'Backward class / orphan / EWS (Maharashtra govt)' },
  { y: 5, mr: 'SC / ST (केंद्र शासन)', hi: 'SC / ST (केंद्र सरकार)', en: 'SC / ST (central govt)' },
  { y: 3, mr: 'OBC (केंद्र शासन)', hi: 'OBC (केंद्र सरकार)', en: 'OBC (central govt)' },
  { y: 7, mr: 'दिव्यांग (महाराष्ट्र शासन)', hi: 'दिव्यांग (महाराष्ट्र शासन)', en: 'Persons with disability (Maharashtra govt)' },
  { y: 10, mr: 'दिव्यांग (केंद्र, General)', hi: 'दिव्यांग (केंद्र, General)', en: 'PwD (central, General)' },
  { y: 5, mr: 'माजी सैनिक (सेवा कालावधी + 3 वर्षे, अंदाजे)', hi: 'पूर्व सैनिक (सेवा अवधि + 3 वर्ष, अनुमानित)', en: 'Ex-servicemen (service period + 3 years, approx.)' },
  { y: 5, mr: 'खेळाडू (महाराष्ट्र शासन)', hi: 'खिलाड़ी (महाराष्ट्र शासन)', en: 'Sportsperson (Maharashtra govt)' },
];

export const DEFAULT_TAX = {
  fy: '2026-27', verified: false, cess: 4,
  new: { std: 75000, rebateLimit: 1200000, rebateMax: 60000,
    slabs: [[400000, 0], [800000, 5], [1200000, 10], [1600000, 15], [2000000, 20], [2400000, 25], [null, 30]] },
  old: { std: 50000, rebateLimit: 500000, rebateMax: 12500, cap80C: 150000, cap24b: 200000,
    slabs: [[250000, 0], [500000, 5], [1000000, 20], [null, 30]],
    slabs60: [[300000, 0], [500000, 5], [1000000, 20], [null, 30]],
    slabs80: [[500000, 0], [1000000, 20], [null, 30]] },
};

// sd = stamp duty % (including metro cess / LBT where applicable), women = concession % for a woman buyer,
// reg = registration fee %, regCap = maximum registration fee in ₹
export const DEFAULT_STAMP = {
  verified: false,
  areas: [
    { mr: 'मुंबई (महानगरपालिका)', hi: 'मुंबई (महानगरपालिका)', en: 'Mumbai (municipal corporation)', sd: 6, women: 1, reg: 1, regCap: 30000 },
    { mr: 'पुणे / ठाणे / नागपूर व इतर महानगरपालिका', hi: 'पुणे / ठाणे / नागपुर व अन्य महानगरपालिका', en: 'Pune / Thane / Nagpur & other municipal corporations', sd: 7, women: 1, reg: 1, regCap: 30000 },
    { mr: 'नगरपरिषद / नगरपंचायत', hi: 'नगरपरिषद / नगरपंचायत', en: 'Municipal council / nagar panchayat', sd: 7, women: 1, reg: 1, regCap: 30000 },
    { mr: 'ग्रामपंचायत (ग्रामीण)', hi: 'ग्रामपंचायत (ग्रामीण)', en: 'Gram panchayat (rural)', sd: 6, women: 1, reg: 1, regCap: 30000 },
  ],
};

const clean = (s, max = 100) => String(s ?? '').replace(/[<>]/g, '').trim().slice(0, max);
const n = (v, min, max) => { const x = Number(v); return Number.isFinite(x) && x >= min && x <= max ? x : NaN; };

function slabs(a) {
  if (!Array.isArray(a) || a.length < 1 || a.length > 12) return null;
  let prev = -1; const out = [];
  for (let i = 0; i < a.length; i++) {
    const [lim, rate] = Array.isArray(a[i]) ? a[i] : [];
    const last = i === a.length - 1, r = n(rate, 0, 60);
    if (Number.isNaN(r)) return null;
    if (last) { if (lim !== null && lim !== undefined && lim !== '') return null; out.push([null, r]); }
    else { const l = n(lim, 0, 1e10); if (Number.isNaN(l) || l <= prev) return null; prev = l; out.push([l, r]); }
  }
  return out;
}

// Validators return the cleaned value, or null when the input is not acceptable (→ 400)
export function cleanCalc(key, v) {
  let x = v;
  if (typeof x === 'string') { if (!x.trim()) return ''; try { x = JSON.parse(x); } catch { return null; } }
  if (key === 'calc_age') {
    if (!Array.isArray(x) || !x.length || x.length > 30) return null;
    const out = x.map((r) => ({ y: n(r && r.y, 0, 30), mr: clean(r && r.mr), hi: clean(r && r.hi), en: clean(r && r.en) }));
    return out.every((r) => !Number.isNaN(r.y) && r.mr) ? out : null;
  }
  if (key === 'calc_tax') {
    if (!x || typeof x !== 'object' || !x.new || !x.old) return null;
    const o = {
      fy: clean(x.fy, 12), verified: !!x.verified, cess: n(x.cess, 0, 20),
      new: { std: n(x.new.std, 0, 1e7), rebateLimit: n(x.new.rebateLimit, 0, 1e8), rebateMax: n(x.new.rebateMax, 0, 1e7), slabs: slabs(x.new.slabs) },
      old: { std: n(x.old.std, 0, 1e7), rebateLimit: n(x.old.rebateLimit, 0, 1e8), rebateMax: n(x.old.rebateMax, 0, 1e7), cap80C: n(x.old.cap80C, 0, 1e7), cap24b: n(x.old.cap24b, 0, 1e7),
        slabs: slabs(x.old.slabs), slabs60: slabs(x.old.slabs60 || x.old.slabs), slabs80: slabs(x.old.slabs80 || x.old.slabs) },
    };
    const nums = [o.cess, o.new.std, o.new.rebateLimit, o.new.rebateMax, o.old.std, o.old.rebateLimit, o.old.rebateMax, o.old.cap80C, o.old.cap24b];
    if (!/^\d{4}-\d{2}$/.test(o.fy) || nums.some(Number.isNaN) || !o.new.slabs || !o.old.slabs || !o.old.slabs60 || !o.old.slabs80) return null;
    return o;
  }
  if (key === 'calc_stamp') {
    if (!x || !Array.isArray(x.areas) || !x.areas.length || x.areas.length > 20) return null;
    const areas = x.areas.map((a) => ({ mr: clean(a && a.mr), hi: clean(a && a.hi), en: clean(a && a.en), sd: n(a && a.sd, 0, 20), women: n(a && a.women, 0, 10), reg: n(a && a.reg, 0, 10), regCap: n(a && a.regCap, 0, 1e7) }));
    return areas.every((a) => a.mr && ![a.sd, a.women, a.reg, a.regCap].some(Number.isNaN)) ? { verified: !!x.verified, areas } : null;
  }
  return null;
}

// Effective config for the website: saved value or default
export function calcConfig(settings) {
  const get = (k, d) => { try { const v = settings[k] ? JSON.parse(settings[k]) : null; return v || d; } catch { return d; } };
  return { age: get('calc_age', DEFAULT_AGE), tax: get('calc_tax', DEFAULT_TAX), stamp: get('calc_stamp', DEFAULT_STAMP) };
}
