// Public: everything the website needs in one call (settings, services, FAQs, reviews)
import { json } from '../../lib/util.js';
import { getSettings } from '../../lib/site.js';

export async function onRequestGet({ env }) {
  const [settings, svc, faqs, reviews, agg, dist] = await Promise.all([
    getSettings(env),
    env.DB.prepare(`SELECT s.key, s.name_mr, s.name_hi, s.name_en, s.desc_mr, s.desc_hi, s.desc_en, s.icon, s.color, s.show_price, s.service_charge, s.govt_fee,
                           d.docs_mr, d.docs_hi, d.docs_en
                      FROM services s LEFT JOIN service_docs d ON d.service_key = s.key WHERE s.show_web = 1 ORDER BY s.sort, s.name_mr`).all(),
    env.DB.prepare('SELECT id, q_mr, a_mr, q_hi, a_hi, q_en, a_en FROM faqs WHERE active = 1 ORDER BY sort, id').all(),
    env.DB.prepare(`SELECT id, name, rating, comment, tool, created_at FROM reviews WHERE status = 'approved' ORDER BY id DESC LIMIT 30`).all(),
    env.DB.prepare(`SELECT COUNT(*) n, ROUND(AVG(rating), 1) avg FROM reviews WHERE status = 'approved'`).first(),
    env.DB.prepare(`SELECT rating, COUNT(*) n FROM reviews WHERE status = 'approved' GROUP BY rating`).all(),
  ]);
  const pub = {};
  for (const k of ['phone', 'whatsapp', 'email', 'upi_id', 'google_review_link', 'work_start', 'work_end', 'announce_mr', 'announce_hi', 'announce_en', 'popup_on']) pub[k] = settings[k] ?? '';
  const services = svc.results.map((s) => ({ ...s, service_charge: s.show_price ? s.service_charge : null, govt_fee: s.show_price ? s.govt_fee : null }));
  return json({ ok: true, settings: pub, services, faqs: faqs.results, reviews: reviews.results, rating: { count: agg.n, avg: agg.avg, dist: Object.fromEntries(dist.results.map((d) => [d.rating, d.n])) } },
    200, { 'cache-control': 'public, max-age=60' });
}
