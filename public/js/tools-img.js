// ===== Extra photo tools: increase KB, crop/rotate/flip/B&W, cm/inch + DPI, photo + signature, Aadhaar mask, OCR =====
// Runs 100% in the browser. Uses helpers from tools.js (window.VYT) and imgkit.js (VYImg).
(function () {
  const { $, $$, esc, kb, toast, setDl, dropZone, dropErr, pickImg, drawFit, encodeUnder, setProg, pdfJs, pdfLib, loadScript, isPdf } = VYT;
  const host = $('#moreTools');
  const drop = (id, icon, key, accept = 'image/*') => `<label class="drop"><i class="ti ${icon}"></i><b data-i18n="${key}"></b><small data-i18n="tp.local"></small><input type="file" id="${id}" accept="${accept}" hidden></label>`;
  const out = (p, extra = '') => `<div><div class="preview" id="${p}Prev"><span style="color:var(--muted)" data-i18n="rz.none"></span></div>${extra}<div class="meta" id="${p}Meta"></div><a class="btn btn-navy wbtn" id="${p}Dl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a></div>`;
  const fmtSel = (id, pdf = false) => `<div class="field"><label data-i18n="img.fmt"></label><select class="input" id="${id}"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option>${pdf ? '<option value="pdf">PDF</option>' : ''}</select></div>`;
  const head = (id, sub) => `<h2><span class="ic"></span><span data-i18n="tl.${id}"></span></h2><p class="lead" data-i18n="${sub}"></p>`;
  const prog = (id) => `<div class="prog" id="${id}"><span></span></div>`;
  const okMeta = (c, b, extra = '') => `<span>${c.width} × ${c.height} px</span><span class="ok">${kb(b.size)}</span>${extra}`;
  const extOf = (type) => (type === 'image/png' ? 'png' : 'jpg');
  const encode = (c, type) => VYImg.toBlob(c, type, type === 'image/png' ? undefined : 0.92);

  host.insertAdjacentHTML('beforeend', `
    <section class="tool glass" data-tool="kbup" hidden>
      <div>${head('kbup', 'kb.sub')}${drop('kbFile', 'ti-photo-up', 'rz.pick')}
        <div class="two"><div class="field"><label data-i18n="kb.target"></label><input class="input" id="kbT" type="number" min="5" max="5000" value="50"></div>
          <div class="field"><label data-i18n="kb.maxw"></label><input class="input" id="kbW" type="number" min="50" max="6000"></div></div>
        <button class="btn btn-primary wbtn" id="kbGo"><i class="ti ti-arrow-big-up-lines"></i><span data-i18n="kb.go"></span></button>
        <p class="note" data-i18n="kb.note"></p></div>
      ${out('kb')}
    </section>

    <section class="tool glass" data-tool="imgedit" hidden>
      <div>${head('imgedit', 'ed.sub')}${drop('edFile', 'ti-crop', 'rz.pick')}
        <div class="field"><label data-i18n="ed.ratio"></label><div class="chips" id="edRatio">
          <button class="chip on" data-r="0" data-i18n="ed.free"></button><button class="chip" data-r="1" data-i18n="ed.sq"></button><button class="chip" data-r="0.7778" data-i18n="ed.pass"></button><button class="chip" data-r="1.3333" data-i18n="ed.r43"></button></div></div>
        <div class="ed-btns"><button class="btn btn-ghost btn-sm" data-ed="rotL"><i class="ti ti-rotate"></i><span data-i18n="ed.rotL"></span></button><button class="btn btn-ghost btn-sm" data-ed="rotR"><i class="ti ti-rotate-clockwise"></i><span data-i18n="ed.rotR"></span></button>
          <button class="btn btn-ghost btn-sm" data-ed="flipH"><i class="ti ti-flip-vertical"></i><span data-i18n="ed.flipH"></span></button><button class="btn btn-ghost btn-sm" data-ed="flipV"><i class="ti ti-flip-horizontal"></i><span data-i18n="ed.flipV"></span></button></div>
        <div class="two"><div class="field"><label data-i18n="ed.filter"></label><select class="input" id="edFilter"><option value="color" data-i18n="ed.color"></option><option value="gray" data-i18n="ed.gray"></option><option value="bw" data-i18n="ed.bw"></option></select></div>
          ${fmtSel('edFmt')}</div>
        <div class="field"><label data-i18n="ed.bright"></label><div class="range-row"><input type="range" id="edBright" min="-50" max="50" value="0"><b id="edBrightV">0</b></div></div>
        <div class="two" style="margin-top:14px"><button class="btn btn-ghost" id="edReset"><i class="ti ti-refresh"></i><span data-i18n="ed.reset"></span></button><button class="btn btn-primary" id="edGo"><i class="ti ti-wand"></i><span data-i18n="ed.go"></span></button></div></div>
      <div><div class="preview ed-wrap"><div class="ed-stage" id="edStage"><span style="color:var(--muted)" data-i18n="rz.none"></span></div></div>
        <p class="note" data-i18n="ed.hint"></p><div class="meta" id="edMeta"></div><a class="btn btn-navy wbtn" id="edDl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a></div>
    </section>

    <section class="tool glass" data-tool="dpi" hidden>
      <div>${head('dpi', 'dp.sub')}${drop('dpFile', 'ti-ruler-2', 'rz.pick')}
        <div class="field"><label data-i18n="rz.type"></label><select class="input" id="dpPreset"><option value="3.5x4.5x cm" data-i18n="ed.pass"></option><option value="2x2.5x cm">2 × 2.5 cm</option><option value="2x2x in">2 × 2 inch</option><option value="4x6x in">4 × 6 inch</option><option value="" data-i18n="rz.custom"></option></select></div>
        <div class="three"><div class="field"><label data-i18n="dp.w"></label><input class="input" id="dpW" type="number" step="0.01" min="0.1" value="3.5"></div>
          <div class="field"><label data-i18n="dp.h"></label><input class="input" id="dpH" type="number" step="0.01" min="0.1" value="4.5"></div>
          <div class="field"><label data-i18n="dp.unit"></label><select class="input" id="dpU"><option value="cm" data-i18n="dp.cm"></option><option value="mm" data-i18n="dp.mm"></option><option value="in" data-i18n="dp.in"></option></select></div></div>
        <div class="two"><div class="field"><label data-i18n="dp.dpi"></label><select class="input" id="dpDpi"><option>72</option><option>96</option><option>150</option><option>200</option><option>240</option><option selected>300</option><option>600</option></select></div>${fmtSel('dpFmt')}</div>
        <label class="chk"><input type="checkbox" id="dpFit"><span data-i18n="rz.fit"></span></label>
        <div class="meta"><span id="dpPx"></span></div>
        <button class="btn btn-primary wbtn" id="dpGo"><i class="ti ti-wand"></i><span data-i18n="dp.go"></span></button></div>
      ${out('dp')}
    </section>

    <section class="tool glass" data-tool="photosign" hidden>
      <div>${head('photosign', 'pg.sub')}
        <div class="two">${drop('pgPhoto', 'ti-user-square', 'pg.photo')}${drop('pgSign', 'ti-signature', 'pg.sign')}</div>
        <div class="two"><div class="field"><label data-i18n="pg.layout"></label><select class="input" id="pgLay"><option value="side" data-i18n="pg.side"></option><option value="stack" data-i18n="pg.stack"></option></select></div>
          <div class="field"><label data-i18n="pg.width"></label><input class="input" id="pgW" type="number" min="200" max="3000" value="600"></div></div>
        <div class="field"><label data-i18n="rz.max"></label><input class="input" id="pgMax" type="number" min="5" value="100"></div>
        <button class="btn btn-primary wbtn" id="pgGo"><i class="ti ti-wand"></i><span data-i18n="dp.go"></span></button></div>
      ${out('pg')}
    </section>

    <section class="tool glass" data-tool="aadhaar" hidden>
      <div>${head('aadhaar', 'am.sub')}${drop('amFile', 'ti-id', 'am.pick', 'image/*,application/pdf,.pdf')}
        ${prog('amProg')}<div class="chips" id="amPages"></div>
        <p class="note" data-i18n="am.hint"></p>
        <div class="two"><button class="btn btn-ghost" id="amUndo"><i class="ti ti-arrow-back-up"></i><span data-i18n="am.undo"></span></button><button class="btn btn-ghost" id="amClear"><i class="ti ti-eraser"></i><span data-i18n="am.clear"></span></button></div>
        ${fmtSel('amFmt', true)}
        <button class="btn btn-primary wbtn" id="amGo"><i class="ti ti-eye-off"></i><span data-i18n="dp.go"></span></button></div>
      <div><div class="preview ed-wrap"><div class="ed-stage am-stage" id="amStage"><span style="color:var(--muted)" data-i18n="rz.none"></span></div></div>
        <div class="meta" id="amMeta"></div><a class="btn btn-navy wbtn" id="amDl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a></div>
    </section>

    <section class="tool glass" data-tool="ocr" hidden>
      <div>${head('ocr', 'oc.sub')}${drop('ocFile', 'ti-text-scan-2', 'rz.pick')}
        <div class="field"><label data-i18n="oc.lang"></label><div class="chips" id="ocLang">
          <label class="chip on"><input type="checkbox" value="mar" checked><span data-i18n="oc.mar"></span></label><label class="chip"><input type="checkbox" value="hin"><span data-i18n="oc.hin"></span></label><label class="chip on"><input type="checkbox" value="eng" checked><span data-i18n="oc.eng"></span></label></div></div>
        <button class="btn btn-primary wbtn" id="ocGo"><i class="ti ti-scan"></i><span data-i18n="oc.go"></span></button>
        <div class="oc-status" id="ocStatus"></div>${prog('ocProg')}
        <p class="note" data-i18n="oc.note"></p></div>
      <div><div class="preview" id="ocPrev"><span style="color:var(--muted)" data-i18n="rz.none"></span></div>
        <textarea class="input oc-out" id="ocOut" rows="9" data-i18n-ph="oc.ph"></textarea>
        <div class="two"><button class="btn btn-ghost" id="ocCopy"><i class="ti ti-copy"></i><span data-i18n="oc.copy"></span></button><a class="btn btn-navy" id="ocDl" hidden download><i class="ti ti-download"></i><span data-i18n="oc.txt"></span></a></div></div>
    </section>`);

  // =============== Increase KB ===============
  let kbImg = null;
  dropZone($('#kbFile'), async (f) => { const im = await pickImg(f[0], $('#kbFile')); if (!im) return; kbImg = im; kbGo(); });
  $('#kbGo').addEventListener('click', () => kbGo());
  async function kbGo() {
    if (!kbImg) return toast(t('rz.nofile'));
    const target = Math.max(5, +$('#kbT').value || 50) * 1024, mw = +$('#kbW').value || 0;
    const k = mw ? mw / kbImg.width : 1, w = Math.round(kbImg.width * k), h = Math.round(kbImg.height * k);
    const draw = (W, H) => { const c = VYImg.canvas(W, H); c.getContext('2d').drawImage(kbImg, 0, 0, W, H); return c; };
    const best = await encodeUnder(draw, w, h, 0, target);          // best quality that still fits
    const b = await VYImg.padJpeg(best.b, target - 200);           // then pad up to just under the target
    $('#kbPrev').innerHTML = `<img src="${URL.createObjectURL(b)}" alt="">`;
    $('#kbMeta').innerHTML = okMeta(best.c, b, `<span>${t('tp.before')}: ${kb(kbImg.fileSize)}</span>`);
    setDl($('#kbDl'), b, `photo-${Math.round(b.size / 1024)}kb.jpg`);
  }

  // =============== Crop / rotate / flip / B&W ===============
  const ED = { img: null, rot: 0, fh: false, fv: false, ratio: 0, crop: { x: 0, y: 0, w: 1, h: 1 } };
  // Rotated + flipped copy of the photo, max `side` px
  function oriented(img, side) {
    const k = Math.min(1, side / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const swap = ED.rot % 180 !== 0, c = VYImg.canvas(swap ? h : w, swap ? w : h, false), x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2); x.rotate((ED.rot * Math.PI) / 180); x.scale(ED.fh ? -1 : 1, ED.fv ? -1 : 1);
    x.drawImage(img, -w / 2, -h / 2, w, h); return c;
  }
  function edFilterCss() {
    const f = $('#edFilter').value, br = 1 + +$('#edBright').value / 100;
    return `brightness(${br})` + (f === 'gray' ? ' grayscale(1)' : f === 'bw' ? ' grayscale(1) contrast(2.2)' : '');
  }
  function fitRatio() { // apply the chosen ratio to the crop box, centered
    if (!ED.ratio || !ED.view) return;
    const W = ED.view.width, H = ED.view.height, r = ED.ratio;
    let w = W, h = w / r; if (h > H) { h = H; w = h * r; }
    ED.crop = { x: (W - w) / 2 / W, y: (H - h) / 2 / H, w: w / W, h: h / H };
  }
  function edRender() {
    const st = $('#edStage'); if (!ED.img) return;
    ED.view = oriented(ED.img, 900); ED.view.className = 'ed-canvas'; ED.view.style.filter = edFilterCss();
    st.innerHTML = ''; st.append(ED.view);
    st.insertAdjacentHTML('beforeend', '<div class="ed-crop" id="edCrop"><i class="h nw"></i><i class="h ne"></i><i class="h sw"></i><i class="h se"></i></div>');
    edBox();
  }
  function edBox() {
    const b = $('#edCrop'); if (!b) return; const c = ED.crop;
    Object.assign(b.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
    const W = ED.view.width / Math.min(1, 900 / Math.max(ED.img.width, ED.img.height));
    const H = ED.view.height / Math.min(1, 900 / Math.max(ED.img.width, ED.img.height));
    $('#edMeta').innerHTML = `<span>${Math.round(c.w * W)} × ${Math.round(c.h * H)} px</span>`;
  }
  // Pointer drag: move the box, drag a corner, or draw a new box
  function cropDrag(stage, state, onChange) {
    stage.addEventListener('pointerdown', (e) => {
      if (!state.view) return; e.preventDefault();
      const r = state.view.getBoundingClientRect(), px = (ev) => ({ x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) });
      const p0 = px(e), c0 = { ...state.crop }, h = e.target.closest('.h'), inside = e.target.closest('.ed-crop');
      const whole = c0.w > 0.97 && c0.h > 0.97; // box = whole photo: a drag draws a new box
      const mode = h ? [...h.classList].find((k) => k.length === 2) : inside && !whole ? 'move' : 'new';
      const ar = state.ratio ? state.ratio * (r.height / r.width) : 0; // ratio in normalized units
      stage.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const p = px(ev); let { x, y, w, h: hh } = c0;
        if (mode === 'move') { x = Math.min(1 - w, Math.max(0, c0.x + p.x - p0.x)); y = Math.min(1 - hh, Math.max(0, c0.y + p.y - p0.y)); }
        else {
          const ax = mode === 'new' ? p0.x : mode.includes('w') ? c0.x + c0.w : c0.x, ay = mode === 'new' ? p0.y : mode.includes('n') ? c0.y + c0.h : c0.y;
          w = Math.abs(p.x - ax); hh = Math.abs(p.y - ay);
          if (ar) { if (w / ar > hh) hh = w / ar; else w = hh * ar; }
          x = p.x < ax ? ax - w : ax; y = p.y < ay ? ay - hh : ay;
          if (x < 0 || y < 0 || x + w > 1 || y + hh > 1) return;
          if (w < 0.03 || hh < 0.03) return;
        }
        state.crop = { x, y, w, h: hh }; onChange();
      };
      const up = () => { stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); };
      stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    });
  }
  cropDrag($('#edStage'), ED, edBox);
  dropZone($('#edFile'), async (f) => {
    const im = await pickImg(f[0], $('#edFile')); if (!im) return;
    Object.assign(ED, { img: im, rot: 0, fh: false, fv: false, crop: { x: 0, y: 0, w: 1, h: 1 } }); $('#edDl').hidden = true; edRender(); fitRatio(); edBox();
  });
  $$('[data-ed]').forEach((b) => b.addEventListener('click', () => {
    if (!ED.img) return toast(t('rz.nofile'));
    const a = b.dataset.ed;
    if (a === 'rotL') ED.rot = (ED.rot + 270) % 360; if (a === 'rotR') ED.rot = (ED.rot + 90) % 360;
    if (a === 'flipH') ED.fh = !ED.fh; if (a === 'flipV') ED.fv = !ED.fv;
    ED.crop = { x: 0, y: 0, w: 1, h: 1 }; edRender(); fitRatio(); edBox();
  }));
  $('#edRatio').addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    $$('#edRatio .chip').forEach((x) => x.classList.toggle('on', x === b)); ED.ratio = +b.dataset.r;
    if (ED.img) { if (ED.ratio) fitRatio(); else ED.crop = { x: 0, y: 0, w: 1, h: 1 }; edBox(); }
  });
  const edLive = () => { $('#edBrightV').textContent = $('#edBright').value; if (ED.view) ED.view.style.filter = edFilterCss(); };
  $('#edBright').addEventListener('input', edLive); $('#edFilter').addEventListener('change', edLive);
  $('#edReset').addEventListener('click', () => {
    $('#edBright').value = 0; $('#edFilter').value = 'color'; ED.rot = 0; ED.fh = ED.fv = false; ED.crop = { x: 0, y: 0, w: 1, h: 1 }; edLive(); if (ED.img) { edRender(); fitRatio(); edBox(); }
  });
  $('#edGo').addEventListener('click', async () => {
    if (!ED.img) return toast(t('rz.nofile'));
    const full = oriented(ED.img, 4000), c = ED.crop;
    const sx = Math.round(c.x * full.width), sy = Math.round(c.y * full.height), sw = Math.max(1, Math.round(c.w * full.width)), sh = Math.max(1, Math.round(c.h * full.height));
    const type = $('#edFmt').value, o = VYImg.canvas(sw, sh, type !== 'image/png'), x = o.getContext('2d');
    x.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
    const f = $('#edFilter').value, br = +$('#edBright').value * 2.55;
    if (f !== 'color' || br) { // pixel pass (works in every browser, unlike ctx.filter)
      const d = x.getImageData(0, 0, sw, sh), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        let r = p[i] + br, g = p[i + 1] + br, b = p[i + 2] + br;
        if (f !== 'color') { let v = 0.299 * r + 0.587 * g + 0.114 * b; if (f === 'bw') v = (v - 128) * 2.2 + 128; r = g = b = v; }
        p[i] = r; p[i + 1] = g; p[i + 2] = b; // Uint8ClampedArray clamps
      }
      x.putImageData(d, 0, 0);
    }
    const b = await encode(o, type);
    $('#edMeta').innerHTML = okMeta(o, b);
    setDl($('#edDl'), b, `photo-edited-${sw}x${sh}.${extOf(type)}`);
  });

  // =============== cm / inch + DPI ===============
  let dpImg = null;
  const toIn = (v, u) => (u === 'cm' ? v / 2.54 : u === 'mm' ? v / 25.4 : v);
  function dpPx() {
    const u = $('#dpU').value, dpi = +$('#dpDpi').value;
    const w = Math.min(8000, Math.max(1, Math.round(toIn(+$('#dpW').value || 0, u) * dpi))), h = Math.min(8000, Math.max(1, Math.round(toIn(+$('#dpH').value || 0, u) * dpi)));
    $('#dpPx').textContent = t('dp.px', { w, h }); return { w, h, dpi };
  }
  $('#dpPreset').addEventListener('change', (e) => { const v = e.target.value; if (!v) return; const [w, h, u] = v.split(/x| /).filter(Boolean); $('#dpW').value = w; $('#dpH').value = h; $('#dpU').value = u; dpPx(); });
  ['dpW', 'dpH', 'dpU', 'dpDpi'].forEach((id) => $('#' + id).addEventListener('input', () => { if (id !== 'dpDpi') $('#dpPreset').value = ''; dpPx(); }));
  document.addEventListener('langchange', dpPx);
  dropZone($('#dpFile'), async (f) => { const im = await pickImg(f[0], $('#dpFile'), { maxSide: 8000 }); if (!im) return; dpImg = im; dpGo(); });
  $('#dpGo').addEventListener('click', () => dpGo());
  async function dpGo() {
    if (!dpImg) return toast(t('rz.nofile'));
    const { w, h, dpi } = dpPx(), type = $('#dpFmt').value;
    const c = drawFit(dpImg, w, h, $('#dpFit').checked);
    const b = await VYImg.setDpi(await encode(c, type), dpi), got = await VYImg.getDpi(b);
    $('#dpPrev').innerHTML = `<img src="${URL.createObjectURL(b)}" alt="">`;
    $('#dpMeta').innerHTML = okMeta(c, b, `<span>${$('#dpW').value} × ${$('#dpH').value} ${$('#dpU').value}</span><span class="ok" id="dpGot">${t('dp.written', { n: got })}</span>`);
    setDl($('#dpDl'), b, `photo-${$('#dpW').value}x${$('#dpH').value}${$('#dpU').value}-${dpi}dpi.${extOf(type)}`);
  }

  // =============== Photo + signature together ===============
  let pgP = null, pgS = null;
  dropZone($('#pgPhoto'), async (f) => { const im = await pickImg(f[0], $('#pgPhoto')); if (!im) return; pgP = im; if (pgS) pgGo(); });
  dropZone($('#pgSign'), async (f) => { const im = await pickImg(f[0], $('#pgSign')); if (!im) return; pgS = im; if (pgP) pgGo(); });
  ['pgLay', 'pgW', 'pgMax'].forEach((id) => $('#' + id).addEventListener('change', () => pgP && pgS && pgGo()));
  $('#pgGo').addEventListener('click', () => pgGo());
  async function pgGo() {
    if (!pgP || !pgS) return toast(t('pg.need'));
    const W = Math.min(3000, Math.max(200, +$('#pgW').value || 600)), side = $('#pgLay').value === 'side';
    // cell sizes: photo 35:45, signature 140:60 (stack) or same height as photo (side)
    const layout = (Wt) => {
      const p = Math.round(Wt * 0.03);
      if (side) { const pw = Math.round((Wt - 3 * p) * 0.42), ph = Math.round(pw * 45 / 35), sw = Wt - 3 * p - pw; return { W: Wt, H: ph + 2 * p, cells: [[p, p, pw, ph, false], [2 * p + pw, p, sw, ph, true]] }; }
      const pw = Wt - 2 * p, ph = Math.round(pw * 45 / 35), sh = Math.round(pw * 60 / 140); return { W: Wt, H: ph + sh + 3 * p, cells: [[p, p, pw, ph, false], [p, 2 * p + ph, pw, sh, true]] };
    };
    const draw = (Wt) => {
      const L = layout(Wt), c = VYImg.canvas(L.W, L.H), x = c.getContext('2d');
      L.cells.forEach(([cx, cy, cw, ch, isSign]) => { x.drawImage(drawFit(isSign ? pgS : pgP, cw, ch, isSign), cx, cy); x.strokeStyle = '#d0d5df'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1); });
      return c;
    };
    const maxB = (+$('#pgMax').value || 100) * 1024, H0 = layout(W).H;
    const best = await encodeUnder((Wt) => draw(Wt), W, H0, 0, maxB);
    $('#pgPrev').innerHTML = `<img src="${URL.createObjectURL(best.b)}" alt="">`;
    $('#pgMeta').innerHTML = okMeta(best.c, best.b);
    setDl($('#pgDl'), best.b, `photo-signature-${best.c.width}x${best.c.height}.jpg`);
  }

  // =============== Aadhaar mask (image or PDF) ===============
  const AM = { pages: [], cur: 0, isPdf: false, name: 'aadhaar' }; // page = { canvas, w, h (PDF points), boxes: [] }
  const amState = { view: null, ratio: 0, crop: null };
  function amDraw() {
    const pg = AM.pages[AM.cur], st = $('#amStage'); if (!pg) return;
    const k = Math.min(1, 1000 / Math.max(pg.canvas.width, pg.canvas.height)), v = VYImg.canvas(pg.canvas.width * k, pg.canvas.height * k), x = v.getContext('2d');
    x.drawImage(pg.canvas, 0, 0, v.width, v.height); x.fillStyle = '#000';
    pg.boxes.forEach((b) => x.fillRect(b.x * v.width, b.y * v.height, b.w * v.width, b.h * v.height));
    v.className = 'ed-canvas'; st.innerHTML = ''; st.append(v); amState.view = v;
    if (amState.crop) st.insertAdjacentHTML('beforeend', `<div class="ed-crop am-new" style="left:${amState.crop.x * 100}%;top:${amState.crop.y * 100}%;width:${amState.crop.w * 100}%;height:${amState.crop.h * 100}%"></div>`);
    const n = AM.pages.reduce((s, p) => s + p.boxes.length, 0);
    $('#amMeta').innerHTML = `<span>${pg.canvas.width} × ${pg.canvas.height} px</span>${n ? `<span class="ok">${t('am.boxes', { n })}</span>` : ''}`;
    $('#amPages').innerHTML = AM.pages.length > 1 ? AM.pages.map((p, i) => `<button class="chip ${i === AM.cur ? 'on' : ''}" data-pg="${i}">${t('am.page')} ${i + 1}${p.boxes.length ? ' ●' : ''}</button>`).join('') : '';
  }
  // Drawing a box: reuse the crop drag in "new" mode; commit on pointerup
  $('#amStage').addEventListener('pointerdown', () => { amState.crop = { x: 0, y: 0, w: 0, h: 0 }; }, true);
  cropDrag($('#amStage'), amState, () => {
    const el = $('#amStage .am-new');
    if (el) Object.assign(el.style, { left: amState.crop.x * 100 + '%', top: amState.crop.y * 100 + '%', width: amState.crop.w * 100 + '%', height: amState.crop.h * 100 + '%' });
    else amDraw();
  });
  $('#amStage').addEventListener('pointerup', () => {
    const c = amState.crop; amState.crop = null;
    if (c && c.w > 0.005 && c.h > 0.005 && AM.pages[AM.cur]) AM.pages[AM.cur].boxes.push(c);
    $('#amDl').hidden = true; amDraw();
  });
  $('#amPages').addEventListener('click', (e) => { const b = e.target.closest('[data-pg]'); if (b) { AM.cur = +b.dataset.pg; amDraw(); } });
  $('#amUndo').addEventListener('click', () => { const p = AM.pages[AM.cur]; if (p) { p.boxes.pop(); amDraw(); } });
  $('#amClear').addEventListener('click', () => { const p = AM.pages[AM.cur]; if (p) { p.boxes = []; amDraw(); } });
  dropZone($('#amFile'), async (f) => {
    const file = f[0]; if (!file) return;
    AM.pages = []; AM.cur = 0; AM.name = file.name.replace(/\.[^.]+$/, '') || 'aadhaar'; $('#amDl').hidden = true;
    if (isPdf(file)) {
      AM.isPdf = true; $('#amFmt').value = 'pdf';
      try {
        const lib = await pdfJs(), doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, n = Math.min(doc.numPages, 10);
        for (let i = 1; i <= n; i++) {
          setProg('#amProg', (i - 1) / n);
          const page = await doc.getPage(i), base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(2.5, 2000 / Math.max(base.width, base.height)) });
          const c = VYImg.canvas(vp.width, vp.height); await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          AM.pages.push({ canvas: c, w: base.width, h: base.height, boxes: [] });
        }
        setProg('#amProg', null); dropErr($('#amFile'), '');
      } catch (e) { setProg('#amProg', null); dropErr($('#amFile'), t('am.err')); return; }
    } else {
      const im = await pickImg(file, $('#amFile')); if (!im) return;
      AM.isPdf = false; if ($('#amFmt').value === 'pdf') $('#amFmt').value = 'image/jpeg';
      const c = VYImg.canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
      AM.pages.push({ canvas: c, w: im.width * 0.75, h: im.height * 0.75, boxes: [] });
    }
    amDraw();
  });
  $('#amGo').addEventListener('click', async () => {
    if (!AM.pages.length) return toast(t('rz.nofile'));
    if (!AM.pages.some((p) => p.boxes.length)) return toast(t('am.none'));
    const masked = AM.pages.map((p) => {
      const c = VYImg.canvas(p.canvas.width, p.canvas.height), x = c.getContext('2d'); x.drawImage(p.canvas, 0, 0); x.fillStyle = '#000';
      p.boxes.forEach((b) => x.fillRect(Math.floor(b.x * c.width), Math.floor(b.y * c.height), Math.ceil(b.w * c.width), Math.ceil(b.h * c.height)));
      return c;
    });
    const type = $('#amFmt').value;
    if (type === 'pdf') {
      const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create();
      for (let i = 0; i < masked.length; i++) {
        const jpg = await doc.embedJpg(await (await VYImg.toBlob(masked[i], 'image/jpeg', 0.9)).arrayBuffer());
        doc.addPage([AM.pages[i].w, AM.pages[i].h]).drawImage(jpg, { x: 0, y: 0, width: AM.pages[i].w, height: AM.pages[i].h });
      }
      const b = new Blob([await doc.save()], { type: 'application/pdf' });
      $('#amMeta').innerHTML = `<span>${masked.length} ${t('tp.pages')}</span><span class="ok">${kb(b.size)}</span>`;
      return setDl($('#amDl'), b, AM.name + '-masked.pdf');
    }
    const c = masked[AM.cur], b = await encode(c, type);
    $('#amMeta').innerHTML = okMeta(c, b);
    setDl($('#amDl'), b, `${AM.name}-masked${AM.pages.length > 1 ? '-p' + (AM.cur + 1) : ''}.${extOf(type)}`);
  });

  // =============== OCR (Tesseract, loaded only when used) ===============
  let ocImg = null, ocWorker = null, ocLangs = '';
  const T_BASE = new URL('js/vendor/tesseract/', location.href).href;
  dropZone($('#ocFile'), async (f) => {
    const im = await pickImg(f[0], $('#ocFile'), { maxSide: 3000 }); if (!im) return; ocImg = im;
    const c = VYImg.canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
    $('#ocPrev').innerHTML = ''; $('#ocPrev').append(c); ocImg.canvas = c;
  });
  $('#ocLang').addEventListener('change', () => $$('#ocLang .chip').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)));
  const ocStatus = (msg, p) => { $('#ocStatus').textContent = msg || ''; setProg('#ocProg', p); };
  $('#ocGo').addEventListener('click', async () => {
    if (!ocImg) return toast(t('rz.nofile'));
    const langs = $$('#ocLang input:checked').map((i) => i.value).join('+') || 'eng';
    const btn = $('#ocGo'); btn.disabled = true;
    try {
      if (!ocWorker || ocLangs !== langs) {
        ocStatus(t('oc.load'), 0.02);
        await loadScript('js/vendor/tesseract/tesseract.min.js');
        if (ocWorker) await ocWorker.terminate();
        ocWorker = await Tesseract.createWorker(langs.split('+'), 1, {
          workerPath: T_BASE + 'worker.min.js', corePath: T_BASE, langPath: T_BASE + 'lang',
          logger: (m) => { if (m.status === 'recognizing text') ocStatus(t('oc.reading'), m.progress); else if (typeof m.progress === 'number') ocStatus(t('oc.load'), Math.max(0.02, m.progress * 0.95)); },
        });
        ocLangs = langs;
      }
      ocStatus(t('oc.reading'), 0);
      const { data } = await ocWorker.recognize(ocImg.canvas);
      const text = (data.text || '').trim();
      $('#ocOut').value = text; ocStatus(t('oc.done', { n: Math.round(data.confidence || 0) }), null);
      setDl($('#ocDl'), new Blob([text], { type: 'text/plain;charset=utf-8' }), 'ocr-text.txt');
    } catch (e) { console.warn(e); ocStatus(t('oc.err'), null); ocWorker = null; ocLangs = ''; }
    finally { btn.disabled = false; }
  });
  $('#ocCopy').addEventListener('click', async () => { const v = $('#ocOut').value; if (!v) return; try { await navigator.clipboard.writeText(v); } catch (e) { $('#ocOut').select(); document.execCommand('copy'); } toast(t('tp.copied')); });
})();
