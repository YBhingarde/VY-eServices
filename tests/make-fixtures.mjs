// Creates real image/PDF test files in tests/tmp/fx (not committed): big 6000×4000 JPEG (10 MB+), PNG with
// transparency, WEBP, BMP, GIF, fake HEIC, a small "Aadhaar" PDF, and a text image for OCR.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';

const DIR = 'tests/tmp/fx';
mkdirSync(DIR, { recursive: true });
const out = (n, buf) => { writeFileSync(`${DIR}/${n}`, buf); console.log(n.padEnd(18), (buf.length / 1024).toFixed(1), 'KB'); };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
const fromPage = async (fn, arg) => Buffer.from(await page.evaluate(fn, arg), 'base64');
const b64 = `const b64 = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });`;

if (!existsSync(`${DIR}/big.jpg`) || statSync(`${DIR}/big.jpg`).size < 10 * 1024 * 1024) {
  // Photo-like noise so the JPEG stays above 10 MB
  out('big.jpg', await fromPage(new Function('', `${b64}
    return (async () => {
      const c = document.createElement('canvas'); c.width = 6000; c.height = 4000; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 6000, 4000); g.addColorStop(0, '#f6c'); g.addColorStop(.5, '#3af'); g.addColorStop(1, '#fc3'); x.fillStyle = g; x.fillRect(0, 0, 6000, 4000);
      const d = x.getImageData(0, 0, 6000, 4000), p = d.data; let s = 12345;
      for (let i = 0; i < p.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const n = (s >> 16) % 90 - 45; p[i] += n; p[i + 1] += n; p[i + 2] -= n; }
      x.putImageData(d, 0, 0); x.fillStyle = '#123'; x.font = 'bold 400px Arial'; x.fillText('6000 x 4000', 1500, 2200);
      return b64(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.97)));
    })();`)));
}
const draw = (type, w, h, transparent) => fromPage(new Function('a', `${b64}
  return (async () => {
    const c = document.createElement('canvas'); c.width = a.w; c.height = a.h; const x = c.getContext('2d');
    if (!a.transparent) { x.fillStyle = '#dde7f7'; x.fillRect(0, 0, a.w, a.h); }
    x.fillStyle = '#c33'; x.beginPath(); x.arc(a.w / 2, a.h / 2.4, a.w / 4, 0, 7); x.fill(); x.fillStyle = '#226'; x.fillRect(a.w * .2, a.h * .7, a.w * .6, a.h * .2);
    return b64(await new Promise((r) => c.toBlob(r, a.type, 0.9)));
  })();`), { type, w, h, transparent });
out('photo.png', await draw('image/png', 600, 800, true));
out('photo.webp', await draw('image/webp', 700, 900, false));
out('small.jpg', await draw('image/jpeg', 200, 230, false));
out('sign.png', await draw('image/png', 420, 180, true));

// 24-bit BMP written by hand
{
  const w = 120, h = 90, row = Math.ceil((w * 3) / 4) * 4, size = 54 + row * h, b = Buffer.alloc(size);
  b.write('BM'); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(w, 18); b.writeInt32LE(h, 22);
  b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(row * h, 34);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = 54 + y * row + x * 3; b[o] = x * 2; b[o + 1] = y * 2; b[o + 2] = 200; }
  out('photo.bmp', b);
}
out('photo.gif', Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'));
// Fake HEIC (correct ISO-BMFF "ftypheic" header, rest is junk)
out('photo.heic', Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypheic\0\0\0\0mif1heic'), Buffer.alloc(2000, 7)]));
out('notes.txt', Buffer.from('not an image'));

// Aadhaar-like 2-page PDF (English digits only, made with the vendored pdf-lib)
await page.addScriptTag({ content: readFileSync('public/js/vendor/pdf-lib.min.js', 'utf8') });
out('aadhaar.pdf', await fromPage(async () => {
  const { PDFDocument, StandardFonts, rgb } = PDFLib, doc = await PDFDocument.create(), f = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < 2; i++) { const p = doc.addPage([420, 270]); p.drawRectangle({ x: 10, y: 10, width: 400, height: 250, borderColor: rgb(0.1, 0.2, 0.5), borderWidth: 2 }); p.drawText('GOVERNMENT OF INDIA', { x: 30, y: 220, size: 16, font: f }); p.drawText('1234 5678 90' + (12 + i), { x: 80, y: 60, size: 26, font: f }); }
  const bytes = await doc.save(); let s = ''; bytes.forEach((v) => (s += String.fromCharCode(v))); return btoa(s);
}));

// Text image for OCR (Marathi + English), rendered by the browser with a system Devanagari font
await page.setViewportSize({ width: 900, height: 300 });
await page.setContent(`<html><body style="margin:0;background:#fff"><div id="t" style="padding:30px 40px;font:40px 'Nirmala UI','Mangal',sans-serif;color:#111;line-height:1.5;width:820px">
  नमस्कार महाराष्ट्र<br>Hello World 2026</div></body></html>`);
out('ocr.png', await page.locator('#t').screenshot());
await browser.close();
