// Chargement/migration de la sauvegarde, écriture, gains hors-ligne + journal du retour.

function mergeState(fresh, saved) {
  if (!saved || typeof saved !== 'object') return fresh;
  const out = { ...fresh, ...saved };
  out.quarters = { ...fresh.quarters };
  for (const id of Object.keys(fresh.quarters))
    out.quarters[id] = { ...fresh.quarters[id], ...((saved.quarters || {})[id] || {}) };
  out.stats = { ...fresh.stats, ...(saved.stats || {}) };
  if (!Array.isArray(out.residents) || out.residents.length === 0) out.residents = fresh.residents;
  out.residents = out.residents.map((r, i) => ({ ...(fresh.residents[i] || fresh.residents[0]), ...r }));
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
  const rate = productionPerSec(S, now);
  const gain = offlineGain(rate, elapsedSec);
  const hours = Math.min(elapsedSec, OFFLINE_CAP_SEC) / 3600;
  S.provisions += gain;
  S.totalProduced += gain;
  const who = S.residents[Math.floor(Math.random() * S.residents.length)];
  const lines = [
    `🌅 Pendant ton absence (${hours < 1 ? Math.round(hours * 60) + ' min' : hours.toFixed(1).replace('.', ',') + ' h'}), le village a produit ${fmt(gain)} 🍞.`,
    `${who.name} a tenu le ${JOB_INDEX[who.jobId].quarter.building.toLowerCase()} et raconté que tu reviendrais.`,
    'Personne n’a rien perdu. Le village raconte, il ne punit pas.',
  ];
  S.journal = lines.concat(S.journal).slice(0, 12);
  S.showJournal = true;
}
