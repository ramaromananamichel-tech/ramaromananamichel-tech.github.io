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

// Interactions 
const CONTACT_EMAIL = "ramaromananamichel@gmail.com";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- Menu mobile ----------
const menu = $("#menu"), burger = $("#menu-toggle");
burger.addEventListener("click", () => {
  const ouvert = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", ouvert);
});
$$("#menu a").forEach(a => a.addEventListener("click", () => { menu.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }));

// ---------- Apparition au défilement ----------
const obsReveal = new IntersectionObserver((entrees) => {
  entrees.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); obsReveal.unobserve(e.target); } });
}, { threshold: 0.08 });
$$(".reveal").forEach(el => obsReveal.observe(el));

// ---------- Lien de navigation actif ----------
const obsNav = new IntersectionObserver((entrees) => {
  entrees.forEach(e => {
    if (e.isIntersecting) $$("#menu a").forEach(a => a.classList.toggle("actif", a.dataset.section === e.target.id));
  });
}, { rootMargin: "-40% 0px -55% 0px" });
$$("main section[id]").forEach(s => obsNav.observe(s));

// ---------- Photo : repli si l'image est introuvable ----------
const photo = $("#photo");
photo.addEventListener("error", () => { photo.hidden = true; $("#photo-fallback").hidden = false; });

// ---------- Zoom sur les captures d'écran ----------
const zoom = $("#zoom");
$$(".visuels img").forEach(img => img.addEventListener("click", () => {
  $("#zoom-img").src = img.src; $("#zoom-img").alt = img.alt; zoom.showModal();
}));
$("#zoom-fermer").addEventListener("click", () => zoom.close());
zoom.addEventListener("click", (e) => { if (e.target === zoom) zoom.close(); });

// ---------- Formulaire de contact (validation JavaScript) ----------
const form = $("#form-contact");
const statut = $("#form-statut");

function erreur(champ, message) {
  $("#err-" + champ).textContent = message;
  $("#" + champ).classList.toggle("invalide", message !== "");
  return message === "";
}

function valider() {
  const nom = form.elements.nom.value.trim();
  const email = form.elements.email.value.trim();
  const sujet = form.elements.sujet.value.trim();
  const message = form.elements.message.value.trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  return [
    erreur("nom", nom.length < 2 ? "Entrez votre nom (2 caractères minimum)." : ""),
    erreur("email", !emailOk ? "Entrez une adresse email valide." : ""),
    erreur("sujet", sujet.length < 3 ? "Entrez un sujet (3 caractères minimum)." : ""),
    erreur("message", message.length < 10 ? "Votre message doit contenir au moins 10 caractères." : "")
  ].every(Boolean);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  statut.textContent = "";
  if (!valider()) {
    statut.textContent = "Veuillez corriger les champs signalés.";
    statut.className = "ko";
    return;
  }
  const corps = `${form.elements.message.value.trim()}\n\n— ${form.elements.nom.value.trim()} (${form.elements.email.value.trim()})`;
  const lien = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(form.elements.sujet.value.trim())}&body=${encodeURIComponent(corps)}`;
  statut.textContent = "Message validé : votre messagerie va s'ouvrir pour l'envoi.";
  statut.className = "ok";
  window.location.href = lien;
  form.reset();
});
form.querySelectorAll("input, textarea").forEach((c) => c.addEventListener("blur", valider));


// =====================================================================
// Interactions supplémentaires
// =====================================================================
const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sansAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// ---------- Message court (toast) ----------
const toast = document.createElement("div");
toast.id = "toast"; toast.setAttribute("role", "status");
document.body.appendChild(toast);
let minuteurToast;
function message(texte) {
  toast.textContent = texte; toast.classList.add("visible");
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => toast.classList.remove("visible"), 2200);
}

// ---------- Barre de progression de lecture + retour en haut ----------
const barre = document.createElement("div");
barre.id = "progression"; document.body.appendChild(barre);
const haut = document.createElement("button");
haut.className = "haut"; haut.type = "button"; haut.hidden = true;
haut.setAttribute("aria-label", "Retour en haut"); haut.textContent = "↑";
document.body.appendChild(haut);
haut.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" }));
function surDefilement() {
  const max = document.documentElement.scrollHeight - innerHeight;
  barre.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  haut.hidden = scrollY < 700;
}
addEventListener("scroll", surDefilement, { passive: true }); surDefilement();

// ---------- Texte qui s'écrit dans l'accroche ----------
const sousTitre = $(".hero-texte .sous");
if (sousTitre) {
  const ligne = document.createElement("p");
  ligne.className = "tape";
  ligne.innerHTML = '<span class="tape-pre">▸ </span><span id="tape-txt"></span><span class="curseur">|</span>';
  sousTitre.after(ligne);
  const phrases = ["Analyse de réanalyses ERA5", "Projections climatiques CMIP6", "Indices agroclimatiques (SPI, ETP, bilan hydrique)", "Cartographie web du climat de Madagascar"];
  const cible = $("#tape-txt");
  if (reduit) { cible.textContent = phrases[0]; }
  else {
    let p = 0, i = 0, efface = false;
    (function pas() {
      const phrase = phrases[p];
      if (!efface) { cible.textContent = phrase.slice(0, ++i); if (i === phrase.length) { efface = true; return setTimeout(pas, 1700); } }
      else { cible.textContent = phrase.slice(0, --i); if (i === 0) { efface = false; p = (p + 1) % phrases.length; } }
      setTimeout(pas, efface ? 28 : 55);
    })();
  }
}

// ---------- Photo : légère inclinaison qui suit la souris ----------
const portrait = $(".portrait");
if (portrait && !reduit) {
  portrait.addEventListener("pointermove", (e) => {
    const r = portrait.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    portrait.style.setProperty("--ry", (x * 10).toFixed(1) + "deg"); portrait.style.setProperty("--rx", (-y * 8).toFixed(1) + "deg");
  });
  portrait.addEventListener("pointerleave", () => { portrait.style.setProperty("--rx", "0deg"); portrait.style.setProperty("--ry", "0deg"); });
}

// ---------- Projets : filtres par thème + filtre par compétence ----------
const projets = $$("#projects .projet");
const categories = [
  { mot: "observatoire", cats: ["climat", "web"] },
  { mot: "bongolava", cats: ["climat", "env"] },
  { mot: "business plan", cats: ["env"] }
];
projets.forEach(p => {
  const titre = sansAccent($("h3", p).textContent);
  p.dataset.cat = (categories.find(c => titre.includes(c.mot)) || { cats: [] }).cats.join(" ");
  p.addEventListener("pointermove", (e) => {
    const cb = $(".carte-blanche", p); if (!cb) return;
    const r = cb.getBoundingClientRect();
    cb.style.setProperty("--mx", (e.clientX - r.left) + "px"); cb.style.setProperty("--my", (e.clientY - r.top) + "px");
  });
});
const premiereZone = $("#projects .reveal");
const filtres = document.createElement("div");
filtres.className = "filtres"; filtres.setAttribute("role", "group"); filtres.setAttribute("aria-label", "Filtrer les projets");
[["tous", "Tous"], ["climat", "Climat"], ["web", "Web"], ["env", "Environnement"]].forEach(([cle, nom]) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "chip" + (cle === "tous" ? " actif" : ""); b.dataset.filtre = cle; b.textContent = nom;
  filtres.appendChild(b);
});
const info = document.createElement("span"); info.className = "filtres-info"; info.setAttribute("aria-live", "polite");
filtres.append(info);
if (premiereZone) premiereZone.before(filtres);

function afficher(testeur) {
  let n = 0;
  projets.forEach(p => {
    const ok = testeur(p); p.hidden = !ok; if (ok) n++;
    const zone = p.closest(".reveal"); if (zone) zone.hidden = !$$(".projet", zone).some(x => !x.hidden);
  });
  info.textContent = n + (n > 1 ? " projets affichés" : " projet affiché");
  return n;
}
function reinitialiserCompetence() { projets.forEach(p => p.classList.remove("surligne")); }
filtres.addEventListener("click", (e) => {
  const b = e.target.closest(".chip"); if (!b) return;
  reinitialiserCompetence();
  $$(".chip", filtres).forEach(c => c.classList.toggle("actif", c === b));
  const f = b.dataset.filtre; afficher(p => f === "tous" || p.dataset.cat.split(" ").includes(f));
});
afficher(() => true);

// Compétences : onglets Métiers / Techniques et détail des projets liés
const detail = $("#comp-detail");
$$(".comp-onglets .chip").forEach(b => b.addEventListener("click", () => {
  $$(".comp-onglets .chip").forEach(c => c.classList.toggle("actif", c === b));
  $$(".comp").forEach(c => c.hidden = b.dataset.type !== "tous" && c.dataset.type !== b.dataset.type);
  detail.hidden = true; $$(".comp li.actif").forEach(l => l.classList.remove("actif"));
}));
$$(".comp li").forEach(li => {
  li.tabIndex = 0; li.setAttribute("role", "button");
  const lancer = () => {
    const libelle = li.textContent.trim();
    const mots = libelle.split(/[\/·()]/).map(m => sansAccent(m.trim())).filter(m => m.length >= 3);
    const lies = projets.filter(p => { const t = sansAccent(p.textContent); return mots.some(m => t.includes(m)); });
    $$(".comp li.actif").forEach(l => l.classList.remove("actif")); li.classList.add("actif");
    const titre = document.createElement("strong"); titre.textContent = libelle;
    const texte = document.createElement("span");
    texte.textContent = lies.length ? "Utilisée dans :" : "Aucun des projets présentés ne la mentionne.";
    detail.replaceChildren(titre, texte);
    lies.forEach(p => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = $("h3", p).textContent;
      b.addEventListener("click", () => {
        $$(".chip", filtres)[0].click();
        projets.forEach(x => x.classList.toggle("surligne", x === p));
        p.scrollIntoView({ behavior: reduit ? "auto" : "smooth" });
      });
      detail.appendChild(b);
    });
    detail.hidden = false;
  };
  li.addEventListener("click", lancer);
  li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lancer(); } });
});

// ---------- Contact : copier l'adresse e-mail ----------
const liMail = $(".coordonnees a[href^='mailto:']")?.closest("li");
if (liMail) {
  liMail.classList.add("avec-copie");
  const bc = document.createElement("button");
  bc.type = "button"; bc.className = "copier"; bc.textContent = "Copier";
  bc.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(CONTACT_EMAIL); message("Adresse e-mail copiée"); }
    catch (e) { message("Copie impossible : " + CONTACT_EMAIL); }
  });
  liMail.appendChild(bc);
}

