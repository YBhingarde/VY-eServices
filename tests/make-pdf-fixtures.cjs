// Phase 6 fixtures in tests/tmp/fx/: multi-page PDF (one page rotated), password-protected PDFs, a two-colour signature image.
// Encryption: PDF standard security handler, revision 2 (RC4, 40-bit) written by hand: pdf-lib cannot encrypt.
const fs = require('fs');
const crypto = require('crypto');
const PDFLib = require('../public/js/vendor/pdf-lib.min.js');
const { PDFDocument, StandardFonts, rgb, degrees, PDFName, PDFHexString, PDFNumber, PDFRawStream } = PDFLib;
const OUT = 'tests/tmp/fx/';
fs.mkdirSync(OUT, { recursive: true });

const COLORS = [[1, 0, 0], [0, 0.6, 0], [0, 0, 1], [1, 0.8, 0], [0.8, 0, 0.8]];
async function multi(n = 5) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < n; i++) {
    const p = doc.addPage([595, 842]);
    p.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: rgb(...COLORS[i % 5]) }); // colour band at the top = page identity
    p.drawText(String(i + 1), { x: 230, y: 350, size: 200, font, color: rgb(0, 0, 0) });
    if (i === 2) p.setRotation(degrees(90));
  }
  return doc;
}

// ---------- RC4 / R2 encryption ----------
const PAD = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex');
const md5 = (...b) => crypto.createHash('md5').update(Buffer.concat(b)).digest();
function rc4(key, data) {
  const s = [...Array(256).keys()]; let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  const out = Buffer.alloc(data.length); let i = 0; j = 0;
  for (let k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; out[k] = data[k] ^ s[(s[i] + s[j]) & 255]; }
  return out;
}
const pad = (pw) => Buffer.concat([Buffer.from(pw, 'latin1'), PAD]).subarray(0, 32);
async function encrypt(doc, userPw, ownerPw) {
  // round-trip so every stream is a raw (already encoded) stream
  const raw = await PDFDocument.load(await doc.save({ useObjectStreams: false }), { updateMetadata: false });
  const ctx = raw.context; ctx.trailerInfo.Info = undefined; // no strings left outside streams
  const id = crypto.randomBytes(16), P = -44; // print allowed, copy/modify not
  const O = rc4(md5(pad(ownerPw || userPw)).subarray(0, 5), pad(userPw));
  const pb = Buffer.alloc(4); pb.writeInt32LE(P);
  const key = md5(pad(userPw), O, pb, id).subarray(0, 5);
  const U = rc4(key, PAD);
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const nb = Buffer.alloc(5); nb.writeUIntLE(ref.objectNumber, 0, 3); nb.writeUIntLE(ref.generationNumber, 3, 2);
    const okey = md5(key, nb).subarray(0, 10);
    obj.contents = new Uint8Array(rc4(okey, Buffer.from(obj.contents)));
  }
  const enc = ctx.obj({ Filter: 'Standard', V: 1, R: 2, Length: 40 });
  enc.set(PDFName.of('O'), PDFHexString.of(O.toString('hex'))); enc.set(PDFName.of('U'), PDFHexString.of(U.toString('hex'))); enc.set(PDFName.of('P'), PDFNumber.of(P));
  ctx.trailerInfo.Encrypt = ctx.register(enc);
  ctx.trailerInfo.ID = ctx.obj([PDFHexString.of(id.toString('hex')), PDFHexString.of(id.toString('hex'))]);
  return raw.save({ useObjectStreams: false });
}

(async () => {
  fs.writeFileSync(OUT + 'multi.pdf', await (await multi()).save());
  fs.writeFileSync(OUT + 'locked.pdf', await encrypt(await multi(2), '1234', 'owner-secret'));
  fs.writeFileSync(OUT + 'owner-locked.pdf', await encrypt(await multi(2), '', 'owner-secret'));
  // 400×100 "signature": red top half, blue bottom half on white margins (orientation check)
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 100); x.fillStyle = '#f00'; x.fillRect(10, 10, 380, 40); x.fillStyle = '#00f'; x.fillRect(10, 50, 380, 40); return c.toDataURL('image/png'); });
  fs.writeFileSync(OUT + 'sig2.png', Buffer.from(png.split(',')[1], 'base64'));
  await b.close();
  console.log('pdf fixtures ok:', fs.readdirSync(OUT).filter((f) => /multi|locked|sig2/.test(f)).join(', '));
})();
