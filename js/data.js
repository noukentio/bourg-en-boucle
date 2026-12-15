// Données du jeu : quartiers, métiers, habitants de départ, événements, souvenirs.
// Ajouter un quartier = une entrée ici + son stem dans audio.js.

// Chaque quartier produit SA ressource (retour playtest v0.2.0 : fini les
// provisions génériques). value = poids dans la production totale pondérée
// (paliers), pour garder le rythme d'origine malgré des débits différents.
const RESOURCES = {
  pain:    { name: 'Pain', icon: '🍞', value: 1 },
  recolte: { name: 'Récolte', icon: '🍎', value: 0.42 },
  outils:  { name: 'Outils', icon: '🔨', value: 0.18 },
};

const QUARTERS = [
  {
    id: 'fournil', name: 'Le Fournil', building: 'Boulangerie', emoji: '🥐', facade: '🏠',
    stem: 'percussions et boîte à musique', stemIcon: '🥁', resource: 'pain', unlockCost: 0, unlockResource: 'pain', base: 1,
    desc: 'Le cœur du village. Produit du pain, démarrage doux.',
    jobs: [
      { id: 'petrisseur', name: 'Pétrisseur', mult: 1 },
      { id: 'fournier', name: 'Fournier', mult: 1.7 },
      { id: 'patissier', name: 'Pâtissier', mult: 2.8 },
      { id: 'chocolatier', name: 'Chocolatier', mult: 4.6 },
      { id: 'maitre-boulanger', name: 'Maître boulanger', mult: 7.5 },
    ],
  },
  {
    id: 'jardins', name: 'Les Jardins', building: 'Serre', emoji: '🌿', facade: '🌻',
    stem: 'arpège de harpe', stemIcon: '🎶', resource: 'recolte', unlockCost: 350, unlockResource: 'pain', base: 2.4,
    desc: 'Fruits, légumes, herbes et miel. Produit la récolte qui nourrit le village — et ouvre la Forge.',
    jobs: [
      { id: 'semencier', name: 'Semencier', mult: 1 },
      { id: 'herboriste', name: 'Herboriste', mult: 1.7 },
      { id: 'apiculteur', name: 'Apiculteur', mult: 2.8 },
      { id: 'botaniste', name: 'Botaniste', mult: 4.6 },
      { id: 'druide', name: 'Druide du bourg', mult: 7.5 },
    ],
  },
  {
    id: 'forge', name: 'La Forge', building: 'Atelier', emoji: '🔨', facade: '🏭',
    stem: 'basse chaude', stemIcon: '🎸', resource: 'outils', unlockCost: 900, unlockResource: 'recolte', base: 5.5,
    desc: 'Produit des outils. Lent à démarrer, puis ça martèle — et la basse donne du corps au morceau.',
    jobs: [
      { id: 'souffleur', name: 'Souffleur', mult: 1 },
      { id: 'forgeron', name: 'Forgeron', mult: 1.7 },
      { id: 'armurier', name: 'Armurier', mult: 2.8 },
      { id: 'mecanicien', name: 'Mécanicien', mult: 4.6 },
      { id: 'maitre-forge', name: 'Maître de forge', mult: 7.5 },
    ],
  },
];

const JOB_INDEX = {}; // jobId -> {quarter, job, tier}
for (const q of QUARTERS) q.jobs.forEach((job, tier) => { JOB_INDEX[job.id] = { quarter: q, job, tier }; });

const STARTER_RESIDENTS = [
  { id: 'lea', name: 'Léa', trait: 'Curieuse', color: '#e07840', jobId: 'petrisseur',
    desire: 'devenir Maître boulanger, puis tout réapprendre ailleurs',
    motto: 'Et si on essayait autrement ?',
    likes: ['🧪 nouvelles recettes', '🎵 la musique du village', '💛 Sana'],
    dislikes: ['🔁 la routine', '⏰ se lever tôt'],
    friendId: 'sana', favoriteQuarter: 'jardins',
    affinities: { patissier: 1.5, herboriste: 1.5, souffleur: 0.7 },
    thoughts: ['Je me demande ce que donne la farine avec un peu de miel…', 'Chaque métier doit cacher un secret. Je les veux tous.'] },
  { id: 'milo', name: 'Milo', trait: 'Têtu', color: '#4d9e7a', jobId: 'petrisseur',
    desire: 'prouver que le pain de la veille est le meilleur',
    motto: 'On ne change pas une recette qui marche.',
    likes: ['🍞 le pain de la veille', '🏆 les défis', '🌙 Hugo, le soir'],
    dislikes: ['😤 perdre', '🍬 les recettes trop sucrées'],
    friendId: 'hugo', favoriteQuarter: 'fournil',
    affinities: { petrisseur: 1.5, fournier: 1.5, apiculteur: 0.7 },
    thoughts: ['Le pain de la veille, grillé, avec du beurre. Rien de mieux.', 'Je finirai ce que j\'ai commencé. Comme toujours.'] },
  { id: 'sana', name: 'Sana', trait: 'Généreuse', color: '#7c5cbf', jobId: 'petrisseur',
    desire: 'que personne au village ne saute un repas',
    motto: 'Il y en aura pour tout le monde.',
    likes: ['🎪 les fêtes de village', '🍲 nourrir les autres', '💛 Léa'],
    dislikes: ['🗑️ le gaspillage', '⚡ les conflits'],
    friendId: 'lea', favoriteQuarter: 'fournil',
    affinities: { fournier: 1.5, herboriste: 1.5, armurier: 0.7 },
    thoughts: ['Est-ce que tout le monde a mangé, aujourd\'hui ?', 'Un village qui partage ne connaît pas la faim.'] },
  { id: 'hugo', name: 'Hugo', trait: 'Nocturne', color: '#3e7cb1', jobId: 'petrisseur',
    desire: 'travailler quand tout le monde dort',
    motto: 'La nuit, le village me parle.',
    likes: ['🌙 la nuit', '⭐ les étoiles', '🔥 la chaleur de la Forge'],
    dislikes: ['🌅 le matin', '🔔 la cloche trop tôt'],
    friendId: 'milo', favoriteQuarter: 'forge',
    affinities: { forgeron: 1.5, 'maitre-forge': 1.5, petrisseur: 0.7 },
    thoughts: ['Vivement ce soir. Le village est plus beau endormi.', 'On entend mieux la musique la nuit.'] },
  { id: 'ines', name: 'Inès', trait: 'Perfectionniste', color: '#c94f7c', jobId: 'petrisseur',
    desire: 'une croûte dorée exactement comme il faut',
    motto: 'Presque parfait, ce n\'est pas parfait.',
    likes: ['🥐 une croûte dorée', '📐 l\'ordre et la précision', '📖 la Chronique bien tenue'],
    dislikes: ['🎲 l\'improvisation', '🧹 les miettes partout'],
    friendId: 'basile', favoriteQuarter: 'fournil',
    affinities: { patissier: 1.5, chocolatier: 1.5, semencier: 0.7 },
    thoughts: ['Encore deux minutes au four. Pas trois. Deux.', 'Si c\'est fait, autant que ce soit bien fait.'] },
  { id: 'basile', name: 'Basile', trait: 'Rêveur', color: '#b8860b', jobId: 'petrisseur',
    desire: 'voir la mer, un jour, après la saison',
    motto: 'Un jour, je verrai la mer.',
    likes: ['🌊 la mer, en imagination', '📚 les histoires des voyageurs', '☁️ regarder les nuages'],
    dislikes: ['🕰️ les horaires stricts', '🌧️ la pluie froide'],
    friendId: 'ines', favoriteQuarter: 'jardins',
    affinities: { semencier: 1.5, apiculteur: 1.5, souffleur: 0.7 },
    thoughts: ['La mer doit ressembler à un champ de blé, en plus grand.', 'Après la saison. Je me le suis promis.'] },
];

const PHRASES = [
  'Ça sent bon, ici.', 'Encore un petit effort…', 'Tu as entendu la cloche ?',
  'Je m’améliore, je le sens.', 'Le village grandit.', 'Une pause ? Non, pas encore.',
  'J’ai une idée pour demain.', 'On est bien, à Bourg-en-Boucle.',
];

// Événements à choix. Effets : {resources:{pain:60}, inspiration, xpAll, boostSec} ou {productionMinutes}.
const EVENTS = [
  { id: 'voyageur', heroQuarter: 'jardins', title: '🧳 Un voyageur de passage', text: 'Il propose des graines inconnues contre un repas chaud.',
    choices: [
      { label: 'Planter les graines', effect: { xpAll: 20 }, result: 'Les graines germent en une nuit. Tout le monde a appris quelque chose. (+20 XP à tous)' },
      { label: 'Lui offrir le repas, sans rien demander', effect: { inspiration: 12 }, result: 'Il repart en chantant. Le village se sent inspiré. (+12 ✨)' },
    ] },
  { id: 'fete', heroQuarter: 'fournil', title: '🎪 Une fête improvisée', text: 'Sana a sorti les tables sur la place. On fête quoi, au juste ?',
    choices: [
      { label: 'Fêter le village, tout simplement', effect: { boostSec: 45 }, result: 'La fête dure jusqu’au crépuscule. Production ×2 pendant 45 s !' },
      { label: 'Vendre des parts de gâteau aux visiteurs', effect: { productionMinutes: 3 }, result: 'La caisse déborde. (+3 min de production)' },
    ] },
  { id: 'chat', heroQuarter: 'fournil', title: '🐱 Un chat s’installe au Fournil', text: 'Il a choisi le coin le plus chaud. Il ne partira plus.',
    choices: [
      { label: 'L’adopter : ce sera Mascotte', effect: { inspiration: 8, xpAll: 10 }, result: 'Mascotte ronronne. Le moral monte. (+8 ✨, +10 XP à tous)' },
      { label: 'Lui construire une niche dehors', effect: { resources: { pain: 60 } }, result: 'Il chasse les souris du grenier. (+60 🍞 pain)' },
    ] },
  { id: 'pluie', heroQuarter: 'jardins', title: '🌧️ Une averse bienvenue', text: 'La pluie tambourine sur les toits, en rythme, presque en musique.',
    choices: [
      { label: 'Récupérer l’eau pour les Jardins', effect: { productionMinutes: 2 }, result: 'Les réserves sont pleines. (+2 min de production)' },
      { label: 'Écouter la pluie et ne rien faire', effect: { inspiration: 15 }, result: 'Parfois, ne rien faire est le meilleur plan. (+15 ✨)' },
    ] },
  { id: 'ancien', title: '👴 L’ancien du village voisin', text: 'Il connaît un tour de main « que les jeunes ont oublié ».',
    choices: [
      { label: 'L’écouter toute la soirée', effect: { xpAll: 35 }, result: 'Le tour de main est noté dans la Chronique. (+35 XP à tous)' },
      { label: 'Le remercier avec des provisions', effect: { inspiration: 10 }, result: 'Il promet de revenir avec des histoires. (+10 ✨)' },
    ] },
  { id: 'concours', heroQuarter: 'fournil', title: '🏆 Concours du meilleur pain', text: 'Le village voisin organise un concours. On envoie qui ?',
    choices: [
      { label: 'Envoyer notre meilleur boulanger', effect: { productionMinutes: 4 }, result: 'Deuxième place, mais les commandes affluent. (+4 min de production)' },
      { label: 'Organiser notre propre concours', effect: { xpAll: 25, inspiration: 5 }, result: 'Tout le monde progresse en s’amusant. (+25 XP à tous, +5 ✨)' },
    ] },
  { id: 'etoile', title: '🌠 Une étoile filante', text: 'Elle traverse le ciel du bourg. Tout le monde lève la tête.',
    choices: [
      { label: 'Faire un vœu pour le village', effect: { inspiration: 20 }, result: 'Le vœu résonne comme une note juste. (+20 ✨)' },
      { label: 'Noter sa trajectoire dans la Chronique', effect: { xpAll: 15 }, result: 'La Chronique s’épaissit. (+15 XP à tous)' },
    ] },
  { id: 'marchand', title: '🛒 Un marchand pressé', text: 'Il achète tout, tout de suite, mais au prix qu’il veut.',
    choices: [
      { label: 'Vendre le surplus', effect: { productionMinutes: 5 }, result: 'Affaire conclue, caisse pleine. (+5 min de production)' },
      { label: 'Refuser : on garde pour la fête', effect: { boostSec: 60 }, result: 'Le village approuve. Production ×2 pendant 60 s !' },
    ] },
  { id: 'ruche', heroQuarter: 'jardins', title: '🐝 Un essaim cherche un toit', text: 'Les abeilles tournent autour de la Serre.',
    choices: [
      { label: 'Installer une ruche', effect: { resources: { recolte: 120 } }, result: 'Premier miel récolté. (+120 🍎 récolte)' },
      { label: 'Les laisser choisir leur arbre', effect: { inspiration: 12 }, result: 'Elles choisissent le tilleul de la place. (+12 ✨)' },
    ] },
  { id: 'cloche', title: '🔔 La cloche sonne toute seule', text: 'Un coup, puis deux. Personne n’était là. Enfin… presque personne.',
    choices: [
      { label: 'Répondre en sonnant à ton tour', effect: { inspiration: 18 }, result: 'Le village entier sourit sans savoir pourquoi. (+18 ✨)' },
      { label: 'Vérifier le clocher', effect: { xpAll: 20 }, result: 'C’était le vent. Et un nid d’hirondelles. (+20 XP à tous)' },
    ] },
];

// Souvenirs de la Chronique : conditions concrètes, récompense en inspiration.
const GOALS = [
  { id: 'premier-niveau-5', label: 'Un habitant atteint le niveau 5 dans un métier', reward: 15,
    test: S => S.residents.some(r => Object.values(r.jobs).some(j => j.level >= 5)) },
  { id: 'jardins-ouverts', label: 'Ouvrir Les Jardins (et entendre l’arpège)', reward: 20,
    test: S => !!(S.quarters.jardins && S.quarters.jardins.unlocked) },
  { id: 'forge-ouverte', label: 'Ouvrir La Forge (et entendre la basse)', reward: 30,
    test: S => !!(S.quarters.forge && S.quarters.forge.unlocked) },
  { id: 'touche-a-tout', label: 'Un habitant a exercé 3 métiers différents', reward: 25,
    test: S => S.residents.some(r => Object.keys(r.jobs).length >= 3) },
  { id: 'savoir-25', label: 'Accumuler 25 niveaux de Savoir-faire permanent', reward: 40,
    test: S => totalSavoirLevels(S) >= 25 },
  { id: 'legende', label: 'Un habitant devient une Légende (niveau 10)', reward: 60,
    test: S => S.residents.some(r => Object.values(r.jobs).some(j => j.level >= MAX_JOB_LEVEL)) },
  { id: 'evenements-5', label: 'Trancher 5 événements du village', reward: 20,
    test: S => S.stats.eventsResolved >= 5 },
];
