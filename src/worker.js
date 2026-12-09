// ===== VY E-Services : Cloudflare Worker (website + API) =====
// Serves the static site from public/ and routes /api/* requests to the handlers below.
import * as bharti from '../functions/api/bharti.js';
import * as status from '../functions/api/status.js';
import * as login from '../functions/api/login.js';
import * as logout from '../functions/api/logout.js';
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

const ROUTES = [
  ['/api/bharti', bharti],
  ['/api/status', status],
  ['/api/login', login],
  ['/api/logout', logout],
  ['/api/admin/me', me],
  ['/api/admin/bharti', adminBharti],
  [/^\/api\/admin\/bharti\/(\d+)$/, adminBhartiId],
  ['/api/admin/bills', adminBills],
  [/^\/api\/admin\/bills\/(\d+)$/, adminBillsId],
  ['/api/admin/services', services],
  ['/api/admin/stats', stats],
  ['/api/admin/export', exportCsv],
  ['/api/site', site],
  ['/api/reviews', reviews],
  [/^\/api\/media\/(\d+)$/, mediaId],
  ['/api/admin/settings', settings],
  ['/api/admin/faqs', faqs],
  ['/api/admin/reviews', adminReviews],
  [/^\/api\/admin\/reviews\/(\d+)$/, adminReviewsId],
  ['/api/admin/media', media],
];

const json404 = () => new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // Not an API call: serve the static file
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);

    for (const [pattern, mod] of ROUTES) {
      let params = {};
      if (typeof pattern === 'string') {
        if (path !== pattern) continue;
      } else {
        const m = path.match(pattern);
        if (!m) continue;
        params = { id: m[1] };
      }
      const method = request.method.charAt(0) + request.method.slice(1).toLowerCase();
      const fn = mod['onRequest' + method] || mod.onRequest;
      if (!fn) return new Response('Method not allowed', { status: 405 });

      const context = { request, env, params, waitUntil: (p) => ctx.waitUntil(p) };
      const run = () => fn(context);
      // /api/admin/* requires a valid admin session
      if (path.startsWith('/api/admin/')) return adminGuard({ ...context, next: run });
      return run();
    }
    return json404();
  },
};
