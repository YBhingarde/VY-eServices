import { logAct } from '../../../../lib/auth.js';
import { json, bad, body } from '../../../../lib/util.js';

export async function onRequestPut(ctx) {
  const { request, env, params } = ctx;
  const { status } = await body(request);
  if (!['approved', 'pending', 'hidden'].includes(status)) return bad('invalid');
  await env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(status, parseInt(params.id, 10)).run();
  logAct(ctx, 'update', 'review', params.id, status);
  return json({ ok: true });
}

export async function onRequestDelete(ctx) {
  const { env, params } = ctx;
  await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(parseInt(params.id, 10)).run();
  logAct(ctx, 'delete', 'review', params.id);
  return json({ ok: true });
}
