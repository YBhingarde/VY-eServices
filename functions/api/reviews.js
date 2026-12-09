// Public: submit a review (auto-published unless disabled in settings)
import { json, bad, body, str } from '../../lib/util.js';
import { getSettings } from '../../lib/site.js';

async function ipHash(request, secret) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|' + (secret || 'vy')));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  const b = await body(request);
  const name = str(b.name, 40).replace(/\s+/g, ' ');
  const comment = str(b.comment, 300);
  const rating = parseInt(b.rating, 10);
  if (name.length < 2 || !(rating >= 1 && rating <= 5)) return bad('invalid');
  if (/https?:\/\/|www\.|<[^>]+>/i.test(name + ' ' + comment)) return bad('links_not_allowed');
  const ip = await ipHash(request, env.SESSION_SECRET);
  const recent = await env.DB.prepare(`SELECT COUNT(*) n FROM reviews WHERE ip_hash = ? AND created_at > datetime('now', '-1 day')`).bind(ip).first();
  if (recent.n >= 3) return bad('too_many', 429);
  const s = await getSettings(env);
  const status = s.reviews_auto === '0' ? 'pending' : 'approved';
  await env.DB.prepare('INSERT INTO reviews (name, rating, comment, tool, lang, status, ip_hash) VALUES (?,?,?,?,?,?,?)')
    .bind(name, rating, comment, str(b.tool, 40), str(b.lang, 5), status, ip).run();
  return json({ ok: true, status });
}
