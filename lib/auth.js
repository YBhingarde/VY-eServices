// Sessions, roles, staff PIN hashing, login lockout and activity log
import { json, bad, getCookie } from './util.js';

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Token v2: "v2.<payload>.<sig>", payload = {r: role, u: username, id: staff id, exp}
export async function makeSession(secret, sess, days = 7) {
  const p = b64u(enc.encode(JSON.stringify({ ...sess, exp: Date.now() + days * 86400000 })));
  return 'v2.' + p + '.' + (await hmac(secret, 'v2.' + p));
}

// Returns {r, u, id} or null. Old tokens ("exp.sig", made before staff existed) are admin sessions.
export async function readSession(env, request) {
  const tok = getCookie(request, 'vy_admin'), secret = env.SESSION_SECRET;
  if (!secret || !tok) return null;
  const parts = tok.split('.');
  if (parts.length === 2) {
    const [exp, sig] = parts;
    if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return null;
    return same(await hmac(secret, exp), sig) ? { r: 'admin', u: 'admin', id: 0 } : null;
  }
  if (parts.length !== 3 || parts[0] !== 'v2') return null;
  if (!same(await hmac(secret, 'v2.' + parts[1]), parts[2])) return null;
  let s; try { s = JSON.parse(new TextDecoder().decode(fromB64u(parts[1]))); } catch { return null; }
  if (!s || s.exp < Date.now() || !['admin', 'staff'].includes(s.r)) return null;
  if (s.r === 'staff') {
    // A disabled staff account loses access immediately
    const row = await env.DB.prepare('SELECT active, pin_ver FROM staff WHERE id = ?').bind(s.id).first();
    if (!row || !row.active || (row.pin_ver || 0) !== (s.v || 0)) return null;
  }
  return { r: s.r, u: s.u, id: s.id || 0 };
}

export const cookie = (request, token, maxAge) => {
  const secure = new URL(request.url).protocol === 'https:' ? ' Secure;' : '';
  return `vy_admin=${token}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${maxAge}`;
};

// ---------- Staff PIN / password: PBKDF2-SHA256 with a random salt ----------
const ITER = 5000; // low on purpose: Workers free plan has ~10 ms CPU per request
export async function hashPin(pin, saltB64) {
  const salt = saltB64 ? fromB64u(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return { hash: b64u(bits), salt: b64u(salt) };
}
export async function checkPin(pin, hash, salt) {
  if (!hash || !salt) return false;
  return same((await hashPin(pin, salt)).hash, hash);
}

// ---------- Hashed client IP (never stored in clear) ----------
export async function ipHash(request, secret) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local';
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(ip + '|' + (secret || 'vy')));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- Route guard: 401 without login, 403 when the role may not use the route ----------
// access: 'admin' (default) | 'staff' (staff may use every method) | 'staff-read' (staff: GET only)
export async function guard(ctx, access, run) {
  const s = await readSession(ctx.env, ctx.request);
  if (!s) return bad('unauthorized', 401);
  ctx.user = s;
  if (s.r !== 'admin') {
    const m = ctx.request.method;
    if (access !== 'staff' && !(access === 'staff-read' && (m === 'GET' || m === 'HEAD'))) return bad('forbidden', 403);
  }
  return run();
}
export const isAdmin = (ctx) => ctx.user && ctx.user.r === 'admin';
export const forbidden = () => bad('forbidden', 403);

// ---------- Activity log (who did what); runs after the response so it never slows a request ----------
export function logAct(ctx, action, entity, entityId, detail) {
  const u = ctx.user || { u: 'system', r: 'system' };
  const p = ctx.env.DB.prepare('INSERT INTO activity (actor, role, action, entity, entity_id, detail) VALUES (?,?,?,?,?,?)')
    .bind(String(u.u).slice(0, 40), u.r, action, entity, entityId == null ? null : String(entityId), detail ? String(detail).slice(0, 300) : null)
    .run().catch(() => {});
  if (ctx.waitUntil) ctx.waitUntil(p); return p;
}

export { json };
