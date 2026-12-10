// ===== Devanagari text helpers: Kruti Dev <-> Unicode and phonetic (Roman -> Devanagari) typing =====
// Kruti Dev -> Unicode mapping table and algorithm adapted from kru2uni (https://github.com/ltrc/kru2uni),
// via the ISC-licensed npm port @anthro-ai/krutidev-unicode 0.1.0. Order of the table matters (longest first).
// Pure functions only (no DOM), so the same file also runs in node for tests: window.VYLang / globalThis.VYLang.
(function (root) {
  const K2U = [
    ["\u00f1","\u0970"],["Q+Z","QZ+"],["sas","sa"],["aa","a"],[")Z","\u0930\u094d\u0926\u094d\u0927"],["ZZ","Z"],["\u2018","\""],["\u2019","\""],
    ["\u201c","'"],["\u201d","'"],["\u00e5","\u0966"],["\u0192","\u0967"],["\u201e","\u0968"],["\u2026","\u0969"],["\u2020","\u096a"],["\u2021","\u096b"],
    ["\u02c6","\u096c"],["\u2030","\u096d"],["\u0160","\u096e"],["\u2039","\u096f"],["\u00b6+","\u095e\u094d"],["d+","\u0958"],["[+k","\u0959"],
    ["[+","\u0959\u094d"],["x+","\u095a"],["T+","\u091c\u093c\u094d"],["t+","\u095b"],["M+","\u095c"],["<+","\u095d"],["Q+","\u095e"],[";+","\u095f"],
    ["j+","\u0931"],["u+","\u0929"],["\u00d9k","\u0924\u094d\u0924"],["\u00d9","\u0924\u094d\u0924\u094d"],["\u00e4","\u0915\u094d\u0924"],
    ["\u2013","\u0926\u0943"],["\u2014","\u0915\u0943"],["\u00e9","\u0928\u094d\u0928"],["\u2122","\u0928\u094d\u0928\u094d"],["=kk","=k"],["f=k","f="],
    ["\u00e0","\u0939\u094d\u0928"],["\u00e1","\u0939\u094d\u092f"],["\u00e2","\u0939\u0943"],["\u00e3","\u0939\u094d\u092e"],
    ["\u00baz","\u0939\u094d\u0930"],["\u00ba","\u0939\u094d"],["\u00ed","\u0926\u094d\u0926"],["{k","\u0915\u094d\u0937"],
    ["{","\u0915\u094d\u0937\u094d"],["=","\u0924\u094d\u0930"],["\u00ab","\u0924\u094d\u0930\u094d"],["N\u00ee","\u091b\u094d\u092f"],
    ["V\u00ee","\u091f\u094d\u092f"],["B\u00ee","\u0920\u094d\u092f"],["M\u00ee","\u0921\u094d\u092f"],["<\u00ee","\u0922\u094d\u092f"],
    ["|","\u0926\u094d\u092f"],["K","\u091c\u094d\u091e"],["}","\u0926\u094d\u0935"],["J","\u0936\u094d\u0930"],["V\u00aa","\u091f\u094d\u0930"],
    ["M\u00aa","\u0921\u094d\u0930"],["<\u00aa\u00aa","\u0922\u094d\u0930"],["N\u00aa","\u091b\u094d\u0930"],["\u00d8","\u0915\u094d\u0930"],
    ["\u00dd","\u092b\u094d\u0930"],["nzZ","\u0930\u094d\u0926\u094d\u0930"],["\u00e6","\u0926\u094d\u0930"],["\u00e7","\u092a\u094d\u0930"],
    ["\u00c1","\u092a\u094d\u0930"],["xz","\u0917\u094d\u0930"],["#","\u0930\u0941"],[":","\u0930\u0942"],["v\u201a","\u0911"],["vks","\u0913"],
    ["vkS","\u0914"],["vk","\u0906"],["v","\u0905"],["b\u00b1","\u0908\u0902"],["\u00c3","\u0908"],["bZ","\u0908"],["b","\u0907"],["m","\u0909"],
    ["\u00c5","\u090a"],[",s","\u0910"],[",","\u090f"],["_","\u090b"],["\u00f4","\u0915\u094d\u0915"],["d","\u0915"],["Dk","\u0915"],["D","\u0915\u094d"],
    ["[k","\u0916"],["[","\u0916\u094d"],["x","\u0917"],["Xk","\u0917"],["X","\u0917\u094d"],["\u00c4","\u0918"],["?k","\u0918"],["?","\u0918\u094d"],
    ["\u00b3","\u0919"],["pkS","\u091a\u0948"],["p","\u091a"],["Pk","\u091a"],["P","\u091a\u094d"],["N","\u091b"],["t","\u091c"],["Tk","\u091c"],
    ["T","\u091c\u094d"],[">","\u091d"],["\u00f7","\u091d\u094d"],["\u00a5","\u091e"],["\u00ea","\u091f\u094d\u091f"],["\u00eb","\u091f\u094d\u0920"],
    ["V","\u091f"],["B","\u0920"],["\u00ec","\u0921\u094d\u0921"],["\u00ef","\u0921\u094d\u0922"],["M+","\u0921\u093c"],["<+","\u0922\u093c"],
    ["M","\u0921"],["<","\u0922"],[".k","\u0923"],[".","\u0923\u094d"],["r","\u0924"],["Rk","\u0924"],["R","\u0924\u094d"],["Fk","\u0925"],
    ["F","\u0925\u094d"],[")","\u0926\u094d\u0927"],["n","\u0926"],["/k","\u0927"],["/","\u0927\u094d"],["\u00cb","\u0927\u094d"],["\u00e8","\u0927"],
    ["u","\u0928"],["Uk","\u0928"],["U","\u0928\u094d"],["i","\u092a"],["Ik","\u092a"],["I","\u092a\u094d"],["Q","\u092b"],["\u00b6","\u092b\u094d"],
    ["c","\u092c"],["Ck","\u092c"],["C","\u092c\u094d"],["Hk","\u092d"],["H","\u092d\u094d"],["e","\u092e"],["Ek","\u092e"],["E","\u092e\u094d"],
    [";","\u092f"],["\u00b8","\u092f\u094d"],["j","\u0930"],["y","\u0932"],["Yk","\u0932"],["Y","\u0932\u094d"],["G","\u0933"],["o","\u0935"],
    ["Ok","\u0935"],["O","\u0935\u094d"],["'k","\u0936"],["'","\u0936\u094d"],["\"k","\u0937"],["\"","\u0937\u094d"],["l","\u0938"],["Lk","\u0938"],
    ["L","\u0938\u094d"],["g","\u0939"],["\u00c8","\u0940\u0902"],["saz","\u094d\u0930\u0947\u0902"],["z","\u094d\u0930"],["\u00cc","\u0926\u094d\u0926"],
    ["\u00cd","\u091f\u094d\u091f"],["\u00ce","\u091f\u094d\u0920"],["\u00cf","\u0921\u094d\u0921"],["\u00d1","\u0915\u0943"],["\u00d2","\u092d"],
    ["\u00d3","\u094d\u092f"],["\u00d4","\u0921\u094d\u0922"],["\u00d6","\u091d\u094d"],["\u00dck","\u0936"],["\u00dc","\u0936\u094d"],
    ["\u201a","\u0949"],["kas","\u094b\u0902"],["ks","\u094b"],["kS","\u094c"],["\u00a1k","\u093e\u0901"],["ak","k\u0902"],["k","\u093e"],
    ["ah","\u0940\u0902"],["h","\u0940"],["aq","\u0941\u0902"],["q","\u0941"],["aw","\u0942\u0902"],["\u00a1w","\u0942\u0901"],["w","\u0942"],
    ["`","\u0943"],["as","\u0947\u0902"],["\u00b1s","s\u00b1"],["s","\u0947"],["aS","\u0948\u0902"],["S","\u0948"],["a\u00aa","\u094d\u0930\u0902"],
    ["\u00aa","\u094d\u0930"],["fa","\u0902f"],["a","\u0902"],["\u00a1","\u0901"],["%",":"],["W","\u0945"],["\u2022","\u093d"],["\u00b7","\u093d"],
    ["\u2219","\u093d"],["~j","\u094d\u0930"],["~","\u094d"],["\\","?"],["+","\u093c"],["^","\u2018"],["*","\u2019"],["\u00de","\u201c"],
    ["\u00df","\u201d"],["(",";"],["\u00bc","("],["\u00bd",")"],["\u00c0","}"],["\u00be","="],["A","\u0964"],["-","."],["&","-"],["\u03bc","-"],
    ["\u0152","\u0970"],["]",","],["~ ","\u094d "],["@","/"],["\u00ae","\u0948\u0902"],  ];
  const MATRAS = 'ािीुूृेैोौंःँॅॉ';
  const SKIP = new Set([...'ािीुूृेैोौंःँॅॉ़']);
  const all = (s, a, b) => s.split(a).join(b);

  // Kruti Dev 010 (legacy font text) -> Unicode Devanagari
  function k2u(text) {
    let s = String(text || '').replace(/ (\u00aa|~j|z)/g, '$1');
    for (const [a, b] of K2U) if (s.includes(a)) s = all(s, a, b);
    s = all(all(s, '\u00b1', 'Z\u0902'), '\u00c6', '\u0930\u094df');
    // short i (ि) is typed before its consonant in Kruti Dev: move it after the consonant
    s = s.replace(/f([\s\S]?)/g, '$1\u093f');
    s = all(all(all(s, '\u00c7', 'fa'), '\u00af', 'fa'), '\u00c9', '\u0930\u094dfa');
    s = s.replace(/fa([\s\S]?)/g, '$1\u093f\u0902');
    s = all(s, '\u00ca', '\u0940Z');
    // ि that landed after a half consonant goes after the whole cluster (स्थि, क्रि …)
    for (let i = 0; i < 6 && /\u093f\u094d\S/.test(s); i++) s = s.replace(/\u093f\u094d(\S)/g, '\u094d$1\u093f');
    s = all(s, '\u094dZ', 'Z');
    // reph: Z is typed after the syllable; र् belongs before the consonant cluster
    let z;
    while ((z = s.indexOf('Z')) >= 0) {
      let j = z - 1;
      while (j > 0 && SKIP.has(s[j])) j--;
      while (j > 1 && s[j - 1] === '\u094d') j -= 2;
      if (j < 0) j = 0;
      s = s.slice(0, j) + '\u0930\u094d' + s.slice(j, z) + s.slice(z + 1);
    }
    for (const m of MATRAS) { s = all(s, ' ' + m, m); s = all(s, ',' + m, m + ','); s = all(s, '\u094d' + m, m); }
    s = all(all(s, '\u094d\u094d\u0930', '\u094d\u0930'), '\u094d\u094d', '\u094d');
    return s.normalize('NFC');
  }

  // ---------- Unicode -> Kruti Dev ----------
  // Preferred Kruti Dev key for each Unicode piece (longest pieces are tried first).
  const U2K = {
    'क्ष': '{k', 'क्ष्': '{', 'त्र': '=', 'त्र्': '\u00ab', 'ज्ञ': 'K', 'श्र': 'J', 'द्य': '|', 'द्व': '}', 'द्ध': ')', 'द्द': '\u00ed',
    'त्त': '\u00d9k', 'त्त्': '\u00d9', 'क्त': '\u00e4', 'न्न': '\u00e9', 'न्न्': '\u2122', 'ह्न': '\u00e0', 'ह्य': '\u00e1', 'ह्म': '\u00e3', 'ह्र': '\u00baz',
    'क्र': '\u00d8', 'द्र': '\u00e6', 'ट्र': 'V\u00aa', 'ड्र': 'M\u00aa', 'छ्र': 'N\u00aa', 'ट्ट': '\u00ea', 'ट्ठ': '\u00eb', 'ड्ड': '\u00ec', 'ड्ढ': '\u00ef',
    'छ्य': 'N\u00ee', 'ट्य': 'V\u00ee', 'ठ्य': 'B\u00ee', 'ड्य': 'M\u00ee', 'ढ्य': '<\u00ee',
    'दृ': '\u2013', 'कृ': '\u2014', 'हृ': '\u00e2', 'रु': '#', 'रू': ':',
    'क': 'd', 'ख': '[k', 'ग': 'x', 'घ': '?k', 'ङ': '\u00b3', 'च': 'p', 'छ': 'N', 'ज': 't', 'झ': '>', 'ञ': '\u00a5',
    'ट': 'V', 'ठ': 'B', 'ड': 'M', 'ढ': '<', 'ण': '.k', 'त': 'r', 'थ': 'Fk', 'द': 'n', 'ध': '/k', 'न': 'u',
    'प': 'i', 'फ': 'Q', 'ब': 'c', 'भ': 'Hk', 'म': 'e', 'य': ';', 'र': 'j', 'ल': 'y', 'ळ': 'G', 'व': 'o',
    'श': "'k", 'ष': '"k', 'स': 'l', 'ह': 'g',
    'क्': 'D', 'ख्': '[', 'ग्': 'X', 'घ्': '?', 'च्': 'P', 'ज्': 'T', 'झ्': '\u00f7', 'ण्': '.', 'त्': 'R', 'थ्': 'F', 'ध्': '/', 'न्': 'U',
    'प्': 'I', 'फ्': '\u00b6', 'ब्': 'C', 'भ्': 'H', 'म्': 'E', 'य्': '\u00b8', 'ल्': 'Y', 'व्': 'O', 'श्': "'", 'ष्': '"', 'स्': 'L', 'ह्': '\u00ba',
    'क़': 'd+', 'ख़': '[+k', 'ग़': 'x+', 'ज़': 't+', 'ड़': 'M+', 'ढ़': '<+', 'फ़': 'Q+', 'य़': ';+',
    'अ': 'v', 'आ': 'vk', 'इ': 'b', 'ई': 'bZ', 'उ': 'm', 'ऊ': '\u00c5', 'ए': ',', 'ऐ': ',s', 'ओ': 'vks', 'औ': 'vkS', 'ऋ': '_', 'ऑ': 'v\u201a', 'अॅ': 'vW',
    'ा': 'k', 'ी': 'h', 'ु': 'q', 'ू': 'w', 'ृ': '`', 'े': 's', 'ै': 'S', 'ो': 'ks', 'ौ': 'kS', 'ं': 'a', 'ँ': '\u00a1', 'ः': '%', 'ॅ': 'W', 'ॉ': '\u201a',
    '्': '~', '़': '+', '।': 'A', '॥': 'AA', 'ऽ': '\u2022', '॰': '\u00f1',
    '०': '\u00e5', '१': '\u0192', '२': '\u201e', '३': '\u2026', '४': '\u2020', '५': '\u2021', '६': '\u02c6', '७': '\u2030', '८': '\u0160', '९': '\u2039',
    '.': '-', '-': '&', ',': ']', ';': '(', '(': '\u00bc', ')': '\u00bd', '?': '\\', '/': '@', '=': '\u00be', '}': '\u00c0',
    '\u2018': '^', '\u2019': '*', '\u201c': '\u00de', '\u201d': '\u00df', '"': '\u00de', "'": '*',
  };
  const U2K_KEYS = Object.keys(U2K).sort((a, b) => b.length - a.length);
  const CONS = '[\u0915-\u0939\u0958-\u095f\u0933]\u093c?';
  const CLUSTER = `(?:${CONS}\u094d)*${CONS}`;
  // precomposed nukta letters are written as base + nukta in most typed text: use one form
  const NUKTA = { '\u0958': 'क़', '\u0959': 'ख़', '\u095a': 'ग़', '\u095b': 'ज़', '\u095c': 'ड़', '\u095d': 'ढ़', '\u095e': 'फ़', '\u095f': 'य़' };

  function u2k(text) {
    let s = String(text || '').normalize('NFC').replace(/[\u0958-\u095f]/g, (c) => NUKTA[c]);
    // reph (र् before a consonant) is typed as Z after the syllable and its vowel signs
    s = s.replace(new RegExp(`(?<!\u094d)\u0930\u094d(${CLUSTER})([\u093e-\u094c\u0962\u0963]*)`, 'g'), (m, c, v) => (v === '\u093f' ? '\u093f' + c : c + v) + 'Z');
    // ि is typed before its consonant cluster
    s = s.replace(new RegExp(`(${CLUSTER})\u093f`, 'g'), '\u093f$1');
    let out = '';
    for (let i = 0; i < s.length;) {
      const ch = s[i];
      if (ch === '\u093f') { out += 'f'; i++; continue; }
      if (ch === 'Z') { out += 'Z'; i++; continue; }
      const key = U2K_KEYS.find((k) => s.startsWith(k, i));
      if (key) {
        let k = U2K[key];
        // half consonant + र with no ligature of its own (भ्र, स्र, ब्र …) is the full consonant + z
        if (key.length > 1 && key.endsWith('\u094d') && s[i + key.length] === '\u0930' && U2K[key.slice(0, -1)]) k = U2K[key.slice(0, -1)] + 'z', i++;
        out += k; i += key.length; continue;
      }
      out += ch; i++;
    }
    // half letters without their own glyph come out as letter + ~ (e.g. द् = n~)
    return out;
  }

  // ---------- Phonetic typing: Roman letters -> Devanagari ----------
  // Simple scheme close to what people type in chats: namaskar -> नमस्कर, namaskaar -> नमस्कार.
  // A consonant before another consonant becomes half (s+k -> स्क); at the end of a word it keeps its inherent "a".
  const P_CONS = {
    k: 'क', kh: 'ख', g: 'ग', gh: 'घ', ng: 'ङ', ch: 'च', c: 'च', chh: 'छ', Ch: 'छ', j: 'ज', jh: 'झ', ny: 'ञ',
    T: 'ट', Th: 'ठ', D: 'ड', Dh: 'ढ', N: 'ण', t: 'त', th: 'थ', d: 'द', dh: 'ध', n: 'न',
    p: 'प', ph: 'फ', f: 'फ', b: 'ब', bh: 'भ', m: 'म', y: 'य', r: 'र', l: 'ल', L: 'ळ', v: 'व', w: 'व',
    sh: 'श', Sh: 'ष', shh: 'ष', s: 'स', h: 'ह', x: 'क्ष', ksh: 'क्ष', dny: 'ज्ञ', jny: 'ज्ञ', GY: 'ज्ञ', q: 'क़', z: 'झ', Z: 'ज़', F: 'फ़',
  };
  const P_VOW = { // [independent letter, sign after a consonant]
    a: ['अ', ''], aa: ['आ', 'ा'], A: ['आ', 'ा'], i: ['इ', 'ि'], ii: ['ई', 'ी'], I: ['ई', 'ी'], ee: ['ई', 'ी'], u: ['उ', 'ु'], uu: ['ऊ', 'ू'], U: ['ऊ', 'ू'], oo: ['ऊ', 'ू'],
    e: ['ए', 'े'], ai: ['ऐ', 'ै'], E: ['ऐ', 'ै'], o: ['ओ', 'ो'], au: ['औ', 'ौ'], O: ['ऑ', 'ॉ'], R: ['ऋ', 'ृ'], Ru: ['ऋ', 'ृ'],
  };
  const P_MARK = { M: 'ं', '.n': 'ं', '.N': 'ँ', H: 'ः', '||': '॥', '|': '।', '.a': 'ऽ' };
  const P_CK = Object.keys(P_CONS).sort((a, b) => b.length - a.length);
  const P_VK = Object.keys(P_VOW).sort((a, b) => b.length - a.length);
  const P_MK = Object.keys(P_MARK).sort((a, b) => b.length - a.length);
  const DIG = '०१२३४५६७८९';

  // lang 'hi' reads z as ज़ (Hindi); 'mr' reads z as झ (माझा). digits: true turns 0-9 into ०-९.
  function phon(text, opts = {}) {
    const s = String(text || ''); let out = '', half = false; // half: last letter was a consonant still waiting for its vowel
    const cons = opts.lang === 'hi' ? Object.assign({}, P_CONS, { z: 'ज़' }) : P_CONS;
    for (let i = 0; i < s.length;) {
      // {English} stays as typed
      if (s[i] === '{') { const e = s.indexOf('}', i + 1); if (e > i) { out += s.slice(i + 1, e); half = false; i = e + 1; continue; } }
      const ck = P_CK.find((k) => s.startsWith(k, i));
      const vk = P_VK.find((k) => s.startsWith(k, i));
      if (ck && (!vk || ck.length >= vk.length)) { out += (half ? '्' : '') + cons[ck]; half = true; i += ck.length; continue; }
      if (vk) { out += half ? P_VOW[vk][1] : P_VOW[vk][0]; half = false; i += vk.length; continue; }
      const mk = P_MK.find((k) => s.startsWith(k, i));
      if (mk) { out += P_MARK[mk]; half = false; i += mk.length; continue; }
      if (s[i] === '~') { if (half) out += '्'; half = false; i++; continue; }
      const ch = s[i]; half = false; i++;
      out += opts.digits && ch >= '0' && ch <= '9' ? DIG[+ch] : ch;
    }
    return out;
  }

  // Letters as the eye sees them (क्षि is one): marks join the letter before them and a consonant after ् joins too.
  // Used by the typing test so a colour <span> never splits a conjunct.
  function graphemes(str) {
    const out = [];
    for (const ch of String(str || '')) {
      const n = out.length - 1;
      if (n >= 0 && (/[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962\u0963\u200c\u200d]/.test(ch) || (out[n].endsWith('\u094d') && /[\u0915-\u0939\u0958-\u095f]/.test(ch)))) out[n] += ch;
      else out.push(ch);
    }
    return out;
  }

  root.VYLang = { k2u, u2k, phon, graphemes, P_CONS, P_VOW, P_MARK };
})(typeof window !== 'undefined' ? window : globalThis);
