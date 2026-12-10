import { json, bad, body, str, WORK } from '../../../../lib/util.js';
import { cleanBill, EDIT_FIELDS, recalc, upsertCustomer, dueStmt } from '../../../../lib/bills.js';
import { isAdmin, forbidden, logAct } from '../../../../lib/auth.js';

const getId = (params) => parseInt(params.id, 10) || 0;

export async function onRequestGet({ env, params }) {
  const id = getId(params);
  const [b, p, d] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(id),
    env.DB.prepare('SELECT id, amount, mode, pay_date, note, created_by, created_at FROM payments WHERE bill_id = ? ORDER BY pay_date, id').bind(id),
    env.DB.prepare('SELECT due_date FROM work_due WHERE bill_id = ?').bind(id),
  ]);
  const row = b.results[0];
  if (!row) return bad('not_found', 404);
  return json({ ok: true, item: { ...row, due_date: d.results[0] ? d.results[0].due_date : null }, payments: p.results });
}

export async function onRequestPut(ctx) {
  const { request, env, params } = ctx;
  const id = getId(params), raw = await body(request);
  const cur = await env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(id).first();
  if (!cur) return bad('not_found', 404);

  // Staff: only the work status, reference number, note and due date can change
  if (!isAdmin(ctx)) {
    const work = WORK.includes(raw.work_status) ? raw.work_status : cur.work_status;
    const stmts = [env.DB.prepare(`UPDATE bills SET work_status = ?, ref_no = ?, note = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(work, 'ref_no' in raw ? str(raw.ref_no, 80) : cur.ref_no, 'note' in raw ? str(raw.note, 500) : cur.note, id)];
    if ('due_date' in raw) stmts.push(dueStmt(env, id, raw.due_date));
    await env.DB.batch(stmts);
    logAct(ctx, 'update', 'bill', id, `${cur.receipt_no} · work: ${work}`);
    return json({ ok: true });
  }

  const b = cleanBill(raw);
  if (!b.customer_name || b.mobile.length !== 10 || !b.service_name) return bad('invalid');
  // "Paid" typed in the bill form: the difference to the payments ledger is stored as a correction row
  const sum = (await env.DB.prepare('SELECT COALESCE(SUM(amount), 0) s FROM payments WHERE bill_id = ?').bind(id).first()).s;
  const stmts = [env.DB.prepare(`UPDATE bills SET ${EDIT_FIELDS.map((f) => f + '=?').join(',')}, updated_at = datetime('now') WHERE id = ?`)
    .bind(...EDIT_FIELDS.map((f) => b[f]), id), upsertCustomer(env, b)];
  const diff = Math.round((b.paid - Math.min(sum, b.total)) * 100) / 100;
  if (Math.abs(diff) >= 0.01) stmts.push(env.DB.prepare('INSERT INTO payments (bill_id, amount, mode, pay_date, note, created_by) VALUES (?,?,?,date(\'now\',\'+330 minutes\'),?,?)')
    .bind(id, diff, b.payment_mode, 'edit', ctx.user.u));
  if ('due_date' in raw) stmts.push(dueStmt(env, id, raw.due_date));
  stmts.push(...recalc(env, id));
  await env.DB.batch(stmts);
  const changed = EDIT_FIELDS.filter((f) => String(cur[f] ?? '') !== String(b[f] ?? '')).join(', ');
  logAct(ctx, 'update', 'bill', id, `${cur.receipt_no}${changed ? ' · ' + changed : ''}${diff ? ' · paid ' + (diff > 0 ? '+' : '') + diff : ''}`);
  return json({ ok: true });
}

export async function onRequestDelete(ctx) {
  if (!isAdmin(ctx)) return forbidden();
  const { env, params } = ctx, id = getId(params);
  const cur = await env.DB.prepare('SELECT receipt_no, customer_name, total FROM bills WHERE id = ?').bind(id).first();
  if (!cur) return bad('not_found', 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM bills WHERE id = ?').bind(id),
    env.DB.prepare('DELETE FROM payments WHERE bill_id = ?').bind(id),
    env.DB.prepare('DELETE FROM work_due WHERE bill_id = ?').bind(id),
  ]);
  logAct(ctx, 'delete', 'bill', id, `${cur.receipt_no} · ${cur.customer_name} · ₹${cur.total}`);
  return json({ ok: true });
}
