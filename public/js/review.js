// ===== Review popup (shared by the home page and the tools page) =====
Object.assign(I18N.mr, {
  'rv.title': 'ग्राहकांचे अभिप्राय', 'rv.sub': 'आमच्या सेवा आणि मोफत टूल्सबद्दल लोक काय म्हणतात.', 'rv.give': 'Review द्या', 'rv.empty': 'अजून review नाही. पहिला review तुम्ही द्या!',
  'rv.count': '{n} reviews', 'rv.ask': 'हे उपयोगी पडलं का?', 'rv.askSub': 'तुमचा छोटासा review इतरांना मदत करतो. तो तुमच्या नावासह website वर दिसेल.',
  'rv.rate': 'Rating निवडा', 'rv.name': 'तुमचे नाव', 'rv.comment': 'तुमचा अनुभव (optional)', 'rv.submit': 'Review पाठवा', 'rv.later': 'नंतर',
  'rv.thanks': 'धन्यवाद! 🙏 तुमचा review website वर दिसू लागला आहे.', 'rv.thanksPending': 'धन्यवाद! 🙏 तपासणीनंतर तुमचा review website वर दिसेल.',
  'rv.err': 'Review पाठवता आला नाही. नंतर पुन्हा प्रयत्न करा.', 'rv.errRate': 'Rating आणि नाव टाका', 'rv.errMany': 'आज खूप reviews आले आहेत. उद्या पुन्हा प्रयत्न करा.', 'rv.errLink': 'Review मध्ये link टाकू नका',
  'rv.tool': 'Tool', 'rv.google': 'Google वर review द्या',
});
Object.assign(I18N.hi, {
  'rv.title': 'ग्राहकों की राय', 'rv.sub': 'हमारी सेवाओं और मुफ़्त टूल्स के बारे में लोग क्या कहते हैं.', 'rv.give': 'Review दें', 'rv.empty': 'अभी कोई review नहीं. पहला review आप दें!',
  'rv.count': '{n} reviews', 'rv.ask': 'क्या यह उपयोगी रहा?', 'rv.askSub': 'आपका छोटा सा review दूसरों की मदद करता है. यह आपके नाम के साथ वेबसाइट पर दिखेगा.',
  'rv.rate': 'Rating चुनें', 'rv.name': 'आपका नाम', 'rv.comment': 'आपका अनुभव (optional)', 'rv.submit': 'Review भेजें', 'rv.later': 'बाद में',
  'rv.thanks': 'धन्यवाद! 🙏 आपका review वेबसाइट पर दिखने लगा है.', 'rv.thanksPending': 'धन्यवाद! 🙏 जाँच के बाद आपका review वेबसाइट पर दिखेगा.',
  'rv.err': 'Review नहीं भेजा जा सका. बाद में फिर कोशिश करें.', 'rv.errRate': 'Rating और नाम डालें', 'rv.errMany': 'आज बहुत reviews आ चुके हैं. कल फिर कोशिश करें.', 'rv.errLink': 'Review में link न डालें',
  'rv.tool': 'Tool', 'rv.google': 'Google पर review दें',
});
Object.assign(I18N.en, {
  'rv.title': 'Customer reviews', 'rv.sub': 'What people say about our services and free tools.', 'rv.give': 'Write a review', 'rv.empty': 'No reviews yet. Be the first!',
  'rv.count': '{n} reviews', 'rv.ask': 'Was this helpful?', 'rv.askSub': 'A short review helps others. It will appear on the website with your name.',
  'rv.rate': 'Choose a rating', 'rv.name': 'Your name', 'rv.comment': 'Your experience (optional)', 'rv.submit': 'Send review', 'rv.later': 'Later',
  'rv.thanks': 'Thank you! 🙏 Your review is now live on the website.', 'rv.thanksPending': 'Thank you! 🙏 Your review will appear after a quick check.',
  'rv.err': 'Could not send the review. Please try again later.', 'rv.errRate': 'Add a rating and your name', 'rv.errMany': 'Too many reviews today. Please try again tomorrow.', 'rv.errLink': 'Please don\'t add links',
  'rv.tool': 'Tool', 'rv.google': 'Review us on Google',
});

window.VYReview = (function () {
  let el = null, rating = 0, tool = '', onDone = null;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const done = () => { try { return localStorage.getItem('vy_reviewed') === '1'; } catch (e) { return false; } };

  function build() {
    el = document.createElement('div');
    el.className = 'modal-bg rv-modal';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="modal">
      <button class="x" data-close aria-label="Close"><i class="ti ti-x"></i></button>
      <div class="rv-head"><span class="rv-emoji">⭐</span></div>
      <h3 data-t="rv.ask"></h3><p data-t="rv.askSub"></p>
      <div class="rv-stars" role="radiogroup">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n}">★</button>`).join('')}</div>
      <input class="input" id="rvName" maxlength="40" autocomplete="name">
      <textarea class="input" id="rvText" maxlength="300" rows="3"></textarea>
      <div class="err" id="rvErr"></div>
      <div class="mbtns"><button class="btn btn-primary" id="rvSend"><i class="ti ti-send"></i><span data-t="rv.submit"></span></button><button class="btn btn-ghost" data-close><span data-t="rv.later"></span></button></div>
      <div class="rv-ok" id="rvOk" hidden></div>
    </div>`;
    document.body.append(el);
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
    el.querySelector('.rv-stars').addEventListener('click', (e) => { const b = e.target.closest('[data-star]'); if (b) setRating(+b.dataset.star); });
    el.querySelector('.rv-stars').addEventListener('mouseover', (e) => { const b = e.target.closest('[data-star]'); if (b) paint(+b.dataset.star); });
    el.querySelector('.rv-stars').addEventListener('mouseleave', () => paint(rating));
    el.querySelector('#rvSend').addEventListener('click', send);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('open')) close(); });
  }
  function texts() {
    el.querySelectorAll('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t)));
    el.querySelector('#rvName').placeholder = t('rv.name');
    el.querySelector('#rvText').placeholder = t('rv.comment');
  }
  const paint = (n) => el.querySelectorAll('[data-star]').forEach((b) => b.classList.toggle('on', +b.dataset.star <= n));
  const setRating = (n) => { rating = n; paint(n); el.querySelector('#rvErr').textContent = ''; };

  function open(opts = {}) {
    if (!el) build();
    tool = opts.tool || ''; onDone = opts.onDone || null; rating = 0; paint(0);
    texts();
    el.querySelector('#rvErr').textContent = '';
    el.querySelector('#rvOk').hidden = true;
    el.querySelectorAll('.rv-stars, #rvName, #rvText, .mbtns').forEach((n) => (n.style.display = ''));
    requestAnimationFrame(() => el.classList.add('open'));
  }
  function close() { if (el) el.classList.remove('open'); }

  async function send() {
    const name = el.querySelector('#rvName').value.trim(), comment = el.querySelector('#rvText').value.trim(), err = el.querySelector('#rvErr');
    if (!rating || name.length < 2) { err.textContent = t('rv.errRate'); return; }
    const btn = el.querySelector('#rvSend'); btn.disabled = true;
    try {
      const r = await fetch('/api/reviews', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, rating, comment, tool, lang: getLang() }) });
      const j = await r.json();
      if (!j.ok) { err.textContent = t(j.error === 'too_many' ? 'rv.errMany' : j.error === 'links_not_allowed' ? 'rv.errLink' : 'rv.err'); return; }
      try { localStorage.setItem('vy_reviewed', '1'); } catch (e) {}
      el.querySelectorAll('.rv-stars, #rvName, #rvText, .mbtns').forEach((n) => (n.style.display = 'none'));
      const ok = el.querySelector('#rvOk'); ok.hidden = false; ok.textContent = t(j.status === 'approved' ? 'rv.thanks' : 'rv.thanksPending');
      if (onDone) onDone({ name, rating, comment, tool, status: j.status });
      setTimeout(close, 2600);
    } catch (e) { err.textContent = t('rv.err'); }
    finally { btn.disabled = false; }
  }

  // Ask once per session, and never again after a review was sent
  function maybePrompt(toolName, delay = 1400) {
    if (done()) return;
    try { if (sessionStorage.getItem('vy_rv_asked')) return; sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {}
    setTimeout(() => open({ tool: toolName }), delay);
  }

  // One review card. dup = a repeated copy inside a marquee (hidden from screen readers)
  function card(r, dup) {
    const d = String(r.created_at || '').slice(0, 10).split('-').reverse().join('/');
    return `<article class="rv-card${dup ? ' dup' : ''}"${dup ? ' aria-hidden="true"' : ''}>
      <i class="ti ti-quote rv-q"></i>
      <span class="rv-st">${'★'.repeat(r.rating)}<i>${'★'.repeat(5 - r.rating)}</i></span>
      ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}
      <div class="rv-top"><span class="rv-ava">${esc((r.name || '?').trim().charAt(0).toUpperCase())}</span>
        <span><b>${esc(r.name)}</b><small>${d}</small></span>
        ${r.tool ? `<span class="rv-tool"><i class="ti ti-tools"></i>${esc(r.toolLabel || r.tool)}</span>` : ''}</div>
    </article>`;
  }

  return { open, close, maybePrompt, card, done };
})();
