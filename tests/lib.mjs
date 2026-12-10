// Small helpers for API tests
export const BASE = process.env.BASE || 'http://localhost:8788';
export const ADMIN_PASS = process.env.ADMIN_PASS || 'TestAdmin-2026';
let fails = 0, passes = 0;
export const RUN_IP = process.env.RUN_IP || '10.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250);

export async function req(method, path, body, cookie, extra = {}) {
  const r = await fetch(BASE + path, {
    method, redirect: 'manual',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': RUN_IP, ...(cookie ? { cookie } : {}), ...(extra.headers || {}) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text, headers: r.headers };
}
export async function login(username, password) {
  const r = await req('POST', '/api/login', { username, password });
  const c = r.headers.get('set-cookie');
  return { ...r, cookie: c ? c.split(';')[0] : '' };
}
export function check(ok, msg, extra) {
  if (ok) passes++; else fails++;
  console.log((ok ? 'OK   ' : 'FAIL ') + msg + (!ok && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 300) : ''));
}
export function done(name) {
  console.log(`${name}: ${passes} passed, ${fails} failed`);
  if (fails) process.exit(1);
}
// Same request as admin (expect okStatus), staff (expect staffStatus), anonymous (expect 401)
export async function roles(method, path, body, ck, { admin = 200, staff = 403 } = {}) {
  const a = await req(method, path, body, ck.admin), s = await req(method, path, body, ck.staff), n = await req(method, path, body);
  check(a.status === admin, `${method} ${path} admin → ${admin}`, a.json || a.status);
  check(s.status === staff, `${method} ${path} staff → ${staff}`, s.json || s.status);
  check(n.status === 401, `${method} ${path} anonymous → 401`, n.status);
  return a;
}
