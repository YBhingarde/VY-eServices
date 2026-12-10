// Public, read-only: calculator settings (age relaxations, income tax slabs, stamp duty rates) + IFSC / PIN lookup proxy
import { json, bad } from '../../lib/util.js';
import { getSettings } from '../../lib/site.js';
import { calcConfig } from '../../lib/calc.js';

export const calcConfigRoute = {
  async onRequestGet({ env }) {
    return json({ ok: true, ...calcConfig(await getSettings(env)) }, 200, { 'cache-control': 'public, max-age=300' });
  },
};

// IFSC → Razorpay's free IFSC API, PIN code → India Post API. Results are cached at the edge for 7 days
// (Cache API, free), so repeated lookups cost no outside request. Only strict IFSC / 6-digit PIN input is accepted.
const SOURCES = {
  ifsc: { re: /^[A-Z]{4}0[A-Z0-9]{6}$/, url: (q) => `https://ifsc.razorpay.com/${q}` },
  pin: { re: /^[1-9]\d{5}$/, url: (q) => `https://api.postalpincode.in/pincode/${q}` },
};
function shape(type, data) {
  if (type === 'ifsc') {
    if (!data || !data.IFSC) return null;
    const k = ['BANK', 'IFSC', 'BRANCH', 'ADDRESS', 'CITY', 'DISTRICT', 'STATE', 'MICR', 'CONTACT', 'UPI', 'NEFT', 'RTGS', 'IMPS'];
    return Object.fromEntries(k.map((x) => [x.toLowerCase(), data[x] ?? '']));
  }
  const r = Array.isArray(data) && data[0];
  if (!r || r.Status !== 'Success' || !Array.isArray(r.PostOffice)) return null;
  return { offices: r.PostOffice.slice(0, 40).map((p) => ({ name: p.Name, type: p.BranchType, delivery: p.DeliveryStatus, block: p.Block, district: p.District, state: p.State })) };
}
export const lookupRoute = {
  async onRequestGet({ request, waitUntil }) {
    const u = new URL(request.url), type = u.searchParams.get('type'), q = String(u.searchParams.get('q') || '').trim().toUpperCase();
    const src = SOURCES[type];
    if (!src || !src.re.test(q)) return bad('invalid');
    const key = new Request(`https://cache.vy/lookup/${type}/${q}`), cache = typeof caches !== 'undefined' ? caches.default : null;
    if (cache) { const hit = await cache.match(key); if (hit) return hit; }
    let data = null, status = 200;
    try {
      const r = await fetch(src.url(q), { headers: { accept: 'application/json' }, cf: { cacheTtl: 86400 } });
      if (r.status === 404) status = 404; else if (!r.ok) return bad('upstream', 502); else data = shape(type, await r.json());
      if (!data) status = 404;
    } catch (e) { return bad('upstream', 502); }
    const res = status === 404 ? json({ ok: false, error: 'not_found' }, 404, { 'cache-control': 'public, max-age=3600' })
      : json({ ok: true, type, q, data }, 200, { 'cache-control': 'public, max-age=604800' });
    if (cache) waitUntil(cache.put(key, res.clone()));
    return res;
  },
};
