import { json, bad, body } from '../../../lib/util.js';
import { logAct } from '../../../lib/auth.js';
import { getSettings, SETTING_KEYS, cleanSetting } from '../../../lib/site.js';

export async function onRequestGet({ env }) {
  return json({ ok: true, settings: await getSettings(env) });
}

export async function onRequestPut(ctx) {
  const { request, env } = ctx;
  const b = await body(request);
  if (!b || typeof b !== 'object') return bad('invalid');
  const stmts = SETTING_KEYS.filter((k) => k in b).map((k) =>
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, cleanSetting(k, b[k])));
  if (stmts.length) await env.DB.batch(stmts);
  logAct(ctx, 'update', 'settings', null, SETTING_KEYS.filter((k) => k in b).join(', '));
  return json({ ok: true });
}
