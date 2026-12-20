"use strict";
(function () {
const HZ = window.HZ;
const X = s => HZ.esc(String(s == null ? "" : s)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const status = r => { const p = []; if (r.photoARefaire) p.push("Photo à refaire"); if ((r.dup || []).length) p.push("Doublon possible à vérifier"); return p.join(" · "); };
HZ.statusOf = status;
const obs = r => [r.autres && r.autres.toLowerCase() !== "néant" ? r.autres : "", status(r)].filter(Boolean).join(" — ");

// ---------------- Excel (.xlsx) avec photos ----------------
HZ.buildXlsx = async function (recs, onProgress) {
  const Z = new JSZip();
  const head = ["N°", "Matricule", "Nom et Prénoms", "Zone", "Ville", "Branche", "Fonction", "Contacts", "Autres informations", "Statut", "Photo"];
  const widths = [6, 22, 30, 14, 16, 24, 26, 22, 32, 24, 14];
  const L = i => String.fromCharCode(65 + i);
  let rows = '<row r="1" ht="30" customHeight="1">' + head.map((h, i) => `<c r="${L(i)}1" s="1" t="inlineStr"><is><t>${X(h)}</t></is></c>`).join("") + "</row>";
  let anchors = "", rels = "", media = 0;
  recs.forEach((r, k) => {
    const n = k + 2; const vals = [k + 1, r.mat, r.nom, r.zone, r.ville, r.branche, r.fonction, r.contacts, r.autres, status(r), ""];
    rows += `<row r="${n}" ht="92" customHeight="1">` + vals.map((v, i) => i === 0 ? `<c r="A${n}" s="2"><v>${v}</v></c>` : `<c r="${L(i)}${n}" s="2" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`).join("") + "</row>";
    if (r.photo) {
      media++; Z.file(`xl/media/image${media}.jpeg`, HZ.dataUrlToU8(r.photo));
      rels += `<Relationship Id="rId${media}" Type="${NS_R}/image" Target="../media/image${media}.jpeg"/>`;
      const cx = 809625, cy = 1085850;
      anchors += `<xdr:oneCellAnchor><xdr:from><xdr:col>10</xdr:col><xdr:colOff>38100</xdr:colOff><xdr:row>${k + 1}</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${media + 1}" name="Photo ${media}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${media}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    }
    if (onProgress && k % 20 === 0) onProgress(k + 1, recs.length);
  });
  const last = recs.length + 1;
  Z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
  Z.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  Z.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}"><sheets><sheet name="Fiches" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  Z.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`);
  const bd = '<border><left style="thin"><color rgb="FFB9B2A0"/></left><right style="thin"><color rgb="FFB9B2A0"/></right><top style="thin"><color rgb="FFB9B2A0"/></top><bottom style="thin"><color rgb="FFB9B2A0"/></bottom><diagonal/></border>';
  Z.file("xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2A52"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs></styleSheet>`);
  Z.file("xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:K${last}"/><drawing r:id="rId1"/></worksheet>`);
  Z.file("xl/worksheets/_rels/sheet1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
  Z.file("xl/drawings/drawing1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NS_R}">${anchors}</xdr:wsDr>`);
  Z.file("xl/drawings/_rels/drawing1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`);
  return Z.generateAsync({ type: "uint8array", compression: "DEFLATE" });
};

// ---------------- Word (.docx) avec photos ----------------
HZ.buildDocx = async function (recs, onProgress) {
  const Z = new JSZip();
  const cols = [["N°", 520], ["Matricule", 1500], ["Nom et Prénoms", 2600], ["Zone", 1050], ["Ville", 1150], ["Branche", 1700], ["Fonction", 1700], ["Contacts", 1700], ["ID Photo", 1200], ["Observations", 2580]];
  const total = cols.reduce((s, c) => s + c[1], 0);
  const par = (t, o) => { o = o || {}; return `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>${o.c ? '<w:jc w:val="center"/>' : ""}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${o.b ? "<w:b/>" : ""}${o.col ? `<w:color w:val="${o.col}"/>` : ""}<w:sz w:val="${o.sz || 17}"/></w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r></w:p>`; };
  const tc = (w, inner, shade) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}<w:vAlign w:val="center"/></w:tcPr>${inner}</w:tc>`;
  let rows = '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + cols.map(c => tc(c[1], par(c[0], { b: 1, col: "FFFFFF", c: 1, sz: 18 }), "1F2A52")).join("") + "</w:tr>";
  let rels = "", media = 0;
  recs.forEach((r, k) => {
    let photo = par("");
    if (r.photo) {
      media++; Z.file(`word/media/image${media}.jpeg`, HZ.dataUrlToU8(r.photo));
      rels += `<Relationship Id="rIdImg${media}" Type="${NS_R}/image" Target="media/image${media}.jpeg"/>`;
      const cx = 756000, cy = 1008000;
      photo = `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${media}" name="Photo ${media}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${media}" name="image${media}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${media}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    }
    const v = [String(k + 1), r.mat, r.nom, r.zone, r.ville, r.branche, r.fonction, r.contacts];
    rows += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + v.map((t, i) => tc(cols[i][1], par(t, { c: i === 0, b: i === 2 }))).join("") + tc(cols[8][1], photo) + tc(cols[9][1], par(obs(r))) + "</w:tr>";
    if (onProgress && k % 20 === 0) onProgress(k + 1, recs.length);
  });
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${NS_R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>`
    + par("HorizCom – Recensement des fidèles", { b: 1, c: 1, sz: 32, col: "1F2A52" })
    + par("Église de Patmos Dieudonné de Côte d’Ivoire · " + recs.length + " fiche(s) · exporté le " + HZ.fmtDate(Date.now()), { c: 1, sz: 18, col: "5A6080" })
    + par("")
    + `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="B9B2A0"/>`).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(c => `<w:gridCol w:w="${c[1]}"/>`).join("")}</w:tblGrid>${rows}</w:tbl>`
    + '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="283" w:footer="283" w:gutter="0"/></w:sectPr></w:body></w:document>';
  Z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  Z.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="word/document.xml"/></Relationships>`);
  Z.file("word/document.xml", doc);
  Z.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`);
  return Z.generateAsync({ type: "uint8array", compression: "DEFLATE" });
};

// ---------------- fichier de synchronisation / sauvegarde ----------------
HZ.buildSyncFile = () => JSON.stringify({ app: "horizcom", v: 1, term: HZ.cfg.term, agent: HZ.cfg.agent, exported: Date.now(), recs: HZ.recs.map(HZ.strip), extras: HZ.cfg.extras });
})();
