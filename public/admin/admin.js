// ===== VY Admin Panel =====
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
    if (r.status === 401) { showLogin(); throw new Error('unauthorized'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'server' }));
    if (!j.ok) throw new Error(j.error || 'error');
    return j;
  }

  // ---------- Login ----------
  function showLogin() { $('#app').hidden = true; $('#loginView').hidden = false; $('#pw').focus(); }
  async function boot() {
    try { await api('admin/me'); $('#loginView').hidden = true; $('#app').hidden = false; go(location.hash.slice(1) || 'dash'); }
    catch (e) { if (e.message !== 'unauthorized') { $('#loginErr').textContent = 'Server शी connect होत नाही (Functions / D1 setup तपासा).'; showLogin(); } }
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#loginErr').textContent = '';
    try { await api('login', { method: 'POST', body: { password: $('#pw').value } }); $('#pw').value = ''; boot(); }
    catch (err) { $('#loginErr').textContent = err.message === 'wrong_password' ? 'Password चुकीचा आहे' : err.message === 'server_not_configured' ? 'ADMIN_PASSWORD / SESSION_SECRET सेट केलेले नाहीत' : 'Login झाले नाही'; }
  });
  $('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); });

  // ---------- Pages ----------
  function go(page) {
    if (!$('#p-' + page)) page = 'dash';
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'p-' + page));
    $$('[data-page]').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
    history.replaceState(null, '', '#' + page);
    scrollTo({ top: 0, behavior: 'smooth' });
    ({ dash: loadDash, bills: loadBills, bharti: loadBharti, prices: loadPrices, bill: ensureServices })[page]?.();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-page],[data-go]'); if (b) { if (b.dataset.go === 'bill') resetBill(); go(b.dataset.page || b.dataset.go); } });

  // ---------- Dashboard ----------
  async function loadDash() {
    try {
      const s = await api('admin/stats');
      $('#tiles').innerHTML = `
        <div class="tile glass"><small><i class="ti ti-file-text"></i>आजची कामे</small><b>${s.today_stats.n}</b></div>
        <div class="tile glass gr"><small><i class="ti ti-coin-rupee"></i>आजची कमाई</small><b>${rs(s.today_stats.earn)}</b></div>
        <div class="tile glass or"><small><i class="ti ti-calendar"></i>या महिन्याची कमाई</small><b>${rs(s.month_stats.earn)}</b></div>
        <div class="tile glass"><small><i class="ti ti-files"></i>या महिन्याची कामे</small><b>${s.month_stats.n}</b></div>
        <div class="tile glass rd"><small><i class="ti ti-alert-circle"></i>बाकी पेमेंट</small><b>${rs(s.pending.due)}</b></div>
        <div class="tile glass"><small><i class="ti ti-hourglass"></i>पूर्ण न झालेली कामे</small><b>${s.work_pending}</b></div>`;
      const days = []; const base = new Date(s.today);
      for (let i = 13; i >= 0; i--) { const d = new Date(base); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
      const map = Object.fromEntries(s.days.map((r) => [r.d, r.earn])), max = Math.max(1, ...days.map((d) => map[d] || 0));
      $('#bars').innerHTML = days.map((d) => `<div title="${dmy(d)}: ${rs(map[d] || 0)}"><small>${map[d] ? Math.round(map[d]) : ''}</small><span style="height:${((map[d] || 0) / max) * 100}%"></span>${d.slice(8)}</div>`).join('');
      $('#recentTbl').innerHTML = billRows(s.recent, true);
    } catch (e) {}
  }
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
    EDIT_ID = null; F.reset(); F.elements.bill_date.value = today(); $('#billTitle').textContent = 'नवीन बिल'; $('#billErr').textContent = ''; calc();
  }
  $('#resetBill').addEventListener('click', resetBill);
  function fillBill(b) {
    EDIT_ID = b.id; $('#billTitle').textContent = 'बिल Edit: ' + b.receipt_no;
    ['customer_name', 'mobile', 'bill_date', 'address', 'service_key', 'service_name', 'ref_no', 'govt_fee', 'service_charge', 'other_charge', 'other_label', 'discount', 'paid', 'payment_mode', 'work_status', 'note']
      .forEach((k) => { if (F.elements[k]) F.elements[k].value = b[k] ?? ''; });
    calc();
  }
  F.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(F));
    if (!data.customer_name.trim() || data.mobile.length !== 10 || !data.service_name.trim()) { $('#billErr').textContent = 'नाव, 10 अंकी मोबाईल आणि सेवेचे नाव आवश्यक आहे.'; return; }
    $('#billErr').textContent = ''; $('#saveBill').disabled = true;
    try {
      let id = EDIT_ID;
      if (EDIT_ID) await api('admin/bills/' + EDIT_ID, { method: 'PUT', body: data });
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
          <button data-wa title="WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></button>
          <button data-edit title="Edit"><i class="ti ti-edit"></i></button>
          <button data-del class="del" title="Delete"><i class="ti ti-trash"></i></button></div></td>`}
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
    if (e.target.closest('[data-edit]')) { await ensureServices(); fillBill(b); go('bill'); fillBill(b); }
    if (e.target.closest('[data-wa]')) window.open(`https://wa.me/91${b.mobile}?text=${encodeURIComponent(waBillText(b))}`, '_blank');
    if (e.target.closest('[data-del]') && confirm(`${b.receipt_no} हे बिल कायमचे delete करायचे?`)) {
      try { await api('admin/bills/' + b.id, { method: 'DELETE' }); toast('Delete झाले'); loadBills(); } catch (err) {}
    }
  });
  function waBillText(b) {
    return `नमस्कार ${b.customer_name},\nVY E-Services ची पावती 🧾\n\nReceipt No: ${b.receipt_no}\nसेवा: ${b.service_name}${b.ref_no ? `\nApplication No: ${b.ref_no}` : ''}\nशासकीय फी: ${rs(b.govt_fee)}\nसेवा शुल्क: ${rs(b.service_charge)}${b.other_charge ? `\nइतर: ${rs(b.other_charge)}` : ''}${b.discount ? `\nसूट: − ${rs(b.discount)}` : ''}\nएकूण: ${rs(b.total)}\nभरले: ${rs(b.paid)}${b.total - b.paid > 0 ? `\nबाकी: ${rs(b.total - b.paid)}` : ' ✅'}\nकाम: ${WORK[b.work_status]}\n\nस्टेटस बघा: ${location.origin}/#status\nधन्यवाद 🙏`;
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

  function clearBh() { BH_EDIT = null; BF.reset(); BF.elements.active.checked = true; $('#bhFormTitle').textContent = 'नवीन भरती'; $('#bhErr').textContent = ''; redraw(); }
  $('#bhClear').addEventListener('click', clearBh);
  $('#bhNew').addEventListener('click', () => { clearBh(); BF.elements.title_mr.focus(); });
  async function loadBharti() {
    try { BHS = (await api('admin/bharti')).items; } catch (e) { return; }
    $('#bhList').innerHTML = BHS.length ? BHS.map((b) => `<div class="item" data-id="${b.id}">
        <label class="switch" title="Website वर दाखवा"><input type="checkbox" data-toggle ${b.active ? 'checked' : ''}><span></span></label>
        <div class="grow"><b>${esc(b.title_mr)}</b><small>${b.posts ? 'जागा ' + esc(b.posts) + ' · ' : ''}${b.last_date ? 'शेवटची तारीख ' + dmy(b.last_date) : ''}</small></div>
        <div class="acts"><button data-edit title="Edit / Banner"><i class="ti ti-edit"></i></button><button data-del class="del" title="Delete"><i class="ti ti-trash"></i></button></div>
      </div>`).join('') : '<div style="color:var(--muted)">अजून भरती नाही</div>';
    redraw();
  }
  $('#bhList').addEventListener('click', async (e) => {
    const it = e.target.closest('.item'); if (!it) return;
    const b = BHS.find((x) => x.id == it.dataset.id);
    if (e.target.closest('[data-edit]')) {
      BH_EDIT = b.id; $('#bhFormTitle').textContent = 'Edit: ' + b.title_mr;
      Object.keys(b).forEach((k) => { const el = BF.elements[k]; if (el && el.type !== 'checkbox') el.value = b[k] ?? ''; });
      BF.elements.active.checked = !!b.active; redraw(); BF.scrollIntoView({ behavior: 'smooth' });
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

  // ---------- Price list ----------
  function priceRow(s = {}) {
    return `<tr><td><input data-k="key" value="${esc(s.key || '')}" placeholder="key" style="width:110px"></td>
      <td><input data-k="name_mr" value="${esc(s.name_mr || '')}" placeholder="मराठी नाव"></td>
      <td><input data-k="name_hi" value="${esc(s.name_hi || '')}" placeholder="हिंदी"></td>
      <td><input data-k="name_en" value="${esc(s.name_en || '')}" placeholder="English"></td>
      <td><input data-k="govt_fee" type="number" min="0" value="${s.govt_fee ?? 0}" style="width:110px;text-align:right"></td>
      <td><input data-k="service_charge" type="number" min="0" value="${s.service_charge ?? 0}" style="width:110px;text-align:right"></td>
      <td><div class="acts"><button class="del" data-rm title="काढा"><i class="ti ti-x"></i></button></div></td></tr>`;
  }
  async function loadPrices() {
    await ensureServices(true);
    $('#priceTbl').innerHTML = `<thead><tr><th>Key</th><th>नाव (मराठी)</th><th>हिंदी</th><th>English</th><th class="r">शासकीय फी ₹</th><th class="r">सेवा शुल्क ₹</th><th></th></tr></thead><tbody>${SERVICES.map(priceRow).join('')}</tbody>`;
  }
  $('#pAdd').addEventListener('click', () => $('#priceTbl tbody').insertAdjacentHTML('beforeend', priceRow({ key: 'svc' + Date.now().toString().slice(-4) })));
  $('#priceTbl').addEventListener('click', (e) => { if (e.target.closest('[data-rm]')) e.target.closest('tr').remove(); });
  $('#pSave').addEventListener('click', async () => {
    const items = $$('#priceTbl tbody tr').map((tr) => Object.fromEntries($$('input', tr).map((i) => [i.dataset.k, i.value])));
    try { await api('admin/services', { method: 'PUT', body: { items } }); toast('Price list save झाली ✅'); loadPrices(); } catch (e) { toast('Save झाले नाही'); }
  });

  resetBill();
  boot();
})();
