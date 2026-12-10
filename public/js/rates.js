// Rate card: services marked "show price" in Admin > Services
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wa = (text) => `https://wa.me/${VY.whatsapp}?text=${encodeURIComponent(text)}`;
  const inr = (n) => Math.round(n).toLocaleString('en-IN');
  let LIST = null;
  function render() {
    $('#waFloat').href = wa(t('wa.hello'));
    if (!LIST) return;
    const rows = LIST.filter((s) => s.show_price && s.service_charge != null);
    $('#rateGrid').innerHTML = rows.length ? rows.map((s) => {
      const name = s.name_mr ? pick(s, 'name') : s.key, d = s.desc_mr ? pick(s, 'desc') : '';
      return `<article class="rate glass">
        <div class="top"><span class="ic" style="background:linear-gradient(135deg,${esc(s.color || '#FF7A00,#FF4D00')})"><i class="ti ${esc(s.icon || 'ti-file-text')}"></i></span><b>${esc(name)}</b></div>
        ${d ? `<div class="d">${esc(d)}</div>` : ''}
        <div class="amt"><span>${esc(t('rates.fee'))}<em>₹${inr(s.service_charge)}</em></span>${s.govt_fee > 0 ? `<span>${esc(t('rates.govt'))}<em style="color:var(--navy)">₹${inr(s.govt_fee)}</em></span>` : ''}</div>
        <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${wa(t('wa.service', { s: name }))}"><i class="ti ti-brand-whatsapp"></i>${esc(t('rates.ask'))}</a>
      </article>`; }).join('') : `<div class="empty glass">${esc(t('rates.empty'))}</div>`;
  }
  document.querySelectorAll('[data-lang-btn]').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.langBtn)));
  document.addEventListener('langchange', render);
  applyLang();
  fetch('/api/site').then((r) => r.json()).then((j) => {
    const st = j.settings || {}; if (st.whatsapp) VY.whatsapp = st.whatsapp;
    LIST = j.services || []; render();
  }).catch(() => { LIST = []; render(); });
})();
