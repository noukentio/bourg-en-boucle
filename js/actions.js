// Actions du joueur : modifient S, puis sauvegarde + rendu.

function addHistory(r, icon, text) {
  if (!r.history) r.history = [];
  r.history = [{ icon, text, at: Date.now() }].concat(r.history).slice(0, 30);
}

function addJournal(line) {
  S.journal = [line].concat(S.journal).slice(0, 12);
  S.showJournal = true;
}

function updateMusicUI() {
  const btn = $('music-btn'), status = $('music-status');
  if (Music.playing) {
    btn.textContent = '🔇 Couper la musique';
    const names = Music.activeStems().map(id => AUDIO_STEMS[id].role).join(' + ');
    status.textContent = '♪ En train de jouer : ' + names + '. Ouvre un quartier pour ajouter un stem.';
  } else {
    btn.textContent = '🎵 Écouter le village';
    status.textContent = Music.everStarted
      ? 'Musique coupée. La cloche ou ce bouton la relance.'
      : 'La musique démarre au premier clic sur la cloche, ou ici.';
  }
}

function clickBell() {
  if (!Music.playing && !Music.userMuted) { Music.start(); updateMusicUI(); }
  const now = Date.now();
  const rates = productionByResource(S, now);
  const parts = [];
  for (const [id, rate] of Object.entries(rates)) {
    if (rate <= 0) continue;
    const gain = Math.max(1, rate * CLICK_PROVISION_SHARE);
    S.resources[id] += gain;
    S.totalProduced += gain * RESOURCES[id].value;
    parts.push('+' + fmt(gain) + ' ' + RESOURCES[id].icon);
  }
  S.inspiration += CLICK_INSPIRATION;
  S.stats.clicks++;
  Music.bell();
  floatText(parts.join('  ') + '  +1 ✨');
  renderAll(now);
}

function toggleMusic() {
  Music.start();
  updateMusicUI();
}

function activateBoost() {
  if (S.inspiration < BOOST_COST) return;
  S.inspiration -= BOOST_COST;
  S.boostUntil = Date.now() + BOOST_SEC * 1000;
  saveGame(); renderAll(Date.now());
}

function unlockQuarter(id) {
  const q = QUARTERS.find(x => x.id === id);
  if (!q || S.quarters[id].unlocked || S.resources[q.unlockResource] < q.unlockCost) return;
  S.resources[q.unlockResource] -= q.unlockCost;
  S.quarters[id].unlocked = true;
  Music.refreshGains(false); // le nouveau stem entre en fondu dans le morceau
  addJournal(`🎉 ${q.name} ouvre ses portes ! Le stem « ${q.stem} » rejoint la musique du village.`);
  updateMusicUI();
  checkGoals();
  saveGame(); renderAll(Date.now());
}

function upgradeBuilding(id) {
  const cost = buildingUpgradeCost(S, id);
  const res = QUARTERS.find(x => x.id === id).resource;
  if (!S.quarters[id].unlocked || S.resources[res] < cost) return;
  S.resources[res] -= cost;
  S.quarters[id].level++;
  saveGame(); renderAll(Date.now());
}

function selectResident(id, showSheet) {
  S.selectedResidentId = id;
  if (showSheet) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'habitants'));
    document.querySelectorAll('.tab-panel').forEach(panel =>
      panel.classList.toggle('hidden', panel.id !== 'panel-habitants'));
  }
  renderAll(Date.now());
}

function changeJob(jobId) {
  const r = S.residents.find(x => x.id === S.selectedResidentId);
  if (!r || r.jobId === jobId || !jobUnlocked(S, r, jobId)) return;
  if (!r.jobs[jobId]) r.jobs[jobId] = { level: 1, xp: 0 };
  const oldJob = JOB_INDEX[r.jobId].job.name;
  r.jobId = jobId;
  S.stats.jobChanges++;
  addHistory(r, '🔄', `${r.name} quitte le métier de ${oldJob} pour devenir ${JOB_INDEX[jobId].job.name}. Son Savoir-faire le suit.`);
  r.bubble = 'Nouveau métier : ' + JOB_INDEX[jobId].job.name + ' !';
  r.bubbleUntil = Date.now() + 2600;
  checkGoals();
  saveGame(); renderAll(Date.now());
}

function claimMilestone(m) {
  m = Number(m);
  if (!claimableMilestones(S).includes(m)) return;
  S.milestonesClaimed.push(m);
  addJournal(`🎁 Palier ${fmt(m)} de valeur produite réclamé : production ×2 pour toujours (multiplicateur de paliers : ×${milestoneMult(S)}).`);
  saveGame(); renderAll(Date.now());
}

function applyEventEffect(effect) {
  const now = Date.now();
  if (effect.resources) {
    for (const [id, amount] of Object.entries(effect.resources)) {
      S.resources[id] += amount;
      S.totalProduced += amount * RESOURCES[id].value;
    }
  }
  if (effect.productionMinutes) {
    const rates = productionByResource(S, now);
    for (const [id, rate] of Object.entries(rates)) {
      const gain = rate * effect.productionMinutes * 60;
      S.resources[id] += gain;
      S.totalProduced += gain * RESOURCES[id].value;
    }
  }
  if (effect.inspiration) S.inspiration += effect.inspiration;
  if (effect.xpAll) for (const r of S.residents) gainXp(r, effect.xpAll);
  if (effect.boostSec) S.boostUntil = Math.max(S.boostUntil, now + effect.boostSec * 1000);
}

function resolveEvent(choiceIndex) {
  if (!S.event) return;
  const ev = EVENTS.find(e => e.id === S.event.id);
  const choice = ev.choices[Number(choiceIndex)];
  if (!choice) return;
  applyEventEffect(choice.effect);
  S.stats.eventsResolved++;
  const hero = S.residents.find(r => r.id === S.event.residentId);
  if (hero) addHistory(hero, '🎭', `${ev.title.replace(/^\S+ /, '')} : ${hero.name} a choisi « ${choice.label} ».`);
  S.lastEventId = ev.id;
  S.event = null;
  S.nextEventIn = EVENT_MIN_SEC + Math.random() * (EVENT_MAX_SEC - EVENT_MIN_SEC);
  addJournal(ev.title + ' — ' + choice.result);
  checkGoals();
  saveGame(); renderAll(Date.now());
}

function gainXp(r, amount) {
  const job = r.jobs[r.jobId];
  if (!job || job.level >= MAX_JOB_LEVEL) return;
  job.xp += amount * affinityMultiplier(r, r.jobId);
  while (job.level < MAX_JOB_LEVEL && job.xp >= xpNeeded(job.level)) {
    job.xp -= xpNeeded(job.level);
    job.level++;
    r.bubble = job.level >= MAX_JOB_LEVEL
      ? '🏆 Légende du village !'
      : `${JOB_INDEX[r.jobId].job.name} niveau ${job.level} !`;
    r.bubbleUntil = Date.now() + 3000;
    addHistory(r, job.level >= MAX_JOB_LEVEL ? '🏆' : '⭐',
      `${r.name} atteint le niveau ${job.level} de ${JOB_INDEX[r.jobId].job.name}.`);
    if (job.level >= MAX_JOB_LEVEL)
      addJournal(`🏆 ${r.name} devient une Légende : ${JOB_INDEX[r.jobId].job.name} niveau ${MAX_JOB_LEVEL}. Une statue prend place sur la place du village.`);
  }
}

function checkGoals() {
  for (const g of GOALS) {
    if (!S.goalsClaimed.includes(g.id) && g.test(S)) {
      S.goalsClaimed.push(g.id);
      S.inspiration += g.reward;
      addJournal(`📖 Souvenir de la Chronique : « ${g.label} » (+${g.reward} ✨)`);
    }
  }
}

function resetVillage() {
  if (!confirm('Recommencer Bourg-en-Boucle depuis zéro ? La sauvegarde actuelle sera effacée.')) return;
  localStorage.removeItem(SAVE_KEY);
  S = freshState();
  panelSig = ''; eventSig = ''; journalSig = '';
  initScene();
  Music.refreshGains(false);
  saveGame(); renderAll(Date.now());
}
