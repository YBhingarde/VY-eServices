import { json, bad, body, str, isDate } from '../../../../lib/util.js';
import { cleanBill, BILL_FIELDS } from '../../../../lib/bills.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const q = str(u.searchParams.get('q'), 60);
  const from = u.searchParams.get('from'), to = u.searchParams.get('to');
  const work = u.searchParams.get('work'), pay = u.searchParams.get('pay');
  const limit = Math.min(parseInt(u.searchParams.get('limit') || '50', 10) || 50, 200);
  const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
  const where = [], args = [];
  if (q) { where.push('(customer_name LIKE ? OR mobile LIKE ? OR receipt_no LIKE ? OR service_name LIKE ? OR ref_no LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l, l); }
  if (isDate(from)) { where.push('bill_date >= ?'); args.push(from); }
  if (isDate(to)) { where.push('bill_date <= ?'); args.push(to); }
  if (work) { where.push('work_status = ?'); args.push(work); }
  if (pay) { where.push('pay_status = ?'); args.push(pay); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const { results } = await env.DB.prepare(`SELECT * FROM bills ${w} ORDER BY id DESC LIMIT ? OFFSET ?`).bind(...args, limit, offset).all();
  const c = await env.DB.prepare(`SELECT COUNT(*) AS n FROM bills ${w}`).bind(...args).first();
  return json({ ok: true, items: results, total: c.n });
}

export async function onRequestPost({ request, env }) {
  const b = cleanBill(await body(request));
  if (!b.customer_name || b.mobile.length !== 10 || !b.service_name) return bad('name_mobile_service_required');
  const r = await env.DB.prepare(
    `INSERT INTO bills (${BILL_FIELDS.join(',')}) VALUES (${BILL_FIELDS.map(() => '?').join(',')})`
  ).bind(...BILL_FIELDS.map((f) => b[f])).run();
  const id = r.meta.last_row_id;
  const receipt_no = `VY-${b.bill_date.slice(0, 4)}-${String(id).padStart(4, '0')}`;
  await env.DB.prepare('UPDATE bills SET receipt_no = ? WHERE id = ?').bind(receipt_no, id).run();
  return json({ ok: true, id, receipt_no });
}
