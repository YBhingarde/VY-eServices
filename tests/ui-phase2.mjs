// Phase 2 UI test: image tools with real files (run `node tests/make-fixtures.mjs` first)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { check, done, BASE } from './lib.mjs';

const FX = 'tests/tmp/fx/';
if (!existsSync(FX + 'big.jpg')) { console.error('Run: node tests/make-fixtures.mjs'); process.exit(1); }
const browser = await chromium.launch();
const errors = [];
const ONLY = process.env.ONLY;

async function newPage(vp, lang = 'mr') {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript((l) => { try { localStorage.setItem('vy_lang', l); sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} }, lang);
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`[${lang}] pageerror ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|^Warning: Parameter not found/.test(m.text())) errors.push(`[${lang}] console ${m.text()}`); });
  return p;
}
const open = async (p, id) => { await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`); };
// Inspect the file behind a download link (size, magic bytes, pixel size, DPI)
const info = (p, sel) => p.evaluate(async (s) => {
  const a = document.querySelector(s); const b = await (await fetch(a.href)).blob();
  const head = [...new Uint8Array(await b.slice(0, 8).arrayBuffer())]; let w = 0, h = 0;
  try { const bm = await createImageBitmap(b); w = bm.width; h = bm.height; } catch (e) {}
  return { size: b.size, head, w, h, dpi: await VYImg.getDpi(b), name: a.download, type: b.type };
}, sel);
const isJpg = (i) => i.head[0] === 0xFF && i.head[1] === 0xD8;
const isPng = (i) => i.head[0] === 0x89 && i.head[1] === 0x50;
// Run an action and wait until the download link points to a new file
const fresh = async (p, id, act) => { const prev = await p.getAttribute('#' + id, 'href'); await act(); await p.waitForFunction(([i, v]) => { const a = document.getElementById(i); return a.href && a.getAttribute('href') !== v; }, [id, prev], { timeout: 60000 }); };
const dlReady = (p, id, ms = 30000) => p.waitForSelector(`#${id}:not([hidden])`, { timeout: ms });
const dragOn = async (p, sel, fx1, fy1, fx2, fy2) => {
  // a late smooth scroll (from an earlier result) can move the canvas: put the drag midpoint mid-screen
  // and check that both ends are on the stage before pressing
  let r;
  await p.locator(sel).scrollIntoViewIfNeeded();
  for (let i = 0; i < 15; i++) {
    r = await p.locator(sel).boundingBox();
    await p.evaluate((y) => window.scrollBy({ top: y - innerHeight / 2, behavior: 'instant' }), r.y + r.height * (fy1 + fy2) / 2);
    await p.waitForTimeout(150); r = await p.locator(sel).boundingBox();
    const ok = await p.evaluate(([s, pts]) => { const t = document.querySelector(s); return !!t && pts.every(([x, y]) => { const e = document.elementFromPoint(x, y); return e && t.parentElement.contains(e); }); },
      [sel, [[r.x + r.width * fx1, r.y + r.height * fy1], [r.x + r.width * fx2, r.y + r.height * fy2]]]);
    if (ok) break;
  }
  await p.mouse.move(r.x + r.width * fx1, r.y + r.height * fy1); await p.mouse.down();
  await p.mouse.move(r.x + r.width * ((fx1 + fx2) / 2), r.y + r.height * ((fy1 + fy2) / 2), { steps: 4 });
  await p.mouse.move(r.x + r.width * fx2, r.y + r.height * fy2, { steps: 4 }); await p.mouse.up();
};

for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]].filter(([n]) => !ONLY || ONLY === n)) {
  const p = await newPage(vp);
  const V = `[${vname}]`;

  // ---- rule 7 on an existing tool: every format + big photo + friendly errors ----
  await open(p, 'resize');
  for (const f of ['photo.png', 'photo.webp', 'photo.bmp', 'photo.gif', 'small.jpg']) {
    await p.evaluate(() => { document.querySelector('#rzMeta').textContent = ''; });
    const prev = await p.getAttribute('#rzDl', 'href');
    await p.setInputFiles('#rzFile', FX + f);
    // wait for this file's own result (a new download link), not a late one from the previous file
    const ok = await p.waitForFunction((v) => document.querySelector('#rzDl').getAttribute('href') !== v && /KB/.test(document.querySelector('#rzMeta').textContent), prev, { timeout: 15000 }).then(() => true).catch(() => false);
    await p.waitForTimeout(150);
    check(ok && isJpg(await info(p, '#rzDl')), `${V} resize accepts ${f} → JPG`);
  }
  // big 6000×4000 JPEG: decoded in a worker; measure the longest main-thread gap while it loads
  await p.evaluate(() => { document.querySelector('#rzMeta').textContent = ''; window.__gap = 0; let last = performance.now(); const tick = (now) => { window.__gap = Math.max(window.__gap, now - last); last = now; if (!window.__stop) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const t0 = Date.now();
  await p.setInputFiles('#rzFile', FX + 'big.jpg');
  const busySeen = await p.waitForSelector('#rzFile >> xpath=.. >> .drop-busy:not(:empty)', { timeout: 3000 }).then(() => true).catch(() => false);
  await p.waitForFunction(() => /KB/.test(document.querySelector('#rzMeta').textContent), null, { timeout: 60000 });
  const gap = await p.evaluate(() => { window.__stop = 1; return Math.round(window.__gap); });
  const big = await info(p, '#rzDl');
  check(isJpg(big) && big.w === 200 && big.h === 230 && big.size <= 50 * 1024, `${V} 6000×4000 19 MB JPEG → 200×230 ≤50 KB in ${Date.now() - t0} ms (longest frame gap ${gap} ms)`);
  check(busySeen, `${V} busy state shown while the big photo loads`);
  for (const [f, word] of [['photo.heic', 'HEIC'], ['aadhaar.pdf', 'PDF'], ['notes.txt', 'JPG']]) {
    await p.setInputFiles('#rzFile', FX + f); await p.waitForTimeout(400);
    const txt = (await p.textContent('[data-tool="resize"] .drop-err').catch(() => '')) || '';
    check(txt.includes(word), `${V} ${f} → friendly error`, txt);
  }
  await p.setInputFiles('#rzFile', FX + 'small.jpg'); await p.waitForTimeout(600);
  check(!(await p.isVisible('[data-tool="resize"] .drop-err')), `${V} error clears after a good photo`);

  // other existing tools still work with the new loader
  await open(p, 'imgcompress');
  await p.selectOption('#icFmt', 'image/jpeg'); await p.setInputFiles('#icFile', FX + 'photo.png'); await dlReady(p, 'icDl');
  const ic = await info(p, '#icDl');
  const white = await p.evaluate(async () => { const b = await (await fetch(document.querySelector('#icDl').href)).blob(), bm = await createImageBitmap(b), c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext('2d'); x.drawImage(bm, 0, 0); const d = x.getImageData(2, 2, 1, 1).data; return d[0] > 240 && d[1] > 240 && d[2] > 240; });
  check(isJpg(ic) && white, `${V} transparent PNG → JPG with white background`);
  check(!(await p.$('#icFmt option[value="image/webp"]')), `${V} output only JPG / PNG`);
  await open(p, 'sign'); await p.setInputFiles('#sgFile', FX + 'sign.png'); await dlReady(p, 'sgDl'); check(isJpg(await info(p, '#sgDl')), `${V} signature tool works`);
  await open(p, 'namedate'); await p.fill('#ndName', 'RAMESH'); await p.setInputFiles('#ndFile', FX + 'photo.webp'); await dlReady(p, 'ndDl'); check(isJpg(await info(p, '#ndDl')), `${V} name-date tool (WEBP input)`);
  await open(p, 'photosheet'); await p.setInputFiles('#psFile', FX + 'photo.bmp'); await dlReady(p, 'psDl'); check(isJpg(await info(p, '#psDl')), `${V} passport sheet (BMP input)`);
  await open(p, 'img2pdf'); await p.setInputFiles('#ipFile', [FX + 'photo.png', FX + 'photo.heic', FX + 'small.jpg']);
  await p.waitForTimeout(500);
  check((await p.locator('#ipList li').count()) === 2 && (await p.textContent('[data-tool="img2pdf"] .drop-err')).includes('HEIC'), `${V} photos→PDF skips HEIC with message`);
  await p.click('#ipGo'); await dlReady(p, 'ipDl'); check((await info(p, '#ipDl')).head[0] === 0x25, `${V} photos→PDF output`);

  // ---- increase KB ----
  await open(p, 'kbup'); await p.fill('#kbT', '50'); await p.setInputFiles('#kbFile', FX + 'small.jpg'); await dlReady(p, 'kbDl');
  const kbo = await info(p, '#kbDl');
  check(isJpg(kbo) && kbo.size > 49 * 1024 && kbo.size <= 50 * 1024 && kbo.w === 200, `${V} increase KB: 3.5 KB → ${(kbo.size / 1024).toFixed(1)} KB, same 200 px`);
  await p.fill('#kbT', '30'); await fresh(p, 'kbDl', () => p.click('#kbGo'));
  const kb2 = await info(p, '#kbDl'); check(kb2.size > 29 * 1024 && kb2.size <= 30 * 1024, `${V} increase KB to 30`);

  // ---- crop / rotate / flip / B&W ----
  await open(p, 'imgedit'); await p.setInputFiles('#edFile', FX + 'photo.png'); await p.waitForSelector('#edStage canvas');
  await p.click('[data-ed="rotR"]'); await p.click('[data-ed="flipH"]');
  await p.click('#edRatio [data-r="1"]'); await p.selectOption('#edFilter', 'bw'); await p.selectOption('#edFmt', 'image/png');
  await p.click('#edGo'); await dlReady(p, 'edDl');
  const ed = await info(p, '#edDl');
  check(isPng(ed) && ed.w === ed.h && ed.w === 600, `${V} crop 1:1 after rotate (600×800 → rotated 800×600 → ${ed.w}×${ed.h} PNG)`);
  const gray = await p.evaluate(async () => { const b = await (await fetch(document.querySelector('#edDl').href)).blob(), bm = await createImageBitmap(b), c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext('2d'); x.drawImage(bm, 0, 0); const d = x.getImageData(0, 0, bm.width, bm.height).data; for (let i = 0; i < d.length; i += 4000) if (d[i + 3] > 200 && (Math.abs(d[i] - d[i + 1]) > 2 || Math.abs(d[i] - d[i + 2]) > 2)) return false; return true; });
  check(gray, `${V} B&W output has no colour`);
  // free crop by dragging a new box
  await p.click('#edRatio [data-r="0"]'); await p.click('#edReset'); await p.selectOption('#edFmt', 'image/jpeg');
  await dragOn(p, '#edStage canvas', 0.1, 0.1, 0.6, 0.5);
  await fresh(p, 'edDl', () => p.click('#edGo'));
  const ed2 = await info(p, '#edDl'); check(isJpg(ed2) && ed2.w > 250 && ed2.w < 350 && ed2.h > 250 && ed2.h < 380, `${V} drag crop → ${ed2.w}×${ed2.h}`);

  // ---- cm / inch + DPI ----
  await open(p, 'dpi'); await p.setInputFiles('#dpFile', FX + 'big.jpg'); await dlReady(p, 'dpDl', 60000);
  const dp = await info(p, '#dpDl');
  check(isJpg(dp) && dp.w === 413 && dp.h === 531 && dp.dpi === 300, `${V} passport 3.5×4.5 cm @300 DPI → ${dp.w}×${dp.h}, DPI in file ${dp.dpi}`);
  await p.selectOption('#dpU', 'in'); await p.fill('#dpW', '2'); await p.fill('#dpH', '2'); await p.selectOption('#dpDpi', '200'); await p.selectOption('#dpFmt', 'image/png'); await fresh(p, 'dpDl', () => p.click('#dpGo'));
  const dp2 = await info(p, '#dpDl'); check(isPng(dp2) && dp2.w === 400 && dp2.h === 400 && dp2.dpi === 200, `${V} 2×2 inch @200 DPI PNG → ${dp2.w}×${dp2.h}, pHYs DPI ${dp2.dpi}`);

  // ---- photo + signature ----
  await open(p, 'photosign'); await p.setInputFiles('#pgPhoto', FX + 'photo.webp'); await p.setInputFiles('#pgSign', FX + 'sign.png'); await dlReady(p, 'pgDl');
  const pg = await info(p, '#pgDl'); check(isJpg(pg) && pg.w === 600 && pg.h < pg.w && pg.size <= 100 * 1024, `${V} photo+sign side by side ${pg.w}×${pg.h}`);
  await fresh(p, 'pgDl', () => p.selectOption('#pgLay', 'stack'));
  const pg2 = await info(p, '#pgDl'); check(pg2.h > pg2.w, `${V} photo+sign stacked ${pg2.w}×${pg2.h}`);

  // ---- Aadhaar mask: PDF and image ----
  await open(p, 'aadhaar'); await p.setInputFiles('#amFile', FX + 'aadhaar.pdf'); await p.waitForSelector('#amStage canvas', { timeout: 20000 });
  check((await p.locator('#amPages [data-pg]').count()) === 2, `${V} Aadhaar PDF: 2 pages rasterized`);
  await p.click('#amGo'); check(await p.isHidden('#amDl'), `${V} Aadhaar: nothing to save before a box is drawn`);
  await dragOn(p, '#amStage canvas', 0.15, 0.68, 0.55, 0.85);
  check((await p.textContent('#amMeta')).includes('1'), `${V} Aadhaar: box drawn`);
  await p.click('#amGo'); await dlReady(p, 'amDl');
  const am = await info(p, '#amDl'); check(am.head[0] === 0x25 && am.head[1] === 0x50 && am.name.endsWith('-masked.pdf'), `${V} Aadhaar masked PDF`);
  // the masked area is black in the rendered page
  const black = await p.evaluate(async () => {
    const lib = window.pdfjsLib, b = await (await fetch(document.querySelector('#amDl').href)).arrayBuffer(), d = await lib.getDocument({ data: new Uint8Array(b) }).promise, pg = await d.getPage(1), vp = pg.getViewport({ scale: 1 });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const px = c.getContext('2d').getImageData(Math.round(vp.width * 0.35), Math.round(vp.height * 0.76), 1, 1).data; return px[0] < 30 && px[1] < 30 && px[2] < 30;
  });
  check(black, `${V} Aadhaar digits area is black in the PDF`);
  await p.click('#amUndo'); await p.setInputFiles('#amFile', FX + 'photo.png');
  await p.waitForFunction(() => { const c = document.querySelector('#amStage canvas'); return c && Math.abs(c.width / c.height - 0.75) < 0.02; }, null, { timeout: 30000 }); // the 600×800 photo, not the PDF page
  await fresh(p, 'amDl', async () => { await dragOn(p, '#amStage canvas', 0.2, 0.2, 0.5, 0.4); await p.click('#amGo'); });
  const am2 = await info(p, '#amDl'); check(isJpg(am2) && am2.w === 600, `${V} Aadhaar mask on image → JPG`);

  // ---- OCR (desktop only, downloads ~6 MB once) ----
  if (vname === 'desktop') {
    await open(p, 'ocr'); await p.setInputFiles('#ocFile', FX + 'ocr.png'); await p.waitForSelector('#ocPrev canvas');
    await p.click('#ocGo');
    const progSeen = await p.waitForSelector('#ocProg[style*="block"]', { timeout: 10000 }).then(() => true).catch(() => false);
    await p.waitForFunction(() => document.querySelector('#ocOut').value.length > 5 || /✅|Internet/.test(document.querySelector('#ocStatus').textContent), null, { timeout: 240000 });
    const txt = await p.inputValue('#ocOut');
    check(progSeen, `${V} OCR progress bar shown`);
    check(/Hello/i.test(txt) && /World/i.test(txt), `${V} OCR English`, txt);
    check(/नमस्कार|महाराष्ट्र/.test(txt), `${V} OCR Marathi`, txt);
  }
  const hs = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(hs <= 1, `${V} no horizontal scroll (${hs})`);
  await p.context().close();
}

// friendly errors in all 3 languages
for (const [lang, word] of [['mr', 'कृपया JPG'], ['hi', 'कृपया JPG'], ['en', 'Please choose a JPG']]) {
  const p = await newPage({ width: 390, height: 844 }, lang);
  await open(p, 'resize'); await p.setInputFiles('#rzFile', FX + 'photo.heic'); await p.waitForTimeout(400);
  check((await p.textContent('[data-tool="resize"] .drop-err')).includes(word), `[${lang}] HEIC message in ${lang}`);
  await p.context().close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase2 ui');
