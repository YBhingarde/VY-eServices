// ===== Classic receipt (Marathi / Hindi / English) =====
(function () {
  const L = {
    mr: { title: 'पावती / RECEIPT', rno: 'पावती क्र.', date: 'दिनांक', name: 'ग्राहकाचे नाव', mobile: 'मोबाईल', addr: 'पत्ता', svc: 'सेवा', ref: 'अर्ज / Ref क्र.',
      sr: 'अ.क्र.', part: 'तपशील', amt: 'रक्कम (₹)', govt: 'शासकीय फी', govtN: 'संबंधित शासकीय विभागाला भरलेली', scharge: 'सेवा शुल्क', schargeN: 'VY E-Services', other: 'इतर शुल्क', disc: 'सूट (Discount)', total: 'एकूण रक्कम',
      words: 'अक्षरी रक्कम', mode: 'पेमेंट प्रकार', paid: 'भरलेली रक्कम', due: 'बाकी रक्कम', work: 'कामाचा स्टेटस',
      w: { received: 'मिळाले', in_progress: 'काम सुरू', done: 'पूर्ण' }, st: { paid: 'PAID', partial: 'PART PAID', pending: 'DUE' },
      note: 'सूचना:', n1: 'शासकीय फी संबंधित शासकीय विभागाला भरली जाते. सेवा शुल्क VY E-Services चे आहे.', n2: 'VY E-Services ही खाजगी ऑनलाईन सेवा आहे, शासकीय कार्यालय नाही.', n3: 'स्टेटस बघा:',
      sign: 'अधिकृत स्वाक्षरी', for: 'VY E-Services करिता', thanks: 'आमची सेवा घेतल्याबद्दल धन्यवाद! 🙏', upi: 'UPI ने पेमेंट', review: 'Google Review द्या' },
    hi: { title: 'रसीद / RECEIPT', rno: 'रसीद क्र.', date: 'दिनांक', name: 'ग्राहक का नाम', mobile: 'मोबाइल', addr: 'पता', svc: 'सेवा', ref: 'आवेदन / Ref क्र.',
      sr: 'क्र.', part: 'विवरण', amt: 'राशि (₹)', govt: 'सरकारी शुल्क', govtN: 'संबंधित सरकारी विभाग को जमा', scharge: 'सेवा शुल्क', schargeN: 'VY E-Services', other: 'अन्य शुल्क', disc: 'छूट (Discount)', total: 'कुल राशि',
      words: 'राशि शब्दों में', mode: 'भुगतान प्रकार', paid: 'भुगतान राशि', due: 'बाकी राशि', work: 'काम का स्टेटस',
      w: { received: 'प्राप्त', in_progress: 'काम जारी', done: 'पूरा' }, st: { paid: 'PAID', partial: 'PART PAID', pending: 'DUE' },
      note: 'सूचना:', n1: 'सरकारी शुल्क संबंधित सरकारी विभाग को जमा होता है. सेवा शुल्क VY E-Services का है.', n2: 'VY E-Services एक निजी ऑनलाइन सेवा है, सरकारी कार्यालय नहीं.', n3: 'स्टेटस देखें:',
      sign: 'अधिकृत हस्ताक्षर', for: 'VY E-Services के लिए', thanks: 'हमारी सेवा लेने के लिए धन्यवाद! 🙏', upi: 'UPI से भुगतान', review: 'Google Review दें' },
    en: { title: 'RECEIPT', rno: 'Receipt No.', date: 'Date', name: 'Customer Name', mobile: 'Mobile', addr: 'Address', svc: 'Service', ref: 'Application / Ref No.',
      sr: 'Sr.', part: 'Particulars', amt: 'Amount (₹)', govt: 'Government Fee', govtN: 'Paid to the concerned government department', scharge: 'Service Charge', schargeN: 'VY E-Services', other: 'Other Charges', disc: 'Discount', total: 'Total Amount',
      words: 'Amount in words', mode: 'Payment Mode', paid: 'Amount Paid', due: 'Balance Due', work: 'Work Status',
      w: { received: 'Received', in_progress: 'In progress', done: 'Completed' }, st: { paid: 'PAID', partial: 'PART PAID', pending: 'DUE' },
      note: 'Note:', n1: 'Government fee is paid to the concerned department. Service charge belongs to VY E-Services.', n2: 'VY E-Services is a private online service provider, not a government office.', n3: 'Track status:',
      sign: 'Authorised Signatory', for: 'For VY E-Services', thanks: 'Thank you for choosing us! 🙏', upi: 'Pay via UPI', review: 'Review us on Google' },
  };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dmy = (s) => (s ? s.split('-').reverse().join('/') : '');

  // Indian system: Rupees ... Only
  function words(num) {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (n) => (n < 20 ? a[n] : b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : ''));
    const three = (n) => (n >= 100 ? a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + two(n % 100) : '') : two(n));
    let n = Math.floor(num), p = Math.round((num - n) * 100), out = [];
    if (n === 0) out.push('Zero');
    const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
    if (cr) out.push(two(cr) + ' Crore'); if (lk) out.push(two(lk) + ' Lakh'); if (th) out.push(two(th) + ' Thousand'); if (n) out.push(three(n));
    return 'Rupees ' + out.join(' ') + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
  }
  function qrCanvas(text) {
    const c = document.createElement('canvas'); if (typeof qrcode === 'undefined') return c;
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), s = 6; c.width = c.height = n * s;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#0A2463';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(k * s, r * s, s, s);
    return c;
  }

  let B = null, lang = localStorage.getItem('vy_rc_lang') || 'mr', fmt = localStorage.getItem('vy_rc_fmt') || 'a4';
  const upiLink = (due) => `upi://pay?pa=${encodeURIComponent(VY.upiId)}&pn=${encodeURIComponent('VY E-Services')}&am=${due.toFixed(2)}&cu=INR&tn=${encodeURIComponent(B.receipt_no)}`;
  // Compact receipt for 58 mm thermal printers
  function renderThermal() {
    const T = L[lang], b = B, due = Math.max(0, b.total - b.paid);
    const row = (k, v, cls = '') => `<div class="row ${cls}"><span>${k}</span><span>${v}</span></div>`;
    $('#out').innerHTML = `<div class="th">
      <div class="c"><h2>VY E-SERVICES</h2><small>📞 ${esc(VY.phone)} · ${esc(location.host)}</small></div><div class="hr"></div>
      <div class="c big">${T.title}</div>
      ${row(T.rno, esc(b.receipt_no))}${row(T.date, dmy(b.bill_date))}${row(T.name, esc(b.customer_name))}${row(T.mobile, esc(b.mobile))}
      <div>${T.svc}: <b>${esc(b.service_name)}</b></div>${b.ref_no ? `<div>${T.ref}: ${esc(b.ref_no)}</div>` : ''}<div class="hr"></div>
      ${b.govt_fee ? row(T.govt, money(b.govt_fee)) : ''}${row(T.scharge, money(b.service_charge))}${b.other_charge ? row(T.other, money(b.other_charge)) : ''}${b.discount ? row(T.disc, '− ' + money(b.discount)) : ''}
      <div class="hr"></div>${row(T.total, '₹ ' + money(b.total), 'big')}${row(T.paid + ' (' + esc(b.payment_mode || '-') + ')', money(b.paid))}${due > 0 ? row(T.due, money(due), 'big') : ''}
      ${row(T.work, T.w[b.work_status])}<div class="hr"></div>
      <div id="thQr"></div><div class="c"><small>${T.n3} ${esc(location.host)}/#status</small><br><b>${T.thanks}</b></div></div>`;
    if (VY.upiId && due > 0) { const q = qrCanvas(upiLink(due)); $('#thQr').append(q); $('#thQr').insertAdjacentHTML('beforeend', `<div class="c"><small>${T.upi} ₹${money(due)}</small></div>`); }
  }
  function render() {
    document.getElementById('pageCss').textContent = fmt === 't58' ? '@page { size: 58mm auto; margin: 0; } @media print { .th { box-shadow: none; width: 58mm; } body { padding: 0; } }' : '@page { size: A4; margin: 10mm; }';
    document.querySelectorAll('#fmt button').forEach((x) => x.classList.toggle('active', x.dataset.f === fmt));
    if (fmt === 't58') { document.querySelectorAll('#lang button').forEach((x) => x.classList.toggle('active', x.dataset.l === lang)); return renderThermal(); }
    const T = L[lang], b = B, due = Math.max(0, b.total - b.paid);
    document.documentElement.lang = lang;
    document.title = `${b.receipt_no} | ${T.title}`;
    let i = 0;
    const rows = [];
    if (b.govt_fee) rows.push(`<tr><td class="c">${++i}</td><td>${T.govt}<small>${T.govtN}</small></td><td class="r">${money(b.govt_fee)}</td></tr>`);
    rows.push(`<tr><td class="c">${++i}</td><td>${T.scharge}<small>${esc(b.service_name)}</small></td><td class="r">${money(b.service_charge)}</td></tr>`);
    if (b.other_charge) rows.push(`<tr><td class="c">${++i}</td><td>${T.other}${b.other_label ? `<small>${esc(b.other_label)}</small>` : ''}</td><td class="r">${money(b.other_charge)}</td></tr>`);
    if (b.discount) rows.push(`<tr class="disc"><td class="c">${++i}</td><td>${T.disc}</td><td class="r">− ${money(b.discount)}</td></tr>`);

    $('#out').innerHTML = `
    <div class="sheet"><div class="frame">
      <div class="stamp ${b.pay_status}">${T.st[b.pay_status]}</div>
      <div class="hdr">
        <img src="../images/logo/vy-logo.png" alt="VY E-Services">
        <div class="biz"><h1>VY E-SERVICES</h1><div class="tag">Your Success, Our Support</div>
          <div class="ct">📞 ${VY.phone} &nbsp;|&nbsp; ✉ ${esc(VY.email)}<br>🌐 ${esc(location.host)}</div></div>
      </div>
      <div class="title-band"><span>${T.title}</span></div>
      <div class="info">
        <div><b>${T.rno}</b><span>${esc(b.receipt_no)}</span></div>
        <div><b>${T.date}</b><span>${dmy(b.bill_date)}</span></div>
        <div><b>${T.name}</b><span>${esc(b.customer_name)}</span></div>
        <div><b>${T.mobile}</b><span>${esc(b.mobile)}</span></div>
        ${b.address ? `<div class="full"><b>${T.addr}</b><span>${esc(b.address)}</span></div>` : ''}
        <div class="full"><b>${T.svc}</b><span>${esc(b.service_name)}</span></div>
        ${b.ref_no ? `<div class="full"><b>${T.ref}</b><span>${esc(b.ref_no)}</span></div>` : ''}
      </div>
      <table class="items">
        <thead><tr><th class="c">${T.sr}</th><th>${T.part}</th><th class="r">${T.amt}</th></tr></thead>
        <tbody>${rows.join('')}<tr class="tot"><td></td><td>${T.total}</td><td class="r">₹ ${money(b.total)}</td></tr></tbody>
      </table>
      <div class="words"><b>${T.words}:</b> ${words(b.total)}</div>
      <div class="pay">
        <div><small>${T.mode}</small><b>${esc(b.payment_mode || '-')}</b></div>
        <div><small>${T.paid}</small><b>₹ ${money(b.paid)}</b></div>
        <div class="${due > 0 ? 'due' : ''}"><small>${T.due}</small><b>₹ ${money(due)}</b></div>
        <div><small>${T.work}</small><b>${T.w[b.work_status]}</b></div>
      </div>
      <div class="foot">
        <div class="qrs" id="qrs"></div>
        <div class="notes"><b>${T.note}</b> ${T.n1}<br>${T.n2}<br>${T.n3} ${esc(location.host)}/#status</div>
        <div class="sign"><div class="line">${T.sign}</div><small>${T.for}</small></div>
      </div>
      <div class="thanks">${T.thanks}</div>
    </div></div>`;
    const qrs = $('#qrs');
    if (VY.upiId && due > 0) {
      const d = document.createElement('div'); d.className = 'qr';
      d.append(qrCanvas(upiLink(due)), `${T.upi} ₹${money(due)}`);
      qrs.append(d);
    }
    if (VY.googleReviewLink) { const d = document.createElement('div'); d.className = 'qr'; d.append(qrCanvas(VY.googleReviewLink), T.review); qrs.append(d); }
    document.querySelectorAll('#lang button').forEach((x) => x.classList.toggle('active', x.dataset.l === lang));
  }

  document.getElementById('fmt').addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; fmt = x.dataset.f; localStorage.setItem('vy_rc_fmt', fmt); if (B) render(); });
  document.getElementById('lang').addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; lang = x.dataset.l; localStorage.setItem('vy_rc_lang', lang); if (B) render(); });
  $('#waBtn').addEventListener('click', () => {
    if (!B) return; const T = L[lang], due = Math.max(0, B.total - B.paid);
    const msg = `${T.title} – VY E-Services\n${T.rno}: ${B.receipt_no}\n${T.date}: ${dmy(B.bill_date)}\n${T.svc}: ${B.service_name}${B.ref_no ? `\n${T.ref}: ${B.ref_no}` : ''}\n\n${B.govt_fee ? `${T.govt}: ₹${money(B.govt_fee)}\n` : ''}${T.scharge}: ₹${money(B.service_charge)}${B.other_charge ? `\n${T.other}: ₹${money(B.other_charge)}` : ''}${B.discount ? `\n${T.disc}: − ₹${money(B.discount)}` : ''}\n*${T.total}: ₹${money(B.total)}*\n${T.paid}: ₹${money(B.paid)}${due ? `\n${T.due}: ₹${money(due)}` : ' ✅'}\n\n${T.n3} ${location.origin}/#status${B.work_status === 'done' ? `\n⭐ Review: ${location.origin}/?review=1` : ''}\n${T.thanks}`;
    window.open(`https://wa.me/91${B.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
  });

  (async () => {
    const id = new URLSearchParams(location.search).get('id');
    try { // contact / UPI details saved in Admin > Settings
      const st = (await (await fetch('/api/site')).json()).settings || {};
      VY.phone = st.phone || VY.phone; VY.email = st.email || VY.email; VY.whatsapp = st.whatsapp || VY.whatsapp;
      VY.upiId = st.upi_id || ''; VY.googleReviewLink = st.google_review_link || VY.googleReviewLink;
    } catch (e) { VY.upiId = ''; } // no UPI ID in Settings → no UPI QR
    try {
      const r = await fetch('/api/admin/bills/' + encodeURIComponent(id), { credentials: 'same-origin' });
      if (r.status === 401) { location.href = 'index.html'; return; }
      const j = await r.json(); if (!j.ok) throw 0;
      B = j.item; render();
    } catch (e) { $('#out').innerHTML = '<div class="msg">पावती सापडली नाही.</div>'; }
  })();
})();
