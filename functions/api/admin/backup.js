// Backup (download page by page, assembled into one JSON file in the browser) and restore (INSERT OR IGNORE, never wipes)
import { json, bad, body } from '../../../lib/util.js';
import { logAct } from '../../../lib/auth.js';
import { BACKUP_TABLES, BACKUP_VERSION } from '../../../lib/backup.js';

const PAGE = 300, MEDIA_PAGE = 5;
const pageOf = (t) => (t === 'media' ? MEDIA_PAGE : t === 'posts' ? 20 : PAGE); // long rows → smaller pages

export const backup = {
  async onRequestGet({ request, env }) {
    const u = new URL(request.url), table = u.searchParams.get('table');
    if (!table) { // overview: tables and row counts
      const names = Object.keys(BACKUP_TABLES);
      const res = await env.DB.batch(names.map((t) => env.DB.prepare(`SELECT COUNT(*) n FROM ${t}`)));
      return json({ ok: true, version: BACKUP_VERSION, created_at: new Date().toISOString(), tables: names.map((t, i) => ({ name: t, count: res[i].results[0].n, page: pageOf(t) })) });
    }
    const def = BACKUP_TABLES[table];
    if (!def) return bad('invalid_table');
    const offset = Math.max(parseInt(u.searchParams.get('offset') || '0', 10) || 0, 0), size = pageOf(table);
    const { results } = await env.DB.prepare(`SELECT ${def.cols.join(',')} FROM ${table} ORDER BY ${def.key} LIMIT ? OFFSET ?`).bind(size, offset).all();
    return json({ ok: true, table, rows: results, next: results.length === size ? offset + size : null });
  },
};

export const restore = {
  async onRequestPost(ctx) {
    const { table, rows } = await body(ctx.request);
    const def = BACKUP_TABLES[table];
    if (!def || !Array.isArray(rows) || rows.length > (table === 'media' ? MEDIA_PAGE : 100)) return bad('invalid');
    const maxLen = table === 'media' ? 1300000 : 20000;
    const stmts = [];
    for (const r of rows) {
      if (!r || typeof r !== 'object' || Array.isArray(r)) return bad('invalid_row');
      const cols = def.cols.filter((c) => c in r);
      if (table === 'media' && !/^image\/(jpeg|png|webp)$/.test(r.mime || '')) return bad('invalid_mime');
      if (!def.need.every((c) => cols.includes(c))) return bad('missing_' + def.need.find((c) => !cols.includes(c)));
      const vals = cols.map((c) => r[c]);
      if (vals.some((v) => !(v === null || typeof v === 'number' || (typeof v === 'string' && v.length <= maxLen)))) return bad('invalid_value');
      stmts.push(ctx.env.DB.prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...vals));
    }
    let added = 0;
    if (stmts.length) (await ctx.env.DB.batch(stmts)).forEach((r) => { added += r.meta.changes || 0; });
    logAct(ctx, 'restore', table, null, `${added}/${rows.length} rows added`);
    return json({ ok: true, added, skipped: rows.length - added });
  },
};
