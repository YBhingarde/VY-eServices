// Phase 5 API: yojana/blog posts, important links, tool usage counter, Telegram settings
import { json, bad, body, todayIST } from '../../lib/util.js';
import { ipHash, logAct } from '../../lib/auth.js';
import { cleanPost, POST_FIELDS, POST_KINDS, cleanLink, LINK_FIELDS, pathOf, tgAnnounce, tgSend, TG_CHAT_RE } from '../../lib/growth.js';
import { kvGet, kvSet, kvDel } from '../../lib/security.js';
import { TOOL_IDS } from '../../lib/tool-ids.js';

const USAGE_LIMIT = 200; // counted tool opens per IP per day
const page = (u, max = 100) => Math.min(max, Math.max(1, parseInt(u.searchParams.get('page'), 10) || 1));
const idOf = (params) => { const n = parseInt(params.id, 10); return n > 0 ? n : 0; };

// ---------- Public ----------
// GET /api/posts?kind=yojana|blog&page=N : list without the long body (eligibility checker, apps)
export const postsRoute = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), kind = u.searchParams.get('kind'), p = page(u);
    if (!POST_KINDS.includes(kind)) return bad('invalid_kind');
    const { results } = await env.DB.prepare(`SELECT id, kind, slug, title_mr, title_hi, title_en, summary_mr, summary_hi, summary_en, min_age, max_age, gender, max_income, updated_at
      FROM posts WHERE kind = ? AND active = 1 ORDER BY id DESC LIMIT 51 OFFSET ?`).bind(kind, (p - 1) * 50).all();
    const items = results.slice(0, 50).map((r) => ({ ...r, url: pathOf(kind, r) }));
    return json({ ok: true, items, next: results.length > 50 ? p + 1 : null }, 200, { 'cache-control': 'public, max-age=60' });
  },
};

// POST /api/usage {tool}: +1 for a tool (the page sends it once per tool per visit)
export const usageRoute = {
  async onRequestPost({ request, env, waitUntil }) {
    const b = await body(request);
    if (!b || typeof b.tool !== 'string' || !TOOL_IDS.has(b.tool)) return bad('invalid_tool');
    const day = todayIST(), ip = await ipHash(request, env.SESSION_SECRET);
    const r = await env.DB.prepare('INSERT INTO usage_ip (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(ip + ':' + day).first();
    if (r && r.n > USAGE_LIMIT) return json({ ok: true, counted: false }); // over the daily limit: quietly not counted
    await env.DB.prepare(`INSERT INTO tool_usage (tool, n, last_at) VALUES (?, 1, datetime('now')) ON CONFLICT(tool) DO UPDATE SET n = n + 1, last_at = excluded.last_at`).bind(b.tool).run();
    if (Math.random() < 0.02) waitUntil(env.DB.prepare('DELETE FROM usage_ip WHERE k NOT LIKE ?').bind('%:' + day).run().catch(() => {}));
    return json({ ok: true, counted: true });
  },
};

// ---------- Admin: posts ----------
export const adminPosts = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), kind = u.searchParams.get('kind'), p = page(u, 1000);
    if (kind && !POST_KINDS.includes(kind)) return bad('invalid_kind');
    const { results } = await env.DB.prepare(`SELECT id, kind, slug, title_mr, title_en, active, updated_at FROM posts ${kind ? 'WHERE kind = ?1' : ''} ORDER BY id DESC LIMIT 51 OFFSET ${(p - 1) * 50}`)
      .bind(...(kind ? [kind] : [])).all();
    return json({ ok: true, items: results.slice(0, 50).map((r) => ({ ...r, url: pathOf(r.kind, r) })), next: results.length > 50 ? p + 1 : null });
  },
  async onRequestPost(ctx) {
    const p = cleanPost(await body(ctx.request));
    if (!p) return bad('invalid');
    const r = await ctx.env.DB.prepare(`INSERT INTO posts (${POST_FIELDS.join(',')}) VALUES (${POST_FIELDS.map(() => '?').join(',')})`).bind(...POST_FIELDS.map((f) => p[f])).run();
    const id = r.meta.last_row_id;
    logAct(ctx, 'create', p.kind, id, p.title_mr);
    tgAnnounce(ctx, p.kind, { ...p, id });
    return json({ ok: true, id, url: pathOf(p.kind, { ...p, id }) });
  },
};
export const adminPostId = {
  async onRequestGet({ env, params }) {
    const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(idOf(params)).first();
    return row ? json({ ok: true, item: { ...row, url: pathOf(row.kind, row) } }) : bad('not_found', 404);
  },
  async onRequestPut(ctx) {
    const id = idOf(ctx.params), p = cleanPost(await body(ctx.request));
    if (!id || !p) return bad('invalid');
    const r = await ctx.env.DB.prepare(`UPDATE posts SET ${POST_FIELDS.map((f) => f + ' = ?').join(', ')}, updated_at = datetime('now') WHERE id = ?`).bind(...POST_FIELDS.map((f) => p[f]), id).run();
    if (!r.meta.changes) return bad('not_found', 404);
    logAct(ctx, 'update', p.kind, id, p.title_mr);
    return json({ ok: true, url: pathOf(p.kind, { ...p, id }) });
  },
  async onRequestDelete(ctx) {
    const id = idOf(ctx.params);
    if (!id) return bad('invalid');
    await ctx.env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'post', id);
    return json({ ok: true });
  },
};

// ---------- Admin: important links ----------
export const adminLinks = {
  async onRequestGet({ env }) {
    const { results } = await env.DB.prepare('SELECT * FROM links ORDER BY grp, sort, id LIMIT 300').all();
    return json({ ok: true, items: results });
  },
  async onRequestPost(ctx) {
    const l = cleanLink(await body(ctx.request));
    if (!l) return bad('invalid');
    const r = await ctx.env.DB.prepare(`INSERT INTO links (${LINK_FIELDS.join(',')}) VALUES (${LINK_FIELDS.map(() => '?').join(',')})`).bind(...LINK_FIELDS.map((f) => l[f])).run();
    logAct(ctx, 'create', 'link', r.meta.last_row_id, l.title_mr);
    return json({ ok: true, id: r.meta.last_row_id });
  },
};
export const adminLinkId = {
  async onRequestPut(ctx) {
    const id = idOf(ctx.params), l = cleanLink(await body(ctx.request));
    if (!id || !l) return bad('invalid');
    const r = await ctx.env.DB.prepare(`UPDATE links SET ${LINK_FIELDS.map((f) => f + ' = ?').join(', ')} WHERE id = ?`).bind(...LINK_FIELDS.map((f) => l[f]), id).run();
    if (!r.meta.changes) return bad('not_found', 404);
    logAct(ctx, 'update', 'link', id, l.title_mr);
    return json({ ok: true });
  },
  async onRequestDelete(ctx) {
    const id = idOf(ctx.params);
    if (!id) return bad('invalid');
    await ctx.env.DB.prepare('DELETE FROM links WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'link', id);
    return json({ ok: true });
  },
};

// ---------- Admin: tool usage ----------
export const adminUsage = {
  async onRequestGet({ env }) {
    const { results } = await env.DB.prepare('SELECT tool, n, last_at FROM tool_usage ORDER BY n DESC, tool LIMIT 100').all();
    return json({ ok: true, items: results, total: results.reduce((s, r) => s + r.n, 0) });
  },
};

// ---------- Admin: Telegram auto-post settings ----------
export const telegramRoute = {
  async onRequestGet({ env }) {
    const [chat, on] = await Promise.all([kvGet(env, 'tg_chat'), kvGet(env, 'tg_on')]);
    return json({ ok: true, token: !!env.TELEGRAM_BOT_TOKEN, chat: chat || '', on: on !== '0' });
  },
  async onRequestPut(ctx) {
    const b = await body(ctx.request), env = ctx.env, stmts = [];
    if (!b || typeof b !== 'object' || Array.isArray(b)) return bad('invalid');
    if ('chat' in b) {
      const chat = typeof b.chat === 'string' ? b.chat.trim() : null;
      if (chat === null || (chat && !TG_CHAT_RE.test(chat))) return bad('invalid_chat');
      stmts.push(chat ? kvSet(env, 'tg_chat', chat) : kvDel(env, 'tg_chat'));
    }
    if ('on' in b) {
      if (typeof b.on !== 'boolean') return bad('invalid_on');
      stmts.push(kvSet(env, 'tg_on', b.on ? '1' : '0'));
    }
    if (!stmts.length) return bad('invalid');
    await env.DB.batch(stmts);
    logAct(ctx, 'update', 'settings', null, 'telegram');
    return json({ ok: true });
  },
  // Send a test message now (waits for Telegram, max 8 s)
  async onRequestPost({ env }) {
    return json({ ok: true, ...(await tgSend(env, '✅ VY E-Services: Telegram test message / चाचणी संदेश')) });
  },
};
