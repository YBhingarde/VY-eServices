// Phase 4: calculators + utilities (values checked against hand calculations), admin-editable rates, IFSC/PIN proxy
import { chromium } from 'playwright';
import { req, login, check, done, BASE, ADMIN_PASS } from './lib.mjs';

// ---------- API ----------
const admin = (await login('', ADMIN_PASS)).cookie;
const su = 'calc' + Date.now().toString(36).slice(-4);
await req('POST', '/api/admin/staff', { name: 'Calc', username: su, pin: '2580' }, admin);
const staff = (await login(su, '2580')).cookie;
let cfg = (await req('GET', '/api/calc-config')).json;
check(cfg.ok && cfg.tax.fy === '2026-27' && cfg.tax.verified === false && cfg.age.length >= 5 && cfg.stamp.areas.length >= 3, 'calc-config defaults (FY 2026-27, not verified)');
const badTax = JSON.parse(JSON.stringify(cfg.tax)); badTax.new.slabs[badTax.new.slabs.length - 1][0] = 5000000;
let r = await req('PUT', '/api/admin/settings', { calc_tax: badTax }, admin); check(r.status === 400 && r.json.error === 'invalid_calc_tax', 'last slab must be open-ended → 400', r.json);
r = await req('PUT', '/api/admin/settings', { calc_age: [{ y: 99, mr: 'x' }] }, admin); check(r.status === 400 && r.json.error === 'invalid_calc_age', 'relaxation > 30 years → 400');
r = await req('PUT', '/api/admin/settings', { calc_stamp: { areas: [{ mr: 'x', sd: 'abc' }] } }, admin); check(r.status === 400, 'stamp duty non-number → 400');
r = await req('PUT', '/api/admin/settings', { calc_tax: '{not json' }, admin); check(r.status === 400, 'tax config broken JSON → 400');
r = await req('PUT', '/api/admin/settings', { calc_age: cfg.age }, staff); check(r.status === 403, 'staff cannot change calculator rates');
r = await req('PUT', '/api/admin/settings', { calc_age: cfg.age }); check(r.status === 401, 'anonymous cannot change calculator rates');
r = await req('PUT', '/api/admin/settings', { calc_age: [{ y: 3, mr: '<b>टेस्ट</b>', hi: 'टेस्ट', en: 'Test' }] }, admin);
cfg = (await req('GET', '/api/calc-config')).json;
check(r.status === 200 && cfg.age.length === 1 && cfg.age[0].mr === 'bटेस्ट/b', 'custom relaxation saved, HTML brackets stripped', cfg.age);
await req('PUT', '/api/admin/settings', { calc_age: '' }, admin);
check((await req('GET', '/api/calc-config')).json.age.length >= 5, "'' resets to the default list");
// lookup proxy
for (const [q, why] of [['type=ifsc&q=SBIN', 'short IFSC'], ['type=ifsc&q=sbin0000300%27--', 'junk'], ['type=pin&q=011001', 'PIN starting 0'], ['type=x&q=411001', 'unknown type']]) {
  r = await req('GET', '/api/lookup?' + q); check(r.status === 400, `lookup ${why} → 400`);
}
const ifsc = await req('GET', '/api/lookup?type=ifsc&q=SBIN0000300'), pin = await req('GET', '/api/lookup?type=pin&q=411001');
const online = ifsc.status === 200;
if (online) {
  check(/STATE BANK/i.test(ifsc.json.data.bank) && ifsc.json.data.ifsc === 'SBIN0000300', 'IFSC SBIN0000300 → State Bank of India');
  const again = await req('GET', '/api/lookup?type=ifsc&q=SBIN0000300'); check(again.status === 200 && again.text === ifsc.text, 'second IFSC lookup served (cache)');
  check((await req('GET', '/api/lookup?type=ifsc&q=ABCD0999999')).status === 404, 'unknown IFSC → 404');
} else check(ifsc.status === 502 && ifsc.json.error === 'upstream', 'IFSC source unreachable → friendly 502 (offline run)', ifsc.status);
if (pin.status === 200) check(pin.json.data.offices.some((o) => /Pune/i.test(o.district)), 'PIN 411001 → Pune post offices');
else check(pin.status === 502 || pin.status === 404, 'PIN source unreachable → handled', pin.status);
console.log(online ? '  (IFSC/PIN sources reachable)' : '  (IFSC/PIN sources NOT reachable in this run)');

// ---------- browser ----------
const browser = await chromium.launch();
const errors = [];
const money = (s) => +String(s).replace(/[^\d.−-]/g, '').replace('−', '-');
for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|status of (400|404|502)/.test(m.text())) errors.push(m.text()); });
  const open = async (id) => { await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`); await p.waitForTimeout(300); };
  const set = async (sel, v) => { await p.fill(sel, String(v)); await p.dispatchEvent(sel, 'input'); };
  const txt = (sel) => p.textContent(sel);

  // income tax
  await open('tax');
  await set('#txInc', 1275000);
  check((await p.textContent('#txVerify')).includes('2026-27'), `${V} tax shows FY + please-verify note`);
  let tot = await p.$$eval('#txTbl tr.tot td', (t) => t.map((x) => x.textContent));
  check(money(tot[0]) === 0, `${V} new regime: ₹12.75 L salary → ₹0 (87A rebate)`, tot);
  await set('#txInc', 1300000); await p.evaluate(() => { document.querySelector('details.ded').open = true; }); await set('#tx80c', 200000);
  tot = await p.$$eval('#txTbl tr.tot td', (t) => t.map((x) => x.textContent));
  check(money(tot[0]) === 26000, `${V} new regime ₹13 L: marginal relief → ₹26,000`, tot);
  check(money(tot[1]) === 148200, `${V} old regime ₹13 L, 80C capped at 1.5 L → ₹1,48,200`, tot);
  check((await txt('#txBest')).includes(await p.evaluate(() => t('tx.new'))), `${V} recommends the new regime`);
  const unit = await p.evaluate(() => { const c = { cess: 4, new: { std: 75000, rebateLimit: 1200000, rebateMax: 60000, slabs: [[400000, 0], [800000, 5], [1200000, 10], [1600000, 15], [2000000, 20], [2400000, 25], [null, 30]] } };
    return [VYCalc.regimeTax(c, 'new', 3000000).total, VYCalc.regimeTax(c, 'new', 1600000 + 75000).total]; });
  check(unit[0] === 475800 && unit[1] === 124800, `${V} new regime ₹30 L salary (29.25 L taxable) → ₹4,75,800; ₹16.75 L → ₹1,24,800`, unit);

  // bharti age with relaxation
  await open('bhartiage');
  await set('#baDob', '1990-06-15'); await set('#baOn', '2026-12-10'); await set('#baMax', 35);
  check((await txt('#baY')) === '36' && (await txt('#baStat')).includes('❌'), `${V} age 36 > 35 → not eligible`);
  await p.selectOption('#baCat', { index: 1 }); await p.dispatchEvent('#baCat', 'change');
  check((await txt('#baStat')).includes('✅') && (await txt('#baOut')).includes('40'), `${V} +5 relaxation → max 40 → eligible`);
  await set('#baMax', 38); await p.selectOption('#baCat', { index: 0 }); await p.dispatchEvent('#baCat', 'change');
  check((await txt('#baOut')).includes('11/12/1987') && (await txt('#baOut')).includes('10/12/2008'), `${V} eligible DOB range 11/12/1987 – 10/12/2008`, await txt('#baOut'));

  // SIP / RD / PPF
  await open('invest');
  check(money(await txt('#ivMat')) === 464678, `${V} SIP ₹2,000 × 10 y @12% → ₹4,64,678`);
  await p.click('#ivTabs [data-tab="2"]'); await set('#ppfP', 150000);
  const ppf = money(await txt('#ivMat')); check(ppf > 4060000 && ppf < 4080000, `${V} PPF ₹1.5 L × 15 y @7.1% ≈ ₹40.68 L (${ppf})`);
  await p.click('#ivTabs [data-tab="1"]');
  const rd = money(await txt('#ivMat')); check(rd > 79000 && rd < 80500 && (await txt('#ivNote')).length > 10, `${V} RD ₹2,000 × 36 m @6.5% ≈ ₹79.8 k (${rd})`);

  // salary
  await open('salary');
  check(money(await txt('#slR0')) === 84000, `${V} HRA exemption ₹84,000`);
  await p.click('#slTabs [data-tab="1"]'); await set('#grS', 50000); await set('#grY', 10); await set('#grM', 7);
  check(money(await txt('#slR0')) === 317308, `${V} gratuity ₹50k × 11 y (7 months rounds up) → ₹3,17,308`);
  await p.click('#slTabs [data-tab="3"]');
  check(money(await txt('#slR0')) === 1800 && money(await txt('#slR1')) === 200, `${V} take-home: PF ₹1,800 (capped), PT ₹200`);

  // prepayment
  await open('prepay');
  const months = +(await txt('#ppMonths')).replace(/\D/g, ''), saved = money(await txt('#ppSaved'));
  check(months > 150 && months < 216 && saved > 300000, `${V} prepay ₹2 L → ${months} months left, saves ${saved}`);
  await p.selectOption('#ppMode', 'emi');
  check(money(await txt('#ppEmi')) < 17356, `${V} reduce-EMI mode lowers the EMI`);

  // stamp duty
  await open('stamp'); await p.check('#stW'); await p.dispatchEvent('#stW', 'change');
  check(money(await txt('#stSd')) === 250000 && money(await txt('#stTot')) === 280000, `${V} Mumbai ₹50 L, woman buyer → 5% = ₹2.5 L + ₹30k reg`);

  // BMI / discount / % change / units
  await open('bmi'); check((await txt('#bmV')) === '23.9' && (await txt('#bmC')) === (await p.evaluate(() => t('bm.o'))), `${V} BMI 165 cm / 65 kg → 23.9 overweight (Asia)`);
  await open('discount'); await set('#dsE', 10); check(money(await txt('#dsF')) === 720 && (await txt('#dsEff')) === '28%', `${V} 20% + 10% on ₹1000 → ₹720 (28%)`);
  await open('pctchange'); check((await txt('#pcC')) === '+25.00%' && (await txt('#pcA')) === '90', `${V} % change 100→125 = +25%, 18% of 500 = 90`);
  await open('units');
  check((await p.textContent('#unList [data-u="mile"]')).startsWith('0.000621'), `${V} 1 m = 0.000621 mile`);
  await p.selectOption('#unT', 'wt'); await p.selectOption('#unF', '7'); await set('#unV', 1);
  check((await p.textContent('#unList [data-u="g"]')) === '11.6638', `${V} 1 tola = 11.6638 g`);
  await p.selectOption('#unT', 'temp'); await set('#unV', 100);
  check((await p.textContent('#unList [data-u="°F"]')) === '212', `${V} 100 °C = 212 °F`);

  // utilities
  await open('password'); await p.fill('#pwL', '20'); await p.dispatchEvent('#pwL', 'input');
  let pw = await p.inputValue('#pwOut'); check(pw.length === 20 && !/[0O1lI]/.test(pw), `${V} password length 20, no look-alikes`);
  await p.locator('.pw-sets input[data-set="3"]').uncheck({ force: true }); pw = await p.inputValue('#pwOut');
  check(/^[A-Za-z0-9]+$/.test(pw) && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw), `${V} without symbols: letters + digits, each set present`);
  await open('casecv'); await p.fill('#ccT', 'hello WORLD from vy. second line'); await p.click('[data-cc="title"]');
  check((await p.inputValue('#ccT')) === 'Hello World From Vy. Second Line', `${V} Title Case`);
  await p.click('[data-cc="sent"]'); check((await p.inputValue('#ccT')) === 'Hello world from vy. Second line', `${V} Sentence case`);
  await open('dedupe'); await p.fill('#ddIn', '9876543210\n 9876543210\nRam\nram\n\nShyam'); await p.check('#ddCi'); await p.click('#ddGo');
  check((await p.inputValue('#ddOut')) === '9876543210\nRam\nShyam', `${V} duplicate lines removed`, await p.inputValue('#ddOut'));
  await open('walink'); await set('#wlN', '+91 98765 43210'); await set('#wlM', 'नमस्कार');
  check((await p.inputValue('#wlOut')) === 'https://wa.me/919876543210?text=' + encodeURIComponent('नमस्कार') && await p.isVisible('#wlQr canvas'), `${V} WhatsApp link + QR`);
  await set('#wlN', '12345'); check((await txt('#wlQr')).length > 5, `${V} bad number → message`);
  await open('upiqr'); await set('#uqId', 'bad id'); check((await txt('#uqOut')).length > 5, `${V} invalid UPI ID → message`);
  await set('#uqId', 'vytest@okaxis'); await set('#uqAmt', 250); await p.waitForSelector('#uqLink'); await p.waitForSelector('#uqDl', { state: 'visible', timeout: 10000 }).catch(() => {});
  if (!(await p.$('#uqLink'))) console.log('DEBUG uq', await txt('#uqOut'), await p.inputValue('#uqId'), await p.inputValue('#uqAmt'));
  check((await txt('#uqLink')).includes('am=250.00') && (await txt('#uqLink')).includes('pa=vytest%40okaxis') && await p.isVisible('#uqDl'), `${V} UPI QR with exact amount`);
  // IFSC UI
  await open('ifsc'); await p.fill('#lsQ', 'SBI'); await p.click('#lsGo'); await p.waitForSelector('#lsOut .err');
  check(true, `${V} short IFSC → friendly error`);
  await p.fill('#lsQ', 'SBIN0000300'); await p.click('#lsGo'); await p.waitForSelector('#lsRes, #lsOut .err', { timeout: 20000 });
  check(online ? /state bank/i.test(await txt('#lsRes')) : (await txt('#lsOut .err')).length > 5, `${V} IFSC result shown (${online ? 'online' : 'offline message'})`);
  // picker search + categories
  await open('resize');
  await p.fill('#pkQ', 'income tax'); check((await p.locator('#picker .pk').count()) === 1 && (await p.getAttribute('#picker .pk', 'data-id')) === 'tax', `${V} picker search "income tax" → tax tool`);
  await p.fill('#pkQ', 'पासपोर्ट'); check(await p.locator('#picker .pk[data-id="photosheet"]').count() === 1, `${V} picker search in Marathi`);
  await p.fill('#pkQ', ''); await p.click('#pkCats [data-cat="calc"]');
  check((await p.locator('#picker .pk').count()) === (await p.evaluate(() => TOOLS.filter((x) => x.cat === 'calc').length)), `${V} category filter`);
  const hs = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check(hs <= 1, `${V} no horizontal scroll`);

  // admin: calculator rates editor → website uses the new list
  if (vname === 'desktop') {
    const a = await ctx.newPage();
    await a.goto(BASE + '/admin/'); await a.fill('#pw', ADMIN_PASS); await a.click('#loginForm button'); await a.waitForSelector('#app:not([hidden])');
    await a.evaluate(() => VYA.go('settings')); await a.waitForFunction(() => document.querySelector('#ccAge').value.length > 10);
    await a.fill('#ccTax', '{ broken'); await a.click('#ccSave'); await a.waitForTimeout(300);
    check((await a.textContent('#ccErr')).includes('JSON'), `${V} admin: broken tax JSON is refused`);
    await a.evaluate(() => VYA.pages.settings()); await a.waitForFunction(() => { try { JSON.parse(document.querySelector('#ccTax').value); return !document.querySelector('#ccErr').textContent; } catch (e) { return false; } });
    await a.fill('#ccAge', (await a.inputValue('#ccAge')) + '\n9 | टेस्ट सवलत | टेस्ट | Test relax'); await a.check('#ccTaxOk'); await a.click('#ccSave');
    await a.waitForFunction(() => !document.querySelector('#ccErr').textContent, null, { timeout: 5000 }).catch(() => {});
    await a.waitForTimeout(500);
    check((await req('GET', '/api/calc-config')).json.age.some((x) => x.en === 'Test relax'), `${V} admin save reached the API`);
    await p.route('**/api/calc-config', (rt) => rt.continue({ headers: { ...rt.request().headers(), 'cache-control': 'no-cache' } }));
    await p.goto(BASE + '/tools?x=' + Date.now() + '#bhartiage', { waitUntil: 'load' }); await p.waitForTimeout(800);
    check((await p.textContent('#baCat')).includes('टेस्ट सवलत (+9 वर्षे)'), `${V} website shows the admin's new relaxation`);
    await open('tax'); check((await txt('#txVerify')).includes('✅'), `${V} "verified" tick removes the please-verify note`);
    await a.evaluate(() => { window.confirm = () => true; }); const resp = a.waitForResponse((x) => x.url().includes('/api/admin/settings') && x.request().method() === 'PUT', { timeout: 8000 }).catch(() => null); await a.click('#ccReset'); const rr = await resp; if (!rr) console.log('DEBUG reset: no PUT; err=', await a.textContent('#ccErr')); else if (rr.status() !== 200) console.log('DEBUG reset', rr.status(), await rr.text());
    check(!(await req('GET', '/api/calc-config')).json.tax.verified, `${V} reset to defaults`);
    await a.close();
  }
  await ctx.close();
}
await browser.close();
await req('DELETE', '/api/admin/staff/' + (await req('GET', '/api/admin/staff', undefined, admin)).json.items.find((x) => x.username === su).id, undefined, admin);
check(errors.length === 0, 'no console/page errors', errors);
done('phase4');
