import { json, todayIST } from '../../../lib/util.js';

export async function onRequestGet({ env }) {
  const today = todayIST();
  const month = today.slice(0, 7);
  const [t, m, pend, work, days, recent, rv] = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(total),0) total, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE bill_date = ?').bind(today),
    env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(total),0) total, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE substr(bill_date,1,7) = ?").bind(month),
    env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(total-paid),0) due FROM bills WHERE pay_status != 'paid'"),
    env.DB.prepare("SELECT COUNT(*) n FROM bills WHERE work_status != 'done'"),
    env.DB.prepare("SELECT bill_date d, COUNT(*) n, COALESCE(SUM(service_charge+other_charge-discount),0) earn FROM bills WHERE bill_date >= date(?, '-13 days') GROUP BY bill_date ORDER BY bill_date").bind(today),
    env.DB.prepare('SELECT id, receipt_no, bill_date, customer_name, service_name, total, pay_status, work_status FROM bills ORDER BY id DESC LIMIT 8'),
    env.DB.prepare("SELECT COUNT(*) n, ROUND(AVG(CASE WHEN status = 'approved' THEN rating END), 1) avg, SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) pending FROM reviews"),
  ]);
  return json({
    ok: true, today, month,
    today_stats: t.results[0], month_stats: m.results[0],
    pending: pend.results[0], work_pending: work.results[0].n,
    days: days.results, recent: recent.results, reviews: rv.results[0],
  });
}
