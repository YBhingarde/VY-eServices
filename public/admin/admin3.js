// ===== Admin: yojana / blog / important links / tool usage + Telegram settings (Phase 5) =====
(function () {
  const V = window.VYA, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const { api, toast, esc, dmy } = V;
  if (!$('#p-content')) return;
  const PF = $('#poForm'), LF = $('#lkForm');
  let KIND = 'yojana', POSTS = [], PO_EDIT = null, LINKS = [], LK_EDIT = null;
  const KNAME = { yojana: 'योजना', blog: 'ब्लॉग लेख' };
  const ERR = { invalid: 'माहिती तपासा: मराठी Title हवे, लिंक https:// ने सुरू हवी, किमान वय ≤ कमाल वय.' };
  const msg = (e) => ERR[e.message] || e.message;
  const formData = (F) => { const d = Object.fromEntries(new FormData(F)); d.active = F.elements.active.checked ? 1 : 0; return d; };

  // ---------- tabs ----------
  function showKind(k) {
    KIND = k;
    $$('#poKind button').forEach((b) => b.classList.toggle('active', b.dataset.v === k));
    $('#poPane').hidden = !(k === 'yojana' || k === 'blog'); $('#lkPane').hidden = k !== 'links'; $('#usPane').hidden = k !== 'usage';
    $('#poNew').hidden = k === 'usage';
    $('#poNew').lastChild.textContent = k === 'links' ? 'नवीन लिंक' : k === 'blog' ? 'नवीन लेख' : 'नवीन योजना';
    if (k === 'yojana' || k === 'blog') { clearPost(); loadPosts(); }
    if (k === 'links') { clearLink(); loadLinks(); }
    if (k === 'usage') loadUsage();
  }
  $('#poKind').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) showKind(b.dataset.v); });
  $('#poNew').addEventListener('click', () => { if (KIND === 'links') { clearLink(); LF.elements.title_mr.focus(); } else { clearPost(); PF.elements.title_mr.focus(); } });

  // ---------- posts ----------
  function clearPost() {
    PO_EDIT = null; PF.reset(); PF.elements.active.checked = true; $('#poErr').textContent = '';
    $('#poTitle').textContent = 'नवीन ' + KNAME[KIND]; $$('.po-elig').forEach((x) => (x.hidden = KIND !== 'yojana'));
  }
  $('#poClear').addEventListener('click', clearPost);
  async function loadPosts() {
    try { POSTS = (await api('admin/posts?kind=' + KIND)).items; } catch (e) { return; }
    $('#poList').innerHTML = POSTS.length ? POSTS.map((p) => `<div class="item" data-id="${p.id}">
        <label class="switch" title="Website वर दाखवा"><input type="checkbox" data-toggle ${p.active ? 'checked' : ''}><span></span></label>
        <div class="grow"><b>${esc(p.title_mr)}</b><small>${dmy(String(p.updated_at).slice(0, 10))}</small></div>
        <div class="acts"><a href="${esc(p.url)}" target="_blank" rel="noopener" title="Website page"><i class="ti ti-external-link"></i></a><button data-edit title="Edit"><i class="ti ti-edit"></i></button><button data-del class="del" title="Delete"><i class="ti ti-trash"></i></button></div>
      </div>`).join('') : `<div style="color:var(--muted)">अजून ${KNAME[KIND]} नाही</div>`;
  }
  $('#poList').addEventListener('click', async (e) => {
    const it = e.target.closest('.item'); if (!it) return;
    const id = +it.dataset.id;
    if (e.target.closest('[data-edit]')) {
      const p = (await api('admin/posts/' + id)).item;
      clearPost(); PO_EDIT = id; $('#poTitle').textContent = 'Edit: ' + p.title_mr;
      Object.keys(p).forEach((k) => { const el = PF.elements[k]; if (el && el.type !== 'checkbox') el.value = p[k] ?? ''; });
      PF.elements.active.checked = !!p.active; PF.scrollIntoView({ behavior: 'smooth' });
    }
    if (e.target.closest('[data-del]') && confirm('हा लेख delete करायचा?')) { await api('admin/posts/' + id, { method: 'DELETE' }); toast('Delete झाले'); if (PO_EDIT === id) clearPost(); loadPosts(); }
  });
  $('#poList').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-toggle]')) return;
    const id = +e.target.closest('.item').dataset.id, p = (await api('admin/posts/' + id)).item;
    await api('admin/posts/' + id, { method: 'PUT', body: { ...p, active: e.target.checked ? 1 : 0 } });
    toast(e.target.checked ? 'Website वर दिसेल ✅' : 'Website वरून लपवले');
  });
  PF.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = { ...formData(PF), kind: KIND };
    if (!d.title_mr.trim()) { $('#poErr').textContent = 'मराठी Title आवश्यक आहे.'; return; }
    try {
      if (PO_EDIT) await api('admin/posts/' + PO_EDIT, { method: 'PUT', body: d });
      else PO_EDIT = (await api('admin/posts', { method: 'POST', body: d })).id;
      $('#poErr').textContent = ''; $('#poTitle').textContent = 'Edit: ' + d.title_mr; toast('Save झाले, website वर live ✅'); loadPosts();
    } catch (err) { $('#poErr').textContent = 'Save झाले नाही: ' + msg(err); }
  });

  // ---------- important links ----------
  const GRP = { job: 'भरती / परीक्षा', edu: 'शिक्षण / निकाल', id: 'ओळखपत्र / दाखले', other: 'इतर' };
  function clearLink() { LK_EDIT = null; LF.reset(); LF.elements.active.checked = true; LF.elements.sort.value = 0; $('#lkErr').textContent = ''; $('#lkTitle').textContent = 'नवीन लिंक'; }
  $('#lkClear').addEventListener('click', clearLink);
  async function loadLinks() {
    try { LINKS = (await api('admin/links')).items; } catch (e) { return; }
    $('#lkList').innerHTML = LINKS.length ? LINKS.map((l) => `<div class="item" data-id="${l.id}">
        <label class="switch" title="Website वर दाखवा"><input type="checkbox" data-toggle ${l.active ? 'checked' : ''}><span></span></label>
        <div class="grow"><b>${esc(l.title_mr)}</b><small>${esc(GRP[l.grp] || l.grp)} · ${esc(l.url)}</small></div>
        <div class="acts"><button data-edit title="Edit"><i class="ti ti-edit"></i></button><button data-del class="del" title="Delete"><i class="ti ti-trash"></i></button></div>
      </div>`).join('') : '<div style="color:var(--muted)">अजून लिंक नाही</div>';
  }
  $('#lkList').addEventListener('click', async (e) => {
    const it = e.target.closest('.item'); if (!it) return;
    const l = LINKS.find((x) => x.id == it.dataset.id);
    if (e.target.closest('[data-edit]')) {
      clearLink(); LK_EDIT = l.id; $('#lkTitle').textContent = 'Edit: ' + l.title_mr;
      Object.keys(l).forEach((k) => { const el = LF.elements[k]; if (el && el.type !== 'checkbox') el.value = l[k] ?? ''; });
      LF.elements.active.checked = !!l.active; LF.scrollIntoView({ behavior: 'smooth' });
    }
    if (e.target.closest('[data-del]') && confirm('ही लिंक delete करायची?')) { await api('admin/links/' + l.id, { method: 'DELETE' }); toast('Delete झाले'); loadLinks(); }
  });
  $('#lkList').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-toggle]')) return;
    const l = LINKS.find((x) => x.id == e.target.closest('.item').dataset.id);
    await api('admin/links/' + l.id, { method: 'PUT', body: { ...l, active: e.target.checked ? 1 : 0 } }); l.active = e.target.checked ? 1 : 0;
    toast(l.active ? 'Website वर दिसेल ✅' : 'Website वरून लपवले');
  });
  LF.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(LF);
    if (!d.title_mr.trim() || !/^https?:\/\//i.test(d.url.trim())) { $('#lkErr').textContent = 'नाव आणि https:// ने सुरू होणारी लिंक हवी.'; return; }
    try {
      if (LK_EDIT) await api('admin/links/' + LK_EDIT, { method: 'PUT', body: d });
      else LK_EDIT = (await api('admin/links', { method: 'POST', body: d })).id;
      $('#lkErr').textContent = ''; toast('Save झाले ✅'); loadLinks();
    } catch (err) { $('#lkErr').textContent = 'Save झाले नाही: नाव (लिंकशिवाय) आणि योग्य https:// लिंक तपासा.'; }
  });

  // ---------- tool usage ----------
  async function loadUsage() {
    let j; try { j = await api('admin/usage'); } catch (e) { return; }
    const max = Math.max(1, ...j.items.map((r) => r.n));
    $('#usTbl').innerHTML = `<thead><tr><th>टूल</th><th style="text-align:right">वापर</th><th></th><th>शेवटचा वापर</th></tr></thead><tbody>${j.items.length ? j.items.map((r) =>
      `<tr><td><a href="/tools#${esc(r.tool)}" target="_blank" rel="noopener">${esc(r.tool)}</a></td><td style="text-align:right"><b>${r.n}</b></td><td style="width:40%"><div class="us-bar"><span style="width:${(r.n / max) * 100}%"></span></div></td><td>${esc(String(r.last_at || '').slice(0, 16))}</td></tr>`).join('')
      : '<tr><td colspan="4" style="color:var(--muted)">अजून नोंद नाही</td></tr>'}</tbody><tfoot><tr><td><b>एकूण</b></td><td style="text-align:right"><b>${j.total}</b></td><td></td><td></td></tr></tfoot>`;
  }

  const prevContent = V.pages.content; V.pages.content = () => { if (prevContent) prevContent(); showKind(KIND); };

  // ---------- Telegram (Settings page) ----------
  const TG_REASON = { no_token: 'TELEGRAM_BOT_TOKEN secret सेट केलेले नाही.', no_chat: 'Chat id टाका आणि Save करा.', off: 'Auto-post बंद आहे.', network: 'Telegram शी संपर्क झाला नाही.' };
  async function loadTg() {
    let j; try { j = await api('admin/telegram'); } catch (e) { return; }
    $('#tgChat').value = j.chat; $('#tgOn').checked = j.on; $('#tgMsg').textContent = '';
    $('#tgState').innerHTML = j.token ? '✅ Bot token सेट आहे.' : '⚠️ Bot token सेट नाही: auto-post होणार नाही (बाकी website नेहमीप्रमाणे चालेल).';
  }
  $('#tgSave').addEventListener('click', async () => {
    try { await api('admin/telegram', { method: 'PUT', body: { chat: $('#tgChat').value.trim(), on: $('#tgOn').checked } }); toast('Telegram settings Save ✅'); $('#tgMsg').textContent = ''; }
    catch (e) { $('#tgMsg').textContent = e.message === 'invalid_chat' ? 'Chat id चुकीचा: @channelname किंवा -100… असा अंकी id टाका.' : e.message; }
  });
  $('#tgTest').addEventListener('click', async () => {
    $('#tgMsg').textContent = '…';
    try { const j = await api('admin/telegram', { method: 'POST' }); $('#tgMsg').textContent = j.sent ? '✅ Test message पाठवला.' : '⚠️ पाठवला नाही: ' + (TG_REASON[j.reason] || j.reason); }
    catch (e) { $('#tgMsg').textContent = e.message; }
  });
  const prevSettings = V.pages.settings; V.pages.settings = () => { if (prevSettings) prevSettings(); loadTg(); };
})();
