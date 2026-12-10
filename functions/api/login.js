// Login: admin (ADMIN_PASSWORD, username empty or "admin", + 6-digit code when 2FA is on) or staff (username + PIN).
// Lockout: 5 failures for one hashed IP + username (or 20 for one IP) → 15 minutes (lib/security.js).
import { json, bad, body, safeEqual } from '../../lib/util.js';
import { makeSession, cookie, checkPin, logAct, ipHash } from '../../lib/auth.js';
import { lockKeys, lockedFor, recordFail, clearFails, kvGet, kvSet, verifyTotp } from '../../lib/security.js';

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return bad('server_not_configured', 500);
  const b = await body(request);
  const username = String(b.username || '').trim().toLowerCase().slice(0, 30);
  const password = String(b.password || '').slice(0, 200);
  const code = String(b.code || '').replace(/\s/g, '').slice(0, 8);
  const isAdminLogin = !username || username === 'admin';
  const keys = lockKeys(await ipHash(request, env.SESSION_SECRET), isAdminLogin ? 'admin' : username);

  const wait = await lockedFor(env, keys);
  if (wait > 0) return json({ ok: false, error: 'locked', retry_after: wait }, 429, { 'retry-after': String(wait) });
  await new Promise((r) => setTimeout(r, 300)); // slow down guessing (wall time only, no CPU)

  const fail = async (error) => { await recordFail(env, keys); return bad(error, 401); };
  let sess = null;
  if (isAdminLogin) {
    if (!password || !(await safeEqual(password, env.ADMIN_PASSWORD))) return fail('wrong_password');
    const secret = await kvGet(env, 'totp_secret');
    if (secret) {
      if (!code) return bad('otp_required', 401); // password was right: ask for the code (not counted as a failure)
      const step = await verifyTotp(secret, code, +((await kvGet(env, 'totp_last')) || -1));
      if (step < 0) return fail('wrong_otp');
      await kvSet(env, 'totp_last', step).run();
    }
    sess = { r: 'admin', u: 'admin', id: 0 };
  } else {
    const s = await env.DB.prepare('SELECT id, username, name, pin_hash, salt, pin_ver, active FROM staff WHERE username = ?').bind(username).first();
    if (!(s && s.active && password && (await checkPin(password, s.pin_hash, s.salt)))) return fail('wrong_password');
    sess = { r: 'staff', u: s.username, id: s.id, v: s.pin_ver || 0 };
    ctx.waitUntil(env.DB.prepare(`UPDATE staff SET last_login = datetime('now') WHERE id = ?`).bind(s.id).run());
  }
  ctx.waitUntil(clearFails(env, keys));
  ctx.user = sess; logAct(ctx, 'login', 'session', null, sess.r);
  return json({ ok: true, role: sess.r, user: sess.u }, 200, { 'set-cookie': cookie(request, await makeSession(env.SESSION_SECRET, sess, 7), 7 * 86400) });
}
