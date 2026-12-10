// Staff users (admin only) + activity log viewer (admin only)
import { json, bad, body, str, isDate } from '../../../lib/util.js';
import { hashPin, logAct } from '../../../lib/auth.js';

const USER_RE = /^[a-z0-9_.-]{3,30}$/;
const PIN_OK = (p) => typeof p === 'string' && p.length >= 4 && p.length <= 64;

export const staff = {
  async onRequestGet({ env }) {
    const { results } = await env.DB.prepare('SELECT id, name, username, active, last_login, created_at FROM staff ORDER BY id').all();
    return json({ ok: true, items: results });
  },
  async onRequestPost(ctx) {
    const b = await body(ctx.request);
    const name = str(b.name, 80), username = str(b.username, 30).toLowerCase();
    if (name.length < 2 || !USER_RE.test(username) || username === 'admin' || !PIN_OK(b.pin)) return bad('invalid');
    const h = await hashPin(b.pin);
    const r = await ctx.env.DB.prepare('INSERT OR IGNORE INTO staff (name, username, pin_hash, salt) VALUES (?,?,?,?)').bind(name, username, h.hash, h.salt).run();
    if (!r.meta.changes) return bad('username_exists', 409);
    logAct(ctx, 'create', 'staff', r.meta.last_row_id, username);
    return json({ ok: true, id: r.meta.last_row_id });
  },
};

export const staffId = {
  async onRequestPut(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0, b = await body(ctx.request);
    const cur = await ctx.env.DB.prepare('SELECT * FROM staff WHERE id = ?').bind(id).first();
    if (!cur) return bad('not_found', 404);
    const name = 'name' in b ? str(b.name, 80) : cur.name;
    if (name.length < 2) return bad('invalid');
    const active = 'active' in b ? (b.active ? 1 : 0) : cur.active;
    if (b.pin != null && b.pin !== '') {
      if (!PIN_OK(b.pin)) return bad('invalid');
      const h = await hashPin(b.pin);
      await ctx.env.DB.prepare('UPDATE staff SET name=?, active=?, pin_hash=?, salt=?, pin_ver=pin_ver+1 WHERE id=?').bind(name, active, h.hash, h.salt, id).run();
    } else {
      await ctx.env.DB.prepare('UPDATE staff SET name=?, active=? WHERE id=?').bind(name, active, id).run();
    }
    logAct(ctx, 'update', 'staff', id, `${cur.username}${active !== cur.active ? (active ? ' enabled' : ' disabled') : ''}${b.pin ? ' · PIN changed' : ''}`);
    return json({ ok: true });
  },
  async onRequestDelete(ctx) {
    const id = parseInt(ctx.params.id, 10) || 0;
    const cur = await ctx.env.DB.prepare('SELECT username FROM staff WHERE id = ?').bind(id).first();
    if (!cur) return bad('not_found', 404);
    await ctx.env.DB.prepare('DELETE FROM staff WHERE id = ?').bind(id).run();
    logAct(ctx, 'delete', 'staff', id, cur.username);
    return json({ ok: true });
  },
};

export const activity = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), where = [], args = [];
    const actor = str(u.searchParams.get('actor'), 40), entity = str(u.searchParams.get('entity'), 30), action = str(u.searchParams.get('action'), 20);
    const from = u.searchParams.get('from'), to = u.searchParams.get('to');
    if (actor) { where.push('actor = ?'); args.push(actor); }
    if (entity) { where.push('entity = ?'); args.push(entity); }
    if (action) { where.push('action = ?'); args.push(action); }
    if (isDate(from)) { where.push('at >= ?'); args.push(from); }
    if (isDate(to)) { where.push("at < date(?, '+1 day')"); args.push(to); }
    const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0);
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const [list, cnt, actors] = await env.DB.batch([
      env.DB.prepare(`SELECT * FROM activity ${w} ORDER BY id DESC LIMIT 50 OFFSET ?`).bind(...args, offset),
      env.DB.prepare(`SELECT COUNT(*) n FROM activity ${w}`).bind(...args),
      env.DB.prepare('SELECT DISTINCT actor FROM activity ORDER BY actor LIMIT 50'),
    ]);
    return json({ ok: true, items: list.results, total: cnt.results[0].n, actors: actors.results.map((r) => r.actor) });
  },
};
