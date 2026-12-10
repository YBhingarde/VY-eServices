import { json, bad, body } from '../../../../lib/util.js';
import { logAct } from '../../../../lib/auth.js';
import { cleanBharti, BH_FIELDS } from '../../../../lib/bharti.js';

export async function onRequestPut(ctx) {
  const { request, env, params } = ctx;
  const id = parseInt(params.id, 10);
  const b = cleanBharti(await body(request));
  if (!id || !b.title_mr) return bad('invalid');
  await env.DB.prepare(
    `UPDATE bharti SET ${BH_FIELDS.map((f) => f + '=?').join(',')}, updated_at = datetime('now') WHERE id = ?`
  ).bind(...BH_FIELDS.map((f) => b[f]), id).run();
  logAct(ctx, 'update', 'bharti', id, b.title_mr);
  return json({ ok: true });
}

export async function onRequestDelete(ctx) {
  const { env, params } = ctx, id = parseInt(params.id, 10) || 0;
  await env.DB.prepare('DELETE FROM bharti WHERE id = ?').bind(id).run();
  logAct(ctx, 'delete', 'bharti', id);
  return json({ ok: true });
}
