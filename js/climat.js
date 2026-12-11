// ---------- Changement de thème ----------
(function () {
  const themes = ["peche", "ocean", "nuit"], noms = { peche: "Pêche", ocean: "Océan", nuit: "Nuit" };
  const racine = document.documentElement, bouton = document.getElementById("theme-btn");
  let actuel = "peche";
  try { actuel = localStorage.getItem("theme") || actuel; } catch (e) {}
  function appliquer(t) {
    actuel = themes.includes(t) ? t : "peche";
    racine.dataset.theme = actuel;
    if (bouton) bouton.textContent = "◐ " + noms[actuel];
    if (bouton) bouton.setAttribute("aria-label", "Thème " + noms[actuel] + ", cliquer pour changer");
    try { localStorage.setItem("theme", actuel); } catch (e) {}
  }
  appliquer(actuel);
  if (bouton) bouton.addEventListener("click", () => appliquer(themes[(themes.indexOf(actuel) + 1) % themes.length]));
})();

// Page climat : bibliothèque de graphiques SVG + carte, puis chargement de data/data_climat.json (fetch) et injection dans le DOM.

// ===================== Graphiques SVG =====================
const NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function htmlEl(tag, text, cls, parent) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}
function echelle(min, max) {
  if (min === max) max = min + 1;
  const brut = (max - min) / 5, mag = Math.pow(10, Math.floor(Math.log10(brut))), r = brut / mag;
  const pas = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  const lo = Math.floor(min / pas + 1e-9) * pas, hi = Math.ceil(max / pas - 1e-9) * pas, ticks = [];
  for (let v = lo; v <= hi + pas / 2; v += pas) ticks.push(+v.toFixed(8));
  return { lo, hi, ticks };
}
function fmt(v, d = 1) { return (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: d }); }


function tracer(conteneur, cfg) {
  conteneur.replaceChildren();
  conteneur.classList.add("graph");
  htmlEl("h3", cfg.titre, "g-titre", conteneur);
  if (cfg.sous) htmlEl("p", cfg.sous, "g-sous", conteneur);
  const leg = htmlEl("div", undefined, "g-legende", conteneur);
  cfg.series.forEach(s => {
    const i = htmlEl("span", s.nom, "g-item", leg);
    i.style.setProperty("--k", s.couleur);
  });

  const W = 860, H = 380, ml = 62, mr = cfg.axeD ? 62 : 22, mt = 18, mb = 46, pw = W - ml - mr, ph = H - mt - mb;
  const n = cfg.labels.length;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.titre }, conteneur);

  // Échelles
  const vals = (axe) => {
    let v = [];
    cfg.series.filter(s => s.axe === axe).forEach(s => { v = v.concat(s.valeurs); if (s.type === "barre") v.push(0); });
    (cfg.bandes || []).filter(b => (b.axe || "g") === axe).forEach(b => { v = v.concat(b.min, b.max); });
    return v;
  };
  let eG, eD = null;
  if (cfg.ratioD) {
    const vg = vals("g"), vd = vals("d").map(x => x * cfg.ratioD);
    eG = echelle(Math.min(0, ...vg), Math.max(...vg, ...vd));
    eD = { lo: eG.lo / cfg.ratioD, hi: eG.hi / cfg.ratioD, ticks: eG.ticks.map(t => t / cfg.ratioD) };
  } else {
    const vg = vals("g"); eG = echelle(Math.min(...vg), Math.max(...vg));
    if (cfg.axeD) { const vd = vals("d"); eD = echelle(Math.min(...vd), Math.max(...vd)); }
  }
  const yG = v => mt + ph * (1 - (v - eG.lo) / (eG.hi - eG.lo));
  const yD = v => mt + ph * (1 - (v - eD.lo) / (eD.hi - eD.lo));
  const X = i => ml + (i + 0.5) * pw / n;
  const Y = (s, v) => (s.axe === "d" ? yD(v) : yG(v));

  // Grille + axes
  eG.ticks.forEach((t, k) => {
    svgEl("line", { x1: ml, x2: W - mr, y1: yG(t), y2: yG(t), class: t === 0 ? "g-zero" : "g-grille" }, svg);
    svgEl("text", { x: ml - 8, y: yG(t) + 4, class: "g-tick", "text-anchor": "end" }, svg).textContent = fmt(t, 2);
  });
  // Axe de droite : ses propres graduations, placées selon sa propre échelle
  if (eD) eD.ticks.forEach(t => svgEl("text", { x: W - mr + 8, y: yD(t) + 4, class: "g-tick", "text-anchor": "start" }, svg).textContent = fmt(t, 2));
  const pas = Math.ceil(n / 10);
  cfg.labels.forEach((l, i) => { if (i % pas === 0) svgEl("text", { x: X(i), y: H - mb + 20, class: "g-tick", "text-anchor": "middle" }, svg).textContent = l; });
  if (cfg.axeG) svgEl("text", { transform: `translate(14 ${mt + ph / 2}) rotate(-90)`, class: "g-axe", "text-anchor": "middle" }, svg).textContent = cfg.axeG.titre;
  if (cfg.axeD) svgEl("text", { transform: `translate(${W - 12} ${mt + ph / 2}) rotate(90)`, class: "g-axe", "text-anchor": "middle" }, svg).textContent = cfg.axeD.titre;

  // Bandes (incertitude)
  (cfg.bandes || []).forEach(b => {
    const f = v => (b.axe === "d" ? yD(v) : yG(v));
    const haut = b.max.map((v, i) => `${X(i)},${f(v)}`), bas = b.min.map((v, i) => `${X(i)},${f(v)}`).reverse();
    const p = svgEl("polygon", { points: haut.concat(bas).join(" "), class: "g-bande" }, svg);
    p.style.fill = b.couleur;
  });
  // Barres puis lignes
  cfg.series.filter(s => s.type === "barre").forEach(s => {
    const bw = Math.max(1.5, (pw / n) * 0.68), base = Y(s, 0);
    s.valeurs.forEach((v, i) => {
      const y = Y(s, v), r = svgEl("rect", { x: X(i) - bw / 2, width: bw, y: Math.min(y, base), height: Math.max(0.5, Math.abs(base - y)), class: "g-barre" }, svg);
      r.style.fill = v < 0 && s.couleurNeg ? s.couleurNeg : s.couleur;
      r.style.transformOrigin = `${X(i)}px ${base}px`;
      r.style.animationDelay = `${Math.min(i * 12, 700)}ms`;
    });
  });
  const lignes = cfg.series.filter(s => s.type === "ligne");
  lignes.forEach(s => {
    const d = s.valeurs.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(s, v).toFixed(1)}`).join("");
    const p = svgEl("path", { d, class: s.tirets ? "g-ligne g-tirets" : "g-ligne", pathLength: 1 }, svg);
    p.style.stroke = s.couleur;
  });

  // Interactivité : repère + info-bulle
  const repere = svgEl("rect", { y: mt, height: ph, width: pw / n, class: "g-repere", visibility: "hidden" }, svg);
  const points = lignes.map(s => { const c = svgEl("circle", { r: 4.5, class: "g-point", visibility: "hidden" }, svg); c.style.stroke = s.couleur; return c; });
  const bulle = htmlEl("div", undefined, "g-bulle", conteneur); bulle.hidden = true;
  const zone = svgEl("rect", { x: ml, y: mt, width: pw, height: ph, fill: "transparent" }, svg);
  const maj = (ev) => {
    const r = svg.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width, sx = fx * W;
    const i = Math.max(0, Math.min(n - 1, Math.floor((sx - ml) / (pw / n))));
    repere.setAttribute("x", ml + i * pw / n); repere.setAttribute("visibility", "visible");
    lignes.forEach((s, k) => { points[k].setAttribute("cx", X(i)); points[k].setAttribute("cy", Y(s, s.valeurs[i])); points[k].setAttribute("visibility", "visible"); });
    bulle.replaceChildren(); bulle.hidden = false;
    htmlEl("strong", cfg.labels[i], undefined, bulle);
    cfg.series.forEach(s => { const l = htmlEl("span", `${s.nom} : ${fmt(s.valeurs[i], 2)} ${s.unite || ""}`, "g-ligne-bulle", bulle); l.style.setProperty("--k", s.couleur); });
    bulle.style.left = Math.max(14, Math.min(86, fx * 100)) + "%";
  };
  zone.addEventListener("pointermove", maj);
  zone.addEventListener("pointerdown", maj);
  zone.addEventListener("pointerleave", () => { repere.setAttribute("visibility", "hidden"); points.forEach(p => p.setAttribute("visibility", "hidden")); bulle.hidden = true; });
}

/* Rose des vents : cfg { titre, sous, secteurs[], frequence[], vitesse[], couleur } */
function roseVents(conteneur, cfg) {
  conteneur.replaceChildren(); conteneur.classList.add("graph");
  htmlEl("h3", cfg.titre, "g-titre", conteneur);
  if (cfg.sous) htmlEl("p", cfg.sous, "g-sous", conteneur);
  const S = 360, c = S / 2, R = S / 2 - 38, max = echelle(0, Math.max(...cfg.frequence)).hi;
  const svg = svgEl("svg", { viewBox: `0 0 ${S} ${S}`, role: "img", "aria-label": cfg.titre }, conteneur);
  const pt = (r, deg) => [c + r * Math.sin(deg * Math.PI / 180), c - r * Math.cos(deg * Math.PI / 180)];
  [0.25, 0.5, 0.75, 1].forEach(f => {
    svgEl("circle", { cx: c, cy: c, r: R * f, class: "g-grille", fill: "none" }, svg);
    svgEl("text", { x: c + 3, y: c - R * f - 2, class: "g-tick" }, svg).textContent = fmt(max * f, 1) + " %";
  });
  const bulle = htmlEl("div", undefined, "g-bulle", conteneur); bulle.hidden = true;
  cfg.secteurs.forEach((nom, k) => {
    const a = k * 45, r = R * cfg.frequence[k] / max, p1 = pt(r, a - 19), p2 = pt(r, a + 19), l = pt(R + 18, a);
    svgEl("text", { x: l[0], y: l[1] + 4, class: "g-axe", "text-anchor": "middle" }, svg).textContent = nom;
    const w = svgEl("path", { d: `M${c},${c} L${p1[0]},${p1[1]} A${r},${r} 0 0 1 ${p2[0]},${p2[1]} Z`, class: "g-secteur" }, svg);
    w.style.fill = cfg.couleur; w.style.transformOrigin = `${c}px ${c}px`; w.style.animationDelay = `${k * 80}ms`;
    w.addEventListener("pointermove", () => {
      bulle.replaceChildren(); bulle.hidden = false;
      htmlEl("strong", `Vent de secteur ${nom}`, undefined, bulle);
      htmlEl("span", `Fréquence : ${fmt(cfg.frequence[k], 1)} %`, undefined, bulle);
      htmlEl("span", `Vitesse moyenne : ${fmt(cfg.vitesse[k], 1)} km/h`, undefined, bulle);
      bulle.style.left = "50%";
    });
    w.addEventListener("pointerleave", () => { bulle.hidden = true; });
  });
}


// ===================== Carte en grille =====================
function hexRgb(h) { h = h.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
function couleurPalette(pal, t) {
  t = Math.max(0, Math.min(1, t)); const x = t * (pal.length - 1), i = Math.min(pal.length - 2, Math.floor(x)), f = x - i;
  const a = hexRgb(pal[i]), b = hexRgb(pal[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(",")})`;
}
const PALETTES = {
  chaud: ["#2b4c7e", "#6fb1d6", "#f2e9d0", "#f0a35e", "#c0392b"],
  pluie: ["#f7f3e8", "#bcd9ea", "#5aa0cf", "#2e5fa8", "#1b2a6b"],
  vent: ["#f1f1e6", "#c7d8a8", "#7fb88a", "#3d8a6b", "#1d4f45"]
};

/* cfg  */
function carteGrille(conteneur, cfg) {
  conteneur.replaceChildren(); conteneur.classList.add("graph");
  htmlEl("h3", cfg.titre, "g-titre", conteneur);
  if (cfg.sous) htmlEl("p", cfg.sous, "g-sous", conteneur);
  const barre = htmlEl("div", undefined, "filtres", conteneur);

  const { nord, sud, ouest, est } = cfg.bbox, latm = (nord + sud) / 2;
  const ml = 56, mt = 14, pw = 520, ph = Math.round(pw * (nord - sud) / ((est - ouest) * Math.cos(latm * Math.PI / 180)));
  const W = ml + pw + 24, H = mt + ph + 92;
  const X = lon => ml + (lon - ouest) / (est - ouest) * pw, Y = lat => mt + (nord - lat) / (nord - sud) * ph;
  const nlat = cfg.lat.length, nlon = cfg.lon.length;
  const dlat = nlat > 1 ? Math.abs(cfg.lat[0] - cfg.lat[1]) : 0.25, dlon = nlon > 1 ? Math.abs(cfg.lon[1] - cfg.lon[0]) : 0.25;

  const wrap = htmlEl("div", undefined, "carte-wrap", conteneur);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.titre }, wrap);
  const defs = svgEl("defs", {}, svg);
  const clip = svgEl("clipPath", { id: "clip-" + conteneur.id }, defs);
  svgEl("rect", { x: ml, y: mt, width: pw, height: ph }, clip);
  const degrade = svgEl("linearGradient", { id: "deg-" + conteneur.id, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
  const cellules = svgEl("g", { "clip-path": `url(#clip-${conteneur.id})` }, svg);
  const decor = svgEl("g", {}, svg);
  const legende = svgEl("g", {}, svg);
  const bulle = htmlEl("div", undefined, "g-bulle", wrap); bulle.hidden = true;

  // Graticule et repères géographiques
  for (let lat = Math.ceil(sud * 2) / 2; lat <= nord + 1e-9; lat += 0.5) {
    svgEl("line", { x1: ml, x2: ml + pw, y1: Y(lat), y2: Y(lat), class: "g-grille" }, decor);
    svgEl("text", { x: ml - 8, y: Y(lat) + 4, class: "g-tick", "text-anchor": "end" }, decor).textContent = fmt(Math.abs(lat), 2) + "°S";
  }
  for (let lon = Math.ceil(ouest * 2) / 2; lon <= est + 1e-9; lon += 0.5) {
    svgEl("line", { x1: X(lon), x2: X(lon), y1: mt, y2: mt + ph, class: "g-grille" }, decor);
    svgEl("text", { x: X(lon), y: mt + ph + 16, class: "g-tick", "text-anchor": "middle" }, decor).textContent = fmt(lon, 2) + "°E";
  }
  svgEl("rect", { x: ml, y: mt, width: pw, height: ph, class: "carte-cadre" }, decor);
  if (cfg.repere) {
    svgEl("circle", { cx: X(cfg.repere.lon), cy: Y(cfg.repere.lat), r: 5, class: "carte-repere" }, decor);
    const t = svgEl("text", { x: X(cfg.repere.lon) + 9, y: Y(cfg.repere.lat) + 4, class: "carte-etiquette" }, decor);
    t.textContent = cfg.repere.nom;
  }
  svgEl("text", { x: ml + pw - 8, y: mt + 22, class: "carte-nord", "text-anchor": "end" }, decor).textContent = "N ↑";

  let courante = 0, lisse = true, curseur = null;
  const bilin = (ch, fi, fj) => {
    const i0 = Math.min(nlat - 2, Math.max(0, Math.floor(fi))), j0 = Math.min(nlon - 2, Math.max(0, Math.floor(fj))), a = fi - i0, b = fj - j0;
    return ch[i0][j0] * (1 - a) * (1 - b) + ch[i0 + 1][j0] * a * (1 - b) + ch[i0][j0 + 1] * (1 - a) * b + ch[i0 + 1][j0 + 1] * a * b;
  };

  function dessiner() {
    const v = cfg.variables[courante], pal = PALETTES[v.palette];
    const tous = v.champ.flat(), mn = Math.min(...tous), mx = Math.max(...tous), etendue = mx - mn || 1;
    cellules.replaceChildren();
    const k = lisse && nlat > 1 && nlon > 1 ? 4 : 1;
    const ni = k === 1 ? nlat : (nlat - 1) * k + 1, nj = k === 1 ? nlon : (nlon - 1) * k + 1;
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      const val = k === 1 ? v.champ[i][j] : bilin(v.champ, i / k, j / k);
      const lat = cfg.lat[0] + (cfg.lat[nlat - 1] - cfg.lat[0]) * (i / (ni - 1 || 1)), lon = cfg.lon[0] + (cfg.lon[nlon - 1] - cfg.lon[0]) * (j / (nj - 1 || 1));
      const w = dlon / k * pw / (est - ouest), h = dlat / k * ph / (nord - sud);
      svgEl("rect", { x: X(lon) - w / 2 - 0.3, y: Y(lat) - h / 2 - 0.3, width: w + 0.6, height: h + 0.6, fill: couleurPalette(pal, (val - mn) / etendue) }, cellules);
    }
    // Légende (échelle de couleurs)
    degrade.replaceChildren();
    pal.forEach((c, n) => svgEl("stop", { offset: n / (pal.length - 1), "stop-color": c }, degrade));
    legende.replaceChildren();
    const ly = mt + ph + 36;
    svgEl("rect", { x: ml, y: ly, width: pw, height: 12, fill: `url(#deg-${conteneur.id})`, class: "carte-legende" }, legende);
    [[0, mn], [0.5, mn + etendue / 2], [1, mx]].forEach(([f, val]) => svgEl("text", { x: ml + f * pw, y: ly + 28, class: "g-tick", "text-anchor": f === 0 ? "start" : f === 1 ? "end" : "middle" }, legende).textContent = fmt(val, 1) + " " + v.unite);
    svgEl("text", { x: ml, y: ly - 6, class: "g-axe" }, legende).textContent = v.nom + (lisse ? " (lissé)" : " (points ERA5)");
  }

  cfg.variables.forEach((v, n) => {
    const b = htmlEl("button", v.nom, n === 0 ? "chip actif" : "chip", barre); b.type = "button";
    b.addEventListener("click", () => { courante = n; [...barre.children].forEach((c, m) => c.classList.toggle("actif", m === n || (c.dataset.l && lisse))); dessiner(); });
  });
  const bl = htmlEl("button", "Lissage", "chip actif", barre); bl.type = "button"; bl.dataset.l = "1";
  bl.addEventListener("click", () => { lisse = !lisse; bl.classList.toggle("actif", lisse); dessiner(); });

  // Survol : valeur du point ERA5 le plus proche
  svg.addEventListener("pointermove", (e) => {
    const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * W, sy = (e.clientY - r.top) / r.height * H;
    if (sx < ml || sx > ml + pw || sy < mt || sy > mt + ph) { bulle.hidden = true; return; }
    const lon = ouest + (sx - ml) / pw * (est - ouest), lat = nord - (sy - mt) / ph * (nord - sud);
    let bi = 0, bj = 0;
    cfg.lat.forEach((l, i) => { if (Math.abs(l - lat) < Math.abs(cfg.lat[bi] - lat)) bi = i; });
    cfg.lon.forEach((l, j) => { if (Math.abs(l - lon) < Math.abs(cfg.lon[bj] - lon)) bj = j; });
    const v = cfg.variables[courante];
    bulle.replaceChildren(); bulle.hidden = false;
    htmlEl("strong", `${fmt(Math.abs(cfg.lat[bi]), 2)}°S, ${fmt(cfg.lon[bj], 2)}°E`, undefined, bulle);
    htmlEl("span", `${v.nom} : ${fmt(v.champ[bi][bj], 1)} ${v.unite}`, undefined, bulle);
    bulle.style.left = Math.max(14, Math.min(86, (sx / W) * 100)) + "%"; bulle.style.top = Math.max(2, (sy / H) * 100 - 14) + "%";
  });
  svg.addEventListener("pointerleave", () => { bulle.hidden = true; });
  dessiner();
}


// ===================== Chargement et affichage =====================
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function carte(titre, lignes) {
  const c = el("article", undefined, "card");
  c.appendChild(el("h3", titre));
  lignes.forEach(([label, valeur]) => {
    const p = el("p");
    p.appendChild(el("span", label + " : ", "label"));
    p.appendChild(el("strong", valeur));
    c.appendChild(p);
  });
  return c;
}

function tableau(table, entetes, lignes) {
  const thead = el("thead"), tr = el("tr");
  entetes.forEach(h => tr.appendChild(el("th", h)));
  thead.appendChild(tr);
  const tbody = el("tbody");
  lignes.forEach(l => {
    const r = el("tr");
    l.forEach(v => r.appendChild(el("td", String(v))));
    tbody.appendChild(r);
  });
  table.append(thead, tbody);
}

function construireGraphiques(d) {
  const s = getComputedStyle(document.documentElement);
  const [c1, c2, c3, c4] = [1, 2, 3, 4].map(i => s.getPropertyValue("--c" + i).trim());
  const g = (id) => document.getElementById(id);
  const jr = d.journalier, labels = jr.map(x => x.date.slice(8, 10) + "/" + x.date.slice(5, 7));
  const moy = jr.reduce((a, x) => a + x.t2m, 0) / jr.length;
  let cumul = 0;
  const cumulPluie = jr.map(x => (cumul += x.precip, Math.round(cumul * 10) / 10));
  const aEnveloppe = jr.every(x => typeof x.tmax === "number");

  tracer(g("gc-temp"), {
    titre: "Température à 2 m", sous: aEnveloppe ? "Moyenne journalière et enveloppe min/max horaire." : "Moyenne journalière.",
    labels, axeG: { titre: "Température (°C)" },
    bandes: aEnveloppe ? [{ min: jr.map(x => x.tmin), max: jr.map(x => x.tmax), couleur: c3 }] : [],
    series: [{ nom: "Moyenne", valeurs: jr.map(x => x.t2m), type: "ligne", axe: "g", couleur: c3, unite: "°C" }]
  });
  tracer(g("gc-pluie"), {
    titre: "Précipitations", sous: "Cumul journalier (barres) et cumul depuis le 1er octobre (courbe).",
    labels, axeG: { titre: "Pluie journalière (mm)" }, axeD: { titre: "Cumul (mm)" },
    series: [{ nom: "Pluie journalière", valeurs: jr.map(x => x.precip), type: "barre", axe: "g", couleur: c2, unite: "mm" },
             { nom: "Cumul", valeurs: cumulPluie, type: "ligne", axe: "d", couleur: c1, unite: "mm" }]
  });
  tracer(g("gc-vent"), {
    titre: "Vent à 10 m", sous: "Vitesse moyenne journalière.", labels, axeG: { titre: "km/h" },
    series: [{ nom: "Vitesse", valeurs: jr.map(x => x.vent), type: "ligne", axe: "g", couleur: c4, unite: "km/h" }]
  });
  tracer(g("gc-ecart"), {
    titre: "Anomalie journalière de température", sous: "Écart à la moyenne du mois (" + (Math.round(moy * 10) / 10) + " °C).",
    labels, axeG: { titre: "Écart (°C)" },
    series: [{ nom: "Écart", valeurs: jr.map(x => Math.round((x.t2m - moy) * 100) / 100), type: "barre", axe: "g", couleur: c3, couleurNeg: c2, unite: "°C" }]
  });
  tracer(g("gc-decades"), {
    titre: "Bilan par décade", sous: "Pluie cumulée (barres) et température moyenne (courbe).",
    labels: d.decades.map(x => x.nom.split(" (")[0]), axeG: { titre: "Pluie (mm)" }, axeD: { titre: "Température (°C)" },
    series: [{ nom: "Cumul de pluie", valeurs: d.decades.map(x => x.cumul_precipitations), type: "barre", axe: "g", couleur: c2, unite: "mm" },
             { nom: "Température", valeurs: d.decades.map(x => x.temperature_moyenne), type: "ligne", axe: "d", couleur: c3, unite: "°C" }]
  });
  if (d.rose_vents) {
    roseVents(g("gc-rose"), { titre: "Rose des vents", sous: "Fréquence par secteur d'où souffle le vent.", secteurs: d.rose_vents.secteurs,
      frequence: d.rose_vents.frequence_pct, vitesse: d.rose_vents.vitesse_moyenne, couleur: c4 });
  }
  if (d.grille) {
    const gr = d.grille;
    carteGrille(g("gc-carte"), {
      titre: "Champs ERA5 sur " + d.region, sous: "Survolez la carte pour lire la valeur du point de grille le plus proche.",
      bbox: { nord: d.bbox.nord, sud: d.bbox.sud, ouest: d.bbox.ouest, est: d.bbox.est }, lat: gr.lat, lon: gr.lon,
      variables: [{ nom: "Température moyenne", unite: "°C", champ: gr.t2m_moy, palette: "chaud" },
                  { nom: "Cumul de pluie", unite: "mm", champ: gr.precip_cumul, palette: "pluie" },
                  { nom: "Vent moyen", unite: "km/h", champ: gr.vent_moy, palette: "vent" }],
      repere: { nom: "Tsiroanomandidy", lat: -18.77, lon: 46.04 }
    });
  } else {
    const info = g("carte-info"); info.hidden = false;
    info.textContent = "Carte indisponible : les champs spatiaux ne sont pas présents dans data_climat.json.";
  }
}

let donneesClimat = null;

async function init() {
  try {
    const rep = await fetch("data/data_climat.json");
    if (!rep.ok) throw new Error("HTTP " + rep.status);
    const d = await rep.json();
    donneesClimat = d;

    document.title = `Bulletin climatologique – ${d.periode} – ${d.region}`;
    document.getElementById("titre").textContent = `Climat d'${d.periode} – ${d.region}`;
    document.getElementById("meta").textContent =
      `Source : ${d.source} · Heure : ${d.heure} · Zone : ${d.bbox.sud}° à ${d.bbox.nord}° N, ${d.bbox.ouest}° à ${d.bbox.est}° E`;

    const t = d.temperature, p = d.precipitations, v = d.vent;
    const zone = document.getElementById("indicateurs");
    zone.appendChild(carte("Température à 2 m", [
      ["Moyenne", `${t.moyenne} ${t.unite}`],
      ["Maximum", `${t.maximum.valeur} ${t.unite} (${t.maximum.date})`],
      ["Minimum", `${t.minimum.valeur} ${t.unite} (${t.minimum.date})`]]));
    zone.appendChild(carte("Précipitations", [
      ["Cumul mensuel", `${p.cumul_mensuel} ${p.unite}`],
      ["Maximum journalier", `${p.maximum_journalier.valeur} ${p.unite} (${p.maximum_journalier.date})`],
      ["Jours de pluie (≥ 1 mm)", p.jours_de_pluie]]));
    zone.appendChild(carte("Vent à 10 m", [
      ["Vitesse moyenne", `${v.moyenne} ${v.unite}`],
      ["Maximum horaire", `${v.maximum_horaire.valeur} ${v.unite} (${v.maximum_horaire.date})`]]));

    construireGraphiques(d);

    tableau(document.getElementById("table-decades"),
      ["Décade", "T moy. (°C)", "Cumul pluie (mm)", "Vent moy. (km/h)"],
      d.decades.map(x => [x.nom, x.temperature_moyenne, x.cumul_precipitations, x.vent_moyen]));
    tableau(document.getElementById("table-jour"),
      ["Date", "T moy. (°C)", "Pluie (mm)", "Vent moy. (km/h)"],
      d.journalier.map(x => [x.date, x.t2m, x.precip, x.vent]));
  } catch (err) {
    const e = document.getElementById("erreur");
    e.hidden = false;
    e.textContent = "Impossible de charger les données climatiques (" + err.message +
      "). Lancez le site via un serveur local (ex. python -m http.server).";
  }
}
document.addEventListener("DOMContentLoaded", init);
