// Phase 3 API test: every /api/admin route is guarded (401 / 403), login lockout, TOTP 2FA
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { req, login, check, done, ADMIN_PASS, BASE } from './lib.mjs';

const ip = () => '172.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250);
const loginAs = async (username, password, from, code) => {
  const r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': from }, body: JSON.stringify({ username, password, code }) });
  const j = await r.json().catch(() => ({})); const c = r.headers.get('set-cookie');
  return { status: r.status, json: j, cookie: c ? c.split(';')[0] : '' };
};

// ---------- sessions ----------
const admin = (await login('', ADMIN_PASS)).cookie;
check(!!admin, 'admin login');
const su = 'sec' + Date.now().toString(36).slice(-5);
await req('POST', '/api/admin/staff', { name: 'Sec Test', username: su, pin: '4321' }, admin);
const staff = (await login(su, '4321')).cookie;
check(!!staff, 'staff login');

// ---------- 1. route audit: read ROUTES from src/worker.js ----------
const src = readFileSync('src/worker.js', 'utf8');
const routes = [...src.matchAll(/^\s*\[(\/\^?.+?\$?\/|'[^']+'),\s*\w+(?:,\s*'([a-z-]+)')?\],?$/gm)]
  .map(([, pat, access]) => {
    let path = pat.startsWith("'") ? pat.slice(1, -1) : pat.slice(1, -1).replace(/^\^/, '').replace(/\$$/, '').replace(/\\\//g, '/').replace(/\(\\d\{4\}-\\d\{2\}-\\d\{2\}\)/, '2026-01-01').replace(/\(\\d\+\)/g, '999999');
    return { path, access: access || 'admin' };
  })
  .filter((r) => r.path.startsWith('/api/admin/'));
const block = src.slice(src.indexOf('const ROUTES'), src.indexOf('];', src.indexOf('const ROUTES')));
const expected = block.split('\n').filter((l) => /^\s*\[.*api\\?\/admin/.test(l)).length;
check(routes.length === expected && expected >= 33, `parsed all ${routes.length}/${expected} admin routes in src/worker.js`);
let bad401 = [], bad403 = [], badStaff = [];
for (const r of routes) {
  for (const m of ['GET', 'POST', 'PUT', 'DELETE']) {
    const n = await req(m, r.path, m === 'GET' || m === 'DELETE' ? undefined : {});
    if (n.status !== 401) bad401.push(`${m} ${r.path} → ${n.status}`);
    const s = await req(m, r.path, m === 'GET' || m === 'DELETE' ? undefined : {}, staff);
    const mustForbid = r.access === 'admin' || (r.access === 'staff-read' && m !== 'GET');
    if (mustForbid && s.status !== 403) bad403.push(`${m} ${r.path} → ${s.status}`);
    if (!mustForbid && (s.status === 401 || s.status === 500)) badStaff.push(`${m} ${r.path} → ${s.status}`);
  }
}
check(!bad401.length, `all ${routes.length * 4} admin route/method pairs → 401 without login`, bad401);
check(!bad403.length, 'staff gets 403 on every admin-only route/method', bad403);
check(!badStaff.length, 'staff routes never 401/500 for staff', badStaff);
// junk input → 400, never 500
const junk = [['POST', '/api/admin/bills', { total: 'x' }], ['POST', '/api/admin/staff', { username: '<b>' }], ['POST', '/api/admin/totp', { action: 'confirm', code: 'abc' }], ['POST', '/api/admin/cash', { kind: 'zzz' }], ['POST', '/api/admin/restore', { table: 'staff', rows: [] }], ['POST', '/api/admin/customers', { mobile: '12' }], ['PUT', '/api/admin/settings', 'not json']];
for (const [m, p, b] of junk) { const r = await req(m, p, b, admin); check(r.status === 400, `${m} ${p} junk → 400`, r.status + ' ' + r.text.slice(0, 80)); }
const wrongMethod = await req('PATCH', '/api/admin/bills', {});
check(wrongMethod.status === 401, 'unknown method on admin route without login → 401 (guard runs first)', wrongMethod.status);

// ---------- 2. lockout ----------
const A = ip();
for (let i = 1; i <= 5; i++) { const r = await loginAs('', 'wrong-' + i, A); check(r.status === 401 && r.json.error === 'wrong_password', `wrong admin password #${i} → 401`, r); }
let r = await loginAs('', ADMIN_PASS, A);
check(r.status === 429 && r.json.error === 'locked' && r.json.retry_after > 800 && !r.cookie, 'after 5 failures even the right password is locked (429, ~15 min)', r);
r = await loginAs('admin', ADMIN_PASS, A); check(r.status === 429, 'username "admin" is the same locked account');
r = await loginAs('', ADMIN_PASS, ip()); check(r.status === 200 && !!r.cookie, 'other IP can still log in');
r = await loginAs(su, '4321', A); check(r.status === 200, 'lock is per IP + username: staff from same IP still works');
const B = ip();
for (let i = 0; i < 5; i++) await loginAs(su, '0000', B);
r = await loginAs(su, '4321', B); check(r.status === 429, 'staff wrong PIN ×5 → staff locked');
r = await loginAs('', ADMIN_PASS, B); check(r.status === 200, 'admin from that IP not affected');
const C = ip();
for (let i = 0; i < 20; i++) await loginAs('user' + i, 'x', C);
r = await loginAs('', ADMIN_PASS, C); check(r.status === 429, 'IP with 20 failures (many usernames) → locked for everyone');
r = await loginAs('', ADMIN_PASS, ip()); check(r.status === 200, 'a successful login clears nothing for other IPs');

// ---------- 3. TOTP 2FA ----------
const b32d = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, v = 0; const o = []; for (const ch of s.replace(/=|\s/g, '')) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } } return Buffer.from(o); };
const code = (secret, step = Math.floor(Date.now() / 30000)) => { const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step)); const h = createHmac('sha1', b32d(secret)).update(m).digest(), o = h[19] & 15; return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1000000).padStart(6, '0'); };
// RFC 6238 test vector (SHA-1, T = 59 s) for the helper itself
check(code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1).slice(-6) === '287082', 'TOTP helper matches RFC 6238 vector');

check((await req('GET', '/api/admin/totp', undefined, staff)).status === 403, 'staff cannot see 2FA settings');
check((await req('GET', '/api/admin/totp', undefined, admin)).json.on === false, '2FA off by default');
const setup = (await req('POST', '/api/admin/totp', { action: 'setup' }, admin)).json;
check(/^[A-Z2-7]{32}$/.test(setup.secret) && setup.uri.startsWith('otpauth://totp/') && setup.uri.includes('issuer='), 'setup returns secret + otpauth URI');
check((await req('POST', '/api/admin/totp', { action: 'confirm', code: '000000' }, admin)).json.error === 'wrong_otp', 'confirm with a wrong code → wrong_otp');
check((await login('', ADMIN_PASS)).status === 200, 'pending (unconfirmed) 2FA does not block login');
const s0 = Math.floor(Date.now() / 30000);
check((await req('POST', '/api/admin/totp', { action: 'confirm', code: code(setup.secret, s0) }, admin)).json.on === true, '2FA turned on with the right code');
check((await req('GET', '/api/admin/totp', undefined, admin)).json.on === true, '2FA status on');
// the secret never shows up anywhere else
const site = await req('GET', '/api/site'), sett = await req('GET', '/api/admin/settings', undefined, admin), bk = await req('GET', '/api/admin/backup', undefined, admin);
check(![site.text, sett.text, bk.text].some((t) => t.includes(setup.secret)) && !bk.text.includes('secure_kv'), 'secret not in /api/site, settings or backup');
const D = ip();
r = await loginAs('', ADMIN_PASS, D); check(r.status === 401 && r.json.error === 'otp_required' && !r.cookie, 'right password without code → otp_required');
r = await loginAs('', ADMIN_PASS, D, '123456'); check(r.status === 401 && r.json.error === 'wrong_otp', 'wrong code → wrong_otp');
r = await loginAs('', 'nope', D, code(setup.secret)); check(r.status === 401 && r.json.error === 'wrong_password', 'right code + wrong password → wrong_password');
r = await loginAs('', ADMIN_PASS, D, code(setup.secret, s0)); check(r.status === 401 && r.json.error === 'wrong_otp', 'code already used at confirm cannot be replayed');
r = await loginAs('', ADMIN_PASS, D, code(setup.secret, s0 + 1)); check(r.status === 200 && !!r.cookie, 'password + fresh code (±1 step) → logged in', r);
const admin2 = r.cookie;
r = await loginAs('', ADMIN_PASS, D, code(setup.secret, s0 + 1)); check(r.status === 401 && r.json.error === 'wrong_otp', 'same code cannot log in twice');
r = await loginAs(su, '4321', ip()); check(r.status === 200, 'staff login does not need 2FA');
// wrong codes count toward the lockout
const E = ip();
for (let i = 0; i < 5; i++) await loginAs('', ADMIN_PASS, E, '00000' + i);
r = await loginAs('', ADMIN_PASS, E, code(setup.secret, s0 + 2)); check(r.status === 429, '5 wrong 2FA codes → locked');
// disable needs a code newer than the last used one: wait for the next 30 s step
process.stdout.write('…waiting for the next TOTP step\n');
while (Math.floor(Date.now() / 30000) < s0 + 2) await new Promise((res) => setTimeout(res, 1000));
check((await req('POST', '/api/admin/totp', { action: 'disable', code: '111111' }, admin2)).json.error === 'wrong_otp', 'disable with a wrong code refused');
r = await req('POST', '/api/admin/totp', { action: 'disable', code: code(setup.secret, s0 + 2) }, admin2);
check(r.json && r.json.on === false, '2FA disabled with a fresh code', r.json);
check((await login('', ADMIN_PASS)).status === 200, 'login works with password only again');
const act = await req('GET', '/api/admin/activity?entity=2fa', undefined, admin);
check(act.json.items.length >= 2, '2FA enable/disable in activity log');
await req('DELETE', '/api/admin/staff/' + (await req('GET', '/api/admin/staff', undefined, admin)).json.items.find((x) => x.username === su).id, undefined, admin);
done('phase3 api');
