import { json, todayIST } from '../../../lib/util.js';
import { isAdmin } from '../../../lib/auth.js';

// Sidebar badge counts (staff and admin)
function badgeStmts(env, today) {
  return [
    env.DB.prepare("SELECT COUNT(*) n FROM bills WHERE work_status != 'done'"),
    env.DB.prepare("SELECT COUNT(*) n FROM leads WHERE status = 'new'"),
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM reminders WHERE done = 0 AND due_date <= ?) + (SELECT COUNT(*) FROM bharti WHERE active = 1 AND last_date BETWEEN ? AND date(?, '+3 days')) n`).bind(today, today, today),
    env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(total-paid),0) due FROM bills WHERE pay_status != 'paid'"),
  ];
}

export async function onRequestGet(ctx) {
  const { env } = ctx, today = todayIST(), month = today.slice(0, 7);
  if (!isAdmin(ctx)) {
    const [work, leads, rem, pend] = await env.DB.batch(badgeStmts(env, today));
    return json({ ok: true, staff: true, today, work_pending: work.results[0].n, leads_new: leads.results[0].n, reminders_due: rem.results[0].n, dues_count: pend.results[0].n });
  }
  const [work, leads, rem, pend, t, m, days, recent, rv] = await env.DB.batch([
    ...badgeStmts(env, today),
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(total),0) total, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE bill_date = ?').bind(today),
    env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(total),0) total, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE substr(bill_date,1,7) = ?").bind(month),
    env.DB.prepare("SELECT bill_date d, COUNT(*) n, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE bill_date >= date(?, '-13 days') GROUP BY bill_date ORDER BY bill_date").bind(today),
    env.DB.prepare('SELECT id, receipt_no, bill_date, customer_name, service_name, total, pay_status, work_status FROM bills ORDER BY id DESC LIMIT 8'),
    env.DB.prepare("SELECT COUNT(*) n, ROUND(AVG(CASE WHEN status = 'approved' THEN rating END), 1) avg, SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) pending FROM reviews"),
  ]);
  return json({
    ok: true, today, month,
    today_stats: t.results[0], month_stats: m.results[0],
    pending: pend.results[0], work_pending: work.results[0].n, dues_count: pend.results[0].n,
    leads_new: leads.results[0].n, reminders_due: rem.results[0].n,
    days: days.results, recent: recent.results, reviews: rv.results[0],
  });
}
