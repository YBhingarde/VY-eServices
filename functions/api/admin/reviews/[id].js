import { json, bad, body } from '../../../../lib/util.js';

export async function onRequestPut({ request, env, params }) {
  const { status } = await body(request);
  if (!['approved', 'pending', 'hidden'].includes(status)) return bad('invalid');
  await env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(status, parseInt(params.id, 10)).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return json({ ok: true });
}
