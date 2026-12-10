// Login lockout (D1) and TOTP 2FA (RFC 6238: HMAC-SHA1, 30 s, 6 digits, ±1 step)
const WINDOW = 15 * 60;            // seconds
const LIMIT_USER = 5, LIMIT_IP = 20;
const now = () => Math.floor(Date.now() / 1000);

export const lockKeys = (ipH, username) => ({ user: `u:${ipH}:${username || 'admin'}`, ip: `i:${ipH}` });

// Seconds until the login is allowed again (0 = not locked)
export async function lockedFor(env, keys) {
  const r = await env.DB.prepare('SELECT MAX(locked_until) m FROM login_fails WHERE k IN (?, ?)').bind(keys.user, keys.ip).first();
  return Math.max(0, ((r && r.m) || 0) - now());
}

const FAIL_SQL = `INSERT INTO login_fails (k, fails, first_at, locked_until) VALUES (?1, 1, ?2, CASE WHEN ?3 <= 1 THEN ?2 + ${WINDOW} ELSE 0 END)
  ON CONFLICT(k) DO UPDATE SET
    fails = CASE WHEN first_at < ?2 - ${WINDOW} THEN 1 ELSE fails + 1 END,
    locked_until = CASE WHEN (CASE WHEN first_at < ?2 - ${WINDOW} THEN 1 ELSE fails + 1 END) >= ?3 THEN ?2 + ${WINDOW} ELSE locked_until END,
    first_at = CASE WHEN first_at < ?2 - ${WINDOW} THEN ?2 ELSE first_at END`;

export async function recordFail(env, keys) {
  const t = now();
  await env.DB.batch([
    env.DB.prepare(FAIL_SQL).bind(keys.user, t, LIMIT_USER),
    env.DB.prepare(FAIL_SQL).bind(keys.ip, t, LIMIT_IP),
    env.DB.prepare('DELETE FROM login_fails WHERE first_at < ? AND locked_until < ?').bind(t - 86400, t), // keep the table tiny
  ]);
}
export const clearFails = (env, keys) => env.DB.prepare('DELETE FROM login_fails WHERE k = ?').bind(keys.user).run();

// ---------- private key/value ----------
export async function kvGet(env, k) { const r = await env.DB.prepare('SELECT v FROM secure_kv WHERE k = ?').bind(k).first(); return r ? r.v : null; }
export const kvSet = (env, k, v) => env.DB.prepare(`INSERT INTO secure_kv (k, v, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at`).bind(k, String(v));
export const kvDel = (env, k) => env.DB.prepare('DELETE FROM secure_kv WHERE k = ?').bind(k);

// ---------- TOTP ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32encode(u8) {
  let bits = 0, val = 0, out = '';
  for (const b of u8) { val = ((val << 8) | b) & 0xFFFF; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function b32decode(s) {
  let bits = 0, val = 0; const out = [];
  for (const c of String(s).toUpperCase().replace(/[\s=]/g, '')) { const i = B32.indexOf(c); if (i < 0) continue; val = ((val << 5) | i) & 0xFFFF; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
export async function totp(secretB32, step) {
  const key = await crypto.subtle.importKey('raw', b32decode(secretB32), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8); let c = step;
  for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg)), o = h[19] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 1000000).padStart(6, '0');
}
// Returns the matched time step, or -1. Steps <= lastStep are rejected (a code can be used only once).
export async function verifyTotp(secretB32, code, lastStep = -1) {
  if (!/^\d{6}$/.test(String(code || ''))) return -1;
  const s = Math.floor(Date.now() / 30000);
  for (const d of [0, -1, 1]) { const st = s + d; if (st > lastStep && (await totp(secretB32, st)) === code) return st; }
  return -1;
}
export function newSecret() { return b32encode(crypto.getRandomValues(new Uint8Array(20))); }
