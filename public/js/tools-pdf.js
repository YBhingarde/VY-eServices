// ===== PDF tools: organize pages, sign / photo on PDF, watermark + page numbers, remove password =====
// Everything runs in the browser: pdf.js renders pages, pdf-lib writes the new PDF.
// Devanagari text (watermark, "पान 1 / N") is drawn on a canvas and embedded as an image (pdf-lib fonts are Latin only).
(function () {
  const { $, $$, esc, kb, toast, setDl, dropZone, dropErr, pickImg, pdfJs, pdfLib, setProg, isPdf } = VYT;
  const host = $('#moreTools');
  const FONT = 'Mukta, "Nirmala UI", "Noto Sans Devanagari", Arial, sans-serif';
  const drop = (id, key, accept = 'application/pdf', icon = 'ti-file-upload') => `<label class="drop"><i class="ti ${icon}"></i><b data-i18n="${key}"></b><small data-i18n="tp.local"></small><input type="file" id="${id}" accept="${accept}" hidden></label>`;
  const field = (inner, key, id) => `<div class="field"><label for="${id}" data-i18n="${key}"></label>${inner}</div>`;
  const opt = (v, key, on) => `<option value="${v}" ${on ? 'selected' : ''} data-i18n="${key}"></option>`;
  const out = (p) => `<div class="prog" id="${p}Prog"><span></span></div><div class="meta" id="${p}Meta"></div><a class="btn btn-navy wbtn" id="${p}Dl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a>`;
  const head = (id, sub) => `<h2><span class="ic"></span><span data-i18n="tl.${id}"></span></h2><p class="lead" data-i18n="${sub}"></p>`;

  host.insertAdjacentHTML('beforeend', `
  <section class="tool glass one" data-tool="pdforg" hidden><div>
    ${head('pdforg', 'pfo.sub')}${drop('ogFile', 'cp.pick')}
    <p class="note" data-i18n="pfo.hint"></p>
    <div class="pf-bar"><button type="button" class="btn btn-ghost btn-sm" id="ogRall"><i class="ti ti-rotate-clockwise"></i><span data-i18n="pfo.rall"></span></button><button type="button" class="btn btn-ghost btn-sm" id="ogReset"><i class="ti ti-refresh"></i><span data-i18n="pfo.reset"></span></button><span class="pf-count" id="ogCount"></span></div>
    <div class="pf-grid" id="ogGrid"></div>
    <button class="btn btn-primary wbtn" id="ogGo"><i class="ti ti-file-check"></i><span data-i18n="pfo.go"></span></button>${out('og')}
  </div></section>

  <section class="tool glass" data-tool="pdfsign" hidden>
    <div>${head('pdfsign', 'pfs.sub')}${drop('pvPdf', 'pfs.pdf')}${drop('pvImg', 'pfs.img', 'image/*', 'ti-signature')}
      <div class="two">${field('<select class="input" id="pvPage"></select>', 'pfs.page', 'pvPage')}<div class="field"><label>&nbsp;</label><label class="chk"><input type="checkbox" id="pvAll"><span data-i18n="pfs.all"></span></label></div></div>
      <label class="chk"><input type="checkbox" id="pvWhite" checked><span data-i18n="pfs.white"></span></label>
      <button class="btn btn-primary wbtn" id="pvGo"><i class="ti ti-signature"></i><span data-i18n="pfs.go"></span></button>${out('pv')}</div>
    <div><div class="preview pf-stage-wrap"><div class="pf-stage" id="pvStage"><span class="muted" data-i18n="cp.none"></span></div></div><p class="note" data-i18n="pfs.hint"></p></div>
  </section>

  <section class="tool glass" data-tool="pdfmark" hidden>
    <div>${head('pdfmark', 'pfm.sub')}${drop('mkFile', 'cp.pick')}
      ${field('<input class="input" id="mkText" maxlength="60" data-i18n-ph="pfm.ph">', 'pfm.text', 'mkText')}
      <div class="two">${field('<input class="input" id="mkSize" type="number" min="12" max="150" value="60">', 'pfm.size', 'mkSize')}${field('<input class="input" id="mkOp" type="number" min="5" max="90" value="25">', 'pfm.op', 'mkOp')}</div>
      <div class="two">${field('<input class="input pf-color" id="mkColor" type="color" value="#C0262D">', 'pfm.color', 'mkColor')}${field(`<select class="input" id="mkPos">${opt('diag', 'pfm.center', 1)}${opt('flat', 'pfm.straight')}${opt('tile', 'pfm.tile')}</select>`, 'pfm.pos', 'mkPos')}</div>
      <div class="two">${field(`<select class="input" id="mkNum">${opt('', 'pfm.n0', 1)}<option value="n">1, 2, 3</option><option value="nN">1 / N</option>${opt('page', 'pfm.npage')}${opt('paan', 'pfm.npaan')}</select>`, 'pfm.num', 'mkNum')}${field(`<select class="input" id="mkNpos">${opt('bc', 'pfm.bc', 1)}${opt('br', 'pfm.br')}${opt('tr', 'pfm.tr')}</select>`, 'pfm.npos', 'mkNpos')}</div>
      ${field('<input class="input" id="mkStart" type="number" min="0" max="9999" value="1">', 'pfm.start', 'mkStart')}
      <button class="btn btn-primary wbtn" id="mkGo"><i class="ti ti-droplet"></i><span data-i18n="pfm.go"></span></button>${out('mk')}</div>
    <div><div class="preview" id="mkPrev"><span class="muted" data-i18n="cp.none"></span></div></div>
  </section>

  <section class="tool glass" data-tool="pdfunlock" hidden>
    <div>${head('pdfunlock', 'pfu.sub')}${drop('ulFile', 'cp.pick', 'application/pdf', 'ti-lock-open')}
      ${field('<input class="input" id="ulPw" type="password" autocomplete="off" maxlength="128">', 'pfu.pw', 'ulPw')}
      ${field(`<select class="input" id="ulQ">${opt('1', 'pfu.q1')}${opt('2', 'pfu.q2', 1)}${opt('3', 'pfu.q3')}</select>`, 'pfu.q', 'ulQ')}
      <button class="btn btn-primary wbtn" id="ulGo"><i class="ti ti-lock-open"></i><span data-i18n="pfu.go"></span></button>
      <p class="pf-msg" id="ulMsg" role="status"></p>${out('ul')}</div>
    <div><ul class="flist" id="ulList"></ul><p class="note" data-i18n="pfu.note"></p></div>
  </section>`);

  // ---------- shared helpers ----------
  // Read a picked PDF for editing with pdf-lib. Encrypted / broken files get a friendly message under the drop zone.
  async function readPdf(file, input) {
    if (!file || !isPdf(file)) { dropErr(input, t('pf.notpdf')); return null; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const { PDFDocument } = await pdfLib();
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      dropErr(input, ''); return { bytes, doc, name: file.name.replace(/\.pdf$/i, '') };
    } catch (e) {
      dropErr(input, /encrypt/i.test(e && (e.name + e.message)) ? t('pf.enc') : t('pf.bad')); return null;
    }
  }
  async function render(pdf, n, width) { // page n (1-based) as a canvas `width` px wide (page /Rotate applied)
    const pg = await pdf.getPage(n), vp1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: width / vp1.width });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: x, viewport: vp }).promise; pg.cleanup(); return c;
  }
  const save = async (doc) => new Blob([await doc.save()], { type: 'application/pdf' });
  // Map a point on the page as the reader sees it (origin bottom-left, rotation applied) to PDF user space.
  function geom(page) {
    const box = page.getCropBox ? page.getCropBox() : page.getMediaBox(), r = ((page.getRotation().angle % 360) + 360) % 360;
    const W = box.width, H = box.height, swap = r === 90 || r === 270;
    const toPdf = (dx, dy) => {
      const [px, py] = r === 90 ? [W - dy, dx] : r === 180 ? [W - dx, H - dy] : r === 270 ? [dy, H - dx] : [dx, dy];
      return { x: box.x + px, y: box.y + py };
    };
    return { r, DW: swap ? H : W, DH: swap ? W : H, toPdf };
  }
  // Draw an image upright (as the reader sees the page) with its bottom-left display corner at (dx, dy)
  function drawUpright(page, g, img, dx, dy, w, h, extra = {}) {
    const { degrees } = window.PDFLib, p = g.toPdf(dx, dy);
    page.drawImage(img, { x: p.x, y: p.y, width: w, height: h, rotate: degrees(g.r), ...extra });
  }
  // Text → transparent PNG (any script), returns { bytes, w, h } in pixels
  async function textPng(text, px, color) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `700 ${px}px ${FONT}`;
    const w = Math.ceil(x.measureText(text).width + px * 0.4), h = Math.ceil(px * 1.5);
    c.width = Math.max(1, w); c.height = h; x.font = `700 ${px}px ${FONT}`; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, px * 0.2, h / 2);
    const b = await new Promise((res) => c.toBlob(res, 'image/png'));
    return { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
  }
  const busy = (btn, on) => { btn.disabled = on; btn.classList.toggle('busy', on); };

  // =============== 1. Organize pages (rotate / delete / reorder) ===============
  const PG = { file: null, pages: [] }; // pages: { i: original index, rot, del }
  const grid = $('#ogGrid');
  function ogCount() {
    const k = PG.pages.filter((p) => !p.del).length;
    $('#ogCount').textContent = PG.pages.length ? t('pfo.count', { k, m: PG.pages.length }) : '';
    $$('#ogGrid .pf-card').forEach((c, n) => { c.querySelector('.pf-num').textContent = n + 1; });
  }
  function ogCard(p) {
    return `<div class="pf-card${p.del ? ' del' : ''}" data-i="${p.i}"><div class="pf-th"><span class="pf-grip" title="drag"><i class="ti ti-grip-vertical"></i></span><div class="pf-rot" style="transform:rotate(${p.rot}deg)"></div></div>
      <div class="pf-row"><b class="pf-num"></b><span class="pf-acts"><button type="button" data-a="l" aria-label="◀">◀</button><button type="button" data-a="r" aria-label="↻">↻</button><button type="button" data-a="d" aria-label="🗑"><i class="ti ti-trash"></i></button><button type="button" data-a="n" aria-label="▶">▶</button></span></div></div>`;
  }
  function ogDraw() {
    grid.innerHTML = PG.pages.map(ogCard).join('');
    PG.pages.forEach((p) => { if (p.thumb) grid.querySelector(`[data-i="${p.i}"] .pf-rot`).append(p.thumb); });
    ogCount(); $('#ogDl').hidden = true; $('#ogMeta').innerHTML = '';
  }
  const ogSync = () => { const order = $$('#ogGrid .pf-card').map((c) => +c.dataset.i); PG.pages.sort((a, b) => order.indexOf(a.i) - order.indexOf(b.i)); ogCount(); $('#ogDl').hidden = true; };
  dropZone($('#ogFile'), async (files) => {
    const f = await readPdf(files[0], $('#ogFile')); if (!f) return;
    PG.file = f; PG.pages = f.doc.getPages().map((_, i) => ({ i, rot: 0, del: false, thumb: null })); ogDraw();
    try { // thumbnails, one after another (progress bar)
      const pdf = await (await pdfJs()).getDocument({ data: f.bytes.slice() }).promise, n = pdf.numPages;
      for (let k = 1; k <= n && PG.file === f; k++) {
        setProg('#ogProg', k / n); $('#ogCount').textContent = t('pf.loading', { n: k, m: n });
        const c = await render(pdf, k, 150); c.className = 'pf-canvas'; PG.pages.find((p) => p.i === k - 1).thumb = c;
        const slot = grid.querySelector(`[data-i="${k - 1}"] .pf-rot`); if (slot) slot.append(c);
      }
      pdf.destroy();
    } catch (e) { console.error(e); }
    setProg('#ogProg', null); ogCount();
  });
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const card = b.closest('.pf-card'), p = PG.pages.find((x) => x.i === +card.dataset.i), a = b.dataset.a;
    if (a === 'r') { p.rot = (p.rot + 90) % 360; card.querySelector('.pf-rot').style.transform = `rotate(${p.rot}deg)`; }
    if (a === 'd') { p.del = !p.del; card.classList.toggle('del', p.del); }
    if (a === 'l' && card.previousElementSibling) card.previousElementSibling.before(card);
    if (a === 'n' && card.nextElementSibling) card.nextElementSibling.after(card);
    ogSync();
  });
  // drag to reorder: mouse anywhere on the thumbnail, touch on the grip (so the page can still scroll)
  grid.addEventListener('pointerdown', (e) => {
    const th = e.target.closest('.pf-th'); if (!th || e.button > 0) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.pf-grip')) return;
    const card = th.closest('.pf-card'), x0 = e.clientX, y0 = e.clientY; let on = false;
    e.preventDefault(); grid.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      on = true; card.classList.add('dragging');
      if (ev.clientY < 70) scrollBy(0, -14); else if (ev.clientY > innerHeight - 70) scrollBy(0, 14);
      const over = document.elementFromPoint(ev.clientX, ev.clientY), tgt = over && over.closest('#ogGrid .pf-card');
      if (!tgt || tgt === card) return;
      const r = tgt.getBoundingClientRect(), after = ev.clientX > r.left + r.width / 2 || ev.clientY > r.bottom;
      if (after) tgt.after(card); else tgt.before(card);
    };
    const up = () => { grid.removeEventListener('pointermove', move); grid.removeEventListener('pointerup', up); grid.removeEventListener('pointercancel', up); card.classList.remove('dragging'); if (on) ogSync(); };
    grid.addEventListener('pointermove', move); grid.addEventListener('pointerup', up); grid.addEventListener('pointercancel', up);
  });
  $('#ogRall').addEventListener('click', () => { PG.pages.forEach((p) => (p.rot = (p.rot + 90) % 360)); $$('#ogGrid .pf-card').forEach((c) => { c.querySelector('.pf-rot').style.transform = `rotate(${PG.pages.find((p) => p.i === +c.dataset.i).rot}deg)`; }); $('#ogDl').hidden = true; });
  $('#ogReset').addEventListener('click', () => { PG.pages.sort((a, b) => a.i - b.i).forEach((p) => { p.rot = 0; p.del = false; }); ogDraw(); });
  $('#ogGo').addEventListener('click', async () => {
    if (!PG.file) return toast(t('cp.none'));
    const keep = PG.pages.filter((p) => !p.del); if (!keep.length) return toast(t('pfo.none'));
    const btn = $('#ogGo'); busy(btn, true);
    try {
      const { PDFDocument, degrees } = await pdfLib(), src = await PDFDocument.load(PG.file.bytes, { updateMetadata: false }), doc = await PDFDocument.create();
      const pages = await doc.copyPages(src, keep.map((p) => p.i));
      pages.forEach((pg, k) => { const rot = keep[k].rot; if (rot) pg.setRotation(degrees((pg.getRotation().angle + rot) % 360)); doc.addPage(pg); });
      const blob = await save(doc);
      $('#ogMeta').innerHTML = `<span class="ok">${keep.length} ${t('tp.pages')}</span><span>${kb(blob.size)}</span>`;
      setDl($('#ogDl'), blob, PG.file.name + '-organized.pdf'); toast(t('pf.done'));
    } catch (e) { console.error(e); toast(t('tp.err')); }
    finally { busy(btn, false); }
  });

  // =============== 2. Signature / photo on PDF ===============
  const SG = { file: null, pdf: null, img: null, png: null, box: { x: 0.58, y: 0.78, w: 0.3, h: 0.08 }, aspect: 3 };
  const stage = $('#pvStage');
  async function sgShow() {
    if (!SG.pdf) return;
    const n = +$('#pvPage').value || 1, wrapW = Math.min(560, stage.parentElement.clientWidth - 32 || 320);
    const c = await render(SG.pdf, n, Math.max(240, wrapW)); c.className = 'pf-page';
    stage.innerHTML = ''; stage.append(c);
    stage.insertAdjacentHTML('beforeend', '<div class="pf-box" id="pvBox"><i class="pf-handle"></i></div>');
    if (SG.prevUrl) $('#pvBox').insertAdjacentHTML('afterbegin', `<img class="pf-sig" src="${SG.prevUrl}" alt="" draggable="false">`);
    sgBox();
  }
  function sgBox() {
    const b = $('#pvBox'), cv = stage.querySelector('canvas'); if (!b || !cv) return;
    // keep the image aspect in screen pixels
    const bx = SG.box; bx.h = Math.min(1, (bx.w * cv.width) / SG.aspect / cv.height);
    bx.x = Math.min(Math.max(0, bx.x), 1 - bx.w); bx.y = Math.min(Math.max(0, bx.y), 1 - bx.h);
    Object.assign(b.style, { left: bx.x * 100 + '%', top: bx.y * 100 + '%', width: bx.w * 100 + '%', height: bx.h * 100 + '%' });
    b.hidden = !SG.png;
  }
  stage.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('#pvBox'); if (!b) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId);
    const r = stage.querySelector('canvas').getBoundingClientRect(), resize = !!e.target.closest('.pf-handle'), x0 = e.clientX, y0 = e.clientY, b0 = { ...SG.box };
    const move = (ev) => {
      const dx = (ev.clientX - x0) / r.width, dy = (ev.clientY - y0) / r.height;
      if (resize) SG.box.w = Math.min(1 - b0.x, Math.max(0.04, b0.w + dx)); else { SG.box.x = b0.x + dx; SG.box.y = b0.y + dy; }
      sgBox(); $('#pvDl').hidden = true;
    };
    const up = () => { stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); };
    stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  });
  dropZone($('#pvPdf'), async (files) => {
    const f = await readPdf(files[0], $('#pvPdf')); if (!f) return;
    SG.file = f; if (SG.pdf) SG.pdf.destroy();
    SG.pdf = await (await pdfJs()).getDocument({ data: f.bytes.slice() }).promise;
    $('#pvPage').innerHTML = Array.from({ length: SG.pdf.numPages }, (_, k) => `<option value="${k + 1}">${esc(t('pf.page', { n: k + 1 }))}</option>`).join('');
    $('#pvDl').hidden = true; sgShow();
  });
  async function sgPrep() { // signature → PNG (optionally white made transparent), photo → JPEG
    if (!SG.img) return;
    const im = SG.img, k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    const white = $('#pvWhite').checked;
    if (white) {
      const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const m = Math.min(a[i], a[i + 1], a[i + 2]); if (m > 170) a[i + 3] = Math.round(a[i + 3] * Math.max(0, (235 - m) / 65)); }
      x.putImageData(d, 0, 0);
    }
    const b = await new Promise((res) => c.toBlob(res, white ? 'image/png' : 'image/jpeg', 0.92));
    SG.png = { bytes: new Uint8Array(await b.arrayBuffer()), type: white ? 'png' : 'jpg' }; SG.aspect = c.width / c.height;
    if (SG.prevUrl) URL.revokeObjectURL(SG.prevUrl); SG.prevUrl = URL.createObjectURL(b); sgShow();
  }
  dropZone($('#pvImg'), async (files) => { const im = await pickImg(files[0], $('#pvImg')); if (!im) return; SG.img = im; SG.box.w = 0.3; await sgPrep(); $('#pvDl').hidden = true; });
  $('#pvWhite').addEventListener('change', () => { sgPrep(); $('#pvDl').hidden = true; });
  $('#pvPage').addEventListener('change', () => { sgShow(); $('#pvDl').hidden = true; });
  $('#pvAll').addEventListener('change', () => { $('#pvDl').hidden = true; });
  $('#pvGo').addEventListener('click', async () => {
    if (!SG.file || !SG.png) return toast(t('pfs.need'));
    const btn = $('#pvGo'); busy(btn, true);
    try {
      const { PDFDocument } = await pdfLib(), doc = await PDFDocument.load(SG.file.bytes, { updateMetadata: false });
      const img = SG.png.type === 'png' ? await doc.embedPng(SG.png.bytes) : await doc.embedJpg(SG.png.bytes);
      const pages = doc.getPages(), list = $('#pvAll').checked ? pages : [pages[(+$('#pvPage').value || 1) - 1]], bx = SG.box;
      for (const page of list) {
        const g = geom(page), w = bx.w * g.DW, h = w / SG.aspect;
        drawUpright(page, g, img, bx.x * g.DW, (1 - bx.y) * g.DH - h, w, h);
      }
      const blob = await save(doc);
      $('#pvMeta').innerHTML = `<span class="ok">${list.length} ${t('tp.pages')}</span><span>${kb(blob.size)}</span>`;
      setDl($('#pvDl'), blob, SG.file.name + '-signed.pdf'); toast(t('pf.done'));
    } catch (e) { console.error(e); toast(t('tp.err')); }
    finally { busy(btn, false); }
  });
  addEventListener('resize', () => { if (SG.pdf && !$('[data-tool="pdfsign"]').hidden) { clearTimeout(sgShow.t); sgShow.t = setTimeout(sgShow, 250); } });

  // =============== 3. Watermark + page numbers ===============
  const MK = { file: null, pdf: null };
  const numText = (fmt, k, N) => ({ n: `${k}`, nN: `${k} / ${N}`, page: `Page ${k} of ${N}`, paan: `पान ${k} / ${N}` })[fmt] || '';
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  async function mkPreview() {
    const box = $('#mkPrev'); if (!MK.pdf) return;
    const c = await render(MK.pdf, 1, 360), x = c.getContext('2d'), s = c.width / (await MK.pdf.getPage(1)).getViewport({ scale: 1 }).width;
    const text = $('#mkText').value.trim(), size = +$('#mkSize').value * s, pos = $('#mkPos').value;
    x.save(); x.globalAlpha = (+$('#mkOp').value || 25) / 100; x.fillStyle = $('#mkColor').value; x.font = `700 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const one = (cx, cy) => { x.save(); x.translate(cx, cy); if (pos !== 'flat') x.rotate(-Math.PI / 4); x.fillText(text, 0, 0); x.restore(); };
    if (text) { if (pos === 'tile') { const st = Math.max(x.measureText(text).width, size) * 0.9; for (let yy = st / 2; yy < c.height; yy += st) for (let xx = st / 2; xx < c.width; xx += st) one(xx, yy); } else one(c.width / 2, c.height / 2); }
    x.restore();
    const fmt = $('#mkNum').value;
    if (fmt) {
      const nt = numText(fmt, +$('#mkStart').value || 1, MK.pdf.numPages + (+$('#mkStart').value || 1) - 1), np = $('#mkNpos').value;
      x.font = `600 ${11 * s}px ${FONT}`; x.fillStyle = '#333'; x.textBaseline = 'alphabetic';
      x.textAlign = np === 'bc' ? 'center' : 'right'; x.fillText(nt, np === 'bc' ? c.width / 2 : c.width - 28 * s, np === 'tr' ? 30 * s : c.height - 20 * s);
    }
    box.innerHTML = ''; box.append(c);
  }
  dropZone($('#mkFile'), async (files) => {
    const f = await readPdf(files[0], $('#mkFile')); if (!f) return;
    MK.file = f; if (MK.pdf) MK.pdf.destroy(); MK.pdf = await (await pdfJs()).getDocument({ data: f.bytes.slice() }).promise; $('#mkDl').hidden = true; mkPreview();
  });
  ['mkText', 'mkSize', 'mkOp', 'mkColor', 'mkPos', 'mkNum', 'mkNpos', 'mkStart'].forEach((id) => $('#' + id).addEventListener('input', () => { $('#mkDl').hidden = true; clearTimeout(mkPreview.t); mkPreview.t = setTimeout(mkPreview, 200); }));
  $('#mkGo').addEventListener('click', async () => {
    if (!MK.file) return toast(t('cp.none'));
    const text = $('#mkText').value.trim(), fmt = $('#mkNum').value; if (!text && !fmt) return toast(t('pfm.need'));
    const btn = $('#mkGo'); busy(btn, true);
    try {
      const { PDFDocument, StandardFonts, rgb, degrees } = await pdfLib(), doc = await PDFDocument.load(MK.file.bytes, { updateMetadata: false });
      const pages = doc.getPages(), N0 = +$('#mkStart').value || 1, N = pages.length + N0 - 1, size = +$('#mkSize').value || 60, op = Math.min(0.9, Math.max(0.05, (+$('#mkOp').value || 25) / 100)), pos = $('#mkPos').value;
      let wm = null; const K = 3; // watermark drawn at 3× for sharpness
      if (text) { const p = await textPng(text, size * K, $('#mkColor').value); wm = { img: await doc.embedPng(p.bytes), w: p.w / K, h: p.h / K }; }
      const font = fmt && fmt !== 'paan' ? await doc.embedFont(StandardFonts.Helvetica) : null;
      for (let k = 0; k < pages.length; k++) {
        setProg('#mkProg', (k + 1) / pages.length);
        const page = pages[k], g = geom(page);
        if (wm) {
          const ang = pos === 'flat' ? 0 : 45, th = (ang * Math.PI) / 180;
          const at = (cx, cy) => { // rotate the image about its centre (display space), then map to PDF
            const ox = cx - (wm.w / 2) * Math.cos(th) + (wm.h / 2) * Math.sin(th), oy = cy - (wm.w / 2) * Math.sin(th) - (wm.h / 2) * Math.cos(th), p = g.toPdf(ox, oy);
            page.drawImage(wm.img, { x: p.x, y: p.y, width: wm.w, height: wm.h, rotate: degrees(g.r + ang), opacity: op });
          };
          if (pos === 'tile') { const st = Math.max(wm.w, wm.h) * 0.9; for (let y = st / 2; y < g.DH; y += st) for (let x = st / 2; x < g.DW; x += st) at(x, y); } else at(g.DW / 2, g.DH / 2);
        }
        if (fmt) {
          const nt = numText(fmt, k + N0, N), np = $('#mkNpos').value, fs = 11;
          let w, h, img = null;
          if (font) { w = font.widthOfTextAtSize(nt, fs); h = fs; } else { const p = await textPng(nt, fs * K, '#333333'); img = await doc.embedPng(p.bytes); w = p.w / K; h = p.h / K; }
          const dx = np === 'bc' ? (g.DW - w) / 2 : g.DW - 28 - w, dy = np === 'tr' ? g.DH - 30 : 20 - (img ? h * 0.3 : 0), p = g.toPdf(dx, dy);
          if (font) page.drawText(nt, { x: p.x, y: p.y, size: fs, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(g.r) });
          else page.drawImage(img, { x: p.x, y: p.y, width: w, height: h, rotate: degrees(g.r) });
        }
      }
      const blob = await save(doc);
      $('#mkMeta').innerHTML = `<span class="ok">${pages.length} ${t('tp.pages')}</span><span>${kb(blob.size)}</span>`;
      setDl($('#mkDl'), blob, MK.file.name + '-watermark.pdf'); toast(t('pf.done'));
    } catch (e) { console.error(e); toast(t('tp.err')); }
    finally { setProg('#mkProg', null); busy(btn, false); }
  });

  // =============== 4. Remove password (pdf.js opens it, pages are redrawn into a new PDF) ===============
  let UL = null;
  const ulMsg = (key, bad) => { const m = $('#ulMsg'); m.textContent = key ? t(key) : ''; m.className = 'pf-msg' + (bad ? ' err' : key ? ' ok' : ''); };
  dropZone($('#ulFile'), async (files) => {
    const f = files[0]; if (!f || !isPdf(f)) { dropErr($('#ulFile'), t('pf.notpdf')); return; }
    dropErr($('#ulFile'), ''); UL = { bytes: new Uint8Array(await f.arrayBuffer()), name: f.name.replace(/\.pdf$/i, '') };
    $('#ulList').innerHTML = `<li><span class="fi"><i class="ti ti-file-type-pdf"></i></span><span class="nm">${esc(f.name)}<br><small>${kb(f.size)}</small></span></li>`;
    $('#ulDl').hidden = true; $('#ulMeta').innerHTML = ''; ulMsg('');
  });
  $('#ulGo').addEventListener('click', async () => {
    if (!UL) return toast(t('cp.none'));
    const btn = $('#ulGo'); busy(btn, true); ulMsg('');
    const lib = await pdfJs(), pw = $('#ulPw').value;
    let pdf = null, needed = true;
    try {
      try { pdf = await lib.getDocument({ data: UL.bytes.slice() }).promise; needed = false; }
      catch (e) {
        if (!(e && e.name === 'PasswordException')) throw e;
        if (!pw) { ulMsg('pfu.need', true); return; }
        try { pdf = await lib.getDocument({ data: UL.bytes.slice(), password: pw }).promise; }
        catch (e2) { if (e2 && e2.name === 'PasswordException') { ulMsg('pfu.wrong', true); return; } throw e2; }
      }
      const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), q = +$('#ulQ').value, scale = [0, 1.25, 2, 2.8][q], jq = [0, 0.72, 0.82, 0.9][q];
      for (let k = 1; k <= pdf.numPages; k++) {
        setProg('#ulProg', k / pdf.numPages);
        const pg = await pdf.getPage(k), vp1 = pg.getViewport({ scale: 1 }), c = await render(pdf, k, vp1.width * scale);
        const b = await new Promise((res) => c.toBlob(res, 'image/jpeg', jq)), img = await doc.embedJpg(new Uint8Array(await b.arrayBuffer()));
        doc.addPage([vp1.width, vp1.height]).drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
        c.width = c.height = 0;
      }
      const blob = await save(doc);
      $('#ulMeta').innerHTML = `<span class="ok">${pdf.numPages} ${t('tp.pages')}</span><span>${kb(blob.size)}</span>`;
      setDl($('#ulDl'), blob, UL.name + '-unlocked.pdf'); ulMsg(needed ? 'pf.done' : 'pfu.nopw');
    } catch (e) { console.error(e); ulMsg('pf.bad', true); }
    finally { if (pdf) pdf.destroy(); setProg('#ulProg', null); busy(btn, false); }
  });
})();
