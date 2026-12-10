import { json, bad, body } from '../../../lib/util.js';
import { logAct } from '../../../lib/auth.js';
import { getSettings, SETTING_KEYS, cleanSetting } from '../../../lib/site.js';
import { CALC_KEYS, cleanCalc } from '../../../lib/calc.js';

export async function onRequestGet({ env }) {
  return json({ ok: true, settings: await getSettings(env) });
}

export async function onRequestPut(ctx) {
  const { request, env } = ctx;
  const b = await body(request);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return bad('invalid');
  const put = (k, v) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v);
  const stmts = SETTING_KEYS.filter((k) => k in b).map((k) => put(k, cleanSetting(k, b[k])));
  // Calculator configs: JSON, validated; '' = back to the built-in default
  for (const k of CALC_KEYS.filter((k) => k in b)) {
    const v = cleanCalc(k, b[k]);
    if (v === null) return bad('invalid_' + k);
    stmts.push(put(k, v === '' ? '' : JSON.stringify(v)));
  }
  if (!stmts.length) return bad('invalid'); // nothing we know: bad input, not a silent no-op
  await env.DB.batch(stmts);
  logAct(ctx, 'update', 'settings', null, [...SETTING_KEYS, ...CALC_KEYS].filter((k) => k in b).join(', '));
  return json({ ok: true });
}
