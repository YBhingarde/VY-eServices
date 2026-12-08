import { json, bad, body } from '../../../../lib/util.js';
import { cleanBill, BILL_FIELDS } from '../../../../lib/bills.js';

export async function onRequestGet({ env, params }) {
  const row = await env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(parseInt(params.id, 10)).first();
  return row ? json({ ok: true, item: row }) : bad('not_found', 404);
}

export async function onRequestPut({ request, env, params }) {
  const id = parseInt(params.id, 10);
  const b = cleanBill(await body(request));
  if (!id || !b.customer_name || b.mobile.length !== 10 || !b.service_name) return bad('invalid');
  await env.DB.prepare(
    `UPDATE bills SET ${BILL_FIELDS.map((f) => f + '=?').join(',')}, updated_at = datetime('now') WHERE id = ?`
  ).bind(...BILL_FIELDS.map((f) => b[f]), id).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM bills WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return json({ ok: true });
}
