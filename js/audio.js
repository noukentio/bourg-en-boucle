// Musique en stems synthétisés (WebAudio).
//
// Principe : un seul scheduler, un seul tempo, une seule grille d'accords.
// Chaque quartier possède un stem (un gain dédié) ; débloquer le quartier
// monte son gain en fondu. Aucun stem ne démarre ou ne s'arrête séparément,
// donc aucun décalage n'est possible.
//
// Remplacement futur par des stems IA : AUDIO_STEMS décrit chaque piste.
// Passer un stem en {type:'file', url:'audio/fournil.ogg'} suffira à le
// brancher sur le même gain, sans toucher au moteur de jeu.

const AUDIO_STEMS = {
  fournil: { type: 'synth', role: 'percussions et boîte à musique' },
  jardins: { type: 'synth', role: 'arpège de harpe' },
  forge:   { type: 'synth', role: 'basse chaude' },
};

const BPM = 92;
const STEP_SEC = 60 / BPM / 2; // croche
// Progression de 4 mesures : Do - La m - Fa - Sol. root = fondamentale MIDI, tones = degrés.
const PROGRESSION = [
  { root: 48, tones: [0, 4, 7, 12] },
  { root: 45, tones: [0, 3, 7, 12] },
  { root: 41, tones: [0, 4, 7, 12] },
  { root: 43, tones: [0, 4, 7, 12] },
];
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]; // indices dans tones, par croche

const Music = {
  ctx: null, master: null, stemGains: {}, timer: null,
  step: 0, nextStepTime: 0, playing: false, userMuted: false, everStarted: false,

  start() {
    if (this.playing) { this.stop(); return false; }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.95;
      this.master.connect(this.ctx.destination);
      for (const id of Object.keys(AUDIO_STEMS)) {
        const g = this.ctx.createGain();
        g.gain.value = 0;
        g.connect(this.master);
        this.stemGains[id] = g;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.userMuted = false;
    this.everStarted = true;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.schedule(), 25);
    this.playing = true;
    this.refreshGains(true);
    return true;
  },

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.playing = false;
    this.userMuted = true;
  },

  // Stems actuellement audibles (quartier ouvert), pour l'indicateur d'interface.
  activeStems() {
    return Object.keys(AUDIO_STEMS).filter(id => S.quarters[id] && S.quarters[id].unlocked);
  },

  // Le gain de chaque stem suit l'état du quartier, en fondu doux.
  refreshGains(immediate) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const id of Object.keys(AUDIO_STEMS)) {
      const unlocked = S.quarters[id] && S.quarters[id].unlocked;
      const target = unlocked ? 1 : 0;
      const param = this.stemGains[id].gain;
      param.cancelScheduledValues(t);
      if (immediate) param.setValueAtTime(target, t);
      else { param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(target, t + 1.2); }
    }
  },

  schedule() {
    while (this.nextStepTime < this.ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += STEP_SEC;
      this.step = (this.step + 1) % (8 * PROGRESSION.length);
    }
  },

  playStep(step, t) {
    const bar = Math.floor(step / 8);
    const eighth = step % 8;
    const chord = PROGRESSION[bar];

    // Stem Fournil : percussions + boîte à musique. Le motif mélodique est
    // essentiel : percussions seules, le premier stem est inaudible sur
    // haut-parleur de téléphone (retour playtest v0.1.0).
    if (eighth % 4 === 0) this.kick(t, this.stemGains.fournil);
    if (eighth % 2 === 1) this.shaker(t, this.stemGains.fournil);
    if (eighth % 2 === 0) {
      const motif = [3, 2, 1, 2][eighth / 2];
      this.pluck(chord.root + 24 + chord.tones[motif], t, this.stemGains.fournil, 0.22);
    }

    // Stem Jardins : arpège de harpe sur les degrés de l'accord.
    const arpMidi = chord.root + 24 + chord.tones[ARP_PATTERN[eighth]];
    this.pluck(arpMidi, t, this.stemGains.jardins, 0.16);

    // Stem Forge : basse chaude, fondamentale et quinte.
    if (eighth === 0 || eighth === 3 || eighth === 6) {
      const bassMidi = chord.root - 12 + (eighth === 6 ? 7 : 0);
      this.bass(bassMidi, t, this.stemGains.forge);
    }
  },

  freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); },

  kick(t, dest) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(dest);
    osc.start(t); osc.stop(t + 0.18);
  },

  shaker(t, dest) {
    const len = Math.floor(this.ctx.sampleRate * 0.05);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 6000;
    const g = this.ctx.createGain();
    g.gain.value = 0.14;
    src.connect(filter).connect(g).connect(dest);
    src.start(t);
  },

  pluck(midi, t, dest, volume) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = this.freq(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g).connect(dest);
    osc.start(t); osc.stop(t + 0.6);
  },

  bass(midi, t, dest) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = this.freq(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_SEC * 2.6);
    osc.connect(g).connect(dest);
    osc.start(t); osc.stop(t + STEP_SEC * 2.8);
  },

  // Petit son de cloche quand le joueur clique, dans la tonalité du morceau.
  bell() {
    if (!this.ctx || !this.playing) return;
    this.pluck(72 + [0, 4, 7, 12][Math.floor(Math.random() * 4)], this.ctx.currentTime, this.master, 0.12);
  },
};
