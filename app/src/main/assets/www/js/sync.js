"use strict";
(function () {
const HZ = window.HZ;
const S = HZ.sync = { mode: "wifi", running: false, peers: {}, log: [], onChange: null };
const note = (t) => { S.log.unshift({ t: Date.now(), m: t }); S.log = S.log.slice(0, 40); if (S.onChange) S.onChange(); };
const changed = () => { if (S.onChange) S.onChange(); };
S.available = () => !!(window.Android && Android.syncAvailable && Android.syncAvailable());

S.start = function (mode) {
  if (!S.available()) return false;
  S.mode = mode; S.running = true; S.peers = {}; S.log = [];
  note(mode === "wifi" ? "Mode Wi-Fi : recherche des téléphones proches…" : "Mode Bluetooth : recherche des téléphones proches…");
  Android.syncStart(mode, HZ.cfg.term + "-" + (HZ.cfg.agent || "agent").replace(/[^A-Za-z0-9]/g, "").slice(0, 12));
  changed(); return true;
};
S.stop = function () { if (S.available()) Android.syncStop(); S.running = false; S.peers = {}; note("Synchronisation arrêtée."); };

const send = (id, obj) => Android.syncSend(id, JSON.stringify(obj));
const peer = id => S.peers[id] = S.peers[id] || { id, name: id, state: "trouvé", pct: 0, gotData: false, sentData: false, added: 0 };

// message reçu d'un autre téléphone
async function onMessage(id, msg) {
  const p = peer(id);
  if (msg.t === "hello") {
    p.term = msg.term; p.name = msg.agent ? msg.agent + " (" + msg.term + ")" : msg.term;
    const theirs = msg.manifest || {}; const out = [];
    HZ.recs.forEach(r => { if (!(r.id in theirs) || (r.updated || 0) > theirs[r.id]) out.push(HZ.strip(r)); });
    p.state = "échange"; changed();
    send(id, { t: "data", recs: out, extras: HZ.cfg.extras, from: HZ.cfg.term });
    p.sentData = true; p.sentCount = out.length; note("Envoi de " + out.length + " fiche(s) à " + p.name); checkDone(p);
  } else if (msg.t === "data") {
    const r = await HZ.merge(msg.recs, msg.extras);
    p.gotData = true; p.added = r.added; p.updated = r.updated; p.dups = r.dups;
    note("Reçu de " + p.name + " : " + r.added + " nouvelle(s) fiche(s), " + r.updated + " mise(s) à jour" + (r.newLists ? ", " + r.newLists + " élément(s) de liste ajouté(s)" : ""));
    if (S.afterMerge) S.afterMerge(r); checkDone(p);
  }
}
function checkDone(p) { if (p.gotData && p.sentData) { p.state = "terminé"; p.pct = 100; note("Terminé avec " + p.name + (p.dups ? " · " + p.dups + " doublon(s) à vérifier" : "")); } changed(); }

window.onSyncEvent = function (e) {
  const p = e.id ? peer(e.id) : null;
  switch (e.type) {
    case "state": note(e.extra); break;
    case "error": note("Erreur : " + (e.extra || "inconnue")); if (!e.id) S.running = false; break;
    case "peer-found": p.name = e.name; p.state = "trouvé"; note("Téléphone trouvé : " + e.name); break;
    case "peer-lost": if (p && p.state === "trouvé") delete S.peers[e.id]; break;
    case "connecting": p.name = e.name; p.state = "connexion"; break;
    case "connected":
      p.name = e.name; p.state = "connecté"; note("Connecté à " + e.name);
      send(e.id, { t: "hello", v: 1, term: HZ.cfg.term, agent: HZ.cfg.agent, manifest: HZ.manifest() }); break;
    case "failed": if (p) p.state = "échec"; note("Connexion impossible avec " + (e.name || "un téléphone") + (e.extra ? " (" + e.extra + ")" : "")); break;
    case "disconnected": if (p && p.state !== "terminé") p.state = "déconnecté"; break;
    case "progress": if (p) p.pct = e.pct; break;
    case "received": {
      const txt = Android.syncRead(e.handle); let msg = null;
      try { msg = JSON.parse(txt); } catch (err) { note("Message illisible"); }
      if (msg) onMessage(e.id, msg).catch(err => note("Erreur de fusion : " + err.message));
      break;
    }
    case "sent": break;
  }
  changed();
};

// ---------- plan B : fichier de synchronisation ----------
S.exportFile = async function (share) {
  const name = "HorizCom_synchro_" + HZ.cfg.term + "_" + HZ.today() + ".json";
  return HZ.saveBlob(name, "application/json", new TextEncoder().encode(HZ.buildSyncFile()), share);
};
S.importFiles = async function (files) {
  let added = 0, updated = 0, lists = 0, bad = 0;
  for (const f of files) {
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== "horizcom" || !Array.isArray(d.recs)) { bad++; continue; }
      const r = await HZ.merge(d.recs, d.extras); added += r.added; updated += r.updated; lists += r.newLists;
    } catch (e) { bad++; }
  }
  return { added, updated, lists, bad };
};
})();
