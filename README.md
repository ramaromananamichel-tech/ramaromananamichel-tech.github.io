# Portfolio numérique – Michel Fenosoa Ramaromanana

Portfolio professionnel d'un étudiant en **Master 2 Météorologie** (ESPA, Université d'Antananarivo), réalisé pour l'examen *Développement Web & Données Climatiques* (session de décembre 2026).

🔗 **Site en ligne :** https://ramaromananamichel-tech.github.io

## Contenu

### Page principale – `index.html`
- Accroche : nom, titre, phrase de spécialité et photo
- Projets académiques détaillés (contexte, méthodologie, outils, résultats)
- Compétences métiers et techniques, interactives (onglets et projets liés)
- Parcours académique, diplômes et certifications
- Contact : formulaire avec validation JavaScript et liens professionnels (LinkedIn, GitHub, ResearchGate)
- Bouton **Télécharger mon CV** (PDF)
- Bouton **Climat d'Octobre 2026 – Bongolava**
- Thème au choix (Pêche, Océan, Nuit), mémorisé entre les pages

### Page secondaire – `climat.html`
Bulletin climatologique d'octobre 2026 pour la région **Bongolava**, construit à partir des réanalyses **ERA5** (Copernicus C3S) :

| Variable | Code ERA5 | Conversion |
|---|---|---|
| Température à 2 m | `t2m` | K → °C |
| Précipitations totales | `tp` | m → mm |
| Vent à 10 m | `u10`, `v10` | m/s → km/h |

Les indicateurs (moyennes mensuelles, extrêmes, cumuls, évolution décadaire) sont stockés dans `data/data_climat.json`. Aucune valeur climatique n'est écrite en dur dans le HTML : `js/climat.js` lit le JSON avec `fetch()` et injecte les données dans la page par manipulation du DOM.

## Arborescence

```
├── index.html            # Portfolio
├── climat.html           # Bulletin climatologique d'octobre 2026
├── css/style.css         # Feuille de style
├── js/main.js            # Interactions du portfolio (formulaire, thèmes, compétences)
├── js/climat.js          # Chargement du JSON et manipulation du DOM
├── data/data_climat.json # Données ERA5 traitées
└── assets/               # CV (PDF) et images
```

## Technologies
HTML5 · CSS3 · JavaScript (DOM, `fetch`) · JSON · Copernicus C3S (ERA5)

## Lancer le site en local
Un serveur local est nécessaire pour que `fetch()` puisse lire le JSON :

```
py -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Auteur
**Michel Fenosoa Ramaromanana** – Antananarivo, Madagascar
GitHub : [@ramaromananamichel-tech](https://github.com/ramaromananamichel-tech)
