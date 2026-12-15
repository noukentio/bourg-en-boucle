# Architecture de Bourg-en-Boucle

HTML/CSS/JavaScript pur, **sans build et sans dépendance** : on ouvre
`index.html`, ou on publie le dossier tel quel sur GitHub Pages. Même
organisation modulaire qu'Idle Mart et Faucon Idle : squelette HTML fin,
une feuille de style, des scripts classiques chargés dans l'ordre des
dépendances (pas de modules ES, pour que `file://` fonctionne).

## Arborescence

```
bourg-en-boucle/
├── index.html          squelette + ordre de chargement des modules
├── style.css           présentation
├── README.md           vitrine du jeu
├── ARCHITECTURE.md     ce document
├── tests/
│   └── logic-test.js   tests de logique (node tests/logic-test.js)
└── js/
    ├── config.js       constantes d'équilibrage
    ├── data.js         quartiers, métiers, habitants, événements, souvenirs
    ├── state.js        forme de l'état S et valeurs de départ
    ├── calculations.js formules pures (production, Savoir-faire, hors-ligne…)
    ├── save.js         chargement/migration, écriture, journal du retour
    ├── audio.js        stems synthétisés WebAudio, un gain par quartier
    ├── render.js       affichage (rendu défensif, signatures anti-reconstruction)
    ├── actions.js      actions du joueur
    └── main.js         démarrage, boucle, vie des habitants, événements
```

## Règles à ne pas casser

- **Sauvegarde** : clé `bourg-en-boucle-save-v1`, ne jamais renommer.
  `mergeState()` fusionne les anciennes sauvegardes champ par champ :
  ajouter un champ dans `freshState()` suffit pour qu'il prenne sa valeur
  par défaut sur les parties existantes.
- **Hors-ligne** : `applyOfflineGains()` est appelé une seule fois, au
  démarrage dans `main.js`. Jamais après une relance ou un reset.
- **Cache navigateur** : `style.css` et chaque `js/*.js` sont chargés avec
  `?v=<version>`. **Incrémenter ce suffixe partout à chaque version**
  (et le pied de page), sinon le navigateur mélange les versions.
- **Rendu défensif** : les panneaux ne sont reconstruits que si leur
  signature change ; les états dépendant des provisions sont mis à jour
  en place. Sinon les clics se perdent sous le doigt.
- **Musique** : un seul scheduler, un seul tempo. Les stems ne démarrent
  jamais séparément, seul leur gain bouge. Remplacer un stem synthétisé
  par un stem IA = passer son entrée `AUDIO_STEMS` en fichier, même gain.

## Où modifier quoi

| Je veux… | Fichier |
|---|---|
| Régler un chiffre | `js/config.js` |
| Ajouter un quartier / métier / événement | `js/data.js` (+ stem dans `js/audio.js`) |
| Changer une formule | `js/calculations.js` |
| Changer la musique | `js/audio.js` |
| Changer l'interface | `js/render.js`, `index.html`, `style.css` |
| Faire évoluer la sauvegarde | `js/state.js` + fusion dans `js/save.js` |

## Vérifier une modification

1. `node --check js/*.js`
2. `node tests/logic-test.js`
3. Ouvrir `index.html`, jouer un début de partie, vérifier qu'une ancienne
   sauvegarde se charge et que le journal du retour s'affiche après une absence.
