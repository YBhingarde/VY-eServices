import { logAct } from '../../../lib/auth.js';
import { json, bad, body, str } from '../../../lib/util.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM faqs ORDER BY sort, id').all();
  return json({ ok: true, items: results });
}

// Replace the whole FAQ list at once
export async function onRequestPut(ctx) {
  const { request, env } = ctx;
  const { items } = await body(request);
  if (!Array.isArray(items)) return bad('invalid');
  const rows = items.slice(0, 50).filter((f) => str(f.q_mr) && str(f.a_mr));
  const stmts = [env.DB.prepare('DELETE FROM faqs')];
  rows.forEach((f, i) => stmts.push(env.DB.prepare(
    'INSERT INTO faqs (q_mr, a_mr, q_hi, a_hi, q_en, a_en, sort, active) VALUES (?,?,?,?,?,?,?,?)'
  ).bind(str(f.q_mr, 300), str(f.a_mr, 1000), str(f.q_hi, 300), str(f.a_hi, 1000), str(f.q_en, 300), str(f.a_en, 1000), i + 1, f.active === 0 || f.active === false ? 0 : 1)));
  await env.DB.batch(stmts);
  logAct(ctx, 'update', 'faqs', null, rows.length + ' FAQs');
  return json({ ok: true });
}
