// Tests de logique : charge config/data/state/calculations dans un même
// contexte (comme le navigateur) puis vérifie les formules clés.
// Lancer : node tests/logic-test.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const code = ['js/config.js', 'js/data.js', 'js/state.js', 'js/calculations.js', 'js/save.js']
  .map(f => fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n');

const tests = `
;(function runTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('ÉCHEC: ' + msg); console.log('ok -', msg); };
  const now = Date.now();
  let s = freshState();

  assert(s.residents.length === 6, '6 habitants au départ');
  assert(productionPerSec(s, now) > 0, 'production initiale positive: ' + productionPerSec(s, now).toFixed(2) + '/s');
  assert(totalSavoirLevels(s) === 0 && savoirMult(s) === 1, 'Savoir-faire initial neutre');

  // Savoir-faire permanent : les niveaux restent après reconversion.
  s.residents[0].jobs.petrisseur.level = 5;
  assert(totalSavoirLevels(s) === 4, 'niveau 5 = 4 niveaux de Savoir-faire');
  assert(Math.abs(savoirMult(s) - 1.08) < 1e-9, 'bonus réel +8 %');
  s.residents[0].jobs.fournier = { level: 3, xp: 0 };
  s.residents[0].jobId = 'fournier';
  assert(totalSavoirLevels(s) === 6, 'reconversion : rien n\\'est perdu, tout s\\'empile');

  // Déblocage de métier : niveau requis dans le précédent + quartier ouvert.
  const r = freshState().residents[0];
  assert(jobUnlocked(s, r, 'petrisseur'), 'premier métier toujours débloqué');
  assert(!jobUnlocked(s, r, 'fournier'), 'fournier verrouillé au niveau 1 de pétrisseur');
  r.jobs.petrisseur.level = JOB_UNLOCK_LEVEL;
  assert(jobUnlocked(s, r, 'fournier'), 'fournier débloqué au niveau ' + JOB_UNLOCK_LEVEL);
  assert(!jobUnlocked(s, r, 'semencier'), 'quartier fermé = métier verrouillé');
  s.quarters.jardins.unlocked = true;
  assert(jobUnlocked(s, r, 'semencier'), 'quartier ouvert = premier métier accessible');

  // Paliers x2 à réclamer.
  s = freshState();
  assert(claimableMilestones(s).length === 0, 'aucun palier au départ');
  s.totalProduced = 600;
  assert(JSON.stringify(claimableMilestones(s)) === '[100,500]', 'paliers 100 et 500 réclamables');
  s.milestonesClaimed = [100, 500];
  assert(milestoneMult(s) === 4, 'deux paliers = multiplicateur x4 réel');

  // Hors-ligne : 1 h à 10/s = 18000, plafond 12 h.
  assert(offlineGain(10, 3600) === 18000, 'hors-ligne 1 h à 10/s = 18000');
  assert(offlineGain(10, 48 * 3600) === offlineGain(10, 12 * 3600), 'hors-ligne plafonné à 12 h');
  assert(offlineGain(10, -5) === 0, 'hors-ligne négatif = 0');

  // XP : courbe croissante, niveau max borné.
  assert(xpNeeded(1) === 15 && xpNeeded(9) > xpNeeded(5), 'courbe XP croissante');
  assert(buildingUpgradeCost(freshState(), 'fournil') > 0, 'coût d\\'amélioration positif');

  // Multi-ressources v0.3 : chaque quartier produit la sienne.
  s = freshState();
  let byRes = productionByResource(s, now);
  assert(byRes.pain === 6 && byRes.recolte === 0 && byRes.outils === 0, 'départ : 6 pain/s, rien autre');
  s.quarters.jardins.unlocked = true;
  s.residents[0].jobId = 'semencier'; s.residents[0].jobs.semencier = { level: 1, xp: 0 };
  byRes = productionByResource(s, now);
  assert(byRes.pain === 5 && Math.abs(byRes.recolte - 2.4) < 1e-9, 'un jardinier produit de la récolte, pas du pain');
  const forge = QUARTERS.find(q => q.id === 'forge');
  assert(forge.unlockResource === 'recolte' && forge.resource === 'outils', 'la Forge ouvre avec la récolte et produit des outils');

  // Migration v0.2 -> v0.3 : provisions génériques deviennent du pain.
  const migrated = mergeState(freshState(), { provisions: 4321, inspiration: 7 });
  assert(migrated.resources.pain === 4321 && migrated.resources.recolte === 0, 'migration provisions -> pain sans perte');
  assert(!('provisions' in migrated), 'ancien champ provisions supprimé');

  // Fiches individuelles v0.4 : personnalité, pensée, protagoniste, migration.
  s = freshState();
  assert(s.residents.every(r => r.likes.length >= 2 && r.dislikes.length >= 2 && r.motto),
    'chaque habitant a goûts, dégoûts et devise');
  const thought = residentThought(s, s.residents[0], now);
  assert(typeof thought === 'string' && thought.length > 5, 'pensée du moment générée: ' + thought);
  const hero = chooseEventHero(s, { heroQuarter: 'fournil' }, () => 0);
  assert(JOB_INDEX[hero.jobId].quarter.id === 'fournil', 'protagoniste choisi dans le quartier concerné');
  const oldSave = { residents: [{ id: 'lea', name: 'Léa', jobId: 'petrisseur', jobs: { petrisseur: { level: 4, xp: 0 } } }] };
  const mig = mergeState(freshState(), oldSave);
  assert(mig.residents[0].likes.length >= 2 && mig.residents[0].jobs.petrisseur.level === 4,
    'migration v0.3: personnalité retrouvée, niveaux conservés');
  assert(Array.isArray(mig.residents[0].history) && mig.residents[0].history.length > 0,
    'historique personnel initialisé à la migration');

  // Affinités v0.5 : bonus/malus d'XP par métier.
  s = freshState();
  const lea = s.residents[0], hugo = s.residents[3];
  assert(affinityMultiplier(lea, 'patissier') === 1.5, 'Léa adore la pâtisserie (+50 % XP)');
  assert(affinityMultiplier(lea, 'souffleur') === 0.7, 'Léa déteste souffler à la Forge (−30 % XP)');
  assert(affinityMultiplier(hugo, 'forgeron') === 1.5 && affinityMultiplier(hugo, 'petrisseur') === 0.7,
    'Hugo est fait pour la Forge, pas pour se lever tôt pétrir');
  assert(affinityMultiplier(lea, 'boulanger-inexistant') === 1, 'métier neutre = ×1');
  assert(s.residents.every(r => Object.values(r.affinities).filter(m => m > 1).length === 2 &&
    Object.values(r.affinities).filter(m => m < 1).length === 1),
    'chacun a 2 affinités et 1 aversion');
  const mig2 = mergeState(freshState(), { residents: [{ id: 'hugo', name: 'Hugo', jobId: 'petrisseur', jobs: { petrisseur: { level: 2, xp: 0 } } }] });
  assert(mig2.residents[0].affinities.forgeron === 1.5, 'migration: affinités retrouvées');

  console.log('Tous les tests passent.');
})();`;

eval(code + tests);
