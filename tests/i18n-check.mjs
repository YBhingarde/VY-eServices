// Every visible text key must exist in mr, hi and en (all i18n files + strings blocks inside tool scripts)
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const files = ['public/js/i18n.js', ...readdirSync('public/js').filter((f) => /^i18n-.+\.js$/.test(f)).map((f) => 'public/js/' + f)];
// tools.js starts with Object.assign(I18N.x, …) blocks before its IIFE: evaluate only those
const toolsHead = readFileSync('public/js/tools.js', 'utf8').split('\n(function () {')[0];
const code = files.map((f) => readFileSync(f, 'utf8')).join('\n;\n') + '\n;\n' + toolsHead + '\n;globalThis.__I18N = I18N; globalThis.__TOOLS = TOOLS;';
const ctx = { document: { querySelectorAll: () => [], documentElement: {}, dispatchEvent() {}, addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} }, CustomEvent: class {}, window: {} };
vm.createContext(ctx); vm.runInContext(code, ctx);
const I = ctx.__I18N, langs = ['mr', 'hi', 'en'];
let bad = 0;
for (const l of langs) for (const o of langs) {
  const miss = Object.keys(I[l]).filter((k) => !(k in I[o]));
  if (miss.length) { bad++; console.log(`FAIL ${miss.length} keys in ${l} but not in ${o}: ${miss.slice(0, 15).join(', ')}`); }
}
const empty = langs.flatMap((l) => Object.entries(I[l]).filter(([, v]) => typeof v === 'string' && !v.trim()).map(([k]) => l + ':' + k));
if (empty.length) { bad++; console.log('FAIL empty strings: ' + empty.join(', ')); }
// every tool needs a name + description
const noName = ctx.__TOOLS.flatMap((t) => langs.filter((l) => !I[l]['tl.' + t.id] || !I[l]['tl.' + t.id + '.d']).map((l) => l + ':' + t.id));
if (noName.length) { bad++; console.log('FAIL tools without name/description: ' + noName.join(', ')); }
const ids = ctx.__TOOLS.map((t) => t.id);
if (new Set(ids).size !== ids.length) { bad++; console.log('FAIL duplicate tool ids'); }
console.log(bad ? 'I18N CHECK FAILED' : `I18N OK: ${Object.keys(I.mr).length} keys × 3 languages, ${ids.length} tools (${files.length} files)`);
process.exit(bad ? 1 : 0);
