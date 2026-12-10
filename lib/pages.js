// Pages rendered by the Worker for search engines and sharing:
//   /bharti, /bharti/<id>-<slug>, /yojana[/<id>-<slug>], /blog[/<id>-<slug>], /links, /sitemap.xml, /robots.txt
// Language: ?lang=hi|en (Marathi without a parameter). Everything is escaped; content is plain text from the admin.
import { PT } from './pages-i18n.js';
import { pathOf, slugify, latinSlug } from './growth.js';
import { todayIST, CATS } from './util.js';

const LANGS = ['mr', 'hi', 'en'];
const PAGE = 30;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = (row, f, l) => String(row[f + '_' + l] || row[f + '_mr'] || '').trim();
const dmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const inr = (n) => Number(n).toLocaleString('en-IN');
const imgSrc = (s) => (!s ? '' : /^(https?:)?\//.test(s) ? s : '/' + s);
const withLang = (href, l) => (l === 'mr' ? href : href + (href.includes('?') ? '&' : '?') + 'lang=' + l);
const tr = (l) => (k, v) => { let s = PT[l][k] ?? PT.mr[k] ?? k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

const send = (body, status = 200, type = 'text/html; charset=utf-8', cache = 'public, max-age=60') =>
  new Response(body, { status, headers: { 'content-type': type, 'cache-control': status === 200 ? cache : 'no-store', 'x-content-type-options': 'nosniff' } });

function daysLeft(d, today) { return d ? Math.round((Date.parse(d) - Date.parse(today)) / 86400000) : null; }
function badge(c, n) {
  if (n === null) return '';
  if (n < 0) return `<span class="cd over">${c.t('expired')}</span>`;
  if (n === 0) return `<span class="cd hot">${c.t('today')}</span>`;
  return `<span class="cd${n <= 3 ? ' hot' : ''}">${c.t('left', { n })}</span>`;
}

// Admin text → paragraphs / lists / small headings
export function rich(text) {
  return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!lines.length) return '';
    if (lines.every((l) => /^[-•*]\s+/.test(l))) return '<ul>' + lines.map((l) => `<li>${esc(l.replace(/^[-•*]\s+/, ''))}</li>`).join('') + '</ul>';
    if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) return `<h2>${esc(lines[0].replace(/^#+\s+/, ''))}</h2>`;
    return '<p>' + lines.map(esc).join('<br>') + '</p>';
  }).join('\n');
}

function layout(c, { title, desc, path, body, ld = [], noindex = false, active = '', image = '' }) {
  const { t, lang, origin } = c;
  const url = origin + encodeURI(withLang(path, lang));
  const nav = [['/', 'nav.home'], ['/bharti', 'nav.bharti'], ['/yojana', 'nav.yojana'], ['/blog', 'nav.blog'], ['/links', 'nav.links'], ['/tools', 'nav.tools']]
    .map(([h, k]) => `<a href="${withLang(h, h === '/' || h === '/tools' ? 'mr' : lang)}"${active === h ? ' class="active"' : ''}>${t(k)}</a>`).join('');
  const langs = LANGS.map((l) => `<a data-lang-btn="${l}" href="${withLang(path, l)}" hreflang="${l}"${l === lang ? ' class="active"' : ''}>${{ mr: 'मरा', hi: 'हिं', en: 'EN' }[l]}</a>`).join('');
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'VY E-Services', item: origin + '/' }] };
  if (active && active !== '/') crumbs.itemListElement.push({ '@type': 'ListItem', position: 2, name: t('nav' + active.replace('/', '.')), item: origin + withLang(active, lang) });
  if (path !== active && !noindex) crumbs.itemListElement.push({ '@type': 'ListItem', position: crumbs.itemListElement.length + 1, name: title, item: url });
  const jsonld = [crumbs, ...ld].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} | VY E-Services</title>
<meta name="description" content="${esc(clip(desc, 160))}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(origin + encodeURI(withLang(path, l)))}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${esc(origin + encodeURI(path))}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="VY E-Services">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(clip(desc, 200))}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(origin + (imgSrc(image) || '/images/banners/services-banner.jpg'))}">
<meta name="theme-color" content="#0A2463">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/images/logo/favicon.png"><link rel="apple-touch-icon" href="/images/logo/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3/dist/tabler-icons.min.css">
<link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/pages.css"><link rel="stylesheet" href="/css/dark.css">
<script src="/js/theme.js"></script>
${jsonld}
</head>
<body class="sp" data-copied="${esc(t('copied'))}">
<div class="bg" aria-hidden="true"><span></span><span></span><span></span></div>
<header class="header container">
  <div class="bar glass">
    <a href="${withLang('/', 'mr')}" class="logo"><img src="/images/logo/vy-logo.png" alt="VY E-Services" width="120" height="83"></a>
    <nav class="nav">${nav}</nav>
    <div class="hdr-tools"><button type="button" class="btn btn-ghost btn-sm pwa-btn" id="pwaBtn" hidden><i class="ti ti-download"></i><span>${t('install')}</span></button><button type="button" class="theme-btn" data-theme-btn data-dark-label="${esc(t('theme.dark'))}" data-light-label="${esc(t('theme.light'))}" aria-label="${esc(t('theme.dark'))}"><i class="ti ti-moon"></i></button><div class="seg sp-lang">${langs}</div></div>
  </div>
  <nav class="sp-nav" aria-label="menu">${nav}</nav>
</header>
<main class="container sp-main">
${body}
</main>
<footer class="container"><div>© VY E-Services · ${t('tagline')}</div><div class="dev-line">${t('footer.dev')} <a href="https://yashbhingarde.vercel.app/" target="_blank" rel="noopener">Yash Bhingarde</a></div></footer>
${c.wa ? `<a class="wa-float" href="https://wa.me/${esc(c.wa)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="ti ti-brand-whatsapp"></i></a>` : ''}
<div class="toast" id="toast"></div>
<script src="/js/pwa.js" defer></script><script src="/js/pages.js" defer></script>
</body>
</html>`;
}

function notFound(c) {
  const body = `<section class="sp-head"><h1>${c.t('nf.h')}</h1><p>${c.t('nf.p')}</p><a class="btn btn-primary" href="${withLang('/', 'mr')}"><i class="ti ti-home"></i>${c.t('back')}</a></section>`;
  return send(layout(c, { title: c.t('nf.h'), desc: c.t('nf.p'), path: c.url.pathname, body, noindex: true }), 404);
}

function pager(c, path, page, more) {
  if (page <= 1 && !more) return '';
  const href = (p) => withLang(p > 1 ? `${path}${path.includes('?') ? '&' : '?'}page=${p}` : path, c.lang);
  return `<div class="sp-pager">${page > 1 ? `<a class="btn btn-ghost btn-sm" rel="prev" href="${href(page - 1)}"><i class="ti ti-arrow-left"></i>${c.t('prev')}</a>` : '<span></span>'}${more ? `<a class="btn btn-ghost btn-sm" rel="next" href="${href(page + 1)}">${c.t('next')}<i class="ti ti-arrow-right"></i></a>` : ''}</div>`;
}

function bhCard(c, r) {
  const n = daysLeft(r.last_date, c.today);
  return `<a class="sp-card glass${n !== null && n < 0 ? ' expired' : ''}" href="${withLang(pathOf('bharti', r), c.lang)}">
  <div class="row"><span class="cat">${c.t('cat.' + (CATS.includes(r.category) ? r.category : 'bharti'))}</span>${badge(c, n)}</div>
  <h3>${esc(pick(r, 'title', c.lang))}</h3>${r.subtitle ? `<div class="subt">${esc(r.subtitle)}</div>` : ''}
  <div class="sp-meta">${r.posts ? `<span><i class="ti ti-users"></i>${c.t('posts')}: <b>${esc(r.posts)}</b></span>` : ''}<span><i class="ti ti-calendar"></i>${c.t('lastdate')}: <b>${r.last_date ? dmy(r.last_date) : c.t('nodate')}</b></span></div>
</a>`;
}
function postCard(c, base, r) {
  return `<a class="sp-card glass" href="${withLang(pathOf(base, r), c.lang)}">
  <h3>${esc(pick(r, 'title', c.lang))}</h3><p>${esc(clip(pick(r, 'summary', c.lang) || pick(r, 'body', c.lang), 180))}</p>
  <div class="sp-meta"><span><i class="ti ti-clock"></i>${c.t('updated')}: ${dmy(r.updated_at)}</span><span class="more">${c.t('more')} <i class="ti ti-arrow-right"></i></span></div>
</a>`;
}

async function listPage(c, base) {
  const page = Math.min(1000, Math.max(1, parseInt(c.url.searchParams.get('page'), 10) || 1));
  const cat = base === 'bharti' && CATS.includes(c.url.searchParams.get('cat')) ? c.url.searchParams.get('cat') : '';
  let rows;
  if (base === 'bharti') {
    rows = (await c.env.DB.prepare(`SELECT id, category, title_mr, title_hi, title_en, subtitle, posts, last_date FROM bharti WHERE active = 1 ${cat ? 'AND category = ?2' : ''}
      ORDER BY CASE WHEN last_date IS NULL OR last_date >= ?1 THEN 0 ELSE 1 END, last_date ASC, id DESC LIMIT ${PAGE + 1} OFFSET ${(page - 1) * PAGE}`).bind(...(cat ? [c.today, cat] : [c.today])).all()).results;
  } else {
    rows = (await c.env.DB.prepare(`SELECT id, slug, title_mr, title_hi, title_en, summary_mr, summary_hi, summary_en, substr(body_mr, 1, 300) body_mr, substr(body_hi, 1, 300) body_hi, substr(body_en, 1, 300) body_en, updated_at
      FROM posts WHERE kind = ? AND active = 1 ORDER BY id DESC LIMIT ${PAGE + 1} OFFSET ${(page - 1) * PAGE}`).bind(base).all()).results;
  }
  const more = rows.length > PAGE; rows = rows.slice(0, PAGE);
  const path = '/' + base + (cat ? '?cat=' + cat : '');
  let inner;
  if (!rows.length) inner = `<div class="empty glass">${c.t('none')}</div>`;
  else if (base === 'bharti') {
    const open = rows.filter((r) => { const n = daysLeft(r.last_date, c.today); return n === null || n >= 0; }), shut = rows.filter((r) => !open.includes(r));
    inner = (open.length ? `<h2 class="sp-h2">${c.t('open')} (${open.length})</h2><div class="sp-grid">${open.map((r) => bhCard(c, r)).join('')}</div>` : '') +
      (shut.length ? `<h2 class="sp-h2 muted">${c.t('closed')}</h2><div class="sp-grid">${shut.map((r) => bhCard(c, r)).join('')}</div>` : '');
  } else inner = `<div class="sp-grid">${rows.map((r) => postCard(c, base, r)).join('')}</div>`;
  const chips = base === 'bharti' ? `<div class="sp-chips">${['', ...CATS].map((k) => `<a href="${withLang('/bharti' + (k ? '?cat=' + k : ''), c.lang)}"${k === cat ? ' class="active"' : ''}>${k ? c.t('cat.' + k) : '★'}</a>`).join('')}</div>` : '';
  const body = `<section class="sp-head"><h1>${c.t(base + '.h')}</h1><p>${c.t(base + '.d')}</p>${base !== 'blog' ? `<a class="btn btn-navy btn-sm" href="/tools#elig"><i class="ti ti-user-check"></i>${c.t('check')}</a>` : ''}</section>
${chips}${inner}${pager(c, path, page, more)}`;
  const pPath = page > 1 ? `${path}${path.includes('?') ? '&' : '?'}page=${page}` : path;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: rows.map((r, i) => ({ '@type': 'ListItem', position: (page - 1) * PAGE + i + 1, url: c.origin + withLang(pathOf(base, r), c.lang), name: pick(r, 'title', c.lang) })) }];
  return send(layout(c, { title: c.t(base + '.h'), desc: c.t(base + '.d'), path: pPath, body, ld, active: '/' + base }));
}

function eligList(c, e, isPost) {
  const li = [];
  if (e.min != null || e.max != null) li.push(`<li><b>${c.t('age')}:</b> ${e.min != null && e.max != null ? c.t('age.range', { a: e.min, b: e.max }) : e.min != null ? c.t('age.min', { a: e.min }) : c.t('age.max', { b: e.max })}${!isPost && e.max != null ? ` <small>(${c.t('age.relax')})</small>` : ''}</li>`);
  if (e.qual) li.push(`<li><b>${c.t('qual')}:</b> ${c.t('q.' + e.qual)}</li>`);
  if (e.gender && e.gender !== 'all') li.push(`<li><b>${c.t('gender')}:</b> ${c.t('g.' + e.gender)}</li>`);
  if (e.income != null) li.push(`<li><b>${c.t('income')}:</b> ${c.t('income.max', { n: inr(e.income) })}</li>`);
  return li.length ? `<section class="sp-box"><h2><i class="ti ti-user-check"></i>${c.t('elig')}</h2><ul class="sp-elig">${li.join('')}</ul><a class="btn btn-navy btn-sm" href="/tools#elig"><i class="ti ti-checklist"></i>${c.t('check')}</a></section>` : '';
}
const waBtn = (c, key, title, url, label) => (c.wa ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${esc(c.wa)}?text=${encodeURIComponent(c.t(key, { t: title }) + '\n' + url)}"><i class="ti ti-brand-whatsapp"></i>${label}</a>` : '');

async function detailPage(c, base, id, slug) {
  const row = base === 'bharti'
    ? await c.env.DB.prepare(`SELECT b.*, e.min_age el_min, e.max_age el_max, e.qual el_qual, e.gender el_gender FROM bharti b LEFT JOIN bharti_elig e ON e.bharti_id = b.id WHERE b.id = ? AND b.active = 1`).bind(id).first()
    : await c.env.DB.prepare('SELECT * FROM posts WHERE id = ? AND kind = ? AND active = 1').bind(id, base).first();
  if (!row) return notFound(c);
  const canon = pathOf(base, row);
  let given = slug || '';
  try { given = decodeURIComponent(given); } catch (e) { /* keep raw */ }
  if ('/' + base + '/' + id + '-' + given !== canon) return Response.redirect(c.origin + withLang(encodeURI(canon), c.lang), 301);

  const { t, lang } = c, title = pick(row, 'title', lang), url = c.origin + withLang(canon, lang);
  const share = `<button type="button" class="btn btn-ghost" data-share data-title="${esc(title)}"><i class="ti ti-share"></i>${t('share')}</button>`;
  const official = row.official_link ? `<a class="btn btn-ghost" href="${esc(row.official_link)}" target="_blank" rel="noopener nofollow"><i class="ti ti-external-link"></i>${t('official')}</a>` : '';
  const img = row.image ? `<img class="sp-img" src="${esc(imgSrc(row.image))}" alt="${esc(title)}" loading="lazy">` : '';
  let body, desc, ld = [];
  if (base === 'bharti') {
    const n = daysLeft(row.last_date, c.today), over = n !== null && n < 0;
    const docs = pick(row, 'docs', lang).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const rel = (await c.env.DB.prepare(`SELECT id, category, title_mr, title_hi, title_en, subtitle, posts, last_date FROM bharti WHERE active = 1 AND id <> ? AND (last_date IS NULL OR last_date >= ?) ORDER BY last_date IS NULL, last_date ASC LIMIT 4`).bind(id, c.today).all()).results;
    desc = [title, row.subtitle, row.posts ? `${t('posts')}: ${row.posts}` : '', row.last_date ? `${t('lastdate')}: ${dmy(row.last_date)}` : '', t('apply')].filter(Boolean).join(' · ');
    body = `<nav class="crumbs"><a href="${withLang('/', 'mr')}">${t('nav.home')}</a> › <a href="${withLang('/bharti', lang)}">${t('nav.bharti')}</a></nav>
<article class="sp-art glass${over ? ' expired' : ''}">
  <div class="row"><span class="cat">${t('cat.' + (CATS.includes(row.category) ? row.category : 'bharti'))}</span>${badge(c, n)}</div>
  <h1>${esc(title)}</h1>${row.subtitle ? `<p class="subt">${esc(row.subtitle)}</p>` : ''}
  ${img}
  <div class="sp-facts">${row.posts ? `<div><small>${t('posts')}</small><b>${esc(row.posts)}</b></div>` : ''}<div><small>${t('lastdate')}</small><b>${row.last_date ? dmy(row.last_date) : t('nodate')}</b></div>${row.fee_note ? `<div class="wide"><small>${t('fee')}</small><b>${esc(row.fee_note)}</b></div>` : ''}</div>
  ${eligList(c, { min: row.el_min, max: row.el_max, qual: row.el_qual, gender: row.el_gender }, false)}
  ${docs.length ? `<section class="sp-box"><h2><i class="ti ti-files"></i>${t('docs')}</h2><ul class="sp-docs">${docs.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></section>` : ''}
  <p class="sp-verify"><i class="ti ti-info-circle"></i>${t('verify')}</p>
  <div class="sp-actions">${waBtn(c, over ? 'wa.help' : 'wa.apply', title, url, over ? t('ask') : t('apply'))}${official}${share}</div>
</article>
${rel.length ? `<h2 class="sp-h2">${t('related')}</h2><div class="sp-grid">${rel.map((r) => bhCard(c, r)).join('')}</div>` : ''}`;
  } else {
    const sum = pick(row, 'summary', lang), text = pick(row, 'body', lang);
    desc = sum || text || title;
    body = `<nav class="crumbs"><a href="${withLang('/', 'mr')}">${t('nav.home')}</a> › <a href="${withLang('/' + base, lang)}">${t('nav.' + base)}</a></nav>
<article class="sp-art glass">
  <h1>${esc(title)}</h1>${sum ? `<p class="lead">${esc(sum)}</p>` : ''}
  <p class="sp-date"><i class="ti ti-clock"></i>${t('updated')}: ${dmy(row.updated_at)}</p>
  ${img}
  ${base === 'yojana' ? eligList(c, { min: row.min_age, max: row.max_age, gender: row.gender, income: row.max_income }, true) : ''}
  <div class="sp-body">${rich(text)}</div>
  ${base === 'yojana' ? `<p class="sp-verify"><i class="ti ti-info-circle"></i>${t('verify')}</p>` : ''}
  <div class="sp-actions">${waBtn(c, 'wa.help', title, url, t('help'))}${official}${share}</div>
</article>`;
    if (base === 'blog') ld = [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: title, description: clip(desc, 200), inLanguage: lang, datePublished: String(row.created_at).replace(' ', 'T') + 'Z', dateModified: String(row.updated_at).replace(' ', 'T') + 'Z', mainEntityOfPage: url, author: { '@type': 'Organization', name: 'VY E-Services' }, publisher: { '@type': 'Organization', name: 'VY E-Services', logo: { '@type': 'ImageObject', url: c.origin + '/images/logo/vy-logo.png' } }, ...(row.image ? { image: c.origin + imgSrc(row.image) } : {}) }];
  }
  return send(layout(c, { title, desc, path: canon, body, ld, active: '/' + base, image: row.image }));
}

async function linksPage(c) {
  const rows = (await c.env.DB.prepare('SELECT grp, title_mr, title_hi, title_en, url FROM links WHERE active = 1 ORDER BY sort, id LIMIT 300').all()).results;
  const groups = ['job', 'edu', 'id', 'other'].map((g) => [g, rows.filter((r) => r.grp === g)]).filter(([, l]) => l.length);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const body = `<section class="sp-head"><h1>${c.t('links.h')}</h1><p>${c.t('links.d')}</p></section>
${groups.length ? groups.map(([g, l]) => `<h2 class="sp-h2">${c.t('grp.' + g)}</h2><div class="sp-links">${l.map((r) => `<a class="glass" href="${esc(r.url)}" target="_blank" rel="noopener nofollow"><i class="ti ti-world"></i><span><b>${esc(pick(r, 'title', c.lang))}</b><small>${esc(host(r.url))}</small></span><i class="ti ti-external-link"></i></a>`).join('')}</div>`).join('') : `<div class="empty glass">${c.t('none')}</div>`}`;
  return send(layout(c, { title: c.t('links.h'), desc: c.t('links.d'), path: '/links', body, active: '/links' }));
}

async function sitemap(env, origin) {
  const [b, p] = await Promise.all([
    env.DB.prepare('SELECT id, title_en, title_mr, updated_at FROM bharti WHERE active = 1 ORDER BY id DESC LIMIT 3000').all(),
    env.DB.prepare('SELECT id, kind, slug, updated_at FROM posts WHERE active = 1 ORDER BY id DESC LIMIT 3000').all(),
  ]);
  const u = (loc, mod) => `<url><loc>${esc(origin + encodeURI(loc))}</loc>${mod ? `<lastmod>${String(mod).slice(0, 10)}</lastmod>` : ''}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ['/', '/tools', '/rates.html', '/bharti', '/yojana', '/blog', '/links'].map((x) => u(x)).join('\n') + '\n' +
    b.results.map((r) => u(pathOf('bharti', r), r.updated_at)).join('\n') + '\n' +
    p.results.map((r) => u(pathOf(r.kind, r), r.updated_at)).join('\n') + '\n</urlset>\n';
  return send(xml, 200, 'application/xml; charset=utf-8', 'public, max-age=3600');
}

const robots = (origin) => send(`User-agent: *\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`, 200, 'text/plain; charset=utf-8', 'public, max-age=86400');

// Returns a Response, or null when the path is not one of these pages
export async function handlePage(request, env, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const url = new URL(request.url);
  if (path === '/sitemap.xml') return sitemap(env, url.origin);
  if (path === '/robots.txt') return robots(url.origin);
  const m = path.match(/^\/(bharti|yojana|blog)(?:\/(\d{1,9})(?:-([^/]*))?)?$/);
  if (!m && path !== '/links') return null;
  const q = url.searchParams.get('lang');
  const lang = LANGS.includes(q) ? q : 'mr';
  const wa = await env.DB.prepare("SELECT value FROM settings WHERE key = 'whatsapp'").first();
  const c = { env, url, lang, t: tr(lang), origin: url.origin, today: todayIST(), wa: String((wa && wa.value) || '').replace(/\D/g, '') };
  if (path === '/links') return linksPage(c);
  const [, base, id, slug] = m;
  if (!id) return listPage(c, base);
  return detailPage(c, base, parseInt(id, 10), slug);
}
export { slugify, latinSlug };
