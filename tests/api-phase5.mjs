// Phase 5 API + page test: SEO pages, sitemap/robots, posts, links, eligibility data, usage counter, Telegram settings
import { req, login, check, done, roles, ADMIN_PASS, BASE } from './lib.mjs';

const admin = (await login('', ADMIN_PASS)).cookie;
const su = 'gr' + Date.now().toString(36).slice(-5);
await req('POST', '/api/admin/staff', { name: 'Growth Test', username: su, pin: '4321' }, admin);
const staff = (await login(su, '4321')).cookie;
check(!!admin && !!staff, 'admin + staff login');
const ck = { admin, staff };
const page = async (path, extra) => { const r = await fetch(BASE + path, { redirect: 'manual', ...extra }); return { status: r.status, text: await r.text(), headers: r.headers }; };
const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
const tag = Date.now().toString(36);

// ---------- guards on the new admin routes ----------
await roles('GET', '/api/admin/posts', undefined, ck);
await roles('GET', '/api/admin/links', undefined, ck);
await roles('GET', '/api/admin/usage', undefined, ck);
await roles('GET', '/api/admin/telegram', undefined, ck);
await roles('POST', '/api/admin/posts', { kind: 'nope' }, ck, { admin: 400 });
await roles('PUT', '/api/admin/telegram', { chat: 'bad chat!' }, ck, { admin: 400 });

// ---------- bharti with eligibility ----------
let r = await req('POST', '/api/admin/bharti', { title_mr: 'चाचणी भरती ' + tag, title_en: 'Test Police Bharti ' + tag, title_hi: 'टेस्ट भर्ती', last_date: '2099-01-31', posts: '120', el_min: 30, el_max: 20 }, admin);
check(r.status === 400 && r.json.error === 'invalid_elig', 'bharti: min age > max age → 400', r.json);
r = await req('POST', '/api/admin/bharti', { title_mr: '<script>alert(1)</script>चाचणी भरती ' + tag, title_en: 'Test Police Bharti ' + tag, title_hi: 'टेस्ट भर्ती ' + tag, subtitle: '(Constable)', last_date: '2099-01-31', posts: '120',
  docs_mr: 'आधार कार्ड\nफोटो', el_min: 18, el_max: 28, el_qual: 2, el_gender: 'all', official_link: 'https://example.gov.in/' }, admin);
check(r.status === 200 && r.json.id && r.json.url === `/bharti/${r.json.id}-test-police-bharti-${tag}`, 'bharti saved, URL from the English title', r.json);
const bid = r.json.id, burl = r.json.url;
let pub = (await req('GET', '/api/bharti')).json.items.find((x) => x.id === bid);
check(pub && pub.el_min === 18 && pub.el_max === 28 && pub.el_qual === 2 && pub.url === burl, 'public /api/bharti has eligibility + url', pub);

let p = await page(burl);
check(p.status === 200 && p.headers.get('content-type').includes('text/html'), 'bharti SEO page 200');
check(p.text.includes(`<link rel="canonical" href="${BASE}${burl}">`) && p.text.includes('hreflang="hi"') && p.text.includes('hreflang="x-default"'), 'canonical + hreflang alternates');
check(!p.text.includes('<script>alert') && p.text.includes('&lt;script&gt;'), 'title is HTML-escaped on the page');
check(p.text.includes('18 ते 28 वर्षे') && p.text.includes('12 वी / ITI') && p.text.includes('आधार कार्ड') && p.text.includes('wa.me/'), 'page shows eligibility, documents, WhatsApp apply');
check(ld(p.text).every(Boolean) && ld(p.text).some((x) => x['@type'] === 'BreadcrumbList'), 'JSON-LD valid (breadcrumbs)');
check(/<title>[^<]*चाचणी भरती[^<]*\| VY E-Services<\/title>/.test(p.text) && /<meta name="description" content="[^"]{20,}">/.test(p.text), 'title + meta description');
p = await page(burl + '?lang=en');
check(p.text.includes('<html lang="en">') && p.text.includes('Test Police Bharti ' + tag) && p.text.includes('18 to 28 years') && p.text.includes(`href="${BASE}${burl}?lang=en"`), 'English version (?lang=en) with its own canonical');
p = await page(burl + '?lang=hi');
check(p.text.includes('<html lang="hi">') && p.text.includes('टेस्ट भर्ती ' + tag) && p.text.includes('अंतिम तिथि'), 'Hindi version');
p = await page(`/bharti/${bid}-wrong-slug?lang=hi`);
check(p.status === 301 && p.headers.get('location') === `${BASE}${burl}?lang=hi`, 'wrong slug → 301 to canonical (keeps language)', p.headers.get('location'));
p = await page(`/bharti/${bid}`);
check(p.status === 301 && p.headers.get('location').endsWith(burl), 'id without slug → 301');
p = await page('/bharti');
check(p.status === 200 && p.text.includes(burl) && p.text.includes('ItemList'), '/bharti list links to the page');
check((await page('/bharti?page=2')).status === 200 && (await page('/bharti?cat=yojana')).status === 200, 'list pagination + category filter');
p = await page('/bharti/99999999-nothing');
check(p.status === 404 && p.text.includes('noindex'), 'unknown id → 404 page with noindex');
// Devanagari-only title → Marathi slug, still reachable
r = await req('POST', '/api/admin/bharti', { title_mr: 'पोलीस भरती ' + tag, last_date: '2099-02-01' }, admin);
const dev = (await req('GET', '/api/admin/bharti', undefined, admin)).json.items.find((x) => x.id === r.json.id);
check(dev && /^\/bharti\/\d+-पोलीस-भरती-/.test(dev.url), 'Marathi-only title gets a Marathi slug', dev && dev.url);
check((await page(encodeURI(dev.url))).status === 200, 'Marathi slug page opens (percent-encoded URL)');
// hidden bharti → 404 and not in the sitemap
await req('PUT', '/api/admin/bharti/' + dev.id, { ...dev, active: 0 }, admin);
check((await page(encodeURI(dev.url))).status === 404, 'hidden bharti → 404');
// edit keeps / clears eligibility
await req('PUT', '/api/admin/bharti/' + bid, { ...pub, title_mr: pub.title_mr, el_min: '', el_max: '', el_qual: 0, el_gender: 'all' }, admin);
pub = (await req('GET', '/api/bharti')).json.items.find((x) => x.id === bid);
check(pub.el_min === null && pub.el_max === null, 'clearing the eligibility fields removes the row');
await req('PUT', '/api/admin/bharti/' + bid, { ...pub, el_min: 18, el_max: 28, el_qual: 2, el_gender: 'f' }, admin);
pub = (await req('GET', '/api/bharti')).json.items.find((x) => x.id === bid);
check(pub.el_gender === 'f' && pub.el_max === 28, 'edit updates eligibility');

// ---------- posts (yojana / blog) ----------
r = await req('POST', '/api/admin/posts', { kind: 'yojana', title_mr: '' }, admin); check(r.status === 400, 'post without title → 400');
r = await req('POST', '/api/admin/posts', { kind: 'yojana', title_mr: 'x', min_age: 50, max_age: 20 }, admin); check(r.status === 400, 'post min age > max age → 400');
r = await req('POST', '/api/admin/posts', { kind: 'yojana', title_mr: 'x', max_income: 'abc' }, admin); check(r.status === 400, 'post income not a number → 400');
r = await req('POST', '/api/admin/posts', [1, 2], admin); check(r.status === 400, 'post body array → 400');
r = await req('POST', '/api/admin/posts', { kind: 'yojana', title_mr: 'लाडकी बहीण योजना <b>' + tag + '</b>', title_en: 'Ladki Bahin Yojana ' + tag, summary_mr: 'महिलांसाठी दरमहा मदत.', body_mr: '## कोण पात्र?\n\n- 21 ते 65 वर्षे\n- महाराष्ट्र रहिवासी\n\nअर्ज ऑनलाईन करा.',
  min_age: 21, max_age: 65, gender: 'f', max_income: 250000, official_link: 'javascript:alert(1)' }, admin);
check(r.status === 200 && r.json.url === `/yojana/${r.json.id}-ladki-bahin-yojana-${tag}`, 'yojana saved', r.json);
const yid = r.json.id, yurl = r.json.url;
const yrow = (await req('GET', '/api/admin/posts/' + yid, undefined, admin)).json.item;
check(yrow.title_mr === 'लाडकी बहीण योजना ' + tag && yrow.official_link === '', 'HTML tags stripped, javascript: link dropped', yrow);
p = await page(yurl);
check(p.status === 200 && p.text.includes('<h2>कोण पात्र?</h2>') && p.text.includes('<li>21 ते 65 वर्षे</li>') && p.text.includes('₹2,50,000') && p.text.includes('फक्त महिला'), 'yojana page: headings, list, eligibility');
const ys = (await req('GET', '/api/posts?kind=yojana')).json;
check(ys.ok && ys.items.some((x) => x.id === yid && x.max_income === 250000 && x.url === yurl) && !('body_mr' in ys.items[0]), 'public /api/posts list (no long body)');
check((await req('GET', '/api/posts?kind=secret')).status === 400, '/api/posts bad kind → 400');
r = await req('POST', '/api/admin/posts', { kind: 'blog', title_mr: 'PAN कार्ड कसे काढायचे ' + tag, title_en: 'How to apply for PAN ' + tag, body_mr: 'पहिला परिच्छेद.\n\nदुसरा परिच्छेद.' }, admin);
const blogUrl = r.json.url;
p = await page(blogUrl);
check(p.status === 200 && ld(p.text).some((x) => x && x['@type'] === 'BlogPosting' && x.headline.includes('PAN')), 'blog page has BlogPosting JSON-LD');
check((await page(blogUrl.replace('/blog/', '/yojana/'))).status === 404, 'blog id under /yojana → 404');
check((await page('/blog')).text.includes(blogUrl) && (await page('/yojana')).text.includes(yurl), 'lists show the new posts');
r = await req('PUT', '/api/admin/posts/99999999', { kind: 'blog', title_mr: 'x' }, admin); check(r.status === 404, 'PUT unknown post → 404');

// ---------- important links ----------
r = await req('POST', '/api/admin/links', { title_mr: 'वाईट https://spam.example', url: 'https://ok.gov.in' }, admin); check(r.status === 400, 'link title containing a URL → 400');
r = await req('POST', '/api/admin/links', { title_mr: 'नाव', url: 'ftp://x' }, admin); check(r.status === 400, 'link without https → 400');
r = await req('POST', '/api/admin/links', { title_mr: 'चाचणी पोर्टल ' + tag, title_en: 'Test portal ' + tag, url: 'https://test.gov.in/' + tag, grp: 'edu' }, admin);
check(r.status === 200, 'link saved');
const lid = r.json.id;
p = await page('/links?lang=en');
check(p.text.includes('Test portal ' + tag) && p.text.includes('Education / results') && p.text.includes('rel="noopener nofollow"'), '/links page (English) shows the group + link');
await req('DELETE', '/api/admin/links/' + lid, undefined, admin);
check(!(await page('/links')).text.includes('चाचणी पोर्टल ' + tag), 'deleted link gone');

// ---------- sitemap + robots ----------
p = await page('/sitemap.xml');
check(p.status === 200 && p.text.startsWith('<?xml') && p.text.includes(`<loc>${BASE}${burl}</loc>`) && p.text.includes(`<loc>${BASE}${yurl}</loc>`) && p.text.includes(`<loc>${BASE}/tools</loc>`), 'sitemap lists pages, bharti and posts');
check(!p.text.includes(encodeURI(dev.url)), 'sitemap skips hidden bharti');
p = await page('/robots.txt');
check(p.status === 200 && p.text.includes('Disallow: /admin/') && p.text.includes(`Sitemap: ${BASE}/sitemap.xml`), 'robots.txt with sitemap line');

// ---------- usage counter ----------
const before = (await req('GET', '/api/admin/usage', undefined, admin)).json.items.find((x) => x.tool === 'emi');
r = await req('POST', '/api/usage', { tool: 'emi' }); check(r.status === 200 && r.json.counted, 'usage counted');
check((await req('POST', '/api/usage', { tool: '<script>' })).status === 400, 'unknown tool → 400');
check((await req('POST', '/api/usage', 'not json')).status === 400, 'usage junk body → 400');
const after = (await req('GET', '/api/admin/usage', undefined, admin)).json.items.find((x) => x.tool === 'emi');
check(after && after.n === (before ? before.n : 0) + 1, 'admin usage shows +1', [before, after]);
const flood = { headers: { 'cf-connecting-ip': '192.0.2.' + Math.floor(Math.random() * 250) } };
let last;
for (let i = 0; i < 201; i++) last = await req('POST', '/api/usage', { tool: 'gst' }, undefined, flood);
check(last.status === 200 && last.json.counted === false, 'more than 200 per IP per day → not counted', last.json);

// ---------- Telegram ----------
let tg = (await req('GET', '/api/admin/telegram', undefined, admin)).json;
check(tg.ok && tg.token === false, 'Telegram: no token in test env');
check((await req('PUT', '/api/admin/telegram', { chat: '@vy_test_channel', on: true }, admin)).status === 200, 'chat id saved');
check((await req('PUT', '/api/admin/telegram', { on: 'yes' }, admin)).status === 400, 'on must be boolean');
check((await req('PUT', '/api/admin/telegram', {}, admin)).status === 400, 'empty body → 400');
tg = (await req('GET', '/api/admin/telegram', undefined, admin)).json;
check(tg.chat === '@vy_test_channel' && tg.on === true, 'settings read back');
r = await req('POST', '/api/admin/telegram', undefined, admin);
check(r.status === 200 && r.json.sent === false && r.json.reason === 'no_token', 'test message without token → not sent, explained');
check(!JSON.stringify((await req('GET', '/api/site')).json).includes('vy_test_channel'), 'chat id never in the public site API');
const bk = (await req('GET', '/api/admin/backup?table=settings', undefined, admin)).json;
check(!JSON.stringify(bk).includes('vy_test_channel'), 'chat id not in backups');
await req('PUT', '/api/admin/telegram', { chat: '' }, admin);

// clean up
for (const id of [bid, dev.id]) await req('DELETE', '/api/admin/bharti/' + id, undefined, admin);
for (const id of [yid]) await req('DELETE', '/api/admin/posts/' + id, undefined, admin);
done('phase5 api');
