// Public: everything the website needs in one call (settings, services, FAQs, reviews)
import { json } from '../../lib/util.js';
import { getSettings } from '../../lib/site.js';

export async function onRequestGet({ env }) {
  const [settings, svc, faqs, reviews, agg, dist] = await Promise.all([
    getSettings(env),
    env.DB.prepare(`SELECT key, name_mr, name_hi, name_en, desc_mr, desc_hi, desc_en, icon, color, show_price, service_charge
                      FROM services WHERE show_web = 1 ORDER BY sort, name_mr`).all(),
    env.DB.prepare('SELECT id, q_mr, a_mr, q_hi, a_hi, q_en, a_en FROM faqs WHERE active = 1 ORDER BY sort, id').all(),
    env.DB.prepare(`SELECT id, name, rating, comment, tool, created_at FROM reviews WHERE status = 'approved' ORDER BY id DESC LIMIT 30`).all(),
    env.DB.prepare(`SELECT COUNT(*) n, ROUND(AVG(rating), 1) avg FROM reviews WHERE status = 'approved'`).first(),
    env.DB.prepare(`SELECT rating, COUNT(*) n FROM reviews WHERE status = 'approved' GROUP BY rating`).all(),
  ]);
  const pub = {};
  for (const k of ['phone', 'whatsapp', 'email', 'upi_id', 'google_review_link', 'work_start', 'work_end', 'announce_mr', 'announce_hi', 'announce_en', 'popup_on']) pub[k] = settings[k] ?? '';
  const services = svc.results.map((s) => ({ ...s, service_charge: s.show_price ? s.service_charge : null }));
  return json({ ok: true, settings: pub, services, faqs: faqs.results, reviews: reviews.results, rating: { count: agg.n, avg: agg.avg, dist: Object.fromEntries(dist.results.map((d) => [d.rating, d.n])) } },
    200, { 'cache-control': 'public, max-age=60' });
}
