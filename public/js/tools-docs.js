// ===== Document makers: resume, marriage biodata, self-declaration (hamipatra), application letter (arj) =====
// Each tool is a form with a live A4 preview. Printing uses window.print() with an A4 @page, so Devanagari text is
// shaped by the browser itself (hard rule 8) and "Save as PDF" gives the PDF. Form data stays in localStorage only.
(function () {
  const { $, $$, esc, toast, todayISO } = VYT;
  const host = $('#moreTools');
  const LANGS = [['mr', 'मराठी'], ['hi', 'हिंदी'], ['en', 'English']];

  // ---------- form definitions ----------
  // f(key, type, label, extra): type t text, ta textarea, n number, d date, tm time, sel select, g gender, photo
  // extra: half (two per row), ph (placeholder key), rows, opts ([value, labelKey]), hint (key), when (show only if fn(data))
  const f = (k, type, l, x = {}) => ({ k, type, l, ...x });
  const name = f('name', 't', 'dc.name'), date = f('date', 'd', 'dc.date', { half: 1 }), place = f('place', 't', 'dc.place', { half: 1 });
  const gender = f('gender', 'g', 'dc.gender', { half: 1 }), mobile = f('mobile', 't', 'dc.mobile', { half: 1, tel: 1 }), address = f('address', 'ta', 'dc.address', { rows: 2 });
  const DOCS = {
    resume: { p: 'cv', lang: 'en', fields: [f('photo', 'photo', 'dc.photo'), name, f('post', 't', 'cv.post'), mobile, f('email', 't', 'dc.email', { half: 1, email: 1 }), address,
      f('dob', 'd', 'dc.dob', { half: 1 }), gender, f('obj', 'ta', 'cv.obj', { rows: 2, ph: 'cv.obj.ph' }), f('edu', 'ta', 'cv.eduh', { rows: 3, ph: 'cv.edu.ph', hint: 'dc.lines' }),
      f('exp', 'ta', 'cv.exp', { rows: 3, ph: 'cv.exp.ph', hint: 'dc.lines' }), f('skills', 't', 'cv.skills', { ph: 'cv.skills.ph' }), f('extra', 'ta', 'cv.extra', { rows: 2, hint: 'dc.lines' }),
      f('langs', 't', 'cv.langs', { half: 1, ph: 'cv.langs.ph' }), f('hobby', 't', 'cv.hobby', { half: 1 }), place, date] },
    lagna: { p: 'lb', lang: 'mr', fields: [f('god', 't', 'lb.god'), f('photo', 'photo', 'dc.photo'), name, f('dob', 'd', 'dc.dob', { half: 1 }), f('btime', 'tm', 'lb.btime', { half: 1 }),
      ...['bplace', 'height', 'varna', 'blood'].map((k) => f(k, 't', 'lb.' + k, { half: 1 })), f('edu', 't', 'dc.edu'), f('job', 't', 'lb.job'),
      ...['income', 'caste', 'gotra', 'kul', 'rashi', 'nak', 'gan', 'nadi', 'mangal'].map((k) => f(k, 't', 'lb.' + k, { half: 1 })), f('blank', 'gap', '', { half: 1 }),
      f('father', 't', 'lb.father'), f('fjob', 't', 'lb.fjob'), f('mother', 't', 'lb.mother'), f('bro', 't', 'lb.bro', { half: 1 }), f('sis', 't', 'lb.sis', { half: 1 }),
      f('mama', 't', 'lb.mama'), f('rel', 'ta', 'lb.rel', { rows: 2 }), address, mobile, f('blank2', 'gap', '', { half: 1 }), f('exp', 'ta', 'lb.exp', { rows: 2 })] },
    hamipatra: { p: 'hp', lang: 'mr', fields: [f('kind', 'sel', 'hp.kind', { opts: [['res', 'hp.k.res'], ['inc', 'hp.k.inc'], ['gen', 'hp.k.gen']] }), f('to', 'ta', 'hp.to', { rows: 2, ph: 'hp.to.ph' }),
      name, f('age', 'n', 'dc.age', { half: 1, max: 120 }), gender, f('occ', 't', 'dc.occ'), address,
      f('since', 'n', 'hp.since', { half: 1, max: 120, when: (d) => d.kind === 'res' }), f('income', 'n', 'hp.income', { half: 1, max: 999999999, when: (d) => d.kind === 'inc' }),
      f('year', 't', 'hp.year', { half: 1, when: (d) => d.kind === 'inc' }), f('purpose', 't', 'hp.purpose', { ph: 'hp.purpose.ph' }),
      f('text', 'ta', 'hp.text', { rows: 4, ph: 'hp.text.ph', when: (d) => d.kind === 'gen' }), place, date] },
    arj: { p: 'aj', lang: 'mr', fields: [f('tpl', 'sel', 'aj.tpl', { opts: ['blank', 'leave', 'cert', 'bona', 'comp'].map((k) => [k, 'aj.t.' + k]) }), name, gender, mobile, address,
      f('to', 't', 'aj.to', { ph: 'aj.to.ph' }), f('office', 'ta', 'aj.office', { rows: 2 }), f('sub', 't', 'aj.sub'), f('ref', 't', 'aj.ref'), f('body', 'ta', 'aj.body', { rows: 7 }),
      f('encl', 'ta', 'aj.encl', { rows: 2, hint: 'dc.lines' }), place, date] },
  };

  // ---------- markup ----------
  const opt = (v, key) => `<option value="${v}" data-i18n="${key}"></option>`;
  function control(p, x) {
    const id = `${p}-${x.k}`, ph = x.ph ? ` data-i18n-ph="${x.ph}"` : '';
    if (x.type === 'photo') return `<div class="dc-pf"><img class="dc-thumb" id="${id}-img" alt="" hidden><label class="btn btn-ghost btn-sm"><i class="ti ti-photo-plus"></i><span data-i18n="dc.photo"></span><input type="file" id="${id}" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="btn btn-ghost btn-sm" id="${id}-rm" hidden><i class="ti ti-x"></i><span data-i18n="dc.rmphoto"></span></button></div>`;
    if (x.type === 'ta') return `<textarea class="input" id="${id}" rows="${x.rows || 3}" maxlength="2000"${ph}></textarea>`;
    if (x.type === 'sel') return `<select class="input" id="${id}">${x.opts.map(([v, k]) => opt(v, k)).join('')}</select>`;
    if (x.type === 'g') return `<select class="input" id="${id}">${opt('m', 'dc.male')}${opt('f', 'dc.female')}</select>`;
    const type = { n: 'number', d: 'date', tm: 'time' }[x.type] || (x.email ? 'email' : x.tel ? 'tel' : 'text');
    return `<input class="input" id="${id}" type="${type}"${x.type === 'n' ? ` min="0" max="${x.max}" inputmode="numeric"` : ' maxlength="120"'}${ph}>`;
  }
  const fieldHtml = (p, x) => (x.type === 'gap' ? `<div class="dc-gap half"></div>` : `<div class="field ${x.half ? 'half' : ''}" data-f="${x.k}">${x.type === 'photo' ? '' : `<label for="${p}-${x.k}" data-i18n="${x.l}"></label>`}${control(p, x)}${x.hint ? `<small class="dc-hint" data-i18n="${x.hint}"></small>` : ''}</div>`);
  for (const [id, doc] of Object.entries(DOCS)) {
    const p = doc.p;
    host.insertAdjacentHTML('beforeend', `
    <section class="tool glass dc-tool" data-tool="${id}" hidden>
      <div><h2><span class="ic"></span><span data-i18n="tl.${id}"></span></h2><p class="lead" data-i18n="dc.sub.${id}"></p>
        <div class="dc-grid"><div class="field half"><label for="${p}-lang" data-i18n="dc.lang"></label><select class="input" id="${p}-lang">${LANGS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
        ${doc.fields.map((x) => fieldHtml(p, x)).join('')}</div>
        <div class="lg-bar"><button type="button" class="btn btn-primary" id="${p}-print"><i class="ti ti-printer"></i><span data-i18n="dc.print"></span></button><button type="button" class="btn btn-ghost btn-sm" id="${p}-reset"><i class="ti ti-eraser"></i><span data-i18n="dc.reset"></span></button></div>
        <p class="note" data-i18n="dc.local"></p>
      </div>
      <div class="dc-side"><div class="dc-prev" id="${p}-prev"></div>
        <button type="button" class="btn btn-navy wbtn" id="${p}-print2"><i class="ti ti-printer"></i><span data-i18n="dc.print"></span></button><p class="note" data-i18n="dc.pnote"></p></div>
    </section>`);
  }

  // ---------- document text helpers ----------
  const D = (L, k) => (I18N[L] && I18N[L][k]) ?? I18N.en[k] ?? k;
  const BLANK = '__________';
  // template text is escaped first, then {vars} are filled with escaped values (empty -> a blank line to fill by hand)
  const fill = (L, k, vars = {}) => esc(D(L, k)).replace(/\{(\w+)\}/g, (m, v) => (String(vars[v] ?? '').trim() ? `<b>${esc(String(vars[v]).trim())}</b>` : BLANK));
  const lines = (v) => String(v || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const para = (v) => lines(v).map(esc).join('<br>');
  const fmtDate = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '');
  const fmtTime = (v) => { const m = /^(\d{2}):(\d{2})/.exec(v || ''); if (!m) return ''; const h = +m[1]; return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`; };
  const money = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-IN'));
  const photo = (d, cls = '') => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.photo || '') ? `<img class="dc-photo ${cls}" src="${d.photo}" alt="">` : '');
  const table = (L, rows) => { const r = rows.filter(([, v]) => String(v || '').trim()); return r.length ? `<table class="dc-t">${r.map(([k, v]) => `<tr><th>${esc(D(L, k))}</th><td>${para(v)}</td></tr>`).join('')}</table>` : ''; };
  // two label / value pairs per row (short values such as रास, गण)
  const table2 = (L, rows) => { const r = rows.filter(([, v]) => String(v || '').trim()); if (!r.length) return ''; let h = ''; for (let i = 0; i < r.length; i += 2) h += '<tr>' + r.slice(i, i + 2).map(([k, v]) => `<th>${esc(D(L, k))}</th><td>${para(v)}</td>`).join('') + '</tr>'; return `<table class="dc-t dc-t2">${h}</table>`; };
  const sec = (L, k, html) => (html ? `<div class="dc-sec"><h3>${esc(D(L, k))}</h3>${html}</div>` : '');
  const ul = (v) => { const a = lines(v); return a.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };
  const g = (d) => (d.gender === 'f' ? 'f' : 'm');
  const foot = (L, d, signKey = 'dc.sign') => `<div class="dc-foot"><div>${esc(D(L, 'dc.place'))}: ${esc(d.place || '')}<br>${esc(D(L, 'dc.date'))}: ${fmtDate(d.date)}</div><div class="dc-sign"><span></span><b>${esc(d.name || '')}</b><small>${esc(D(L, signKey))}</small></div></div>`;

  const RENDER = {
    resume(d, L) {
      const contact = [d.mobile && `${esc(D(L, 'dc.mobile'))}: ${esc(d.mobile)}`, d.email && `${esc(D(L, 'dc.email'))}: ${esc(d.email)}`].filter(Boolean).join(' &nbsp;|&nbsp; ');
      return `<div class="a4 dc-cv" lang="${L}"><p class="dc-doc">${esc(D(L, 'cv.doc'))}</p>
        <div class="cv-head"><div class="cv-id"><h1>${esc(d.name || '')}</h1>${d.post ? `<p class="cv-post">${esc(D(L, 'cv.post'))}: <b>${esc(d.post)}</b></p>` : ''}${contact ? `<p>${contact}</p>` : ''}${d.address ? `<p>${esc(D(L, 'dc.address'))}: ${para(d.address)}</p>` : ''}</div>${photo(d)}</div>
        ${sec(L, 'cv.obj', d.obj && `<p>${para(d.obj)}</p>`)}${sec(L, 'cv.eduh', ul(d.edu))}${sec(L, 'cv.exp', ul(d.exp))}${sec(L, 'cv.skills', d.skills && `<p>${esc(d.skills)}</p>`)}${sec(L, 'cv.extra', ul(d.extra))}
        ${sec(L, 'cv.personal', table(L, [['dc.dob', fmtDate(d.dob)], ['dc.gender', D(L, d.gender === 'f' ? 'dc.female' : 'dc.male')], ['cv.langs', d.langs], ['cv.hobby', d.hobby]]))}
        ${sec(L, 'cv.decl', `<p>${esc(D(L, 'cv.decltext'))}</p>`)}${foot(L, d)}</div>`;
    },
    lagna(d, L) {
      return `<div class="a4 dc-lb" lang="${L}"><div class="lb-frame">${d.god ? `<p class="lb-god">${esc(d.god)}</p>` : ''}<h1 class="lb-title">${esc(D(L, 'lb.doc'))}</h1>
        <div class="lb-top"><div>${table(L, [['dc.name', d.name], ['dc.dob', fmtDate(d.dob)], ['lb.btime', fmtTime(d.btime)], ['lb.bplace', d.bplace], ['lb.height', d.height], ['lb.varna', d.varna], ['lb.blood', d.blood], ['dc.edu', d.edu], ['lb.job', d.job], ['lb.income', d.income], ['lb.caste', d.caste]])}</div>${photo(d, 'lb-photo')}</div>
        ${sec(L, 'lb.seck', table2(L, ['rashi', 'nak', 'gan', 'nadi', 'mangal', 'gotra', 'kul'].map((k) => ['lb.' + k, d[k]])))}
        ${sec(L, 'lb.secf', table(L, ['father', 'fjob', 'mother', 'bro', 'sis', 'mama', 'rel'].map((k) => ['lb.' + k, d[k]])))}
        ${sec(L, 'lb.secc', table(L, [['dc.address', d.address], ['dc.mobile', d.mobile]]))}${sec(L, 'lb.exp', d.exp && `<p>${para(d.exp)}</p>`)}</div></div>`;
    },
    hamipatra(d, L) {
      const kind = ['res', 'inc', 'gen'].includes(d.kind) ? d.kind : 'res', G = g(d);
      const pts = kind === 'res' ? [fill(L, 'hp.res', d)] : kind === 'inc' ? [fill(L, 'hp.inc', { year: d.year, income: money(d.income) })] : lines(d.text).map(esc);
      if (String(d.purpose || '').trim()) pts.push(fill(L, 'hp.for.' + G, d));
      return `<div class="a4 dc-hp" lang="${L}"><h1 class="dc-title">${esc(D(L, 'hp.t.' + kind))}</h1>
        ${d.to ? `<p class="dc-to">${esc(D(L, 'hp.prati'))}<br>${para(d.to)}</p>` : ''}<p class="dc-intro">${fill(L, 'hp.intro.' + G, d)}</p>
        <ol class="dc-pts">${pts.map((x) => `<li>${x}</li>`).join('') || `<li>${BLANK}</li>`}</ol><p>${esc(D(L, 'hp.close.' + G))}</p>${foot(L, d, 'hp.signer')}</div>`;
    },
    arj(d, L) {
      const encl = lines(d.encl);
      return `<div class="a4 dc-aj" lang="${L}"><p class="aj-date">${d.place ? `${esc(D(L, 'dc.place'))} : ${esc(d.place)}<br>` : ''}${esc(D(L, 'aj.datel'))} ${fmtDate(d.date)}</p>
        <p class="dc-to">${esc(D(L, 'aj.prati'))}<br>${esc(d.to || '')}${d.office ? '<br>' + para(d.office) : ''}</p>
        <p class="aj-sub"><b>${esc(D(L, 'aj.vishay'))}</b> ${esc(d.sub || '')}</p>${d.ref ? `<p class="aj-sub"><b>${esc(D(L, 'aj.sandarbh'))}</b> ${esc(d.ref)}</p>` : ''}
        <p>${esc(D(L, 'aj.sal'))}</p>${lines(d.body).map((x) => `<p class="aj-p">${esc(x)}</p>`).join('')}
        <div class="aj-close"><p>${esc(D(L, 'aj.yours.' + g(d)))}</p><div class="aj-sign"></div><p><b>${esc(d.name || '')}</b>${d.address ? '<br>' + para(d.address) : ''}${d.mobile ? `<br>${esc(D(L, 'dc.mobile'))}: ${esc(d.mobile)}` : ''}</p></div>
        ${encl.length ? `<div class="aj-encl"><b>${esc(D(L, 'aj.sobat'))}</b><ol>${encl.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}</div>`;
    },
  };

  // ---------- state, saving, preview ----------
  const S = {};
  const KEY = (id) => 'vy_doc_' + id;
  const dirty = new Set();
  const save = (id) => { dirty.delete(id); try { localStorage.setItem(KEY(id), JSON.stringify(S[id])); } catch (e) {} };
  // a change made just before leaving the page must not be lost to the save delay
  const flush = () => [...dirty].forEach(save);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  function defaults(id) {
    const doc = DOCS[id], d = { lang: doc.lang, date: todayISO(), gender: 'm' };
    if (id === 'lagna') d.god = D(doc.lang, 'lb.goddef');
    if (id === 'hamipatra') { d.kind = 'res'; const n = new Date(), y = n.getFullYear() - (n.getMonth() < 3 ? 1 : 0); d.year = `${y - 1}-${String(y).slice(2)}`; }
    if (id === 'arj') d.tpl = 'blank';
    return d;
  }
  function load(id) {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY(id)) || 'null'); } catch (e) {}
    S[id] = Object.assign(defaults(id), d && typeof d === 'object' ? d : {});
    paintForm(id);
  }
  function paintForm(id) {
    const doc = DOCS[id], d = S[id], p = doc.p;
    $(`#${p}-lang`).value = d.lang;
    for (const x of doc.fields) {
      if (x.type === 'gap') continue;
      if (x.type === 'photo') { const img = $(`#${p}-photo-img`); img.hidden = !d.photo; if (d.photo) img.src = d.photo; else img.removeAttribute('src'); $(`#${p}-photo-rm`).hidden = !d.photo; continue; }
      const el = $(`#${p}-${x.k}`); if (el) el.value = d[x.k] ?? '';
    }
    showFields(id); render(id);
  }
  function showFields(id) {
    const doc = DOCS[id];
    for (const x of doc.fields) if (x.when) $(`[data-tool="${id}"] [data-f="${x.k}"]`).hidden = !x.when(S[id]);
  }
  const html = (id) => RENDER[id](S[id], S[id].lang);
  function render(id) { const box = $(`#${DOCS[id].p}-prev`); box.innerHTML = html(id); fit(id); }
  // scale the 210 mm page down to the preview width
  function fit(id) {
    const box = $(`#${DOCS[id].p}-prev`), page = box.firstElementChild;
    if (!page || !box.clientWidth) return;
    const s = Math.min(1, box.clientWidth / page.offsetWidth);
    page.style.transform = `scale(${s})`; box.style.height = Math.ceil(page.offsetHeight * s) + 'px';
  }

  // Photo: centre-crop to passport shape 3:4, 360x480 JPEG (small enough for localStorage)
  async function readPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const W = 360, H = 480, r = Math.max(W / img.naturalWidth, H / img.naturalHeight), c = document.createElement('canvas');
      c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      x.drawImage(img, (W - img.naturalWidth * r) / 2, (H - img.naturalHeight * r) / 2, img.naturalWidth * r, img.naturalHeight * r);
      return c.toDataURL('image/jpeg', 0.85);
    } finally { URL.revokeObjectURL(url); }
  }

  function doPrint(id) {
    const d = S[id], p = DOCS[id].p;
    if (!String(d.name || '').trim()) { toast(t('dc.need')); $(`#${p}-name`).focus(); return; }
    let box = $('#docPrint');
    if (!box) { box = document.createElement('div'); box.id = 'docPrint'; document.body.append(box); }
    box.innerHTML = html(id);
    // the PDF file name comes from the page title
    const title = document.title; document.title = `${d.name.trim()} - ${t('tl.' + id)}`;
    document.body.classList.add('doc-printing');
    const done = () => { document.body.classList.remove('doc-printing'); document.title = title; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  for (const [id, doc] of Object.entries(DOCS)) {
    const p = doc.p, sec = $(`[data-tool="${id}"]`);
    let timer = 0;
    const changed = () => { dirty.add(id); clearTimeout(timer); timer = setTimeout(() => save(id), 300); render(id); };
    sec.addEventListener('input', (e) => {
      const el = e.target; if (!el.id || !el.id.startsWith(p + '-') || el.type === 'file') return;
      const k = el.id.slice(p.length + 1), d = S[id];
      if (k === 'lang') {
        const old = d.lang; d.lang = el.value;
        if (id === 'lagna' && (!d.god || d.god === D(old, 'lb.goddef'))) { d.god = D(d.lang, 'lb.goddef'); $(`#${p}-god`).value = d.god; }
      } else d[k] = el.value;
      // picking a sample letter fills subject + text in the document language
      if (id === 'arj' && (k === 'tpl' || (k === 'lang' && d.tpl !== 'blank'))) {
        d.sub = d.tpl === 'blank' ? '' : D(d.lang, `aj.${d.tpl}.s`); d.body = d.tpl === 'blank' ? '' : D(d.lang, `aj.${d.tpl}.b`);
        $(`#${p}-sub`).value = d.sub; $(`#${p}-body`).value = d.body;
      }
      if (k === 'kind') showFields(id);
      changed();
    });
    $(`#${p}-photo`)?.addEventListener('change', async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      try { S[id].photo = await readPhoto(file); } catch (err) { toast(t('dc.badimg')); return; }
      paintForm(id); save(id);
    });
    $(`#${p}-photo-rm`)?.addEventListener('click', () => { delete S[id].photo; paintForm(id); save(id); });
    $(`#${p}-print`).addEventListener('click', () => doPrint(id));
    $(`#${p}-print2`).addEventListener('click', () => doPrint(id));
    $(`#${p}-reset`).addEventListener('click', () => { if (!confirm(t('dc.resetq'))) return; try { localStorage.removeItem(KEY(id)); } catch (e) {} load(id); });
    load(id);
  }
  document.addEventListener('toolopen', (e) => { if (DOCS[e.detail]) setTimeout(() => fit(e.detail), 30); });
  window.addEventListener('resize', () => Object.keys(DOCS).forEach(fit));
  // sample-letter text and labels follow the document language, not the site language; only the form labels re-translate
  document.addEventListener('langchange', () => Object.keys(DOCS).forEach((id) => S[id] && render(id)));
})();
