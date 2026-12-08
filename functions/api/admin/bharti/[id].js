import { json, bad, body } from '../../../../lib/util.js';
import { cleanBharti, BH_FIELDS } from '../../../../lib/bharti.js';

export async function onRequestPut({ request, env, params }) {
  const id = parseInt(params.id, 10);
  const b = cleanBharti(await body(request));
  if (!id || !b.title_mr) return bad('invalid');
  await env.DB.prepare(
    `UPDATE bharti SET ${BH_FIELDS.map((f) => f + '=?').join(',')}, updated_at = datetime('now') WHERE id = ?`
  ).bind(...BH_FIELDS.map((f) => b[f]), id).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM bharti WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return json({ ok: true });
}
