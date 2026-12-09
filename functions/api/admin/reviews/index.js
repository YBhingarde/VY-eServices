import { json } from '../../../../lib/util.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT id, name, rating, comment, tool, lang, status, created_at FROM reviews ORDER BY id DESC LIMIT 300').all();
  return json({ ok: true, items: results });
}
