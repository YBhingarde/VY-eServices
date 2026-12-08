// Public: customer work status (only when Receipt No. and mobile both match)
import { json, bad, str } from '../../lib/util.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const receipt = str(u.searchParams.get('receipt'), 40).toUpperCase();
  const mobile = str(u.searchParams.get('mobile'), 15).replace(/\D/g, '').slice(-10);
  if (!receipt || mobile.length !== 10) return bad('invalid');
  const row = await env.DB.prepare(
    `SELECT receipt_no, bill_date, service_name, work_status, pay_status, total, paid, updated_at
       FROM bills WHERE receipt_no = ? AND substr(mobile, -10) = ?`
  ).bind(receipt, mobile).first();
  if (!row) return json({ ok: false, error: 'not_found' }, 404);
  return json({ ok: true, item: row });
}
