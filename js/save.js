// Chargement/migration de la sauvegarde, écriture, gains hors-ligne + journal du retour.

function mergeState(fresh, saved) {
  if (!saved || typeof saved !== 'object') return fresh;
  const out = { ...fresh, ...saved };
  out.quarters = { ...fresh.quarters };
  for (const id of Object.keys(fresh.quarters))
    out.quarters[id] = { ...fresh.quarters[id], ...((saved.quarters || {})[id] || {}) };
  out.stats = { ...fresh.stats, ...(saved.stats || {}) };
  out.resources = { ...fresh.resources, ...(saved.resources || {}) };
  // Migration v0.2 -> v0.3 : les anciennes provisions génériques deviennent du pain.
  if (typeof saved.provisions === 'number' && !saved.resources) out.resources.pain += saved.provisions;
  delete out.provisions;
  if (!Array.isArray(out.residents) || out.residents.length === 0) out.residents = fresh.residents;
  out.residents = out.residents.map(r => {
    const base = fresh.residents.find(f => f.id === r.id) || fresh.residents[0];
    const merged = { ...base, ...r };
    // Migration v0.3 -> v0.4 : personnalité et historique par défaut si absents.
    for (const key of ['motto', 'likes', 'dislikes', 'friendId', 'favoriteQuarter', 'thoughts', 'affinities'])
      if (!merged[key]) merged[key] = base[key];
    if (!Array.isArray(merged.history) || merged.history.length === 0) merged.history = base.history;
    return merged;
  });
  for (const key of ['milestonesClaimed', 'goalsClaimed', 'journal'])
    if (!Array.isArray(out[key])) out[key] = [];
  return out;
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) S = mergeState(freshState(), JSON.parse(raw));
  } catch (e) { /* sauvegarde illisible : on repart d'un village neuf */ }
}

function saveGame() {
  S.lastSeen = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* stockage plein/indisponible */ }
}

// Appliqué une seule fois au démarrage (leçon Idle Mart v2.1.1 : jamais après une relance).
function applyOfflineGains() {
  const now = Date.now();
  const elapsedSec = (now - (S.lastSeen || now)) / 1000;
  if (elapsedSec < OFFLINE_JOURNAL_MIN_SEC) return;
  const rates = productionByResource(S, now);
  const gains = {};
  let gain = 0;
  for (const [id, rate] of Object.entries(rates)) {
    gains[id] = offlineGain(rate, elapsedSec);
    S.resources[id] += gains[id];
    gain += gains[id] * RESOURCES[id].value;
  }
  S.totalProduced += gain;
  const hours = Math.min(elapsedSec, OFFLINE_CAP_SEC) / 3600;
  const gainText = Object.entries(gains).filter(([, g]) => g >= 1)
    .map(([id, g]) => `${fmt(g)} ${RESOURCES[id].icon}`).join(', ') || 'quelques miettes';
  const who = S.residents[Math.floor(Math.random() * S.residents.length)];
  const lines = [
    `🌅 Pendant ton absence (${hours < 1 ? Math.round(hours * 60) + ' min' : hours.toFixed(1).replace('.', ',') + ' h'}), le village a produit : ${gainText}.`,
    `${who.name} a tenu le ${JOB_INDEX[who.jobId].quarter.building.toLowerCase()} et raconté que tu reviendrais.`,
    'Personne n’a rien perdu. Le village raconte, il ne punit pas.',
  ];
  S.journal = lines.concat(S.journal).slice(0, 12);
  S.showJournal = true;
}
