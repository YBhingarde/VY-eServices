// Customers: list/search (/api/admin/customers), one customer with history (/api/admin/customers/:id)
import { json, bad, body, str } from '../../../lib/util.js';
import { isAdmin, forbidden, logAct } from '../../../lib/auth.js';

const clean = (c) => ({
  name: str(c.name, 120), mobile: str(c.mobile, 15).replace(/\D/g, '').slice(-10),
  address: str(c.address, 300), notes: str(c.notes, 1000),
});

export const customers = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url);
    const mobile = str(u.searchParams.get('mobile'), 15).replace(/\D/g, '');
    if (mobile) { // exact lookup used by the bill form
      if (mobile.length !== 10) return bad('invalid_mobile');
      const c = await env.DB.prepare('SELECT * FROM customers WHERE mobile = ?').bind(mobile).first();
      return json({ ok: true, item: c || null });
    }
    const q = str(u.searchParams.get('q'), 60);
    const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
    const limit = Math.min(parseInt(u.searchParams.get('limit') || '30', 10) || 30, 100);
    const w = q ? 'WHERE c.name LIKE ? OR c.mobile LIKE ? OR c.address LIKE ?' : '';
    const args = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
    const [list, cnt] = await env.DB.batch([
      env.DB.prepare(`SELECT c.*, (SELECT COUNT(*) FROM bills b WHERE b.mobile = c.mobile) bills,
          (SELECT COALESCE(SUM(b.total - b.paid), 0) FROM bills b WHERE b.mobile = c.mobile) due,
          (SELECT MAX(b.bill_date) FROM bills b WHERE b.mobile = c.mobile) last_bill
        FROM customers c ${w} ORDER BY c.updated_at DESC, c.id DESC LIMIT ? OFFSET ?`).bind(...args, limit, offset),
      env.DB.prepare(`SELECT COUNT(*) n FROM customers c ${w}`).bind(...args),
    ]);
    return json({ ok: true, items: list.results, total: cnt.results[0].n });
  },
  async onRequestPost(ctx) {
    const c = clean(await body(ctx.request));
    if (c.name.length < 2 || c.mobile.length !== 10) return bad('name_mobile_required');
    const r = await ctx.env.DB.prepare('INSERT OR IGNORE INTO customers (name, mobile, address, notes) VALUES (?,?,?,?)').bind(c.name, c.mobile, c.address, c.notes).run();
    if (!r.meta.changes) return bad('mobile_exists', 409);
    logAct(ctx, 'create', 'customer', r.meta.last_row_id, `${c.name} · ${c.mobile}`);
    return json({ ok: true, id: r.meta.last_row_id });
  },
};

export const customerId = {
  async onRequestGet({ env, params }) {
    const id = parseInt(params.id, 10) || 0;
    const c = await env.DB.prepare('SELECT * FROM customers WHERE id = ?').bind(id).first();
    if (!c) return bad('not_found', 404);
    const [bills, svc] = await env.DB.batch([
      env.DB.prepare(`SELECT id, receipt_no, bill_date, service_name, ref_no, total, paid, pay_status, work_status FROM bills WHERE mobile = ? ORDER BY id DESC LIMIT 200`).bind(c.mobile),
      env.DB.prepare(`SELECT service_name, COUNT(*) n, SUM(total) total FROM bills WHERE mobile = ? GROUP BY service_name ORDER BY n DESC LIMIT 30`).bind(c.mobile),
    ]);
    return json({ ok: true, item: c, bills: bills.results, services: svc.results });
  },
  async onRequestPut(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0, c = clean(await body(ctx.request));
    if (c.name.length < 2 || c.mobile.length !== 10) return bad('name_mobile_required');
    const cur = await ctx.env.DB.prepare('SELECT mobile FROM customers WHERE id = ?').bind(id).first();
    if (!cur) return bad('not_found', 404);
    const clash = await ctx.env.DB.prepare('SELECT id FROM customers WHERE mobile = ? AND id != ?').bind(c.mobile, id).first();
    if (clash) return bad('mobile_exists', 409);
    const stmts = [ctx.env.DB.prepare(`UPDATE customers SET name=?, mobile=?, address=?, notes=?, updated_at=datetime('now') WHERE id=?`).bind(c.name, c.mobile, c.address, c.notes, id)];
    // A changed mobile number moves the bill history with it
    if (cur.mobile !== c.mobile) stmts.push(ctx.env.DB.prepare('UPDATE bills SET mobile = ? WHERE mobile = ?').bind(c.mobile, cur.mobile));
    await ctx.env.DB.batch(stmts);
    logAct(ctx, 'update', 'customer', id, `${c.name} · ${c.mobile}`);
    return json({ ok: true });
  },
  async onRequestDelete(ctx) {
    if (!isAdmin(ctx)) return forbidden();
    const id = parseInt(ctx.params.id, 10) || 0;
    const c = await ctx.env.DB.prepare('SELECT name, mobile FROM customers WHERE id = ?').bind(id).first();
    if (!c) return bad('not_found', 404);
    await ctx.env.DB.prepare('DELETE FROM customers WHERE id = ?').bind(id).run(); // bills are kept
    logAct(ctx, 'delete', 'customer', id, `${c.name} · ${c.mobile}`);
    return json({ ok: true });
  },
};
