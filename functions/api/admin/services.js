import { json, bad, body, num, str } from '../../../lib/util.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM services ORDER BY sort, name_mr').all();
  return json({ ok: true, items: results });
}

// Save the whole price list at once
export async function onRequestPut({ request, env }) {
  const { items } = await body(request);
  if (!Array.isArray(items)) return bad('invalid');
  const stmts = items.slice(0, 100).filter((s) => str(s.key) && str(s.name_mr)).map((s, i) =>
    env.DB.prepare(
      `INSERT INTO services (key, name_mr, name_hi, name_en, govt_fee, service_charge, sort)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(key) DO UPDATE SET name_mr=excluded.name_mr, name_hi=excluded.name_hi, name_en=excluded.name_en,
         govt_fee=excluded.govt_fee, service_charge=excluded.service_charge, sort=excluded.sort`
    ).bind(str(s.key, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '-'), str(s.name_mr, 120), str(s.name_hi, 120), str(s.name_en, 120), num(s.govt_fee), num(s.service_charge), i + 1)
  );
  const keep = items.map((s) => str(s.key, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '-')).filter(Boolean);
  if (keep.length) stmts.push(env.DB.prepare(`DELETE FROM services WHERE key NOT IN (${keep.map(() => '?').join(',')})`).bind(...keep));
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true });
}
