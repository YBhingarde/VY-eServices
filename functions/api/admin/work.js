// To-do (unfinished work), leads (call-back requests), reminders
import { json, bad, body, str, isDate, todayIST } from '../../../lib/util.js';
import { isAdmin, forbidden, logAct } from '../../../lib/auth.js';

// Unfinished work: due date first (overdue on top), then bills without a due date, oldest first
export const todo = {
  async onRequestGet({ env }) {
    const { results } = await env.DB.prepare(
      `SELECT b.id, b.receipt_no, b.bill_date, b.customer_name, b.mobile, b.service_name, b.ref_no, b.work_status, b.pay_status, b.total, b.paid, d.due_date
         FROM bills b LEFT JOIN work_due d ON d.bill_id = b.id
        WHERE b.work_status != 'done'
        ORDER BY CASE WHEN d.due_date IS NULL THEN 1 ELSE 0 END, d.due_date, b.bill_date, b.id LIMIT 200`).all();
    return json({ ok: true, today: todayIST(), items: results });
  },
};

const LEAD_ST = ['new', 'called', 'done'];
export const leads = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), st = u.searchParams.get('status');
    const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
    const w = LEAD_ST.includes(st) ? 'WHERE status = ?' : '', args = w ? [st] : [];
    const [list, cnt] = await env.DB.batch([
      env.DB.prepare(`SELECT id, name, mobile, service, message, lang, status, created_at, updated_at FROM leads ${w} ORDER BY CASE status WHEN 'new' THEN 0 WHEN 'called' THEN 1 ELSE 2 END, id DESC LIMIT 50 OFFSET ?`).bind(...args, offset),
      env.DB.prepare(`SELECT COUNT(*) n FROM leads ${w}`).bind(...args),
    ]);
    return json({ ok: true, items: list.results, total: cnt.results[0].n });
  },
};
export const leadId = {
  async onRequestPut(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0, { status } = await body(ctx.request);
    if (!LEAD_ST.includes(status)) return bad('invalid');
    const r = await ctx.env.DB.prepare(`UPDATE leads SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(status, id).run();
    if (!r.meta.changes) return bad('not_found', 404);
    logAct(ctx, 'update', 'lead', id, status);
    return json({ ok: true });
  },
  async onRequestDelete(ctx) {
    if (!isAdmin(ctx)) return forbidden();
    const id = parseInt(ctx.params.id, 10) || 0;
    await ctx.env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'lead', id);
    return json({ ok: true });
  },
};

const cleanRem = (r) => ({
  name: str(r.name, 120), mobile: str(r.mobile, 15).replace(/\D/g, '').slice(-10), title: str(r.title, 200),
  due_date: isDate(r.due_date) ? r.due_date : '', note: str(r.note, 500), done: r.done ? 1 : 0,
});
// Reminder list for the day: overdue, today and the next 3 days. Bharti last dates are added automatically.
export const reminders = {
  async onRequestGet({ env }) {
    const today = todayIST();
    const [rem, bh] = await env.DB.batch([
      env.DB.prepare(`SELECT * FROM reminders WHERE done = 0 AND due_date <= date(?, '+3 days') ORDER BY due_date, id LIMIT 200`).bind(today),
      env.DB.prepare(`SELECT id, title_mr, title_hi, title_en, last_date, official_link FROM bharti WHERE active = 1 AND last_date IS NOT NULL AND last_date BETWEEN ? AND date(?, '+3 days') ORDER BY last_date`).bind(today, today),
    ]);
    return json({ ok: true, today, items: rem.results, bharti: bh.results });
  },
  async onRequestPost(ctx) {
    const r = cleanRem(await body(ctx.request));
    if (r.name.length < 2 || !r.title || !r.due_date || (r.mobile && r.mobile.length !== 10)) return bad('invalid');
    const x = await ctx.env.DB.prepare('INSERT INTO reminders (name, mobile, title, due_date, note) VALUES (?,?,?,?,?)').bind(r.name, r.mobile, r.title, r.due_date, r.note).run();
    logAct(ctx, 'create', 'reminder', x.meta.last_row_id, `${r.name} · ${r.title} · ${r.due_date}`);
    return json({ ok: true, id: x.meta.last_row_id });
  },
};
export const reminderId = {
  async onRequestPut(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0, raw = await body(ctx.request);
    const cur = await ctx.env.DB.prepare('SELECT * FROM reminders WHERE id = ?').bind(id).first();
    if (!cur) return bad('not_found', 404);
    const r = cleanRem({ ...cur, ...raw });
    if (r.name.length < 2 || !r.title || !r.due_date || (r.mobile && r.mobile.length !== 10)) return bad('invalid');
    await ctx.env.DB.prepare('UPDATE reminders SET name=?, mobile=?, title=?, due_date=?, note=?, done=? WHERE id=?').bind(r.name, r.mobile, r.title, r.due_date, r.note, r.done, id).run();
    logAct(ctx, 'update', 'reminder', id, r.done ? 'done' : r.due_date);
    return json({ ok: true });
  },
  async onRequestDelete(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0;
    await ctx.env.DB.prepare('DELETE FROM reminders WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'reminder', id);
    return json({ ok: true });
  },
};
