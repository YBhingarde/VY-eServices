// ===== Shared image helpers for all photo tools (loaded before tools.js) =====
// - Accepts JPG/JPEG/PNG/WEBP (+ BMP/GIF/AVIF when the browser can decode them)
// - HEIC/TIFF/PDF get a friendly 3-language message instead of a silent failure
// - Big photos (10 MB+, 6000×4000) are decoded and shrunk in a Web Worker (OffscreenCanvas), with a busy state
// - Writes DPI into JPG (JFIF) and PNG (pHYs), and can pad a JPG up to an exact KB size
const VYImg = (() => {
  const MAX_FILE = 80 * 1024 * 1024; // above this even phones' camera photos are unusual
  let worker = null, seq = 0;
  const pending = new Map();

  // Detect the real format from the first bytes (file.type is often empty or wrong on phones/Windows)
  async function sniff(file) {
    const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
    const s = (i, n) => String.fromCharCode(...b.slice(i, i + n));
    if (b[0] === 0xFF && b[1] === 0xD8) return 'jpeg';
    if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png';
    if (s(0, 3) === 'GIF') return 'gif';
    if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
    if (s(0, 2) === 'BM') return 'bmp';
    if (s(0, 4) === '%PDF') return 'pdf';
    if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2A) || (b[0] === 0x4D && b[1] === 0x4D && b[3] === 0x2A)) return 'tiff';
    if (s(4, 4) === 'ftyp') {
      const brand = s(8, 4);
      if (/^avi[fs]$/.test(brand)) return 'avif';
      if (/^(hei[cfmsx]|hev[cmsx]|mif1|msf1)$/.test(brand)) return 'heic';
    }
    if (/\.(heic|heif)$/i.test(file.name)) return 'heic';
    return 'unknown';
  }

  function decodeInWorker(file, maxSide) {
    if (!worker) {
      worker = new Worker('js/img-worker.js');
      worker.onmessage = (e) => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.error ? p.rej(new Error(e.data.error)) : p.res(e.data); };
      worker.onerror = () => { pending.forEach((p) => p.rej(new Error('worker'))); pending.clear(); worker = null; };
    }
    return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); worker.postMessage({ id, file, maxSide }); });
  }
  // Main-thread fallback: createImageBitmap, then <img>
  async function decodeHere(file, maxSide) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('decode')); im.src = URL.createObjectURL(file); });
    }
    const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, k = Math.min(1, maxSide / Math.max(w, h));
    if (k >= 1) return { bmp: src, w, h };
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    if (src.close) src.close();
    return { bmp: c, w, h };
  }

  // Busy state on the drop zone of the tool
  function busy(el, on) {
    const z = el && (el.closest('.drop') || el); if (!z) return;
    z.classList.toggle('busy', !!on);
    let o = z.querySelector('.drop-busy');
    if (on && !o) { o = document.createElement('span'); o.className = 'drop-busy'; z.append(o); }
    if (o) o.innerHTML = on ? `<i class="ti ti-loader-2"></i>${t('img.loading')}` : '';
  }

  /**
   * Load a picked file as a drawable (ImageBitmap or canvas) no larger than maxSide.
   * Throws Error with .code = heic | tiff | pdf | type | big | decode (use VYImg.msg(err)).
   */
  async function load(file, { maxSide = 4000, el = null } = {}) {
    const fail = (code) => { const e = new Error(code); e.code = code; throw e; };
    if (!file) fail('type');
    if (file.size > MAX_FILE) fail('big');
    const kind = await sniff(file);
    if (kind === 'heic' || kind === 'tiff' || kind === 'pdf') fail(kind);
    if (kind === 'unknown' && !/^image\//.test(file.type)) fail('type');
    busy(el, true);
    try {
      let r;
      const canWorker = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined';
      try { r = canWorker ? await decodeInWorker(file, maxSide) : await decodeHere(file, maxSide); }
      catch (e) { r = await decodeHere(file, maxSide).catch(() => fail(kind === 'avif' || kind === 'unknown' ? 'type' : 'decode')); }
      const img = r.bmp; img.srcW = r.w; img.srcH = r.h; img.kind = kind; img.fileName = file.name; img.fileSize = file.size;
      return img;
    } finally { busy(el, false); }
  }
  const msg = (err) => t('img.e.' + ((err && err.code) || 'decode'));

  const toBlob = (c, type = 'image/jpeg', q) => new Promise((r) => c.toBlob(r, type, q));
  // White background for JPG (transparent PNG would turn black)
  function canvas(w, h, white = true) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const x = c.getContext('2d'); if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.imageSmoothingQuality = 'high';
    return c;
  }

  // ----- DPI metadata -----
  const CRC = (() => { const tb = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; } return tb; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function setDpi(blob, dpi) {
    const u = new Uint8Array(await blob.arrayBuffer()); dpi = Math.max(1, Math.min(65535, Math.round(dpi)));
    if (u[0] === 0xFF && u[1] === 0xD8) {
      // JFIF APP0: FFD8 FFE0 len 'JFIF\0' ver(2) units(1) Xdensity(2) Ydensity(2)
      if (u[2] === 0xFF && u[3] === 0xE0 && String.fromCharCode(...u.slice(6, 11)) === 'JFIF\0') {
        u[13] = 1; u[14] = dpi >> 8; u[15] = dpi & 255; u[16] = dpi >> 8; u[17] = dpi & 255;
        return new Blob([u], { type: 'image/jpeg' });
      }
      const app0 = new Uint8Array([0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]);
      return new Blob([u.slice(0, 2), app0, u.slice(2)], { type: 'image/jpeg' });
    }
    if (u[0] === 0x89 && u[1] === 0x50) {
      const ppm = Math.round(dpi / 0.0254), chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
      dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
      dv.setUint32(17, crc32(chunk.slice(4, 17)));
      // drop an existing pHYs, insert after IHDR (8 sig + 25 IHDR)
      const parts = [u.slice(0, 33), chunk]; let p = 33;
      while (p < u.length) { const len = new DataView(u.buffer, p, 4).getUint32(0), type = String.fromCharCode(...u.slice(p + 4, p + 8)), end = p + 12 + len; if (type !== 'pHYs') parts.push(u.slice(p, end)); p = end; }
      return new Blob(parts, { type: 'image/png' });
    }
    return blob;
  }
  // Read DPI back (used by tests and to show the result)
  async function getDpi(blob) {
    const u = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
    if (u[0] === 0xFF && u[2] === 0xFF && u[3] === 0xE0 && u[13] === 1) return (u[14] << 8) | u[15];
    for (let i = 8; i < u.length - 12; i++) if (u[i] === 0x70 && u[i + 1] === 0x48 && u[i + 2] === 0x59 && u[i + 3] === 0x73) { const v = new DataView(u.buffer, i + 4, 9); return v.getUint8(8) === 1 ? Math.round(v.getUint32(0) * 0.0254) : 0; }
    return 0;
  }
  // Pad a JPG with comment segments (no visible change) until it is exactly `target` bytes
  async function padJpeg(blob, target) {
    let need = target - blob.size; if (need < 4) return blob;
    const u = new Uint8Array(await blob.arrayBuffer()), segs = [];
    while (need >= 4) { const n = Math.min(65535, need - 2); const s = new Uint8Array(n + 2); s[0] = 0xFF; s[1] = 0xFE; s[2] = n >> 8; s[3] = n & 255; segs.push(s); need -= n + 2; if (need > 0 && need < 4) break; }
    // keep the JFIF APP0 (with DPI) right after SOI, so put the padding after it
    const at = u[2] === 0xFF && u[3] === 0xE0 ? 4 + ((u[4] << 8) | u[5]) : 2;
    return new Blob([u.slice(0, at), ...segs, u.slice(at)], { type: 'image/jpeg' });
  }

  return { sniff, load, msg, busy, toBlob, canvas, setDpi, getDpi, padJpeg };
})();
