// Formules pures sur S : aucun accès au DOM, aucune modification d'état.
// Toute question « combien ça rapporte / ça coûte » trouve sa réponse ici.

function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return (Math.floor(n * 10) / 10).toString().replace('.', ',').replace(/,0$/, '');
  const units = ['k', 'M', 'Md', 'T'];
  let u = -1;
  while (n >= 1000 && u < units.length - 1) { n /= 1000; u++; }
  return n.toFixed(n < 10 ? 2 : 1).replace('.', ',') + ' ' + units[u];
}

function residentJob(r) { return r.jobs[r.jobId] || { level: 1, xp: 0 }; }

// Niveaux de Savoir-faire permanent : somme des (niveau - 1) de tous les métiers
// de tous les habitants. Ne redescend jamais, même après reconversion.
function totalSavoirLevels(state) {
  let total = 0;
  for (const r of state.residents)
    for (const j of Object.values(r.jobs)) total += Math.max(0, j.level - 1);
  return total;
}

function savoirMult(state) { return 1 + SAVOIR_PER_LEVEL * totalSavoirLevels(state); }
function milestoneMult(state) { return Math.pow(2, state.milestonesClaimed.length); }
function boostMult(state, now) { return now < state.boostUntil ? BOOST_MULT : 1; }
function globalMult(state, now) { return savoirMult(state) * milestoneMult(state) * boostMult(state, now); }

function residentProduction(state, r, now) {
  const info = JOB_INDEX[r.jobId];
  if (!info) return 0;
  const q = state.quarters[info.quarter.id];
  if (!q || !q.unlocked) return 0;
  const level = residentJob(r).level;
  return info.quarter.base * info.job.mult
    * (1 + JOB_LEVEL_PROD * (level - 1))
    * (1 + BUILDING_LEVEL_PROD * (q.level - 1))
    * globalMult(state, now);
}

// Production par ressource : {pain: x/s, recolte: y/s, outils: z/s}.
function productionByResource(state, now) {
  const out = { pain: 0, recolte: 0, outils: 0 };
  for (const r of state.residents) {
    const info = JOB_INDEX[r.jobId];
    if (info) out[info.quarter.resource] += residentProduction(state, r, now);
  }
  return out;
}

// Production totale pondérée (valeur), utilisée pour les paliers et le clic.
function productionPerSec(state, now) {
  const byRes = productionByResource(state, now);
  return Object.entries(byRes).reduce((sum, [id, rate]) => sum + rate * RESOURCES[id].value, 0);
}

function xpNeeded(level) { return Math.round(15 * Math.pow(level, 1.55)); }

// Un métier est débloqué pour un habitant si le quartier est ouvert et,
// au-delà du premier palier, s'il a atteint JOB_UNLOCK_LEVEL dans le métier précédent.
function jobUnlocked(state, r, jobId) {
  const info = JOB_INDEX[jobId];
  if (!info) return false;
  const q = state.quarters[info.quarter.id];
  if (!q || !q.unlocked) return false;
  if (info.tier === 0) return true;
  const prev = info.quarter.jobs[info.tier - 1];
  const prevJob = r.jobs[prev.id];
  return !!prevJob && prevJob.level >= JOB_UNLOCK_LEVEL;
}

function buildingUpgradeCost(state, quarterId) {
  const q = state.quarters[quarterId];
  const def = QUARTERS.find(x => x.id === quarterId);
  return Math.round((def.unlockCost || 60) * 0.8 * Math.pow(2.2, q.level - 1));
}

function claimableMilestones(state) {
  return MILESTONES.filter(m => state.totalProduced >= m && !state.milestonesClaimed.includes(m));
}

// Gains hors-ligne : fonction pure, testée unitairement.
function offlineGain(ratePerSec, elapsedSec) {
  const capped = Math.min(Math.max(0, elapsedSec), OFFLINE_CAP_SEC);
  return ratePerSec * capped * OFFLINE_RATE;
}

function isNight(state) { return state.dayTime > 0.62 || state.dayTime < 0.08; }

// Pensée du moment : contextuelle (métier, nuit, stocks, ami, désir),
// elle tourne toutes les ~30 secondes, décalée par habitant.
function residentThought(state, r, now) {
  const info = JOB_INDEX[r.jobId];
  const job = residentJob(r);
  const friend = state.residents.find(x => x.id === r.friendId);
  const pool = [...(r.thoughts || [])];
  const affinity = affinityMultiplier(r, r.jobId);
  if (affinity > 1) pool.push(`Je suis dans mon élément comme ${info.job.name}. Tout s'apprend tout seul.`);
  if (affinity < 1) pool.push(`${info.job.name}, ce n'est pas fait pour moi… mais le Savoir-faire, lui, restera.`);
  pool.push(`Je veux ${r.desire}.`);
  if (friend) pool.push(`Je devrais passer voir ${friend.name} tout à l'heure.`);
  if (info.quarter.id === r.favoriteQuarter) pool.push(`Je suis bien, ici, à ${info.quarter.name}. C'est ma place.`);
  else if (!state.quarters[r.favoriteQuarter].unlocked)
    pool.push(`Quand ${QUARTERS.find(q => q.id === r.favoriteQuarter).name} ouvriront, j'irai voir.`);
  if (job.level >= MAX_JOB_LEVEL) pool.push('Légende du village… et maintenant, je transmets.');
  else if (job.xp / xpNeeded(job.level) > 0.75) pool.push(`Plus que quelques efforts et je passe ${info.job.name} niveau ${job.level + 1}.`);
  if (isNight(state)) pool.push(r.trait === 'Nocturne' ? 'Enfin la nuit. Le village respire autrement.' : 'Il se fait tard… encore un petit effort.');
  const res = info.quarter.resource;
  if (state.resources[res] > 2000) pool.push(`Les réserves de ${RESOURCES[res].name.toLowerCase()} débordent. Beau travail, le village.`);
  const slot = Math.floor(now / 30000) + r.id.length * 7;
  return pool[slot % pool.length];
}

// Protagoniste d'un événement : de préférence un habitant du quartier concerné.
function chooseEventHero(state, event, rng) {
  const rand = rng || Math.random;
  let pool = state.residents;
  if (event.heroQuarter) {
    const local = pool.filter(r => JOB_INDEX[r.jobId].quarter.id === event.heroQuarter);
    if (local.length) pool = local;
  }
  return pool[Math.floor(rand() * pool.length)];
}

// Affinité d'un habitant pour un métier : multiplicateur d'XP (1 = neutre).
function affinityMultiplier(r, jobId) {
  return (r.affinities && r.affinities[jobId]) || 1;
}
function affinityLabel(mult) {
  const pct = Math.round((mult - 1) * 100);
  return (pct > 0 ? '+' : '') + pct + ' % XP';
}
