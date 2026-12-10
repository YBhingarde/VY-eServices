// VY E-Services service worker. Bump VERSION on every deploy that changes cached files.
// Rules: pages are network-first (always fresh when online, cached copy when offline);
// /api/ and /admin/ are never touched; heavy OCR/PDF libraries are not cached here.
const VERSION = 'vy-2026-12-10-5';
const CORE = ['/', '/tools', '/offline', '/css/style.css', '/css/tools.css', '/css/pages.css', '/css/dark.css', '/js/theme.js', '/js/config.js', '/js/i18n.js', '/js/main.js', '/js/pwa.js', '/images/logo/vy-logo.png', '/images/logo/favicon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const skip = (url) => url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') ||
  url.pathname.startsWith('/js/vendor/tesseract/') || url.pathname === '/sw.js';

// A navigation may not be answered with a redirected response (static .html URLs redirect to clean URLs)
const plain = (r) => (r && r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (skip(url)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic' && !res.headers.get('content-range')) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' && !url.search.includes('lang=') });
      if (hit) return plain(hit);
      if (req.mode === 'navigate') return plain(await caches.match('/offline')) || Response.error();
      return Response.error();
    }
  })());
});
