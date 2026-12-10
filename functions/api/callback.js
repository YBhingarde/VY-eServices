// Public: call-back request from the website (same protection as reviews)
import { json, bad, body, str } from '../../lib/util.js';
import { ipHash } from '../../lib/auth.js';

export const NO_LINKS = /https?:\/\/|www\.|<[^>]*>|\.(com|in|net|org|xyz|ru)\b/i;

export async function onRequestPost({ request, env }) {
  const b = await body(request);
  const name = str(b.name, 60).replace(/\s+/g, ' ');
  const mobile = str(b.mobile, 15).replace(/\D/g, '').slice(-10);
  const service = str(b.service, 80), message = str(b.message, 300);
  if (name.length < 2 || !/^[6-9]\d{9}$/.test(mobile)) return bad('invalid');
  if (NO_LINKS.test(name + ' ' + service + ' ' + message)) return bad('links_not_allowed');
  const ip = await ipHash(request, env.SESSION_SECRET);
  const recent = await env.DB.prepare(`SELECT COUNT(*) n FROM leads WHERE ip_hash = ? AND created_at > datetime('now', '-1 day')`).bind(ip).first();
  if (recent.n >= 3) return bad('too_many', 429);
  await env.DB.prepare('INSERT INTO leads (name, mobile, service, message, lang, ip_hash) VALUES (?,?,?,?,?,?)')
    .bind(name, mobile, service, message, ['mr', 'hi', 'en'].includes(b.lang) ? b.lang : 'mr', ip).run();
  return json({ ok: true });
}
