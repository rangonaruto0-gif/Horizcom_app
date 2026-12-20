"use strict";
(function () {
const HZ = window.HZ; const F = HZ.face = { ready: false, loading: null };

F.load = function () {
  if (F.loading) return F.loading;
  F.loading = (async () => {
    try { await faceapi.tf.setBackend("webgl"); } catch (e) { /* repli sur cpu */ }
    if (faceapi.tf.getBackend() !== "webgl") await faceapi.tf.setBackend("cpu");
    await faceapi.tf.ready();
    await faceapi.nets.tinyFaceDetector.loadFromUri("models");
    await faceapi.nets.faceLandmark68TinyNet.loadFromUri("models");
    await faceapi.nets.faceRecognitionNet.loadFromUri("models");
    F.ready = true;
  })().catch(e => { F.loading = null; throw e; });
  return F.loading;
};

F.fileToCanvas = async function (file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close();
  return c;
};

function region(canvas, b) {
  const sx = Math.max(0, b.x), sy = Math.max(0, b.y), sw = Math.max(8, Math.min(canvas.width - sx, b.width)), sh = Math.max(8, Math.min(canvas.height - sy, b.height));
  const w = 96, h = Math.max(8, Math.round(96 * sh / sw)); const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.drawImage(canvas, sx, sy, sw, sh, 0, 0, w, h); return x.getImageData(0, 0, w, h);
}
F.measure = function (img) {
  const d = img.data, w = img.width, h = img.height; const g = new Float32Array(w * h); let sum = 0;
  for (let i = 0; i < w * h; i++) { const v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; g[i] = v; sum += v; }
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; s2 += l * l; n++; }
  return { mean: sum / (w * h), sharp: s2 / n - (s / n) * (s / n) };
};
F.SHARP_MIN = 35; F.DARK = 38; F.BRIGHT = 228; F.SIZE_MIN = 0.2;

async function detect(canvas) {
  const tries = [{ inputSize: 416, scoreThreshold: 0.4 }, { inputSize: 608, scoreThreshold: 0.3 }];
  for (const t of tries) {
    const res = await faceapi.detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions(t)).withFaceLandmarks(true).withFaceDescriptors();
    if (res.length) return res;
  }
  return [];
}

// Analyse une photo : visage, netteté, lumière, cadrage, empreinte du visage
F.analyze = async function (canvas) {
  await F.load();
  const res = await detect(canvas);
  if (!res.length) {
    const g = F.measure(region(canvas, { x: 0, y: 0, width: canvas.width, height: canvas.height }));
    const why = g.sharp < F.SHARP_MIN ? "Photo floue : tenez le téléphone bien immobile." : g.mean < F.DARK ? "Photo trop sombre : tournez-vous vers la lumière." : "Aucun visage détecté : reprenez la photo de face, avec de la lumière.";
    return { found: false, count: 0, checks: [{ k: "Visage", ok: false, t: "Non détecté" }], issues: [why], box: null, desc: null, ok: false };
  }
  res.sort((a, b) => b.detection.box.area - a.detection.box.area);
  const r = res[0], b = r.detection.box, W = canvas.width, H = canvas.height;
  const m = F.measure(region(canvas, b)); const checks = [], issues = [];
  checks.push({ k: "Visage", ok: true, t: res.length > 1 ? "Plusieurs visages" : "Détecté" });
  if (res.length > 1) { checks[0].ok = false; issues.push("Plusieurs visages sur la photo : une seule personne doit apparaître."); }
  const big = b.width / W >= F.SIZE_MIN; checks.push({ k: "Taille", ok: big, t: big ? "Bonne" : "Trop petit" }); if (!big) issues.push("Visage trop petit : rapprochez-vous.");
  const inside = b.x >= 0.01 * W && b.y >= 0.01 * H && b.x + b.width <= 0.99 * W && b.y + b.height <= 0.99 * H;
  checks.push({ k: "Cadrage", ok: inside, t: inside ? "Centré" : "Visage coupé" }); if (!inside) issues.push("Visage coupé : centrez-le dans la photo.");
  const lightOk = m.mean >= F.DARK && m.mean <= F.BRIGHT;
  checks.push({ k: "Lumière", ok: lightOk, t: lightOk ? "Correcte" : (m.mean < F.DARK ? "Trop sombre" : "Trop claire") });
  if (!lightOk) issues.push(m.mean < F.DARK ? "Trop sombre : tournez-vous vers la lumière." : "Trop clair : évitez le contre-jour ou le soleil direct.");
  const sharpOk = m.sharp >= F.SHARP_MIN; checks.push({ k: "Netteté", ok: sharpOk, t: sharpOk ? "Bonne" : "Floue" }); if (!sharpOk) issues.push("Photo floue : tenez le téléphone bien immobile.");
  return { found: true, count: res.length, checks, issues, box: { x: b.x, y: b.y, width: b.width, height: b.height }, desc: Array.from(r.descriptor, x => Math.round(x * 1e4) / 1e4), ok: issues.length === 0, m };
};

// Recadrage portrait 3:4 centré sur le visage (330 x 440, JPEG)
F.portrait = function (src, box) {
  const W = src.width, H = src.height; let cw, ch, cx, cy;
  if (box) { cw = box.width * 2.1; cx = box.x + box.width / 2; cy = box.y + box.height / 2 + box.height * 0.18; ch = cw * 4 / 3; }
  else { cw = Math.min(W, H * 3 / 4); ch = cw * 4 / 3; cx = W / 2; cy = H / 2; }
  const sc = Math.min(1, W / cw, H / ch); cw *= sc; ch *= sc;
  const x = Math.min(Math.max(0, cx - cw / 2), W - cw), y = Math.min(Math.max(0, cy - ch / 2), H - ch);
  const o = document.createElement("canvas"); o.width = 330; o.height = 440;
  const c = o.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, 330, 440); c.drawImage(src, x, y, cw, ch, 0, 0, 330, 440);
  return o.toDataURL("image/jpeg", 0.78);
};

F.process = async function (file) {
  const canvas = await F.fileToCanvas(file);
  const a = await F.analyze(canvas);
  return { analysis: a, photo: F.portrait(canvas, a.box), desc: a.desc };
};
})();
