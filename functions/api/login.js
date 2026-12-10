// Login: admin (ADMIN_PASSWORD, username empty or "admin") or staff (username + PIN)
import { json, bad, body, safeEqual } from '../../lib/util.js';
import { makeSession, cookie, checkPin, logAct } from '../../lib/auth.js';

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return bad('server_not_configured', 500);
  const b = await body(request);
  const username = String(b.username || '').trim().toLowerCase().slice(0, 30);
  const password = String(b.password || '').slice(0, 200);
  await new Promise((r) => setTimeout(r, 300)); // slow down guessing (wall time only, no CPU)

  let sess = null;
  if (!username || username === 'admin') {
    if (password && (await safeEqual(password, env.ADMIN_PASSWORD))) sess = { r: 'admin', u: 'admin', id: 0 };
  } else {
    const s = await env.DB.prepare('SELECT id, username, name, pin_hash, salt, pin_ver, active FROM staff WHERE username = ?').bind(username).first();
    if (s && s.active && password && (await checkPin(password, s.pin_hash, s.salt))) {
      sess = { r: 'staff', u: s.username, id: s.id, v: s.pin_ver || 0 };
      ctx.waitUntil(env.DB.prepare(`UPDATE staff SET last_login = datetime('now') WHERE id = ?`).bind(s.id).run());
    }
  }
  if (!sess) return bad('wrong_password', 401);
  ctx.user = sess; logAct(ctx, 'login', 'session', null, sess.r);
  return json({ ok: true, role: sess.r, user: sess.u }, 200, { 'set-cookie': cookie(request, await makeSession(env.SESSION_SECRET, sess, 7), 7 * 86400) });
}
