# Bourg-en-Boucle 🏘️🎵

> Le village qui continue sans toi, la musique qui se construit avec toi.

Idle game de village vivant : six habitants travaillent, changent de métier,
se parlent et rentrent dormir sans toi. Chaque niveau de métier laisse un
**Savoir-faire permanent** qui s'empile, même après reconversion. Chaque
quartier débloqué ajoute un **stem** à la musique du village : percussions et boîte à musique
pour le Fournil, arpège de harpe pour les Jardins, basse chaude pour
la Forge.

## Jouer

Ouvrir `index.html` dans un navigateur, ou la version en ligne :
https://noukentio.github.io/bourg-en-boucle/

Aucun build, aucune dépendance : HTML/CSS/JavaScript pur, sauvegarde locale,
gains hors-ligne, journal du retour.

## Prototype v0.5.0

- Village animé, cycle jour/nuit, habitants autonomes (visuel)
- Une ressource par quartier : 🍞 pain au Fournil, 🍎 récolte aux Jardins,
  🔨 outils à la Forge — et des coûts croisés (la Forge s'ouvre avec la récolte)
- 3 quartiers × 5 métiers, déblocage par niveau dans le métier précédent
- Savoir-faire permanents empilés (+2 % global par niveau, valeurs réelles affichées)
- Paliers ×2 à réclamer, souvenirs de la Chronique, événements à choix
  incarnés par un habitant protagoniste
- Affinités de métier : deux métiers de prédilection (+50 % XP) et une
  aversion (−30 % XP) par habitant, affichés en valeurs réelles
- Fiche individuelle par habitant : goûts, dégoûts, devise, pensée du
  moment contextuelle et historique personnel au village
- Musique en stems synthétisés WebAudio, synchronisés par construction
  (remplaçables par des stems IA sans toucher au moteur, voir `js/audio.js`)

Le concept complet et la feuille de route sont dans la fiche de conception ;
l'organisation du code est dans [ARCHITECTURE.md](ARCHITECTURE.md).
