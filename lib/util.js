// सर्व API साठी लागणारे छोटे helpers

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export const bad = (msg, status = 400) => json({ ok: false, error: msg }, status);

export async function body(request) {
  try { return await request.json(); } catch { return {}; }
}

export const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

export const str = (v, max = 500) => (v == null ? '' : String(v).trim().slice(0, max));

export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');

export const todayIST = () => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
};

// ---------- Admin session (signed cookie, server शिवाय DB मध्ये session ठेवण्याची गरज नाही) ----------
const enc = new TextEncoder();

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function makeToken(secret, days = 7) {
  const exp = String(Date.now() + days * 86400 * 1000);
  return exp + '.' + (await hmac(secret, exp));
}

export async function checkToken(secret, token) {
  if (!secret || !token || !token.includes('.')) return false;
  const [exp, sig] = token.split('.');
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const good = await hmac(secret, exp);
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : '';
}

export async function safeEqual(a, b) {
  // वेळेवरून password ओळखता येऊ नये म्हणून hash करून compare
  const ha = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(a))));
  const hb = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(b))));
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

// Bill चा total server वरच पुन्हा calculate (browser वर विश्वास नाही)
export function calcBill(b) {
  const govt = num(b.govt_fee), svc = num(b.service_charge), other = num(b.other_charge), disc = num(b.discount);
  const total = Math.max(0, Math.round((govt + svc + other - disc) * 100) / 100);
  const paid = Math.min(num(b.paid), total);
  const pay_status = paid >= total && total > 0 ? 'paid' : paid > 0 ? 'partial' : total === 0 ? 'paid' : 'pending';
  return { govt_fee: govt, service_charge: svc, other_charge: other, discount: disc, total, paid, pay_status };
}

export const WORK = ['received', 'in_progress', 'done'];
export const PAYMODES = ['UPI', 'Cash', 'Bank'];
export const CATS = ['bharti', 'admission', 'yojana', 'certificate'];
