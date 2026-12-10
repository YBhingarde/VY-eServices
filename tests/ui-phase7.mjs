// Phase 7 UI: Kruti Dev <-> Unicode converter, phonetic typing, Marathi / Hindi typing test (desktop + mobile, 3 languages)
import { chromium } from 'playwright';
import { check, done, BASE } from './lib.mjs';

const browser = await chromium.launch();
const errors = [];
for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(V + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(V + ' ' + m.text()); });
  const open = async (id) => { await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`); };
  const hs = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const val = (sel) => p.inputValue(sel);

  // ---------- 1. Kruti Dev <-> Unicode ----------
  await open('kruti');
  check((await p.textContent('#krInL')).includes('Kruti Dev'), `${V} kruti: input label says Kruti Dev`);
  await p.fill('#krIn', '{k K J ;Z dkZ fdrkc dk;Z');
  check(await val('#krOut') === 'क्ष ज्ञ श्र र्य र्का किताब कार्य', `${V} kruti → unicode: क्ष ज्ञ श्र र्य र्का किताब कार्य`, await val('#krOut'));
  await p.fill('#krIn', 'dk fd dh dq dw d` ds dS dks dkS da');
  check(await val('#krOut') === 'का कि की कु कू कृ के कै को कौ कं', `${V} kruti → unicode: all matras`, await val('#krOut'));
  await p.click('#krSample');
  check((await val('#krOut')).includes('महाराष्ट्र शासन') && (await val('#krOut')).includes('श्री गणेश'), `${V} kruti: example converts`, await val('#krOut'));
  await p.click('#krDir [data-dir="u2k"]');
  check((await p.textContent('#krInL')).includes('Unicode') && await p.getAttribute('#krDir [data-dir="u2k"]', 'class') === 'chip on', `${V} kruti: direction switched, labels follow`);
  await p.fill('#krIn', 'क्षत्रिय ज्ञान श्री कार्य किताब');
  check(await val('#krOut') === '{kf=; Kku Jh dk;Z fdrkc', `${V} unicode → kruti`, await val('#krOut'));
  await p.click('#krSwap');
  check(await val('#krIn') === '{kf=; Kku Jh dk;Z fdrkc' && await val('#krOut') === 'क्षत्रिय ज्ञान श्री कार्य किताब', `${V} kruti: swap gives the round trip`);
  await p.click('#krCopy');
  check(await p.evaluate(() => navigator.clipboard.readText()) === 'क्षत्रिय ज्ञान श्री कार्य किताब', `${V} kruti: copy puts the result on the clipboard`);
  await p.click('#krClear');
  check(await val('#krIn') === '' && await val('#krOut') === '', `${V} kruti: clear`);
  check((await hs()) <= 1, `${V} kruti: no horizontal scroll`);

  // ---------- 2. Phonetic typing ----------
  await open('phonetic');
  await p.type('#phIn', 'namaskaar, tumhii kase aahaat?');
  check(await val('#phOut') === 'नमस्कार, तुम्ही कसे आहात?', `${V} phonetic: typed key by key`, await val('#phOut'));
  await p.fill('#phIn', 'mahaaraaShTra shaasan, dnyaan, xatriy, kaarya {Online} 2026');
  check(await val('#phOut') === 'महाराष्ट्र शासन, ज्ञान, क्षत्रिय, कार्य Online 2026', `${V} phonetic: conjuncts and {English}`, await val('#phOut'));
  await p.check('#phDig');
  check((await val('#phOut')).endsWith('Online २०२६'), `${V} phonetic: Devanagari digits option`);
  await p.fill('#phIn', 'zamiin');
  check(await val('#phOut') === 'झमीन', `${V} phonetic: Marathi z = झ`);
  await p.click('#phLang [data-pl="hi"]');
  check(await val('#phOut') === 'ज़मीन', `${V} phonetic: Hindi z = ज़`, await val('#phOut'));
  check(await p.locator('#phHelp .lg-key').count() > 50 && (await p.textContent('#phHelp')).includes('ज़'), `${V} phonetic: key help table`);
  await p.click('#phCopy');
  check(await p.evaluate(() => navigator.clipboard.readText()) === 'ज़मीन', `${V} phonetic: copy`);
  check((await hs()) <= 1, `${V} phonetic: no horizontal scroll`);

  // ---------- 3. Typing test in Marathi / Hindi ----------
  await open('typing');
  check(await p.isHidden('#tyNote') && !(await p.getAttribute('#tyText', 'class')).includes('dev'), `${V} typing: English by default`);
  for (const lang of ['mr', 'hi']) {
    await p.selectOption('#tyLang', lang);
    const text = await p.textContent('#tyText');
    check(/[ऀ-ॿ]{20}/.test(text.replace(/\s/g, '')) && await p.isVisible('#tyNote') && (await p.getAttribute('#tyText', 'class')).includes('dev'), `${V} typing ${lang}: Devanagari passage + keyboard note`);
    // no colour span may split a conjunct: no span ends with a halant and none starts with a vowel sign
    const part = text.slice(0, 40);
    await p.fill('#tyIn', part);
    const st = await p.evaluate(() => { const s = [...document.querySelectorAll('#tyText span')]; return { ok: s.filter((x) => x.className === 'ok').length, bad: s.filter((x) => x.className === 'bad').length, split: s.some((x) => /्$/.test(x.textContent) || /^[ा-्ं]/.test(x.textContent)), okText: s.filter((x) => x.className === 'ok').map((x) => x.textContent).join('') }; });
    check(st.bad === 0 && !st.split && part.startsWith(st.okText) && st.okText.length >= 36, `${V} typing ${lang}: correct letters green, conjuncts never split`, st);
    await p.fill('#tyIn', 'x' + text.slice(1, 40));
    check(await p.locator('#tyText span.bad').count() === 1, `${V} typing ${lang}: one wrong letter → one red letter`);
    await p.fill('#tyIn', '');
    await p.fill('#tyIn', text);
    await p.waitForSelector('#tyRes:not([hidden])');
    check(await p.textContent('#tyErr') === '0' && await p.textContent('#tyAcc') === '100%' && +(await p.textContent('#tyNet')) > 0 && await p.isDisabled('#tyIn'), `${V} typing ${lang}: full passage → result, 0 errors, 100%`);
    await p.click('#tyNew');
  }
  await p.selectOption('#tyLang', 'en');
  const en = await p.textContent('#tyText');
  await p.fill('#tyIn', en.slice(0, 10));
  check(await p.locator('#tyText span.ok').count() === 10 && await p.isHidden('#tyNote'), `${V} typing en: still letter by letter`);
  check((await hs()) <= 1, `${V} typing: no horizontal scroll`);

  // ---------- languages ----------
  await open('kruti');
  for (const l of ['hi', 'en']) {
    await p.click(`[data-lang-btn="${l}"]`);
    const a = await p.textContent('[data-tool="kruti"] .lead'), b = await p.textContent('#krInL');
    check(a.length > 20 && !a.startsWith('kr.') && !b.startsWith('kr.'), `${V} ${l}: kruti texts translated`, [a, b]);
  }
  check(await p.textContent('#krInL') === 'Kruti Dev text (paste from Word)', `${V} en: dynamic label follows language`);
  await p.goto(BASE + '/tools#phonetic', { waitUntil: 'load' });
  check((await p.textContent('#phHelp h4')).includes('Vowels'), `${V} en: key help in English`);
  await p.click('[data-lang-btn="mr"]');
  check((await p.textContent('#phHelp h4')).includes('स्वर'), `${V} mr: key help in Marathi`);
  await ctx.close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase7 ui');
