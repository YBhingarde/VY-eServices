// ===== VY Admin Panel =====
window.VYA = window.VYA || { pages: {}, role: 'admin' };
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dmy = (s) => (s ? s.split('-').reverse().join('/') : '');
  const WORK = { received: 'मिळाले', in_progress: 'काम सुरू', done: 'पूर्ण' };
  const PAY = { paid: 'पूर्ण', partial: 'अर्धवट', pending: 'बाकी' };

  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }

  async function api(path, opt = {}) {
    const r = await fetch('/api/' + path, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined });
    if (r.status === 401 && path !== 'login') { showLogin(); throw new Error('unauthorized'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'server' }));
    if (!j.ok) throw new Error(j.error || 'error');
    return j;
  }

  // ---------- Login ----------
  function showLogin() { $('#app').hidden = true; $('#loginView').hidden = false; $('#pw').focus(); }
  async function boot() {
    try {
      const me = await api('admin/me'); VYA.role = me.role; VYA.user = me.user;
      document.body.classList.toggle('staff', me.role === 'staff');
      $('#whoName').textContent = me.role === 'staff' ? me.user : 'Yash Bhingarde'; $('#whoRole').textContent = me.role === 'staff' ? 'Staff' : 'Admin';
      $('#loginView').hidden = true; $('#app').hidden = false;
      if (me.role === 'admin') api('admin/settings').then((r) => applySettings(r.settings)).catch(() => {});
      go(location.hash.slice(1) || 'dash');
    }
    catch (e) { if (e.message !== 'unauthorized') { $('#loginErr').textContent = 'Server शी connect होत नाही (Functions / D1 setup तपासा).'; showLogin(); } }
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#loginErr').textContent = '';
    try { await api('login', { method: 'POST', body: { username: $('#un').value.trim(), password: $('#pw').value, code: $('#otp') ? $('#otp').value.trim() : '' } }); $('#pw').value = ''; boot(); }
    catch (err) { $('#loginErr').textContent = err.message === 'wrong_password' ? 'Username / Password चुकीचा आहे' : err.message === 'locked' ? 'खूप चुकीचे प्रयत्न झाले. 15 मिनिटांनी पुन्हा प्रयत्न करा.' : err.message === 'otp_required' ? (VYA.showOtp && VYA.showOtp(), '2FA code टाका (Authenticator app)') : err.message === 'wrong_otp' ? '2FA code चुकीचा आहे' : err.message === 'server_not_configured' ? 'ADMIN_PASSWORD / SESSION_SECRET सेट केलेले नाहीत' : 'Login झाले नाही'; }
  });
  $('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); });

  // ---------- Sidebar ----------
  const body = document.body, mobile = matchMedia('(max-width: 760px)'), tip = $('#sideTip');
  function hideTip() { tip.classList.remove('show'); }
  // Slide the active highlight to the selected menu item
  function moveInd() {
    const b = $('#sideNav button.active'), ind = $('#sideInd'); if (!b) return;
    ind.style.transform = `translateY(${b.offsetTop}px)`; ind.style.height = b.offsetHeight + 'px'; ind.style.opacity = 1;
  }
  function setMin(on, save) {
    body.classList.toggle('side-min', on);
    $('#sideTog').setAttribute('aria-expanded', String(!on));
    $('#sideTog').setAttribute('aria-label', on ? 'Menu मोठा करा' : 'Menu लहान करा');
    if (save) { try { localStorage.setItem('vy_side_min', on ? '1' : '0'); } catch (e) {} }
    hideTip();
  }
  let savedMin = null; try { savedMin = localStorage.getItem('vy_side_min'); } catch (e) {}
  setMin(savedMin ? savedMin === '1' : innerWidth < 1100, false);
  $('#sideTog').addEventListener('click', () => setMin(!body.classList.contains('side-min'), true));
  // Ctrl + B also folds the menu (desktop)
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !mobile.matches) { e.preventDefault(); $('#sideTog').click(); } });
  $('#side').addEventListener('transitionend', (e) => { if (e.propertyName === 'width') moveInd(); });
  addEventListener('resize', moveInd);

  // Mobile drawer
  const openSide = (on) => { body.classList.toggle('side-open', on); if (on) hideTip(); };
  $('#sideOpen').addEventListener('click', () => openSide(true));
  $('#sideDim').addEventListener('click', () => openSide(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') openSide(false); });
  mobile.addEventListener('change', () => { openSide(false); requestAnimationFrame(moveInd); });

  // Folded menu: show the item name in a small label on hover
  $('#side').addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el || !body.classList.contains('side-min') || mobile.matches) return hideTip();
    const r = el.getBoundingClientRect();
    tip.textContent = el.dataset.tip; tip.style.top = r.top + r.height / 2 + 'px'; tip.style.left = r.right + 14 + 'px'; tip.classList.add('show');
  });
  $('#side').addEventListener('pointerleave', hideTip);

  // Small count bubbles: unfinished work and reviews waiting for approval
  function setBadges(s) {
    const put = (id, n) => { const el = $(id); el.hidden = !n; el.textContent = n > 99 ? '99+' : n; };
    put('#bdgWork', +s.work_pending || 0); put('#bdgRv', +(s.reviews && s.reviews.pending) || 0);
    put('#bdgLeads', +s.leads_new || 0); put('#bdgRem', +s.reminders_due || 0); put('#bdgDues', +s.dues_count || 0);
  }
  const refreshBadges = () => api('admin/stats').then(setBadges).catch(() => {});

  // ---------- Pages ----------
  function go(page) {
    if (!$('#p-' + page)) page = 'dash';
    if (VYA.role === 'staff' && $('#p-' + page).hasAttribute('data-admin')) page = 'dash';
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'p-' + page));
    $$('[data-page]').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
    const cur = $(`#sideNav [data-page="${page}"] span`); $('#mTitle').textContent = cur ? cur.textContent : 'Admin';
    requestAnimationFrame(moveInd); openSide(false); if (page !== 'dash') refreshBadges();
    history.replaceState(null, '', '#' + page);
    scrollTo({ top: 0, behavior: 'smooth' });
    ({ dash: loadDash, bills: loadBills, bharti: loadBharti, services: loadServicesCMS, reviews: loadReviews, settings: loadSettings, bill: ensureServices })[page]?.();
    VYA.pages[page]?.();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-page],[data-go]'); if (b) { if (b.dataset.go === 'bill') resetBill(); go(b.dataset.page || b.dataset.go); } });
  // Shared helpers for the extra admin pages (admin2.js)
  Object.assign(VYA, { api, go, toast, esc, rs, dmy, today, WORK, PAY, refreshBadges, editBill: async (id) => { const j = await api('admin/bills/' + id); await ensureServices(); go('bill'); fillBill(j.item, j.payments); } });

  // ---------- Dashboard ----------
  async function loadDash() {
    try {
      const s = await api('admin/stats');
      setBadges(s);
      if (s.staff) { // staff: no money figures
        $('#tiles').innerHTML = `<div class="tile glass" data-go2="todo" style="cursor:pointer"><small><i class="ti ti-hourglass"></i>पूर्ण न झालेली कामे</small><b>${s.work_pending}</b></div>
          <div class="tile glass or" data-go2="leads" style="cursor:pointer"><small><i class="ti ti-phone-call"></i>नवीन Call-back</small><b>${s.leads_new}</b></div>
          <div class="tile glass rd" data-go2="reminders" style="cursor:pointer"><small><i class="ti ti-bell"></i>आजचे Reminders</small><b>${s.reminders_due}</b></div>`;
        $('#dashMoney').hidden = true; return;
      }
      $('#dashMoney').hidden = false;
      $('#tiles').innerHTML = `
        <div class="tile glass"><small><i class="ti ti-file-text"></i>आजची कामे</small><b>${s.today_stats.n}</b></div>
        <div class="tile glass gr"><small><i class="ti ti-coin-rupee"></i>आजची कमाई</small><b>${rs(s.today_stats.earn)}</b></div>
        <div class="tile glass or"><small><i class="ti ti-calendar"></i>या महिन्याची कमाई</small><b>${rs(s.month_stats.earn)}</b></div>
        <div class="tile glass"><small><i class="ti ti-files"></i>या महिन्याची कामे</small><b>${s.month_stats.n}</b></div>
        <div class="tile glass rd" data-go2="payments" style="cursor:pointer"><small><i class="ti ti-alert-circle"></i>बाकी पेमेंट</small><b>${rs(s.pending.due)}</b></div>
        <div class="tile glass" data-go2="todo" style="cursor:pointer"><small><i class="ti ti-hourglass"></i>पूर्ण न झालेली कामे</small><b>${s.work_pending}</b></div>
        <div class="tile glass or" data-go2="leads" style="cursor:pointer"><small><i class="ti ti-phone-call"></i>नवीन Call-back</small><b>${s.leads_new}</b></div>
        <div class="tile glass or" data-go2="reviews" style="cursor:pointer" data-admin><small><i class="ti ti-star"></i>Reviews ${s.reviews && s.reviews.pending ? `(${s.reviews.pending} pending)` : ''}</small><b>${s.reviews && s.reviews.avg ? s.reviews.avg + ' ★' : '–'} <span style="font-size:.9rem;color:var(--muted)">${s.reviews ? s.reviews.n : 0}</span></b></div>`;
      const days = []; const base = new Date(s.today);
      for (let i = 13; i >= 0; i--) { const d = new Date(base); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
      const map = Object.fromEntries(s.days.map((r) => [r.d, r.earn])), max = Math.max(1, ...days.map((d) => map[d] || 0));
      $('#bars').innerHTML = days.map((d) => `<div title="${dmy(d)}: ${rs(map[d] || 0)}"><small>${map[d] ? Math.round(map[d]) : ''}</small><span style="height:${((map[d] || 0) / max) * 100}%"></span>${d.slice(8)}</div>`).join('');
      $('#recentTbl').innerHTML = billRows(s.recent, true);
    } catch (e) {}
  }
  $('#tiles').addEventListener('click', (e) => { const t = e.target.closest('[data-go2]'); if (t) go(t.dataset.go2); });
  const exportLink = () => { const f = $('#exFrom').value, t = $('#exTo').value; $('#exportBtn').href = `/api/admin/export?from=${f}&to=${t}`; };
  $('#exFrom').addEventListener('change', exportLink); $('#exTo').addEventListener('change', exportLink); exportLink();

  // ---------- Services / price list ----------
  let SERVICES = [];
  async function ensureServices(force) {
    if (SERVICES.length && !force) return fillSvcSel();
    try { SERVICES = (await api('admin/services')).items; } catch (e) {}
    fillSvcSel();
  }
  function fillSvcSel() {
    const sel = $('#svcSel'), cur = sel.value;
    sel.innerHTML = '<option value="">— सेवा निवडा —</option>' + SERVICES.map((s) => `<option value="${esc(s.key)}">${esc(s.name_mr)}</option>`).join('');
    if (cur) sel.value = cur;
  }

  // ---------- Bill form ----------
  const F = $('#billForm');
  let EDIT_ID = null;
  const val = (n) => parseFloat(F.elements[n].value) || 0;
  function calc() {
    const g = val('govt_fee'), s = val('service_charge'), o = val('other_charge'), d = val('discount');
    const tot = Math.max(0, g + s + o - d), paid = Math.min(val('paid'), tot);
    $('#sGovt').textContent = rs(g); $('#sSvc').textContent = rs(s); $('#sOther').textContent = rs(o); $('#sDisc').textContent = '− ' + rs(d);
    $('#sTot').textContent = rs(tot); $('#sPaid').textContent = rs(paid); $('#sDue').textContent = rs(tot - paid);
    return tot;
  }
  F.addEventListener('input', calc);
  F.elements.mobile.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  $('#svcSel').addEventListener('change', (e) => {
    const s = SERVICES.find((x) => x.key === e.target.value); if (!s) return;
    F.elements.service_name.value = s.name_mr;
    F.elements.govt_fee.value = s.govt_fee || ''; F.elements.service_charge.value = s.service_charge || '';
    calc();
  });
  $('#fullPaid').addEventListener('click', () => { F.elements.paid.value = calc(); calc(); });
  function resetBill() {
    EDIT_ID = null; F.reset(); $('#payBox').hidden = true; lockBill(false); $('#custHint').innerHTML = ''; F.elements.bill_date.value = today(); $('#billTitle').textContent = 'नवीन बिल'; $('#billErr').textContent = ''; calc();
  }
  $('#resetBill').addEventListener('click', resetBill);
  function fillBill(b, payments) {
    EDIT_ID = b.id; $('#billTitle').textContent = 'बिल Edit: ' + b.receipt_no;
    ['customer_name', 'mobile', 'bill_date', 'address', 'service_key', 'service_name', 'ref_no', 'govt_fee', 'service_charge', 'other_charge', 'other_label', 'discount', 'paid', 'payment_mode', 'work_status', 'note', 'due_date']
      .forEach((k) => { if (F.elements[k]) F.elements[k].value = b[k] ?? ''; });
    calc(); lockBill(VYA.role === 'staff');
    if (payments && VYA.renderPayments) VYA.renderPayments(b, payments);
  }
  // Staff may only change work status, ref no., note and due date of a saved bill
  function lockBill(on) {
    [...F.elements].forEach((el) => { if (el.name && !['work_status', 'ref_no', 'note', 'due_date'].includes(el.name)) el.disabled = on; });
    $('#fullPaid').disabled = on;
  }
  F.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(F));
    if (EDIT_ID && VYA.role === 'staff') { ['customer_name', 'mobile', 'service_name'].forEach((k) => { data[k] = F.elements[k].value; }); }
    if (!data.customer_name.trim() || data.mobile.length !== 10 || !data.service_name.trim()) { $('#billErr').textContent = 'नाव, 10 अंकी मोबाईल आणि सेवेचे नाव आवश्यक आहे.'; return; }
    $('#billErr').textContent = ''; $('#saveBill').disabled = true;
    try {
      let id = EDIT_ID;
      if (EDIT_ID && VYA.role === 'staff') { const d2 = {}; ['work_status', 'ref_no', 'note', 'due_date'].forEach((k) => { d2[k] = F.elements[k].value; }); await api('admin/bills/' + EDIT_ID, { method: 'PUT', body: d2 }); }
      else if (EDIT_ID) await api('admin/bills/' + EDIT_ID, { method: 'PUT', body: data });
      else id = (await api('admin/bills', { method: 'POST', body: data })).id;
      toast('बिल save झाले ✅');
      window.open('receipt.html?id=' + id, '_blank');
      resetBill(); go('bills');
    } catch (err) { $('#billErr').textContent = 'Save झाले नाही: ' + err.message; }
    finally { $('#saveBill').disabled = false; }
  });

  // ---------- Bills list ----------
  let BILLS = [], OFF = 0;
  const LIM = 30;
  function billRows(items, short) {
    if (!items.length) return '<tr><td style="text-align:center;color:var(--muted);padding:24px">अजून एकही बिल नाही</td></tr>';
    return `<thead><tr><th>Receipt</th><th>दिनांक</th><th>ग्राहक</th><th>सेवा</th><th class="r">एकूण</th><th>पेमेंट</th><th>काम</th>${short ? '' : '<th></th>'}</tr></thead><tbody>` +
      items.map((b) => `<tr data-id="${b.id}">
        <td><a href="receipt.html?id=${b.id}" target="_blank" style="font-weight:700;color:var(--navy)">${esc(b.receipt_no)}</a></td>
        <td>${dmy(b.bill_date)}</td>
        <td>${esc(b.customer_name)}${b.mobile ? `<br><small style="color:var(--muted)">${esc(b.mobile)}</small>` : ''}</td>
        <td>${esc(b.service_name)}</td>
        <td class="r"><b>${rs(b.total)}</b></td>
        <td><span class="badge b-${b.pay_status}">${PAY[b.pay_status]}</span></td>
        <td>${short ? WORK[b.work_status] : `<select class="sel-status" data-work>${Object.entries(WORK).map(([k, v]) => `<option value="${k}" ${k === b.work_status ? 'selected' : ''}>${v}</option>`).join('')}</select>`}</td>
        ${short ? '' : `<td><div class="acts">
          <a href="receipt.html?id=${b.id}" target="_blank" title="पावती / Print"><i class="ti ti-printer"></i></a>
          <button data-wa title="पावती WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></button>
          <button data-wast title="कामाचा स्टेटस WhatsApp"><i class="ti ti-message-forward" style="color:#25D366"></i></button>
          <button data-edit title="Edit"><i class="ti ti-edit"></i></button>
          <button data-del class="del" title="Delete" data-admin><i class="ti ti-trash"></i></button></div></td>`}
      </tr>`).join('') + '</tbody>';
  }
  async function loadBills() {
    const p = new URLSearchParams({ q: $('#bq').value, work: $('#bWork').value, pay: $('#bPay').value, from: $('#bFrom').value, to: $('#bTo').value, limit: LIM, offset: OFF });
    try {
      const j = await api('admin/bills?' + p);
      BILLS = j.items; $('#billsTbl').innerHTML = billRows(BILLS);
      $('#bCount').textContent = `${j.total ? OFF + 1 : 0}–${OFF + BILLS.length} / ${j.total}`;
      $('#bPrev').disabled = OFF === 0; $('#bNext').disabled = OFF + LIM >= j.total;
    } catch (e) {}
  }
  let bt; ['bq', 'bWork', 'bPay', 'bFrom', 'bTo'].forEach((id) => $('#' + id).addEventListener('input', () => { clearTimeout(bt); bt = setTimeout(() => { OFF = 0; loadBills(); }, 300); }));
  $('#bPrev').addEventListener('click', () => { OFF = Math.max(0, OFF - LIM); loadBills(); });
  $('#bNext').addEventListener('click', () => { OFF += LIM; loadBills(); });
  $('#billsTbl').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-work]')) return;
    const b = BILLS.find((x) => x.id == e.target.closest('tr').dataset.id);
    try { await api('admin/bills/' + b.id, { method: 'PUT', body: { ...b, work_status: e.target.value } }); b.work_status = e.target.value; toast('स्टेटस बदलला ✅'); } catch (err) { toast('बदल झाला नाही'); }
  });
  $('#billsTbl').addEventListener('click', async (e) => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const b = BILLS.find((x) => x.id == tr.dataset.id); if (!b) return;
    if (e.target.closest('[data-edit]')) VYA.editBill(b.id);
    if (e.target.closest('[data-wa]')) window.open(`https://wa.me/91${b.mobile}?text=${encodeURIComponent(VYA.msg ? VYA.msg.receipt(b) : waBillText(b))}`, '_blank');
    if (e.target.closest('[data-wast]')) window.open(`https://wa.me/91${b.mobile}?text=${encodeURIComponent(VYA.msg.status(b))}`, '_blank');
    if (e.target.closest('[data-del]') && confirm(`${b.receipt_no} हे बिल कायमचे delete करायचे?`)) {
      try { await api('admin/bills/' + b.id, { method: 'DELETE' }); toast('Delete झाले'); loadBills(); } catch (err) {}
    }
  });
  function waBillText(b) {
    return `नमस्कार ${b.customer_name},\nVY E-Services ची पावती 🧾\n\nReceipt No: ${b.receipt_no}\nसेवा: ${b.service_name}${b.ref_no ? `\nApplication No: ${b.ref_no}` : ''}\nशासकीय फी: ${rs(b.govt_fee)}\nसेवा शुल्क: ${rs(b.service_charge)}${b.other_charge ? `\nइतर: ${rs(b.other_charge)}` : ''}${b.discount ? `\nसूट: − ${rs(b.discount)}` : ''}\nएकूण: ${rs(b.total)}\nभरले: ${rs(b.paid)}${b.total - b.paid > 0 ? `\nबाकी: ${rs(b.total - b.paid)}` : ' ✅'}\nकाम: ${WORK[b.work_status]}\n\nस्टेटस बघा: ${location.origin}/#status${b.work_status === 'done' ? `\n\n⭐ आमच्या सेवेबद्दल review द्या: ${location.origin}/?review=1` : ''}\nधन्यवाद 🙏`;
  }

  // ---------- Recruitment + Banner ----------
  const BF = $('#bhForm');
  let BHS = [], BH_EDIT = null, bnSize = 'square', bnLang = 'mr';
  const bhData = () => { const d = Object.fromEntries(new FormData(BF)); d.active = BF.elements.active.checked ? 1 : 0; return d; };
  let bnT; const redraw = () => { clearTimeout(bnT); bnT = setTimeout(() => drawBanner($('#bnCanvas'), bhData(), { size: bnSize, lang: bnLang }), 150); };
  BF.addEventListener('input', redraw);
  bnLogo.onload = redraw;
  const segPick = (id, cb) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$(id + ' button').forEach((x) => x.classList.toggle('active', x === b)); cb(b.dataset.v); redraw(); });
  segPick('#bnSize', (v) => (bnSize = v)); segPick('#bnLang', (v) => (bnLang = v));
  $('#bnDl').addEventListener('click', () => {
    const d = bhData(), a = document.createElement('a');
    a.download = `vy-${(d.title_en || d.title_mr || 'banner').replace(/[^\wऀ-ॿ]+/g, '-').slice(0, 40)}-${bnSize}.png`;
    a.href = $('#bnCanvas').toDataURL('image/png'); a.click();
  });
  $('#bnCap').addEventListener('click', async () => { try { await navigator.clipboard.writeText(bannerCaption(bhData(), bnLang)); toast('Caption copy झाले ✅'); } catch (e) { toast('Copy झाले नाही'); } });

  function clearBh() { BH_EDIT = null; BF.reset(); BF.elements.active.checked = true; $('#bhFormTitle').textContent = 'नवीन भरती'; $('#bhErr').textContent = ''; $('#bhImgPrev').hidden = true; redraw(); }
  $('#bhClear').addEventListener('click', clearBh);
  $('#bhNew').addEventListener('click', () => { clearBh(); BF.elements.title_mr.focus(); });
  async function loadBharti() {
    try { BHS = (await api('admin/bharti')).items; } catch (e) { return; }
    $('#bhList').innerHTML = BHS.length ? BHS.map((b) => `<div class="item" data-id="${b.id}">
        <label class="switch" title="Website वर दाखवा"><input type="checkbox" data-toggle ${b.active ? 'checked' : ''}><span></span></label>
        <div class="grow"><b>${esc(b.title_mr)}</b><small>${b.posts ? 'जागा ' + esc(b.posts) + ' · ' : ''}${b.last_date ? 'शेवटची तारीख ' + dmy(b.last_date) : ''}</small></div>
        <div class="acts"><a href="${esc(b.url || '')}" target="_blank" rel="noopener" title="Website page"><i class="ti ti-external-link"></i></a><button data-edit title="Edit / Banner"><i class="ti ti-edit"></i></button><button data-del class="del" title="Delete"><i class="ti ti-trash"></i></button></div>
      </div>`).join('') : '<div style="color:var(--muted)">अजून भरती नाही</div>';
    redraw();
  }
  $('#bhList').addEventListener('click', async (e) => {
    const it = e.target.closest('.item'); if (!it) return;
    const b = BHS.find((x) => x.id == it.dataset.id);
    if (e.target.closest('[data-edit]')) {
      BH_EDIT = b.id; $('#bhFormTitle').textContent = 'Edit: ' + b.title_mr;
      Object.keys(b).forEach((k) => { const el = BF.elements[k]; if (el && el.type !== 'checkbox') el.value = b[k] ?? ''; });
      BF.elements.active.checked = !!b.active; showBhImg(); redraw(); BF.scrollIntoView({ behavior: 'smooth' });
    }
    if (e.target.closest('[data-del]') && confirm('ही भरती delete करायची?')) { await api('admin/bharti/' + b.id, { method: 'DELETE' }); toast('Delete झाले'); loadBharti(); }
  });
  $('#bhList').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-toggle]')) return;
    const b = BHS.find((x) => x.id == e.target.closest('.item').dataset.id);
    await api('admin/bharti/' + b.id, { method: 'PUT', body: { ...b, active: e.target.checked ? 1 : 0 } });
    b.active = e.target.checked ? 1 : 0; toast(b.active ? 'Website वर दिसेल ✅' : 'Website वरून लपवले');
  });
  BF.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = bhData();
    if (!d.title_mr.trim()) { $('#bhErr').textContent = 'मराठी Title आवश्यक आहे.'; return; }
    try {
      if (BH_EDIT) await api('admin/bharti/' + BH_EDIT, { method: 'PUT', body: d });
      else BH_EDIT = (await api('admin/bharti', { method: 'POST', body: d })).id;
      $('#bhErr').textContent = ''; toast('Save झाले, website वर live ✅'); loadBharti();
    } catch (err) { $('#bhErr').textContent = 'Save झाले नाही: ' + err.message; }
  });

  // ---------- Services CMS (website cards + prices) ----------
  const ICONS = ['ti-briefcase', 'ti-id', 'ti-id-badge', 'ti-building-factory-2', 'ti-school', 'ti-chart-bar', 'ti-car', 'ti-users', 'ti-signature', 'ti-code',
    'ti-device-mobile', 'ti-dots', 'ti-file-text', 'ti-certificate', 'ti-license', 'ti-home', 'ti-cash', 'ti-building-bank', 'ti-receipt', 'ti-wallet',
    'ti-credit-card', 'ti-plane', 'ti-train', 'ti-bus', 'ti-ticket', 'ti-bolt', 'ti-droplet', 'ti-flame', 'ti-shield-check', 'ti-stethoscope',
    'ti-ambulance', 'ti-baby-carriage', 'ti-user-plus', 'ti-fingerprint', 'ti-printer', 'ti-photo', 'ti-scan', 'ti-world', 'ti-book', 'ti-pencil',
    'ti-gavel', 'ti-tractor', 'ti-plant', 'ti-map-pin', 'ti-calendar', 'ti-heart-handshake', 'ti-building-store', 'ti-truck', 'ti-gas-station', 'ti-star'];
  const COLORS = ['#FF7A00,#FF4D00', '#163C8C,#0A2463', '#12A150,#0B7A3B', '#6D4AFF,#4A2BD6', '#1E6BFF,#0A4BD6', '#E5484D,#B5121B',
    '#0E9F6E,#047857', '#5B3FD9,#3E25B0', '#F59E0B,#D97706', '#DB2777,#9D174D', '#0891B2,#0E7490', '#475569,#1E293B'];
  let SV = [];
  const grad = (c) => `linear-gradient(135deg,${(c || COLORS[0]).split(',').join(',')})`;
  function svcCard(s, i) {
    return `<div class="se glass ${s.show_web ? '' : 'off'}" data-i="${i}">
      <div class="ic" style="background:${grad(s.color)}"><i class="ti ${esc(s.icon || 'ti-file-text')}"></i></div>
      <div>
        <div class="fl">
          <label>नाव (मराठी) *<input data-k="name_mr" value="${esc(s.name_mr)}"></label>
          <label>हिंदी<input data-k="name_hi" value="${esc(s.name_hi)}"></label>
          <label>English<input data-k="name_en" value="${esc(s.name_en)}"></label>
          <label>छोटी माहिती (optional)<input data-k="desc_mr" value="${esc(s.desc_mr)}" placeholder="उदा. 7 दिवसात"></label>
          <label>माहिती हिंदी<input data-k="desc_hi" value="${esc(s.desc_hi)}"></label>
          <label>माहिती English<input data-k="desc_en" value="${esc(s.desc_en)}"></label>
          <label>शासकीय फी ₹<input data-k="govt_fee" type="number" min="0" value="${s.govt_fee ?? 0}"></label>
          <label>सेवा शुल्क ₹<input data-k="service_charge" type="number" min="0" value="${s.service_charge ?? 0}"></label>
          <label>Icon<select data-k="icon">${ICONS.map((ic) => `<option ${ic === s.icon ? 'selected' : ''}>${ic}</option>`).join('')}</select></label>
          <label>Key (बदलू नका)<input data-k="key" value="${esc(s.key)}"></label>
        </div>
        <details class="docs-ed"${s.docs_mr ? ' open' : ''}><summary><i class="ti ti-checklist"></i> लागणारी कागदपत्रे (website वर customer ✔ करून WhatsApp करतो)</summary>
          <div class="fl3"><label>मराठी (एका ओळीत एक)<textarea data-k="docs_mr" rows="4">${esc(s.docs_mr)}</textarea></label>
          <label>हिंदी<textarea data-k="docs_hi" rows="4">${esc(s.docs_hi)}</textarea></label>
          <label>English<textarea data-k="docs_en" rows="4">${esc(s.docs_en)}</textarea></label></div></details>
        <div class="row2">
          <div class="sw">${COLORS.map((c) => `<button type="button" data-color="${c}" class="${c === s.color ? 'on' : ''}" style="background:${grad(c)}" aria-label="colour"></button>`).join('')}</div>
          <label class="tog"><span class="switch"><input type="checkbox" data-k="show_web" ${s.show_web ? 'checked' : ''}><span></span></span>Website वर दाखवा</label>
          <label class="tog"><span class="switch"><input type="checkbox" data-k="show_price" ${s.show_price ? 'checked' : ''}><span></span></span>सेवा शुल्क दाखवा</label>
        </div>
      </div>
      <div class="side acts"><button data-mv="-1" title="वर"><i class="ti ti-arrow-up"></i></button><button data-mv="1" title="खाली"><i class="ti ti-arrow-down"></i></button><button class="del" data-rm title="काढा"><i class="ti ti-trash"></i></button></div>
    </div>`;
  }
  function renderSvc() { $('#svcList').innerHTML = SV.map(svcCard).join(''); }
  function readSvc() {
    $$('#svcList .se').forEach((el) => {
      const s = SV[+el.dataset.i];
      $$('[data-k]', el).forEach((inp) => { s[inp.dataset.k] = inp.type === 'checkbox' ? (inp.checked ? 1 : 0) : inp.value; });
    });
  }
  async function loadServicesCMS() {
    await ensureServices(true);
    SV = SERVICES.map((s) => ({ ...s, icon: s.icon || 'ti-file-text', color: s.color || COLORS[0], show_web: s.show_web ?? 1, show_price: s.show_price ?? 0 }));
    renderSvc();
  }
  $('#svcList').addEventListener('input', (e) => {
    const card = e.target.closest('.se'); if (!card) return;
    if (e.target.dataset.k === 'icon') card.querySelector('.ic i').className = 'ti ' + e.target.value;
    if (e.target.dataset.k === 'show_web') card.classList.toggle('off', !e.target.checked);
  });
  $('#svcList').addEventListener('click', (e) => {
    const card = e.target.closest('.se'); if (!card) return;
    const i = +card.dataset.i;
    const c = e.target.closest('[data-color]');
    if (c) { readSvc(); SV[i].color = c.dataset.color; renderSvc(); return; }
    const mv = e.target.closest('[data-mv]');
    if (mv) { readSvc(); const j = i + +mv.dataset.mv; if (j >= 0 && j < SV.length) { [SV[i], SV[j]] = [SV[j], SV[i]]; renderSvc(); } return; }
    if (e.target.closest('[data-rm]') && confirm(`"${SV[i].name_mr}" ही सेवा काढायची?`)) { readSvc(); SV.splice(i, 1); renderSvc(); }
  });
  $('#sAdd').addEventListener('click', () => {
    readSvc();
    SV.push({ key: 'svc' + Date.now().toString(36).slice(-5), name_mr: '', icon: 'ti-file-text', color: COLORS[SV.length % COLORS.length], show_web: 1, show_price: 0, govt_fee: 0, service_charge: 0 });
    renderSvc(); const last = $('#svcList .se:last-child'); last.scrollIntoView({ behavior: 'smooth', block: 'center' }); last.querySelector('input').focus();
  });
  $('#sAdd2').addEventListener('click', () => $('#sAdd').click());
  $('#sSave').addEventListener('click', async () => {
    readSvc();
    if (SV.some((s) => !String(s.name_mr || '').trim())) return toast('प्रत्येक सेवेला मराठी नाव हवे');
    try { await api('admin/services', { method: 'PUT', body: { items: SV } }); toast('सेवा save झाल्या, website वर live ✅'); loadServicesCMS(); } catch (e) { toast('Save झाले नाही'); }
  });

  // ---------- Settings ----------
  const SF = $('#stForm');
  function applySettings(st) {
    if (st.phone) VY.phone = st.phone; if (st.whatsapp) VY.whatsapp = st.whatsapp; if (st.email) VY.email = st.email;
    VY.upiId = st.upi_id || VY.upiId; VY.googleReviewLink = st.google_review_link || VY.googleReviewLink;
  }
  async function loadSettings() {
    try {
      const { settings } = await api('admin/settings');
      Object.entries(settings).forEach(([k, v]) => { const el = SF.elements[k]; if (!el) return; if (el.type === 'checkbox') el.checked = v === '1'; else el.value = v; });
      applySettings(settings);
    } catch (e) {}
    loadFaqs();
  }
  $('#stSave').addEventListener('click', async () => {
    const d = {};
    [...SF.elements].forEach((el) => { if (el.name) d[el.name] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value; });
    try { await api('admin/settings', { method: 'PUT', body: d }); toast('Settings save झाल्या ✅'); loadSettings(); } catch (e) { toast('Save झाले नाही'); }
  });

  // ---------- FAQ ----------
  let FQ = [];
  function fqCard(f, i) {
    return `<div class="fq" data-i="${i}"><div class="fl">
        <input data-k="q_mr" value="${esc(f.q_mr)}" placeholder="प्रश्न (मराठी) *">
        <textarea data-k="a_mr" placeholder="उत्तर (मराठी) *">${esc(f.a_mr)}</textarea>
        <details ${f.q_hi || f.q_en ? '' : ''}><summary>हिंदी / English (optional)</summary>
          <div class="fl" style="margin-top:6px">
            <input data-k="q_hi" value="${esc(f.q_hi)}" placeholder="प्रश्न (हिंदी)"><textarea data-k="a_hi" placeholder="उत्तर (हिंदी)">${esc(f.a_hi)}</textarea>
            <input data-k="q_en" value="${esc(f.q_en)}" placeholder="Question (English)"><textarea data-k="a_en" placeholder="Answer (English)">${esc(f.a_en)}</textarea>
          </div></details></div>
      <div class="acts" style="flex-direction:column"><button data-mv="-1"><i class="ti ti-arrow-up"></i></button><button data-mv="1"><i class="ti ti-arrow-down"></i></button><button class="del" data-rm><i class="ti ti-trash"></i></button></div></div>`;
  }
  const renderFq = () => { $('#fqList').innerHTML = FQ.length ? FQ.map(fqCard).join('') : '<div style="color:var(--muted)">अजून प्रश्न नाहीत</div>'; };
  const readFq = () => $$('#fqList .fq').forEach((el) => { const f = FQ[+el.dataset.i]; $$('[data-k]', el).forEach((inp) => (f[inp.dataset.k] = inp.value)); });
  async function loadFaqs() { try { FQ = (await api('admin/faqs')).items; renderFq(); } catch (e) {} }
  $('#fqList').addEventListener('click', (e) => {
    const card = e.target.closest('.fq'); if (!card) return; const i = +card.dataset.i;
    const mv = e.target.closest('[data-mv]');
    if (mv) { readFq(); const j = i + +mv.dataset.mv; if (j >= 0 && j < FQ.length) { [FQ[i], FQ[j]] = [FQ[j], FQ[i]]; renderFq(); } }
    if (e.target.closest('[data-rm]') && confirm('हा प्रश्न काढायचा?')) { readFq(); FQ.splice(i, 1); renderFq(); }
  });
  $('#fqAdd').addEventListener('click', () => { readFq(); FQ.push({ q_mr: '', a_mr: '' }); renderFq(); $('#fqList .fq:last-child input').focus(); });
  $('#fqSave').addEventListener('click', async () => {
    readFq();
    if (FQ.some((f) => !f.q_mr.trim() || !f.a_mr.trim())) return toast('प्रत्येक प्रश्नाला मराठी प्रश्न आणि उत्तर हवे');
    try { await api('admin/faqs', { method: 'PUT', body: { items: FQ } }); toast('FAQ save झाले ✅'); loadFaqs(); } catch (e) { toast('Save झाले नाही'); }
  });

  // ---------- Reviews ----------
  let RV = [];
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const RVS = { approved: 'Website वर', pending: 'Pending', hidden: 'लपवलेले' };
  async function loadReviews() {
    try { RV = (await api('admin/reviews')).items; } catch (e) { return; }
    const ok = RV.filter((r) => r.status === 'approved'), avg = ok.length ? (ok.reduce((a, r) => a + r.rating, 0) / ok.length).toFixed(1) : '–';
    $('#rvTiles').innerHTML = `<div class="tile glass or"><small><i class="ti ti-star"></i>सरासरी rating</small><b>${avg}</b></div>
      <div class="tile glass gr"><small><i class="ti ti-message-star"></i>Website वर</small><b>${ok.length}</b></div>
      <div class="tile glass rd"><small><i class="ti ti-hourglass"></i>Pending</small><b>${RV.filter((r) => r.status === 'pending').length}</b></div>`;
    renderRv();
  }
  function renderRv() {
    const f = $('#rvFilter').value, list = RV.filter((r) => !f || r.status === f);
    $('#rvList').innerHTML = list.length ? list.map((r) => `<div class="rv glass" data-id="${r.id}">
        <div><span class="st">${stars(r.rating)}</span> <b>${esc(r.name)}</b>
          ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}
          <small>${r.tool ? 'Tool: ' + esc(r.tool) + ' · ' : ''}${dmy(String(r.created_at).slice(0, 10))}</small></div>
        <div class="ctl"><select class="sel-status" data-st>${Object.entries(RVS).map(([k, v]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <div class="acts"><button class="del" data-rm title="Delete"><i class="ti ti-trash"></i></button></div></div>
      </div>`).join('') : '<div class="panel glass" style="color:var(--muted)">अजून reviews नाहीत</div>';
  }
  $('#rvFilter').addEventListener('change', renderRv);
  $('#rvList').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-st]')) return;
    const id = e.target.closest('.rv').dataset.id;
    try { await api('admin/reviews/' + id, { method: 'PUT', body: { status: e.target.value } }); toast('बदल झाला ✅'); loadReviews(); } catch (err) { toast('बदल झाला नाही'); }
  });
  $('#rvList').addEventListener('click', async (e) => {
    if (!e.target.closest('[data-rm]') || !confirm('हा review कायमचा delete करायचा?')) return;
    try { await api('admin/reviews/' + e.target.closest('.rv').dataset.id, { method: 'DELETE' }); toast('Delete झाले'); loadReviews(); } catch (err) {}
  });

  // ---------- Banner photo upload (compressed in the browser, stored in D1) ----------
  function showBhImg() { const v = BF.elements.image.value.trim(), im = $('#bhImgPrev'); im.hidden = !v; if (v) im.src = v.startsWith('/') || v.startsWith('http') ? v : '../' + v; }
  BF.elements.image.addEventListener('input', showBhImg);
  $('#bhImgFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || !f.type.startsWith('image/')) return;
    toast('Photo upload होत आहे…');
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(f); });
      let k = Math.min(1, 1200 / Math.max(img.width, img.height)), q = 0.82, data;
      for (let tries = 0; tries < 8; tries++) {
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        data = c.toDataURL('image/jpeg', q);
        if (data.length * 0.75 < 350 * 1024) break;
        q -= 0.08; if (q < 0.5) { q = 0.7; k *= 0.8; }
      }
      const r = await api('admin/media', { method: 'POST', body: { data } });
      BF.elements.image.value = r.url; showBhImg(); redraw(); toast('Photo upload झाला ✅ आता Save करा');
    } catch (err) { toast('Upload झाले नाही'); }
  });

  resetBill();
  boot();
})();
