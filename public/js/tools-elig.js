// ===== "Am I eligible?" : matches the visitor's details with open recruitments and schemes (computed in the browser) =====
(function () {
  const { $, esc, todayISO } = VYT;
  const host = $('#moreTools');
  const L = () => getLang();
  const lbl = (o) => (o && (o[L()] || o.mr)) || '';
  const opt = (v, key) => `<option value="${v}" data-i18n="${key}"></option>`;
  const field = (inner, key, id) => `<div class="field"><label for="${id}" data-i18n="${key}"></label>${inner}</div>`;

  host.insertAdjacentHTML('beforeend', `<section class="tool glass" data-tool="elig" hidden>
    <div>
      <h2><span class="ic"></span><span data-i18n="tl.elig"></span></h2><p class="lead" data-i18n="el.sub"></p>
      <div class="two">${field('<input class="input" id="elDob" type="date">', 'age.dob', 'elDob')}${field('<select class="input" id="elCat"></select>', 'ba.cat', 'elCat')}</div>
      <div class="two">${field(`<select class="input" id="elQual">${[0, 1, 2, 3, 4, 5].map((q) => opt(q, 'el.q' + q)).join('')}</select>`, 'el.qual', 'elQual')}
        ${field(`<select class="input" id="elGen">${opt('f', 'el.gf')}${opt('m', 'el.gm')}${opt('o', 'el.go')}</select>`, 'el.gender', 'elGen')}</div>
      ${field('<input class="input" id="elInc" type="number" inputmode="numeric" min="0" step="1000">', 'el.income', 'elInc')}
      <p class="note" data-i18n="el.note"></p>
    </div>
    <div><div class="calc-out el-out" id="elOut"></div></div>
  </section>`);

  let DATA = null, CFG = null, loading = null;
  function load() {
    if (loading) return loading;
    loading = Promise.all([
      fetch('/api/bharti').then((r) => r.json()),
      fetch('/api/posts?kind=yojana').then((r) => r.json()),
      fetch('/api/calc-config').then((r) => r.json()).catch(() => null),
    ]).then(([b, y, c]) => {
      DATA = { jobs: (b && b.items) || [], schemes: (y && y.items) || [] }; CFG = c && c.ok ? c : null;
      fillCats(); run();
    }).catch(() => { loading = null; $('#elOut').innerHTML = `<p class="err">${t('el.offline')}</p>`; });
    return loading;
  }
  function fillCats() {
    const sel = $('#elCat'), cur = sel.selectedIndex, list = (CFG && CFG.age) || [{ y: 0, mr: 'खुला', hi: 'सामान्य', en: 'Open' }];
    sel.innerHTML = list.map((r, i) => `<option value="${i}">${esc(lbl(r))}${r.y ? ' (+' + r.y + ')' : ''}</option>`).join('');
    sel.selectedIndex = Math.max(0, cur);
  }
  function ageOn(dob, on) {
    const [y1, m1, d1] = dob.split('-').map(Number), [y2, m2, d2] = on.split('-').map(Number);
    return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
  }

  function run() {
    const out = $('#elOut');
    if (!DATA) { out.innerHTML = `<p class="muted">…</p>`; return; }
    const dob = $('#elDob').value;
    if (!dob) { out.innerHTML = `<p class="muted">${t('el.need')}</p>`; return; }
    const today = todayISO(), age = ageOn(dob, today), q = +$('#elQual').value, g = $('#elGen').value, inc = parseFloat($('#elInc').value);
    const relax = CFG && CFG.age[$('#elCat').value] ? +CFG.age[$('#elCat').value].y || 0 : 0;
    const genderOk = (need) => !need || need === 'all' || need === g;
    const gName = (need) => t(need === 'f' ? 'el.gf' : 'el.gm');

    const yes = [], no = [], unknown = [];
    for (const j of DATA.jobs) {
      if (j.last_date && j.last_date < today) continue; // only open recruitments
      const has = j.el_min != null || j.el_max != null || j.el_qual || (j.el_gender && j.el_gender !== 'all');
      if (!has) { unknown.push([j, '']); continue; }
      const why = [];
      if (j.el_min != null && age < j.el_min) why.push(t('el.ryoung', { a: j.el_min }));
      if (j.el_max != null && age > j.el_max + relax) why.push(t('el.rold', { b: j.el_max + relax }));
      if (j.el_qual && q < j.el_qual) why.push(t('el.rqual', { q: t('el.q' + j.el_qual) }));
      if (!genderOk(j.el_gender)) why.push(t('el.rgender', { g: gName(j.el_gender) }));
      (why.length ? no : yes).push([j, why.join(' · ')]);
    }
    const sYes = [], sNo = [];
    for (const s of DATA.schemes) {
      const why = [];
      if (s.min_age != null && age < s.min_age) why.push(t('el.ryoung', { a: s.min_age }));
      if (s.max_age != null && age > s.max_age) why.push(t('el.rold', { b: s.max_age }));
      if (!genderOk(s.gender)) why.push(t('el.rgender', { g: gName(s.gender) }));
      if (s.max_income != null && Number.isFinite(inc) && inc > s.max_income) why.push(t('el.rinc', { n: Number(s.max_income).toLocaleString('en-IN') }));
      (why.length ? sNo : sYes).push([s, why.join(' · ')]);
    }
    const item = ([r, why]) => `<li><a href="${esc(r.url)}">${esc(pick(r, 'title'))}</a>${r.last_date ? ` <small>· ${esc(r.last_date.split('-').reverse().join('/'))}</small>` : ''}${why ? `<small class="why">${esc(why)}</small>` : ''}</li>`;
    const block = (cls, key, list, open = true) => list.length ? `<details class="el-grp ${cls}" ${open ? 'open' : ''}><summary>${t(key, { n: list.length })}</summary><ul>${list.map(item).join('')}</ul></details>` : '';
    out.innerHTML = `<div class="el-age">${t('el.age', { n: age })}${relax ? ` · ${t('el.relax', { n: relax })}` : ''}</div>` +
      (yes.length + sYes.length ? '' : `<p class="muted">${t('el.none')}</p>`) +
      block('good', 'el.jobs', yes) + block('good', 'el.schemes', sYes) + block('', 'el.unknown', unknown, false) + block('bad', 'el.not', [...no, ...sNo], false);
  }

  const sec = $('[data-tool="elig"]');
  sec.addEventListener('input', () => (DATA ? run() : load()));
  sec.addEventListener('change', () => (DATA ? run() : load()));
  document.addEventListener('langchange', () => { if (DATA) { fillCats(); run(); } });
  document.addEventListener('toolopen', (e) => { if (e.detail === 'elig') load(); });
  if (location.hash === '#elig') load();
})();
