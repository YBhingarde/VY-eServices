// Pages rendered by the Worker (bharti / yojana / blog / links): language memory, share, toast
(function () {
  const params = new URLSearchParams(location.search);
  const cur = document.documentElement.lang || 'mr';
  // Same language as the rest of the website: follow the visitor's saved choice when the URL has none
  try {
    const saved = localStorage.getItem('vy_lang');
    if (!params.has('lang') && (saved === 'hi' || saved === 'en') && saved !== cur) {
      params.set('lang', saved); location.replace(location.pathname + '?' + params.toString() + location.hash); return;
    }
    if (params.has('lang') || cur === 'mr') localStorage.setItem('vy_lang', cur);
  } catch (e) { /* private mode */ }
  document.addEventListener('click', (e) => {
    const l = e.target.closest('[data-lang-btn]');
    if (l) { try { localStorage.setItem('vy_lang', l.dataset.langBtn); } catch (err) { /* ignore */ } }
  });

  function toast(msg) {
    const el = document.getElementById('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200);
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-share]'); if (!b) return;
    const url = location.href.split('#')[0], title = b.dataset.title || document.title;
    if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (err) { if (err && err.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(title + '\n' + url); toast(document.body.dataset.copied || '✅'); } catch (err) { /* ignore */ }
  });
})();
