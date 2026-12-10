// Public: active recruitments shown on the website (with optional eligibility data and the SEO page URL)
import { json } from '../../lib/util.js';
import { pathOf } from '../../lib/growth.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT b.id, b.category, b.title_mr, b.title_hi, b.title_en, b.subtitle, b.posts, b.last_date, b.fee_note,
            b.docs_mr, b.docs_hi, b.docs_en, b.official_link, b.image, b.created_at,
            e.min_age el_min, e.max_age el_max, e.qual el_qual, e.gender el_gender
       FROM bharti b LEFT JOIN bharti_elig e ON e.bharti_id = b.id WHERE b.active = 1
      ORDER BY CASE WHEN b.last_date IS NULL OR b.last_date >= date('now','+330 minutes') THEN 0 ELSE 1 END,
               b.last_date ASC, b.id DESC
      LIMIT 60`
  ).all();
  return json({ ok: true, items: results.map((r) => ({ ...r, url: pathOf('bharti', r) })) }, 200, { 'cache-control': 'public, max-age=60' });
}
