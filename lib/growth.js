// Phase 5 helpers: posts (yojana/blog), important links, bharti eligibility, slugs, Telegram auto-post
import { str } from './util.js';
import { kvGet } from './security.js';

export const POST_KINDS = ['yojana', 'blog'];
export const LINK_GROUPS = ['job', 'edu', 'id', 'other'];
export const GENDERS = ['all', 'f', 'm'];
const LINK_RE = /(https?:\/\/|www\.)/i;

// Plain text only: no HTML tags (the pages escape everything anyway, this keeps the stored text clean)
const plain = (v, max) => str(v, max).replace(/<[^>]*>/g, '').replace(/[<>]/g, '');
const int = (v, lo, hi) => { if (v === '' || v == null) return null; const n = parseInt(v, 10); return Number.isFinite(n) && n >= lo && n <= hi ? n : NaN; };
const url = (v) => { const s = str(v, 400); return /^https?:\/\/[^\s<>"']+$/i.test(s) ? s : ''; };

// URL slug: latin words from the English title, else the Marathi words (browsers and Google accept them)
export function slugify(...titles) {
  for (const t of titles) {
    const s = String(t || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
    if (s) return s;
  }
  return '';
}
export const latinSlug = (en) => (en ? slugify(en.normalize('NFKD').replace(/[^\x00-\x7F]/g, ' ')) : '');
export const pathOf = (base, row) => `/${base}/${row.id}-${row.slug || latinSlug(row.title_en) || slugify(row.title_mr) || 'page'}`;

// Returns null when the input is invalid (→ 400)
export function cleanPost(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const o = {
    kind: POST_KINDS.includes(b.kind) ? b.kind : null,
    title_mr: plain(b.title_mr, 200), title_hi: plain(b.title_hi, 200), title_en: plain(b.title_en, 200),
    summary_mr: plain(b.summary_mr, 400), summary_hi: plain(b.summary_hi, 400), summary_en: plain(b.summary_en, 400),
    body_mr: plain(b.body_mr, 15000), body_hi: plain(b.body_hi, 15000), body_en: plain(b.body_en, 15000),
    official_link: url(b.official_link), image: str(b.image, 300).replace(/[<>"']/g, ''),
    min_age: int(b.min_age, 0, 100), max_age: int(b.max_age, 0, 100), gender: GENDERS.includes(b.gender) ? b.gender : 'all',
    max_income: int(b.max_income, 0, 1e9),
    active: b.active === 0 || b.active === false || b.active === '0' ? 0 : 1,
  };
  if (!o.kind || !o.title_mr || [o.min_age, o.max_age, o.max_income].some(Number.isNaN)) return null;
  if (o.min_age != null && o.max_age != null && o.min_age > o.max_age) return null;
  o.slug = latinSlug(o.title_en) || slugify(o.title_mr) || 'page';
  return o;
}
export const POST_FIELDS = ['kind', 'slug', 'title_mr', 'title_hi', 'title_en', 'summary_mr', 'summary_hi', 'summary_en', 'body_mr', 'body_hi', 'body_en', 'official_link', 'image', 'min_age', 'max_age', 'gender', 'max_income', 'active'];

export function cleanLink(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const o = {
    grp: LINK_GROUPS.includes(b.grp) ? b.grp : 'other',
    title_mr: plain(b.title_mr, 120), title_hi: plain(b.title_hi, 120), title_en: plain(b.title_en, 120),
    url: url(b.url), sort: int(b.sort, -9999, 9999) ?? 0,
    active: b.active === 0 || b.active === false || b.active === '0' ? 0 : 1,
  };
  if (!o.title_mr || !o.url || Number.isNaN(o.sort) || LINK_RE.test(o.title_mr + o.title_hi + o.title_en)) return null;
  return o;
}
export const LINK_FIELDS = ['grp', 'title_mr', 'title_hi', 'title_en', 'url', 'sort', 'active'];

// Recruitment eligibility (optional): fields el_min, el_max, el_qual, el_gender in the bharti form
export function cleanElig(b) {
  const o = { min_age: int(b.el_min, 14, 70), max_age: int(b.el_max, 14, 70), qual: int(b.el_qual, 0, 5) ?? 0, gender: GENDERS.includes(b.el_gender) ? b.el_gender : 'all' };
  if ([o.min_age, o.max_age, o.qual].some(Number.isNaN)) return null;
  if (o.min_age != null && o.max_age != null && o.min_age > o.max_age) return null;
  o.empty = o.min_age == null && o.max_age == null && !o.qual && o.gender === 'all';
  return o;
}
export function eligStmt(env, id, e) {
  return e.empty
    ? env.DB.prepare('DELETE FROM bharti_elig WHERE bharti_id = ?').bind(id)
    : env.DB.prepare('INSERT INTO bharti_elig (bharti_id, min_age, max_age, qual, gender) VALUES (?, ?, ?, ?, ?) ON CONFLICT(bharti_id) DO UPDATE SET min_age = excluded.min_age, max_age = excluded.max_age, qual = excluded.qual, gender = excluded.gender')
      .bind(id, e.min_age, e.max_age, e.qual, e.gender);
}

// ---------- Telegram auto-post ----------
// Token: secret TELEGRAM_BOT_TOKEN. Chat id + on/off: secure_kv (private, never in public APIs or backups).
export const TG_CHAT_RE = /^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/;

export async function tgSend(env, text) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) return { sent: false, reason: 'no_token' };
  const [chat, on] = await Promise.all([kvGet(env, 'tg_chat'), kvGet(env, 'tg_on')]);
  if (!chat) return { sent: false, reason: 'no_chat' };
  if (on === '0') return { sent: false, reason: 'off' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000) }), signal: AbortSignal.timeout(8000),
    });
    return r.ok ? { sent: true } : { sent: false, reason: 'telegram_' + r.status };
  } catch (e) {
    return { sent: false, reason: 'network' };
  }
}

const dmy = (d) => (d ? d.split('-').reverse().join('/') : '');
// Fire and forget after saving: never blocks or fails the save
export function tgAnnounce(ctx, base, row) {
  if (!ctx.env.TELEGRAM_BOT_TOKEN || !row.active) return;
  const origin = new URL(ctx.request.url).origin;
  const icon = { bharti: '🔔', yojana: '🏛️', blog: '📰' }[base] || '🔔';
  const lines = [`${icon} ${row.title_mr}`, row.subtitle, row.summary_mr, row.posts ? `जागा: ${row.posts}` : '', row.last_date ? `📅 शेवटची तारीख: ${dmy(row.last_date)}` : '',
    `👉 ${origin}${pathOf(base, row)}`, '— VY E-Services'];
  const job = tgSend(ctx.env, lines.filter(Boolean).join('\n')).catch(() => {});
  if (ctx.waitUntil) ctx.waitUntil(job);
}
