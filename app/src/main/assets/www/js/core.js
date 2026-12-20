"use strict";
(function () {
const HZ = window.HZ = window.HZ || {};
HZ.FACE_LEVELS = { strict: 0.40, normal: 0.45, large: 0.52 };
HZ.faceT = () => HZ.FACE_LEVELS[(HZ.cfg && HZ.cfg.opts && HZ.cfg.opts.face) || "normal"];
HZ.VERSION = "1.0.0";

// ---------- utilitaires ----------
HZ.$ = (s, r) => (r || document).querySelector(s);
HZ.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
HZ.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
HZ.norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
HZ.clean = s => String(s || "").replace(/\s+/g, " ").trim();
HZ.phoneKeys = contacts => {
  const out = [];
  String(contacts || "").split(/[\/,;|]|\bet\b/i).forEach(t => { const d = t.replace(/\D/g, ""); if (d.length >= 8) out.push(d.slice(-8)); });
  return Array.from(new Set(out));
};
HZ.uid = () => { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, b => (b % 36).toString(36)).join(""); };
HZ.dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
HZ.fmtDate = t => { const d = new Date(t); const p = n => String(n).padStart(2, "0"); return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear(); };
HZ.today = () => { const d = new Date(); const p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

// ---------- catégories ----------
HZ.CATS = {
  0: { n: "Direction nationale", col: "#8B1E2D" }, 1: { n: "Président de branche", col: "#1F6F4A" },
  2: { n: "Akoto", col: "#7A3E8E" }, 3: { n: "Prédicateur", col: "#B5651D" },
  4: { n: "Dirigeant", col: "#B04A2B" }, 5: { n: "Fidèle", col: "#2F6F9F" },
  6: { n: "Conseiller", col: "#00796B" }, 7: { n: "Autre fonction", col: "#5A6080" }
};
HZ.catOf = name => { const f = HZ.FONCTIONS.find(x => HZ.norm(x.n) === HZ.norm(name)); return f ? f.c : 7; };

// ---------- configuration (petite, dans localStorage) ----------
const CFG_KEY = "hz_cfg";
HZ.cfg = null;
HZ.loadCfg = () => {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CFG_KEY) || "null"); } catch (e) { c = null; }
  HZ.cfg = c || { term: null, agent: "", seq: 0, pin: null, extras: { zones: [], villes: [], branches: [], fonctions: [] }, opts: { preview: true, keepPlace: false } };
  HZ.cfg.extras = HZ.cfg.extras || { zones: [], villes: [], branches: [], fonctions: [] };
  ["zones", "villes", "branches", "fonctions"].forEach(k => HZ.cfg.extras[k] = HZ.cfg.extras[k] || []);
  HZ.cfg.opts = HZ.cfg.opts || { preview: true, keepPlace: false };
};
HZ.saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(HZ.cfg)); } catch (e) { console.error(e); } };
HZ.newTerm = () => { const al = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; const a = new Uint8Array(4); crypto.getRandomValues(a); a.forEach(b => s += al[b % al.length]); return s; };

// ---------- listes (zones, villes, branches, fonctions) ----------
HZ.listOf = kind => {
  const base = { zones: HZ.ZONES, branches: HZ.BRANCHES, villes: [], fonctions: HZ.FONCTIONS.map(f => f.n) }[kind] || [];
  const all = base.slice(); const seen = new Set(base.map(HZ.norm));
  HZ.cfg.extras[kind].forEach(v => { if (!seen.has(HZ.norm(v))) { seen.add(HZ.norm(v)); all.push(v); } });
  if (kind === "zones" || kind === "villes" || kind === "branches") all.sort((a, b) => a.localeCompare(b, "fr"));
  return all;
};
// ajoute une valeur absente de la liste ; retourne la valeur officielle (existante ou nouvelle)
HZ.addExtra = (kind, value) => {
  value = HZ.clean(value); if (!value) return null;
  const hit = HZ.listOf(kind).find(v => HZ.norm(v) === HZ.norm(value));
  if (hit) return { value: hit, created: false };
  HZ.cfg.extras[kind].push(value); HZ.saveCfg();
  return { value, created: true };
};
HZ.similar = (kind, value) => {
  const n = HZ.norm(value); if (n.length < 4) return null;
  return HZ.listOf(kind).find(v => { const m = HZ.norm(v); return m !== n && (m.includes(n) || n.includes(m)); }) || null;
};
HZ.isExtra = (kind, value) => HZ.cfg.extras[kind].some(v => HZ.norm(v) === HZ.norm(value));
HZ.mergeExtras = ex => {
  let n = 0;
  if (!ex) return 0;
  ["zones", "villes", "branches", "fonctions"].forEach(k => (ex[k] || []).forEach(v => { if (HZ.addExtra(k, v) && HZ.addExtra(k, v).created) n++; }));
  return n;
};

// ---------- base de données des fiches (IndexedDB) ----------
let db = null;
HZ.dbOpen = () => new Promise((res, rej) => {
  const r = indexedDB.open("horizcom", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("records", { keyPath: "id" }); };
  r.onsuccess = () => { db = r.result; res(); };
  r.onerror = () => rej(r.error);
});
HZ.dbAll = () => new Promise((res, rej) => { const q = db.transaction("records", "readonly").objectStore("records").getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
HZ.dbPut = recs => new Promise((res, rej) => {
  const t = db.transaction("records", "readwrite"); const s = t.objectStore("records");
  [].concat(recs).forEach(r => s.put(r)); t.oncomplete = () => res(); t.onerror = () => rej(t.error);
});
HZ.dbClear = () => new Promise((res, rej) => { const t = db.transaction("records", "readwrite"); t.objectStore("records").clear(); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });

HZ.recs = []; HZ.byId = new Map();
HZ.load = async () => { HZ.recs = await HZ.dbAll(); HZ.byId = new Map(HZ.recs.map(r => [r.id, r])); };
HZ.live = () => HZ.recs.filter(r => !r.deleted);
HZ.liveSorted = () => HZ.live().sort((a, b) => (a.created || 0) - (b.created || 0));

// ---------- création d'une fiche ----------
HZ.nextMat = (cat, consume) => {
  const n = HZ.cfg.seq + 1; if (consume) { HZ.cfg.seq = n; HZ.saveCfg(); }
  return "EPDCI-" + cat + "-" + HZ.cfg.term + "-" + String(n).padStart(4, "0");
};

// ---------- détection des doublons ----------
HZ.findPhoneDup = (contacts, ignoreId) => {
  const keys = HZ.phoneKeys(contacts); if (!keys.length) return null;
  return HZ.live().find(r => r.id !== ignoreId && HZ.phoneKeys(r.contacts).some(k => keys.includes(k))) || null;
};
HZ.findFaceDup = (desc, ignoreId) => {
  if (!desc) return null; let best = null, bd = 9;
  for (const r of HZ.recs) {
    if (r.deleted || r.id === ignoreId || !r.desc) continue;
    const d = HZ.dist(desc, r.desc); if (d < bd) { bd = d; best = r; }
  }
  return best && bd < HZ.faceT() ? { rec: best, dist: bd } : null;
};
const resolved = (a, b) => (a.dupOk || []).includes(b.id) || (b.dupOk || []).includes(a.id);
// recalcule les signalements de doublons pour les fiches indiquées (comparées à toutes les autres)
HZ.refreshDups = changed => {
  const live = HZ.live(); const touched = new Set();
  changed.forEach(x => {
    (x.dup || []).forEach(id => { const o = HZ.byId.get(id); if (o && o.dup) { o.dup = o.dup.filter(i => i !== x.id); touched.add(o); } });
    x.dup = []; touched.add(x);
  });
  changed.forEach(x => {
    if (x.deleted) return; const keys = HZ.phoneKeys(x.contacts);
    live.forEach(o => {
      if (o.id === x.id || resolved(x, o)) return;
      const samePhone = keys.length && HZ.phoneKeys(o.contacts).some(k => keys.includes(k));
      const sameFace = x.desc && o.desc && HZ.dist(x.desc, o.desc) < HZ.faceT();
      if (samePhone || sameFace) {
        x.dup = x.dup || []; o.dup = o.dup || [];
        if (!x.dup.includes(o.id)) x.dup.push(o.id);
        if (!o.dup.includes(x.id)) o.dup.push(x.id);
        touched.add(o);
      }
    });
  });
  return Array.from(touched);
};

// ---------- fusion (synchronisation, import) ----------
HZ.strip = r => { const c = Object.assign({}, r); delete c.dup; return c; };
HZ.merge = async (incoming, extras) => {
  let added = 0, updated = 0; const changed = [];
  for (const r of incoming || []) {
    if (!r || !r.id) continue;
    const e = HZ.byId.get(r.id);
    if (!e) { HZ.recs.push(r); HZ.byId.set(r.id, r); changed.push(r); added++; }
    else if ((r.updated || 0) > (e.updated || 0)) { const keepDup = e.dup; Object.assign(e, r); e.dup = keepDup; changed.push(e); updated++; }
  }
  const newLists = HZ.mergeExtras(extras);
  const touched = HZ.refreshDups(changed);
  const toSave = Array.from(new Set(changed.concat(touched)));
  if (toSave.length) await HZ.dbPut(toSave);
  return { added, updated, newLists, dups: HZ.live().filter(r => (r.dup || []).length).length };
};
HZ.manifest = () => { const m = {}; HZ.recs.forEach(r => m[r.id] = r.updated || 0); return m; };

HZ.saveRec = async r => { r.updated = Date.now(); HZ.byId.set(r.id, r); if (!HZ.recs.includes(r)) HZ.recs.push(r); await HZ.dbPut(r); };
HZ.deleteRec = async r => {
  const touched = HZ.refreshDups([r]);
  r.deleted = true; r.photo = ""; r.desc = null; r.dup = []; await HZ.saveRec(r);
  const others = touched.filter(o => o !== r); if (others.length) await HZ.dbPut(others);
};

// ---------- statistiques ----------
HZ.stats = () => {
  const by = {}; const tot = { fideles: 0, pres: 0, akoto: 0, cons: 0, pred: 0 };
  HZ.live().forEach(r => {
    const b = r.branche || "—"; const x = by[b] = by[b] || { b, fideles: 0, pres: 0, akoto: 0, cons: 0, pred: 0 };
    const f = HZ.norm(r.fonction); x.fideles++; tot.fideles++;
    const add = k => { x[k]++; tot[k]++; };
    if (f === "president de branche") add("pres"); else if (f === "akoto") add("akoto"); else if (f === "conseiller") add("cons"); else if (f === "predicateur") add("pred");
  });
  return { rows: Object.values(by).sort((a, b) => a.b.localeCompare(b.b, "fr")), tot };
};

// ---------- enregistrement de fichiers (Android ou navigateur) ----------
HZ.b64 = u8 => { let s = ""; const n = 0x8000; for (let i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return btoa(s); };
HZ.saveBlob = async (name, mime, u8, share) => {
  if (window.Android && Android.saveFile) {
    const b = HZ.b64(u8);
    if (share && Android.shareFile) { const r = Android.shareFile(name, mime, b); return { ok: r === "ok", path: "partage" }; }
    const p = Android.saveFile(name, mime, b);
    return { ok: !String(p).startsWith("ERR"), path: p };
  }
  const url = URL.createObjectURL(new Blob([u8], { type: mime }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true, path: "Téléchargements/" + name };
};
HZ.dataUrlToU8 = d => { const b = atob(d.split(",")[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

// ---------- code PIN (facultatif) ----------
HZ.hashPin = async (pin, salt) => { const d = new TextEncoder().encode(salt + ":" + pin); const h = await crypto.subtle.digest("SHA-256", d); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join(""); };
})();
