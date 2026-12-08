import { json, bad, body, makeToken, safeEqual } from '../../lib/util.js';

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return bad('server_not_configured', 500);
  const { password } = await body(request);
  await new Promise((r) => setTimeout(r, 400)); // brute-force थोडं हळू करण्यासाठी
  if (!password || !(await safeEqual(password, env.ADMIN_PASSWORD))) return bad('wrong_password', 401);
  const token = await makeToken(env.SESSION_SECRET, 7);
  const secure = new URL(request.url).protocol === 'https:' ? ' Secure;' : '';
  return json({ ok: true }, 200, {
    'set-cookie': `vy_admin=${token}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${7 * 86400}`,
  });
}
