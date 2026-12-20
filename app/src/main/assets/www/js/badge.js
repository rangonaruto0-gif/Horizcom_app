"use strict";
(function () {
const HZ = window.HZ; const NAVY = "#1F2A52", GOLD = "#C9962B";
let logo = null;
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
function fit(c, text, maxW, size, weight, minSize) {
  let s = size; do { c.font = weight + " " + s + "px system-ui, Arial, sans-serif"; if (c.measureText(text).width <= maxW) break; s -= 2; } while (s > (minSize || 16)); return s;
}
function wrap(c, text, maxW) {
  const words = text.split(" "); const lines = []; let cur = "";
  words.forEach(w => { const t = cur ? cur + " " + w : w; if (c.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } });
  if (cur) lines.push(cur); return lines;
}
// Dessine le badge (85,6 x 54 mm) : 1011 x 638 pixels
HZ.drawBadge = async function (rec, opt) {
  opt = opt || {};
  if (!logo) logo = await loadImg("img/chandelier.png");
  const W = 1011, H = 638; const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d");
  const cat = HZ.CATS[rec.cat != null ? rec.cat : HZ.catOf(rec.fonction)] || HZ.CATS[7];
  c.fillStyle = "#fff"; rr(c, 0, 0, W, H, opt.square ? 0 : 30); c.fill(); c.save(); rr(c, 0, 0, W, H, opt.square ? 0 : 30); c.clip();
  c.fillStyle = NAVY; c.fillRect(0, 0, W, 104); c.fillStyle = GOLD; c.fillRect(0, 104, W, 8);
  if (logo) { const h = 86, w = h * logo.width / logo.height; c.drawImage(logo, 22, 9, w, h); }
  c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; c.font = "bold 33px system-ui, Arial, sans-serif"; c.fillText("ÉGLISE DE PATMOS DIEUDONNÉ", 120, 52);
  c.fillStyle = "#E9C46A"; c.font = "22px system-ui, Arial, sans-serif"; c.fillText("DE CÔTE D’IVOIRE", 120, 84);
  c.fillStyle = GOLD; rr(c, 742, 32, 252, 44, 22); c.fill(); c.fillStyle = NAVY; c.font = "bold 22px system-ui, Arial, sans-serif"; c.textAlign = "center"; c.fillText("CARTE DE MEMBRE", 868, 62); c.textAlign = "left";
  // photo
  const px = 36, py = 140, pw = 262, ph = 350;
  c.fillStyle = GOLD; rr(c, px - 8, py - 8, pw + 16, ph + 16, 22); c.fill();
  c.save(); rr(c, px, py, pw, ph, 15); c.clip(); c.fillStyle = "#E4E0D4"; c.fillRect(px, py, pw, ph);
  if (rec.photo) { const im = await loadImg(rec.photo); if (im) { const s = Math.max(pw / im.width, ph / im.height); const w = im.width * s, h = im.height * s; c.drawImage(im, px + (pw - w) / 2, py + (ph - h) / 2, w, h); } }
  else { c.fillStyle = "#5A6080"; c.font = "bold 30px system-ui, Arial"; c.textAlign = "center"; c.fillText("PHOTO", px + pw / 2, py + ph / 2); c.textAlign = "left"; }
  c.restore();
  // texte
  const tx = 338, tw = W - tx - 34; let y = 168;
  const name = HZ.clean(rec.nom).toUpperCase(); let size = 46; c.font = "bold " + size + "px system-ui, Arial"; let lines = wrap(c, name, tw);
  while (lines.length > 2 && size > 28) { size -= 2; c.font = "bold " + size + "px system-ui, Arial"; lines = wrap(c, name, tw); }
  c.fillStyle = NAVY; lines.slice(0, 2).forEach((l, i) => { const s = fit(c, l, tw, size, "bold", 22); c.fillText(l, tx, y + i * (size + 6)); }); y += Math.min(lines.length, 2) * (size + 6) + 8;
  const fz = fit(c, rec.fonction || "", tw - 40, 26, "bold", 16); const fw = Math.min(tw, c.measureText(rec.fonction || "").width + 40);
  c.fillStyle = GOLD; rr(c, tx, y, fw, 42, 21); c.fill(); c.fillStyle = NAVY; c.fillText(rec.fonction || "", tx + 20, y + 30); y += 74;
  c.fillStyle = "#3A4468"; fit(c, (rec.branche || "") + " · " + (rec.ville || ""), tw, 28, "600", 18); c.fillText((rec.branche || "") + " · " + (rec.ville || ""), tx, y); y += 36;
  c.font = "24px system-ui, Arial"; c.fillText("Zone : " + (rec.zone || ""), tx, y); y += 36;
  fit(c, rec.contacts || "", tw, 26, "normal", 16); c.fillText(rec.contacts || "", tx, y);
  c.fillStyle = "#5A6080"; c.font = "bold 17px system-ui, Arial"; c.fillText("MATRICULE", tx, 500);
  c.fillStyle = NAVY; c.font = "bold 40px ui-monospace, Consolas, monospace"; c.fillText(rec.mat || "", tx, 542);
  c.fillStyle = "#5A6080"; c.font = "18px system-ui, Arial"; c.textAlign = "right"; c.fillText("Délivrée le " + HZ.fmtDate(rec.created || Date.now()), W - 34, 542); c.textAlign = "left";
  c.fillStyle = cat.col; c.fillRect(0, 580, W, 58); c.fillStyle = "#fff"; c.font = "bold 28px system-ui, Arial"; c.textAlign = "center";
  try { c.letterSpacing = "6px"; } catch (e) { }
  c.fillText((rec.fonction && HZ.catOf(rec.fonction) === 7 ? rec.fonction : cat.n).toUpperCase(), W / 2, 618); c.textAlign = "left";
  c.restore();
  if (!opt.square) { c.strokeStyle = "#D5D9E6"; c.lineWidth = 2; rr(c, 1, 1, W - 2, H - 2, 30); c.stroke(); }
  return cv;
};
HZ.canvasToU8 = (cv, type, q) => new Promise(res => cv.toBlob(b => b.arrayBuffer().then(a => res(new Uint8Array(a))), type || "image/png", q));

// ---------- PDF minimal (planches A4 de badges) ----------
HZ.makePdf = function (pages) {
  const enc = new TextEncoder(); const chunks = []; let off = 0; const offs = [];
  const push = x => { const u = typeof x === "string" ? enc.encode(x) : x; chunks.push(u); off += u.length; };
  const objs = []; // {id, build()}
  let id = 3; const pageIds = [];
  const defs = [];
  pages.forEach(p => {
    const imgIds = p.items.map(() => id++); const contentId = id++; const pageId = id++; pageIds.push(pageId);
    defs.push({ imgIds, contentId, pageId, p });
  });
  push("%PDF-1.4\n");
  const obj = (n, head, stream) => {
    offs[n] = off; push(n + " 0 obj\n");
    if (stream) { push(head.replace("LEN", String(stream.length)) + "\nstream\n"); push(stream); push("\nendstream\nendobj\n"); } else { push(head + "\nendobj\n"); }
  };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [" + pageIds.map(i => i + " 0 R").join(" ") + "] /Count " + pageIds.length + " >>");
  defs.forEach(d => {
    d.p.items.forEach((it, k) => obj(d.imgIds[k], "<< /Type /XObject /Subtype /Image /Width " + it.w + " /Height " + it.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length LEN >>", it.jpg));
    const content = d.p.items.map((it, k) => "q " + it.pw.toFixed(2) + " 0 0 " + it.ph.toFixed(2) + " " + it.x.toFixed(2) + " " + it.y.toFixed(2) + " cm /Im" + k + " Do Q").join("\n");
    obj(d.contentId, "<< /Length LEN >>", enc.encode(content));
    obj(d.pageId, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << " + d.imgIds.map((n, k) => "/Im" + k + " " + n + " 0 R").join(" ") + " >> >> /Contents " + d.contentId + " 0 R >>");
  });
  const xref = off; const total = id;
  push("xref\n0 " + total + "\n0000000000 65535 f \n");
  for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, "0") + " 00000 n \n");
  push("trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  const out = new Uint8Array(off); let p = 0; chunks.forEach(u => { out.set(u, p); p += u.length; }); return out;
};
// planches : 2 colonnes x 5 lignes par page A4
HZ.badgesPdf = async function (recs, onProgress) {
  const BW = 242.6, BH = 153.1, gx = 10, gy = 6, mx = (595.28 - 2 * BW - gx) / 2, my = (841.89 - 5 * BH - 4 * gy) / 2;
  const pages = []; let cur = null;
  for (let i = 0; i < recs.length; i++) {
    if (i % 10 === 0) { cur = { items: [] }; pages.push(cur); }
    const k = i % 10, col = k % 2, row = Math.floor(k / 2);
    const cv = await HZ.drawBadge(recs[i], { square: true }); const jpg = await HZ.canvasToU8(cv, "image/jpeg", 0.88);
    cur.items.push({ jpg, w: cv.width, h: cv.height, pw: BW, ph: BH, x: mx + col * (BW + gx), y: 841.89 - my - (row + 1) * BH - row * gy });
    if (onProgress) onProgress(i + 1, recs.length);
  }
  return HZ.makePdf(pages);
};
})();
