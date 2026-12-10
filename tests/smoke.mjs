// Smoke test: every page in 3 languages on desktop + mobile.
// Fails on console errors, page errors, failed same-origin requests and horizontal scroll at 360px.
// Usage: node tests/smoke.mjs [baseUrl]
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://localhost:8788';
const PASS = process.env.ADMIN_PASS || 'TestAdmin-2026';
const PUBLIC = (process.env.PAGES || '/,/tools,/rates,/links,/yojana,/posts,/eligibility').split(',');
const ADMIN = (process.env.ADMIN_PAGES || 'dash,bill,bills,customers,payments,todo,leads,reminders,reports,cash,bharti,services,docs,yojana,links,posts,reviews,usage,staff,activity,backup,settings').split(',');
const VIEWS = { desktop: { width: 1366, height: 860 }, mobile: { width: 390, height: 844 }, narrow: { width: 360, height: 740 } };
const LANGS = ['mr', 'hi', 'en'];
const problems = [];

function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|jsdelivr|favicon|ERR_FAILED|status of 401/.test(m.text())) problems.push(`${label} console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${label} pageerror: ${e.message}`));
  page.on('response', (r) => { const u = r.url(); if (u.startsWith(BASE) && r.status() >= 500) problems.push(`${label} ${r.status()} ${u}`); });
}
// Real overflow, also when html/body clip it: widest visible content element vs the viewport.
// Decorative layers (aria-hidden, fixed backgrounds, marquee tracks inside overflow-hidden rows) are ignored.
async function hscroll(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    let worst = document.documentElement.scrollWidth - vw;
    const clipped = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o !== 'visible') return true; } return false; };
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[aria-hidden="true"], .modal-bg:not(.open), [hidden]')) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.position === 'fixed' || cs.visibility === 'hidden') continue;
      if (r.right - vw > worst && !clipped(el)) worst = Math.round(r.right - vw);
    }
    return worst;
  });
}

const browser = await chromium.launch();
for (const [vname, vp] of Object.entries(VIEWS)) {
  for (const lang of LANGS) {
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.addInitScript((l) => { try { localStorage.setItem('vy_lang', l); sessionStorage.setItem('vy_pop', '1'); } catch (e) {} }, lang);
    await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (r) => r.abort());
    const page = await ctx.newPage();
    for (const p of PUBLIC) {
      const label = `[${vname}/${lang}] ${p}`; watch(page, label);
      const r = await page.goto(BASE + p, { waitUntil: 'load', timeout: 45000 }).catch((e) => ({ status: () => 'ERR ' + e.message }));
      if (r.status() !== 200) problems.push(`${label} status ${r.status()}`);
      await page.waitForTimeout(400);
      const hs = await hscroll(page); if (hs > 1) problems.push(`${label} horizontal scroll ${hs}px`);
      if (p === '/tools') { // open every tool and check its layout too
        for (const id of await page.evaluate(() => TOOLS.map((x) => x.id))) {
          await page.evaluate((x) => VYT.openTool(x), id); await page.waitForTimeout(60);
          const h2 = await hscroll(page); if (h2 > 1) problems.push(`${label}#${id} horizontal scroll ${h2}px`);
        }
      }
      page.removeAllListeners('console'); page.removeAllListeners('pageerror'); page.removeAllListeners('response');
    }
    // Admin (desktop + mobile only, one language is enough for the Marathi admin UI, but run all to catch errors)
    const label = `[${vname}/${lang}] admin`; watch(page, label);
    await page.goto(BASE + '/admin/', { waitUntil: 'load', timeout: 45000 });
    if (await page.isVisible('#loginView')) { await page.fill('#pw', PASS); await page.click('#loginForm button'); await page.waitForSelector('#app:not([hidden])'); }
    for (const a of ADMIN) {
      await page.evaluate((x) => { location.hash = x; }, a); await page.evaluate((x) => window.VYA && VYA.go(x), a);
      await page.waitForTimeout(350);
      const hs = await hscroll(page); if (hs > 1) problems.push(`${label}#${a} horizontal scroll ${hs}px`);
    }
    await ctx.close();
  }
}
await browser.close();
if (problems.length) { console.log('PROBLEMS (' + problems.length + '):\n' + [...new Set(problems)].join('\n')); process.exit(1); }
console.log('SMOKE OK');
