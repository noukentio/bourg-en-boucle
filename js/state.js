// Forme de l'état de partie S et valeurs de départ.
// Ajouter un champ = l'ajouter ici ; save.js fusionne les anciennes sauvegardes champ par champ.

function freshResident(def, i) {
  return {
    id: def.id, name: def.name, trait: def.trait, color: def.color, desire: def.desire,
    motto: def.motto, likes: def.likes, dislikes: def.dislikes,
    friendId: def.friendId, favoriteQuarter: def.favoriteQuarter, thoughts: def.thoughts,
    affinities: def.affinities || {},
    history: [{ icon: '🏡', text: def.name + ' s\'installe à Bourg-en-Boucle.', at: Date.now() }],
    jobId: def.jobId,
    jobs: { [def.jobId]: { level: 1, xp: 0 } },
    x: 18 + i * 13, y: 68, tx: 18 + i * 13, ty: 68, // position visuelle en % de la scène
    thinkIn: 1 + i, bubble: '', bubbleUntil: 0,
  };
}

function freshState() {
  const quarters = {};
  for (const q of QUARTERS) quarters[q.id] = { unlocked: q.unlockCost === 0, level: 1 };
  return {
    version: VERSION,
    resources: { pain: 0, recolte: 0, outils: 0 },
    inspiration: 5,
    totalProduced: 0,
    quarters,
    residents: STARTER_RESIDENTS.map(freshResident),
    selectedResidentId: STARTER_RESIDENTS[0].id,
    milestonesClaimed: [],
    goalsClaimed: [],
    boostUntil: 0,
    event: null,                    // {id} quand un événement attend une décision
    nextEventIn: EVENT_FIRST_SEC,   // secondes avant le prochain événement
    lastEventId: null,
    journal: [],                    // lignes du journal du retour / événements marquants
    stats: { clicks: 0, eventsResolved: 0, jobChanges: 0 },
    dayTime: 0.18,                  // 0..1 dans le cycle jour/nuit (0.25 = midi)
    lastSeen: Date.now(),
    startedAt: Date.now(),
  };
}

let S = freshState();
