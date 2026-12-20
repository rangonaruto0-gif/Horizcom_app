"use strict";
(function () {
const HZ = window.HZ, $ = HZ.$, esc = HZ.esc;
const U = { tab: "saisie", draft: null, f: { q: "", zone: "", branche: "", fonction: "", flag: false }, shown: 60, modals: [], saving: false };
const KIND = { zone: "zones", ville: "villes", branche: "branches", fonction: "fonctions" };
const LABEL = { zone: "Zone", ville: "Ville", branche: "Branche", fonction: "Fonction" };
const ICONS = { saisie: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', membres: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>', stats: '<path d="M5 21V10M12 21V4M19 21v-8"/>', synchro: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/>', reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>' };
const TABS = [["saisie", "Saisie"], ["membres", "Membres"], ["stats", "Stats"], ["synchro", "Synchro"], ["reglages", "Réglages"]];

// ---------- composants ----------
let tt;
function toast(msg, act) {
  const t = $("#toast"); t.innerHTML = "<span>" + esc(msg) + "</span>" + (act ? "<button>" + esc(act.label) + "</button>" : ""); t.classList.add("on");
  if (act) t.querySelector("button").onclick = () => { t.classList.remove("on"); act.fn(); };
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), act ? 7000 : 3200);
}
function modal(o) {
  return new Promise(res => {
    const el = document.createElement("div"); el.className = "back"; const acts = o.actions || [];
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + (o.title ? "<h3>" + esc(o.title) + "</h3>" : "") + '<div class="mbody">' + (o.body || "") + '</div><div class="acts">' + acts.map((a, i) => '<button class="btn ' + (a.cls || "") + '" data-i="' + i + '">' + esc(a.label) + "</button>").join("") + "</div></div>";
    $("#modal-root").appendChild(el);
    const m = { el, dismiss: o.dismiss !== false, close: v => { el.remove(); U.modals = U.modals.filter(x => x !== m); res(v); } };
    U.modals.push(m);
    el.addEventListener("click", e => {
      const b = e.target.closest("button[data-i]");
      if (b) { const a = acts[+b.dataset.i]; if (a.keep) { a.fn(m); return; } m.close(a.value); }
      else if (e.target === el && m.dismiss) m.close(null);
    });
    if (o.onopen) o.onopen(m);
  });
}
function busy(text) {
  const el = document.createElement("div"); el.className = "back"; el.innerHTML = '<div class="sheet" style="align-items:center;text-align:center"><span class="spin"></span><div id="busyT">' + esc(text) + "</div></div>";
  $("#modal-root").appendChild(el); const m = { el, dismiss: false, close: () => { el.remove(); U.modals = U.modals.filter(x => x !== m); } }; U.modals.push(m);
  return { set: t => { const n = el.querySelector("#busyT"); if (n) n.textContent = t; }, close: m.close };
}
const ask = (title, body, label, cls) => modal({ title, body, actions: [{ label, cls: cls || "navy", value: true }, { label: "Annuler", value: false }] });
const dupCard = r => '<div class="item" style="cursor:default"><img src="' + (r.photo || "") + '" alt=""><div><b>' + esc(r.nom) + '</b><small>' + esc(r.mat) + "</small><small>" + esc(r.branche) + " · " + esc(r.ville) + " · " + esc(r.contacts) + "</small></div></div>";

// ---------- cadre de l'application ----------
const pad = n => String(n).padStart(4, "0");
const matPreview = () => "EPDCI-" + HZ.catOf((U.draft && U.draft.fonction) || "Fidèle") + "-" + HZ.cfg.term + "-" + pad(HZ.cfg.seq + 1);
function header() {
  const t = U.tab, n = HZ.live().length;
  const meta = { saisie: ["Nouvelle fiche", matPreview()], membres: ["Membres", n + " fiche(s) sur ce téléphone"], stats: ["Statistiques", "Données de ce téléphone et des téléphones synchronisés"], synchro: ["Synchronisation", "Sans internet · Wi-Fi ou Bluetooth"], reglages: ["Réglages", "HorizCom " + HZ.VERSION] }[t];
  return '<header class="top"><div class="row"><span>Terminal ' + esc(HZ.cfg.term) + " · " + esc(HZ.cfg.agent) + '</span><span><i class="dot">●</i> Hors ligne</span></div><div class="title"><b>' + meta[0] + "</b>" + (t === "saisie" ? '<span id="matprev">' + esc(meta[1]) + "</span>" : "") + "</div>" + (t !== "saisie" ? '<div class="sub">' + esc(meta[1]) + "</div>" : "") + "</header>";
}
function render() {
  $("#app").innerHTML = header() + '<main id="main"></main><div id="barSlot"></div><nav class="tabs">' + TABS.map(([k, l]) => '<button data-tab="' + k + '" class="' + (U.tab === k ? "on" : "") + '" aria-label="' + l + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + ICONS[k] + "</svg>" + l + "</button>").join("") + "</nav>";
  $("#app nav").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) go(b.dataset.tab); });
  ({ saisie: viewSaisie, membres: viewMembres, stats: viewStats, synchro: viewSynchro, reglages: viewReglages })[U.tab]();
}
function go(t) { U.tab = t; render(); }
window.hzBack = () => {
  if (U.modals.length) { const m = U.modals[U.modals.length - 1]; if (m.dismiss) m.close(null); return true; }
  if (U.tab !== "saisie") { go("saisie"); return true; } return false;
};

// ---------- SAISIE ----------
const blank = () => ({ photo: "", desc: null, analysis: null, accepted: false, photoARefaire: false, busy: false, nom: "", zone: "", ville: "", branche: "", fonction: "", contacts: "", autres: "" });
function selField(k) {
  const d = U.draft, opts = HZ.listOf(KIND[k]);
  return '<div class="field" id="fld-' + k + '"><label for="f-' + k + '">' + LABEL[k] + '</label><select id="f-' + k + '" data-k="' + k + '"><option value="">Choisir…</option>' + opts.map(v => "<option" + (v === d[k] ? " selected" : "") + ">" + esc(v) + "</option>").join("") + '<option value="__other">➕ Autres (ajouter)…</option></select><div class="other" id="o-' + k + '" hidden><input type="text" id="oi-' + k + '" placeholder="Saisir le nom" autocapitalize="words" aria-label="Nouveau nom"><button class="btn gold sm" data-add="' + k + '">Ajouter</button></div></div>';
}
function photoCard() {
  const d = U.draft, a = d.analysis; let status = "", chips = "";
  if (d.busy) status = '<span class="spin"></span> Analyse de la photo…';
  else if (!d.photo) status = "Touchez pour ouvrir l’appareil photo.";
  else if (a) {
    chips = '<div class="chips">' + a.checks.map(c => '<span class="chip' + (c.ok ? "" : " bad") + '">' + esc(c.k) + " : " + esc(c.t) + "</span>").join("") + "</div>";
    status = a.ok ? '<b style="color:var(--ok)">Photo correcte</b>' : d.accepted ? '<b style="color:var(--warn)">Photo gardée : la fiche sera marquée « photo à refaire ».</b>' : '<div class="msg">' + a.issues.map(esc).join("<br>") + "</div>";
  }
  return '<section class="card" id="photoCard"><h2>Photo</h2><div class="photo"><button class="ph ' + (d.photo ? "has" : "") + '" id="phBtn" aria-label="Prendre la photo">' + (d.photo ? '<img src="' + d.photo + '" alt="Photo du fidèle">' : "Appareil<br>photo") + '</button><div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0"><div class="hint">' + status + "</div>" + chips + '<button class="btn gold" id="phTake">' + (d.photo ? "Reprendre la photo" : "Prendre la photo") + "</button>" + (d.photo && !d.accepted && !d.busy && a && !a.ok ? '<button class="btn sm" id="phKeep">Garder quand même</button>' : "") + '</div></div><input type="file" id="phInput" accept="image/*" capture="environment" hidden></section>';
}
function viewSaisie() {
  if (!U.draft) U.draft = blank(); const d = U.draft;
  $("#main").innerHTML = photoCard() + '<section class="card"><h2>Identité</h2><div class="field"><label for="f-nom">Nom et Prénoms</label><input type="text" id="f-nom" data-k="nom" autocomplete="off" autocapitalize="characters" value="' + esc(d.nom) + '"></div></section><section class="card"><h2>Appartenance</h2><div class="row2">' + selField("zone") + selField("ville") + "</div>" + selField("branche") + selField("fonction") + '</section><section class="card"><h2>Contact</h2><div class="field"><label for="f-contacts">Contacts</label><input type="text" id="f-contacts" data-k="contacts" inputmode="tel" autocomplete="off" placeholder="07 00 00 00 00 / 05 00 00 00 00" value="' + esc(d.contacts) + '"></div><div class="field"><label for="f-autres">Autres informations</label><textarea id="f-autres" data-k="autres" placeholder="Remarque, précision…">' + esc(d.autres) + '</textarea><button class="btn sm" id="neant" style="align-self:flex-start">Néant</button></div></section><div class="hint" id="missing"></div>';
  $("#barSlot").innerHTML = '<div class="bar"><button class="btn gold" id="save" style="min-height:52px;font-size:16px">ENREGISTRER</button></div>';
  const main = $("#main");
  main.oninput = e => { const k = e.target.dataset.k; if (k && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) { d[k] = e.target.value; refreshForm(); } };
  main.onchange = e => {
    const k = e.target.dataset.k; if (!k || e.target.tagName !== "SELECT") return;
    if (e.target.value === "__other") { d[k] = ""; $("#o-" + k).hidden = false; $("#oi-" + k).focus(); } else { d[k] = e.target.value; $("#o-" + k).hidden = true; }
    refreshForm();
  };
  main.onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.id === "phBtn" || t.id === "phTake") $("#phInput").click();
    else if (t.id === "phKeep") { d.accepted = true; d.photoARefaire = true; refreshPhoto(); refreshForm(); }
    else if (t.dataset.add) addOther(t.dataset.add);
    else if (t.id === "neant") { d.autres = "Néant"; $("#f-autres").value = "Néant"; refreshForm(); }
  };
  $("#phInput").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) onPhoto(f); };
  $("#save").onclick = onSave; refreshForm();
}
function refreshPhoto() { const c = $("#photoCard"); if (!c) return; c.outerHTML = photoCard(); $("#phInput").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) onPhoto(f); }; }
function refreshField(k) { $("#fld-" + k).outerHTML = selField(k); }
function missing(d) {
  const m = []; const photoOk = d.photo && !d.busy && d.accepted;
  if (!photoOk) m.push(d.busy ? "photo (analyse en cours)" : !d.photo ? "photo" : "photo à valider");
  if (HZ.clean(d.nom).split(" ").filter(Boolean).length < 2) m.push("nom et prénoms");
  if (!d.zone) m.push("zone"); if (!d.ville) m.push("ville"); if (!d.branche) m.push("branche"); if (!d.fonction) m.push("fonction");
  if (!HZ.phoneKeys(d.contacts).length) m.push("contacts (numéro valide)");
  if (!HZ.clean(d.autres)) m.push("autres informations (ou « Néant »)");
  return m;
}
function refreshForm() {
  const d = U.draft, m = missing(d), b = $("#save"), h = $("#missing"); if (!b) return;
  b.disabled = m.length > 0 || U.saving; if (h) h.textContent = m.length ? "À compléter : " + m.join(", ") + "." : "";
  const mp = $("#matprev"); if (mp) mp.textContent = matPreview();
}
async function onPhoto(file) {
  const d = U.draft; d.busy = true; d.accepted = false; d.photoARefaire = false; refreshPhoto(); refreshForm();
  try {
    const r = await HZ.face.process(file); d.photo = r.photo; d.desc = r.desc; d.analysis = r.analysis; d.accepted = r.analysis.ok;
  } catch (e) {
    console.error(e);
    try { const c = await HZ.face.fileToCanvas(file); d.photo = HZ.face.portrait(c, null); } catch (e2) { toast("Photo illisible. Reprenez-la."); d.busy = false; refreshPhoto(); refreshForm(); return; }
    d.desc = null; d.analysis = { found: false, count: 0, checks: [{ k: "Analyse", ok: false, t: "Indisponible" }], issues: ["L’analyse du visage n’est pas disponible sur ce téléphone : la photo peut être gardée et sera marquée à vérifier."], ok: false };
  }
  d.busy = false; refreshPhoto(); refreshForm();
}
async function addOther(k) {
  const kind = KIND[k], v = HZ.clean($("#oi-" + k).value); if (v.length < 2) { toast("Saisissez un nom."); return; }
  const sim = HZ.similar(kind, v);
  if (sim) {
    const r = await modal({ title: "Ce nom existe peut-être déjà", body: "<p>« " + esc(sim) + " » est déjà dans la liste. Est-ce la même chose que « " + esc(v) + " » ?</p>", actions: [{ label: "Utiliser « " + sim + " »", cls: "gold", value: "use" }, { label: "Non, ajouter « " + v + " »", value: "add" }, { label: "Annuler", value: null }] });
    if (!r) return; if (r === "use") { U.draft[k] = sim; refreshField(k); refreshForm(); return; }
  }
  const r = HZ.addExtra(kind, v); U.draft[k] = r.value; refreshField(k); refreshForm();
  toast(r.created ? "« " + r.value + " » ajouté à la liste" : "« " + r.value + " » existe déjà : sélectionné");
}
async function onSave() {
  const d = U.draft; if (U.saving) return; U.saving = true; refreshForm();
  try {
    const miss = missing(d); if (miss.length) { toast("Il manque : " + miss.join(", ")); return; }
    const ph = HZ.findPhoneDup(d.contacts);
    if (ph) { await modal({ title: "Numéro déjà enregistré", body: dupCard(ph) + '<div class="msg">Ce numéro appartient déjà à une fiche. Une même personne ne peut pas être enregistrée deux fois.</div>', actions: [{ label: "Fermer", cls: "navy", value: 1 }] }); return; }
    let fd = null, other = false;
    if (d.desc) fd = HZ.findFaceDup(d.desc);
    if (fd) {
      const strong = fd.dist < 0.4 ? "Très forte" : fd.dist < 0.5 ? "Forte" : "Possible"; const same = HZ.norm(fd.rec.nom) === HZ.norm(d.nom);
      const c = await modal({
        title: "Visage déjà enregistré", body: '<div class="cmp"><div class="card"><b>NOUVELLE FICHE</b><img src="' + d.photo + '" alt=""><b>' + esc(d.nom) + "</b><span>" + esc(d.contacts) + '</span></div><div class="card"><b>DÉJÀ ENREGISTRÉE</b><img src="' + (fd.rec.photo || "") + '" alt=""><b>' + esc(fd.rec.nom) + "</b><span>" + esc(fd.rec.mat) + "</span><span>" + esc(fd.rec.contacts) + '</span></div></div><div class="card"><b>Ressemblance des visages : ' + strong + "</b><span class=\"hint\">Nom " + (same ? "identique" : "différent") + " · numéro différent · branche " + (fd.rec.branche === d.branche ? "identique" : "différente") + '</span></div><div class="hint">Double inscription sous un faux nom, ou vrais jumeaux (prénoms et numéros différents).</div>',
        actions: [{ label: "Même personne : annuler", cls: "navy", value: "cancel" }, { label: "Autre personne : enregistrer", value: "go" }], dismiss: false
      });
      if (c !== "go") return; other = true;
    }
    const cat = HZ.catOf(d.fonction);
    const rec = { id: HZ.uid(), mat: HZ.nextMat(cat, false), nom: HZ.clean(d.nom), zone: d.zone, ville: d.ville, branche: d.branche, fonction: d.fonction, cat, contacts: HZ.clean(d.contacts), autres: HZ.clean(d.autres), photo: d.photo, desc: d.desc, photoARefaire: !!d.photoARefaire || !d.desc, created: Date.now(), term: HZ.cfg.term, agent: HZ.cfg.agent, deleted: false, dupOk: [], dup: [] };
    if (HZ.cfg.opts.preview) { const ok = await previewBadge(rec, fd && other); if (!ok) return; }
    rec.mat = HZ.nextMat(cat, true);
    if (fd && other) { rec.dupOk = [fd.rec.id]; fd.rec.dupOk = (fd.rec.dupOk || []).concat(rec.id); await HZ.saveRec(fd.rec); }
    await HZ.saveRec(rec);
    const t = HZ.refreshDups([rec]).filter(x => x !== rec); if (t.length) await HZ.dbPut(t);
    const old = d; U.draft = blank(); if (HZ.cfg.opts.keepPlace) { U.draft.zone = old.zone; U.draft.ville = old.ville; U.draft.branche = old.branche; }
    viewSaisie(); $("#main").scrollTop = 0;
    toast("Fiche enregistrée · " + rec.mat, { label: "Badge", fn: () => showBadge(rec) });
  } finally { U.saving = false; refreshForm(); }
}
function previewBadge(rec, twin) {
  const p = modal({
    title: "Aperçu du badge", body: '<div id="bp" class="hint"><span class="spin"></span> Préparation…</div><div class="card"><h2>À vérifier</h2><div class="hint">Photo : ' + (rec.photoARefaire ? "<b style=\"color:var(--warn)\">à refaire (fiche marquée)</b>" : "<b style=\"color:var(--ok)\">correcte</b>") + "<br>Numéro : <b style=\"color:var(--ok)\">inédit</b><br>Visage : " + (twin ? "<b style=\"color:var(--warn)\">ressemble à une autre fiche (validé par vous)</b>" : rec.desc ? "<b style=\"color:var(--ok)\">aucun doublon</b>" : "<b style=\"color:var(--warn)\">non comparé</b>") + "</div></div>",
    actions: [{ label: "Enregistrer et créer le badge", cls: "gold", value: true }, { label: "Corriger la fiche ou la photo", value: false }]
  });
  HZ.drawBadge(rec).then(cv => { cv.className = "badge"; const h = $("#bp"); if (h) h.replaceWith(cv); });
  return p;
}
async function showBadge(rec) {
  const p = modal({ title: "Badge · " + rec.mat, body: '<div id="bp" class="hint"><span class="spin"></span> Préparation…</div>', actions: [{ label: "Enregistrer l’image (PNG)", cls: "gold", value: "png" }, { label: "Partager", value: "share" }, { label: "Fermer", value: null }] });
  const cv = await HZ.drawBadge(rec); cv.className = "badge"; const h = $("#bp"); if (h) h.replaceWith(cv);
  const r = await p; if (!r) return;
  const u8 = await HZ.canvasToU8(cv, "image/png"); const name = "Badge_" + rec.mat + ".png";
  const s = await HZ.saveBlob(name, "image/png", u8, r === "share"); toast(s.ok ? (r === "share" ? "Partage ouvert" : "Enregistré : " + s.path) : "Échec de l’enregistrement");
}

// ---------- MEMBRES ----------
function fsel(k, label, opts) {
  return '<div class="field"><label for="m-' + k + '">' + label + '</label><select id="m-' + k + '" data-f="' + k + '"><option value="">Toutes</option>' + opts.map(v => "<option" + (U.f[k] === v ? " selected" : "") + ">" + esc(v) + "</option>").join("") + "</select></div>";
}
const flagged = () => HZ.live().filter(r => (r.dup || []).length || r.photoARefaire);
function filtered() {
  const f = U.f, q = HZ.norm(f.q), dg = f.q.replace(/\D/g, "");
  return HZ.liveSorted().reverse().filter(r => (!f.zone || r.zone === f.zone) && (!f.branche || r.branche === f.branche) && (!f.fonction || r.fonction === f.fonction) && (!f.flag || (r.dup || []).length || r.photoARefaire) && (!q || HZ.norm([r.nom, r.mat, r.branche, r.ville].join(" ")).includes(q) || (dg.length >= 4 && HZ.phoneKeys(r.contacts).some(k => k.includes(dg)))));
}
function viewMembres() {
  const f = U.f;
  $("#main").innerHTML = '<input type="search" id="q" placeholder="Rechercher un nom, un matricule, un numéro" value="' + esc(f.q) + '" aria-label="Rechercher"><div class="row2">' + fsel("zone", "Zone", HZ.listOf("zones")) + fsel("fonction", "Fonction", HZ.listOf("fonctions")) + '</div><div class="row2">' + fsel("branche", "Branche", HZ.listOf("branches")) + '<div class="field"><label>&nbsp;</label><button class="btn ' + (f.flag ? "gold" : "") + '" id="flag">À vérifier (' + flagged().length + ')</button></div></div><div class="list" id="list"></div>';
  $("#barSlot").innerHTML = '<div class="bar"><button class="btn navy sm" data-exp="xlsx">Excel</button><button class="btn navy sm" data-exp="docx">Word</button><button class="btn sm" data-exp="pdf">Badges PDF</button></div>';
  $("#q").oninput = e => { f.q = e.target.value; U.shown = 60; renderList(); };
  $("#main").onchange = e => { const k = e.target.dataset.f; if (k) { f[k] = e.target.value; U.shown = 60; renderList(); } };
  $("#flag").onclick = () => { f.flag = !f.flag; viewMembres(); };
  $("#barSlot").onclick = e => { const b = e.target.closest("[data-exp]"); if (b) doExport(b.dataset.exp); };
  $("#list").onclick = e => { if (e.target.closest("#more")) { U.shown += 60; renderList(); return; } const b = e.target.closest("[data-id]"); if (b) showRec(b.dataset.id); };
  renderList();
}
function renderList() {
  const all = filtered(), L = $("#list"); if (!L) return;
  if (!all.length) { L.innerHTML = '<div class="card hint">' + (HZ.live().length ? "Aucune fiche ne correspond à la recherche." : "Aucune fiche enregistrée pour le moment.") + "</div>"; return; }
  L.innerHTML = all.slice(0, U.shown).map(r => '<button class="item" data-id="' + r.id + '"><img src="' + (r.photo || "") + '" alt=""><div style="min-width:0"><b>' + esc(r.nom) + "</b>" + ((r.dup || []).length ? '<span class="tag">DOUBLON ?</span>' : "") + (r.photoARefaire ? '<span class="tag">PHOTO</span>' : "") + "<small>" + esc(r.mat) + " · " + esc(r.fonction) + "</small><small>" + esc(r.branche) + " · " + esc(r.ville) + " · " + esc(r.contacts) + "</small></div></button>").join("") + (all.length > U.shown ? '<button class="btn" id="more">Afficher plus (' + (all.length - U.shown) + ")</button>" : "");
}
async function showRec(id) {
  const r = HZ.byId.get(id); if (!r) return;
  const dups = (r.dup || []).map(i => HZ.byId.get(i)).filter(x => x && !x.deleted);
  const acts = [{ label: "Voir le badge", cls: "gold", value: "badge" }];
  if (dups.length) acts.push({ label: "Ce sont deux personnes différentes", value: "two" });
  acts.push({ label: "Supprimer cette fiche", cls: "danger", value: "del" }, { label: "Fermer", value: null });
  const kv = [["Matricule", r.mat], ["Fonction", r.fonction], ["Zone", r.zone], ["Ville", r.ville], ["Branche", r.branche], ["Contacts", r.contacts], ["Autres infos", r.autres], ["Enregistré le", HZ.fmtDate(r.created) + " · " + (r.agent || "") + " (" + (r.term || "") + ")"]];
  const v = await modal({
    title: r.nom, body: '<div style="display:flex;gap:12px"><img src="' + (r.photo || "") + '" alt="Photo" style="width:96px;aspect-ratio:3/4;object-fit:cover;border-radius:12px;background:#E4E0D4"><div class="kv" style="flex:1">' + kv.map(([a, b]) => "<span>" + a + "</span><div>" + esc(b) + "</div>").join("") + "</div></div>" + (r.photoARefaire ? '<div class="msg">Photo à refaire ou à vérifier.</div>' : "") + (dups.length ? '<div class="msg"><b>Doublon possible avec :</b></div>' + dups.map(dupCard).join("") : ""),
    actions: acts
  });
  if (v === "badge") showBadge(r);
  else if (v === "two") { r.dupOk = (r.dupOk || []).concat(dups.map(x => x.id)); r.dup = []; dups.forEach(x => { x.dup = (x.dup || []).filter(i => i !== r.id); }); await HZ.saveRec(r); await HZ.dbPut(dups); toast("Noté : deux personnes différentes"); viewMembres(); }
  else if (v === "del") { if (await ask("Supprimer cette fiche ?", "<p>« " + esc(r.nom) + " » sera supprimée de ce téléphone et des autres lors de la prochaine synchronisation.</p>", "Supprimer", "danger")) { await HZ.deleteRec(r); toast("Fiche supprimée"); viewMembres(); } }
}
async function doExport(kind) {
  const recs = HZ.liveSorted(); if (!recs.length) { toast("Aucune fiche à exporter."); return; }
  const b = busy("Préparation du fichier…"); let r, name;
  try {
    let u8, mime; const st = HZ.today();
    if (kind === "xlsx") { u8 = await HZ.buildXlsx(recs, (i, n) => b.set("Fiche " + i + " / " + n)); name = "HorizCom_fiches_" + st + ".xlsx"; mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; }
    else if (kind === "docx") { u8 = await HZ.buildDocx(recs, (i, n) => b.set("Fiche " + i + " / " + n)); name = "HorizCom_fiches_" + st + ".docx"; mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; }
    else { u8 = await HZ.badgesPdf(recs, (i, n) => b.set("Badge " + i + " / " + n)); name = "HorizCom_badges_" + st + ".pdf"; mime = "application/pdf"; }
    r = await HZ.saveBlob(name, mime, u8); window.__lastExport = { name, mime, u8 };
  } catch (e) { console.error(e); b.close(); await modal({ title: "Échec de l’export", body: "<p>" + esc(e.message || e) + "</p>", actions: [{ label: "Fermer", value: 1 }] }); return; }
  b.close();
  const v = await modal({ title: r.ok ? "Fichier prêt" : "Échec de l’enregistrement", body: r.ok ? "<p><b>" + esc(name) + "</b><br>Enregistré dans : " + esc(r.path) + "</p><p class=\"hint\">Branchez le téléphone à l’ordinateur (câble USB) et copiez-le depuis le dossier Téléchargements, ou partagez-le.</p>" : "<p>" + esc(r.path) + "</p>", actions: (window.Android ? [{ label: "Partager le fichier", cls: "gold", value: "share" }] : []).concat([{ label: "Fermer", value: null }]) });
  if (v === "share") HZ.saveBlob(name, window.__lastExport.mime, window.__lastExport.u8, true);
}

// ---------- STATISTIQUES ----------
function viewStats() {
  const s = HZ.stats(), t = s.tot;
  $("#main").innerHTML = '<section class="card"><h2>Total général</h2><div style="display:flex;align-items:baseline;gap:8px"><span class="big">' + t.fideles + '</span><span>fidèles enregistrés</span></div><div class="tiles"><div class="tile"><b>' + t.pres + "</b><span>Présidents</span></div><div class=\"tile\"><b>" + t.akoto + "</b><span>Akoto</span></div><div class=\"tile\"><b>" + t.cons + "</b><span>Conseillers</span></div><div class=\"tile\"><b>" + t.pred + '</b><span>Prédicateurs</span></div></div></section><section class="card"><h2>Par branche</h2><input type="search" id="sq" placeholder="Filtrer par branche" aria-label="Filtrer par branche"><div style="overflow-x:auto"><table class="st" id="stt"></table></div></section><div class="hint">Fidèles = toutes les personnes de la branche, quelle que soit leur fonction. Prés. = président de branche, Cons. = conseiller, Préd. = prédicateur.</div>';
  $("#barSlot").innerHTML = "";
  const draw = () => {
    const q = HZ.norm($("#sq").value); const rows = s.rows.filter(r => !q || HZ.norm(r.b).includes(q));
    $("#stt").innerHTML = "<tr><th>Branche</th><th>Fidèles</th><th>Prés.</th><th>Akoto</th><th>Cons.</th><th>Préd.</th></tr>" + rows.map(r => "<tr><td>" + esc(r.b) + "</td><td><b>" + r.fideles + "</b></td><td>" + r.pres + "</td><td>" + r.akoto + "</td><td>" + r.cons + "</td><td>" + r.pred + "</td></tr>").join("") + '<tr class="tot"><td>TOTAL</td><td>' + t.fideles + "</td><td>" + t.pres + "</td><td>" + t.akoto + "</td><td>" + t.cons + "</td><td>" + t.pred + "</td></tr>";
  };
  $("#sq").oninput = draw; draw();
}

// ---------- SYNCHRONISATION ----------
function viewSynchro() {
  const S = HZ.sync, av = S.available();
  $("#main").innerHTML = '<section class="card"><h2>Synchronisation directe</h2>' + (av ? '<div class="row2"><button class="opt ' + (S.mode === "wifi" ? "on" : "") + '" data-mode="wifi"><b>Wi-Fi direct' + (S.mode === "wifi" ? " ✓" : "") + '</b>Rapide, photos incluses</button><button class="opt ' + (S.mode === "bluetooth" ? "on" : "") + '" data-mode="bluetooth"><b>Bluetooth' + (S.mode === "bluetooth" ? " ✓" : "") + '</b>Plus lent, photos incluses</button></div><button class="btn gold" id="syncGo" style="min-height:52px">' + (S.running ? "Arrêter la synchronisation" : "Rechercher et synchroniser") + '</button><div id="syncLive"></div><div class="hint">Activez le Bluetooth et le Wi-Fi (sans besoin d’internet) sur les téléphones à synchroniser, et gardez-les à quelques mètres l’un de l’autre. Sur certains téléphones, activez aussi la localisation.</div>' : '<div class="msg">La synchronisation directe (Wi-Fi / Bluetooth) fonctionne dans l’application Android HorizCom. Utilisez le plan B ci-dessous dans ce navigateur.</div>') + '</section><section class="card"><h2>Plan B : échanger un fichier</h2><div class="hint">Exportez les fiches de ce téléphone dans un fichier, envoyez-le (WhatsApp, Bluetooth, câble USB…) puis importez-le sur l’autre téléphone ou sur celui du coordinateur. Les doublons sont détectés automatiquement.</div><div class="row2"><button class="btn navy sm" id="fExp">Exporter le fichier</button><button class="btn sm" id="fShare">Partager</button></div><button class="btn sm" id="fImp">Importer un ou plusieurs fichiers</button><input type="file" id="fIn" accept=".json,application/json" multiple hidden></section>';
  $("#barSlot").innerHTML = "";
  $("#main").onclick = async e => {
    const m = e.target.closest("[data-mode]"); if (m && !S.running) { S.mode = m.dataset.mode; viewSynchro(); return; }
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "syncGo") { if (S.running) S.stop(); else if (!S.start(S.mode)) toast("Synchronisation indisponible."); viewSynchro(); }
    else if (b.id === "fExp") { if (!HZ.recs.length) { toast("Rien à exporter."); return; } const r = await S.exportFile(false); toast(r.ok ? "Enregistré : " + r.path : "Échec"); }
    else if (b.id === "fShare") { if (!HZ.recs.length) { toast("Rien à exporter."); return; } const r = await S.exportFile(true); if (!window.Android) toast("Fichier téléchargé"); }
    else if (b.id === "fImp") $("#fIn").click();
  };
  $("#fIn").onchange = async e => { const fs = Array.from(e.target.files); e.target.value = ""; if (!fs.length) return; const bz = busy("Import en cours…"); const r = await S.importFiles(fs); bz.close(); await modal({ title: "Import terminé", body: "<p><b>" + r.added + "</b> nouvelle(s) fiche(s), <b>" + r.updated + "</b> mise(s) à jour" + (r.lists ? ", " + r.lists + " élément(s) de liste ajouté(s)" : "") + (r.bad ? ". <b>" + r.bad + "</b> fichier(s) ignoré(s).</p>" : ".</p>") + (flagged().length ? '<div class="msg">' + flagged().length + " fiche(s) à vérifier (doublons possibles) : onglet Membres, bouton « À vérifier ».</div>" : ""), actions: [{ label: "OK", cls: "navy", value: 1 }] }); render(); };
  S.onChange = () => { if (U.tab === "synchro") renderLive(); }; renderLive();
}
function renderLive() {
  const el = $("#syncLive"); if (!el) return; const S = HZ.sync, ps = Object.values(S.peers);
  el.innerHTML = ps.map(p => '<div class="item" style="cursor:default"><div style="flex:1"><b>' + esc(p.name) + "</b><small>" + esc(p.state) + (p.added ? " · " + p.added + " fiche(s) reçue(s)" : "") + '</small><div class="prog" style="margin-top:6px"><i style="width:' + (p.pct || 0) + '%"></i></div></div></div>').join("") + (S.log.length ? '<div class="log">' + S.log.slice(0, 8).map(l => "<div>" + esc(l.m) + "</div>").join("") + "</div>" : "");
}

// ---------- RÉGLAGES ----------
function viewReglages() {
  const c = HZ.cfg, ex = c.extras, nEx = ex.zones.length + ex.villes.length + ex.branches.length + ex.fonctions.length;
  const sw = (id, label, on) => '<label class="sw"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "></label>";
  $("#main").innerHTML = '<section class="card"><h2>Ce téléphone</h2><div class="kv"><span>Code terminal</span><div><b>' + esc(c.term) + '</b></div></div><div class="field"><label for="agent">Nom de l’agent</label><input type="text" id="agent" value="' + esc(c.agent) + '"></div><button class="btn sm" id="agentSave">Enregistrer le nom</button></section><section class="card"><h2>Options</h2>' + sw("oPrev", "Aperçu du badge avant l’enregistrement", c.opts.preview) + sw("oKeep", "Garder zone, ville et branche pour la fiche suivante", c.opts.keepPlace) + '</section><section class="card"><h2>Code PIN</h2><div class="hint">' + (c.pin ? "Un code PIN protège l’application." : "Aucun code PIN : l’application s’ouvre directement.") + '</div><button class="btn sm" id="pinSet">' + (c.pin ? "Changer le code PIN" : "Définir un code PIN") + "</button>" + (c.pin ? '<button class="btn sm danger" id="pinDel">Supprimer le code PIN</button>' : "") + '</section><section class="card"><h2>Zones, villes et branches ajoutées</h2><div class="hint">' + nEx + " élément(s) ajouté(s) sur le terrain (transmis aux autres téléphones à la synchronisation).</div>" + (nEx ? '<button class="btn sm" id="exList">Voir la liste</button>' : "") + '</section><section class="card"><h2>Données</h2><div class="hint">' + HZ.live().length + ' fiche(s) enregistrée(s) sur ce téléphone.</div><button class="btn danger sm" id="wipe">Effacer toutes les données de ce téléphone</button></section><div class="hint" style="text-align:center">HorizCom ' + HZ.VERSION + " · Église de Patmos Dieudonné de Côte d’Ivoire</div>";
  $("#barSlot").innerHTML = "";
  $("#agentSave").onclick = () => { const v = HZ.clean($("#agent").value); if (v.length < 2) { toast("Nom trop court."); return; } c.agent = v; HZ.saveCfg(); toast("Nom enregistré"); render(); };
  $("#oPrev").onchange = e => { c.opts.preview = e.target.checked; HZ.saveCfg(); };
  $("#oKeep").onchange = e => { c.opts.keepPlace = e.target.checked; HZ.saveCfg(); };
  $("#pinSet").onclick = async () => { const p = await askPin(); if (p) { const salt = HZ.uid(); c.pin = { salt, hash: await HZ.hashPin(p, salt) }; HZ.saveCfg(); toast("Code PIN enregistré"); viewReglages(); } };
  if ($("#pinDel")) $("#pinDel").onclick = async () => { if (await ask("Supprimer le code PIN ?", "<p>L’application s’ouvrira sans code.</p>", "Supprimer", "danger")) { c.pin = null; HZ.saveCfg(); viewReglages(); } };
  if ($("#exList")) $("#exList").onclick = () => modal({ title: "Éléments ajoutés", body: ["zones", "villes", "branches", "fonctions"].map(k => ex[k].length ? "<p><b>" + k[0].toUpperCase() + k.slice(1) + "</b><br>" + ex[k].map(esc).join("<br>") + "</p>" : "").join(""), actions: [{ label: "Fermer", value: 1 }] });
  $("#wipe").onclick = async () => {
    if (!await ask("Effacer toutes les données ?", "<p>Toutes les fiches de ce téléphone seront supprimées <b>définitivement</b>. Exportez d’abord un fichier de synchronisation si besoin.</p>", "Continuer", "danger")) return;
    const t = await modal({ title: "Confirmation", body: '<p>Tapez <b>EFFACER</b> pour confirmer.</p><input type="text" id="wp" autocomplete="off">', actions: [{ label: "Effacer définitivement", cls: "danger", keep: true, fn: m => { m.close($("#wp").value.trim().toUpperCase() === "EFFACER"); } }, { label: "Annuler", value: false }] });
    if (t) { await HZ.dbClear(); HZ.recs = []; HZ.byId = new Map(); toast("Données effacées"); render(); }
  };
}
function askPin() {
  return modal({ title: "Code PIN", body: '<p class="hint">Choisissez un code de 4 à 6 chiffres.</p><input type="password" id="pin1" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="Code PIN"><input type="password" id="pin2" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Confirmer" aria-label="Confirmer le code PIN">', actions: [{ label: "Enregistrer", cls: "gold", keep: true, fn: m => { const a = $("#pin1").value, b = $("#pin2").value; if (!/^\d{4,6}$/.test(a)) { toast("4 à 6 chiffres."); return; } if (a !== b) { toast("Les deux codes sont différents."); return; } m.close(a); } }, { label: "Annuler", value: null }] });
}

// ---------- démarrage ----------
function setup() {
  return modal({ title: "Bienvenue dans HorizCom", dismiss: false, body: '<p>Cette application recense les fidèles, sans internet. Indiquez le nom de la personne qui utilise ce téléphone.</p><div class="field"><label for="ag">Nom de l’agent</label><input type="text" id="ag" autocomplete="off" autocapitalize="words"></div>', actions: [{ label: "Commencer", cls: "gold", keep: true, fn: m => { const v = HZ.clean($("#ag").value); if (v.length < 2) { toast("Saisissez votre nom."); return; } HZ.cfg.agent = v; if (!HZ.cfg.term) HZ.cfg.term = HZ.newTerm(); HZ.saveCfg(); m.close(true); } }] });
}
function lock() {
  return new Promise(res => {
    const el = document.createElement("div"); el.className = "lock"; el.innerHTML = '<img src="img/chandelier.png" alt="HorizCom"><b style="font-size:22px">HorizCom</b><input type="password" id="lp" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="Code PIN"><div id="le" class="hint" style="color:#FFD6D6;min-height:18px"></div><button class="btn gold" id="lg" style="min-width:200px">Ouvrir</button>';
    document.body.appendChild(el); const go = async () => { const h = await HZ.hashPin($("#lp").value, HZ.cfg.pin.salt); if (h === HZ.cfg.pin.hash) { el.remove(); res(); } else { $("#le").textContent = "Code incorrect"; $("#lp").value = ""; } };
    $("#lg").onclick = go; $("#lp").onkeydown = e => { if (e.key === "Enter") go(); };
  });
}
async function init() {
  HZ.loadCfg(); await HZ.dbOpen(); await HZ.load();
  if (!HZ.cfg.term || !HZ.cfg.agent) await setup();
  if (HZ.cfg.pin) await lock();
  U.draft = blank();
  HZ.sync.afterMerge = () => { if (U.tab === "membres") viewMembres(); };
  render(); window.__U = U; window.__ready = true;
  setTimeout(() => HZ.face.load().catch(e => console.warn("modèle visage", e)), 1500);
}
window.addEventListener("DOMContentLoaded", () => init().catch(e => { document.body.innerHTML = '<p style="padding:20px">Erreur de démarrage : ' + esc(e.message) + "</p>"; }));
})();
