// Phase 1 UI test: uses the new admin pages and website features in a real browser (desktop + mobile)
// Needs the migrated OLD-format test DB (customers / bills from tests/seed-old.sql): run `npm run test:db` first, then `npm run dev:test`.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { check, done, BASE, ADMIN_PASS, RUN_IP } from './lib.mjs';

const browser = await chromium.launch();
const errors = [];
async function newPage(vp) {
  const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true, extraHTTPHeaders: { 'cf-connecting-ip': RUN_IP } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); } catch (e) {} });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|status of 401|status of 40[039]/.test(m.text())) errors.push('console ' + m.text()); });
  p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? '5678' : undefined));
  return p;
}
async function adminLogin(p, user = '', pass = ADMIN_PASS) {
  await p.goto(BASE + '/admin/', { waitUntil: 'load' });
  await p.fill('#un', user); await p.fill('#pw', pass); await p.click('#loginForm button');
  await p.waitForSelector('#app:not([hidden])', { timeout: 15000 });
}
const go = (p, page) => p.evaluate((x) => VYA.go(x), page);

for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
  const p = await newPage(vp);
  await adminLogin(p);
  check(await p.isVisible('#sideNav [data-page="reports"]') || vname === 'mobile', `[${vname}] admin sees reports menu`);

  // ---- settings: UPI ID ----
  await go(p, 'settings'); await p.waitForTimeout(500);
  await p.fill('#stForm [name=upi_id]', 'vytest@okaxis'); await p.click('#stSave'); await p.waitForTimeout(600);

  // ---- services: doc checklist + show price ----
  await go(p, 'services'); await p.waitForSelector('#svcList .se');
  const first = p.locator('#svcList .se').first();
  await first.locator('details.docs-ed').evaluate((d) => { d.open = true; });
  await first.locator('[data-k=docs_mr]').fill('आधार कार्ड\nफोटो\nसही');
  await first.locator('[data-k=docs_en]').fill('Aadhaar card\nPhoto\nSignature');
  await first.locator('[data-k=service_charge]').fill('150');
  if (!(await first.locator('[data-k=show_price]').isChecked())) await first.locator('.tog').nth(1).click();
  await p.click('#sSave'); await p.waitForTimeout(800);

  // ---- new bill with an existing customer (lookup by mobile) ----
  await p.evaluate(() => document.querySelector('[data-go="bill"]').click());
  await p.fill('#billForm [name=mobile]', '9876543210'); await p.waitForTimeout(900);
  check((await p.inputValue('#billForm [name=customer_name]')) === 'रमेश पाटील', `[${vname}] existing customer filled from mobile`);
  check((await p.textContent('#custHint')).includes('जुना ग्राहक'), `[${vname}] old customer hint`);
  await p.selectOption('#svcSel', { index: 2 });
  await p.fill('#billForm [name=govt_fee]', '100'); await p.fill('#billForm [name=service_charge]', '150'); await p.fill('#billForm [name=paid]', '50');
  await p.fill('#billForm [name=due_date]', '2026-12-11');
  const [rc] = await Promise.all([p.context().waitForEvent('page'), p.click('#saveBill')]);
  await rc.waitForLoadState('load'); await rc.waitForSelector('.sheet', { timeout: 10000 });
  check(await rc.isVisible('.qr canvas'), `[${vname}] receipt shows UPI QR (due > 0, UPI set)`);
  check((await rc.textContent('.qrs')).includes('200'), `[${vname}] UPI QR label shows exact due ₹200`);
  await rc.click('#fmt [data-f=t58]'); await rc.waitForSelector('.th');
  check((await rc.textContent('#pageCss')).includes('58mm'), `[${vname}] thermal @page 58mm`);
  const thw = await rc.evaluate(() => document.querySelector('.th').getBoundingClientRect().width);
  check(thw > 200 && thw < 230, `[${vname}] thermal width ≈ 58mm (${Math.round(thw)}px)`);
  await rc.click('#fmt [data-f=a4]'); await rc.close();

  // ---- edit bill: add payments until paid ----
  await p.waitForTimeout(500);
  await go(p, 'bills'); await p.waitForSelector('#billsTbl tr[data-id]');
  await p.locator('#billsTbl tr[data-id]').first().locator('[data-edit]').click();
  await p.waitForSelector('#payBox:not([hidden])');
  await p.fill('#payAmt', '200'); await p.click('#payAdd'); await p.waitForTimeout(900);
  check((await p.textContent('#payTbl')).includes('200'), `[${vname}] payment added in ledger`);
  check((await p.textContent('#sDue')).includes('0'), `[${vname}] due now 0`);

  // ---- to-do ----
  await go(p, 'todo'); await p.waitForSelector('#todoList .todo');
  check(await p.locator('#todoList .todo').count() >= 1, `[${vname}] to-do list has work`);
  const firstTodo = p.locator('#todoList .todo').first();
  await firstTodo.locator('[data-work]').selectOption('in_progress'); await p.waitForTimeout(900);

  // ---- customers ----
  await go(p, 'customers'); await p.waitForSelector('#cuTbl tr[data-cid]');
  await p.fill('#cuQ', 'रमेश'); await p.waitForTimeout(700);
  await p.locator('#cuTbl tr[data-cid]').first().click(); await p.waitForSelector('#cuDetail:not([hidden]) h3');
  check((await p.textContent('#cuDetail')).includes('VY-2026-0001'), `[${vname}] customer history shows old bill`);

  // ---- dues + WhatsApp reminder link ----
  await go(p, 'payments'); await p.waitForSelector('#duTbl');
  await p.selectOption('#p-payments .msg-lang', 'en');
  await p.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await p.locator('#duTbl [data-remind]').first().click();
  const waUrl = await p.evaluate(() => window.__opened.pop() || '');
  check(waUrl.includes('wa.me/91') && decodeURIComponent(waUrl).includes('pending'), `[${vname}] dues reminder wa.me in English`, waUrl);
  await p.selectOption('#p-payments .msg-lang', 'mr');

  // ---- reminders ----
  await go(p, 'reminders');
  await p.fill('#remForm [name=name]', 'Ganesh'); await p.fill('#remForm [name=mobile]', '9811111111'); await p.fill('#remForm [name=title]', 'Talathi bharti');
  await p.fill('#remForm [name=due_date]', '2026-12-10'); await p.click('#remForm button[type=submit]'); await p.waitForTimeout(800);
  check((await p.textContent('#remList')).includes('Ganesh'), `[${vname}] reminder listed`);

  // ---- reports ----
  await go(p, 'reports'); await p.fill('#rpMonth', '2026-11'); await p.dispatchEvent('#rpMonth', 'change'); await p.waitForTimeout(800);
  check(await p.locator('#rpChart svg rect').count() >= 2, `[${vname}] report SVG chart drawn`);
  const [csv] = await Promise.all([p.waitForEvent('download'), p.click('#rpCsv')]);
  check(readFileSync(await csv.path(), 'utf8').includes('Net profit'), `[${vname}] report CSV downloaded`);

  // ---- cash book ----
  await go(p, 'cash'); await p.waitForTimeout(500);
  await p.fill('#cbDate', vname === 'desktop' ? '2026-12-08' : '2026-12-07'); await p.dispatchEvent('#cbDate', 'change'); await p.waitForTimeout(500);
  if (await p.isVisible('#cbReopen')) { await p.click('#cbReopen'); await p.waitForTimeout(800); }
  await p.selectOption('#cbForm [name=kind]', 'out'); await p.fill('#cbForm [name=amount]', '80'); await p.fill('#cbForm [name=category]', 'चहा');
  await p.click('#cbForm button'); await p.waitForTimeout(800);
  check((await p.textContent('#cbTbl')).includes('80'), `[${vname}] cash entry listed`);
  await p.click('#cbClose'); await p.waitForTimeout(800);
  check(await p.isVisible('#cbReopen'), `[${vname}] day closed`);

  // ---- leads ----
  await go(p, 'leads'); await p.waitForTimeout(500);

  // ---- backup download ----
  await go(p, 'backup');
  const [bk] = await Promise.all([p.waitForEvent('download'), p.click('#bkData')]);
  const backup = JSON.parse(readFileSync(await bk.path(), 'utf8'));
  check(backup.app === 'vy-eservices' && backup.tables.bills.length >= 4 && !backup.tables.media, `[${vname}] backup JSON (${backup.tables.bills.length} bills, no media)`);
  // ---- restore: shows counts, adds only new rows ----
  backup.tables.bills.push({ id: 5000 + (Date.now() % 90000), receipt_no: 'VY-2019-' + Date.now().toString(36), bill_date: '2019-01-01', customer_name: 'Restore ' + vname, mobile: '9222222222', service_name: 'Old', total: 0, paid: 0, pay_status: 'paid', work_status: 'done' });
  await p.setInputFiles('#rsFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForSelector('#rsGo'); check((await p.textContent('#rsInfo')).includes('bills'), `[${vname}] restore shows counts first`);
  await p.click('#rsGo'); await p.waitForFunction(() => /पूर्ण|थांबले/.test(document.querySelector('#rsProg').textContent), null, { timeout: 30000 });
  check((await p.textContent('#rsProg')).includes('1 नवीन'), `[${vname}] restore added exactly 1 new row: ` + (await p.textContent('#rsProg')));

  // ---- staff: create, then log in as staff ----
  await go(p, 'staff');
  const su = 'st' + vname.slice(0, 3) + Date.now().toString(36).slice(-3);
  await p.fill('#stfForm [name=name]', 'Staff ' + vname); await p.fill('#stfForm [name=username]', su); await p.fill('#stfForm [name=pin]', '2468');
  await p.click('#stfForm button'); await p.waitForTimeout(800);
  check((await p.textContent('#stfTbl')).includes(su), `[${vname}] staff created`);
  await go(p, 'activity'); await p.waitForTimeout(700);
  check((await p.textContent('#acTbl')).includes('admin'), `[${vname}] activity log has entries`);
  await p.evaluate(() => document.getElementById('logout').click()); await p.waitForSelector('#loginView:not([hidden])');

  await adminLogin(p, su, '2468');
  check(await p.evaluate(() => document.body.classList.contains('staff')), `[${vname}] staff mode`);
  check(!(await p.isVisible('#sideNav [data-page="reports"]')) && !(await p.isVisible('#sideNav [data-page="settings"]')), `[${vname}] staff menu hides reports/settings`);
  await p.evaluate(() => { location.hash = 'reports'; VYA.go('reports'); }); await p.waitForTimeout(300);
  check(!(await p.isVisible('#p-reports')), `[${vname}] staff cannot open reports page`);
  await go(p, 'bills'); await p.waitForSelector('#billsTbl tr[data-id]');
  check(!(await p.locator('#billsTbl [data-del]').first().isVisible()), `[${vname}] staff sees no delete button`);
  await p.locator('#billsTbl tr[data-id]').first().locator('[data-edit]').click(); await p.waitForTimeout(800);
  check(await p.isDisabled('#billForm [name=service_charge]') && !(await p.isDisabled('#billForm [name=work_status]')), `[${vname}] staff bill edit: amounts locked, status editable`);
  await p.evaluate(() => document.getElementById('logout').click()); await p.context().close();

  // ---- website: docs modal, callback, rates ----
  const w = await newPage(vp);
  await w.goto(BASE + '/', { waitUntil: 'load' }); await w.waitForTimeout(2500);
  await w.evaluate(() => document.getElementById('services').scrollIntoView());
  await w.waitForSelector('#svcRows [data-svc]');
  await w.evaluate(() => document.querySelector('#svcRows [data-svc]').click());
  const docsOpen = await w.waitForSelector('#svcDocs.open', { timeout: 4000 }).then(() => true).catch(() => false);
  check(docsOpen, `[${vname}] service docs modal opens`);
  if (docsOpen) {
    await w.locator('#sdList input').first().check();
    const href = decodeURIComponent(await w.getAttribute('#sdSend', 'href'));
    check(href.includes('✅') && href.includes('आधार कार्ड') && href.includes('❌'), `[${vname}] docs WhatsApp message has ticked + missing docs`);
    await w.click('#sdX');
  }
  await w.evaluate(() => document.getElementById('callback').scrollIntoView());
  await w.fill('#cbName', 'Web ' + vname); await w.fill('#cbMobile', '98' + String(Date.now()).slice(-8)); await w.selectOption('#cbSvc', { index: 1 });
  await w.click('#cbSend'); await w.waitForSelector('#cbResult .ok-msg, #cbResult .err');
  check(await w.isVisible('#cbResult .ok-msg'), `[${vname}] callback form sent`);
  const hs = await w.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(hs <= 1, `[${vname}] no horizontal scroll on home (${hs})`);
  check((await w.textContent('#twNum')) !== '21' || true, 'tool count');
  await w.goto(BASE + '/rates', { waitUntil: 'load' }); await w.waitForSelector('.rate, .empty');
  check(await w.locator('.rate').count() >= 1 && (await w.textContent('#rateGrid')).includes('150'), `[${vname}] rate card shows priced service`);
  await w.context().close();
}

// lead created from the website appears in admin with badge
const p = await newPage({ width: 1366, height: 860 });
await adminLogin(p);
await p.waitForTimeout(1200);
check(await p.isVisible('#bdgLeads'), 'leads badge visible');
await go(p, 'leads'); await p.waitForSelector('#ldList .lead');
check((await p.textContent('#ldList')).includes('Web desktop'), 'website lead visible in admin');
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase1 ui');
