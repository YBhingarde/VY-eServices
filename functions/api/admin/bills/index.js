import { json, bad, body, str, isDate } from '../../../../lib/util.js';
import { cleanBill, BILL_FIELDS, upsertCustomer, dueStmt } from '../../../../lib/bills.js';
import { logAct } from '../../../../lib/auth.js';

const WORKS = ['received', 'in_progress', 'done', 'open'], PAYS = ['paid', 'partial', 'pending', 'due'];

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const q = str(u.searchParams.get('q'), 60);
  const from = u.searchParams.get('from'), to = u.searchParams.get('to');
  const work = u.searchParams.get('work'), pay = u.searchParams.get('pay');
  const mobile = str(u.searchParams.get('mobile'), 15).replace(/\D/g, '');
  const limit = Math.min(parseInt(u.searchParams.get('limit') || '50', 10) || 50, 200);
  const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
  const where = [], args = [];
  if (q) { where.push('(customer_name LIKE ? OR mobile LIKE ? OR receipt_no LIKE ? OR service_name LIKE ? OR ref_no LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l, l); }
  if (isDate(from)) { where.push('bill_date >= ?'); args.push(from); }
  if (isDate(to)) { where.push('bill_date <= ?'); args.push(to); }
  if (mobile.length === 10) { where.push('mobile = ?'); args.push(mobile); }
  if (WORKS.includes(work)) { if (work === 'open') where.push("work_status != 'done'"); else { where.push('work_status = ?'); args.push(work); } }
  if (PAYS.includes(pay)) { if (pay === 'due') where.push("pay_status != 'paid'"); else { where.push('pay_status = ?'); args.push(pay); } }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [list, c] = await env.DB.batch([
    env.DB.prepare(`SELECT b.*, d.due_date FROM bills b LEFT JOIN work_due d ON d.bill_id = b.id ${w} ORDER BY b.id DESC LIMIT ? OFFSET ?`).bind(...args, limit, offset),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM bills ${w}`).bind(...args),
  ]);
  return json({ ok: true, items: list.results, total: c.results[0].n });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const raw = await body(request);
  const b = cleanBill(raw);
  if (!b.customer_name || b.mobile.length !== 10 || !b.service_name) return bad('name_mobile_service_required');
  const r = await env.DB.prepare(
    `INSERT INTO bills (${BILL_FIELDS.join(',')}) VALUES (${BILL_FIELDS.map(() => '?').join(',')})`
  ).bind(...BILL_FIELDS.map((f) => b[f])).run();
  const id = r.meta.last_row_id;
  const receipt_no = `VY-${b.bill_date.slice(0, 4)}-${String(id).padStart(4, '0')}`;
  const stmts = [env.DB.prepare('UPDATE bills SET receipt_no = ? WHERE id = ?').bind(receipt_no, id), upsertCustomer(env, b)];
  if (b.paid > 0) stmts.push(env.DB.prepare('INSERT INTO payments (bill_id, amount, mode, pay_date, note, created_by) VALUES (?,?,?,?,?,?)')
    .bind(id, b.paid, b.payment_mode, b.bill_date, 'bill', ctx.user ? ctx.user.u : null));
  if (isDate(raw.due_date)) stmts.push(dueStmt(env, id, raw.due_date));
  await env.DB.batch(stmts);
  logAct(ctx, 'create', 'bill', id, `${receipt_no} · ${b.customer_name} · ₹${b.total}`);
  return json({ ok: true, id, receipt_no });
}
