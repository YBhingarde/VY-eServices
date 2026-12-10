// Light / dark theme. Loaded in <head> so the saved theme is applied before the page paints.
// Light is the default (the phone's own dark setting is not followed); the choice is saved as vy_theme.
(function () {
  const KEY = 'vy_theme', root = document.documentElement;
  let mode = 'light';
  try { if (localStorage.getItem(KEY) === 'dark') mode = 'dark'; } catch (e) {}
  // server-rendered pages give the labels as data attributes; the home / tools pages use t() from i18n.js
  const label = (b) => {
    const own = mode === 'dark' ? b.dataset.lightLabel : b.dataset.darkLabel;
    if (own) return own;
    const k = mode === 'dark' ? 'theme.light' : 'theme.dark';
    return typeof t === 'function' ? t(k) : mode === 'dark' ? 'Light mode' : 'Dark mode';
  };
  function paint() {
    document.querySelectorAll('[data-theme-btn]').forEach((b) => {
      b.innerHTML = `<i class="ti ${mode === 'dark' ? 'ti-sun' : 'ti-moon'}"></i>`;
      b.setAttribute('aria-label', label(b)); b.title = label(b); b.setAttribute('aria-pressed', mode === 'dark');
    });
  }
  function apply(m) {
    mode = m;
    if (m === 'dark') root.dataset.theme = 'dark'; else delete root.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = m === 'dark' ? '#0B1220' : '#0A2463';
    paint();
  }
  apply(mode);
  document.addEventListener('DOMContentLoaded', () => {
    apply(mode);
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-theme-btn]')) return;
      apply(mode === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(KEY, mode); } catch (err) {}
    });
  });
  document.addEventListener('langchange', paint);
})();
