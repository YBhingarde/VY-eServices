import { json, bad, body } from '../../../../lib/util.js';
import { logAct } from '../../../../lib/auth.js';
import { cleanBharti, BH_FIELDS } from '../../../../lib/bharti.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM bharti ORDER BY id DESC LIMIT 300').all();
  return json({ ok: true, items: results });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const b = cleanBharti(await body(request));
  if (!b.title_mr) return bad('title_required');
  const r = await env.DB.prepare(
    `INSERT INTO bharti (${BH_FIELDS.join(',')}) VALUES (${BH_FIELDS.map(() => '?').join(',')})`
  ).bind(...BH_FIELDS.map((f) => b[f])).run();
  logAct(ctx, 'create', 'bharti', r.meta.last_row_id, b.title_mr);
  return json({ ok: true, id: r.meta.last_row_id });
}
