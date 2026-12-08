// ===== Banner Maker: auto-generates a PNG banner from recruitment details =====
const BN_TXT = {
  mr: { posts: 'जागा', last: 'शेवटची तारीख', online: 'ऑनलाईन अर्ज सुरू!', apply: 'Apply Now', docs: 'लागणारी कागदपत्रे', scan: 'Scan करा · WhatsApp',
        tag: 'तुमची सेवा, आमची जबाबदारी!', contact: 'CONTACT US', email: 'EMAIL US', left: 'शेवटचे {n} दिवस!', today: 'आज शेवटचा दिवस!', more: '+ {n} अधिक',
        cat: { bharti: 'नवीन भरती', admission: 'प्रवेश सुरू', yojana: 'सरकारी योजना', certificate: 'प्रमाणपत्र' }, help: 'घरबसल्या फॉर्म भरून मिळेल' },
  hi: { posts: 'पद', last: 'अंतिम तिथि', online: 'ऑनलाइन आवेदन शुरू!', apply: 'Apply Now', docs: 'आवश्यक दस्तावेज़', scan: 'Scan करें · WhatsApp',
        tag: 'आपकी सेवा, हमारी ज़िम्मेदारी!', contact: 'CONTACT US', email: 'EMAIL US', left: 'सिर्फ़ {n} दिन बाकी!', today: 'आज आखिरी दिन!', more: '+ {n} और',
        cat: { bharti: 'नई भर्ती', admission: 'प्रवेश शुरू', yojana: 'सरकारी योजना', certificate: 'प्रमाणपत्र' }, help: 'घर बैठे फॉर्म भरवाएँ' },
  en: { posts: 'Posts', last: 'Last Date', online: 'Online Form Started!', apply: 'Apply Now', docs: 'Documents Required', scan: 'Scan · WhatsApp',
        tag: 'Your Success, Our Support!', contact: 'CONTACT US', email: 'EMAIL US', left: 'Only {n} days left!', today: 'Last day today!', more: '+ {n} more',
        cat: { bharti: 'New Recruitment', admission: 'Admissions Open', yojana: 'Govt Scheme', certificate: 'Certificate' }, help: 'We fill your form from home' },
};
const C = { navy: '#0A2463', navy2: '#163C8C', orange: '#FF7A00', orange2: '#FF4D00', red: '#E5232B', yellow: '#FFD21F', ink: '#0B1B3F', white: '#FFFFFF' };
const FONT = "'Mukta', 'Noto Sans Devanagari', sans-serif";

const bnLogo = new Image();
bnLogo.src = '../images/logo/vy-logo.png';

function rr(x, X, y, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(X, y, w, h, r) : x.rect(X, y, w, h); }
function wrap(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
// Find the largest font size that fits the text box
function fit(ctx, text, maxW, maxLines, start, min, weight = 800) {
  for (let s = start; s >= min; s -= 2) {
    ctx.font = `${weight} ${s}px ${FONT}`;
    const l = wrap(ctx, text, maxW);
    if (l.length <= maxLines && l.every((x) => ctx.measureText(x).width <= maxW)) return { size: s, lines: l };
  }
  ctx.font = `${weight} ${min}px ${FONT}`;
  return { size: min, lines: wrap(ctx, text, maxW).slice(0, maxLines) };
}
function bnDate(d, lang) {
  if (!d) return '';
  const [y, m, dd] = d.split('-').map(Number);
  try { return new Intl.DateTimeFormat({ mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' }[lang], { day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(new Date(y, m - 1, dd)); }
  catch (e) { return `${dd}/${m}/${y}`; }
}
function bnDays(d) {
  if (!d) return null;
  const [y, m, dd] = d.split('-').map(Number), t0 = new Date(); t0.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, dd) - t0) / 86400000);
}
function drawQR(ctx, text, x, y, size) {
  if (typeof qrcode === 'undefined') return;
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), pad = size * 0.06, cell = (size - pad * 2) / n;
  ctx.fillStyle = '#fff'; rr(ctx, x, y, size, size, 16); ctx.fill();
  ctx.fillStyle = C.navy;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
}
function check(ctx, cx, cy, r) {
  ctx.fillStyle = C.orange; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.45, cy); ctx.lineTo(cx - r * 0.1, cy + r * 0.35); ctx.lineTo(cx + r * 0.5, cy - r * 0.35); ctx.stroke();
}

async function drawBanner(canvas, d, opt = {}) {
  const lang = opt.lang || 'mr', story = opt.size === 'story', T = BN_TXT[lang];
  const W = 1080, H = story ? 1920 : 1080;
  // Sizes per format (compact for square post, larger for status/story)
  const S = story
    ? { logo: 150, tStart: 92, tLines: 4, sub: 44, infoH: 150, postF: 76, dateF: 58, rbH: 100, gap: 34, rowH: 62, fs: 34, qr: 260, cols: 1 }
    : { logo: 104, tStart: 66, tLines: 2, sub: 34, infoH: 108, postF: 58, dateF: 46, rbH: 78, gap: 18, rowH: 44, fs: 26, qr: 178, cols: 2 };
  canvas.width = W; canvas.height = H;
  const x = canvas.getContext('2d');
  try { await Promise.all([document.fonts.load(`800 60px Mukta`), document.fonts.load(`600 30px Mukta`), document.fonts.load(`700 30px Mukta`)]); } catch (e) {}

  const title = (d['title_' + lang] || d.title_mr || 'भरतीचे नाव').trim();
  const docs = String(d['docs_' + lang] || d.docs_mr || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const n = bnDays(d.last_date);
  const P = 56, boxW = W - P * 2;

  // ---- Background ----
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E6EEFB');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(22,60,140,.07)'; x.beginPath(); x.arc(W - 40, story ? 520 : 300, 360, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255,122,0,.08)'; x.beginPath(); x.arc(60, H - 360, 300, 0, Math.PI * 2); x.fill();
  x.fillStyle = C.navy; x.fillRect(0, 0, W, 14); x.fillStyle = C.orange; x.fillRect(0, 14, W, 6);
  // Small corner squares (matching the logo)
  [[W - 70, 44, 22, C.navy], [W - 104, 78, 16, C.orange], [W - 64, 84, 14, C.navy], [W - 132, 46, 12, C.navy]].forEach(([a, b, z, c]) => { x.fillStyle = c; rr(x, a, b, z, z, 3); x.fill(); });

  // ---- Header: logo + category ----
  let y = 36;
  if (bnLogo.complete && bnLogo.naturalWidth) { const lw = S.logo * bnLogo.naturalWidth / bnLogo.naturalHeight; x.drawImage(bnLogo, P - 6, y, lw, S.logo); }
  x.textBaseline = 'middle'; x.textAlign = 'center';
  x.font = `800 ${story ? 36 : 32}px ${FONT}`;
  const cat = T.cat[d.category] || T.cat.bharti, cw = x.measureText(cat).width + 56, cx = W - P - 110 - cw, cy = y + 22;
  const pg = x.createLinearGradient(cx, 0, cx + cw, 0); pg.addColorStop(0, C.orange); pg.addColorStop(1, C.orange2);
  x.fillStyle = pg; rr(x, cx, cy, cw, story ? 64 : 58, 32); x.fill();
  x.fillStyle = '#fff'; x.fillText(cat, cx + cw / 2, cy + (story ? 33 : 30));
  x.textAlign = 'right'; x.font = `700 ${story ? 28 : 25}px ${FONT}`; x.fillStyle = C.navy;
  x.fillText(T.help, W - P - 110, cy + (story ? 100 : 88));
  x.textAlign = 'left';
  y += S.logo + (story ? 34 : 22);

  // ---- Title box ----
  const tf = fit(x, title, boxW - 80, S.tLines, S.tStart, 40);
  const lh = tf.size * 1.2, subH = d.subtitle ? S.sub + 14 : 0;
  const boxH = tf.lines.length * lh + 56 + subH;
  const tg = x.createLinearGradient(P, y, P + boxW, y + boxH); tg.addColorStop(0, C.navy); tg.addColorStop(1, C.navy2);
  x.fillStyle = tg; rr(x, P, y, boxW, boxH, 34); x.fill();
  x.fillStyle = C.orange; rr(x, P, y + boxH - 12, boxW, 12, [0, 0, 34, 34]); x.fill();
  x.fillStyle = '#fff'; x.font = `800 ${tf.size}px ${FONT}`; x.textBaseline = 'top';
  tf.lines.forEach((l, i) => x.fillText(l, P + 40, y + 26 + i * lh));
  if (d.subtitle) { x.font = `700 ${S.sub}px ${FONT}`; x.fillStyle = '#FFB066'; x.fillText(d.subtitle, P + 40, y + 28 + tf.lines.length * lh); }
  if (n !== null && n >= 0 && n <= 3) { // "Last days" sticker
    const r = story ? 82 : 70; x.save(); x.translate(W - P - 30, y - 4); x.rotate(-0.18);
    x.fillStyle = C.red; x.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, rad = i % 2 ? r * 0.86 : r; x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } x.closePath(); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const st = n === 0 ? T.today : T.left.replace('{n}', n), sf = fit(x, st, r * 1.5, 2, story ? 30 : 26, 16, 800);
    sf.lines.forEach((l, i) => x.fillText(l, 0, (i - (sf.lines.length - 1) / 2) * sf.size * 1.1));
    x.restore(); x.textAlign = 'left';
  }
  y += boxH + S.gap;

  // ---- Posts + last date ----
  const hasPosts = !!String(d.posts || '').trim(), w1 = hasPosts ? 320 : 0, w2 = boxW - (hasPosts ? w1 + 24 : 0);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (hasPosts) {
    x.fillStyle = C.navy; rr(x, P, y, w1, S.infoH, 26); x.fill();
    const pf = fit(x, String(d.posts), w1 - 40, 1, S.postF, 30, 800);
    x.fillStyle = C.yellow; x.fillText(pf.lines[0], P + w1 / 2, y + S.infoH * 0.42);
    x.font = `700 ${story ? 32 : 28}px ${FONT}`; x.fillStyle = '#fff'; x.fillText(T.posts, P + w1 / 2, y + S.infoH * 0.78);
  }
  const bx = P + (hasPosts ? w1 + 24 : 0);
  x.fillStyle = '#fff'; rr(x, bx, y, w2, S.infoH, 26); x.fill();
  x.strokeStyle = C.orange; x.lineWidth = 4; rr(x, bx + 2, y + 2, w2 - 4, S.infoH - 4, 24); x.stroke();
  x.font = `700 ${story ? 34 : 30}px ${FONT}`; x.fillStyle = C.navy; x.fillText(T.last, bx + w2 / 2, y + S.infoH * 0.3);
  const df = fit(x, d.last_date ? bnDate(d.last_date, lang) : '—', w2 - 40, 1, S.dateF, 28, 800);
  x.fillStyle = C.red; x.fillText(df.lines[0], bx + w2 / 2, y + S.infoH * 0.68);
  x.textAlign = 'left';
  y += S.infoH + S.gap;

  // ---- "Online form started" ribbon + Apply Now ----
  const rbH = S.rbH, aw = story ? 230 : 210, ax = W - P - aw;
  x.fillStyle = C.yellow; x.beginPath();
  x.moveTo(P + 10, y + 8); x.lineTo(ax - 30, y); x.lineTo(ax - 10, y + rbH / 2); x.lineTo(ax - 30, y + rbH); x.lineTo(P, y + rbH - 6); x.lineTo(P + 18, y + rbH / 2); x.closePath(); x.fill();
  x.textBaseline = 'middle'; const of = fit(x, T.online, ax - P - 100, 1, story ? 54 : 46, 28, 800);
  x.fillStyle = C.ink; x.fillText(of.lines[0], P + 44, y + rbH / 2 + 2);
  const ag = x.createLinearGradient(ax, y, ax + aw, y); ag.addColorStop(0, C.red); ag.addColorStop(1, '#B5121B');
  x.fillStyle = ag; rr(x, ax, y + 8, aw, rbH - 16, 40); x.fill();
  x.fillStyle = '#fff'; x.font = `800 ${story ? 36 : 32}px ${FONT}`; x.textAlign = 'center'; x.fillText(T.apply + ' ›', ax + aw / 2, y + rbH / 2 + 2); x.textAlign = 'left';
  y += rbH + S.gap;

  // ---- Documents list + QR ----
  const footerH = story ? 150 : 132, fy = H - footerH;
  const availH = fy - 24 - y, qrS = Math.min(S.qr, availH - 40), docBoxW = boxW - qrS - 28;
  const listTop = story ? 104 : 88, rows = Math.max(1, Math.floor((availH - listTop - 8) / S.rowH));
  const cols = docs.length > rows ? S.cols : 1, cap = rows * cols;
  const shown = docs.length > cap ? docs.slice(0, cap - 1) : docs;
  const used = Math.ceil((shown.length + (docs.length > shown.length ? 1 : 0)) / cols);
  const dbH = Math.min(availH, listTop + Math.max(used, 1) * S.rowH + 6);
  x.fillStyle = 'rgba(255,255,255,.94)'; rr(x, P, y, docBoxW, dbH, 24); x.fill();
  x.strokeStyle = 'rgba(10,36,99,.12)'; x.lineWidth = 2; rr(x, P, y, docBoxW, dbH, 24); x.stroke();
  x.font = `700 ${story ? 30 : 26}px ${FONT}`;
  const hw = Math.min(docBoxW - 48, x.measureText(T.docs).width + 48);
  x.fillStyle = C.navy; rr(x, P + 22, y + 18, hw, story ? 52 : 46, 24); x.fill();
  x.fillStyle = '#fff'; x.fillText(T.docs, P + 46, y + 18 + (story ? 27 : 24));
  const colW = (docBoxW - 40) / cols;
  const items = shown.map((t) => ({ t })); if (docs.length > shown.length) items.push({ t: T.more.replace('{n}', docs.length - shown.length), more: 1 });
  items.forEach((it, i) => {
    const c = Math.floor(i / used), r = i % used, ix = P + 22 + c * colW, iy = y + listTop + r * S.rowH + S.rowH / 2 - 8;
    x.font = `${it.more ? 700 : 600} ${S.fs}px ${FONT}`;
    if (!it.more) check(x, ix + 16, iy, story ? 15 : 13);
    x.fillStyle = it.more ? C.orange : C.ink;
    let s = it.t; const mw = colW - 50; while (x.measureText(s).width > mw && s.length > 4) s = s.slice(0, -2);
    if (s !== it.t) s = s.trim() + '…';
    x.fillText(s, ix + (it.more ? 6 : 42), iy + 2);
  });
  if (!docs.length) { x.font = `600 ${S.fs}px ${FONT}`; x.fillStyle = '#6B7A93'; x.fillText('—', P + 46, y + listTop + 20); }
  const qx = W - P - qrS, qy = y;
  drawQR(x, `https://wa.me/${VY.whatsapp}?text=${encodeURIComponent((lang === 'en' ? 'Hello, I want to apply for: ' : lang === 'hi' ? 'नमस्ते, मुझे आवेदन करना है: ' : 'नमस्कार, मला अर्ज करायचा आहे: ') + title)}`, qx, qy, qrS);
  x.strokeStyle = C.orange; x.lineWidth = 4; rr(x, qx, qy, qrS, qrS, 16); x.stroke();
  x.textAlign = 'center'; x.font = `700 ${story ? 26 : 22}px ${FONT}`; x.fillStyle = C.navy; x.fillText(T.scan, qx + qrS / 2, qy + qrS + 24); x.textAlign = 'left';

  // ---- Footer ----
  const fg = x.createLinearGradient(0, fy, W, H); fg.addColorStop(0, C.navy); fg.addColorStop(1, '#061A4A');
  x.fillStyle = fg; x.fillRect(0, fy, W, footerH);
  x.fillStyle = C.orange; x.fillRect(0, fy, W, 8);
  const mid = fy + footerH / 2 + 4;
  x.fillStyle = C.orange; x.beginPath(); x.arc(P + 38, mid, 36, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 5; rr(x, P + 24, mid - 23, 28, 46, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(P + 38, mid + 14, 3.5, 0, Math.PI * 2); x.fill();
  x.textBaseline = 'middle';
  x.font = `700 24px ${FONT}`; x.fillStyle = C.orange; x.fillText(T.contact, P + 92, mid - 26);
  x.font = `800 50px ${FONT}`; x.fillStyle = '#fff'; x.fillText(VY.phone, P + 92, mid + 16);
  x.textAlign = 'right';
  x.font = `700 24px ${FONT}`; x.fillStyle = C.orange; x.fillText(T.email, W - P, mid - 34);
  const ef = fit(x, VY.email, 430, 1, 30, 20, 600); x.fillStyle = '#fff'; x.fillText(ef.lines[0], W - P, mid + 2);
  x.font = `700 24px ${FONT}`; x.fillStyle = C.yellow; x.fillText(T.tag, W - P, mid + 36);
  x.textAlign = 'left';
  return canvas;
}

function bannerCaption(d, lang = 'mr') {
  const T = BN_TXT[lang], title = (d['title_' + lang] || d.title_mr || '').trim();
  const docs = String(d['docs_' + lang] || d.docs_mr || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  let s = `🔴 ${title}${d.subtitle ? ' ' + d.subtitle : ''}\n`;
  if (d.posts) s += `📌 ${T.posts}: ${d.posts}\n`;
  if (d.last_date) s += `📅 ${T.last}: ${bnDate(d.last_date, lang)}\n`;
  if (d.fee_note) s += `💰 ${d.fee_note}\n`;
  if (docs.length) s += `\n📄 ${T.docs}:\n` + docs.map((x) => '✅ ' + x).join('\n') + '\n';
  s += `\n🏠 ${T.help}\n📞 WhatsApp: ${VY.phone}\n🌐 ${location.origin}\n\n#VYEServices #Bharti #OnlineForm #Maharashtra`;
  return s;
}
