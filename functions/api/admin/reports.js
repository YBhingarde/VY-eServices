// Monthly income report + daily cash book (admin only)
import { json, bad, body, str, num, isDate, todayIST } from '../../../lib/util.js';
import { logAct } from '../../../lib/auth.js';

const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
const EARN = 'service_charge + other_charge - discount';
const csvEsc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

export const reports = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url);
    const month = isMonth(u.searchParams.get('month')) ? u.searchParams.get('month') : todayIST().slice(0, 7);
    const [tot, days, top, col, months, exp] = await env.DB.batch([
      env.DB.prepare(`SELECT COUNT(*) n, COALESCE(SUM(govt_fee),0) govt, COALESCE(SUM(${EARN}),0) earn, COALESCE(SUM(total),0) total, COALESCE(SUM(total-paid),0) due FROM bills WHERE substr(bill_date,1,7) = ?`).bind(month),
      env.DB.prepare(`SELECT bill_date d, COUNT(*) n, COALESCE(SUM(govt_fee),0) govt, COALESCE(SUM(${EARN}),0) earn FROM bills WHERE substr(bill_date,1,7) = ? GROUP BY bill_date ORDER BY bill_date`).bind(month),
      env.DB.prepare(`SELECT COALESCE(NULLIF(service_key,''), service_name) k, MAX(service_name) name, COUNT(*) n, COALESCE(SUM(govt_fee),0) govt, COALESCE(SUM(${EARN}),0) earn FROM bills WHERE substr(bill_date,1,7) = ? GROUP BY k ORDER BY earn DESC, n DESC LIMIT 10`).bind(month),
      env.DB.prepare(`SELECT COALESCE(SUM(amount),0) s FROM payments WHERE substr(pay_date,1,7) = ?`).bind(month),
      env.DB.prepare(`SELECT substr(bill_date,1,7) m, COALESCE(SUM(govt_fee),0) govt, COALESCE(SUM(${EARN}),0) earn FROM bills WHERE bill_date >= date(? || '-01', '-11 months') AND substr(bill_date,1,7) <= ? GROUP BY m ORDER BY m`).bind(month, month),
      env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN kind='in' THEN amount END),0) inc, COALESCE(SUM(CASE WHEN kind='out' THEN amount END),0) out FROM cash_entries WHERE substr(entry_date,1,7) = ?`).bind(month),
    ]);
    const data = { month, totals: { ...tot.results[0], collected: col.results[0].s, other_income: exp.results[0].inc, expense: exp.results[0].out }, days: days.results, top: top.results, months: months.results };
    if (u.searchParams.get('format') !== 'csv') return json({ ok: true, ...data });
    const lines = [['Date', 'Bills', 'Govt fee', 'Service income'].join(',')];
    data.days.forEach((d) => lines.push([d.d, d.n, d.govt, d.earn].join(',')));
    lines.push(['TOTAL', data.totals.n, data.totals.govt, data.totals.earn].join(','), '', ['Service', 'Bills', 'Govt fee', 'Service income'].join(','));
    data.top.forEach((s) => lines.push([csvEsc(s.name), s.n, s.govt, s.earn].join(',')));
    lines.push('', `Collected,${data.totals.collected}`, `Other income,${data.totals.other_income}`, `Expenses,${data.totals.expense}`, `Net profit,${data.totals.earn + data.totals.other_income - data.totals.expense}`);
    return new Response('﻿' + lines.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="vy-report-${month}.csv"`, 'cache-control': 'no-store' } });
  },
};

// Day figures computed live from bills, payments and cash entries
async function dayFigures(env, day) {
  const [b, p, c] = await env.DB.batch([
    env.DB.prepare(`SELECT COALESCE(SUM(${EARN}),0) earn, COUNT(*) n FROM bills WHERE bill_date = ?`).bind(day),
    env.DB.prepare(`SELECT mode, COALESCE(SUM(amount),0) s FROM payments WHERE pay_date = ? GROUP BY mode`).bind(day),
    env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN kind='in' THEN amount END),0) inc, COALESCE(SUM(CASE WHEN kind='out' THEN amount END),0) out FROM cash_entries WHERE entry_date = ?`).bind(day),
  ]);
  const byMode = Object.fromEntries(p.results.map((r) => [r.mode, r.s]));
  const collected = p.results.reduce((a, r) => a + r.s, 0), x = c.results[0];
  return { earn: b.results[0].earn, bills: b.results[0].n, income: x.inc, expense: x.out, collected, by_mode: byMode, net: b.results[0].earn + x.inc - x.out };
}

export const cash = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), m = u.searchParams.get('month');
    if (isMonth(m)) { // month view: one row per day + totals
      const [b, c, closed] = await env.DB.batch([
        env.DB.prepare(`SELECT bill_date d, COALESCE(SUM(${EARN}),0) earn FROM bills WHERE substr(bill_date,1,7) = ? GROUP BY bill_date`).bind(m),
        env.DB.prepare(`SELECT entry_date d, COALESCE(SUM(CASE WHEN kind='in' THEN amount END),0) inc, COALESCE(SUM(CASE WHEN kind='out' THEN amount END),0) out FROM cash_entries WHERE substr(entry_date,1,7) = ? GROUP BY entry_date`).bind(m),
        env.DB.prepare(`SELECT day FROM cash_days WHERE substr(day,1,7) = ?`).bind(m),
      ]);
      const map = {};
      b.results.forEach((r) => { map[r.d] = { d: r.d, earn: r.earn, income: 0, expense: 0 }; });
      c.results.forEach((r) => { map[r.d] = { ...(map[r.d] || { d: r.d, earn: 0 }), income: r.inc, expense: r.out }; });
      const closedSet = new Set(closed.results.map((r) => r.day));
      const rows = Object.values(map).sort((a, z) => (a.d < z.d ? -1 : 1)).map((r) => ({ ...r, net: r.earn + r.income - r.expense, closed: closedSet.has(r.d) }));
      const t = rows.reduce((a, r) => ({ earn: a.earn + r.earn, income: a.income + r.income, expense: a.expense + r.expense }), { earn: 0, income: 0, expense: 0 });
      return json({ ok: true, month: m, days: rows, totals: { ...t, net: t.earn + t.income - t.expense } });
    }
    const day = isDate(u.searchParams.get('date')) ? u.searchParams.get('date') : todayIST();
    const [entries, closed] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM cash_entries WHERE entry_date = ? ORDER BY id').bind(day),
      env.DB.prepare('SELECT * FROM cash_days WHERE day = ?').bind(day),
    ]);
    return json({ ok: true, date: day, entries: entries.results, figures: await dayFigures(env, day), closed: closed.results[0] || null });
  },
  async onRequestPost(ctx) {
    const b = await body(ctx.request), env = ctx.env;
    const day = isDate(b.date) ? b.date : todayIST();
    if (await env.DB.prepare('SELECT 1 FROM cash_days WHERE day = ?').bind(day).first()) return bad('day_closed', 409);
    if (b.action === 'close') { // day close: store a snapshot
      const f = await dayFigures(env, day);
      await env.DB.prepare('INSERT OR IGNORE INTO cash_days (day, earn, income, expense, collected, net, note, closed_by) VALUES (?,?,?,?,?,?,?,?)')
        .bind(day, f.earn, f.income, f.expense, f.collected, f.net, str(b.note, 300), ctx.user.u).run();
      logAct(ctx, 'close', 'cashday', day, `net ₹${f.net}`);
      return json({ ok: true });
    }
    const kind = b.kind === 'out' ? 'out' : b.kind === 'in' ? 'in' : '';
    const amount = num(b.amount);
    if (!kind || !(amount > 0) || amount > 10000000) return bad('invalid');
    const r = await env.DB.prepare('INSERT INTO cash_entries (entry_date, kind, amount, category, note, created_by) VALUES (?,?,?,?,?,?)')
      .bind(day, kind, amount, str(b.category, 60), str(b.note, 300), ctx.user.u).run();
    logAct(ctx, 'create', 'cash', r.meta.last_row_id, `${day} ${kind} ₹${amount} ${str(b.category, 60)}`);
    return json({ ok: true, id: r.meta.last_row_id });
  },
};

export const cashId = {
  async onRequestDelete(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0, env = ctx.env;
    const e = await env.DB.prepare('SELECT * FROM cash_entries WHERE id = ?').bind(id).first();
    if (!e) return bad('not_found', 404);
    if (await env.DB.prepare('SELECT 1 FROM cash_days WHERE day = ?').bind(e.entry_date).first()) return bad('day_closed', 409);
    await env.DB.prepare('DELETE FROM cash_entries WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'cash', id, `${e.entry_date} ${e.kind} ₹${e.amount}`);
    return json({ ok: true });
  },
};

// Re-open a closed day (admin), e.g. to correct an entry
export const cashDay = {
  async onRequestDelete(ctx) {
    const day = ctx.params.id;
    if (!isDate(day)) return bad('invalid');
    await ctx.env.DB.prepare('DELETE FROM cash_days WHERE day = ?').bind(day).run();
    logAct(ctx, 'reopen', 'cashday', day);
    return json({ ok: true });
  },
};
