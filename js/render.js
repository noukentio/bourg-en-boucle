// Tout l'affichage. Rendu défensif (leçon Idle Mart) : les panneaux ne sont
// reconstruits que si leur signature visible change, sinon les boutons
// seraient recréés sous le doigt et les clics se perdraient.

const $ = id => document.getElementById(id);
const BUILDING_X = { fournil: 16, jardins: 50, forge: 84 };
const HOUSE_LOOK = {
  fournil: { roof: '#b5542c', walls: '#fff0d0' },
  jardins: { roof: '#3f7d4e', walls: '#eaf6dc' },
  forge:   { roof: '#5a4a42', walls: '#e8ded2' },
};
let panelSig = '';
let eventSig = '';
let journalSig = '';

function initScene() {
  const layer = $('residents-layer');
  layer.innerHTML = '';
  for (const r of S.residents) {
    const el = document.createElement('button');
    el.className = 'resident';
    el.id = 'resident-' + r.id;
    el.type = 'button';
    el.setAttribute('aria-label', r.name);
    el.innerHTML = `<span class="bubble"></span><span class="person"><span class="head">🙂</span><span class="torso" style="background:${r.color}"></span></span><span class="rname">${r.name}</span>`;
    el.addEventListener('click', () => selectResident(r.id, true));
    layer.appendChild(el);
  }
}

function renderScene(now) {
  const scene = $('scene');
  scene.classList.toggle('night', isNight(S));
  const sun = $('sun');
  sun.textContent = isNight(S) ? '🌙' : '☀️';
  sun.style.left = (4 + S.dayTime * 88) + '%';
  const hour = Math.floor(S.dayTime * 24);
  $('clock').textContent = `${isNight(S) ? '🌙' : '☀️'} ${String(hour).padStart(2, '0')} h — ${isNight(S) ? 'le village rêve, la production continue' : 'le village s’active'}`;

  for (const q of QUARTERS) {
    const el = $('building-' + q.id);
    const st = S.quarters[q.id];
    el.classList.toggle('locked', !st.unlocked);
    const look = HOUSE_LOOK[q.id] || {};
    el.innerHTML = `<div class="house" style="--roof:${look.roof};--walls:${look.walls}">
      <div class="roof"></div><div class="walls"></div>
      <div class="window l"></div><div class="window r"></div><div class="door"></div>
      <div class="sign">${st.unlocked ? q.emoji : '🚧'}</div></div>
      <span class="bname">${q.building}${st.unlocked ? ' niv. ' + st.level : ' — à ouvrir'}</span>`;
  }

  for (const r of S.residents) {
    const el = $('resident-' + r.id);
    if (!el) continue;
    el.style.left = r.x + '%';
    el.style.top = r.y + '%';
    el.classList.toggle('selected', r.id === S.selectedResidentId);
    const bubble = el.querySelector('.bubble');
    const show = r.bubble && now < r.bubbleUntil;
    bubble.textContent = show ? r.bubble : '';
    bubble.classList.toggle('show', !!show);
  }
}

function renderResources(now) {
  const rates = productionByResource(S, now);
  for (const id of Object.keys(RESOURCES)) {
    $('res-' + id).textContent = fmt(S.resources[id]);
    $('rate-' + id).textContent = rates[id] > 0 ? '+' + fmt(rates[id]) + '/s' : '';
  }
  for (const q of QUARTERS) {
    const stock = $('stock-' + q.id);
    if (stock) stock.textContent = fmt(S.resources[q.resource]);
  }
  $('res-inspiration').textContent = fmt(S.inspiration);
  $('res-boost').textContent = now < S.boostUntil
    ? '🔥 ×' + BOOST_MULT + ' encore ' + Math.ceil((S.boostUntil - now) / 1000) + ' s' : '';
  $('res-savoir').textContent = '×' + savoirMult(S).toFixed(2).replace('.', ',');
  $('res-savoir-detail').textContent = totalSavoirLevels(S) + ' niveau(x) permanent(s), +' +
    Math.round((savoirMult(S) - 1) * 100) + ' % réel';
  $('boost-btn').disabled = S.inspiration < BOOST_COST || now < S.boostUntil;
  document.querySelectorAll('.stem-chip').forEach(chip => {
    const on = !!(S.quarters[chip.dataset.stem] && S.quarters[chip.dataset.stem].unlocked);
    chip.classList.toggle('on', on);
    chip.classList.toggle('playing', on && Music.playing);
  });
}

function quartersHTML() {
  return QUARTERS.map(q => {
    const st = S.quarters[q.id];
    if (!st.unlocked) {
      return `<div class="quarter"><h3>${q.emoji} ${q.name} — ${q.building}</h3>
        <p>${q.desc}</p>
        <p>Stem : <span class="stem-off">${q.stemIcon} ${q.stem} (silencieux)</span></p>
        <button class="action" data-action="unlock" data-id="${q.id}">Ouvrir pour ${fmt(q.unlockCost)} ${RESOURCES[q.unlockResource].icon} ${RESOURCES[q.unlockResource].name.toLowerCase()}</button></div>`;
    }
    const workers = S.residents.filter(r => JOB_INDEX[r.jobId].quarter.id === q.id).length;
    return `<div class="quarter"><h3>${q.emoji} ${q.name} — ${q.building} niv. ${st.level}</h3>
      <p>${q.desc}</p>
      <p>Stem : <span class="stem-on">${q.stemIcon} ${q.stem} (dans le morceau)</span> · ${workers} habitant(s) au travail</p>
      <p>Stock : <strong id="stock-${q.id}">${fmt(S.resources[q.resource])}</strong> ${RESOURCES[q.resource].icon} ${RESOURCES[q.resource].name.toLowerCase()}</p>
      <button class="action" data-action="upgrade" data-id="${q.id}">Améliorer (+25 % ici) — ${fmt(buildingUpgradeCost(S, q.id))} ${RESOURCES[q.resource].icon}</button></div>`;
  }).join('');
}

function residentDetailHTML() {
  const r = S.residents.find(x => x.id === S.selectedResidentId) || S.residents[0];
  const info = JOB_INDEX[r.jobId];
  const job = residentJob(r);
  const needed = xpNeeded(job.level);
  const pct = job.level >= MAX_JOB_LEVEL ? 100 : Math.min(100, job.xp / needed * 100);
  const friend = S.residents.find(x => x.id === r.friendId);
  const known = Object.entries(r.jobs)
    .map(([id, j]) => `${JOB_INDEX[id].job.name} niv. ${j.level}${j.level >= MAX_JOB_LEVEL ? ' 🏆 Légende' : ''}`)
    .join(' · ');
  const jobButtons = QUARTERS.map(q => {
    if (!S.quarters[q.id].unlocked) return '';
    const btns = q.jobs.map(j => {
      const unlocked = jobUnlocked(S, r, j.id);
      const lvl = r.jobs[j.id] ? ' niv. ' + r.jobs[j.id].level : '';
      const mult = affinityMultiplier(r, j.id);
      const mark = mult > 1 ? ` ♥ ${affinityLabel(mult)}` : mult < 1 ? ` 💔 ${affinityLabel(mult)}` : '';
      const title = unlocked
        ? (mult !== 1 ? `Affinité : ${affinityLabel(mult)} pour ${r.name}` : '')
        : `Requiert le niveau ${JOB_UNLOCK_LEVEL} dans le métier précédent`;
      return `<button class="job${j.id === r.jobId ? ' current' : ''}" data-action="job" data-id="${j.id}" ${unlocked ? '' : 'disabled'} title="${title}">${j.name}${lvl}${mark}${unlocked ? '' : ' 🔒'}</button>`;
    }).join('');
    return `<div><strong>${q.emoji} ${q.name}</strong><br>${btns}</div>`;
  }).join('');
  const affinityChips = Object.entries(r.affinities || {})
    .sort((a, b) => b[1] - a[1])
    .map(([jobId, mult]) => `<span class="taste ${mult > 1 ? 'like' : 'dislike'}">${mult > 1 ? '♥' : '💔'} ${JOB_INDEX[jobId].job.name} · ${affinityLabel(mult)}</span>`)
    .join('');
  const history = (r.history || []).slice(0, 8).map(h =>
    `<li><span class="hist-icon">${h.icon}</span> ${h.text}</li>`).join('');
  return `<div class="fiche">
    <div class="fiche-head">
      <span class="fiche-portrait" style="background:${r.color}">🙂</span>
      <div>
        <h3>${r.name} <small class="muted">· ${r.trait}</small></h3>
        <p class="motto">« ${r.motto || ''} »</p>
        <p class="muted">Désir : ${r.desire}.${friend ? ` Proche de <strong>${friend.name}</strong>.` : ''}</p>
      </div>
    </div>
    <div class="thought">💭 <em id="resident-thought">${residentThought(S, r, Date.now())}</em></div>
    <div class="tastes">
      <div><h4>💚 Aime</h4>${(r.likes || []).map(x => `<span class="taste like">${x}</span>`).join('')}</div>
      <div><h4>💔 N'aime pas</h4>${(r.dislikes || []).map(x => `<span class="taste dislike">${x}</span>`).join('')}</div>
    </div>
    <h4>🎯 Affinités de métier</h4>
    <div>${affinityChips || '<span class="muted">Aucune affinité particulière.</span>'}</div>
    <p style="margin:8px 0 4px">Métier actuel : <strong>${info.job.name}</strong> (${info.quarter.name}) niveau ${job.level}
    ${affinityMultiplier(r, r.jobId) !== 1 ? `(${affinityLabel(affinityMultiplier(r, r.jobId))}) ` : ''}— produit ${fmt(residentProduction(S, r, Date.now()))} ${RESOURCES[info.quarter.resource].icon} ${RESOURCES[info.quarter.resource].name.toLowerCase()}/s</p>
    <div class="progress"><i id="xp-bar" style="width:${pct}%"></i></div>
    <p class="muted" style="margin:2px 0" id="xp-text">${job.level >= MAX_JOB_LEVEL ? 'Niveau maximum : Légende du village 🏆' : `XP ${Math.floor(job.xp)} / ${needed} vers le niveau ${job.level + 1}`}</p>
    <p style="margin:6px 0"><strong>Savoir-faire permanent :</strong> ${known}</p>
    <h4>📜 Son histoire au village</h4>
    <ul class="history">${history || '<li>Rien encore. Tout commence.</li>'}</ul>
    <p class="muted">Changer de métier ne fait rien perdre : chaque niveau reste acquis pour toujours (+2 % global par niveau).</p>
    ${jobButtons}
  </div>`;
}

function milestonesHTML() {
  const claimable = claimableMilestones(S);
  const rows = MILESTONES.map(m => {
    const claimed = S.milestonesClaimed.includes(m);
    const ready = claimable.includes(m);
    return `<div class="milestone"><span>${claimed ? '✅' : ready ? '🎁' : '⏳'} ${fmt(m)} de valeur produite au total — bonus ×2 permanent</span>
      ${ready ? `<button class="action" data-action="milestone" data-id="${m}">Réclamer ×2</button>` : ''}</div>`;
  }).join('');
  return rows + `<p class="muted">Multiplicateur de paliers actuel : ×${milestoneMult(S)} (valeur réelle).</p>`;
}

function goalsHTML() {
  return GOALS.map(g => {
    const done = S.goalsClaimed.includes(g.id);
    return `<div class="goal${done ? ' done' : ''}"><span>${done ? '📖' : '○'} ${g.label}</span><span>+${g.reward} ✨</span></div>`;
  }).join('');
}

function renderPanels() {
  const sig = JSON.stringify([
    S.quarters, S.selectedResidentId,
    S.residents.map(r => [r.jobId, Object.entries(r.jobs).map(([id, j]) => id + ':' + j.level).join(',')]),
    S.milestonesClaimed, S.goalsClaimed,
    claimableMilestones(S),
    (S.residents.find(r => r.id === S.selectedResidentId) || {}).history,
    Math.floor(Date.now() / 30000),
  ]);
  if (sig !== panelSig) {
    panelSig = sig;
    $('quarters').innerHTML = quartersHTML();
    $('resident-list').innerHTML = S.residents.map(r =>
      `<button class="chip${r.id === S.selectedResidentId ? ' selected' : ''}" data-action="select" data-id="${r.id}">${r.name} · ${JOB_INDEX[r.jobId].job.name} ${residentJob(r).level}</button>`).join('');
    $('resident-detail').innerHTML = residentDetailHTML();
    $('milestones').innerHTML = milestonesHTML();
    $('goals').innerHTML = goalsHTML();
  }
  // États dépendant des stocks : mis à jour sans reconstruire les boutons.
  document.querySelectorAll('[data-action="unlock"]').forEach(b => {
    const q = QUARTERS.find(x => x.id === b.dataset.id);
    b.disabled = S.resources[q.unlockResource] < q.unlockCost;
  });
  document.querySelectorAll('[data-action="upgrade"]').forEach(b => {
    const q = QUARTERS.find(x => x.id === b.dataset.id);
    b.disabled = S.resources[q.resource] < buildingUpgradeCost(S, b.dataset.id);
  });
  // Barre d'XP du résident sélectionné, en place.
  const r = S.residents.find(x => x.id === S.selectedResidentId);
  if (r) {
    const job = residentJob(r);
    const bar = $('xp-bar'), text = $('xp-text');
    if (bar && job.level < MAX_JOB_LEVEL) {
      bar.style.width = Math.min(100, job.xp / xpNeeded(job.level) * 100) + '%';
      if (text) text.textContent = `XP ${Math.floor(job.xp)} / ${xpNeeded(job.level)} vers le niveau ${job.level + 1}`;
    }
  }
}

function renderEvent() {
  const card = $('event-card');
  const sig = S.event ? S.event.id : '';
  if (sig === eventSig) return;
  eventSig = sig;
  if (!S.event) { card.classList.add('hidden'); card.innerHTML = ''; return; }
  const ev = EVENTS.find(e => e.id === S.event.id);
  const hero = S.residents.find(r => r.id === S.event.residentId);
  card.classList.remove('hidden');
  card.innerHTML = `<h2>${ev.title}</h2>${hero ? `<p class="muted">🎭 ${hero.name} est au cœur de l'affaire.</p>` : ''}<p>${ev.text}</p><div class="choices">` +
    ev.choices.map((c, i) => `<button class="action" data-action="event" data-id="${i}">${c.label}</button>`).join('') +
    '</div>';
}

function renderJournal() {
  const card = $('journal-card');
  const sig = (S.showJournal ? '1' : '0') + S.journal.join('|');
  if (sig === journalSig) return;
  journalSig = sig;
  if (!S.showJournal || S.journal.length === 0) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  card.innerHTML = '<h2 style="margin-top:0">📖 Journal du village</h2>' +
    S.journal.slice(0, 5).map(l => `<p style="margin:4px 0">${l}</p>`).join('') +
    '<button class="action" data-action="close-journal">Fermer le journal</button>';
}

function floatText(text) {
  const scene = $('scene');
  const el = document.createElement('div');
  el.className = 'float';
  el.textContent = text;
  el.style.left = (46 + Math.random() * 8) + '%';
  el.style.bottom = '110px';
  scene.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function renderAll(now) {
  renderResources(now);
  renderScene(now);
  renderPanels();
  renderEvent();
  renderJournal();
}
