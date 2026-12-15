// Démarrage, boucle de jeu, vie autonome des habitants (visuelle),
// événements, sauvegarde périodique.

const HOME_X = [8, 24, 40, 60, 76, 92];

function updateResidents(dt, now) {
  S.residents.forEach((r, i) => {
    r.thinkIn -= dt;
    if (r.thinkIn <= 0) {
      r.thinkIn = 3 + Math.random() * 5;
      const roll = Math.random();
      if (isNight(S) && roll < 0.65) {
        r.tx = HOME_X[i]; r.ty = 82; // rentre dormir (la production continue)
      } else if (roll < 0.72) {
        const qid = JOB_INDEX[r.jobId].quarter.id;
        r.tx = BUILDING_X[qid] + (Math.random() * 10 - 5); r.ty = 62 + Math.random() * 8;
      } else {
        r.tx = 12 + Math.random() * 76; r.ty = 66 + Math.random() * 16; // flâne sur la place
      }
      if (Math.random() < 0.22 && now >= r.bubbleUntil) {
        r.bubble = PHRASES[Math.floor(Math.random() * PHRASES.length)];
        r.bubbleUntil = now + 2400;
      }
    }
    const speed = 7 * dt; // % de scène par seconde
    const dx = r.tx - r.x, dy = r.ty - r.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.4) {
      r.x += dx / dist * Math.min(speed, dist);
      r.y += dy / dist * Math.min(speed, dist);
    }
  });
}

function maybeSpawnEvent(dt) {
  if (S.event) return;
  S.nextEventIn -= dt;
  if (S.nextEventIn > 0) return;
  const pool = EVENTS.filter(e => e.id !== S.lastEventId);
  const ev = pool[Math.floor(Math.random() * pool.length)];
  S.event = { id: ev.id, residentId: chooseEventHero(S, ev).id };
}

let lastTick = Date.now();
function tick() {
  const now = Date.now();
  const dt = Math.min(2, (now - lastTick) / 1000); // borne anti-onglet en arrière-plan
  lastTick = now;

  const rates = productionByResource(S, now);
  for (const [id, rate] of Object.entries(rates)) {
    S.resources[id] += rate * dt;
    S.totalProduced += rate * dt * RESOURCES[id].value;
  }
  for (const r of S.residents) gainXp(r, XP_PER_SEC * dt);
  S.dayTime = (S.dayTime + dt / DAY_LENGTH_SEC) % 1;

  updateResidents(dt, now);
  maybeSpawnEvent(dt);
  checkGoals();
  renderAll(now);
}

function bindUI() {
  $('bell').addEventListener('click', clickBell);
  $('music-btn').addEventListener('click', toggleMusic);
  $('boost-btn').addEventListener('click', activateBoost);
  $('reset-btn').addEventListener('click', resetVillage);
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const { action, id } = btn.dataset;
    if (action === 'unlock') unlockQuarter(id);
    else if (action === 'upgrade') upgradeBuilding(id);
    else if (action === 'select') selectResident(id);
    else if (action === 'job') changeJob(id);
    else if (action === 'milestone') claimMilestone(id);
    else if (action === 'event') resolveEvent(id);
    else if (action === 'close-journal') { S.showJournal = false; renderAll(Date.now()); }
  });
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.tab-panel').forEach(panel =>
        panel.classList.toggle('hidden', panel.id !== 'panel-' + tab.dataset.tab));
    });
  });
  window.addEventListener('beforeunload', saveGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
}

loadSave();
applyOfflineGains(); // une seule fois, au démarrage
initScene();
bindUI();
renderAll(Date.now());
setInterval(tick, TICK_MS);
setInterval(saveGame, SAVE_EVERY_MS);
