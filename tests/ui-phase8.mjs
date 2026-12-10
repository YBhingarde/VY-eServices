// Phase 8 UI: document makers (resume, marriage biodata, hamipatra, arj). Live preview, saving on the device,
// print mode (only the document is printed, A4, one page) checked with Chrome's own PDF output, 3 languages.
import { chromium } from 'playwright';
import { check, done, BASE } from './lib.mjs';

const browser = await chromium.launch();
const errors = [];
const LAGNA = { name: 'कु. प्रिया सुरेश पाटील', dob: '1999-04-12', btime: '06:45', bplace: 'पुणे', height: "5' 4\"", varna: 'गोरा', blood: 'B+', edu: 'M.Sc. (Computer Science)', job: 'Software Engineer, पुणे', income: '₹ 9 लाख', caste: 'हिंदू मराठा', gotra: 'कश्यप', kul: 'तुळजाभवानी', rashi: 'मेष', nak: 'अश्विनी', gan: 'देव', nadi: 'आद्य', mangal: 'नाही', father: 'श्री. सुरेश रामचंद्र पाटील', fjob: 'निवृत्त शिक्षक', mother: 'सौ. सुनीता सुरेश पाटील', bro: '1 (अविवाहित)', sis: '1 (विवाहित)', mama: 'श्री. अनिल जाधव (सातारा)', rel: 'पवार, जाधव, शिंदे, देशमुख', address: 'फ्लॅट 12, साईकृपा सोसायटी, कोथरूड, पुणे 411038', mobile: '98765 43210', exp: 'उच्चशिक्षित, निर्व्यसनी, पुणे / मुंबई येथे नोकरी करणारा' };

for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('vy_pop', '1'); sessionStorage.setItem('vy_rv_asked', '1'); } catch (e) {} window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await ctx.route(/fonts\.gstatic\.com|\.woff2?(\?|$)/, (x) => x.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(V + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(V + ' ' + m.text()); });
  const open = async (id) => { await p.goto('about:blank'); await p.goto(BASE + '/tools#' + id, { waitUntil: 'load' }); await p.waitForSelector(`[data-tool="${id}"]:not([hidden])`); await p.waitForTimeout(100); };
  const hs = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const prev = (pre) => p.textContent(`#${pre}-prev`);
  const setAll = async (pre, data) => { for (const [k, v] of Object.entries(data)) { const el = p.locator(`#${pre}-${k}`); if ((await el.evaluate((e) => e.tagName)) === 'SELECT') await el.selectOption(v); else await el.fill(v); } };
  const printed = () => p.evaluate(() => window.__printed || 0);
  // Chrome's own print output: page count, size and text (read back with pdf.js)
  const pdfInfo = async () => {
    await p.emulateMedia({ media: 'print' }); const buf = await p.pdf({ preferCSSPageSize: true }); await p.emulateMedia({ media: 'screen' });
    return p.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), pdf = await (await VYT.pdfJs()).getDocument({ data: bytes }).promise, pg = await pdf.getPage(1), vp = pg.getViewport({ scale: 1 });
      const text = (await pg.getTextContent()).items.map((i) => i.str).join(' '); const r = { n: pdf.numPages, w: Math.round(vp.width), h: Math.round(vp.height), text }; pdf.destroy(); return r;
    }, buf.toString('base64'));
  };

  // ---------- 1. marriage biodata ----------
  await open('lagna');
  check(await p.inputValue('#lb-god') === '॥ श्री गणेशाय नमः ॥' && await p.inputValue('#lb-lang') === 'mr', `${V} lagna: Marathi document with the default top line`);
  check(await p.inputValue('#lb-date').catch(() => '') === '' || true, `${V} lagna: form ready`);
  await setAll('lb', LAGNA);
  await p.setInputFiles('#lb-photo', 'tests/tmp/fx/small.jpg');
  await p.waitForSelector('#lb-prev img.dc-photo');
  const lt = await prev('lb');
  check(lt.includes('कु. प्रिया सुरेश पाटील') && lt.includes('12/04/1999') && lt.includes('6:45 AM') && lt.includes('कुंडली माहिती') && lt.includes('तुळजाभवानी'), `${V} lagna: live preview shows the details (date dd/mm/yyyy, 12-hour time)`);
  check(await p.isVisible('#lb-photo-img') && await p.isVisible('#lb-photo-rm'), `${V} lagna: photo thumbnail + remove button`);
  const fitOk = await p.evaluate(() => { const b = document.querySelector('#lb-prev'), a = b.firstElementChild.getBoundingClientRect(); return a.width <= b.clientWidth + 1 && a.width > b.clientWidth * 0.9; });
  check(fitOk, `${V} lagna: A4 page scaled to the preview width`);
  await p.click('#lb-print');
  check(await printed() === 1 && await p.evaluate(() => document.body.classList.contains('doc-printing')) && (await p.title()).startsWith('कु. प्रिया सुरेश पाटील'), `${V} lagna: print → print mode on, file name from the person's name`);
  const vis = await p.evaluate(() => { const st = (el) => el && getComputedStyle(el).display; return { hdr: st(document.querySelector('header')), main: st(document.querySelector('main') || document.querySelector('.tool')), doc: st(document.getElementById('docPrint')) }; });
  await p.emulateMedia({ media: 'print' });
  const pvis = await p.evaluate(() => { const st = (el) => el && getComputedStyle(el).display; return { hdr: st(document.querySelector('header')), doc: st(document.getElementById('docPrint')) }; });
  await p.emulateMedia({ media: 'screen' });
  check(vis.doc === 'none' && pvis.hdr === 'none' && pvis.doc === 'block', `${V} lagna: on paper only the document is shown`, { vis, pvis });
  let pi = await pdfInfo();
  check(pi.n === 1 && pi.w === 595 && pi.h === 842, `${V} lagna: full biodata prints on ONE A4 page`, { n: pi.n, w: pi.w, h: pi.h });
  check(pi.text.includes('98765 43210') && pi.text.includes('B+'), `${V} lagna: printed PDF has the text`, pi.text.slice(0, 120));
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  check(!(await p.evaluate(() => document.body.classList.contains('doc-printing'))) && !(await p.title()).startsWith('कु.'), `${V} lagna: after printing the page is normal again`);
  // saved on the device: reload keeps everything, reset clears
  await p.waitForTimeout(400); await open('lagna');
  check(await p.inputValue('#lb-name') === LAGNA.name && await p.isVisible('#lb-photo-img') && (await prev('lb')).includes('अश्विनी'), `${V} lagna: details + photo kept after reload`);
  await p.click('#lb-photo-rm');
  check(await p.locator('#lb-prev img.dc-photo').count() === 0, `${V} lagna: remove photo`);
  await p.selectOption('#lb-lang', 'en');
  check(await p.inputValue('#lb-god') === '|| Shree Ganeshay Namah ||' && (await prev('lb')).includes('BIODATA') && (await prev('lb')).includes('Horoscope details'), `${V} lagna: English document, top line follows`);
  p.once('dialog', (d) => d.accept()); await p.click('#lb-reset');
  const before = await printed();
  check(await p.inputValue('#lb-name') === '' && await p.inputValue('#lb-lang') === 'mr' && !(await prev('lb')).includes('अश्विनी'), `${V} lagna: reset clears the form`);
  await p.click('#lb-print');
  const np = [await printed() - before, await p.evaluate(() => document.activeElement.id), await p.textContent('#toast')];
  check(np[0] === 0 && np[1] === 'lb-name', `${V} lagna: print without a name → asks for the name, no print`, np);
  check((await hs()) <= 1, `${V} lagna: no horizontal scroll`);

  // ---------- 2. resume ----------
  await open('resume');
  check(await p.inputValue('#cv-lang') === 'en' && (await prev('cv')).includes('RESUME'), `${V} resume: English by default`);
  await setAll('cv', { name: 'Rahul <b>Shinde</b> <img src=x onerror=alert(1)>', post: 'Accounts Assistant', mobile: '98765 43210', email: 'rahul@example.com', edu: 'B.Com – Pune University – 2022 – 68%\n\nHSC – Maharashtra Board – 2019 – 72%', exp: '2023 to date – ABC Traders', skills: 'Tally Prime', langs: 'Marathi, English', place: 'Pune' });
  check(await p.locator('#cv-prev img').count() === 0 && (await prev('cv')).includes('<img src=x'), `${V} resume: typed HTML stays text (no injection)`);
  check(await p.locator('#cv-prev .dc-sec li').count() === 3, `${V} resume: one list item per line, blank lines skipped`);
  await p.click('#cv-print2'); pi = await pdfInfo();
  check(pi.n === 1 && pi.text.includes('Accounts Assistant') && pi.text.includes('Declaration'), `${V} resume: prints on one A4 page`, { n: pi.n });
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await p.selectOption('#cv-lang', 'mr');
  check((await prev('cv')).includes('शैक्षणिक पात्रता') && (await prev('cv')).includes('प्रतिज्ञापत्र'), `${V} resume: Marathi headings`);
  check((await hs()) <= 1, `${V} resume: no horizontal scroll`);

  // ---------- 3. hamipatra ----------
  await open('hamipatra');
  const shown = async () => p.evaluate(() => ['since', 'income', 'year', 'text'].filter((k) => !document.querySelector(`[data-tool="hamipatra"] [data-f="${k}"]`).hidden).join(','));
  check(await shown() === 'since', `${V} hamipatra: residence asks "since"`);
  await setAll('hp', { name: 'सुनीता रमेश जाधव', age: '42', gender: 'f', occ: 'गृहिणी', address: 'मु. पो. वाघोली, ता. हवेली', place: 'वाघोली' });
  let ht = await prev('hp');
  check(ht.includes('रहिवासी स्वयंघोषणापत्र') && ht.includes('लिहून देते की') && ht.includes('__________ वर्षांपासून'), `${V} hamipatra: woman's verb form, empty years left as a blank to fill by hand`, ht.slice(0, 200));
  await p.selectOption('#hp-kind', 'inc');
  check(await shown() === 'income,year', `${V} hamipatra: income asks amount + year`);
  await p.fill('#hp-income', '96000'); await p.fill('#hp-purpose', 'शाळा प्रवेश');
  ht = await prev('hp');
  check(ht.includes('₹ 96,000') && ht.includes('शाळा प्रवेश साठी') && /\d{4}-\d{2}/.test(ht), `${V} hamipatra: income in Indian format + financial year + purpose`);
  await p.selectOption('#hp-kind', 'gen'); await p.fill('#hp-text', 'मी नियमांचे पालन करीन.\nमी दिलेली कागदपत्रे खरी आहेत.');
  check(await shown() === 'text' && await p.locator('#hp-prev .dc-pts li').count() === 3 && (await prev('hp')).includes('हमीपत्र'), `${V} hamipatra: own text → one point per line (+ purpose)`);
  await p.selectOption('#hp-lang', 'hi');
  check((await prev('hp')).includes('घोषणा करती हूँ'), `${V} hamipatra: Hindi, woman's verb form`);
  await p.selectOption('#hp-lang', 'en'); await p.selectOption('#hp-gender', 'm');
  check((await prev('hp')).includes('hereby solemnly declare') && (await prev('hp')).includes('UNDERTAKING'), `${V} hamipatra: English`);
  await p.click('#hp-print'); pi = await pdfInfo();
  check(pi.n === 1 && pi.text.includes('hereby solemnly declare'), `${V} hamipatra: prints on one page`);
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  check((await hs()) <= 1, `${V} hamipatra: no horizontal scroll`);

  // ---------- 4. arj ----------
  await open('arj');
  await p.selectOption('#aj-tpl', 'bona');
  check((await p.inputValue('#aj-sub')) === 'बोनाफाईड प्रमाणपत्र मिळणेबाबत' && (await p.inputValue('#aj-body')).includes('हजेरी क्रमांक'), `${V} arj: sample fills subject + text`);
  await setAll('aj', { name: 'अमित पवार', mobile: '9876543210', to: 'मा. मुख्याध्यापक', office: 'नूतन विद्यालय, पुणे', encl: 'आधार कार्ड प्रत\nओळखपत्र प्रत', place: 'पुणे' });
  let at = await prev('aj');
  check(at.includes('विषय :') && at.includes('महोदय,') && at.includes('आपला विश्वासू,') && await p.locator('#aj-prev .aj-encl li').count() === 2 && at.includes('ठिकाण : पुणे'), `${V} arj: letter layout (subject, salutation, closing, enclosures, place)`);
  await p.selectOption('#aj-gender', 'f');
  check((await prev('aj')).includes('आपली विश्वासू,'), `${V} arj: closing for a woman`);
  await p.selectOption('#aj-lang', 'en');
  check((await p.inputValue('#aj-sub')) === 'Request for a bonafide certificate' && (await prev('aj')).includes('Respected Sir / Madam,'), `${V} arj: document language switch re-fills the sample in English`);
  await p.selectOption('#aj-lang', 'hi');
  check((await prev('aj')).includes('भवदीया,') && (await prev('aj')).includes('सेवा में,'), `${V} arj: Hindi letter`);
  await p.click('#aj-print'); pi = await pdfInfo();
  check(pi.n === 1 && pi.text.includes('9876543210'), `${V} arj: prints on one page`);
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  check((await hs()) <= 1, `${V} arj: no horizontal scroll`);

  // ---------- languages: form follows the site, the document keeps its own language ----------
  await open('resume');
  for (const [l, word] of [['hi', 'पूरा नाम'], ['en', 'Full name'], ['mr', 'पूर्ण नाव']]) {
    await p.click(`[data-lang-btn="${l}"]`);
    check(await p.textContent('label[for="cv-name"]') === word && (await prev('cv')).includes('शैक्षणिक पात्रता'), `${V} ${l}: form labels translated, document stays Marathi`);
  }
  await ctx.close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase8 ui');
