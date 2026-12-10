// Payments: add a payment to a bill (/api/admin/bills/:id/payments), delete one (/api/admin/payments/:id, admin only),
// and the pending-payments list (/api/admin/dues)
import { json, bad, body, str } from '../../../lib/util.js';
import { recalc, cleanPayment } from '../../../lib/bills.js';
import { isAdmin, forbidden, logAct } from '../../../lib/auth.js';

export async function addPayment(ctx) {
  const { request, env, params } = ctx;
  const id = parseInt(params.id, 10) || 0;
  const bill = await env.DB.prepare('SELECT id, receipt_no, total, paid FROM bills WHERE id = ?').bind(id).first();
  if (!bill) return bad('not_found', 404);
  const p = cleanPayment(await body(request), Math.max(0, bill.total - bill.paid));
  if (!p) return bad('invalid_amount');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO payments (bill_id, amount, mode, pay_date, note, created_by) VALUES (?,?,?,?,?,?)').bind(id, p.amount, p.mode, p.pay_date, p.note, ctx.user.u),
    ...recalc(env, id),
  ]);
  logAct(ctx, 'create', 'payment', id, `${bill.receipt_no} · ₹${p.amount} ${p.mode}`);
  const row = await env.DB.prepare('SELECT paid, pay_status FROM bills WHERE id = ?').bind(id).first();
  return json({ ok: true, ...row });
}
export const billPayments = { onRequestPost: addPayment };

export const paymentId = {
  async onRequestDelete(ctx) {
    if (!isAdmin(ctx)) return forbidden();
    const { env, params } = ctx, id = parseInt(params.id, 10) || 0;
    const p = await env.DB.prepare('SELECT bill_id, amount FROM payments WHERE id = ?').bind(id).first();
    if (!p) return bad('not_found', 404);
    await env.DB.batch([env.DB.prepare('DELETE FROM payments WHERE id = ?').bind(id), ...recalc(env, p.bill_id)]);
    logAct(ctx, 'delete', 'payment', p.bill_id, `₹${p.amount}`);
    return json({ ok: true });
  },
};

// Pending payments: unpaid / partly paid bills, oldest first, with the grand total due
export const dues = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url);
    const q = str(u.searchParams.get('q'), 60);
    const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
    const where = ["pay_status != 'paid'", 'total > paid'], args = [];
    if (q) { where.push('(customer_name LIKE ? OR mobile LIKE ? OR receipt_no LIKE ?)'); const l = `%${q}%`; args.push(l, l, l); }
    const w = 'WHERE ' + where.join(' AND ');
    const [list, sum] = await env.DB.batch([
      env.DB.prepare(`SELECT id, receipt_no, bill_date, customer_name, mobile, service_name, total, paid, pay_status, work_status FROM bills ${w} ORDER BY bill_date, id LIMIT 50 OFFSET ?`).bind(...args, offset),
      env.DB.prepare(`SELECT COUNT(*) n, COALESCE(SUM(total - paid), 0) due FROM bills ${w}`).bind(...args),
    ]);
    return json({ ok: true, items: list.results, total: sum.results[0].n, due: sum.results[0].due });
  },
};
