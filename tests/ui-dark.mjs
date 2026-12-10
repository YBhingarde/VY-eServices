// Dark mode: header toggle on the home, tools and server-rendered pages. Light is the default (even when the
// phone itself prefers dark), the choice is saved, labels are translated, no horizontal scroll, documents still print on white.
import { chromium } from 'playwright';
import { check, done, BASE } from './lib.mjs';

const browser = await chromium.launch();
const errors = [];
const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 360, height: 780 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp, colorScheme: 'dark' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} window.print = () => {}; });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(V + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(V + ' ' + m.text()); });
  const theme = () => p.evaluate(() => document.documentElement.dataset.theme || 'light');
  const hs = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const bodyBg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const btn = '[data-theme-btn]';

  await p.goto(BASE + '/', { waitUntil: 'load' });
  check(await theme() === 'light' && lum(await bodyBg()) > 200, `${V} home: light by default even though the phone prefers dark`);
  check(await p.getAttribute(btn, 'aria-label') === 'डार्क मोड' && await p.locator(`${btn} .ti-moon`).count() === 1, `${V} home: moon button, Marathi label`);
  await p.click(btn);
  check(await theme() === 'dark' && lum(await bodyBg()) < 40 && lum(await p.evaluate(() => getComputedStyle(document.body).color)) > 180, `${V} home: dark page, light text`);
  check(await p.evaluate(() => localStorage.getItem('vy_theme')) === 'dark' && await p.getAttribute('meta[name="theme-color"]', 'content') === '#0B1220', `${V} home: choice saved, browser bar colour follows`);
  check(await p.getAttribute(btn, 'aria-label') === 'लाईट मोड' && await p.locator(`${btn} .ti-sun`).count() === 1 && await p.getAttribute(btn, 'aria-pressed') === 'true', `${V} home: button turns into "light mode"`);
  check((await hs()) <= 1, `${V} home dark: no horizontal scroll`);
  await p.click('[data-lang-btn="hi"]');
  check(await p.getAttribute(btn, 'aria-label') === 'लाइट मोड', `${V} home: label follows the language`);
  await p.click('[data-lang-btn="mr"]');
  // applied before first paint on the next page
  await p.goto(BASE + '/tools#gst', { waitUntil: 'commit' });
  await p.waitForSelector('html[data-theme="dark"]', { timeout: 10000 });
  await p.waitForSelector('[data-tool="gst"]:not([hidden])');
  check(await theme() === 'dark' && (await hs()) <= 1, `${V} tools: still dark, no horizontal scroll`);
  const chip = await p.evaluate(() => { const c = document.querySelector('.pk.active'); return c && getComputedStyle(c).backgroundColor; });
  check(chip && lum(chip) < 90, `${V} tools: active tool tile keeps a deep navy (white text readable)`, chip);
  for (const id of ['typing', 'kruti', 'pdforg', 'resume']) {
    await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`);
    const bg = await p.evaluate((id) => getComputedStyle(document.querySelector(`[data-tool="${id}"] .input, [data-tool="${id}"] textarea, [data-tool="${id}"] .drop`)).backgroundColor, id);
    check(lum(bg) < 70 && (await hs()) <= 1, `${V} ${id}: fields are dark, no horizontal scroll`, bg);
  }
  // the document preview and the printout stay white paper
  await p.fill('#cv-name', 'Rahul Shinde');
  const paper = await p.evaluate(() => { const a = document.querySelector('#cv-prev .a4'); return [getComputedStyle(a).backgroundColor, getComputedStyle(a).color]; });
  check(lum(paper[0]) > 250 && lum(paper[1]) < 60, `${V} resume: preview is white paper with dark text in dark mode`, paper);
  await p.click('#cv-print'); await p.emulateMedia({ media: 'print' });
  const pr = await p.evaluate(() => { const a = document.querySelector('#docPrint .a4'); return [getComputedStyle(a).backgroundColor, getComputedStyle(a).color]; });
  await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  check(lum(pr[0]) > 250 && lum(pr[1]) < 60, `${V} resume: printout is black on white in dark mode`, pr);
  await p.click('[data-lang-btn="en"]');
  check(await p.getAttribute(btn, 'aria-label') === 'Light mode', `${V} tools: English label`);
  await p.click('[data-lang-btn="mr"]');

  // server-rendered pages
  for (const path of ['/links', '/bharti', '/yojana?lang=hi']) {
    await p.goto(BASE + path, { waitUntil: 'load' });
    check(await theme() === 'dark' && lum(await bodyBg()) < 40 && (await hs()) <= 1, `${V} ${path}: dark, no horizontal scroll`);
  }
  check(await p.getAttribute(btn, 'aria-label') === 'लाइट मोड', `${V} /yojana?lang=hi: Hindi label from the server`);
  await p.click(btn);
  check(await theme() === 'light' && await p.evaluate(() => localStorage.getItem('vy_theme')) === 'light' && await p.getAttribute(btn, 'aria-label') === 'डार्क मोड', `${V} back to light, saved`);
  await p.goto(BASE + '/', { waitUntil: 'load' });
  check(await theme() === 'light', `${V} home: light again after switching back`);
  await p.goto(BASE + '/offline', { waitUntil: 'load' });
  check(await theme() === 'light', `${V} offline page loads the theme script`);
  await ctx.close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('dark mode ui');
