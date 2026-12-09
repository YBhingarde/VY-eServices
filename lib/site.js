// Site settings helpers (key/value table)
import { str } from './util.js';

export const SETTING_KEYS = ['phone', 'whatsapp', 'email', 'upi_id', 'google_review_link', 'work_start', 'work_end',
  'announce_mr', 'announce_hi', 'announce_en', 'popup_on', 'reviews_auto'];

export async function getSettings(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of results) out[r.key] = r.value ?? '';
  return out;
}

export function cleanSetting(key, v) {
  if (['work_start', 'work_end'].includes(key)) { const n = parseInt(v, 10); return String(Math.min(24, Math.max(0, Number.isFinite(n) ? n : 0))); }
  if (['popup_on', 'reviews_auto'].includes(key)) return v === true || v === '1' || v === 1 ? '1' : '0';
  if (key === 'phone') return str(v, 15).replace(/\D/g, '').slice(-10);
  if (key === 'whatsapp') return str(v, 15).replace(/\D/g, '');
  if (key === 'google_review_link') return /^https?:\/\//i.test(str(v)) ? str(v, 400) : '';
  return str(v, 300);
}

export const ICON_RE = /^ti-[a-z0-9-]{1,40}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6},#[0-9a-fA-F]{6}$/;
