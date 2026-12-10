// Phase 5 UI: SEO pages in 3 languages, eligibility checker, usage counter, PWA (manifest, service worker, offline, install), admin content screens
import { chromium } from 'playwright';
import { req, login, check, done, BASE, ADMIN_PASS } from './lib.mjs';

const admin = (await login('', ADMIN_PASS)).cookie;
const tag = Date.now().toString(36);
// fixtures: one recruitment with eligibility (women 18–28, 12th), one scheme (women 21–65, income ≤ 2.5 L)
const bh = (await req('POST', '/api/admin/bharti', { title_mr: 'महिला पोलीस भरती ' + tag, title_en: 'Women Police ' + tag, last_date: '2099-03-01', posts: '50', el_min: 18, el_max: 28, el_qual: 2, el_gender: 'f' }, admin)).json;
const yo = (await req('POST', '/api/admin/posts', { kind: 'yojana', title_mr: 'महिला योजना ' + tag, title_en: 'Women Scheme ' + tag, summary_mr: 'चाचणी', min_age: 21, max_age: 65, gender: 'f', max_income: 250000 }, admin)).json;
check(bh.ok && yo.ok, 'fixtures created');
const dobFor = (age) => { const d = new Date(); return `${d.getFullYear() - age}-01-01`; };

const browser = await chromium.launch();
const errors = [];
for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(V + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED|status of (404)/.test(m.text())) errors.push(V + ' ' + m.text()); });
  const hs = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ----- SEO pages, 3 languages -----
  for (const path of ['/bharti', bh.url, '/yojana', yo.url, '/blog', '/links']) {
    for (const lang of ['mr', 'hi', 'en']) {
      await p.evaluate(() => { try { localStorage.removeItem('vy_lang'); } catch (e) {} }).catch(() => {});
      await p.goto(BASE + path + (lang === 'mr' ? '' : '?lang=' + lang), { waitUntil: 'load' });
      const ok = (await p.getAttribute('html', 'lang')) === lang && (await p.locator('h1').count()) === 1 && (await hs()) <= 1;
      check(ok, `${V} ${path} ${lang}: renders, one h1, no horizontal scroll`, await hs());
    }
  }
  // language memory: choose English on a page, next page without ?lang follows it
  await p.goto(BASE + bh.url, { waitUntil: 'load' });
  await p.click('.sp-lang [data-lang-btn="en"]'); await p.waitForURL(/lang=en/);
  await p.goto(BASE + '/yojana', { waitUntil: 'load' }); await p.waitForURL(/lang=en/);
  check((await p.getAttribute('html', 'lang')) === 'en', `${V} saved language followed on the next page`);
  await p.click('.sp-lang [data-lang-btn="mr"]'); await p.waitForLoadState('load');
  check((await p.getAttribute('html', 'lang')) === 'mr' && !p.url().includes('lang='), `${V} back to Marathi`);
  // mobile menu
  if (vname === 'mobile') check(await p.isVisible('.sp-nav') && !(await p.isVisible('.header .nav')), `${V} mobile page menu strip shown`);
  // share button copies the link when Web Share is missing
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await p.goto(BASE + bh.url, { waitUntil: 'load' });
  await p.evaluate(() => { delete Navigator.prototype.share; });
  await p.click('[data-share]'); await p.waitForTimeout(300);
  check((await p.evaluate(() => navigator.clipboard.readText())).includes(bh.url.split("-")[0]), `${V} share copies the page link`);

  // ----- home: links to the new pages -----
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForSelector(`#bh-${bh.id}`);
  const href = await p.getAttribute(`#bh-${bh.id} h3 a`, 'href');
  check(href === bh.url, `${V} home bharti card title links to its SEO page`, href);
  check(await p.locator('.bh-more a[href="/tools#elig"]').count() === 1 && await p.locator('footer .ft-links a[href="/links"]').count() === 1, `${V} home links to eligibility + important links`);

  // ----- eligibility checker -----
  await p.goto(BASE + '/tools#elig', { waitUntil: 'load' }); await p.waitForSelector('[data-tool="elig"]:not([hidden])');
  await p.waitForFunction(() => document.querySelector('#elCat').options.length > 1);
  check((await p.textContent('#elOut')).length > 0, `${V} asks for date of birth first`);
  await p.fill('#elDob', dobFor(25)); await p.selectOption('#elQual', '4'); await p.selectOption('#elGen', 'f'); await p.dispatchEvent('#elDob', 'change');
  let out = await p.textContent('#elOut');
  check(out.includes('महिला पोलीस भरती ' + tag) && out.includes('महिला योजना ' + tag) && (await p.locator(`#elOut .good a[href="${bh.url}"]`).count()) === 1, `${V} woman, 25, graduate → eligible for both`);
  await p.selectOption('#elGen', 'm'); await p.dispatchEvent('#elGen', 'change');
  check((await p.locator(`#elOut .bad a[href="${bh.url}"]`).count()) === 1 && (await p.textContent('#elOut .bad')).includes('फक्त स्त्री'), `${V} man → not eligible, reason shown`);
  await p.selectOption('#elGen', 'f'); await p.fill('#elDob', dobFor(31)); await p.dispatchEvent('#elDob', 'change');
  check((await p.locator(`#elOut .bad a[href="${bh.url}"]`).count()) === 1, `${V} age 31 > 28 (open) → not eligible`);
  await p.selectOption('#elCat', { index: 1 }); await p.dispatchEvent('#elCat', 'change');
  check((await p.locator(`#elOut .good a[href="${bh.url}"]`).count()) === 1, `${V} category relaxation (+5) → eligible again`);
  await p.fill('#elInc', '300000'); await p.dispatchEvent('#elInc', 'input');
  check((await p.locator(`#elOut .bad a[href="${yo.url}"]`).count()) === 1, `${V} income above the scheme limit → not eligible`);
  await p.selectOption('#elQual', '1'); await p.dispatchEvent('#elQual', 'change');
  check((await p.textContent('#elOut .bad')).includes('12 वी / ITI पास'), `${V} 10th pass → needs 12th`);
  for (const l of ['hi', 'en']) { await p.click(`[data-lang-btn="${l}"]`); await p.waitForTimeout(150); }
  check((await p.textContent('#elOut')).includes('Your age today') && (await hs()) <= 1, `${V} result follows the language switch, no horizontal scroll`);
  await p.click('[data-lang-btn="mr"]');

  // ----- usage counter -----
  const n0 = ((await req('GET', '/api/admin/usage', undefined, admin)).json.items.find((x) => x.tool === 'bmi') || { n: 0 }).n;
  await p.click('#picker .pk[data-id="bmi"]').catch(async () => { await p.fill('#pkQ', 'BMI'); await p.click('#picker .pk[data-id="bmi"]'); });
  await p.waitForTimeout(600);
  await p.evaluate(() => VYT.openTool('bmi')); await p.waitForTimeout(400);
  const n1 = ((await req('GET', '/api/admin/usage', undefined, admin)).json.items.find((x) => x.tool === 'bmi') || { n: 0 }).n;
  check(n1 === n0 + 1, `${V} opening a tool counts once per visit`, [n0, n1]);

  // ----- PWA -----
  const man = await (await p.request.get(BASE + '/manifest.webmanifest')).json();
  check(man.display === 'standalone' && man.icons.some((i) => i.sizes === '512x512') && man.start_url, `${V} manifest valid (512 icon, standalone)`);
  for (const ic of man.icons) check((await p.request.get(BASE + ic.src)).ok(), `${V} icon ${ic.src} exists`);
  await p.goto(BASE + '/tools', { waitUntil: 'load' });
  const swOk = await p.evaluate(async () => { const r = await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(() => res(null), 8000))]); return !!(r && r.active); });
  check(swOk, `${V} service worker active`);
  await p.reload({ waitUntil: 'load' }); // now controlled by the SW
  check(await p.evaluate(() => !!navigator.serviceWorker.controller), `${V} page controlled by the SW`);
  const cached = await p.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]); const all = (await c.keys()).map((r) => new URL(r.url).pathname); return { keys, all }; });
  check(cached.keys.length === 1 && cached.keys[0].startsWith('vy-') && cached.all.includes('/tools') && !cached.all.some((x) => x.startsWith('/api/') || x.startsWith('/admin')), `${V} one versioned cache, no /api or /admin entries`, cached.all.filter((x) => x.startsWith('/api') || x.startsWith('/admin')));
  // network-first: a changed page is fetched fresh while online
  const sw = await (await p.request.get(BASE + '/sw.js')).text();
  check(/const VERSION = 'vy-[\w-]+'/.test(sw) && sw.includes("startsWith('/api/')") && sw.includes("startsWith('/admin')"), `${V} sw.js is versioned and skips /api + /admin`);
  await ctx.setOffline(true);
  await p.reload({ waitUntil: 'load' }).catch(() => {});
  check((await p.locator('#picker').count()) === 1, `${V} offline: tools page opens from the cache`);
  await p.goto(BASE + '/rates.html', { waitUntil: 'load' }).catch(() => {});
  check(await p.waitForFunction(() => document.body && document.body.innerText.includes('इंटरनेट नाही'), null, { timeout: 6000 }).then(() => true).catch(() => false), `${V} offline: uncached page → offline page`);
  await ctx.setOffline(false);
  // install button: hidden until the browser offers installation
  await p.goto(BASE + '/tools', { waitUntil: 'load' });
  check(await p.isHidden('#pwaBtn'), `${V} install button hidden by default`);
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
  check(await p.isVisible('#pwaBtn'), `${V} install button shown on beforeinstallprompt`);
  await p.click('#pwaBtn'); await p.waitForTimeout(100);
  check(await p.evaluate(() => window.__prompted === true) && await p.isHidden('#pwaBtn'), `${V} install prompt opened, button hidden again`);
  check((await p.evaluate(async () => (await fetch('/api/bharti')).headers.get('content-type'))).includes('json'), `${V} API still served normally with the SW`);

  // ----- admin content screens (desktop) -----
  if (vname === 'desktop') {
    const a = await ctx.newPage();
    a.on('pageerror', (e) => errors.push('[admin] ' + e.message));
    await a.goto(BASE + '/admin/'); await a.fill('#pw', ADMIN_PASS); await a.click('#loginForm button'); await a.waitForSelector('#app:not([hidden])');
    // bharti form: eligibility fields saved
    await a.evaluate(() => VYA.go('bharti')); await a.waitForSelector(`#bhList .item[data-id="${bh.id}"]`);
    await a.click(`#bhList .item[data-id="${bh.id}"] [data-edit]`);
    check((await a.inputValue('#bhForm [name="el_max"]')) === '28' && (await a.inputValue('#bhForm [name="el_gender"]')) === 'f', `${V} admin: bharti edit shows eligibility`);
    await a.fill('#bhForm [name="el_max"]', '30'); await a.click('#bhForm button[type="submit"]'); await a.waitForTimeout(600);
    check((await req('GET', '/api/bharti')).json.items.find((x) => x.id === bh.id).el_max === 30, `${V} admin: eligibility change saved`);
    check((await a.getAttribute(`#bhList .item[data-id="${bh.id}"] a[title="Website page"]`, 'href')) === bh.url, `${V} admin: link to the website page`);
    // yojana / blog
    await a.evaluate(() => VYA.go('content')); await a.waitForSelector('#poList .item, #poList div');
    await a.fill('#poForm [name="title_mr"]', 'ॲडमिन योजना ' + tag); await a.fill('#poForm [name="title_en"]', 'Admin Scheme ' + tag);
    await a.fill('#poForm [name="body_mr"]', 'पहिली ओळ.\n\n- मुद्दा'); await a.fill('#poForm [name="max_age"]', '40');
    await a.click('#poForm button[type="submit"]'); await a.waitForSelector(`#poList .item b:text("ॲडमिन योजना ${tag}")`);
    const purl = await a.getAttribute('#poList .item a[title="Website page"]', 'href');
    check(/^\/yojana\/\d+-admin-scheme-/.test(purl), `${V} admin: yojana saved with SEO URL`, purl);
    await a.fill('#poForm [name="min_age"]', '50'); await a.click('#poForm button[type="submit"]'); await a.waitForTimeout(400);
    check((await a.textContent('#poErr')).includes('किमान वय'), `${V} admin: min > max age refused with a message`);
    await a.fill('#poForm [name="min_age"]', '');
    await a.click('#poKind [data-v="blog"]'); await a.waitForTimeout(400);
    check(await a.isHidden('#poForm [name="max_age"]'), `${V} admin: blog form hides scheme eligibility`);
    await a.click('#poKind [data-v="links"]'); await a.waitForSelector('#lkList .item');
    await a.fill('#lkForm [name="title_mr"]', 'ॲडमिन लिंक ' + tag); await a.fill('#lkForm [name="url"]', 'https://admin-test.gov.in/');
    await a.click('#lkForm button[type="submit"]'); await a.waitForSelector(`#lkList .item b:text("ॲडमिन लिंक ${tag}")`);
    check((await (await p.request.get(BASE + '/links')).text()).includes('ॲडमिन लिंक ' + tag), `${V} admin: new link on /links`);
    a.on('dialog', (d) => d.accept());
    await a.click(`#lkList .item:has(b:text("ॲडमिन लिंक ${tag}")) [data-del]`); await a.waitForTimeout(500);
    await a.click('#poKind [data-v="usage"]'); await a.waitForSelector('#usTbl tbody tr');
    check((await a.textContent('#usTbl')).includes('bmi'), `${V} admin: tool usage table`);
    // Telegram box
    await a.evaluate(() => VYA.go('settings')); await a.waitForFunction(() => document.querySelector('#tgState').textContent.length > 3);
    check((await a.textContent('#tgState')).includes('token सेट नाही'), `${V} admin: Telegram shows token not set`);
    await a.fill('#tgChat', 'bad id'); await a.click('#tgSave'); await a.waitForTimeout(300);
    check((await a.textContent('#tgMsg')).includes('चुकीचा'), `${V} admin: wrong chat id explained`);
    await a.click('#tgTest'); await a.waitForFunction(() => document.querySelector('#tgMsg').textContent.includes('पाठवला नाही'));
    check(true, `${V} admin: test message explains missing token`);
    const hsA = await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(hsA <= 1, `${V} admin: no horizontal scroll`);
    // clean the admin-made scheme
    const mine = (await req('GET', '/api/admin/posts?kind=yojana', undefined, admin)).json.items.find((x) => x.title_mr === 'ॲडमिन योजना ' + tag);
    if (mine) await req('DELETE', '/api/admin/posts/' + mine.id, undefined, admin);
    await a.close();
  }
  await ctx.close();
}
await browser.close();
await req('DELETE', '/api/admin/bharti/' + bh.id, undefined, admin);
await req('DELETE', '/api/admin/posts/' + yo.id, undefined, admin);
check(errors.length === 0, 'no console/page errors', errors);
done('phase5 ui');
