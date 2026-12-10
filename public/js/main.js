// ===== VY E-Services : website logic =====
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wa = (text) => `https://wa.me/${VY.whatsapp}?text=${encodeURIComponent(text)}`;

  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- Services list (defaults; replaced by Admin > Services when the API responds) ----------
  let SERVICES = [
    { key: 'bharti', icon: 'ti-briefcase', c: '#FF7A00,#FF4D00' },
    { key: 'pan', icon: 'ti-id', c: '#163C8C,#0A2463' },
    { key: 'udyam', icon: 'ti-building-factory-2', c: '#12A150,#0B7A3B' },
    { key: 'admission', icon: 'ti-school', c: '#6D4AFF,#4A2BD6' },
    { key: 'project', icon: 'ti-chart-bar', c: '#FF7A00,#E85D00' },
    { key: 'dl', icon: 'ti-car', c: '#1E6BFF,#0A4BD6' },
    { key: 'pf', icon: 'ti-users', c: '#FF8A3D,#F26A00' },
    { key: 'dsc', icon: 'ti-signature', c: '#5B3FD9,#3E25B0' },
    { key: 'website', icon: 'ti-code', c: '#0E9F6E,#047857' },
    { key: 'recharge', icon: 'ti-device-mobile', c: '#2563EB,#1D4ED8' },
    { key: 'other', icon: 'ti-dots', c: '#FF7A00,#FF4D00' },
  ];
  // Tool counts always come from the TOOLS list
  ['#stTools', '#twNum'].forEach((id) => { const el = document.querySelector(id); if (el) el.dataset.count = TOOLS.length; });
  const svcName = (s) => (s.name_mr ? pick(s, 'name') : t('svc.' + s.key));
  const svcDesc = (s) => (s.desc_mr ? pick(s, 'desc') : '');

  // ---------- Site data from the admin panel (settings, services, FAQs, reviews) ----------
  let SITE = null;
  async function loadSite() {
    try {
      const r = await fetch('/api/site'); if (!r.ok) throw 0;
      SITE = await r.json(); if (!SITE.ok) throw 0;
    } catch (e) { SITE = null; return; }
    const st = SITE.settings || {};
    if (st.phone) VY.phone = st.phone; if (st.whatsapp) VY.whatsapp = st.whatsapp; if (st.email) VY.email = st.email;
    if (st.work_start !== '' && st.work_end !== '' && st.work_start != null) VY.workHours = { start: +st.work_start, end: +st.work_end };
    if (SITE.services && SITE.services.length) SERVICES = SITE.services.map((x) => ({ ...x, c: x.color || '#FF7A00,#FF4D00', icon: x.icon || 'ti-file-text' }));
    renderAll();
  }
  const announce = () => (SITE && SITE.settings ? (SITE.settings['announce_' + getLang()] || SITE.settings.announce_mr || '').trim() : '');

  // ---------- Contact links ----------
  function setupContact() {
    const hello = () => wa(t('wa.hello'));
    ['#heroWa', '#waFloat', '#cWa', '#heroBub', '#popWa'].forEach((id) => { const el = $(id); if (el) el.href = hello(); });
    $('#webWa').href = wa(t('wa.web'));
    $('#cCall').href = 'tel:+91' + VY.phone; $('#cPhone').textContent = VY.phone;
    $('#cWaNum').textContent = VY.phone;
    $('#cMail').href = 'mailto:' + VY.email; $('#cEmail').textContent = VY.email;
    $('#yr').textContent = new Date().getFullYear();
  }

  function onlineStatus() {
    const h = new Date().getHours();
    const on = h >= VY.workHours.start && h < VY.workHours.end;
    const el = $('#onlineDot'); el.classList.toggle('on', on);
    el.querySelector('span').textContent = t(on ? 'online' : 'offline');
  }

  // ---------- Font size (A+) ----------
  const SIZES = [16, 18, 20];
  function applyFont(i) { document.documentElement.style.setProperty('--fs', SIZES[i] + 'px'); }
  let fontIdx = +(localStorage.getItem('vy_fs') || 0) % SIZES.length; applyFont(fontIdx);
  $('#fontBtn').addEventListener('click', () => { fontIdx = (fontIdx + 1) % SIZES.length; localStorage.setItem('vy_fs', fontIdx); applyFont(fontIdx); });

  // Disable blur on low-end phones (performance)
  if ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) document.body.classList.add('lite');

  // ---------- Endless marquee rows (services + reviews) ----------
  // Items are repeated until a row has at least `min` cards, then the whole set is doubled so
  // translateX(-50%) loops seamlessly. Repeated copies get the "dup" flag (hidden from screen readers
  // and hidden when the visitor prefers reduced motion).
  function splitRows(list, rows) { const out = Array.from({ length: rows }, () => []); list.forEach((x, i) => out[i % rows].push(x)); return out; }
  // echo = this row only repeats items already shown in another row (hidden from screen readers / keyboard)
  function mqRow(list, build, { min = 8, rev = false, sec = 4, echo = false } = {}) {
    let set = list.slice(); while (set.length < min) set = set.concat(list);
    const half = (dupAll) => set.map((x, i) => build(x, echo || dupAll || i >= list.length)).join('');
    return `<div class="mrow${rev ? ' rev' : ''}${echo ? ' echo' : ''}"${echo ? ' aria-hidden="true"' : ''}><div class="mtrack" style="--d:${Math.round(set.length * sec)}s">${half(false)}${half(true)}</div></div>`;
  }

  // ---------- Render services ----------
  const svcFee = (s) => (s.service_charge != null && s.service_charge > 0 ? esc(t('svc.fee', { n: Math.round(s.service_charge) })) : '');
  const svcCard = (s, dup) => `
      <button class="sv2${dup ? ' dup' : ''}" data-svc="${esc(s.key)}"${dup ? ' aria-hidden="true" tabindex="-1"' : ''} style="--gc:${esc(String(s.c).split(',')[0])}">
        <span class="ic" style="background:linear-gradient(135deg,${esc(s.c)})"><i class="ti ${esc(s.icon)}"></i></span>
        <i class="ti ti-arrow-up-right go"></i>
        <b>${esc(svcName(s))}</b>
        ${svcDesc(s) ? `<span class="d">${esc(svcDesc(s))}</span>` : ''}
        <span class="f">${svcFee(s) ? `<em>${svcFee(s)}</em>` : '<span></span>'}<small><i class="ti ti-brand-whatsapp"></i>WhatsApp</small></span>
      </button>`;
  function renderServices() {
    const q = ($('#q').value || '').trim().toLowerCase();
    const grid = $('#svcGrid'), stage = $('#svcStage');
    if (q) {
      // While searching: a plain grid of the matching services (no motion)
      const list = SERVICES.filter((s) => (svcName(s) + ' ' + svcDesc(s)).toLowerCase().includes(q) || s.key.includes(q));
      stage.hidden = true; grid.hidden = false;
      grid.innerHTML = list.map((s) => `
      <button class="svc glass tilt spot" data-svc="${esc(s.key)}">
        <span class="ic" style="background:linear-gradient(135deg,${esc(s.c)})"><i class="ti ${esc(s.icon)}"></i></span>
        <b>${esc(svcName(s))}</b>
        ${svcDesc(s) ? `<span class="svc-d">${esc(svcDesc(s))}</span>` : ''}
        <span class="svc-f">${svcFee(s) ? `<em>${svcFee(s)}</em>` : ''}<small><i class="ti ti-brand-whatsapp"></i>WhatsApp</small></span>
      </button>`).join('');
      return;
    }
    grid.hidden = true; stage.hidden = false;
    const st = $('#stSvc'); if (st) { st.dataset.count = SERVICES.length; if (st.textContent !== '0') st.textContent = SERVICES.length + '+'; }
    // Always 3 rows (fewer only if there are 1-2 services). With many services each row gets its own share;
    // with fewer, every row shows the whole list starting at a different service, so no card repeats inside one view.
    const n = SERVICES.length, rows = Math.min(3, n), per = Math.ceil(n / rows);
    // Each row also gets a different order (normal / reversed / every k-th), so two rows never line up
    // the same cards side by side while they pass each other.
    const split = per >= 7;
    const rot = (l, k) => l.slice(k % l.length).concat(l.slice(0, k % l.length));
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const stride = (l) => { for (let k = 2; k < l.length - 1; k++) if (gcd(k, l.length) === 1) return l.map((_, i) => l[(i * k) % l.length]); return l.slice().reverse(); };
    const rowLists = split ? splitRows(SERVICES, rows)
      : [SERVICES, rot(SERVICES.slice().reverse(), per), rot(stride(SERVICES), per * 2)].slice(0, rows);
    $('#svcRows').innerHTML = rowLists.map((r, i) => mqRow(r, svcCard, { min: 8, rev: i % 2 === 1, sec: [4.2, 4.8, 4.5][i], echo: !split && i > 0 })).join('');
  }
  $('#services').addEventListener('click', (e) => {
    const b = e.target.closest('[data-svc]'); if (!b) return;
    const sv = SERVICES.find((x) => x.key === b.dataset.svc);
    if (sv && svcDocsOf(sv).length) return openSvcDocs(sv);
    window.open(wa(t('wa.service', { s: sv ? svcName(sv) : b.dataset.svc })), '_blank', 'noopener');
  });

  // ---------- Service document checklist: tick what you have, send the list on WhatsApp ----------
  const svcDocsOf = (s) => (s.docs_mr ? pick(s, 'docs') : '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  let SD = null;
  function sdLink() {
    const docs = svcDocsOf(SD), have = $$('#sdList input').filter((c) => c.checked).map((c) => +c.dataset.i);
    let msg = t('wa.service', { s: svcName(SD) });
    if (have.length) msg += `\n\n✅ ${t('wa.have')}\n` + have.map((i) => '• ' + docs[i]).join('\n');
    const miss = docs.filter((_, i) => !have.includes(i));
    if (miss.length && have.length) msg += `\n\n❌ ${t('wa.missing')}\n` + miss.map((d) => '• ' + d).join('\n');
    $('#sdSend').href = wa(msg);
  }
  function openSvcDocs(sv) {
    SD = sv; $('#sdTitle').textContent = svcName(sv);
    $('#sdIc').style.background = `linear-gradient(135deg,${sv.c})`; $('#sdIc').innerHTML = `<i class="ti ${esc(sv.icon)}"></i>`;
    $('#sdList').innerHTML = svcDocsOf(sv).map((d, i) => `<li><label><input type="checkbox" data-i="${i}"><span>${esc(d)}</span></label></li>`).join('');
    sdLink(); $('#svcDocs').classList.add('open');
  }
  const closeSd = () => $('#svcDocs').classList.remove('open');
  $('#sdList').addEventListener('change', sdLink);
  $('#sdX').addEventListener('click', closeSd); $('#sdSend').addEventListener('click', () => setTimeout(closeSd, 300));
  $('#svcDocs').addEventListener('click', (e) => { if (e.target.id === 'svcDocs') closeSd(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSd(); });
  document.addEventListener('langchange', () => { if (SD && $('#svcDocs').classList.contains('open')) openSvcDocs(SD); });

  // ---------- Call-back request ----------
  function fillCbServices() {
    const sel = $('#cbSvc'), cur = sel.selectedIndex;
    sel.innerHTML = `<option value="">${esc(t('cb.service'))}</option>` + SERVICES.map((s) => `<option>${esc(svcName(s))}</option>`).join('') + `<option>${esc(t('cb.any'))}</option>`;
    if (cur > 0) sel.selectedIndex = cur;
  }
  $('#cbMobile').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  $('#cbForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#cbName').value.trim(), mobile = $('#cbMobile').value.trim(), out = $('#cbResult');
    if (name.length < 2 || !/^[6-9]\d{9}$/.test(mobile)) { out.innerHTML = `<div class="err">${t('cb.errIn')}</div>`; return; }
    $('#cbSend').disabled = true;
    try {
      const r = await fetch('/api/callback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, mobile, service: $('#cbSvc').value, message: $('#cbMsg').value.trim(), lang: getLang() }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error);
      out.innerHTML = `<div class="ok-msg"><i class="ti ti-circle-check"></i> ${t('cb.ok')}</div>`; $('#cbForm').reset();
    } catch (err) { out.innerHTML = `<div class="err">${t(err.message === 'too_many' ? 'cb.errMany' : err.message === 'links_not_allowed' ? 'cb.errLink' : err.message === 'invalid' ? 'cb.errIn' : 'cb.err')}</div>`; }
    finally { $('#cbSend').disabled = false; }
  });

  // Touch: holding a finger on a row pauses it (mouse hover already pauses via CSS)
  document.addEventListener('pointerdown', (e) => {
    const r = e.target.closest('.mrow'); if (!r || e.pointerType === 'mouse') return;
    clearTimeout(r._t); r.classList.add('hold');
  });
  const release = () => $$('.mrow.hold').forEach((r) => { clearTimeout(r._t); r._t = setTimeout(() => r.classList.remove('hold'), 1500); });
  document.addEventListener('pointerup', release); document.addEventListener('pointercancel', release);

  // Soft light that follows the mouse over the dark/glass stages
  $$('.svc-stage, .rv-stage').forEach((st) => st.addEventListener('pointermove', (e) => {
    const b = st.getBoundingClientRect();
    st.style.setProperty('--sx', e.clientX - b.left + 'px'); st.style.setProperty('--sy', e.clientY - b.top + 'px');
  }));

  // ---------- Recruitments ----------
  let BH = [], CAT = 'all', LOADED = false, LIVE = [];
  const todayMid = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  function daysLeft(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    return Math.round((new Date(y, m - 1, d) - todayMid()) / 86400000);
  }
  function fmtDate(dateStr) {
    if (!dateStr) return '—';
    const [y, m, d] = dateStr.split('-').map(Number);
    const loc = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' }[getLang()];
    try { return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(new Date(y, m - 1, d)); }
    catch (e) { return `${d}/${m}/${y}`; }
  }
  function badge(n) {
    if (n === null) return '';
    if (n < 0) return `<span class="cd over">${t('bh.expired')}</span>`;
    if (n === 0) return `<span class="cd hot">${t('bh.today')}</span>`;
    if (n <= 3) return `<span class="cd hot">${t('bh.lastdays', { n })}</span>`;
    return `<span class="cd">${t('bh.daysleft', { n })}</span>`;
  }
  const docsOf = (r) => pick(r, 'docs').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

  function card(r) {
    const n = daysLeft(r.last_date), over = n !== null && n < 0;
    const title = pick(r, 'title'), docs = docsOf(r);
    return `
    <article class="bh-card glass tilt spot ${over ? 'expired' : ''}" id="bh-${r.id}" data-id="${r.id}">
      <div class="bh-head">
        <div class="row"><span class="cat">${esc(t('cat.' + (r.category || 'bharti')))}</span>${badge(n)}</div>
        <h3>${r.url ? `<a href="${esc(r.url)}${getLang() === 'mr' ? '' : '?lang=' + getLang()}">${esc(title)}</a>` : esc(title)}</h3>${r.subtitle ? `<div class="subt">${esc(r.subtitle)}</div>` : ''}
      </div>
      ${r.image ? `<img class="bh-thumb" src="${esc(r.image)}" alt="${esc(title)}" loading="lazy" data-zoom>` : ''}
      <div class="bh-body">
        <div class="bh-meta ${r.posts ? '' : 'one'}">
          ${r.posts ? `<div><small>${t('bh.posts')}</small><b>${esc(r.posts)}</b></div>` : ''}
          <div class="date"><small>${t('bh.lastdate')}</small><b>${esc(fmtDate(r.last_date))}</b></div>
        </div>
        ${r.fee_note ? `<div class="fee"><i class="ti ti-receipt-rupee"></i> ${esc(r.fee_note)}</div>` : ''}
        ${docs.length ? `<details class="docs"><summary><span>${t('bh.docs')} (${docs.length})</span><i class="ti ti-chevron-down"></i></summary>
          <div class="hint">${t('bh.docs.hint')}</div>
          <ul>${docs.map((d, i) => `<li><label><input type="checkbox" data-doc="${i}"><span>${esc(d)}</span></label></li>`).join('')}</ul></details>` : ''}
        <div class="bh-actions">
          <button class="btn btn-wa btn-sm" data-apply><i class="ti ti-brand-whatsapp"></i>${over ? t('bh.ask') : t('bh.apply')}</button>
          ${r.official_link ? `<a class="btn btn-ghost btn-sm" href="${esc(r.official_link)}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i>${t('bh.official')}</a>` : ''}
          <button class="btn btn-ghost btn-sm" data-share style="flex:0"><i class="ti ti-share"></i></button>
        </div>
      </div>
    </article>`;
  }

  function renderBharti() {
    if (!LOADED) return;
    const q = ($('#q').value || '').trim().toLowerCase();
    const list = BH.filter((r) => (CAT === 'all' || r.category === CAT) &&
      (!q || [r.title_mr, r.title_hi, r.title_en, r.subtitle].join(' ').toLowerCase().includes(q)));
    $('#bhGrid').innerHTML = list.length ? list.map(card).join('') : `<div class="empty glass">${t('bh.empty')}</div>`;

    // Ticker: only open recruitments
    const live = BH.filter((r) => { const n = daysLeft(r.last_date); return n === null || n >= 0; });
    const tk = $('#ticker'), ann = announce();
    if (live.length || ann) {
      tk.hidden = false;
      const items = (ann ? `<span>📢 ${esc(ann)}</span>` : '') + live.map((r) => `<a href="#bh-${r.id}">🔴 ${esc(pick(r, 'title'))}${r.last_date ? ' · ' + t('bh.lastdate') + ': ' + esc(fmtDate(r.last_date)) : ''}</a>`).join('');
      $('#tickerMove').innerHTML = items + items;
    } else {
      tk.hidden = true;
    }
    LIVE = live;
    // Hero badge: recruitment with the nearest last date
    const pb = $('#pbNewT'), pd = $('#pbNewD');
    if (pb) {
      if (live.length) {
        const r = live[0], n = daysLeft(r.last_date);
        pb.removeAttribute('data-i18n'); pb.textContent = pick(r, 'title');
        pd.hidden = n === null; if (n !== null) pd.textContent = n === 0 ? t('pb.today') : t('pb.left', { n });
        $('#pbNew').href = '#bh-' + r.id;
      } else { pb.textContent = t('pb.none'); pd.hidden = true; $('#pbNew').href = '#bharti'; }
    }
  }

  async function loadBharti() {
    try {
      const r = await fetch('/api/bharti');
      if (!r.ok) throw 0;
      BH = (await r.json()).items || [];
    } catch (e) {
      try { BH = await (await fetch('data/bharti.json')).json(); } catch (e2) { BH = []; }
    }
    LOADED = true;
    renderBharti();
    if (location.hash.startsWith('#bh-')) document.querySelector(location.hash)?.scrollIntoView();
  }

  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    CAT = b.dataset.cat; $$('#filters button').forEach((x) => x.classList.toggle('active', x === b)); renderBharti();
  });

  $('#bhGrid').addEventListener('click', async (e) => {
    const cardEl = e.target.closest('.bh-card'); if (!cardEl) return;
    const r = BH.find((x) => String(x.id) === cardEl.dataset.id); if (!r) return;
    if (e.target.closest('[data-zoom]')) { const lb = $('#lightbox'); lb.querySelector('img').src = r.image; lb.classList.add('open'); return; }
    if (e.target.closest('[data-apply]')) {
      const docs = docsOf(r), checked = $$('input[data-doc]', cardEl).filter((c) => c.checked).map((c) => +c.dataset.doc);
      let msg = t('wa.apply', { s: pick(r, 'title') });
      if (checked.length) {
        msg += `\n\n✅ ${t('wa.have')}\n` + checked.map((i) => '• ' + docs[i]).join('\n');
        const miss = docs.filter((_, i) => !checked.includes(i));
        if (miss.length) msg += `\n\n❌ ${t('wa.missing')}\n` + miss.map((d) => '• ' + d).join('\n');
      }
      window.open(wa(msg), '_blank', 'noopener');
      return;
    }
    if (e.target.closest('[data-share]')) {
      const url = location.origin + location.pathname + '#bh-' + r.id;
      if (navigator.share) { try { await navigator.share({ title: pick(r, 'title'), url }); } catch (err) {} }
      else { try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch (err) {} }
    }
  });
  $('#lightbox').addEventListener('click', () => $('#lightbox').classList.remove('open'));

  // ---------- Search ----------
  $('#q').addEventListener('input', () => { renderBharti(); renderServices(); });

  // ---------- Status check ----------
  $('#stMobile').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  $('#statusForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const receipt = $('#stReceipt').value.trim().toUpperCase(), mobile = $('#stMobile').value.trim();
    const out = $('#stResult');
    if (!receipt || mobile.length !== 10) { out.innerHTML = `<div class="err">${t('status.err')}</div>`; return; }
    out.innerHTML = `<div style="color:var(--muted)">${t('bh.loading')}</div>`;
    try {
      const r = await fetch(`/api/status?receipt=${encodeURIComponent(receipt)}&mobile=${mobile}`);
      const j = await r.json();
      if (!j.ok) throw 0;
      const it = j.item, steps = ['received', 'in_progress', 'done'], idx = steps.indexOf(it.work_status);
      out.innerHTML = `
        <div style="font-weight:700;color:var(--navy)">${esc(it.service_name)} <span style="color:var(--muted);font-weight:500">· ${esc(it.receipt_no)}</span></div>
        <div class="track-line">${steps.map((s, i) => `${i ? `<div class="bar ${i <= idx ? 'on' : ''}"></div>` : ''}<div class="st ${i <= idx ? 'on' : ''}">${t('work.' + s)}</div>`).join('')}</div>
        <div style="font-weight:600;color:${it.pay_status === 'paid' ? 'var(--green)' : 'var(--amber)'}">${t('pay.' + it.pay_status)}</div>`;
    } catch (err) { out.innerHTML = `<div class="err">${t('status.notfound')}</div>`; }
  });

  // ---------- Reveal on scroll + tabbar active ----------
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
  $$('.reveal').forEach((el) => io.observe(el));
  const secs = ['home', 'bharti', 'services', 'tools', 'status', 'about', 'contact'].map((id) => document.getElementById(id));
  const so = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) $$('#tabbar a, .nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach((s) => s && so.observe(s));

  // ---------- Hero animation frames (scroll-driven) ----------
  function setupFrames() {
    const F = VY.frames; if (!F || !F.count) return;
    const cv = $('#frameCanvas'), ctx = cv.getContext('2d');
    const mobile = matchMedia('(max-width: 640px)').matches;
    const step = mobile && F.count > 60 ? 2 : 1; // half the frames on mobile (performance)
    const imgs = [];
    for (let i = 1; i <= F.count; i += step) { const im = new Image(); im.src = F.path(i); imgs.push(im); }
    const draw = (i) => { const im = imgs[i]; if (im && im.complete && im.naturalWidth) { cv.width = im.naturalWidth; cv.height = im.naturalHeight; ctx.drawImage(im, 0, 0); } };
    imgs[0].onload = () => { cv.style.display = 'block'; $$('#heroArt > :not(canvas)').forEach((e) => (e.style.display = 'none')); draw(0); };
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 1.2)));
        draw(Math.min(imgs.length - 1, Math.floor(p * imgs.length))); ticking = false;
      });
    }, { passive: true });
  }


  // ===================== v2: animations =====================
  // ---------- Rotating words (pill) ----------
  let rotI = 0, rotT;
  function startRot() {
    clearInterval(rotT);
    const words = t('hero.rot').split('|'), el = $('#rot');
    const show = () => { el.textContent = words[rotI % words.length]; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); rotI++; };
    show(); rotT = setInterval(show, 2200);
  }

  // ---------- Count-up numbers ----------
  const co = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return; co.unobserve(en.target);
    const el = en.target, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1400;
    // data-count is read every frame so a number updated from the admin data (e.g. services) still lands right
    const step = (now) => { const p = Math.min(1, (now - t0) / dur), v = Math.round(+el.dataset.count * (1 - Math.pow(1 - p, 3))); el.textContent = v + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .5 });
  $$('[data-count]').forEach((el) => co.observe(el));

  // ---------- Marquee + home tools ----------
  function renderMarquee() {
    const fill = (id, html) => { const el = $(id); if (el) el.innerHTML = html + html; };
    fill('#mq1', SERVICES.map((s) => `<span class="mi"><i class="ti ${esc(s.icon)}"></i>${esc(svcName(s))}</span>`).join(''));
    fill('#mq2', TOOLS.map((x) => `<a class="mi tool" href="tools.html#${x.id}"><i class="ti ${x.icon}"></i>${esc(t('tl.' + x.id))}</a>`).join(''));
    const rating = SITE && SITE.rating && SITE.rating.count ? `<span class="mi star">★ ${SITE.rating.avg} · ${esc(t('rv.count', { n: SITE.rating.count }))}</span>` : '';
    const ann = announce() ? `<span class="mi ann">📢 ${esc(announce())}</span>` : '';
    const quotes = (SITE && SITE.reviews ? SITE.reviews.filter((r) => r.comment).slice(0, 6) : []).map((r) => `<span class="mi quote">“${esc(r.comment.slice(0, 70))}${r.comment.length > 70 ? '…' : ''}” <b>– ${esc(r.name)}</b></span>`).join('');
    fill('#mq3', ann + rating + ['mq.t1', 'mq.t2', 'mq.t3', 'mq.t4', 'mq.t5', 'mq.t6'].map((k) => `<span class="mi trust"><i class="ti ti-circle-check"></i>${esc(t(k, { n: TOOLS.length }))}</span>`).join('') + quotes);
  }

  // ---------- Reviews + FAQ (from the admin panel) ----------
  function renderReviews() {
    const rows = $('#rvRows'); if (!rows) return;
    const list = SITE && SITE.reviews ? SITE.reviews : [], rt = SITE && SITE.rating ? SITE.rating : { count: 0 };
    $('#rvAvg').textContent = rt.count ? rt.avg : '–';
    $('#rvCount').textContent = rt.count ? t('rv.count', { n: rt.count }) : '';
    const full = Math.round(rt.avg || 0); $('#rvStars').innerHTML = '★'.repeat(full) + `<i>${'★'.repeat(5 - full)}</i>`;
    // Rating breakdown bars (5★ … 1★)
    const dist = rt.dist || {}, tot = rt.count || 0;
    $('#rvBars').innerHTML = [5, 4, 3, 2, 1].map((s) => { const n = +dist[s] || 0;
      return `<div class="rv-bar"><span>${s}★</span><span class="tr"><i style="--w:${tot ? Math.round((n / tot) * 100) : 0}%"></i></span><b>${n}</b></div>`; }).join('');
    const g = SITE && SITE.settings ? SITE.settings.google_review_link : '';
    const gl = $('#rvGoogle'); gl.hidden = !/^https?:\/\//i.test(g || ''); if (!gl.hidden) gl.href = g;
    // Cards: 0 = invite, 1-2 = still cards, 3-7 = one moving row, 8+ = two rows in opposite directions
    const cards = list.map((r) => ({ ...r, toolLabel: r.tool && I18N.mr['tl.' + r.tool] ? t('tl.' + r.tool) : r.tool }));
    const stage = $('#rvStage'); stage.classList.toggle('few', cards.length < 3);
    if (!cards.length) rows.innerHTML = `<div class="rv-empty"><span class="rv-e-ic"><i class="ti ti-message-star"></i></span><b>${esc(t('rv.empty'))}</b><button class="btn btn-primary btn-sm" data-rv-open><i class="ti ti-star"></i>${esc(t('rv.give'))}</button></div>`;
    else if (cards.length < 3) rows.innerHTML = `<div class="rv-static">${cards.map((c) => VYReview.card(c)).join('')}</div>`;
    else rows.innerHTML = splitRows(cards, cards.length >= 8 ? 2 : 1).map((r, i) => mqRow(r, VYReview.card, { min: 6, rev: i % 2 === 1, sec: i % 2 ? 7.5 : 7 })).join('');
  }
  // Animate the rating bars once the review block scrolls into view
  const barIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('go'); barIO.unobserve(en.target); } }), { threshold: .3 });
  barIO.observe($('#rvBars'));
  function renderFaqs() {
    if (!SITE || !SITE.faqs || !SITE.faqs.length) return;
    $('#faqBox').innerHTML = SITE.faqs.map((f) => `<details><summary>${esc(pick(f, 'q'))}</summary><p>${esc(pick(f, 'a'))}</p></details>`).join('');
  }
  function openSiteReview() {
    VYReview.open({ tool: '', onDone: (r) => {
      if (r.status !== 'approved') return;
      SITE = SITE || { reviews: [], rating: { count: 0, avg: 0 } };
      SITE.reviews = [{ ...r, created_at: new Date().toISOString() }, ...(SITE.reviews || [])];
      const c = SITE.rating.count || 0, dist = { ...(SITE.rating.dist || {}) };
      dist[r.rating] = (+dist[r.rating] || 0) + 1;
      SITE.rating = { count: c + 1, avg: Math.round((((SITE.rating.avg || 0) * c + r.rating) / (c + 1)) * 10) / 10, dist };
      renderReviews(); renderMarquee();
    } });
  }
  $('#rvOpen').addEventListener('click', openSiteReview);
  $('#rvRows').addEventListener('click', (e) => { if (e.target.closest('[data-rv-open]')) openSiteReview(); });
  function renderAll() { fillCbServices(); setupContact(); onlineStatus(); renderServices(); renderBharti(); renderMarquee(); renderReviews(); renderFaqs(); }

  // ---------- Tool wall: every tool in moving, tilted columns + category highlight ----------
  const TW_CATS = { all: 'ti-apps', photo: 'ti-photo', pdf: 'ti-file-type-pdf', calc: 'ti-calculator', text: 'ti-keyboard' };
  const twNarrow = matchMedia('(max-width: 640px)');
  let twCat = 'all', twUser = false, twTimer = null, twSeen = false;
  function setTwCat(c) {
    twCat = c; $('#twTilt').dataset.cat = c;
    $$('#twCats button').forEach((b) => { const on = b.dataset.twc === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  function renderTools() {
    const n = TOOLS.length;
    $$('.tw-cta-t').forEach((el) => { el.textContent = t('tw.cta', { n }); });
    $('#twPop').innerHTML = ['resize', 'photosheet', 'merge'].map((id) => { const x = TOOLS.find((y) => y.id === id);
      return x ? `<a href="tools.html#${id}"><i class="ti ${x.icon}"></i>${esc(t('tl.' + id))}</a>` : ''; }).join('');
    $('#twCats').innerHTML = Object.keys(TW_CATS).map((c) => `<button type="button" data-twc="${c}" aria-pressed="false">
      <i class="ti ${TW_CATS[c]}"></i>${esc(t('tw.c.' + c))}<em>${c === 'all' ? n : TOOLS.filter((x) => x.cat === c).length}</em></button>`).join('');
    const tile = (x, dup) => `<a class="tw-t${dup ? ' dup' : ''}" data-cat="${x.cat}" href="tools.html#${x.id}"${dup ? ' aria-hidden="true" tabindex="-1"' : ''}>
        <span class="ic" style="background:linear-gradient(135deg,${x.c})"><i class="ti ${x.icon}"></i></span>
        <span class="tx"><b>${esc(t('tl.' + x.id))}</b><small>${esc(t('tl.' + x.id + '.d'))}</small></span></a>`;
    // Each column holds its tools twice so translateY(-50%) loops without a jump
    $('#twTilt').innerHTML = splitRows(TOOLS, twNarrow.matches ? 2 : 3).map((col, i) =>
      `<div class="tw-col${i % 2 ? ' up' : ''}" style="--d:${Math.round(col.length * 4.5 + i * 4)}s">${col.map((x) => tile(x, false)).join('')}${col.map((x) => tile(x, true)).join('')}</div>`).join('');
    setTwCat(twCat);
  }
  twNarrow.addEventListener('change', renderTools);

  // While the wall is on screen, step through the categories on its own until the visitor picks one
  const TW_ORDER = ['all', 'photo', 'pdf', 'calc', 'text'];
  function twTick() {
    clearTimeout(twTimer); if (twUser || !twSeen) return;
    twTimer = setTimeout(() => { setTwCat(TW_ORDER[(TW_ORDER.indexOf(twCat) + 1) % TW_ORDER.length]); twTick(); }, twCat === 'all' ? 3600 : 2400);
  }
  new IntersectionObserver(([en]) => { twSeen = en.isIntersecting; twTick(); }, { threshold: .35 }).observe($('#toolWall'));
  const twPick = (e) => { const b = e.target.closest('[data-twc]'); if (!b) return; twUser = true; clearTimeout(twTimer); setTwCat(b.dataset.twc); };
  $('#twCats').addEventListener('click', twPick);
  $('#twCats').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') twPick(e); });

  // Mouse: the tilted wall leans a little towards the pointer
  $('#twWall').addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--tx', ((e.clientX - b.left) / b.width - .5).toFixed(3));
    e.currentTarget.style.setProperty('--ty', ((e.clientY - b.top) / b.height - .5).toFixed(3));
  });
  $('#twWall').addEventListener('pointerleave', (e) => { e.currentTarget.style.setProperty('--tx', 0); e.currentTarget.style.setProperty('--ty', 0); });

  // ---------- Hero parallax: layers move at different speeds with the mouse ----------
  const art = $('#heroArt'), layers = $$('#heroArt [data-depth]');
  function parallax(e) {
    const r = art.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
    const y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
    layers.forEach((el) => { const d = +el.dataset.depth * 0.45; el.style.translate = `${(-x * d).toFixed(1)}px ${(-y * d).toFixed(1)}px`; });
  }

  // ---------- 3D tilt + spotlight (mouse only) ----------
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let last = null;
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest('.tilt');
      if (last && last !== el) { last.style.transform = ''; }
      last = el;
      const g = $('#glow'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      parallax(e);
      if (!el) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-4px)`;
      el.style.setProperty('--mx', x * 100 + '%'); el.style.setProperty('--my', y * 100 + '%');
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (last) last.style.transform = ''; });
  }

  // ---------- Scroll progress + back to top ----------
  const prog = $('#progress'), top = $('#toTop'), ring = $('#topRing');
  let sTick = false;
  addEventListener('scroll', () => {
    if (sTick) return; sTick = true;
    requestAnimationFrame(() => {
      const h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? scrollY / h : 0;
      prog.style.transform = `scaleX(${p})`; ring.style.strokeDashoffset = 138 - 138 * p;
      top.classList.toggle('show', scrollY > innerHeight * 0.8); sTick = false;
    });
  }, { passive: true });
  top.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  // ---------- Preloader ----------
  const t0 = Date.now();
  function hidePre() { const pl = $('#preloader'); if (!pl || pl.classList.contains('done')) return; setTimeout(() => { pl.classList.add('done'); document.body.classList.add('ready'); setTimeout(popup, 2600); }, Math.max(0, 600 - (Date.now() - t0))); }
  addEventListener('load', hidePre); setTimeout(hidePre, 2500);

  // ---------- Welcome popup (once per session) ----------
  const wel = $('#welcome');
  function popup() {
    try { if (sessionStorage.getItem('vy_pop')) return; sessionStorage.setItem('vy_pop', '1'); } catch (e) {}
    if (location.hash && location.hash !== '#home') return;
    if (SITE && SITE.settings && SITE.settings.popup_on === '0') return;
    fillPopup(); wel.classList.add('open');
    const m = wel.querySelector('.modal'), cols = ['#FF7A00', '#FFD21F', '#163C8C', '#12A150', '#FF4D00'];
    for (let i = 0; i < 16; i++) { const sp = document.createElement('i'); sp.className = 'sparkle'; sp.style.left = Math.random() * 100 + '%'; sp.style.top = '-10px'; sp.style.background = cols[i % cols.length]; sp.style.animationDelay = Math.random() * 2.5 + 's'; m.prepend(sp); }
  }
  function fillPopup() {
    const lt = $('#popLatest');
    if (LIVE.length) {
      const r = LIVE[0]; lt.hidden = false;
      $('#popLatestT').textContent = pick(r, 'title');
      const n = daysLeft(r.last_date);
      $('#popLatestD').textContent = r.last_date ? `${t('bh.lastdate')}: ${fmtDate(r.last_date)}${n !== null && n >= 0 ? ' · ' + (n === 0 ? t('bh.today') : t('bh.daysleft', { n })) : ''}` : '';
      lt.onclick = () => { closePop(); setTimeout(() => document.getElementById('bh-' + r.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); };
    } else lt.hidden = true;
  }
  function closePop() { wel.classList.remove('open'); }
  $('#popX').addEventListener('click', closePop); $('#popLater').addEventListener('click', closePop); $('#popSee').addEventListener('click', closePop);
  wel.addEventListener('click', (e) => { if (e.target === wel) closePop(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });

  // ---------- Language ----------
  $$('[data-lang-btn]').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.langBtn)));
  document.addEventListener('langchange', () => { document.body.classList.add('lang-fade'); setTimeout(() => document.body.classList.remove('lang-fade'), 220); renderAll(); renderTools(); startRot(); if (wel.classList.contains('open')) fillPopup(); });

  // ?review=1 opens the review form directly (link sent to customers on WhatsApp)
  if (new URLSearchParams(location.search).has('review')) {
    try { sessionStorage.setItem('vy_pop', '1'); } catch (e) {}
    setTimeout(() => { document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }); $('#rvOpen').click(); }, 1800);
  }
  applyLang();
  if (!$('#twTilt').children.length) renderTools();
  loadSite();
  loadBharti();
  setupFrames();
  setInterval(onlineStatus, 60000);
})();
