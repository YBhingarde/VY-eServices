import { json, bad, body } from '../../../../lib/util.js';
import { logAct } from '../../../../lib/auth.js';
import { cleanBharti, BH_FIELDS } from '../../../../lib/bharti.js';
import { cleanElig, eligStmt, tgAnnounce, pathOf } from '../../../../lib/growth.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT b.*, e.min_age el_min, e.max_age el_max, e.qual el_qual, e.gender el_gender
       FROM bharti b LEFT JOIN bharti_elig e ON e.bharti_id = b.id ORDER BY b.id DESC LIMIT 300`
  ).all();
  return json({ ok: true, items: results.map((r) => ({ ...r, url: pathOf('bharti', r) })) });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const raw = await body(request);
  const b = cleanBharti(raw), e = cleanElig(raw);
  if (!b.title_mr) return bad('title_required');
  if (!e) return bad('invalid_elig');
  const r = await env.DB.prepare(
    `INSERT INTO bharti (${BH_FIELDS.join(',')}) VALUES (${BH_FIELDS.map(() => '?').join(',')})`
  ).bind(...BH_FIELDS.map((f) => b[f])).run();
  const id = r.meta.last_row_id;
  if (!e.empty) await eligStmt(env, id, e).run();
  logAct(ctx, 'create', 'bharti', id, b.title_mr);
  tgAnnounce(ctx, 'bharti', { ...b, id }); // Telegram channel post, never blocks the save
  return json({ ok: true, id, url: pathOf('bharti', { ...b, id }) });
}
