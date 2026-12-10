// Decodes (and shrinks) a picked photo off the main thread, so a 10 MB+ / 24 MP photo does not freeze the page.
// Input: { id, file, maxSide }. Output: { id, bmp, w, h } (ImageBitmap is transferred) or { id, error }.
self.onmessage = async (e) => {
  const { id, file, maxSide } = e.data;
  try {
    let bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const w = bmp.width, h = bmp.height, k = Math.min(1, maxSide / Math.max(w, h));
    if (k < 1) {
      const nw = Math.max(1, Math.round(w * k)), nh = Math.max(1, Math.round(h * k));
      let out;
      try { out = await createImageBitmap(bmp, { resizeWidth: nw, resizeHeight: nh, resizeQuality: 'high' }); }
      catch (err) {
        const oc = new OffscreenCanvas(nw, nh), x = oc.getContext('2d');
        x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, nw, nh); out = oc.transferToImageBitmap();
      }
      bmp.close(); bmp = out;
    }
    self.postMessage({ id, bmp, w, h }, [bmp]);
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err) });
  }
};
