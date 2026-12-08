// /api/admin/* : login शिवाय कोणालाही access नाही
import { bad, checkToken, getCookie } from '../../../lib/util.js';

export async function onRequest({ request, env, next }) {
  const ok = await checkToken(env.SESSION_SECRET, getCookie(request, 'vy_admin'));
  if (!ok) return bad('unauthorized', 401);
  return next();
}
