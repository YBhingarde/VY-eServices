// ===== Marathi / Hindi tools: Kruti Dev <-> Unicode converter and phonetic typing =====
// The conversion logic lives in js/lang-core.js (window.VYLang); everything runs in the browser.
(function () {
  const { $, $$, esc, toast } = VYT;
  const L = window.VYLang;
  const host = $('#moreTools');
  const head = (id, sub) => `<h2><span class="ic"></span><span data-i18n="tl.${id}"></span></h2><p class="lead" data-i18n="${sub}"></p>`;
  const btn = (id, icon, key, cls = 'btn-ghost btn-sm') => `<button type="button" class="btn ${cls}" id="${id}"><i class="ti ${icon}"></i><span data-i18n="${key}"></span></button>`;
  const copy = async (text) => {
    if (!text) return;
    try { await navigator.clipboard.writeText(text); } catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast(t('tp.copied'));
  };

  host.insertAdjacentHTML('beforeend', `
  <section class="tool glass" data-tool="kruti" hidden>
    <div>${head('kruti', 'kr.sub')}
      <div class="chips tabs" id="krDir" role="tablist"><button type="button" class="chip on" data-dir="k2u" data-i18n="kr.k2u"></button><button type="button" class="chip" data-dir="u2k" data-i18n="kr.u2k"></button></div>
      <div class="field"><label for="krIn" id="krInL"></label><textarea class="input lg-ta" id="krIn" rows="7" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="50000"></textarea></div>
      <div class="lg-bar">${btn('krSample', 'ti-bulb', 'kr.sample')}${btn('krClear', 'ti-trash', 'wc.clear')}</div>
    </div>
    <div>
      <div class="field"><label for="krOut" id="krOutL"></label><textarea class="input lg-ta" id="krOut" rows="7" readonly spellcheck="false"></textarea></div>
      <div class="lg-bar">${btn('krCopy', 'ti-copy', 'wd.copy', 'btn-navy btn-sm')}${btn('krSwap', 'ti-arrows-exchange', 'kr.swap')}</div>
      <p class="note" data-i18n="kr.font"></p>
    </div>
  </section>

  <section class="tool glass" data-tool="phonetic" hidden>
    <div>${head('phonetic', 'ph.sub')}
      <div class="chips tabs" id="phLang" role="tablist"><button type="button" class="chip on" data-pl="mr" data-i18n="ph.mr"></button><button type="button" class="chip" data-pl="hi" data-i18n="ph.hi"></button></div>
      <div class="field"><label for="phIn" data-i18n="ph.in"></label><textarea class="input lg-ta" id="phIn" rows="5" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" maxlength="20000" data-i18n-ph="ph.ph"></textarea></div>
      <label class="chk"><input type="checkbox" id="phDig"><span data-i18n="ph.digits"></span></label>
      <div class="field"><label for="phOut" data-i18n="ph.out"></label><textarea class="input lg-ta lg-dev" id="phOut" rows="5" readonly></textarea></div>
      <div class="lg-bar">${btn('phCopy', 'ti-copy', 'wd.copy', 'btn-navy btn-sm')}${btn('phClear', 'ti-trash', 'wc.clear')}</div>
    </div>
    <div>
      <h3 class="lg-h" data-i18n="ph.help"></h3>
      <p class="note" data-i18n="ph.tips"></p>
      <div id="phHelp"></div>
    </div>
  </section>`);

  // ---------- Kruti Dev <-> Unicode ----------
  let dir = 'k2u';
  const SAMPLE = { k2u: "Hkkjr ljdkj] egkjk\"Vª 'kklu- dk;kZy;kps dk;Z] ijh{kk vkf.k Kku] Jh x.ks'k-", u2k: 'भारत सरकार, महाराष्ट्र शासन. कार्यालयाचे कार्य, परीक्षा आणि ज्ञान, श्री गणेश.' };
  function krLabels() {
    $('#krInL').textContent = t(dir === 'k2u' ? 'kr.inK' : 'kr.inU');
    $('#krOutL').textContent = t(dir === 'k2u' ? 'kr.outU' : 'kr.outK');
    $('#krIn').placeholder = t(dir === 'k2u' ? 'kr.phK' : 'kr.phU');
    $('#krIn').classList.toggle('lg-dev', dir === 'u2k'); $('#krOut').classList.toggle('lg-dev', dir === 'k2u');
  }
  function krRun() { const v = $('#krIn').value; $('#krOut').value = v ? (dir === 'k2u' ? L.k2u(v) : L.u2k(v)) : ''; }
  function krDir(d) { dir = d; $$('#krDir .chip').forEach((c) => c.classList.toggle('on', c.dataset.dir === d)); krLabels(); krRun(); }
  $('#krDir').addEventListener('click', (e) => { const c = e.target.closest('[data-dir]'); if (c) krDir(c.dataset.dir); });
  $('#krIn').addEventListener('input', krRun);
  $('#krSample').addEventListener('click', () => { $('#krIn').value = SAMPLE[dir]; krRun(); });
  $('#krClear').addEventListener('click', () => { $('#krIn').value = ''; krRun(); $('#krIn').focus(); });
  $('#krCopy').addEventListener('click', () => copy($('#krOut').value));
  // put the result back as input and flip the direction (handy to check a round trip)
  $('#krSwap').addEventListener('click', () => { const v = $('#krOut').value; krDir(dir === 'k2u' ? 'u2k' : 'k2u'); $('#krIn').value = v; krRun(); });

  // ---------- phonetic typing ----------
  let plang = 'mr';
  const phRun = () => { $('#phOut').value = L.phon($('#phIn').value, { lang: plang, digits: $('#phDig').checked }); };
  $('#phLang').addEventListener('click', (e) => {
    const c = e.target.closest('[data-pl]'); if (!c) return;
    plang = c.dataset.pl; $$('#phLang .chip').forEach((x) => x.classList.toggle('on', x === c)); phHelp(); phRun();
  });
  $('#phIn').addEventListener('input', phRun); $('#phDig').addEventListener('change', phRun);
  $('#phCopy').addEventListener('click', () => copy($('#phOut').value));
  $('#phClear').addEventListener('click', () => { $('#phIn').value = ''; phRun(); $('#phIn').focus(); });

  // Key help table built from the same tables the converter uses, so it can never go out of date
  function phHelp() {
    const cell = (k, v) => `<span class="lg-key"><b>${esc(k)}</b>${esc(v)}</span>`;
    const group = (title, list) => `<h4 class="lg-sub">${esc(title)}</h4><div class="lg-keys">${list.join('')}</div>`;
    const byVal = (obj, pick) => { const m = new Map(); for (const [k, v] of Object.entries(obj)) { const val = pick(v); m.set(val, (m.get(val) ? m.get(val) + ' / ' : '') + k); } return [...m].map(([v, k]) => cell(k, v)); };
    const cons = Object.assign({}, L.P_CONS, plang === 'hi' ? { z: 'ज़' } : {});
    $('#phHelp').innerHTML = group(t('ph.vow'), byVal(L.P_VOW, (v) => v[0] + (v[1] ? ' ' + 'क' + v[1] : ''))) + group(t('ph.cons'), byVal(cons, (v) => v)) +
      group(t('ph.marks'), byVal(L.P_MARK, (v) => (/^[\u0901-\u0903]$/.test(v) ? 'क' + v : v)).concat(cell('~', 'क्'), cell('{ }', 'English')));
  }
  function refresh() { krLabels(); phHelp(); }
  refresh();
  document.addEventListener('langchange', refresh);
})();
