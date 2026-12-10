import { json, bad, body, num, str } from '../../../lib/util.js';
import { ICON_RE, COLOR_RE } from '../../../lib/site.js';
import { logAct } from '../../../lib/auth.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT s.*, d.docs_mr, d.docs_hi, d.docs_en FROM services s LEFT JOIN service_docs d ON d.service_key = s.key ORDER BY s.sort, s.name_mr').all();
  return json({ ok: true, items: results });
}

// Save the whole services list at once (names, website display, charges)
export async function onRequestPut(ctx) {
  const { request, env } = ctx;
  const { items } = await body(request);
  if (!Array.isArray(items)) return bad('invalid');
  const slug = (k) => str(k, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const stmts = items.slice(0, 100).filter((s) => str(s.key) && str(s.name_mr)).map((s, i) =>
    env.DB.prepare(
      `INSERT INTO services (key, name_mr, name_hi, name_en, desc_mr, desc_hi, desc_en, icon, color, show_web, show_price, govt_fee, service_charge, sort)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(key) DO UPDATE SET name_mr=excluded.name_mr, name_hi=excluded.name_hi, name_en=excluded.name_en,
         desc_mr=excluded.desc_mr, desc_hi=excluded.desc_hi, desc_en=excluded.desc_en, icon=excluded.icon, color=excluded.color,
         show_web=excluded.show_web, show_price=excluded.show_price,
         govt_fee=excluded.govt_fee, service_charge=excluded.service_charge, sort=excluded.sort`
    ).bind(slug(s.key), str(s.name_mr, 120), str(s.name_hi, 120), str(s.name_en, 120),
      str(s.desc_mr, 200), str(s.desc_hi, 200), str(s.desc_en, 200),
      ICON_RE.test(s.icon) ? s.icon : 'ti-file-text', COLOR_RE.test(s.color) ? s.color : '#FF7A00,#FF4D00',
      s.show_web === 0 || s.show_web === false ? 0 : 1, s.show_price ? 1 : 0,
      num(s.govt_fee), num(s.service_charge), i + 1)
  );
  // Document checklist per service (one document per line, 3 languages)
  items.slice(0, 100).filter((s) => str(s.key) && str(s.name_mr)).forEach((s) => stmts.push(env.DB.prepare(
    'INSERT INTO service_docs (service_key, docs_mr, docs_hi, docs_en) VALUES (?,?,?,?) ON CONFLICT(service_key) DO UPDATE SET docs_mr=excluded.docs_mr, docs_hi=excluded.docs_hi, docs_en=excluded.docs_en'
  ).bind(slug(s.key), str(s.docs_mr, 3000), str(s.docs_hi, 3000), str(s.docs_en, 3000))));
  const keep = items.map((s) => slug(s.key)).filter(Boolean);
  if (keep.length) stmts.push(env.DB.prepare(`DELETE FROM services WHERE key NOT IN (${keep.map(() => '?').join(',')})`).bind(...keep));
  if (keep.length) stmts.push(env.DB.prepare(`DELETE FROM service_docs WHERE service_key NOT IN (${keep.map(() => '?').join(',')})`).bind(...keep));
  if (stmts.length) await env.DB.batch(stmts);
  logAct(ctx, 'update', 'services', null, keep.length + ' services');
  return json({ ok: true });
}
