/**
 * Ludo Shift — sons synthétisés (Web Audio), effets mèmes algériens classés (Famille / Entre potes) et vibrations.
 */

export const MEME_CATALOG = Object.freeze([
  // Famille (sans insultes)
  Object.freeze({ id: 'marhba', label: 'مرحبا بيك (Marhba bik)', category: 'clean' }),
  Object.freeze({ id: 'salam', label: 'السلام عليكم بعدا هي لولة', category: 'clean' }),
  Object.freeze({ id: 'salam_khoya', label: 'Salam les khoya', category: 'clean' }),
  Object.freeze({ id: 'okhroj', label: 'اخرج اخرج ! (Sortie)', category: 'clean' }),
  Object.freeze({ id: 'qiw', label: 'قيو ! (9iw !)', category: 'clean' }),
  Object.freeze({ id: 'cheh', label: 'CHEH !', category: 'spicy' }),
  Object.freeze({ id: 'dhk', label: 'اضحك اضحك هههه', category: 'clean' }),
  Object.freeze({ id: 'dz_rigole', label: 'Rire DZ', category: 'clean' }),
  Object.freeze({ id: 'chakdir', label: 'شاكدير شاكدير ؟!', category: 'clean' }),
  Object.freeze({ id: 'malou', label: 'هذا مالو هذا ؟!', category: 'clean' }),
  Object.freeze({ id: 'arrete_mentir', label: 'Arrête de mentir !', category: 'spicy' }),
  Object.freeze({ id: 'shbik', label: 'شبيك ؟ (Chbik)', category: 'spicy' }),
  Object.freeze({ id: 'ahrob_tahar', label: 'أهرب أطاهر !', category: 'clean' }),
  Object.freeze({ id: 'samir', label: 'يا سامير يهديك ربي', category: 'clean' }),
  Object.freeze({ id: 'ayayay', label: 'اياياي ! (Ayayay)', category: 'clean' }),
  Object.freeze({ id: 'shkoun_dakhalni', label: 'تا شكون دخلني لهاد لقروب', category: 'spicy' }),
  Object.freeze({ id: 'jeddi', label: 'جدي جدي جدييي', category: 'clean' }),
  Object.freeze({ id: 'zaghrouta', label: 'زغروطة (Youyou 1)', category: 'clean' }),
  Object.freeze({ id: 'youyou', label: 'زغروطة (Youyou 2)', category: 'clean' }),
  // Entre potes (argot / trash / insultes)
  Object.freeze({ id: 'l3ab', label: 'L3ab li bih', category: 'spicy' }),
  Object.freeze({ id: 'darba_zit', label: 'الضربة المغمسة في الزيت', category: 'spicy' }),
  Object.freeze({ id: 'qabda_bo3bo3', label: 'استخدم قبضة البعبع', category: 'spicy' }),
  Object.freeze({ id: 'dj_rafik', label: 'DJ Rafik', category: 'spicy' }),
  Object.freeze({ id: 'khouya_moussa', label: 'Khouya Moussa', category: 'spicy' }),
  Object.freeze({ id: 'la3nat_amoun', label: 'لعنة آمون عليكم', category: 'spicy' }),
]);

export const MEME_META = Object.freeze(Object.fromEntries(MEME_CATALOG.map((m) => [m.id, m])));
export const MEME_FILES = Object.freeze(MEME_CATALOG.map((m) => m.id));

export const MEME_BANKS = Object.freeze({
  start: Object.freeze({ clips: ['marhba', 'salam', 'salam_khoya', 'dj_rafik'], gain: 0.9, maxDur: 2.3, priority: 1 }),
  exit: Object.freeze({ clips: ['okhroj', 'l3ab', 'khouya_moussa'], gain: 0.92, maxDur: 2.1, priority: 1 }),
  capture: Object.freeze({ clips: ['qiw', 'cheh', 'dhk', 'dz_rigole', 'darba_zit', 'qabda_bo3bo3'], gain: 1.0, maxDur: 2.5, priority: 3 }),
  block: Object.freeze({ clips: ['chakdir', 'malou', 'arrete_mentir'], gain: 0.95, maxDur: 2.2, priority: 2 }),
  shield: Object.freeze({ clips: ['chakdir', 'arrete_mentir', 'la3nat_amoun', 'khouya_moussa'], gain: 0.88, maxDur: 2.2, priority: 1 }),
  boost: Object.freeze({ clips: ['ahrob_tahar', 'dj_rafik'], gain: 0.94, maxDur: 2.3, priority: 2 }),
  reroll: Object.freeze({ clips: ['shbik', 'jeddi'], gain: 0.9, maxDur: 2.1, priority: 1 }),
  six: Object.freeze({ clips: ['dhk', 'dz_rigole', 'l3ab', 'dj_rafik'], gain: 0.88, maxDur: 2.0, priority: 1 }),
  stuck: Object.freeze({ clips: ['shbik', 'shkoun_dakhalni', 'jeddi', 'arrete_mentir'], gain: 0.86, maxDur: 2.1, priority: 1 }),
  forfeit: Object.freeze({ clips: ['samir', 'shkoun_dakhalni', 'la3nat_amoun'], gain: 0.96, maxDur: 2.5, priority: 2 }),
  finish: Object.freeze({ clips: ['zaghrouta', 'youyou'], gain: 0.88, maxDur: 1.7, priority: 2 }),
  win: Object.freeze({ clips: ['zaghrouta', 'youyou'], gain: 1.0, maxDur: 3.45, priority: 4 }),
  lose: Object.freeze({ clips: ['ayayay', 'samir', 'shkoun_dakhalni'], gain: 0.95, maxDur: 2.4, priority: 3 }),
  energy: Object.freeze({ clips: ['dhk', 'marhba', 'chakdir'], gain: 0.66, maxDur: 1.8, priority: 1 }),
  bonus: Object.freeze({ clips: ['salam', 'qiw', 'dz_rigole'], gain: 0.66, maxDur: 1.8, priority: 1 }),
});

export const AUDIO_EVENTS = Object.freeze([
  ['start', 'Début de partie'], ['exit', 'Sortie du nid'], ['capture', 'Capture'],
  ['block', 'Blocage'], ['shield', 'Bouclier'], ['boost', 'Boost'],
  ['reroll', 'Relance'], ['six', 'Un six'], ['stuck', 'Tour bloqué'],
  ['forfeit', 'Tour perdu'], ['finish', 'Pion arrivé'], ['energy', 'Énergie gagnée'], ['bonus', 'Lancer bonus'],
  ['win', 'Victoire'], ['lose', 'Défaite'],
]);

export class AudioFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.memeBus = null;
    this.musicBus = null;
    this.sfxOn = true;
    this.memeMode = 'clean'; // 'off' | 'clean' (sans insultes) | 'spicy' (avec insultes)
    this.memesOn = true;
    this.disabledMemes = new Set();
    this.musicOn = false;
    this.hapticsOn = true;
    this._musicTimer = null;
    this._nextBar = 0;
    this._bar = 0;
    this._lastDieHaptic = 0;
    this._memeBuffers = new Map();
    this._memeLoading = new Map();
    this._memePreloaded = false;
    this._activeMeme = null;
    this._activeHtmlAudio = null;
    this._lastMemePick = new Map();
    this._customKills = new Map();
    this._customKillBuffers = new Map();
    this.eventSounds = {};
    this._customEventBuffers = new Map();
    this.customEventClips = {};
  }

  /** Crée (ou réveille) le contexte — à appeler sur un geste utilisateur. */
  ensure() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.44;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxOn ? 1 : 0;
      this.sfxBus.connect(this.master);
      this.memeBus = this.ctx.createGain();
      this.memeBus.gain.value = this.memesOn ? 0.72 : 0;
      this.memeBus.connect(this.sfxBus);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 0.16 : 0;
      this.musicBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this._memePreloaded && this.memesOn) {
      this._memePreloaded = true;
      this.preloadMemes();
    }
    return this.ctx;
  }

  setSfx(on) {
    this.sfxOn = on;
    if (this.sfxBus) this.sfxBus.gain.value = on ? 1 : 0;
    if (!on) this._stopActiveMeme();
  }

  setMemeMode(mode) {
    const valid = mode === 'off' || mode === 'clean' || mode === 'spicy' ? mode : 'clean';
    this.memeMode = valid;
    this.memesOn = valid !== 'off';
    if (this.memeBus) this.memeBus.gain.value = this.memesOn ? 0.72 : 0;
    if (!this.memesOn) this._stopActiveMeme();
    else if (this.ctx && !this._memePreloaded) {
      this._memePreloaded = true;
      this.preloadMemes();
    }
  }

  setMemes(on) {
    this.setMemeMode(on ? (this.memeMode === 'spicy' ? 'spicy' : 'clean') : 'off');
  }

  setDisabledMemes(list) {
    this.disabledMemes = new Set(Array.isArray(list) ? list : []);
  }

  isMemeAllowed(id) {
    if (!this.memesOn || this.memeMode === 'off') return false;
    const meta = MEME_META[id];
    if (!meta) return false;
    if (this.disabledMemes.has(id)) return false;
    if (this.memeMode === 'clean' && meta.category !== 'clean') return false;
    return true;
  }

  getAllowedClips(eventName) {
    const bank = MEME_BANKS[eventName];
    if (!bank) return [];
    return bank.clips.filter((id) => this.isMemeAllowed(id));
  }

  previewMeme(id) {
    if (!this.sfxOn || !this.isMemeAllowed(id)) return false;
    if (!this.ensure()) return false;
    this._loadMeme(id).then((buf) => {
      if (!buf || !this.ctx || !this.sfxOn) return;
      this._stopActiveMeme();
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const dur = Math.min(buf.duration, 2.8);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.95, t + 0.015);
      g.gain.setValueAtTime(0.95, Math.max(t + 0.02, t + dur - 0.14));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(g).connect(this.sfxBus);
      const token = { priority: 5, untilMs: performance.now() + dur * 900, src, gain: g };
      this._activeMeme = token;
      src.onended = () => {
        if (this._activeMeme === token) this._activeMeme = null;
      };
      src.start(t);
      src.stop(t + dur + 0.02);
    });
    return true;
  }

  preloadMemes() {
    if (!this.ctx || typeof fetch !== 'function') return;
    for (const id of MEME_FILES) {
      this._loadMeme(id).catch(() => {});
    }
  }

  _loadMeme(id) {
    if (this._memeBuffers.has(id)) return Promise.resolve(this._memeBuffers.get(id));
    if (this._memeLoading.has(id)) return this._memeLoading.get(id);
    if (!this.ctx || typeof fetch !== 'function') return Promise.resolve(null);
    const p = fetch(`sounds/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) this._memeBuffers.set(id, buf);
        return buf;
      })
      .catch(() => null)
      .finally(() => this._memeLoading.delete(id));
    this._memeLoading.set(id, p);
    return p;
  }

  _stopActiveMeme() {
    if (this._activeHtmlAudio) {
      try {
        this._activeHtmlAudio.pause();
        this._activeHtmlAudio.currentTime = 0;
      } catch {}
      this._activeHtmlAudio = null;
    }
    const cur = this._activeMeme;
    if (!cur) return;
    this._activeMeme = null;
    try {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        cur.gain.gain.cancelScheduledValues(now);
        cur.gain.gain.setValueAtTime(Math.max(0.0001, cur.gain.gain.value), now);
        cur.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        cur.src.stop(now + 0.045);
      } else {
        cur.src.stop();
      }
    } catch {}
  }

  /** Associe (ou supprime) un message vocal de capture personnalisé pour une couleur. */
  setCustomKill(color, dataUrl) {
    this._customKillBuffers.delete(color);
    if (dataUrl) this._customKills.set(color, dataUrl);
    else this._customKills.delete(color);
  }

  hasCustomKill(color) {
    return this._customKills.has(color);
  }

  playCustomKill(color) {
    if (!this.sfxOn) return false;
    const dataUrl = this._customKills.get(color);
    if (!dataUrl) return false;
    const playFallback = () => {
      if (typeof Audio === 'undefined') return;
      this._stopActiveMeme();
      const el = new Audio(dataUrl);
      el.volume = 0.68;
      this._activeHtmlAudio = el;
      el.onended = () => {
        if (this._activeHtmlAudio === el) this._activeHtmlAudio = null;
      };
      el.play().catch(() => {});
    };
    if (!this.ensure() || typeof fetch !== 'function') {
      playFallback();
      return true;
    }
    const playBuf = (buf) => {
      if (!buf || !this.ctx || !this.sfxOn) return playFallback();
      this._stopActiveMeme();
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const dur = Math.min(buf.duration, 4.0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.68, t + 0.015);
      g.gain.setValueAtTime(0.68, Math.max(t + 0.02, t + dur - 0.12));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(g).connect(this.memeBus ?? this.sfxBus);
      const token = { priority: 4, untilMs: performance.now() + dur * 900, src, gain: g };
      this._activeMeme = token;
      src.onended = () => {
        if (this._activeMeme === token) this._activeMeme = null;
      };
      src.start(t);
      src.stop(t + dur + 0.02);
    };
    const cached = this._customKillBuffers.get(color);
    if (cached) {
      playBuf(cached);
      return true;
    }
    fetch(dataUrl)
      .then((r) => r.arrayBuffer())
      .then((ab) => (this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) {
          this._customKillBuffers.set(color, buf);
          playBuf(buf);
        } else {
          playFallback();
        }
      })
      .catch(playFallback);
    return true;
  }

  setEventSound(eventName, choice) {
    this.eventSounds[eventName] = choice;
    this._customEventBuffers.delete(eventName);
  }

  setCustomEvent(eventName, dataUrl) {
    this.customEventClips[eventName] = dataUrl;
    this._customEventBuffers.delete(eventName);
  }

  /** Associe un son dédié ou un enregistrement vocal à un couple (couleur, événement). */
  setPlayerEventSound(color, eventName, choice) {
    if (!color || !eventName) return;
    this.playerEventSounds ??= {};
    this._customEventBuffers.delete(`${color}:${eventName}`);
    if (!choice || choice === 'auto') {
      if (this.playerEventSounds[color]) delete this.playerEventSounds[color][eventName];
    } else {
      (this.playerEventSounds[color] ??= {})[eventName] = choice;
    }
  }

  getPlayerEventSound(color, eventName) {
    return this.playerEventSounds?.[color]?.[eventName] ?? 'auto';
  }

  playCustomEvent(eventName, dataUrl) {
    if (!this.sfxOn || !dataUrl) return false;
    const cached = this._customEventBuffers.get(eventName);
    const playFallback = () => {
      if (typeof Audio === 'undefined') return;
      this._stopActiveMeme();
      const el = new Audio(dataUrl);
      el.volume = 0.92;
      this._activeHtmlAudio = el;
      el.onended = () => { if (this._activeHtmlAudio === el) this._activeHtmlAudio = null; };
      el.play().catch(() => {});
    };
    const play = (buf) => {
      if (!buf || !this.ctx || !this.sfxOn) return playFallback();
      this._stopActiveMeme();
      const t = this.ctx.currentTime;
      const dur = Math.min(buf.duration, 3.8);
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = buf;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.75, t + 0.012);
      gain.gain.setTargetAtTime(0.001, t + Math.max(0.05, dur - 0.12), 0.035);
      src.connect(gain).connect(this.memeBus ?? this.sfxBus);
      const token = { priority: 3, untilMs: performance.now() + dur * 850, src, gain };
      this._activeMeme = token;
      src.onended = () => { if (this._activeMeme === token) this._activeMeme = null; };
      src.start(t);
      src.stop(t + dur + 0.02);
    };
    if (cached) { play(cached); return true; }
    if (!this.ensure() || typeof fetch !== 'function') { playFallback(); return true; }
    fetch(dataUrl)
      .then((r) => r.arrayBuffer())
      .then((ab) => (this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) {
          this._customEventBuffers.set(eventName, buf);
          play(buf);
        } else {
          playFallback();
        }
      })
      .catch(playFallback);
    return true;
  }

  playMeme(eventName, color = null) {
    if (!this.sfxOn) return false;
    // Priorité 1 : choix dédié au joueur (couleur + événement : mème choisi ou voix enregistrée)
    const pChoice = color ? this.getPlayerEventSound(color, eventName) : 'auto';
    if (pChoice && pChoice !== 'auto') {
      if (pChoice === 'off' || pChoice === 'classic') return false;
      if (typeof pChoice === 'string' && pChoice.startsWith('custom:')) {
        return this.playCustomEvent(`${color}:${eventName}`, pChoice.slice(7));
      }
      if (typeof pChoice === 'string' && pChoice.startsWith('clip:')) {
        const clip = pChoice.slice(5);
        if (!MEME_FILES.includes(clip)) return false;
        return this._playClip(eventName, clip, MEME_BANKS[eventName]);
      }
    }
    if (!this.memesOn || this.memeMode === 'off') return false;
    const choice = this.eventSounds[eventName];
    if (choice === 'off' || choice === 'classic') return false;
    if (typeof choice === 'string' && choice.startsWith('clip:')) {
      const clip = choice.slice(5);
      if (!this.isMemeAllowed(clip)) return false;
      return this._playClip(eventName, clip, MEME_BANKS[eventName]);
    }
    if (choice === 'custom') {
      return this.playCustomEvent(eventName, this.customEventClips[eventName]);
    }
    const bank = MEME_BANKS[eventName];
    if (!bank) return false;
    const clips = this.getAllowedClips(eventName);
    if (!clips.length) return false;
    const nowMs = performance.now();
    if (this._activeMeme && nowMs < this._activeMeme.untilMs && bank.priority < this._activeMeme.priority) {
      return false;
    }
    if (!this.ensure()) return false;

    let pick = clips[0];
    if (clips.length > 1) {
      const prev = this._lastMemePick.get(eventName);
      const pool = clips.filter((c) => c !== prev);
      pick = pool[Math.floor(Math.random() * pool.length)];
    }
    this._lastMemePick.set(eventName, pick);

    return this._playClip(eventName, pick, bank);
  }

  _playClip(eventName, pick, bank) {
    if (!this.sfxOn || !this.memesOn || !bank || !this.isMemeAllowed(pick)) return false;
    const nowMs = performance.now();
    if (this._activeMeme && nowMs < this._activeMeme.untilMs && bank.priority < this._activeMeme.priority) return false;
    if (!this.ensure()) return false;

    const token = { priority: bank.priority, untilMs: nowMs + 600, src: null, gain: null };
    this._loadMeme(pick).then((buf) => {
      if (!buf || !this.ctx || !this.sfxOn || !this.memesOn || !this.isMemeAllowed(pick)) return;
      if (this._activeMeme && performance.now() < this._activeMeme.untilMs && bank.priority < this._activeMeme.priority) {
        return;
      }
      this._stopActiveMeme();
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const dur = Math.min(buf.duration, bank.maxDur ?? buf.duration);
      const fadeOut = Math.min(0.16, dur * 0.25);

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      const clipGain = Math.min(0.68, bank.gain ?? 0.68);
      g.gain.linearRampToValueAtTime(clipGain, t + 0.015);
      g.gain.setValueAtTime(clipGain, Math.max(t + 0.02, t + dur - fadeOut));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(g).connect(this.memeBus ?? this.sfxBus);
      token.src = src;
      token.gain = g;
      token.untilMs = performance.now() + dur * 850;
      this._activeMeme = token;
      src.onended = () => {
        if (this._activeMeme === token) this._activeMeme = null;
      };
      src.start(t);
      src.stop(t + dur + 0.02);
    });
    return true;
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.2);
    if (on) this.startMusic();
  }

  /* ------------------------------------------------------------------ */
  /* Briques de synthèse                                                 */
  /* ------------------------------------------------------------------ */

  tone({ freq, freqEnd = null, type = 'sine', dur = 0.2, gain = 0.5, when = 0, attack = 0.004, release = null, bus = null }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const a = attack;
    const r = release ?? dur * 0.6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.setValueAtTime(gain, Math.max(t + a, t + dur - r));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus ?? this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, gain = 0.4, freq = 2000, q = 1, type = 'bandpass', when = 0, freqEnd = null }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Petit arpège : notes = fréquences, gap en secondes. */
  arp(freqs, { dur = 0.16, gap = 0.09, gain = 0.35, type = 'triangle' } = {}) {
    freqs.forEach((f, i) => this.tone({ freq: f, dur, gain, type, when: i * gap }));
  }

  /* ------------------------------------------------------------------ */
  /* Effets nommés                                                       */
  /* ------------------------------------------------------------------ */

  play(name, opt = {}) {
    if (name === 'dieBounce') {
      const strength = Math.max(0, Math.min(1, opt.strength ?? 0.6));
      const now = performance.now();
      if (strength > 0.16 && now - this._lastDieHaptic > 48) {
        this.vibrate(Math.round(5 + strength * 20), strength);
        this._lastDieHaptic = now;
      }
    }
    if (!this.sfxOn) {
      this.vibrateFor(name);
      return;
    }
    if (this.eventSounds[name] === 'off') {
      this.vibrateFor(name);
      return;
    }
    if (!this.ensure()) return;
    switch (name) {
      case 'click':
        this.tone({ freq: 660, freqEnd: 520, type: 'triangle', dur: 0.07, gain: 0.3 });
        break;
      case 'select':
        this.tone({ freq: 520, freqEnd: 690, type: 'triangle', dur: 0.11, gain: 0.25 });
        this.tone({ freq: 780, type: 'sine', dur: 0.08, gain: 0.12, when: 0.05 });
        break;
      case 'power':
        this.tone({ freq: 330, freqEnd: 660, type: 'triangle', dur: 0.16, gain: 0.22 });
        break;
      case 'open':
        this.arp([440, 660, 880], { dur: 0.1, gap: 0.05, gain: 0.22 });
        break;
      case 'start':
        this.arp([440, 660, 880], { dur: 0.1, gap: 0.05, gain: 0.18 });
        this.playMeme('start');
        break;
      case 'die': {
        // Bruit sec d'impulsion d'un dé en résine lancé à la main
        this.noise({ dur: 0.014, gain: 0.24, freq: 2900, q: 3.4 });
        this.tone({ freq: 420, freqEnd: 240, type: 'sine', dur: 0.018, gain: 0.14, attack: 0.001 });
        break;
      }
      case 'dieBounce': {
        // Choc acoustique réaliste d'un vrai dé dur sur plateau bois (transitoire sec + résonance courte)
        const s = Math.max(0.12, Math.min(1, opt.strength ?? 0.6));
        const jitter = 0.92 + Math.random() * 0.16;
        this.noise({ dur: 0.011 + s * 0.006, gain: 0.42 * s, freq: (2850 + s * 950) * jitter, q: 3.8 });
        this.noise({ dur: 0.018, gain: 0.18 * s, freq: 680 * jitter, q: 2.1 });
        this.tone({
          freq: (390 + s * 110) * jitter,
          freqEnd: 175 * jitter,
          type: 'sine',
          dur: 0.022,
          gain: 0.22 * s,
          attack: 0.001,
        });
        break;
      }
      case 'step': {
        // Petit "tok" mat de pion en plastique sur carton, proche du Ludo classique.
        // Variation légère par case pour garder un rythme naturel sans monter en gamme.
        const idx = Math.max(0, Math.min(7, opt.index ?? 0));
        const jitter = 0.97 + (idx % 3) * 0.025;
        this.noise({ dur: 0.009, gain: 0.055, freq: 1450 + (idx % 2) * 120, q: 2.6 });
        this.tone({ freq: 285 * jitter, freqEnd: 165 * jitter, type: 'sine', dur: 0.037, gain: 0.13, attack: 0.001 });
        this.tone({ freq: 690 * jitter, freqEnd: 440 * jitter, type: 'triangle', dur: 0.019, gain: 0.035, when: 0.003, attack: 0.001 });
        break;
      }
      case 'exit':
        this.arp([392, 523, 659, 784], { dur: 0.12, gap: 0.05, gain: 0.22 });
        this.playMeme('exit', opt.color);
        break;
      case 'capture':
        this.noise({ dur: 0.06, gain: 0.2, freq: 700, q: 1 });
        this.tone({ freq: 230, freqEnd: 100, type: 'sine', dur: 0.11, gain: 0.18 });
        if (!(opt.color && this.getPlayerEventSound(opt.color, 'capture') !== 'auto' && this.playMeme('capture', opt.color))) {
          if (!(opt.color && this.playCustomKill(opt.color))) {
            this.playMeme('capture', opt.color);
          }
        }
        break;
      case 'shield':
        this.tone({ freq: 520, freqEnd: 1040, type: 'sine', dur: 0.3, gain: 0.3 });
        this.tone({ freq: 780, freqEnd: 1560, type: 'triangle', dur: 0.3, gain: 0.16, when: 0.05 });
        this.playMeme('shield', opt.color);
        break;
      case 'block':
        this.tone({ freq: 1100, freqEnd: 500, type: 'square', dur: 0.12, gain: 0.2 });
        this.playMeme('block', opt.color);
        break;
      case 'energy':
        this.arp([880, 1320], { dur: 0.12, gap: 0.07, gain: 0.3, type: 'sine' });
        this.playMeme('energy', opt.color);
        break;
      case 'boost':
        this.noise({ dur: 0.22, gain: 0.18, freq: 500, freqEnd: 4200, q: 2 });
        this.playMeme('boost', opt.color);
        break;
      case 'reroll':
        this.noise({ dur: 0.4, gain: 0.2, freq: 400, freqEnd: 3000, q: 2 });
        this.playMeme('reroll', opt.color);
        break;
      case 'six':
        this.playMeme('six', opt.color);
        break;
      case 'stuck':
        this.playMeme('stuck', opt.color);
        break;
      case 'finish':
        this.arp([523, 659, 784, 1047], { dur: 0.15, gap: 0.07, gain: 0.24 });
        this.playMeme('finish', opt.color);
        break;
      case 'win':
        this.arp([523, 659, 784, 1047, 1319], { dur: 0.24, gap: 0.11, gain: 0.28 });
        this.playMeme('win', opt.color);
        break;
      case 'lose':
        this.arp([392, 330, 262, 196], { dur: 0.22, gap: 0.12, gain: 0.2, type: 'sawtooth' });
        this.playMeme('lose', opt.color);
        break;
      case 'timeout':
        this.tone({ freq: 880, type: 'square', dur: 0.12, gain: 0.22 });
        this.tone({ freq: 880, type: 'square', dur: 0.12, gain: 0.22, when: 0.18 });
        break;
      case 'forfeit':
        this.tone({ freq: 220, freqEnd: 110, type: 'sawtooth', dur: 0.35, gain: 0.22 });
        this.playMeme('forfeit', opt.color);
        break;
      case 'bonus':
        this.arp([660, 880, 1100], { dur: 0.1, gap: 0.05, gain: 0.24 });
        this.playMeme('bonus');
        break;
      default:
        break;
    }
    this.vibrateFor(name);
  }

  vibrateFor(name) {
    if (!this.hapticsOn) return;
    if (name === 'die') {
      this.vibrate(10, 0.35);
      return;
    }
    if (name === 'finish' || name === 'power' || name === 'block') {
      this.vibrate(18, 0.7);
      return;
    }
    const patterns = {
      capture: [35, 35, 55],
      win: [40, 50, 40, 50, 110],
    };
    const p = patterns[name];
    if (p) this.vibrate(p, 0.85);
  }

  vibrate(pattern, strength = 0.65) {
    if (!this.hapticsOn) return;
    const bridge = typeof window !== 'undefined' ? window.AndroidHaptics : null;
    if (bridge) {
      try {
        if (typeof pattern === 'number') {
          const amp = Math.max(35, Math.min(255, Math.round(strength * 255)));
          bridge.impact(Math.max(6, Math.min(26, pattern)), amp);
          return;
        }
        if (Array.isArray(pattern)) {
          bridge.pattern(pattern.join(','));
          return;
        }
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Musique d'ambiance                                                  */
  /* ------------------------------------------------------------------ */

  startMusic() {
    if (!this.musicOn || !this.ensure() || this._musicTimer) return;
    this._nextBar = this.ctx.currentTime + 0.1;
    this._bar = 0;
    // Progression douce : I – vi – IV – V (La majeur pentatonique par-dessus).
    const chords = [
      [220.0, 277.2, 329.6], // A  C# E
      [174.6, 220.0, 261.6], // F# A? -> F  A  C  (Fa majeur, plus doux)
      [196.0, 246.9, 293.7], // G  B  D
      [164.8, 207.7, 246.9], // E  G# B
    ];
    const pluck = [440, 494, 554, 659, 740, 880];
    this._musicTimer = setInterval(() => {
      const ctx = this.ctx;
      if (!this.musicOn) return;
      while (this._nextBar < ctx.currentTime + 1) {
        const t = this._nextBar;
        const chord = chords[this._bar % chords.length];
        // Nappe
        for (const f of chord) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = f;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.05, t + 0.9);
          g.gain.setValueAtTime(0.05, t + 1.7);
          g.gain.linearRampToValueAtTime(0, t + 2.05);
          osc.connect(g).connect(this.musicBus);
          osc.start(t);
          osc.stop(t + 2.1);
        }
        // Trois notes pincées au hasard (pentatonique).
        for (let i = 0; i < 3; i++) {
          if (Math.random() < 0.72) {
            const f = pluck[Math.floor(Math.random() * pluck.length)] * (Math.random() < 0.3 ? 2 : 1);
            const wt = t + 0.15 + i * 0.55 + Math.random() * 0.2;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0, wt);
            g.gain.linearRampToValueAtTime(0.09, wt + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, wt + 0.5);
            osc.connect(g).connect(this.musicBus);
            osc.start(wt);
            osc.stop(wt + 0.55);
          }
        }
        this._nextBar += 2.1;
        this._bar += 1;
      }
    }, 400);
  }

  stopMusic() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }
}
