// ===== VY E-Services : Cloudflare Worker (website + API) =====
// Serves the static site from public/ and routes /api/* requests to the handlers below.
import * as bharti from '../functions/api/bharti.js';
import * as status from '../functions/api/status.js';
import * as login from '../functions/api/login.js';
import * as logout from '../functions/api/logout.js';
import * as callback from '../functions/api/callback.js';
import { onRequest as adminGuard } from '../functions/api/admin/_middleware.js';
import * as me from '../functions/api/admin/me.js';
import * as adminBharti from '../functions/api/admin/bharti/index.js';
import * as adminBhartiId from '../functions/api/admin/bharti/[id].js';
import * as adminBills from '../functions/api/admin/bills/index.js';
import * as adminBillsId from '../functions/api/admin/bills/[id].js';
import * as services from '../functions/api/admin/services.js';
import * as stats from '../functions/api/admin/stats.js';
import * as exportCsv from '../functions/api/admin/export.js';
import * as site from '../functions/api/site.js';
import * as reviews from '../functions/api/reviews.js';
import * as mediaId from '../functions/api/media/[id].js';
import * as settings from '../functions/api/admin/settings.js';
import * as faqs from '../functions/api/admin/faqs.js';
import * as adminReviews from '../functions/api/admin/reviews/index.js';
import * as adminReviewsId from '../functions/api/admin/reviews/[id].js';
import * as media from '../functions/api/admin/media.js';
import { billPayments, paymentId, dues } from '../functions/api/admin/payments.js';
import { customers, customerId } from '../functions/api/admin/customers.js';
import { reports, cash, cashId, cashDay } from '../functions/api/admin/reports.js';
import { todo, leads, leadId, reminders, reminderId } from '../functions/api/admin/work.js';
import { staff, staffId, activity } from '../functions/api/admin/staff.js';
import { backup, restore } from '../functions/api/admin/backup.js';
import { totpRoute } from '../functions/api/admin/security.js';
import { calcConfigRoute, lookupRoute } from '../functions/api/calc.js';
import { postsRoute, usageRoute, adminPosts, adminPostId, adminLinks, adminLinkId, adminUsage, telegramRoute } from '../functions/api/growth.js';
import { handlePage } from '../lib/pages.js';

// [path or regex, module, access]. access applies to /api/admin/* only:
//   'admin' (default) = admin only · 'staff' = staff may use every method · 'staff-read' = staff may only GET
// Handlers check finer rules themselves (e.g. staff may not delete a bill).
const ROUTES = [
  ['/api/bharti', bharti],
  ['/api/status', status],
  ['/api/login', login],
  ['/api/logout', logout],
  ['/api/callback', callback],
  ['/api/site', site],
  ['/api/reviews', reviews],
  ['/api/calc-config', calcConfigRoute],
  ['/api/lookup', lookupRoute],
  ['/api/posts', postsRoute],
  ['/api/usage', usageRoute],
  [/^\/api\/media\/(\d+)$/, mediaId],
  ['/api/admin/me', me, 'staff'],
  ['/api/admin/stats', stats, 'staff'],
  ['/api/admin/bills', adminBills, 'staff'],
  [/^\/api\/admin\/bills\/(\d+)$/, adminBillsId, 'staff'],
  [/^\/api\/admin\/bills\/(\d+)\/payments$/, billPayments, 'staff'],
  [/^\/api\/admin\/payments\/(\d+)$/, paymentId, 'staff'],
  ['/api/admin/dues', dues, 'staff'],
  ['/api/admin/customers', customers, 'staff'],
  [/^\/api\/admin\/customers\/(\d+)$/, customerId, 'staff'],
  ['/api/admin/todo', todo, 'staff'],
  ['/api/admin/leads', leads, 'staff'],
  [/^\/api\/admin\/leads\/(\d+)$/, leadId, 'staff'],
  ['/api/admin/reminders', reminders, 'staff'],
  [/^\/api\/admin\/reminders\/(\d+)$/, reminderId, 'staff'],
  ['/api/admin/services', services, 'staff-read'],
  ['/api/admin/bharti', adminBharti],
  [/^\/api\/admin\/bharti\/(\d+)$/, adminBhartiId],
  ['/api/admin/export', exportCsv],
  ['/api/admin/reports', reports],
  ['/api/admin/cash', cash],
  [/^\/api\/admin\/cash\/(\d+)$/, cashId],
  [/^\/api\/admin\/cash\/day\/(\d{4}-\d{2}-\d{2})$/, cashDay],
  ['/api/admin/staff', staff],
  [/^\/api\/admin\/staff\/(\d+)$/, staffId],
  ['/api/admin/activity', activity],
  ['/api/admin/backup', backup],
  ['/api/admin/restore', restore],
  ['/api/admin/settings', settings],
  ['/api/admin/totp', totpRoute],
  ['/api/admin/faqs', faqs],
  ['/api/admin/reviews', adminReviews],
  [/^\/api\/admin\/reviews\/(\d+)$/, adminReviewsId],
  ['/api/admin/media', media],
  ['/api/admin/posts', adminPosts],
  [/^\/api\/admin\/posts\/(\d+)$/, adminPostId],
  ['/api/admin/links', adminLinks],
  [/^\/api\/admin\/links\/(\d+)$/, adminLinkId],
  ['/api/admin/usage', adminUsage],
  ['/api/admin/telegram', telegramRoute],
];

const json405 = () => new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), { status: 405, headers: { 'content-type': 'application/json' } });
const json404 = () => new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // Not an API call: SEO pages rendered here (bharti/yojana/blog/links, sitemap, robots), else the static file
    if (!path.startsWith('/api/')) {
      try {
        const page = await handlePage(request, env, path);
        if (page) return page;
      } catch (e) {
        console.error(path, e && e.message);
        return new Response('Server error', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      return env.ASSETS.fetch(request);
    }

    for (const [pattern, mod, access = 'admin'] of ROUTES) {
      let params = {};
      if (typeof pattern === 'string') {
        if (path !== pattern) continue;
      } else {
        const m = path.match(pattern);
        if (!m) continue;
        params = { id: m[1] };
      }
      const method = request.method.charAt(0) + request.method.slice(1).toLowerCase();
      const fn = mod['onRequest' + method] || mod.onRequest || (() => json405());

      const context = { request, env, params, access, waitUntil: (p) => ctx.waitUntil(p) };
      context.next = () => fn(context);
      try {
        // /api/admin/* requires a valid session (role checked per route)
        if (path.startsWith('/api/admin/')) return await adminGuard(context);
        return await fn(context);
      } catch (e) {
        console.error(path, e && e.message);
        return new Response(JSON.stringify({ ok: false, error: 'server_error' }), { status: 500, headers: { 'content-type': 'application/json' } });
      }
    }
    return json404();
  },
};
