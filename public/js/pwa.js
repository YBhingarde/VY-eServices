// PWA: register the service worker and show an "Install app" button when the browser allows it
(function () {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }
  let ev = null;
  const btns = () => document.querySelectorAll('#pwaBtn, [data-pwa-install]');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); ev = e;
    btns().forEach((b) => { b.hidden = false; });
  });
  window.addEventListener('appinstalled', () => { ev = null; btns().forEach((b) => { b.hidden = true; }); });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#pwaBtn, [data-pwa-install]'); if (!b || !ev) return;
    ev.prompt();
    try { await ev.userChoice; } catch (err) { /* ignore */ }
    ev = null; btns().forEach((x) => { x.hidden = true; });
  });
})();
