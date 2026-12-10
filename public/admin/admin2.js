// ===== VY Admin: business pages (customers, payments, to-do, leads, reminders, reports, cash book, staff, activity, backup) =====
(function () {
  const V = window.VYA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const { api, toast, esc, rs, dmy, today, WORK, PAY } = V;
  const money = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const site = () => location.origin;
  const waLink = (mobile, text) => `https://wa.me/${mobile ? '91' + String(mobile).slice(-10) : ''}?text=${encodeURIComponent(text)}`;
  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const isAdmin = () => V.role !== 'staff';

  // ---------- WhatsApp message language (shared by all pages, remembered) ----------
  let MLANG = localStorage.getItem('vy_msg_lang') || 'mr';
  const syncLang = () => $$('.msg-lang').forEach((s) => { s.value = MLANG; });
  document.addEventListener('change', (e) => { if (e.target.matches('.msg-lang')) { MLANG = e.target.value; localStorage.setItem('vy_msg_lang', MLANG); syncLang(); } });
  syncLang();

  // ---------- Customer messages in 3 languages ----------
  const M = {
    mr: { hi: 'नमस्कार', thanks: 'धन्यवाद 🙏', rc: 'VY E-Services ची पावती 🧾', rno: 'Receipt No', svc: 'सेवा', app: 'Application No', govt: 'शासकीय फी', sc: 'सेवा शुल्क', other: 'इतर', disc: 'सूट', total: 'एकूण', paid: 'भरले', due: 'बाकी', work: 'काम',
      track: 'स्टेटस बघा', review: '⭐ आमच्या सेवेबद्दल review द्या', w: { received: 'तुमचे काम आम्हाला मिळाले आहे', in_progress: 'तुमचे काम सुरू आहे', done: 'तुमचे काम पूर्ण झाले आहे ✅' },
      st: 'कामाचा स्टेटस', remind: 'तुमच्या "{s}" (पावती {r}) ची ₹{d} रक्कम बाकी आहे. कृपया लवकर भरा.', upi: 'UPI ने भरा', lead: 'तुम्ही VY E-Services वर call-back मागितला होता. तुम्हाला कोणती मदत हवी आहे?',
      rem: '"{t}" ची शेवटची तारीख {d} आहे. वेळेत अर्ज/काम करून घ्या.', bh: '📢 {t}\nशेवटची तारीख: {d}\nअर्ज करायचा असेल तर WhatsApp करा.' },
    hi: { hi: 'नमस्ते', thanks: 'धन्यवाद 🙏', rc: 'VY E-Services की रसीद 🧾', rno: 'Receipt No', svc: 'सेवा', app: 'Application No', govt: 'सरकारी शुल्क', sc: 'सेवा शुल्क', other: 'अन्य', disc: 'छूट', total: 'कुल', paid: 'भुगतान', due: 'बाकी', work: 'काम',
      track: 'स्टेटस देखें', review: '⭐ हमारी सेवा के बारे में review दें', w: { received: 'आपका काम हमें मिल गया है', in_progress: 'आपका काम चल रहा है', done: 'आपका काम पूरा हो गया है ✅' },
      st: 'काम का स्टेटस', remind: 'आपकी "{s}" (रसीद {r}) की ₹{d} राशि बाकी है. कृपया जल्दी भुगतान करें.', upi: 'UPI से भुगतान', lead: 'आपने VY E-Services पर call-back माँगा था. आपको किस चीज़ में मदद चाहिए?',
      rem: '"{t}" की अंतिम तिथि {d} है. समय पर आवेदन/काम करवा लें.', bh: '📢 {t}\nअंतिम तिथि: {d}\nआवेदन करना हो तो WhatsApp करें.' },
    en: { hi: 'Hello', thanks: 'Thank you 🙏', rc: 'VY E-Services receipt 🧾', rno: 'Receipt No', svc: 'Service', app: 'Application No', govt: 'Govt fee', sc: 'Service charge', other: 'Other', disc: 'Discount', total: 'Total', paid: 'Paid', due: 'Due', work: 'Work',
      track: 'Track status', review: '⭐ Please review our service', w: { received: 'We have received your work', in_progress: 'Your work is in progress', done: 'Your work is complete ✅' },
      st: 'Work status', remind: '₹{d} is pending for "{s}" (receipt {r}). Please pay at the earliest.', upi: 'Pay by UPI', lead: 'You asked VY E-Services for a call back. How can we help you?',
      rem: 'The last date for "{t}" is {d}. Please get it done in time.', bh: '📢 {t}\nLast date: {d}\nWhatsApp us to apply.' },
  };
  const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
  const L = () => M[MLANG] || M.mr;
  V.msg = {
    receipt(b) {
      const T = L(), due = b.total - b.paid;
      return `${T.hi} ${b.customer_name},\n${T.rc}\n\n${T.rno}: ${b.receipt_no}\n${T.svc}: ${b.service_name}${b.ref_no ? `\n${T.app}: ${b.ref_no}` : ''}\n${T.govt}: ${rs(b.govt_fee)}\n${T.sc}: ${rs(b.service_charge)}${b.other_charge ? `\n${T.other}: ${rs(b.other_charge)}` : ''}${b.discount ? `\n${T.disc}: − ${rs(b.discount)}` : ''}\n*${T.total}: ${rs(b.total)}*\n${T.paid}: ${rs(b.paid)}${due > 0 ? `\n${T.due}: ${rs(due)}` : ' ✅'}\n${T.work}: ${T.w[b.work_status] || b.work_status}\n\n${T.track}: ${site()}/#status${b.work_status === 'done' ? `\n\n${T.review}: ${site()}/?review=1` : ''}\n${T.thanks}`;
    },
    status(b) {
      const T = L();
      return `${T.hi} ${b.customer_name},\n${T.st}: *${T.w[b.work_status] || b.work_status}*\n${T.svc}: ${b.service_name}\n${T.rno}: ${b.receipt_no}${b.ref_no ? `\n${T.app}: ${b.ref_no}` : ''}\n\n${T.track}: ${site()}/#status${b.work_status === 'done' ? `\n${T.review}: ${site()}/?review=1` : ''}\n${T.thanks}`;
    },
    due(b, upi) {
      const T = L(), d = money(b.total - b.paid);
      return `${T.hi} ${b.customer_name},\n${fill(T.remind, { s: b.service_name, r: b.receipt_no, d })}${upi ? `\n${T.upi}: ${upi}` : ''}\n${T.thanks}\n– VY E-Services`;
    },
    lead(l) { const T = L(); return `${T.hi} ${l.name},\n${T.lead}\n– VY E-Services`; },
    rem(r) { const T = L(); return `${T.hi} ${r.name},\n${fill(T.rem, { t: r.title, d: dmy(r.due_date) })}\n${T.thanks}\n– VY E-Services`; },
    bharti(b) { const T = L(), t = (MLANG === 'hi' && b.title_hi) || (MLANG === 'en' && b.title_en) || b.title_mr; return fill(T.bh, { t, d: dmy(b.last_date) }) + `\n${site()}/#bh-${b.id}`; },
  };
  let UPI = '';
  api('site').then((j) => { UPI = (j.settings && j.settings.upi_id) || ''; }).catch(() => {});

  // ================= Bill form: customer lookup + payments =================
  const F = $('#billForm'), sugg = $('#custSugg');
  async function lookupMobile() {
    const m = F.elements.mobile.value; $('#custHint').innerHTML = '';
    if (m.length !== 10) return;
    try {
      const { item } = await api('admin/customers?mobile=' + m);
      if (!item) { $('#custHint').innerHTML = '<span style="color:var(--green)">नवीन ग्राहक: save केल्यावर यादीत जोडला जाईल</span>'; return; }
      $('#custHint').innerHTML = `<i class="ti ti-user-check"></i> जुना ग्राहक: <a href="#" data-cust="${item.id}">${esc(item.name)}</a>`;
      if (!F.elements.customer_name.value.trim()) F.elements.customer_name.value = item.name;
      if (!F.elements.address.value.trim() && item.address) F.elements.address.value = item.address;
    } catch (e) {}
  }
  F.elements.mobile.addEventListener('input', debounce(lookupMobile, 250));
  F.elements.customer_name.addEventListener('input', debounce(async () => {
    const q = F.elements.customer_name.value.trim();
    if (q.length < 2 || F.elements.customer_name.disabled) { sugg.hidden = true; return; }
    try {
      const { items } = await api('admin/customers?limit=6&q=' + encodeURIComponent(q));
      sugg.innerHTML = items.map((c) => `<button type="button" data-pick='${esc(JSON.stringify({ name: c.name, mobile: c.mobile, address: c.address || '' }))}'><b>${esc(c.name)}</b> <small>${esc(c.mobile)}${c.address ? ' · ' + esc(c.address) : ''}</small></button>`).join('');
      sugg.hidden = !items.length;
    } catch (e) {}
  }, 250));
  sugg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const c = JSON.parse(b.dataset.pick);
    F.elements.customer_name.value = c.name; F.elements.mobile.value = c.mobile; if (c.address) F.elements.address.value = c.address;
    sugg.hidden = true; lookupMobile();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.cust-f')) sugg.hidden = true; });
  $('#custHint').addEventListener('click', (e) => { const a = e.target.closest('[data-cust]'); if (a) { e.preventDefault(); V.go('customers'); openCustomer(a.dataset.cust); } });

  let PAYBILL = null;
  V.renderPayments = (b, list) => {
    PAYBILL = b; $('#payBox').hidden = false; $('#payDate').value = today();
    $('#payTbl').innerHTML = list.length ? `<thead><tr><th>दिनांक</th><th>प्रकार</th><th class="r">रक्कम</th><th>टीप</th><th>कोणी</th><th></th></tr></thead><tbody>${list.map((p) => `<tr>
      <td>${dmy(p.pay_date)}</td><td>${esc(p.mode)}</td><td class="r"><b>${rs(p.amount)}</b></td><td>${esc(p.note || '')}</td><td><small>${esc(p.created_by || '')}</small></td>
      <td>${isAdmin() ? `<div class="acts"><button class="del" data-paydel="${p.id}" title="Delete"><i class="ti ti-trash"></i></button></div>` : ''}</td></tr>`).join('')}</tbody>`
      : '<tr><td style="color:var(--muted)">अजून पेमेंट नाही</td></tr>';
    const due = b.total - b.paid; $('#payAmt').placeholder = due > 0 ? 'बाकी ₹' + money(due) : 'पूर्ण भरले ✅'; $('#payAdd').disabled = due <= 0;
  };
  async function reloadBill() { const j = await api('admin/bills/' + PAYBILL.id); V.renderPayments(j.item, j.payments); F.elements.paid.value = j.item.paid; F.dispatchEvent(new Event('input')); }
  $('#payAdd').addEventListener('click', async () => {
    if (!PAYBILL) return;
    try { await api(`admin/bills/${PAYBILL.id}/payments`, { method: 'POST', body: { amount: $('#payAmt').value, mode: $('#payMode').value, pay_date: $('#payDate').value, note: $('#payNote').value } });
      $('#payAmt').value = ''; $('#payNote').value = ''; toast('पेमेंट जोडले ✅'); reloadBill(); V.refreshBadges();
    } catch (e) { toast(e.message === 'invalid_amount' ? 'रक्कम चुकीची आहे (बाकीपेक्षा जास्त नको)' : 'पेमेंट जोडले नाही'); }
  });
  $('#payTbl').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-paydel]'); if (!b || !confirm('हे पेमेंट delete करायचे?')) return;
    try { await api('admin/payments/' + b.dataset.paydel, { method: 'DELETE' }); toast('Delete झाले'); reloadBill(); } catch (err) { toast('Delete झाले नाही'); }
  });

  // ================= To-do =================
  async function loadTodo() {
    let j; try { j = await api('admin/todo'); } catch (e) { return; }
    const t = j.today, label = (d) => (!d ? '' : d < t ? 'over' : d === t ? 'today' : 'next');
    $('#todoList').innerHTML = j.items.length ? j.items.map((b) => {
      const k = label(b.due_date);
      return `<div class="todo glass ${k}" data-id="${b.id}">
        <div class="td-date">${b.due_date ? `<b>${dmy(b.due_date)}</b><small>${k === 'over' ? 'उशीर' : k === 'today' ? 'आज' : 'पुढे'}</small>` : `<small>बिल ${dmy(b.bill_date)}</small>`}</div>
        <div class="grow"><b>${esc(b.customer_name)}</b> <small>${esc(b.mobile)}</small><div>${esc(b.service_name)} · <a href="receipt.html?id=${b.id}" target="_blank">${esc(b.receipt_no)}</a>${b.pay_status !== 'paid' ? ` · <span class="badge b-${b.pay_status}">${PAY[b.pay_status]}</span>` : ''}</div></div>
        <select class="sel-status" data-work>${Object.entries(WORK).map(([w, v]) => `<option value="${w}" ${w === b.work_status ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <div class="acts"><button data-wast title="स्टेटस WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></button><a href="tel:+91${esc(b.mobile)}" title="Call"><i class="ti ti-phone"></i></a><button data-edit title="Edit"><i class="ti ti-edit"></i></button></div>
      </div>`; }).join('') : '<div class="panel glass" style="color:var(--muted)">सगळी कामे पूर्ण 🎉</div>';
    TODO = j.items;
  }
  let TODO = [];
  $('#todoList').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-work]')) return;
    const id = e.target.closest('[data-id]').dataset.id, b = TODO.find((x) => x.id == id);
    try { await api('admin/bills/' + id, { method: 'PUT', body: V.role === 'staff' ? { work_status: e.target.value } : { ...(await api('admin/bills/' + id)).item, work_status: e.target.value } });
      b.work_status = e.target.value; toast('स्टेटस बदलला ✅');
      if (confirm('ग्राहकाला WhatsApp वर स्टेटस पाठवायचा?')) window.open(waLink(b.mobile, V.msg.status(b)), '_blank');
      loadTodo(); V.refreshBadges();
    } catch (err) { toast('बदल झाला नाही'); }
  });
  $('#todoList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-id]'); if (!row) return; const b = TODO.find((x) => x.id == row.dataset.id);
    if (e.target.closest('[data-wast]')) window.open(waLink(b.mobile, V.msg.status(b)), '_blank');
    if (e.target.closest('[data-edit]')) V.editBill(b.id);
  });

  // ================= Customers =================
  let CU_OFF = 0; const CU_LIM = 30, CF = $('#cuForm'); let CU_EDIT = null;
  async function loadCustomers() {
    $('#cuDetail').hidden = true; $('#cuListBox').hidden = false;
    let j; try { j = await api(`admin/customers?q=${encodeURIComponent($('#cuQ').value.trim())}&offset=${CU_OFF}&limit=${CU_LIM}`); } catch (e) { return; }
    $('#cuTbl').innerHTML = j.items.length ? `<thead><tr><th>नाव</th><th>मोबाईल</th><th>पत्ता / गाव</th><th class="r">बिल्स</th><th class="r">बाकी</th><th>शेवटचे बिल</th></tr></thead><tbody>${j.items.map((c) => `<tr data-cid="${c.id}" style="cursor:pointer">
      <td><b style="color:var(--navy)">${esc(c.name)}</b></td><td>${esc(c.mobile)}</td><td>${esc(c.address || '')}</td><td class="r">${c.bills}</td><td class="r">${c.due > 0 ? `<b style="color:var(--red)">${rs(c.due)}</b>` : '–'}</td><td>${dmy(c.last_bill)}</td></tr>`).join('')}</tbody>`
      : '<tr><td style="color:var(--muted);padding:20px;text-align:center">ग्राहक सापडले नाहीत</td></tr>';
    $('#cuCount').textContent = `${j.total ? CU_OFF + 1 : 0}–${CU_OFF + j.items.length} / ${j.total}`;
    $('#cuPrev').disabled = CU_OFF === 0; $('#cuNext').disabled = CU_OFF + CU_LIM >= j.total;
  }
  $('#cuQ').addEventListener('input', debounce(() => { CU_OFF = 0; loadCustomers(); }));
  $('#cuPrev').addEventListener('click', () => { CU_OFF = Math.max(0, CU_OFF - CU_LIM); loadCustomers(); });
  $('#cuNext').addEventListener('click', () => { CU_OFF += CU_LIM; loadCustomers(); });
  $('#cuTbl').addEventListener('click', (e) => { const r = e.target.closest('[data-cid]'); if (r) openCustomer(r.dataset.cid); });
  const showCuForm = (c) => { CU_EDIT = c ? c.id : null; CF.reset(); $('#cuErr').textContent = ''; if (c) ['name', 'mobile', 'address', 'notes'].forEach((k) => { CF.elements[k].value = c[k] || ''; }); $('#cuFormBox').hidden = false; CF.elements.name.focus(); };
  $('#cuNew').addEventListener('click', () => showCuForm(null));
  $('#cuCancel').addEventListener('click', () => { $('#cuFormBox').hidden = true; });
  CF.elements.mobile.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  CF.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(CF));
    if (d.name.trim().length < 2 || d.mobile.length !== 10) { $('#cuErr').textContent = 'नाव आणि 10 अंकी मोबाईल आवश्यक'; return; }
    try {
      if (CU_EDIT) await api('admin/customers/' + CU_EDIT, { method: 'PUT', body: d }); else await api('admin/customers', { method: 'POST', body: d });
      toast('ग्राहक save झाला ✅'); $('#cuFormBox').hidden = true; if (CU_EDIT) openCustomer(CU_EDIT); else loadCustomers();
    } catch (err) { $('#cuErr').textContent = err.message === 'mobile_exists' ? 'हा मोबाईल नंबर आधीच दुसऱ्या ग्राहकाचा आहे' : 'Save झाले नाही'; }
  });
  async function openCustomer(id) {
    let j; try { j = await api('admin/customers/' + id); } catch (e) { return; }
    const c = j.item, due = j.bills.reduce((a, b) => a + (b.total - b.paid), 0), spent = j.bills.reduce((a, b) => a + b.total, 0);
    $('#cuListBox').hidden = true; $('#cuDetail').hidden = false;
    $('#cuDetail').innerHTML = `<div class="panel glass cu-head">
        <button class="btn btn-ghost btn-sm" data-back><i class="ti ti-arrow-left"></i>यादी</button>
        <div class="grow"><h3>${esc(c.name)}</h3><div>${esc(c.mobile)}${c.address ? ' · ' + esc(c.address) : ''}</div>${c.notes ? `<small>${esc(c.notes)}</small>` : ''}</div>
        <div class="acts"><a href="tel:+91${esc(c.mobile)}" title="Call"><i class="ti ti-phone"></i></a><a href="${waLink(c.mobile, L().hi + ' ' + c.name + ',\n')}" target="_blank" title="WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></a>
          <button data-cedit title="Edit"><i class="ti ti-edit"></i></button><button data-cbill title="नवीन बिल"><i class="ti ti-file-plus"></i></button>${isAdmin() ? '<button class="del" data-cdel title="Delete"><i class="ti ti-trash"></i></button>' : ''}</div></div>
      <div class="tiles"><div class="tile glass"><small><i class="ti ti-receipt"></i>बिल्स</small><b>${j.bills.length}</b></div><div class="tile glass gr"><small><i class="ti ti-coin-rupee"></i>एकूण</small><b>${rs(spent)}</b></div><div class="tile glass rd"><small><i class="ti ti-alert-circle"></i>बाकी</small><b>${rs(due)}</b></div></div>
      <div class="panel glass"><b class="sec-t"><i class="ti ti-apps"></i> घेतलेल्या सेवा</b><div class="chips">${j.services.map((s) => `<span>${esc(s.service_name)} <b>×${s.n}</b></span>`).join('') || '–'}</div></div>
      <div class="panel glass"><b class="sec-t"><i class="ti ti-history"></i> बिल history</b><div class="table-wrap"><table class="tbl">${j.bills.length ? `<thead><tr><th>Receipt</th><th>दिनांक</th><th>सेवा</th><th class="r">एकूण</th><th>पेमेंट</th><th>काम</th></tr></thead><tbody>${j.bills.map((b) => `<tr>
        <td><a href="receipt.html?id=${b.id}" target="_blank" style="font-weight:700;color:var(--navy)">${esc(b.receipt_no)}</a></td><td>${dmy(b.bill_date)}</td><td>${esc(b.service_name)}${b.ref_no ? `<br><small>${esc(b.ref_no)}</small>` : ''}</td><td class="r">${rs(b.total)}</td><td><span class="badge b-${b.pay_status}">${PAY[b.pay_status]}</span></td><td>${WORK[b.work_status]}</td></tr>`).join('')}</tbody>` : '<tr><td style="color:var(--muted)">अजून बिल नाही</td></tr>'}</table></div></div>`;
    const d = $('#cuDetail');
    d.querySelector('[data-back]').onclick = loadCustomers;
    d.querySelector('[data-cedit]').onclick = () => showCuForm(c);
    d.querySelector('[data-cbill]').onclick = () => { $('[data-go="bill"]').click(); F.elements.mobile.value = c.mobile; F.elements.customer_name.value = c.name; F.elements.address.value = c.address || ''; lookupMobile(); };
    const del = d.querySelector('[data-cdel]');
    if (del) del.onclick = async () => { if (!confirm(`${c.name} ग्राहक यादीतून काढायचा? (बिल्स राहतील)`)) return; try { await api('admin/customers/' + c.id, { method: 'DELETE' }); toast('Delete झाले'); loadCustomers(); } catch (e) {} };
  }

  // ================= Pending payments =================
  let DU_OFF = 0, DUES = [];
  async function loadDues() {
    let j; try { j = await api(`admin/dues?q=${encodeURIComponent($('#duQ').value.trim())}&offset=${DU_OFF}`); } catch (e) { return; }
    DUES = j.items;
    $('#duTiles').innerHTML = `<div class="tile glass rd"><small><i class="ti ti-alert-circle"></i>एकूण बाकी</small><b>${rs(j.due)}</b></div><div class="tile glass"><small><i class="ti ti-receipt"></i>बिल्स</small><b>${j.total}</b></div>`;
    $('#duTbl').innerHTML = DUES.length ? `<thead><tr><th>Receipt</th><th>दिनांक</th><th>ग्राहक</th><th>सेवा</th><th class="r">एकूण</th><th class="r">बाकी</th><th></th></tr></thead><tbody>${DUES.map((b) => `<tr data-id="${b.id}">
      <td><a href="receipt.html?id=${b.id}" target="_blank" style="font-weight:700;color:var(--navy)">${esc(b.receipt_no)}</a></td><td>${dmy(b.bill_date)}</td>
      <td>${esc(b.customer_name)}<br><small style="color:var(--muted)">${esc(b.mobile)}</small></td><td>${esc(b.service_name)}</td><td class="r">${rs(b.total)}</td><td class="r"><b style="color:var(--red)">${rs(b.total - b.paid)}</b></td>
      <td><div class="acts"><button data-remind title="WhatsApp reminder"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></button><a href="tel:+91${esc(b.mobile)}"><i class="ti ti-phone"></i></a><button data-pay title="पेमेंट जोडा"><i class="ti ti-cash"></i></button></div></td></tr>`).join('')}</tbody>`
      : '<tr><td style="color:var(--muted);padding:20px;text-align:center">कोणतेही पेमेंट बाकी नाही 🎉</td></tr>';
    $('#duCount').textContent = `${j.total ? DU_OFF + 1 : 0}–${DU_OFF + DUES.length} / ${j.total}`;
    $('#duPrev').disabled = DU_OFF === 0; $('#duNext').disabled = DU_OFF + 50 >= j.total;
  }
  $('#duQ').addEventListener('input', debounce(() => { DU_OFF = 0; loadDues(); }));
  $('#duPrev').addEventListener('click', () => { DU_OFF = Math.max(0, DU_OFF - 50); loadDues(); });
  $('#duNext').addEventListener('click', () => { DU_OFF += 50; loadDues(); });
  $('#duTbl').addEventListener('click', (e) => {
    const r = e.target.closest('tr[data-id]'); if (!r) return; const b = DUES.find((x) => x.id == r.dataset.id);
    if (e.target.closest('[data-remind]')) window.open(waLink(b.mobile, V.msg.due(b, UPI)), '_blank');
    if (e.target.closest('[data-pay]')) V.editBill(b.id).then(() => setTimeout(() => $('#payAmt').focus(), 300));
  });

  // ================= Leads =================
  let LD_OFF = 0, LEADS = [];
  const LST = { new: 'नवीन', called: 'कॉल केला', done: 'पूर्ण' };
  async function loadLeads() {
    let j; try { j = await api(`admin/leads?status=${$('#ldFilter').value}&offset=${LD_OFF}`); } catch (e) { return; }
    LEADS = j.items;
    $('#ldList').innerHTML = LEADS.length ? LEADS.map((l) => `<div class="rv glass lead ${l.status}" data-id="${l.id}">
      <div><b>${esc(l.name)}</b> <small>${esc(l.mobile)} · ${esc(String(l.created_at).slice(0, 16).replace('T', ' '))}${l.lang ? ' · ' + esc(l.lang) : ''}</small>
        ${l.service ? `<div><i class="ti ti-apps"></i> ${esc(l.service)}</div>` : ''}${l.message ? `<p>${esc(l.message)}</p>` : ''}</div>
      <div class="ctl"><select class="sel-status" data-st>${Object.entries(LST).map(([k, v]) => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <div class="acts"><a href="tel:+91${esc(l.mobile)}" data-call title="Call"><i class="ti ti-phone"></i></a><a href="${waLink(l.mobile, V.msg.lead(l))}" target="_blank" title="WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></a>${isAdmin() ? '<button class="del" data-rm title="Delete"><i class="ti ti-trash"></i></button>' : ''}</div></div></div>`).join('')
      : '<div class="panel glass" style="color:var(--muted)">Call-back requests नाहीत</div>';
    $('#ldCount').textContent = `${j.total} requests`; $('#ldPrev').disabled = LD_OFF === 0; $('#ldNext').disabled = LD_OFF + 50 >= j.total;
  }
  $('#ldFilter').addEventListener('change', () => { LD_OFF = 0; loadLeads(); });
  $('#ldPrev').addEventListener('click', () => { LD_OFF = Math.max(0, LD_OFF - 50); loadLeads(); });
  $('#ldNext').addEventListener('click', () => { LD_OFF += 50; loadLeads(); });
  const setLead = async (id, status) => { try { await api('admin/leads/' + id, { method: 'PUT', body: { status } }); V.refreshBadges(); loadLeads(); } catch (e) { toast('बदल झाला नाही'); } };
  $('#ldList').addEventListener('change', (e) => { if (e.target.matches('[data-st]')) setLead(e.target.closest('[data-id]').dataset.id, e.target.value); });
  $('#ldList').addEventListener('click', async (e) => {
    const r = e.target.closest('[data-id]'); if (!r) return; const l = LEADS.find((x) => x.id == r.dataset.id);
    if (e.target.closest('[data-call]') && l.status === 'new') setLead(l.id, 'called');
    if (e.target.closest('[data-rm]') && confirm('ही request delete करायची?')) { try { await api('admin/leads/' + l.id, { method: 'DELETE' }); loadLeads(); V.refreshBadges(); } catch (err) {} }
  });

  // ================= Reminders =================
  const RF = $('#remForm'); let REMS = [], BHR = [];
  async function loadRem() {
    let j; try { j = await api('admin/reminders'); } catch (e) { return; }
    REMS = j.items; BHR = j.bharti; const t = j.today;
    const group = (title, list, cls) => list.length ? `<div class="panel glass"><b class="sec-t ${cls}">${title} (${list.length})</b>${list.map((r) => `<div class="item rem" data-id="${r.id}">
        <div class="grow"><b>${esc(r.name)}</b> ${r.mobile ? `<small>${esc(r.mobile)}</small>` : ''}<div>${esc(r.title)} · <b>${dmy(r.due_date)}</b></div>${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>
        <div class="acts">${r.mobile ? `<a href="${waLink(r.mobile, V.msg.rem(r))}" target="_blank" title="WhatsApp"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></a><a href="tel:+91${esc(r.mobile)}"><i class="ti ti-phone"></i></a>` : ''}
          <button data-done title="झाले"><i class="ti ti-check" style="color:var(--green)"></i></button><button class="del" data-rm title="Delete"><i class="ti ti-trash"></i></button></div></div>`).join('')}</div>` : '';
    const bh = BHR.length ? `<div class="panel glass"><b class="sec-t"><i class="ti ti-speakerphone"></i> भरतीची शेवटची तारीख जवळ (Status / ग्रुपमध्ये पाठवा)</b>${BHR.map((b) => `<div class="item rem"><div class="grow"><b>${esc(b.title_mr)}</b><div>शेवटची तारीख: <b>${dmy(b.last_date)}</b></div></div>
        <div class="acts"><a href="${waLink('', V.msg.bharti(b))}" target="_blank" title="WhatsApp वर पाठवा"><i class="ti ti-brand-whatsapp" style="color:#25D366"></i></a></div></div>`).join('')}</div>` : '';
    const html = group('<i class="ti ti-alert-triangle"></i> उशीर झालेले', REMS.filter((r) => r.due_date < t), 'over') + group('<i class="ti ti-calendar-event"></i> आज', REMS.filter((r) => r.due_date === t), 'today')
      + group('<i class="ti ti-calendar-plus"></i> पुढचे 3 दिवस', REMS.filter((r) => r.due_date > t), '') + bh;
    $('#remList').innerHTML = html || '<div class="panel glass" style="color:var(--muted)">आज कोणाला reminder द्यायचा नाही 👍</div>';
  }
  RF.elements.mobile.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  RF.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(RF));
    if (d.name.trim().length < 2 || !d.title.trim() || !d.due_date || (d.mobile && d.mobile.length !== 10)) { $('#remErr').textContent = 'नाव, विषय आणि तारीख आवश्यक (मोबाईल 10 अंकी)'; return; }
    try { await api('admin/reminders', { method: 'POST', body: d }); RF.reset(); $('#remErr').textContent = ''; toast('Reminder जोडला ✅'); loadRem(); V.refreshBadges(); } catch (err) { $('#remErr').textContent = 'Save झाले नाही'; }
  });
  $('#remList').addEventListener('click', async (e) => {
    const r = e.target.closest('[data-id]'); if (!r) return;
    try {
      if (e.target.closest('[data-done]')) { await api('admin/reminders/' + r.dataset.id, { method: 'PUT', body: { done: 1 } }); toast('झाले ✅'); }
      else if (e.target.closest('[data-rm]') && confirm('हा reminder delete करायचा?')) await api('admin/reminders/' + r.dataset.id, { method: 'DELETE' });
      else return;
      loadRem(); V.refreshBadges();
    } catch (err) {}
  });

  // ================= Reports (SVG charts, no library) =================
  function barChart(rows, { label, series, h = 220 }) {
    if (!rows.length) return '<div style="color:var(--muted);padding:20px">या महिन्यात डेटा नाही</div>';
    const W = Math.max(320, rows.length * 34), pad = 34, max = Math.max(1, ...rows.map((r) => series.reduce((a, s) => a + (r[s.k] || 0), 0)));
    const bw = (W - pad) / rows.length;
    let g = '';
    rows.forEach((r, i) => {
      let y = h - 24; const x = pad + i * bw + bw * 0.15;
      series.forEach((s) => { const v = r[s.k] || 0, bh = (v / max) * (h - 44); y -= bh; if (v) g += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${s.c}"><title>${esc(label(r))} · ${s.n}: ₹${money(v)}</title></rect>`; });
      g += `<text x="${(x + bw * 0.35).toFixed(1)}" y="${h - 8}" font-size="10" text-anchor="middle" fill="#5A6A86">${esc(label(r))}</text>`;
    });
    const grid = [0, 0.5, 1].map((f) => { const y = h - 24 - f * (h - 44); return `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="#0A246318"/><text x="${pad - 4}" y="${y + 3}" font-size="9" text-anchor="end" fill="#5A6A86">${Math.round(max * f)}</text>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${h}" class="svg-chart" role="img" aria-label="chart">${grid}${g}</svg><div class="legend">${series.map((s) => `<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}</div>`;
  }
  async function loadReports() {
    const m = $('#rpMonth').value || today().slice(0, 7); $('#rpMonth').value = m;
    $('#rpCsv').href = `/api/admin/reports?month=${m}&format=csv`;
    let j; try { j = await api('admin/reports?month=' + m); } catch (e) { return; }
    const t = j.totals, net = t.earn + t.other_income - t.expense;
    $('#rpTiles').innerHTML = `<div class="tile glass"><small><i class="ti ti-receipt"></i>बिल्स</small><b>${t.n}</b></div>
      <div class="tile glass"><small><i class="ti ti-building-bank"></i>शासकीय फी (pass-through)</small><b>${rs(t.govt)}</b></div>
      <div class="tile glass gr"><small><i class="ti ti-coin-rupee"></i>सेवा उत्पन्न</small><b>${rs(t.earn)}</b></div>
      <div class="tile glass"><small><i class="ti ti-cash"></i>मिळालेले पेमेंट</small><b>${rs(t.collected)}</b></div>
      <div class="tile glass rd"><small><i class="ti ti-arrow-down"></i>खर्च</small><b>${rs(t.expense)}</b></div>
      <div class="tile glass or"><small><i class="ti ti-trending-up"></i>निव्वळ नफा</small><b>${rs(net)}</b></div>`;
    const ser = [{ k: 'earn', n: 'सेवा उत्पन्न', c: '#FF7A00' }, { k: 'govt', n: 'शासकीय फी', c: '#163C8C' }];
    $('#rpChart').innerHTML = barChart(j.days, { label: (r) => r.d.slice(8), series: ser });
    $('#rpMonths').innerHTML = barChart(j.months, { label: (r) => r.m.slice(5) + '/' + r.m.slice(2, 4), series: ser });
    $('#rpTop').innerHTML = j.top.length ? `<thead><tr><th>सेवा</th><th class="r">बिल्स</th><th class="r">शासकीय फी</th><th class="r">सेवा उत्पन्न</th></tr></thead><tbody>${j.top.map((s) => `<tr><td>${esc(s.name)}</td><td class="r">${s.n}</td><td class="r">${rs(s.govt)}</td><td class="r"><b>${rs(s.earn)}</b></td></tr>`).join('')}</tbody>` : '<tr><td style="color:var(--muted)">डेटा नाही</td></tr>';
  }
  $('#rpMonth').addEventListener('change', loadReports);

  // ================= Cash book =================
  const CBF = $('#cbForm');
  async function loadCash() {
    const d = $('#cbDate').value || today(); $('#cbDate').value = d;
    let j, mj; try { [j, mj] = await Promise.all([api('admin/cash?date=' + d), api('admin/cash?month=' + d.slice(0, 7))]); } catch (e) { return; }
    const f = j.figures, closed = !!j.closed;
    $('#cbTiles').innerHTML = `<div class="tile glass gr"><small><i class="ti ti-coin-rupee"></i>आजचे सेवा उत्पन्न (${f.bills} बिल्स)</small><b>${rs(f.earn)}</b></div>
      <div class="tile glass"><small><i class="ti ti-plus"></i>इतर उत्पन्न</small><b>${rs(f.income)}</b></div>
      <div class="tile glass rd"><small><i class="ti ti-minus"></i>खर्च</small><b>${rs(f.expense)}</b></div>
      <div class="tile glass or"><small><i class="ti ti-trending-up"></i>निव्वळ नफा</small><b>${rs(f.net)}</b></div>
      <div class="tile glass"><small><i class="ti ti-cash"></i>मिळालेले पेमेंट</small><b>${rs(f.collected)}</b><small>${Object.entries(f.by_mode).map(([k, v]) => `${esc(k)} ${rs(v)}`).join(' · ')}</small></div>`;
    $('#cbAddBox').hidden = closed; $('#cbClose').hidden = closed; $('#cbReopen').hidden = !closed;
    $('#cbTbl').innerHTML = (closed ? `<caption class="closed-cap"><i class="ti ti-lock"></i> दिवस बंद केला: ${esc(j.closed.closed_at)} (${esc(j.closed.closed_by || '')})</caption>` : '') + (j.entries.length ? `<thead><tr><th>प्रकार</th><th>तपशील</th><th>टीप</th><th class="r">रक्कम</th><th></th></tr></thead><tbody>${j.entries.map((e) => `<tr>
      <td>${e.kind === 'in' ? '<span class="badge b-paid">उत्पन्न</span>' : '<span class="badge b-pending">खर्च</span>'}</td><td>${esc(e.category || '')}</td><td>${esc(e.note || '')}</td><td class="r"><b>${e.kind === 'out' ? '− ' : ''}${rs(e.amount)}</b></td>
      <td>${closed ? '' : `<div class="acts"><button class="del" data-cdel="${e.id}"><i class="ti ti-trash"></i></button></div>`}</td></tr>`).join('')}</tbody>` : '<tbody><tr><td style="color:var(--muted)">आज अजून नोंद नाही</td></tr></tbody>');
    const tt = mj.totals;
    $('#cbMonth').innerHTML = `<thead><tr><th>दिनांक</th><th class="r">सेवा उत्पन्न</th><th class="r">इतर</th><th class="r">खर्च</th><th class="r">नफा</th><th></th></tr></thead><tbody>${mj.days.map((r) => `<tr><td>${dmy(r.d)}</td><td class="r">${rs(r.earn)}</td><td class="r">${rs(r.income)}</td><td class="r">${rs(r.expense)}</td><td class="r"><b>${rs(r.net)}</b></td><td>${r.closed ? '<i class="ti ti-lock" title="बंद"></i>' : ''}</td></tr>`).join('')}
      <tr class="tot"><td><b>एकूण</b></td><td class="r"><b>${rs(tt.earn)}</b></td><td class="r"><b>${rs(tt.income)}</b></td><td class="r"><b>${rs(tt.expense)}</b></td><td class="r"><b>${rs(tt.net)}</b></td><td></td></tr></tbody>`;
  }
  $('#cbDate').addEventListener('change', loadCash);
  CBF.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(CBF));
    if (!(+d.amount > 0)) return toast('रक्कम टाका');
    try { await api('admin/cash', { method: 'POST', body: { ...d, date: $('#cbDate').value } }); CBF.reset(); toast('नोंद झाली ✅'); loadCash(); } catch (err) { toast(err.message === 'day_closed' ? 'हा दिवस बंद आहे' : 'Save झाले नाही'); }
  });
  $('#cbTbl').addEventListener('click', async (e) => { const b = e.target.closest('[data-cdel]'); if (!b || !confirm('ही नोंद delete करायची?')) return; try { await api('admin/cash/' + b.dataset.cdel, { method: 'DELETE' }); loadCash(); } catch (err) { toast('Delete झाले नाही'); } });
  $('#cbClose').addEventListener('click', async () => { if (!confirm('आजचा दिवस बंद करायचा? नंतर नोंदी बदलता येणार नाहीत.')) return; try { await api('admin/cash', { method: 'POST', body: { action: 'close', date: $('#cbDate').value } }); toast('दिवस बंद ✅'); loadCash(); } catch (e) { toast('झाले नाही'); } });
  $('#cbReopen').addEventListener('click', async () => { if (!confirm('दिवस पुन्हा उघडायचा?')) return; try { await api('admin/cash/day/' + $('#cbDate').value, { method: 'DELETE' }); loadCash(); } catch (e) {} });

  // ================= Staff =================
  const SFm = $('#stfForm');
  async function loadStaff() {
    let j; try { j = await api('admin/staff'); } catch (e) { return; }
    $('#stfTbl').innerHTML = j.items.length ? `<thead><tr><th>नाव</th><th>Username</th><th>चालू</th><th>शेवटचा login</th><th></th></tr></thead><tbody>${j.items.map((s) => `<tr data-id="${s.id}">
      <td><b>${esc(s.name)}</b></td><td>${esc(s.username)}</td><td><label class="switch"><input type="checkbox" data-act ${s.active ? 'checked' : ''}><span></span></label></td><td>${esc(s.last_login || '–')}</td>
      <td><div class="acts"><button data-pin title="PIN बदला"><i class="ti ti-key"></i></button><button class="del" data-rm title="Delete"><i class="ti ti-trash"></i></button></div></td></tr>`).join('')}</tbody>` : '<tr><td style="color:var(--muted)">अजून स्टाफ नाही</td></tr>';
  }
  SFm.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(SFm)); d.username = d.username.trim().toLowerCase();
    if (d.name.trim().length < 2 || !/^[a-z0-9_.-]{3,30}$/.test(d.username) || d.pin.length < 4) { $('#stfErr').textContent = 'नाव, username (a-z, 0-9, 3+ अक्षरे) आणि किमान 4 अंकी PIN'; return; }
    try { await api('admin/staff', { method: 'POST', body: d }); SFm.reset(); $('#stfErr').textContent = ''; toast('स्टाफ जोडला ✅'); loadStaff(); } catch (err) { $('#stfErr').textContent = err.message === 'username_exists' ? 'हा username आधीच आहे' : 'Save झाले नाही'; }
  });
  $('#stfTbl').addEventListener('change', async (e) => { if (!e.target.matches('[data-act]')) return; try { await api('admin/staff/' + e.target.closest('tr').dataset.id, { method: 'PUT', body: { active: e.target.checked ? 1 : 0 } }); toast(e.target.checked ? 'चालू केले' : 'बंद केले (लगेच logout)'); } catch (err) {} });
  $('#stfTbl').addEventListener('click', async (e) => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    if (e.target.closest('[data-pin]')) { const pin = prompt('नवीन PIN (किमान 4):'); if (!pin) return; if (pin.length < 4) return toast('किमान 4 अक्षरे'); try { await api('admin/staff/' + tr.dataset.id, { method: 'PUT', body: { pin } }); toast('PIN बदलला ✅'); } catch (err) { toast('झाले नाही'); } }
    if (e.target.closest('[data-rm]') && confirm('हा स्टाफ delete करायचा?')) { try { await api('admin/staff/' + tr.dataset.id, { method: 'DELETE' }); loadStaff(); } catch (err) {} }
  });

  // ================= Activity log =================
  let AC_OFF = 0;
  const ACT = { create: 'नवीन', update: 'बदल', delete: 'Delete', login: 'Login', restore: 'Restore', close: 'दिवस बंद', reopen: 'दिवस उघडला' };
  async function loadActivity() {
    const p = new URLSearchParams({ actor: $('#acActor').value, entity: $('#acEntity').value, action: $('#acAction').value, from: $('#acFrom').value, to: $('#acTo').value, offset: AC_OFF });
    let j; try { j = await api('admin/activity?' + p); } catch (e) { return; }
    const cur = $('#acActor').value;
    $('#acActor').innerHTML = '<option value="">सर्व users</option>' + j.actors.map((a) => `<option ${a === cur ? 'selected' : ''}>${esc(a)}</option>`).join('');
    $('#acTbl').innerHTML = j.items.length ? `<thead><tr><th>वेळ (UTC)</th><th>कोणी</th><th>काय</th><th>प्रकार</th><th>तपशील</th></tr></thead><tbody>${j.items.map((a) => `<tr><td><small>${esc(a.at)}</small></td><td><b>${esc(a.actor)}</b><br><small>${esc(a.role || '')}</small></td><td>${esc(ACT[a.action] || a.action)}</td><td>${esc(a.entity || '')}${a.entity_id ? ' #' + esc(a.entity_id) : ''}</td><td>${esc(a.detail || '')}</td></tr>`).join('')}</tbody>` : '<tr><td style="color:var(--muted)">नोंद नाही</td></tr>';
    $('#acCount').textContent = `${j.total ? AC_OFF + 1 : 0}–${AC_OFF + j.items.length} / ${j.total}`; $('#acPrev').disabled = AC_OFF === 0; $('#acNext').disabled = AC_OFF + 50 >= j.total;
  }
  ['acActor', 'acEntity', 'acAction', 'acFrom', 'acTo'].forEach((id) => $('#' + id).addEventListener('change', () => { AC_OFF = 0; loadActivity(); }));
  $('#acPrev').addEventListener('click', () => { AC_OFF = Math.max(0, AC_OFF - 50); loadActivity(); });
  $('#acNext').addEventListener('click', () => { AC_OFF += 50; loadActivity(); });

  // ================= Backup / restore =================
  const saveJson = (obj, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  async function download(media) {
    const prog = $('#bkProg'); prog.textContent = 'तयार होत आहे…';
    try {
      const ov = await api('admin/backup'), out = { app: 'vy-eservices', kind: media ? 'media' : 'data', version: ov.version, created_at: new Date().toISOString(), tables: {} };
      for (const t of ov.tables) {
        if ((t.name === 'media') !== media) continue;
        out.tables[t.name] = [];
        for (let off = 0; off !== null;) { prog.textContent = `${t.name}: ${off}/${t.count}`; const j = await api(`admin/backup?table=${t.name}&offset=${off}`); out.tables[t.name].push(...j.rows); off = j.next; }
      }
      saveJson(out, `vy-${media ? 'media' : 'backup'}-${today()}.json`); prog.textContent = '✅ Download झाले: ' + Object.entries(out.tables).map(([k, v]) => `${k} ${v.length}`).join(', ');
    } catch (e) { prog.textContent = '❌ Backup झाले नाही: ' + e.message; }
  }
  $('#bkData').addEventListener('click', () => download(false));
  $('#bkMedia').addEventListener('click', () => download(true));
  let RS = null;
  $('#rsFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; RS = null; if (!f) return;
    let d; try { d = JSON.parse(await f.text()); } catch (err) { $('#rsInfo').innerHTML = '<div class="err">ही JSON file नाही.</div>'; return; }
    if (!d || d.app !== 'vy-eservices' || !d.tables || typeof d.tables !== 'object' || !(d.version >= 1)) { $('#rsInfo').innerHTML = '<div class="err">हा VY E-Services चा backup नाही.</div>'; return; }
    const bad = Object.entries(d.tables).find(([, v]) => !Array.isArray(v)); if (bad) { $('#rsInfo').innerHTML = '<div class="err">File खराब आहे (' + esc(bad[0]) + ').</div>'; return; }
    RS = d;
    $('#rsInfo').innerHTML = `<p style="margin:10px 0">Backup दिनांक: <b>${esc(d.created_at)}</b> · version ${esc(d.version)}</p><div class="chips">${Object.entries(d.tables).map(([k, v]) => `<span>${esc(k)} <b>${v.length}</b></span>`).join('')}</div>
      <button class="btn btn-primary" id="rsGo" style="margin-top:12px"><i class="ti ti-database-import"></i>Restore सुरू करा (फक्त नवीन rows जोडल्या जातील)</button><div class="prog-line" id="rsProg"></div>`;
  });
  $('#rsInfo').addEventListener('click', async (e) => {
    if (!e.target.closest('#rsGo') || !RS) return;
    if (!confirm('Restore सुरू करायचा? आताचा डेटा बदलणार नाही, फक्त नसलेल्या rows जोडल्या जातील.')) return;
    e.target.closest('#rsGo').disabled = true; const prog = $('#rsProg'); let added = 0, skipped = 0;
    try {
      for (const [table, rows] of Object.entries(RS.tables)) {
        const size = table === 'media' ? 5 : table === 'posts' ? 20 : 100;
        for (let i = 0; i < rows.length; i += size) { prog.textContent = `${table}: ${i}/${rows.length}`; const j = await api('admin/restore', { method: 'POST', body: { table, rows: rows.slice(i, i + size) } }); added += j.added; skipped += j.skipped; }
      }
      prog.textContent = `✅ Restore पूर्ण: ${added} नवीन rows जोडल्या, ${skipped} आधीच होत्या.`;
    } catch (err) { prog.textContent = `❌ थांबले (${err.message}). ${added} rows जोडल्या.`; }
  });

  Object.assign(V.pages, { todo: loadTodo, customers: loadCustomers, payments: loadDues, leads: loadLeads, reminders: loadRem, reports: loadReports, cash: loadCash, staff: loadStaff, activity: loadActivity, backup: () => {} });
  V.go && document.readyState !== 'loading' && 0;
})();

// ===== Settings: 2FA (TOTP) for the admin login =====
(function () {
  const V = window.VYA, $ = (s) => document.querySelector(s);
  if (!$('#tfBox')) return;
  let mode = 'off';
  function qr(text) {
    const c = document.createElement('canvas'); if (typeof qrcode === 'undefined') return c;
    const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), s = 5; c.width = c.height = (n + 8) * s;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * s, (r + 4) * s, s, s);
    return c;
  }
  function show(m) {
    mode = m; $('#tfSetup').hidden = m !== 'setup'; $('#tfCode').hidden = m === 'off' || m === 'on-idle'; $('#tfCancel').hidden = m !== 'setup' && m !== 'disable';
    $('#tfCode').value = '';
    $('#tfState').innerHTML = m.startsWith('on') || m === 'disable' ? '<b style="color:var(--green)">✅ 2FA चालू आहे</b>' : '2FA बंद आहे. Admin login फक्त password ने होते.';
    $('#tfBtn').textContent = { off: '2FA चालू करा', setup: 'चालू करा', 'on-idle': '2FA बंद करा', disable: 'Code टाकून बंद करा' }[m];
  }
  async function load() { try { const r = await V.api('admin/totp'); show(r.on ? 'on-idle' : 'off'); } catch (e) {} }
  $('#tfBtn').addEventListener('click', async () => {
    try {
      if (mode === 'off') { const r = await V.api('admin/totp', { method: 'POST', body: { action: 'setup' } }); $('#tfQr').innerHTML = ''; $('#tfQr').append(qr(r.uri)); $('#tfKey').textContent = r.secret.replace(/(.{4})/g, '$1 ').trim(); show('setup'); return; }
      if (mode === 'on-idle') return show('disable');
      const code = $('#tfCode').value.trim();
      if (!/^\d{6}$/.test(code)) return V.toast('6 अंकी code टाका');
      await V.api('admin/totp', { method: 'POST', body: { action: mode === 'setup' ? 'confirm' : 'disable', code } });
      V.toast(mode === 'setup' ? '2FA चालू झाले ✅' : '2FA बंद झाले'); $('#tfQr').innerHTML = ''; $('#tfKey').textContent = ''; load();
    } catch (e) { V.toast(e.message === 'wrong_otp' ? 'Code चुकीचा आहे. App मधला नवीन code टाका.' : 'झाले नाही: ' + e.message); }
  });
  $('#tfCancel').addEventListener('click', load);
  const prev = V.pages.settings; V.pages.settings = () => { if (prev) prev(); load(); };
})();

// Login: show the 2FA code box when the server asks for it
window.VYA.showOtp = () => { const o = document.getElementById('otp'); o.hidden = false; o.focus(); };

// ===== Settings: calculator rates (age relaxation, stamp duty, income tax) =====
(function () {
  const V = window.VYA, $ = (s) => document.querySelector(s);
  if (!$('#ccBox')) return;
  const split = (l) => l.split('|').map((x) => x.trim());
  const ageText = (a) => a.map((r) => [r.y, r.mr, r.hi, r.en].join(' | ')).join('\n');
  const stampText = (s) => s.areas.map((a) => [a.mr, a.hi, a.en, a.sd, a.women, a.reg, a.regCap].join(' | ')).join('\n');
  async function load() {
    try {
      const c = await (await fetch('/api/calc-config', { cache: 'no-store' })).json();
      $('#ccAge').value = ageText(c.age); $('#ccStamp').value = stampText(c.stamp); $('#ccStampOk').checked = !!c.stamp.verified;
      const tx = { ...c.tax }; $('#ccTaxOk').checked = !!tx.verified; delete tx.verified; $('#ccTax').value = JSON.stringify(tx, null, 1);
      $('#ccErr').textContent = '';
    } catch (e) {}
  }
  function collect() {
    const age = $('#ccAge').value.trim().split(/\n+/).filter(Boolean).map((l) => { const [y, mr, hi, en] = split(l); return { y: +y, mr, hi: hi || mr, en: en || mr }; });
    const areas = $('#ccStamp').value.trim().split(/\n+/).filter(Boolean).map((l) => { const [mr, hi, en, sd, women, reg, regCap] = split(l); return { mr, hi: hi || mr, en: en || mr, sd: +sd, women: +women, reg: +reg, regCap: +regCap }; });
    let tax = null; try { tax = JSON.parse($('#ccTax').value); tax.verified = $('#ccTaxOk').checked; } catch (e) { throw new Error('Income tax JSON चुकीचा आहे'); }
    return { calc_age: age, calc_stamp: { verified: $('#ccStampOk').checked, areas }, calc_tax: tax };
  }
  const MSG = { invalid_calc_age: 'भरती वय सवलत: प्रत्येक ओळ "वर्षे | मराठी | हिंदी | English" अशी हवी (वर्षे 0–30).', invalid_calc_stamp: 'मुद्रांक शुल्क: प्रत्येक ओळीत 7 भाग हवेत, टक्के आकड्यात.', invalid_calc_tax: 'Income tax: fy (उदा. 2026-27), cess, slabs तपासा. शेवटच्या slab ची मर्यादा null हवी.' };
  $('#ccSave').addEventListener('click', async () => {
    try { await V.api('admin/settings', { method: 'PUT', body: collect() }); V.toast('कॅल्क्युलेटर दर Save झाले ✅'); load(); }
    catch (e) { $('#ccErr').textContent = MSG[e.message] || e.message; }
  });
  $('#ccReset').addEventListener('click', async () => {
    if (!confirm('सर्व कॅल्क्युलेटर दर मूळ (default) करायचे?')) return;
    try { await V.api('admin/settings', { method: 'PUT', body: { calc_age: '', calc_stamp: '', calc_tax: '' } }); V.toast('मूळ दर परत आले'); load(); } catch (e) { $('#ccErr').textContent = e.message; }
  });
  const prev = V.pages.settings; V.pages.settings = () => { if (prev) prev(); load(); };
})();
