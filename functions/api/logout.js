import { json } from '../../lib/util.js';
export const onRequestPost = () =>
  json({ ok: true }, 200, { 'set-cookie': 'vy_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' });
