// Upload an image (sent as a data URL, already compressed in the browser)
import { logAct } from '../../../lib/auth.js';
import { json, bad, body } from '../../../lib/util.js';

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const { data } = await body(request);
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data || '');
  if (!m) return bad('invalid_image');
  const size = Math.floor((m[2].length * 3) / 4);
  if (size > 900 * 1024) return bad('too_large');
  const r = await env.DB.prepare('INSERT INTO media (mime, data, size) VALUES (?,?,?)').bind(m[1], m[2], size).run();
  logAct(ctx, 'create', 'media', r.meta.last_row_id, Math.round(size / 1024) + ' KB');
  return json({ ok: true, id: r.meta.last_row_id, url: '/api/media/' + r.meta.last_row_id });
}
