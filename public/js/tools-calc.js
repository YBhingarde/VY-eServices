// ===== Calculators + small utilities. Everything is computed in the browser; only IFSC / PIN lookups call our Worker. =====
(function () {
  const { $, $$, esc, toast, setDl, todayISO } = VYT;
  const host = $('#moreTools');
  const inr = (n) => { const v = Math.round(Number.isFinite(n) ? n : 0); return (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN'); };
  const val = (id) => { const x = parseFloat($('#' + id).value); return Number.isFinite(x) ? x : 0; };
  const L = () => getLang();
  const lbl = (o) => (o && (o[L()] || o.mr)) || '';
  const dmy = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
  const utc = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

  // ---------- small HTML builders ----------
  const inp = (id, key, value = '', extra = '') => `<div class="field"><label for="${id}" data-i18n="${key}"></label><input class="input" id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${value}" ${extra}></div>`;
  const date = (id, key) => `<div class="field"><label for="${id}" data-i18n="${key}"></label><input class="input" id="${id}" type="date"></div>`;
  const sel = (id, key, opts) => `<div class="field"><label for="${id}" data-i18n="${key}"></label><select class="input" id="${id}">${opts}</select></div>`;
  const chk = (id, key, on = false) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span data-i18n="${key}"></span></label>`;
  const res = (items, cls = '') => `<div class="big-res ${cls}">${items.map(([id, key, hl]) => `<div class="${hl ? 'hl' : ''}"><b id="${id}">–</b><small data-i18n="${key}"></small></div>`).join('')}</div>`;
  const tabs = (id, keys) => `<div class="chips tabs" id="${id}" role="tablist">${keys.map((k, i) => `<button class="chip ${i ? '' : 'on'}" data-tab="${i}" data-i18n="${k}" type="button"></button>`).join('')}</div>`;
  const note = (key, id = '') => `<p class="note" ${id ? `id="${id}"` : ''} data-i18n="${key}"></p>`;
  const sec = (id, sub, left, right, one = false) => `<section class="tool glass ${one ? 'one' : ''}" data-tool="${id}" hidden><div><h2><span class="ic"></span><span data-i18n="tl.${id}"></span></h2><p class="lead" data-i18n="${sub}"></p>${left}</div>${one ? '' : `<div>${right}</div>`}</section>`;
  const two = (a, b) => `<div class="two">${a}${b}</div>`;
  const opt = (v, key, on) => `<option value="${v}" ${on ? 'selected' : ''} data-i18n="${key}"></option>`;
  function qrCanvas(text, scale = 6, quiet = 4) {
    const c = document.createElement('canvas'); if (typeof qrcode === 'undefined') return c;
    const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount();
    c.width = c.height = (n + quiet * 2) * scale; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + quiet) * scale, (r + quiet) * scale, scale, scale);
    return c;
  }
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); } catch (e) { const t2 = document.createElement('textarea'); t2.value = text; document.body.append(t2); t2.select(); document.execCommand('copy'); t2.remove(); } toast(t('tp.copied')); };

  // ---------- calculator settings from the admin (age relaxations, tax slabs, stamp duty) ----------
  let CFG = null;
  const cfgReady = fetch('/api/calc-config').then((r) => r.json()).then((j) => { if (j.ok) CFG = j; }).catch(() => {});
  const verifyNote = (el, c) => { el.textContent = c.verified ? t('c.verified', { fy: c.fy || '' }) : t('c.verify', { fy: c.fy || '' }); el.classList.toggle('ok', !!c.verified); };

  host.insertAdjacentHTML('beforeend', [
    sec('bhartiage', 'ba.sub', two(date('baDob', 'age.dob'), date('baOn', 'age.ason')) + two(inp('baMin', 'ba.min', 18), inp('baMax', 'ba.max', 38)) + sel('baCat', 'ba.cat', ''),
      res([['baY', 'age.y'], ['baM', 'age.m'], ['baD', 'age.d']]) + '<div class="calc-out" id="baOut"></div>' + note('ba.note')),
    sec('invest', 'iv.sub', tabs('ivTabs', ['iv.sip', 'iv.rd', 'iv.ppf']) +
      `<div data-pane="0">${inp('sipP', 'iv.monthly', 2000)}${two(inp('sipR', 'iv.rate', 12), inp('sipN', 'iv.years', 10))}</div>
       <div data-pane="1" hidden>${inp('rdP', 'iv.monthly', 2000)}${two(inp('rdR', 'iv.rate', 6.5), inp('rdN', 'iv.months', 36))}</div>
       <div data-pane="2" hidden>${inp('ppfP', 'iv.yearly', 50000)}${two(inp('ppfR', 'iv.rate', 7.1), inp('ppfN', 'iv.years', 15, 'min="15" max="50"'))}</div>`,
      res([['ivInv', 'iv.inv'], ['ivGain', 'iv.gain'], ['ivMat', 'iv.mat', 1]]) + '<div class="bar-split" id="ivBar"><span></span></div>' + note('iv.sipnote', 'ivNote')),
    sec('tax', 'tx.sub', `<p class="verify" id="txVerify"></p>` + inp('txInc', 'tx.income', 1200000) + chk('txSal', 'tx.salaried', true) +
      sel('txAge', 'tx.age', opt('0', 'tx.a0', 1) + opt('60', 'tx.a60') + opt('80', 'tx.a80')) +
      `<details class="ded"><summary data-i18n="tx.ded"></summary>${two(inp('tx80c', 'tx.d80c', 0), inp('tx80d', 'tx.d80d', 0))}${two(inp('txHra', 'tx.hra', 0), inp('txHome', 'tx.home', 0))}${inp('txOth', 'tx.other', 0)}</details>`,
      `<div class="table-wrap"><table class="calc-tbl" id="txTbl"></table></div><div class="calc-out" id="txOut"></div>` + note('tx.note')),
    sec('salary', 'sl.sub', tabs('slTabs', ['sl.hra', 'sl.grat', 'sl.epf', 'sl.inhand']) +
      `<div data-pane="0">${two(inp('hrB', 'sl.basic', 30000), inp('hrH', 'sl.hrarec', 12000))}${inp('hrR', 'sl.rent', 10000)}${chk('hrM', 'sl.metro')}</div>
       <div data-pane="1" hidden>${inp('grS', 'sl.basic', 40000)}${two(inp('grY', 'sl.service', 10), inp('grM', 'sl.smonths', 0, 'max="11"'))}</div>
       <div data-pane="2" hidden>${two(inp('efB', 'sl.basic', 20000), inp('efC', 'sl.cur', 0))}${two(inp('efA', 'sl.age', 30), inp('efR', 'sl.retire', 58))}${two(inp('efI', 'sl.incr', 5), inp('efRate', 'sl.epfrate', 8.25))}</div>
       <div data-pane="3" hidden>${two(inp('ihG', 'sl.gross', 40000), inp('ihB', 'sl.basic', 20000))}${chk('ihCap', 'sl.pfcap', true)}${chk('ihW', 'sl.woman')}</div>`,
      '<div id="slRes"></div>' + note('sl.gratnote', 'slNote')),
    sec('prepay', 'pp.sub', two(inp('ppP', 'em.amt', 2000000), inp('ppR', 'em.rate', 8.5)) + two(inp('ppN', 'em.years', 20), inp('ppK', 'pp.paid', 24)) + inp('ppX', 'pp.pre', 200000) +
      sel('ppMode', 'pp.mode', opt('tenure', 'pp.tenure', 1) + opt('emi', 'pp.emi')),
      res([['ppEmi', 'em.emi'], ['ppLeft', 'pp.left'], ['ppSaved', 'pp.saved', 1]]) + '<div class="calc-out" id="ppOut"></div>'),
    sec('stamp', 'st.sub', `<p class="verify" id="stVerify"></p>` + inp('stV', 'st.val', 5000000) + sel('stArea', 'st.area', '') + chk('stW', 'st.woman'),
      res([['stSd', 'st.sd'], ['stReg', 'st.reg'], ['stTot', 'st.total', 1]]) + '<div class="calc-out" id="stOut"></div>' + note('st.note')),
    sec('bmi', 'bm.sub', two(inp('bmH', 'bm.h', 165), inp('bmW', 'bm.w', 65)), '<div class="bmi-dial"><b id="bmV">–</b><span id="bmC"></span></div><div class="bmi-bar"><i id="bmPin"></i></div><div class="calc-out" id="bmOut"></div>' + note('bm.note')),
    sec('discount', 'ds.sub', inp('dsP', 'ds.price', 1000) + two(inp('dsD', 'ds.pct', 20), inp('dsE', 'ds.extra', 0)), res([['dsF', 'ds.final', 1], ['dsS', 'ds.save'], ['dsEff', 'ds.eff']])),
    sec('pctchange', 'pcg.sub', two(inp('pcO', 'pcg.old', 100), inp('pcN', 'pcg.new', 125)) + `<h3 class="sub-h" data-i18n="pcg.of"></h3>` + two(inp('pcX', 'pcg.x', 500), inp('pcY', 'pcg.y', 18)),
      res([['pcC', 'pcg.chg', 1], ['pcA', 'pcg.ans']], 'two-c') + '<div class="calc-out" id="pcOut"></div>'),
    sec('units', 'un.sub', sel('unT', 'un.type', opt('len', 'un.len', 1) + opt('wt', 'un.wt') + opt('temp', 'un.temp') + opt('vol', 'un.vol')) + two(inp('unV', 'un.val', 1, 'min=""'), sel('unF', 'un.from', '')),
      '<ul class="flist conv" id="unList"></ul>'),
    sec('ifsc', 'ls.sub', tabs('lsTabs', ['ls.ifsc', 'ls.pin']) +
      `<form class="ls-form" id="lsForm"><input class="input" id="lsQ" autocomplete="off" autocapitalize="characters" maxlength="11" placeholder="SBIN0001234"><button class="btn btn-primary" id="lsGo"><i class="ti ti-search"></i><span data-i18n="ls.go"></span></button></form>`,
      '<div class="ls-out" id="lsOut"></div>'),
    sec('password', 'pw.sub', `<div class="field"><label for="pwL" data-i18n="pw.len"></label><div class="range-row"><input type="range" id="pwL" min="8" max="64" value="16"><b id="pwLV">16</b></div></div>
      <div class="chips pw-sets">${['A-Z', 'a-z', '0-9', '!@#$'].map((s, i) => `<label class="chip on"><input type="checkbox" data-set="${i}" checked><span>${s}</span></label>`).join('')}</div>` + chk('pwEasy', 'pw.easy', true),
      `<div class="pw-out"><input class="input" id="pwOut" readonly aria-label="password"><button class="btn btn-ghost" id="pwCopy" type="button"><i class="ti ti-copy"></i></button></div>
       <div class="pw-meter"><i id="pwBar"></i></div><div class="calc-out" id="pwStr"></div><button class="btn btn-primary wbtn" id="pwNew" type="button"><i class="ti ti-refresh"></i><span data-i18n="pw.new"></span></button>`),
    sec('casecv', 'cc.sub', `<textarea class="input big-ta" id="ccT" rows="7" data-i18n-ph="wc.ph"></textarea>
      <div class="ed-btns">${['upper', 'lower', 'title', 'sent'].map((k) => `<button class="btn btn-ghost btn-sm" data-cc="${k}" type="button" data-i18n="cc.${k}"></button>`).join('')}<button class="btn btn-navy btn-sm" id="ccCopy" type="button"><i class="ti ti-copy"></i><span data-i18n="c.copy"></span></button></div>`, '', true),
    sec('dedupe', 'dd.sub', `<textarea class="input big-ta" id="ddIn" rows="8" data-i18n-ph="wc.ph"></textarea>` + chk('ddCi', 'dd.ci') + chk('ddTrim', 'dd.trim', true) + chk('ddEmpty', 'dd.empty', true) + chk('ddSort', 'dd.sort') +
      `<button class="btn btn-primary wbtn" id="ddGo" type="button"><i class="ti ti-filter"></i><span data-i18n="dd.go"></span></button>`,
      `<textarea class="input big-ta" id="ddOut" rows="8" readonly></textarea><div class="calc-out" id="ddRes"></div><button class="btn btn-navy wbtn" id="ddCopy" type="button"><i class="ti ti-copy"></i><span data-i18n="c.copy"></span></button>`),
    sec('walink', 'wl.sub', `<div class="field"><label for="wlN" data-i18n="wl.num"></label><input class="input" id="wlN" inputmode="tel" maxlength="20" placeholder="98XXXXXXXX"></div>
      <div class="field"><label for="wlM" data-i18n="wl.msg"></label><textarea class="input" id="wlM" rows="3"></textarea></div>`,
      `<div class="pw-out"><input class="input" id="wlOut" readonly aria-label="link"><button class="btn btn-ghost" id="wlCopy" type="button"><i class="ti ti-copy"></i></button></div>
       <div class="preview qr-prev" id="wlQr"></div><div class="two"><a class="btn btn-primary" id="wlOpen" target="_blank" rel="noopener"><i class="ti ti-brand-whatsapp"></i><span data-i18n="wl.open"></span></a><a class="btn btn-navy" id="wlDl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a></div>`),
    sec('upiqr', 'uq.sub', `<div class="field"><label for="uqId" data-i18n="uq.id"></label><input class="input" id="uqId" autocomplete="off" placeholder="name@okaxis"></div>
      <div class="field"><label for="uqName" data-i18n="uq.name"></label><input class="input" id="uqName" maxlength="40" value="VY E-Services"></div>` + two(inp('uqAmt', 'uq.amt', ''), `<div class="field"><label for="uqNote" data-i18n="uq.note"></label><input class="input" id="uqNote" maxlength="40"></div>`),
      `<div class="preview qr-prev" id="uqPrev"><span style="color:var(--muted)" data-i18n="rz.none"></span></div><div class="calc-out" id="uqOut"></div><a class="btn btn-navy wbtn" id="uqDl" hidden download><i class="ti ti-download"></i><span data-i18n="tp.dl"></span></a>`),
  ].join(''));

  // live recalculation for a tool section
  const live = (id, fn) => { const s = $(`[data-tool="${id}"]`); s.addEventListener('input', fn); s.addEventListener('change', fn); document.addEventListener('langchange', fn); return fn; };
  const tabbed = (id, onSwitch) => $('#' + id).addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b) return; const box = b.closest('section');
    $$('#' + id + ' .chip').forEach((c) => { c.classList.toggle('on', c === b); c.setAttribute('aria-selected', c === b); });
    $$('[data-pane]', box).forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab)); onSwitch(+b.dataset.tab);
  });
  const activeTab = (id) => +($(`#${id} .chip.on`) || { dataset: { tab: 0 } }).dataset.tab;

  // =============== Bharti age eligibility ===============
  $('#baOn').value = todayISO();
  function fillCats() {
    if (!CFG) return; const cur = $('#baCat').selectedIndex;
    $('#baCat').innerHTML = CFG.age.map((r, i) => `<option value="${i}">${esc(lbl(r))}${r.y ? ' (' + esc(t('ba.yrs', { n: r.y })) + ')' : ''}</option>`).join('');
    $('#baCat').selectedIndex = Math.max(0, cur);
  }
  const ba = live('bhartiage', () => {
    fillCats();
    const a = $('#baDob').value, b = $('#baOn').value, out = $('#baOut');
    if (!a || !b) { out.innerHTML = ''; return; }
    const d1 = utc(a), d2 = utc(b); if (d2 < d1) return;
    let y = d2.getUTCFullYear() - d1.getUTCFullYear(), m = d2.getUTCMonth() - d1.getUTCMonth(), d = d2.getUTCDate() - d1.getUTCDate();
    if (d < 0) { m--; d += new Date(Date.UTC(d2.getUTCFullYear(), d2.getUTCMonth(), 0)).getUTCDate(); }
    if (m < 0) { y--; m += 12; }
    $('#baY').textContent = y; $('#baM').textContent = m; $('#baD').textContent = d;
    const relax = CFG && CFG.age[$('#baCat').value] ? +CFG.age[$('#baCat').value].y || 0 : 0;
    const min = val('baMin'), max = val('baMax') + relax;
    const ok = y >= min && y <= max;
    // born on or before (as-on − min years) and after (as-on − (max+1) years)
    const latest = new Date(Date.UTC(d2.getUTCFullYear() - min, d2.getUTCMonth(), d2.getUTCDate()));
    const earliest = new Date(Date.UTC(d2.getUTCFullYear() - max - 1, d2.getUTCMonth(), d2.getUTCDate() + 1));
    out.innerHTML = `<div class="${ok ? 'good' : 'bad'}" id="baStat">${t(ok ? 'ba.ok' : y < min ? 'ba.young' : 'ba.no')}</div>
      <div>${t('ba.limit', { n: max })}</div><div>${t('ba.range', { a: dmy(earliest), b: dmy(latest) })}</div>`;
  });

  // =============== SIP / RD / PPF ===============
  const fv = (p, i, n) => (i ? p * ((Math.pow(1 + i, n) - 1) / i) * (1 + i) : p * n); // deposits at the start of each period
  const iv = live('invest', () => {
    const tab = activeTab('ivTabs'); let inv = 0, mat = 0;
    if (tab === 0) { const n = val('sipN') * 12; inv = val('sipP') * n; mat = fv(val('sipP'), val('sipR') / 1200, n); }
    if (tab === 1) { const P = val('rdP'), M = Math.round(val('rdN')), q = val('rdR') / 400; inv = P * M; for (let k = 1; k <= M; k++) mat += P * Math.pow(1 + q, k / 3); }
    if (tab === 2) { const n = Math.round(val('ppfN')); inv = val('ppfP') * n; mat = fv(val('ppfP'), val('ppfR') / 100, n); }
    $('#ivInv').textContent = inr(inv); $('#ivGain').textContent = inr(mat - inv); $('#ivMat').textContent = inr(mat);
    $('#ivBar span').style.width = (mat > 0 ? Math.min(100, (inv / mat) * 100) : 0) + '%';
    $('#ivNote').dataset.i18n = ['iv.sipnote', 'iv.rdnote', 'iv.ppfnote'][tab]; $('#ivNote').textContent = t($('#ivNote').dataset.i18n);
  });
  tabbed('ivTabs', iv);

  // =============== Income tax: new vs old ===============
  const slabTax = (slabs, x) => { let tax = 0, prev = 0; for (const [lim, rate] of slabs) { const top = lim === null ? Infinity : lim; if (x > prev) tax += (Math.min(x, top) - prev) * rate / 100; prev = top; } return tax; };
  // Returns { taxable, tax, rebate, cess, total } for one regime
  function regimeTax(cfg, regime, income, { salaried = true, age = 0, ded = 0 } = {}) {
    const R = cfg[regime], std = salaried ? R.std : 0;
    const taxable = Math.max(0, income - std - (regime === 'old' ? ded : 0));
    const slabs = regime === 'old' ? (age >= 80 ? R.slabs80 : age >= 60 ? R.slabs60 : R.slabs) : R.slabs;
    const tax = slabTax(slabs, taxable); let rebate = 0;
    if (taxable <= R.rebateLimit) rebate = Math.min(tax, R.rebateMax);
    else if (regime === 'new' && tax > taxable - R.rebateLimit) rebate = tax - (taxable - R.rebateLimit); // marginal relief
    const net = tax - rebate, cess = net * cfg.cess / 100;
    return { taxable, tax, rebate, cess, total: Math.round(net + cess) };
  }
  window.VYCalc = { regimeTax, slabTax }; // used by tests
  const tx = live('tax', () => {
    if (!CFG) return; const c = CFG.tax; verifyNote($('#txVerify'), c);
    const o = { salaried: $('#txSal').checked, age: +$('#txAge').value, ded: Math.min(val('tx80c'), c.old.cap80C) + val('tx80d') + val('txHra') + Math.min(val('txHome'), c.old.cap24b) + val('txOth') };
    const N = regimeTax(c, 'new', val('txInc'), o), O = regimeTax(c, 'old', val('txInc'), o);
    const row = (k, a, b, cls = '') => `<tr class="${cls}"><th>${t(k)}</th><td>${inr(a)}</td><td>${inr(b)}</td></tr>`;
    $('#txTbl').innerHTML = `<thead><tr><th>${esc(t('tx.fy', { fy: c.fy }))}</th><th>${t('tx.new')}</th><th>${t('tx.old')}</th></tr></thead><tbody>` +
      row('tx.taxable', N.taxable, O.taxable) + row('tx.tax', N.tax, O.tax) + row('tx.rebate', -N.rebate, -O.rebate) + row('tx.cess', N.cess, O.cess) + row('tx.total', N.total, O.total, 'tot') + '</tbody>';
    const diff = Math.abs(N.total - O.total);
    $('#txOut').innerHTML = `<div class="good" id="txBest">${diff < 1 ? t('tx.same') : t('tx.better', { r: t(N.total < O.total ? 'tx.new' : 'tx.old'), n: Math.round(diff).toLocaleString('en-IN') })}</div>`;
  });

  // =============== Salary: HRA / gratuity / EPF / take-home ===============
  const sl = live('salary', () => {
    const tab = activeTab('slTabs'), box = $('#slRes');
    const show = (items, nk) => { box.innerHTML = res(items.map(([k, , hl], i) => ['slR' + i, k, hl])); items.forEach(([, v], i) => { $('#slR' + i).textContent = inr(v); }); $$('[data-i18n]', box).forEach((e) => (e.textContent = t(e.dataset.i18n))); $('#slNote').textContent = t(nk); };
    if (tab === 0) {
      const B = val('hrB') * 12, H = val('hrH') * 12, R = val('hrR') * 12;
      const ex = Math.max(0, Math.min(H, Math.max(0, R - 0.1 * B), ($('#hrM').checked ? 0.5 : 0.4) * B));
      show([['sl.exempt', ex, 1], ['sl.taxable', H - ex]], 'tx.note');
    } else if (tab === 1) {
      const yrs = Math.floor(val('grY')) + (val('grM') > 6 ? 1 : 0);
      show([['sl.gratamt', (15 * val('grS') * yrs) / 26, 1]], 'sl.gratnote');
    } else if (tab === 2) {
      let B = val('efB'), bal = val('efC'); const n = Math.max(0, Math.round(val('efR') - val('efA'))), r = val('efRate') / 100;
      const eps0 = Math.min(B, 15000) * 0.0833, emp0 = 0.12 * B, er0 = 0.12 * B - eps0;
      for (let y = 0; y < n; y++) { const eps = Math.min(B, 15000) * 0.0833, c = (0.12 * B + 0.12 * B - eps) * 12; bal = bal * (1 + r) + c * (1 + r / 2); B *= 1 + val('efI') / 100; }
      show([['sl.emp', emp0], ['sl.er', er0], ['sl.eps', eps0], ['sl.corpus', bal, 1]], 'sl.epfnote');
    } else {
      const G = val('ihG'), B = val('ihB'), pf = 0.12 * ($('#ihCap').checked ? Math.min(B, 15000) : B);
      const pt = $('#ihW').checked ? (G <= 25000 ? 0 : 200) : G <= 7500 ? 0 : G <= 10000 ? 175 : 200;
      const tds = CFG ? regimeTax(CFG.tax, 'new', G * 12).total / 12 : 0;
      show([['sl.pf', pf], ['sl.pt', pt], ['sl.tds', tds], ['sl.hand', G - pf - pt - tds, 1]], 'sl.handnote');
    }
  });
  tabbed('slTabs', sl);

  // =============== Loan prepayment ===============
  const emiOf = (P, i, n) => (n <= 0 ? P : i ? (P * i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1) : P / n);
  const pp = live('prepay', () => {
    const P = val('ppP'), i = val('ppR') / 1200, n = Math.round(val('ppN') * 12), k = Math.min(n, Math.round(val('ppK')));
    const E = emiOf(P, i, n);
    let B = P; for (let m = 0; m < k; m++) B = B * (1 + i) - E; B = Math.max(0, B);
    const before = E * (n - k) - B, B2 = Math.max(0, B - val('ppX'));
    let after = 0, months = 0, newEmi = E;
    if ($('#ppMode').value === 'emi') { newEmi = emiOf(B2, i, n - k); after = newEmi * (n - k) - B2; months = n - k; }
    else { let b = B2; while (b > 0.5 && months < 1200) { const int = b * i; after += int; b = b + int - E; months++; } }
    $('#ppEmi').textContent = inr(newEmi); $('#ppLeft').textContent = inr(B2); $('#ppSaved').textContent = inr(Math.max(0, before - after));
    $('#ppOut').innerHTML = `<div>${t('em.emi')}: ${inr(E)} → ${inr(newEmi)}</div><div>${t('pp.newten')}: ${t('pp.mo', { n: n - k })} → <b id="ppMonths">${t('pp.mo', { n: months })}</b></div>`;
  });

  // =============== Stamp duty ===============
  const st = live('stamp', () => {
    if (!CFG) return; const S = CFG.stamp; verifyNote($('#stVerify'), { ...S, fy: 'Maharashtra' });
    const cur = $('#stArea').selectedIndex;
    $('#stArea').innerHTML = S.areas.map((a, i) => `<option value="${i}">${esc(lbl(a))}</option>`).join(''); $('#stArea').selectedIndex = Math.max(0, cur);
    const a = S.areas[$('#stArea').value] || S.areas[0], V = val('stV');
    const sdPct = Math.max(0, a.sd - ($('#stW').checked ? a.women : 0)), sd = Math.round((V * sdPct) / 100), reg = Math.round(Math.min((V * a.reg) / 100, a.regCap));
    $('#stSd').textContent = inr(sd); $('#stReg').textContent = inr(reg); $('#stTot').textContent = inr(sd + reg);
    $('#stOut').innerHTML = `<div>${t('st.sd')}: ${sdPct}% · ${t('st.reg')}: ${a.reg}% (max ${inr(a.regCap)})</div>`;
  });

  // =============== BMI ===============
  live('bmi', () => {
    const h = val('bmH') / 100, w = val('bmW'); if (!(h > 0.5 && w > 0)) return;
    const b = w / (h * h), cat = b < 18.5 ? 'bm.u' : b < 23 ? 'bm.n' : b < 25 ? 'bm.o' : 'bm.ob';
    $('#bmV').textContent = b.toFixed(1); $('#bmC').textContent = t(cat); $('#bmC').className = 'bmi-' + cat.slice(3);
    $('#bmPin').style.left = Math.min(100, Math.max(0, ((b - 12) / 28) * 100)) + '%';
    $('#bmOut').textContent = t('bm.ideal', { a: (18.5 * h * h).toFixed(1), b: (22.9 * h * h).toFixed(1) });
  });

  // =============== Discount ===============
  live('discount', () => {
    const P = val('dsP'), f = P * (1 - Math.min(100, val('dsD')) / 100) * (1 - Math.min(100, val('dsE')) / 100);
    $('#dsF').textContent = inr(f); $('#dsS').textContent = inr(P - f); $('#dsEff').textContent = (P ? ((P - f) / P) * 100 : 0).toFixed(2).replace(/\.?0+$/, '') + '%';
  });

  // =============== % change ===============
  live('pctchange', () => {
    const o = val('pcO'), n = val('pcN'), c = o ? ((n - o) / Math.abs(o)) * 100 : 0;
    $('#pcC').textContent = (c > 0 ? '+' : '') + c.toFixed(2) + '%';
    $('#pcOut').textContent = o ? `${t(c >= 0 ? 'pcg.up' : 'pcg.down')}: ${Math.abs(n - o).toLocaleString('en-IN')}` : '';
    $('#pcA').textContent = ((val('pcX') * val('pcY')) / 100).toLocaleString('en-IN', { maximumFractionDigits: 4 });
  });

  // =============== Unit converter ===============
  const UNITS = {
    len: [['km', 1000], ['m', 1], ['cm', 0.01], ['mm', 0.001], ['inch', 0.0254], ['ft', 0.3048], ['yard', 0.9144], ['mile', 1609.344]],
    wt: [['tonne', 1000], ['quintal', 100, 'un.quintal'], ['kg', 1], ['g', 0.001], ['mg', 1e-6], ['lb', 0.45359237], ['oz', 0.028349523125], ['tola', 0.0116638, 'un.tola']],
    temp: [['°C'], ['°F'], ['K']],
    vol: [['L', 1], ['mL', 0.001], ['m³', 1000], ['gallon (US)', 3.785411784], ['gallon (UK)', 4.54609]],
  };
  const uname = (u) => (u[2] ? `${t(u[2])} (${u[0]})` : u[0]);
  const toC = (v, u) => (u === '°F' ? ((v - 32) * 5) / 9 : u === 'K' ? v - 273.15 : v), fromC = (c, u) => (u === '°F' ? (c * 9) / 5 + 32 : u === 'K' ? c + 273.15 : c);
  const fmtNum = (x) => (Math.abs(x) >= 1e9 || (Math.abs(x) < 1e-4 && x !== 0) ? x.toExponential(4) : (+x.toPrecision(8)).toLocaleString('en-IN', { maximumFractionDigits: 6 }));
  let unType = '';
  live('units', () => {
    const ty = $('#unT').value, list = UNITS[ty];
    if (ty !== unType || !$('#unF').options.length) { unType = ty; $('#unF').innerHTML = list.map((u, i) => `<option value="${i}">${esc(uname(u))}</option>`).join(''); $('#unF').value = ty === 'len' ? 1 : ty === 'wt' ? 2 : 0; }
    else [...$('#unF').options].forEach((o, i) => (o.textContent = uname(list[i])));
    const from = list[$('#unF').value], v = val('unV');
    $('#unList').innerHTML = list.map((u, i) => {
      const x = ty === 'temp' ? fromC(toC(v, from[0]), u[0]) : (v * from[1]) / u[1];
      return `<li class="${i === +$('#unF').value ? 'cur' : ''}"><span>${esc(uname(u))}</span><b data-u="${esc(u[0])}">${fmtNum(x)}</b></li>`;
    }).join('');
  });

  // =============== IFSC / PIN lookup ===============
  const lsMode = () => (activeTab('lsTabs') === 0 ? 'ifsc' : 'pin');
  tabbed('lsTabs', () => { const p = lsMode() === 'pin'; $('#lsQ').value = ''; $('#lsQ').maxLength = p ? 6 : 11; $('#lsQ').placeholder = p ? '411001' : 'SBIN0001234'; $('#lsQ').inputMode = p ? 'numeric' : 'text'; $('#lsOut').innerHTML = ''; });
  $('#lsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = lsMode(), q = $('#lsQ').value.trim().toUpperCase(), out = $('#lsOut');
    if (type === 'ifsc' ? !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(q) : !/^[1-9]\d{5}$/.test(q)) { out.innerHTML = `<div class="err">${t(type === 'ifsc' ? 'ls.bad' : 'ls.badpin')}</div>`; return; }
    out.innerHTML = `<div class="calc-out">${t('tp.working')}</div>`; $('#lsGo').disabled = true;
    try {
      const r = await fetch(`/api/lookup?type=${type}&q=${encodeURIComponent(q)}`), j = await r.json().catch(() => ({}));
      if (!j.ok) { out.innerHTML = `<div class="err">${t(r.status === 404 ? 'ls.nf' : r.status === 400 ? (type === 'ifsc' ? 'ls.bad' : 'ls.badpin') : 'ls.err')}</div>`; return; }
      if (type === 'ifsc') {
        const d = j.data, rows = [['ls.bank', d.bank], ['IFSC', d.ifsc], ['ls.branch', d.branch], ['ls.addr', d.address], ['ls.city', d.city], ['ls.dist', d.district], ['ls.state', d.state], ['MICR', d.micr], ['ls.contact', d.contact]];
        out.innerHTML = `<table class="calc-tbl kv" id="lsRes">${rows.filter((r2) => r2[1]).map(([k, v]) => `<tr><th>${esc(k.includes('.') ? t(k) : k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
          <div class="chips">${['UPI', 'NEFT', 'RTGS', 'IMPS'].map((k) => `<span class="chip ${d[k.toLowerCase()] ? 'on' : ''}">${d[k.toLowerCase()] ? '✓' : '✗'} ${k}</span>`).join('')}</div>`;
      } else {
        out.innerHTML = `<ul class="flist" id="lsRes">${j.data.offices.map((o) => `<li><span class="nm">${esc(o.name)} <small>(${esc(o.type)}, ${esc(o.delivery)})</small><br><small>${esc([o.block, o.district, o.state].filter(Boolean).join(', '))}</small></span></li>`).join('')}</ul>`;
      }
    } catch (err) { out.innerHTML = `<div class="err">${t('ls.err')}</div>`; }
    finally { $('#lsGo').disabled = false; }
  });
  $('#lsQ').addEventListener('input', (e) => { if (lsMode() === 'pin') e.target.value = e.target.value.replace(/\D/g, ''); else e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  // =============== Password generator ===============
  const SETS = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', '!@#$%^&*()-_=+[]{};:,.?'];
  const EASY_BAD = /[0O1lI|]/g;
  const rnd = (n) => { const lim = 4294967296 - (4294967296 % n), a = new Uint32Array(1); let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim); return x % n; }; // unbiased
  function pwGen() {
    const easy = $('#pwEasy').checked, sets = $$('.pw-sets input').filter((c) => c.checked).map((c) => SETS[c.dataset.set].replace(easy ? EASY_BAD : /$^/, ''));
    $$('.pw-sets .chip').forEach((c) => c.classList.toggle('on', c.querySelector('input').checked));
    if (!sets.length) { $('#pwOut').value = ''; return; }
    const len = +$('#pwL').value, pool = sets.join(''), chars = sets.map((s) => s[rnd(s.length)]); // one of each chosen set
    while (chars.length < len) chars.push(pool[rnd(pool.length)]);
    for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    $('#pwOut').value = chars.join(''); $('#pwLV').textContent = len;
    const bits = len * Math.log2(pool.length), lvl = bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
    $('#pwBar').style.width = lvl * 25 + '%'; $('#pwBar').className = 'lv' + lvl; $('#pwStr').textContent = `${t('pw.s' + lvl)} · ${Math.round(bits)} bits`;
  }
  ['pwL', 'pwEasy'].forEach((id) => $('#' + id).addEventListener('input', pwGen)); $('.pw-sets').addEventListener('change', pwGen);
  $('#pwNew').addEventListener('click', pwGen); $('#pwCopy').addEventListener('click', () => $('#pwOut').value && copy($('#pwOut').value));
  document.addEventListener('langchange', pwGen);

  // =============== Case converter ===============
  const CASES = {
    upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(),
    title: (s) => s.toLowerCase().replace(/(^|[\s\-("'])([a-z])/g, (m, a, b) => a + b.toUpperCase()),
    sent: (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-z])/g, (m, a, b) => a + b.toUpperCase()),
  };
  $('[data-tool="casecv"]').addEventListener('click', (e) => { const b = e.target.closest('[data-cc]'); if (b) $('#ccT').value = CASES[b.dataset.cc]($('#ccT').value); });
  $('#ccCopy').addEventListener('click', () => $('#ccT').value && copy($('#ccT').value));

  // =============== Remove duplicate lines ===============
  $('#ddGo').addEventListener('click', () => {
    const lines = $('#ddIn').value.split(/\r?\n/), seen = new Set(), out = [];
    for (let ln of lines) {
      if ($('#ddTrim').checked) ln = ln.trim();
      if ($('#ddEmpty').checked && !ln.trim()) continue;
      const k = $('#ddCi').checked ? ln.toLowerCase() : ln; if (seen.has(k)) continue; seen.add(k); out.push(ln);
    }
    if ($('#ddSort').checked) out.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    const total = lines.filter((l) => !$('#ddEmpty').checked || l.trim()).length;
    $('#ddOut').value = out.join('\n'); $('#ddRes').textContent = t('dd.res', { a: total, b: out.length, c: total - out.length });
  });
  $('#ddCopy').addEventListener('click', () => $('#ddOut').value && copy($('#ddOut').value));

  // =============== WhatsApp link ===============
  function wl() {
    let n = $('#wlN').value.replace(/\D/g, ''); if (n.length === 12 && n.startsWith('91')) n = n.slice(2);
    const ok = /^[6-9]\d{9}$/.test(n), msg = $('#wlM').value.trim();
    if (!ok) { $('#wlOut').value = ''; $('#wlOpen').removeAttribute('href'); $('#wlDl').hidden = true; $('#wlQr').innerHTML = $('#wlN').value ? `<span class="err">${t('wl.bad')}</span>` : ''; return; }
    const link = `https://wa.me/91${n}${msg ? '?text=' + encodeURIComponent(msg) : ''}`;
    $('#wlOut').value = link; $('#wlOpen').href = link;
    const c = qrCanvas(link, 5); $('#wlQr').innerHTML = ''; $('#wlQr').append(c);
    c.toBlob((b) => b && setDl($('#wlDl'), b, `whatsapp-${n}-qr.png`), 'image/png');
  }
  ['wlN', 'wlM'].forEach((id) => $('#' + id).addEventListener('input', wl)); document.addEventListener('langchange', wl);
  $('#wlCopy').addEventListener('click', () => $('#wlOut').value && copy($('#wlOut').value));

  // =============== UPI QR with amount ===============
  const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/;
  function uq() {
    const id = $('#uqId').value.trim(), name = $('#uqName').value.trim() || 'UPI', amt = val('uqAmt'), noteTxt = $('#uqNote').value.trim();
    if (!UPI_RE.test(id)) { $('#uqDl').hidden = true; $('#uqOut').innerHTML = id ? `<span class="err">${t('uq.bad')}</span>` : ''; return; }
    const link = `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(name)}${amt > 0 ? '&am=' + amt.toFixed(2) : ''}&cu=INR${noteTxt ? '&tn=' + encodeURIComponent(noteTxt) : ''}`;
    // printable card: name, amount, QR, UPI ID (canvas text is language-neutral apart from the "scan" line)
    const qr = qrCanvas(link, 8, 2), W = Math.max(520, qr.width + 80), H = qr.width + 290, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#0A2463'; x.fillRect(0, 0, W, 10); x.textAlign = 'center';
    x.font = '700 30px Mukta, "Nirmala UI", Arial, sans-serif'; x.fillText(name.slice(0, 32), W / 2, 60);
    x.fillStyle = '#FF6A00'; x.font = '800 44px Mukta, Arial, sans-serif'; x.fillText(amt > 0 ? '₹ ' + amt.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '', W / 2, 115);
    x.drawImage(qr, (W - qr.width) / 2, 140);
    x.fillStyle = '#333'; x.font = '600 22px Mukta, "Nirmala UI", Arial, sans-serif'; x.fillText(t('uq.scan'), W / 2, qr.width + 185);
    x.fillStyle = '#666'; x.font = '20px Arial, sans-serif'; x.fillText(id, W / 2, qr.width + 220); if (noteTxt) x.fillText(noteTxt.slice(0, 40), W / 2, qr.width + 250);
    $('#uqPrev').innerHTML = ''; $('#uqPrev').append(c); $('#uqOut').innerHTML = `<code class="upi-link" id="uqLink">${esc(link)}</code>`;
    c.toBlob((b) => b && setDl($('#uqDl'), b, `upi-qr${amt > 0 ? '-' + amt : ''}.png`), 'image/png');
  }
  ['uqId', 'uqName', 'uqAmt', 'uqNote'].forEach((id) => $('#' + id).addEventListener('input', uq)); document.addEventListener('langchange', uq);

  // first render once the admin config is loaded
  cfgReady.then(() => { ba(); iv(); tx(); sl(); pp(); st(); pwGen(); });
})();
