// Phase 6 UI: PDF tools. Every output PDF is opened again in the browser (pdf-lib + pdf.js) and checked:
// page order / rotation / deletion, signature position and orientation (also on a rotated page), watermark + numbers, password removal.
// Fixtures: node tests/make-pdf-fixtures.cjs (multi.pdf: 5 A4 pages, colour band on top, page 3 has /Rotate 90; locked.pdf pw 1234; owner-locked.pdf)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { check, done, BASE } from './lib.mjs';

const FX = 'tests/tmp/fx/';
if (!existsSync(FX + 'locked.pdf')) { console.log('run: node tests/make-pdf-fixtures.cjs'); process.exit(1); }
const browser = await chromium.launch();
const errors = [];

// Inspect a generated PDF inside the page: pages, rotations, text, and pixel colours at display positions (fractions of the page)
const inspect = (p, dl, probes = {}) => p.evaluate(async ([dl, probes]) => {
  const bytes = new Uint8Array(await (await fetch(document.getElementById(dl).href)).arrayBuffer());
  const { PDFDocument } = await VYT.pdfLib(), doc = await PDFDocument.load(bytes);
  const lib = await VYT.pdfJs(), pdf = await lib.getDocument({ data: bytes.slice() }).promise, out = { n: doc.getPageCount(), rot: doc.getPages().map((x) => x.getRotation().angle), px: {}, text: {} };
  for (const [k, pts] of Object.entries(probes)) {
    const pg = await pdf.getPage(+k), vp = pg.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: x, viewport: vp }).promise;
    out.px[k] = pts.map(([fx, fy]) => [...x.getImageData(Math.round(fx * c.width), Math.round(fy * c.height), 1, 1).data.slice(0, 3)]);
    out.text[k] = (await pg.getTextContent()).items.map((i) => i.str).join(' ');
    out.size = [c.width, c.height];
  }
  pdf.destroy(); return out;
}, [dl, probes]);
// count pixels on page k (region in page fractions) that match a colour test given as source text
const count = (p, dl, k, [x0, y0, x1, y1], test) => p.evaluate(async ([dl, k, box, test]) => {
  const f = new Function('r', 'g', 'b', 'return ' + test);
  const bytes = new Uint8Array(await (await fetch(document.getElementById(dl).href)).arrayBuffer()), pdf = await (await VYT.pdfJs()).getDocument({ data: bytes }).promise;
  const pg = await pdf.getPage(k), vp = pg.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: x, viewport: vp }).promise;
  const X0 = Math.round(box[0] * c.width), Y0 = Math.round(box[1] * c.height), d = x.getImageData(X0, Y0, Math.round((box[2] - box[0]) * c.width), Math.round((box[3] - box[1]) * c.height)).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) n++; pdf.destroy(); return n;
}, [dl, k, [x0, y0, x1, y1], test]);
const BLUISH = 'b > 200 && r > 60 && r < 190 && g > 60 && g < 190', DARK = 'r < 90 && g < 90 && b < 90';
const isRed = ([r, g, b]) => r > 180 && g < 90 && b < 90, isBlue = ([r, g, b]) => b > 180 && r < 90 && g < 90, isWhite = ([r, g, b]) => r > 235 && g > 235 && b > 235;
const isMag = ([r, g, b]) => r > 150 && b > 150 && g < 80, isYellow = ([r, g, b]) => r > 200 && g > 150 && b < 80;

for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(V + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(V + ' ' + m.text()); });
  const open = async (id) => { await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`); };
  const fresh = async (id, act) => { const prev = await p.getAttribute('#' + id, 'href'); await act(); await p.waitForFunction(([i, v]) => { const a = document.getElementById(i); return !a.hidden && a.getAttribute('href') !== v; }, [id, prev], { timeout: 60000 }); };
  const hs = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ---------- 1. organize ----------
  await open('pdforg');
  await p.setInputFiles('#ogFile', FX + 'locked.pdf');
  check((await p.textContent('.drop-err')).includes('password'), `${V} organize: password PDF → friendly message`);
  await p.setInputFiles('#ogFile', FX + 'owner-locked.pdf');
  check((await p.textContent('.drop-err')).includes('password'), `${V} organize: owner-restricted PDF → same message`);
  await p.setInputFiles('#ogFile', FX + 'multi.pdf');
  await p.waitForFunction(() => document.querySelectorAll('#ogGrid .pf-canvas').length === 5, null, { timeout: 30000 });
  check(await p.isHidden('.drop-err'), `${V} organize: 5 thumbnails, error cleared`);
  const card = (i) => `#ogGrid .pf-card[data-i="${i}"]`;
  await p.click(`${card(1)} [data-a="d"]`); // delete page 2
  await p.click(`${card(0)} [data-a="r"]`); // rotate page 1 by 90
  if (vname === 'desktop') { // drag page 5 onto page 1 (mouse on the thumbnail)
    const a = await p.locator(`${card(4)} .pf-th`).boundingBox(), b = await p.locator(`${card(0)} .pf-th`).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
    await p.mouse.move(a.x + a.width / 2 - 20, a.y + a.height / 2, { steps: 3 }); await p.mouse.move(b.x + 10, b.y + b.height / 2, { steps: 8 }); await p.mouse.up();
  } else { for (let k = 0; k < 4; k++) await p.click(`${card(4)} [data-a="l"]`); }
  const order = await p.$$eval('#ogGrid .pf-card', (cs) => cs.map((c) => +c.dataset.i));
  check(JSON.stringify(order) === '[4,0,1,2,3]', `${V} organize: page 5 moved to the front (${vname === 'desktop' ? 'drag' : '◀ buttons'})`, order);
  check((await p.textContent('#ogCount')).includes('4'), `${V} organize: counter shows 4 of 5 kept`);
  await fresh('ogDl', () => p.click('#ogGo'));
  let r = await inspect(p, 'ogDl', { 1: [[0.5, 0.05]], 4: [[0.5, 0.05]] });
  check(r.n === 4 && JSON.stringify(r.rot) === '[0,90,90,0]', `${V} organize: 4 pages, rotations [0,90,90,0]`, r);
  check(isMag(r.px[1][0]) && isYellow(r.px[4][0]), `${V} organize: page order correct (colour bands)`, r.px);
  check((await hs()) <= 1, `${V} organize: no horizontal scroll`);

  // ---------- 2. signature on PDF ----------
  await open('pdfsign');
  await p.setInputFiles('#pvPdf', FX + 'multi.pdf'); await p.waitForSelector('#pvStage canvas');
  await p.setInputFiles('#pvImg', FX + 'sig2.png'); await p.waitForSelector('#pvBox:not([hidden]) img');
  const box = async () => p.$eval('#pvBox', (b) => ['left', 'top', 'width', 'height'].map((k) => parseFloat(b.style[k]) / 100));
  const b0 = await box();
  await p.locator('#pvBox').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(200);
  { const bb = await p.locator('#pvBox').boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 - 60, bb.y + bb.height / 2 - 120, { steps: 5 }); await p.mouse.up(); }
  const b1 = await box();
  check(b1[0] < b0[0] - 0.05 && b1[1] < b0[1] - 0.05, `${V} sign: box dragged`, [b0, b1]);
  { const h = await p.locator('#pvBox .pf-handle').boundingBox(); await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(h.x + h.width / 2 + 40, h.y + h.height / 2 + 10, { steps: 4 }); await p.mouse.up(); }
  const [x, y, w, h] = await box();
  check(w > b1[2] && Math.abs((w / h) * (595 / 842) - 4) < 0.15, `${V} sign: resized, keeps the 4:1 image shape`, [w, h]);
  const probe = [[x + w / 2, y + h * 0.3], [x + w / 2, y + h * 0.72], [x + w / 2, Math.max(0.01, y - 0.03)]];
  await fresh('pvDl', () => p.click('#pvGo'));
  r = await inspect(p, 'pvDl', { 1: probe, 2: probe });
  check(isRed(r.px[1][0]) && isBlue(r.px[1][1]), `${V} sign: image at the chosen place, upright (red above blue)`, r.px[1]);
  check(!isRed(r.px[2][0]) && !isBlue(r.px[2][1]), `${V} sign: only on the chosen page`, r.px[2]);
  // rotated page 3 (/Rotate 90): must still look upright where the box was
  await p.selectOption('#pvPage', '3'); await p.waitForTimeout(500);
  const [x3, y3, w3, h3] = await box();
  await fresh('pvDl', () => p.click('#pvGo'));
  r = await inspect(p, 'pvDl', { 3: [[x3 + w3 / 2, y3 + h3 * 0.3], [x3 + w3 / 2, y3 + h3 * 0.72]] });
  check(isRed(r.px[3][0]) && isBlue(r.px[3][1]), `${V} sign: rotated page — right place and upright`, r.px[3]);
  await p.check('#pvAll');
  await fresh('pvDl', () => p.click('#pvGo'));
  const pr = [[x3 + w3 / 2, y3 + h3 * 0.3]];
  r = await inspect(p, 'pvDl', { 1: pr, 2: pr, 3: pr, 4: pr, 5: pr });
  check(Object.values(r.px).every((v) => isRed(v[0]) || isBlue(v[0])), `${V} sign: "all pages" puts it on all 5 pages`, r.px);
  check((await hs()) <= 1, `${V} sign: no horizontal scroll`);

  // ---------- 3. watermark + page numbers ----------
  await open('pdfmark');
  await p.setInputFiles('#mkFile', FX + 'multi.pdf'); await p.waitForSelector('#mkPrev canvas');
  await p.click('#mkGo'); await p.waitForTimeout(200);
  check(await p.isHidden('#mkDl'), `${V} watermark: nothing chosen → not made`);
  await p.fill('#mkText', 'फक्त अर्जासाठी'); await p.selectOption('#mkNum', 'page'); await p.fill('#mkOp', '60'); await p.fill('#mkColor', '#0000ff').catch(() => {});
  await p.$eval('#mkColor', (el) => { el.value = '#0000ff'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await fresh('mkDl', () => p.click('#mkGo'));
  r = await inspect(p, 'mkDl', { 1: [], 3: [] });
  check(r.n === 5 && r.text[1].includes('Page 1 of 5') && r.text[3].includes('Page 3 of 5'), `${V} watermark: "Page k of N" numbers on every page`, r.text);
  check((await count(p, 'mkDl', 1, [0.2, 0.25, 0.8, 0.75], BLUISH)) > 800 && (await count(p, 'mkDl', 3, [0.2, 0.2, 0.8, 0.8], BLUISH)) > 800, `${V} watermark: blue Devanagari watermark drawn in the centre`, r.px[1]);
  // number position on the rotated page: the text must be near the bottom as the reader sees it
  const yNum = await p.evaluate(async () => {
    const bytes = new Uint8Array(await (await fetch(document.getElementById('mkDl').href)).arrayBuffer()), pdf = await (await VYT.pdfJs()).getDocument({ data: bytes }).promise;
    const pg = await pdf.getPage(3), vp = pg.getViewport({ scale: 1 }), it = (await pg.getTextContent()).items.find((i) => i.str.includes('Page 3'));
    const [, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]); return y / vp.height;
  });
  check(yNum > 0.9, `${V} watermark: number at the bottom of the rotated page too`, yNum);
  await p.selectOption('#mkNum', 'paan'); await p.fill('#mkText', ''); await p.dispatchEvent('#mkText', 'input'); await p.fill('#mkStart', '7'); await p.dispatchEvent('#mkStart', 'input');
  await fresh('mkDl', () => p.click('#mkGo'));
  r = await inspect(p, 'mkDl', {});
  check(r.n === 5 && (await count(p, 'mkDl', 1, [0.2, 0.25, 0.8, 0.75], BLUISH)) === 0 && (await count(p, 'mkDl', 1, [0.4, 0.94, 0.6, 0.995], DARK)) > 30 && (await count(p, 'mkDl', 5, [0.4, 0.94, 0.6, 0.995], DARK)) > 30, `${V} watermark: Marathi "पान 7 / 11" numbers only (image), centre stays clean`, r.px);
  check((await hs()) <= 1, `${V} watermark: no horizontal scroll`);

  // ---------- 4. remove password ----------
  await open('pdfunlock');
  await p.setInputFiles('#ulFile', FX + 'locked.pdf');
  await p.click('#ulGo'); await p.waitForFunction(() => document.querySelector('#ulMsg').textContent.length > 0);
  check((await p.getAttribute('#ulMsg', 'class')).includes('err') && await p.isHidden('#ulDl'), `${V} unlock: asks for the password`);
  await p.fill('#ulPw', 'wrong'); await p.click('#ulGo'); await p.waitForFunction(() => /चुकीचा/.test(document.querySelector('#ulMsg').textContent));
  check(true, `${V} unlock: wrong password → message`);
  await p.fill('#ulPw', '1234'); await p.selectOption('#ulQ', '1');
  await fresh('ulDl', () => p.click('#ulGo'));
  r = await inspect(p, 'ulDl', { 1: [[0.5, 0.05]] });
  check(r.n === 2 && isRed(r.px[1][0]), `${V} unlock: new PDF opens without a password, content kept`, r);
  await p.setInputFiles('#ulFile', FX + 'owner-locked.pdf'); await p.fill('#ulPw', '');
  await fresh('ulDl', () => p.click('#ulGo'));
  check((await p.textContent('#ulMsg')).includes('password शिवाय'), `${V} unlock: owner-restricted PDF → restrictions removed message`);
  check((await hs()) <= 1, `${V} unlock: no horizontal scroll`);

  // ---------- languages ----------
  for (const l of ['hi', 'en']) {
    await p.click(`[data-lang-btn="${l}"]`);
    const txt = await p.textContent('[data-tool="pdfunlock"] h2');
    check(txt.trim().length > 3 && txt !== 'tl.pdfunlock', `${V} ${l}: tool texts translated`, txt);
  }
  await p.click('[data-lang-btn="mr"]');
  await ctx.close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase6 ui');
