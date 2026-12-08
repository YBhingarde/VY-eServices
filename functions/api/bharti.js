// Public: active recruitments shown on the website
import { json } from '../../lib/util.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT id, category, title_mr, title_hi, title_en, subtitle, posts, last_date, fee_note,
            docs_mr, docs_hi, docs_en, official_link, image, created_at
       FROM bharti WHERE active = 1
      ORDER BY CASE WHEN last_date IS NULL OR last_date >= date('now','+330 minutes') THEN 0 ELSE 1 END,
               last_date ASC, id DESC
      LIMIT 60`
  ).all();
  return json({ ok: true, items: results }, 200, { 'cache-control': 'public, max-age=60' });
}
