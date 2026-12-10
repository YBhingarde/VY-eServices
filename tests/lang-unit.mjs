// Unit tests for public/js/lang-core.js: Kruti Dev <-> Unicode, phonetic typing, grapheme split. Runs in node, no server.
import { check, done } from './lib.mjs';
await import('../public/js/lang-core.js');
const L = globalThis.VYLang;

// Kruti Dev input -> expected Unicode (conjuncts क्ष ज्ञ श्र, reph र्य / र्का, short i ि before the letter, all matras)
const K = [
  ['{k', 'क्ष'], ['K', 'ज्ञ'], ['J', 'श्र'], [';Z', 'र्य'], ['dk;Z', 'कार्य'], ['dkZ', 'र्का'], ['fdrkc', 'किताब'], ['ijh{kk', 'परीक्षा'], ['Kku', 'ज्ञान'], ['Jh', 'श्री'],
  ['dk fd dh dq dw d` ds dS dks dkS da d%', 'का कि की कु कू कृ के कै को कौ कं क:'], ['fo|ky;', 'विद्यालय'], ['Hkkjr ljdkj', 'भारत सरकार'], ['egkjk"Vª', 'महाराष्ट्र'],
  ['izkFkZuk', 'प्रार्थना'], ['fLFkfr', 'स्थिति'], ['/keZ', 'धर्म'], ['mÙkj', 'उत्तर'], ['dk;ZØe', 'कार्यक्रम'], ['fgUnh', 'हिन्दी'], ['iwoZ', 'पूर्व'], ['dEI;wVj', 'कम्प्यूटर'],
  ['xzke', 'ग्राम'], ['f}rh;', 'द्वितीय'], ['dhfrZ', 'कीर्ति'], ['ekxZn\'kZu', 'मार्गदर्शन'], ['vkSj vkHkkj', 'और आभार'], ['bZ\'oj', 'ईश्वर'], ['Åij', 'ऊपर'], [',slk', 'ऐसा'],
  ['ƒ„…†‡', '१२३४५'], ["jke] ';ke-", 'राम, श्याम.'], ['t+ehu', 'ज़मीन'], ['i<+us', 'पढ़ने'],
];
for (const [k, u] of K) { const r = L.k2u(k); check(r === u, `k2u ${k} → ${u}`, r); }

// Unicode -> Kruti Dev: exact keys for the tricky letters, then a round trip for many words
const U = [['क्ष', '{k'], ['ज्ञ', 'K'], ['श्र', 'J'], ['र्य', ';Z'], ['कार्य', 'dk;Z'], ['किताब', 'fdrkc'], ['स्थिति', 'fLFkfr'], ['प्रार्थना', 'izkFkZuk'], ['कीर्ति', 'dhfrZ'], ['त्रि', 'f='], ['सहस्र', 'lglz']];
for (const [u, k] of U) { const r = L.u2k(u); check(r === k, `u2k ${u} → ${k}`, r); }
const WORDS = 'कार्य क्षत्रिय ज्ञानेश्वर श्रीमती विद्यार्थी स्वातंत्र्य पृथ्वी सहस्र ब्राह्मण अर्ज निर्णय कीर्ति धर्मेंद्र शस्त्रक्रिया ऑफिस गॅस ज़मीन फ़ॉर्म उद्घाटन पद्धत चिह्न आवश्यक दृष्टी स्त्री वाङ्मय राष्ट्र्य महाराष्ट्र शासन, मुंबई. तुम्ही कुठे आहात? १२३४५ कृषी हृदय उत्तर क्त्त प्रमाणपत्र अर्ध्या सर्वांत मुख्यमंत्री ग्रामपंचायत';
for (const w of WORDS.split(' ')) { const back = L.k2u(L.u2k(w)); check(back === w.normalize('NFC'), `round trip ${w}`, [L.u2k(w), back]); }
check(L.k2u('') === '' && L.u2k('') === '' && L.k2u(null) === '', 'empty input → empty output');

// Phonetic typing
const P = [['namaskaar', 'नमस्कार'], ['namaskar', 'नमस्कर'], ['maazaa', 'माझा'], ['bhaarat', 'भारत'], ['mahaaraaShTra', 'महाराष्ट्र'], ['kRuShNa', 'कृष्ण'], ['dnyaan', 'ज्ञान'],
  ['xatriy', 'क्षत्रिय'], ['shrii', 'श्री'], ['vidyaarthii', 'विद्यार्थी'], ['kaarya', 'कार्य'], ['maMgaL', 'मंगळ'], ['aaii', 'आई'], ['tumhii kuThe aahaat?', 'तुम्ही कुठे आहात?'],
  ['O', 'ऑ'], ['{Mobile} naMbar 98', 'Mobile नंबर 98'], ['ghar|', 'घर।'], ['jagat~', 'जगत्'], ['dukh:', 'दुख:'], ['aai baabaa', 'आइ बाबा']];
for (const [r, u] of P) { const o = L.phon(r, { lang: 'mr' }); check(o === u, `phon ${r} → ${u}`, o); }
check(L.phon('zamiin', { lang: 'hi' }) === 'ज़मीन' && L.phon('zamiin', { lang: 'mr' }) === 'झमीन', 'phon: z = ज़ in Hindi, झ in Marathi');
check(L.phon('2026', { digits: true }) === '२०२६' && L.phon('2026') === '2026', 'phon: Devanagari digits only when asked');

// Graphemes: a conjunct with its vowel sign is one letter
check(L.graphemes('क्षत्रिय आहे. Hi').join('|') === 'क्ष|त्रि|य| |आ|हे|.| |H|i', 'graphemes keep conjuncts together');
check(L.graphemes('स्वातंत्र्य').join('|') === 'स्वा|तं|त्र्य', 'graphemes: त्र्य is one letter');
done('lang unit');
