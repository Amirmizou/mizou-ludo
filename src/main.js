/**
 * Ludo Shift — contrôleur : écrans, tours de jeu, pouvoirs, chrono, réglages.
 */
import { LudoGame, RULESETS } from './engine.js';
import { chooseMove, planPowers } from './ai.js';
import { LudoScene, AERIAL_EL } from './scene.js';
import { AudioFX, AUDIO_EVENTS, MEME_CATALOG } from './audio.js';
import { SKINS, SKIN_IDS } from './skins.js';
import { COLORS, COLOR_LABELS, POS_HOME } from './board.js';

/* -------------------------------------------------------------------- */
/* Réglages et statistiques                                             */
/* -------------------------------------------------------------------- */

const SETTINGS_KEY = 'ludo-shift-settings';
const STATS_KEY = 'ludo-shift-stats';
const KILLS_KEY = 'mizou-ludo-kills';
const EVENT_SOUNDS_KEY = 'mizou-ludo-event-sounds';
const PLAYER_SOUNDS_KEY = 'mizou-ludo-player-sounds';

const settings = Object.assign(
  { sfx: true, memeMode: 'clean', disabledMemes: [], music: true, haptics: true, speed: false, skin: 'classic', level: 'normal' },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}'),
);
if (!['off', 'clean', 'spicy'].includes(settings.memeMode)) settings.memeMode = 'clean';
if (!Array.isArray(settings.disabledMemes)) settings.disabledMemes = [];

const stats = Object.assign(
  { games: 0, wins: 0, captures: 0, byMode: {} },
  JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}'),
);

const customKills = (() => {
  try {
    return JSON.parse(localStorage.getItem(KILLS_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
})();
const customEventSounds = (() => {
  try { return JSON.parse(localStorage.getItem(EVENT_SOUNDS_KEY) ?? '{}') || {}; } catch { return {}; }
})();

const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
const saveStats = () => localStorage.setItem(STATS_KEY, JSON.stringify(stats));
const saveCustomKills = () => {
  try {
    localStorage.setItem(KILLS_KEY, JSON.stringify(customKills));
  } catch {}
};
const saveEventSounds = () => {
  try { localStorage.setItem(EVENT_SOUNDS_KEY, JSON.stringify(customEventSounds)); } catch {}
};

/* -------------------------------------------------------------------- */
/* Raccourcis DOM                                                       */
/* -------------------------------------------------------------------- */

const $ = (sel) => document.querySelector(sel);
const icon = (name) => ({
  play: '<svg viewBox="0 0 24 24"><path d="m9 6 10 6-10 6z" fill="currentColor" stroke="none"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m3 3v7m6-7v7"/></svg>',
  person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-4 3-6 7-6s6.5 2 7 6"/></svg>',
  bot: '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12h.01M16 12h.01M8 16h8"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  players: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.4-4 2.3-6 6-6s5.6 2 6 6m1-5c2.8 0 4.3 1.5 5 4"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6M9 12h11"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
})[name] ?? '';
const modeIcon = (mode) => ({
  classic: '<svg viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12z"/><circle cx="12" cy="12" r="2"/></svg>',
  sprint: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 10-13h-7z"/></svg>',
  shift: '<svg viewBox="0 0 24 24"><path d="M4 7h12l-3-3m7 13H8l3 3"/></svg>',
  rush: '<svg viewBox="0 0 24 24"><path d="M4 17 12 4l8 13z"/><path d="M8 17h8"/></svg>',
  duo: '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20c0-4 2-6 5-6m13 6c0-4-2-6-5-6m-8 6c0-3 1-5 4-5s4 2 4 5"/></svg>',
  tactics: '<svg viewBox="0 0 24 24"><path d="M12 3 20 7v5c0 5-3 8-8 10-5-2-8-5-8-10V7z"/><path d="m9 12 2 2 4-4"/></svg>',
})[mode] ?? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>';
const canvas = $('#scene');
// Les pouvoirs restent accessibles dans le menu, sans couvrir le plateau.
$('#screen-game').appendChild($('#powers'));
$('#powers').addEventListener('click', (event) => {
  if (!event.target.closest('button:not(:disabled)')) return;
  closeModal('#modal-pause');
  scene.inputEnabled = true;
});

const audio = new AudioFX();
audio.sfxOn = settings.sfx;
audio.setMemeMode(settings.memeMode);
audio.setDisabledMemes(settings.disabledMemes);
audio.musicOn = false;
settings.music = false;
audio.hapticsOn = settings.haptics;
audio.eventSounds = customEventSounds;
for (const [key, value] of Object.entries(customEventSounds)) {
  if (key.startsWith('recording:')) audio.setCustomEvent(key.slice('recording:'.length), value);
  else audio.setEventSound(key, value);
}
const playerSounds = (() => {
  try {
    return JSON.parse(localStorage.getItem(PLAYER_SOUNDS_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
})();
const savePlayerSounds = () => {
  try {
    localStorage.setItem(PLAYER_SOUNDS_KEY, JSON.stringify(playerSounds));
  } catch {}
};

for (const c of COLORS) {
  if (customKills[c]) audio.setCustomKill(c, customKills[c]);
  const map = playerSounds[c];
  if (map && typeof map === 'object') {
    for (const [ev, ch] of Object.entries(map)) audio.setPlayerEventSound(c, ev, ch);
  }
}

/* -------------------------------------------------------------------- */
/* Scène 3D                                                             */
/* -------------------------------------------------------------------- */

const scene = new LudoScene(canvas);
scene.setSkin(settings.skin);
scene.speed = settings.speed ? 1.9 : 1;
scene.onFrame = updateProgressZonePositions;
scene.onFloatText = (x, y, html, cls) => spawnFloat(x, y, html, cls);
scene.onStep = (stepIdx) => audio.play('step', { index: stepIdx });
scene.onDieBounce = (strength) => audio.play('dieBounce', { strength });
scene.onDieTouch = () => audio.vibrate(18, 0.78);
scene.onDieGrab = () => audio.vibrate(10, 0.48);
window.__ludoScene = scene; // diagnostic

function applySkin(id) {
  settings.skin = id;
  saveSettings();
  scene.setSkin(id);
  document.body.dataset.skin = id;
  document.body.style.background = SKINS[id].board;
  document.querySelector('meta[name="theme-color"]').setAttribute('content',
    $('#screen-menu').classList.contains('visible') ? '#f6f1e6' : SKINS[id].board);
  for (const b of document.querySelectorAll('#skin-list button, #menu-skins button')) {
    b.classList.toggle('active', b.dataset.skin === id);
  }
}

/* -------------------------------------------------------------------- */
/* Aides interface                                                      */
/* -------------------------------------------------------------------- */

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('visible', s.id === id);
  document.body.classList.toggle('in-game', id === 'screen-game');
  document.querySelector('meta[name="theme-color"]').setAttribute('content',
    id === 'screen-menu' ? '#f6f1e6' : SKINS[settings.skin].board);
  requestAnimationFrame(fitSceneRect);
}

function openModal(id) {
  $(id).classList.add('visible');
}

function closeModal(id) {
  $(id).classList.remove('visible');
}

let toastTimer = null;
function toast(msg, ms = 1600) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  requestAnimationFrame(() => el.classList.add('visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), ms);
}

function spawnFloat(x, y, html, cls = '') {
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.innerHTML = html;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $('#floats').appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

function wait(ms) {
  return scene.tween({ duration: ms });
}

/** Zone dans laquelle le plateau occupe tout l'écran disponible (téléphone, tablette et ordinateur). */
function fitSceneRect() {
  scene.setRect({ left: 0, top: 0, right: scene.width, bottom: scene.height });
}

const resizeGameViewport = () => {
  scene.resize();
  requestAnimationFrame(fitSceneRect);
};
window.addEventListener('resize', resizeGameViewport);
window.visualViewport?.addEventListener('resize', resizeGameViewport);
document.addEventListener('fullscreenchange', () => {
  resizeGameViewport();
});

/* -------------------------------------------------------------------- */
/* Écran de configuration                                               */
/* -------------------------------------------------------------------- */

const MODES = [
  { id: 'classic', ico: 'C', desc: 'Les règles originales' },
  { id: 'sprint', ico: '2', desc: '2 pions, règles classiques' },
  { id: 'tactics', ico: 'T', desc: 'Sortie sur 6, énergie et pouvoirs' },
  { id: 'shift', ico: 'S', desc: '4 pions, énergie et 3 pouvoirs' },
  { id: 'rush', ico: 'R', desc: '2 pions, parties express' },
  { id: 'duo', ico: '2×2', desc: '2 vs 2 — Rouge & Jaune contre Vert & Bleu' },
];
const VARIANT_OPTIONS = [
  { key: 'shortGame', label: 'Partie courte', detail: 'Deux pions par joueur pour terminer plus vite' },
  { key: 'prediction', label: 'Prédiction à haut risque', detail: 'Misez un pion arrivé : bonne prédiction, un adversaire retourne à sa base ; erreur, votre pion misé repart' },
  { key: 'powers', label: 'Pouvoirs', detail: 'Bouclier, Boost et Relance' },
  { key: 'energyCells', label: 'Cases énergie', detail: 'Des cases qui rapportent ⚡' },
  { key: 'easyExit', label: 'Sortie sur 1 ou 6', detail: 'Faire sortir un pion plus facilement' },
  { key: 'guaranteedExit', label: 'Sortie de secours', detail: 'Après trois tours bloqués' },
  { key: 'catchUp', label: 'Coup de pouce', detail: 'Énergie offerte aux joueurs en retard' },
  { key: 'captureBonus', label: 'Relance après capture', detail: 'Un lancer supplémentaire' },
];

const setup = {
  mode: 'classic',
  kinds: { red: 'human', green: 'bot', yellow: 'bot', blue: 'bot' },
  optionsByMode: {},
};
document.querySelectorAll('#menu-modes button').forEach((button) => {
  button.onclick = () => {
    audio.ensure();
    audio.play('select');
    setup.mode = button.dataset.mode;
    if (setup.mode === 'duo') for (const c of COLORS) if (setup.kinds[c] === 'off') setup.kinds[c] = 'bot';
    for (const item of document.querySelectorAll('#menu-modes button')) {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    }
  };
});

function selectedOptions() {
  const preset = RULESETS[setup.mode];
  return setup.optionsByMode[setup.mode] ??= {
    powers: preset.powers,
    energyCells: preset.energyCells,
    easyExit: preset.exitOn.includes(1),
    guaranteedExit: preset.guaranteedExit,
    catchUp: preset.catchUp,
    captureBonus: preset.captureBonus,
    prediction: false,
  };
}

function buildSetup() {
  const modeList = $('#mode-list');
  modeList.innerHTML = '';
  for (const m of MODES) {
    const btn = document.createElement('button');
    btn.className = `mode-card${setup.mode === m.id ? ' active' : ''}`;
    btn.dataset.mode = m.id;
    btn.setAttribute('aria-pressed', String(setup.mode === m.id));
    btn.innerHTML = `<span class="mode-ico" aria-hidden="true">${modeIcon(m.id)}</span><span class="mode-copy"><span class="mode-name">${RULESETS[m.id].label}</span><span class="mode-desc">${m.desc}</span></span><span class="mode-check" aria-hidden="true">✓</span>`;
    btn.onclick = () => {
      setup.mode = m.id;
      if (m.id === 'duo') for (const c of COLORS) if (setup.kinds[c] === 'off') setup.kinds[c] = 'bot';
      audio.play('click');
      buildSetup();
    };
    modeList.appendChild(btn);
  }

  const optionList = $('#variant-options');
  const fixedMode = ['classic', 'sprint'].includes(setup.mode);
  if (fixedMode) {
    optionList.innerHTML = '<p class="variant-note">Règles fixes : aucun pouvoir, aucune énergie, aucune aide spéciale.</p>';
  } else {
    const selected = selectedOptions();
    optionList.innerHTML = VARIANT_OPTIONS.map(({ key, label, detail }) => `
      <label class="variant-option"><span><strong>${label}</strong><small>${detail}</small></span>
      <input type="checkbox" data-option="${key}" ${selected[key] ? 'checked' : ''}
        ${['energyCells', 'catchUp'].includes(key) && !selected.powers ? 'disabled' : ''}></label>`).join('');
    for (const input of optionList.querySelectorAll('input')) input.onchange = () => {
      selected[input.dataset.option] = input.checked;
      if (input.dataset.option === 'powers' && !input.checked) {
        selected.energyCells = false;
        selected.catchUp = false;
      }
      audio.play('select');
      buildSetup();
    };
  }

  const list = $('#player-list');
  list.innerHTML = '';
  for (const color of COLORS) {
    const kind = setup.kinds[color];
    const hasKill = Boolean(customKills[color]);
    const isRec = activeRecorder?.color === color;
    const row = document.createElement('div');
    row.className = `player-row${kind === 'off' ? ' off' : ''}`;
    const c = SKINS[settings.skin].colors[color];
    row.innerHTML = `
      <span class="p-dot" style="background:${c.base}"></span>
      <span class="p-name">${COLOR_LABELS[color]}${setup.mode === 'duo' ? teamSuffix(color) : ''}</span>
      <span class="p-voice" title="Sons et voix personnalisés par événement">
        <button type="button" class="p-vbtn p-sounds${Object.keys(playerSounds[color] || {}).length ? ' saved' : ''}" aria-label="Choisir les sons pour ${COLOR_LABELS[color]}">🎵</button>
        <button type="button" class="p-vbtn p-rec${isRec ? ' recording' : hasKill ? ' saved' : ''}" aria-label="Enregistrer message de capture pour ${COLOR_LABELS[color]}">${icon(isRec ? 'stop' : 'mic')}</button>
        ${hasKill && !isRec ? `<button type="button" class="p-vbtn p-play" aria-label="Écouter">${icon('play')}</button><button type="button" class="p-vbtn p-del" aria-label="Supprimer">${icon('trash')}</button>` : ''}
      </span>
      <button class="p-kind ${kind === 'human' ? 'human' : ''}" aria-label="Changer le type de ${COLOR_LABELS[color]}"><span class="kind-icon">${kind === 'human' ? icon('person') : kind === 'bot' ? icon('bot') : icon('minus')}</span><span>${kindLabel(kind)}</span></button>`;
    row.querySelector('.p-sounds').onclick = () => openPlayerSoundsModal(color);
    row.querySelector('.p-rec').onclick = () => toggleKillRecording(color);
    row.querySelector('.p-play')?.addEventListener('click', () => {
      audio.ensure();
      audio.playCustomKill(color);
    });
    row.querySelector('.p-del')?.addEventListener('click', () => {
      delete customKills[color];
      audio.setCustomKill(color, null);
      saveCustomKills();
      audio.play('click');
      buildSetup();
    });
    row.querySelector('.p-kind').onclick = () => {
      setup.kinds[color] = kind === 'human' ? 'bot' : kind === 'bot' ? (setup.mode === 'duo' ? 'human' : 'off') : 'human';
      audio.play('click');
      buildSetup();
    };
    list.appendChild(row);
  }

  const active = COLORS.filter((c) => setup.kinds[c] !== 'off').length;
  $('#btn-start').disabled = active < 2;
  $('#btn-start').innerHTML = active < 2 ? `${icon('players')}<span>Ajoutez au moins 2 joueurs</span>` : `${icon('play')}<span>Lancer la partie</span>`;

  for (const b of document.querySelectorAll('#end-rule-list button')) {
    const isTwo = Boolean(setup.endAtTwo);
    b.classList.toggle('active', (b.dataset.endRule === 'two') === isTwo);
    b.disabled = setup.mode === 'duo' && b.dataset.endRule === 'two';
    b.onclick = () => {
      setup.endAtTwo = b.dataset.endRule === 'two';
      audio.play('click');
      buildSetup();
    };
  }

  for (const b of document.querySelectorAll('#level-list button')) {
    b.classList.toggle('active', b.dataset.level === settings.level);
    b.onclick = () => {
      settings.level = b.dataset.level;
      saveSettings();
      audio.play('click');
      buildSetup();
    };
  }

  buildMemePicker();
}

function setMemeModePref(mode) {
  settings.memeMode = mode;
  audio.setMemeMode(mode);
  saveSettings();
  syncMemeModeButtons();
  buildMemePicker();
  buildSoundCustomizer();
}

function syncMemeModeButtons() {
  for (const b of document.querySelectorAll('#meme-mode-setup button, #meme-mode-pause button')) {
    b.classList.toggle('active', b.dataset.memeMode === settings.memeMode);
    b.onclick = () => {
      audio.ensure();
      audio.play('click');
      setMemeModePref(b.dataset.memeMode);
    };
  }
}

function buildMemePicker() {
  syncMemeModeButtons();
  const container = $('#meme-picker-list');
  if (!container) return;
  const disabled = new Set(settings.disabledMemes);
  const groups = [
    { key: 'clean', title: 'Famille — sans insultes' },
    { key: 'spicy', title: 'Entre potes — taquin / insultes' },
  ];
  container.innerHTML = groups
    .map(({ key, title }) => {
      const locked = settings.memeMode === 'off' || (key === 'spicy' && settings.memeMode === 'clean');
      const items = MEME_CATALOG.filter((m) => m.category === key)
        .map(
          (m) => `
          <div class="meme-row${locked ? ' locked' : ''}">
            <button type="button" class="meme-prev" data-prev="${m.id}" aria-label="Écouter ${m.label}" ${locked ? 'disabled' : ''}>▶</button>
            <label class="meme-check">
              <span>${m.label}</span>
              <input type="checkbox" data-meme-id="${m.id}" ${!disabled.has(m.id) ? 'checked' : ''} ${locked ? 'disabled' : ''} />
            </label>
          </div>`,
        )
        .join('');
      return `<div class="meme-group-title">${title}${locked && key === 'spicy' ? ' <em>(activez « Entre potes »)</em>' : ''}</div>${items}`;
    })
    .join('');

  for (const btn of container.querySelectorAll('.meme-prev')) {
    btn.onclick = () => {
      audio.ensure();
      audio.previewMeme(btn.dataset.prev);
    };
  }
  for (const input of container.querySelectorAll('input[data-meme-id]')) {
    input.onchange = () => {
      const set = new Set(settings.disabledMemes);
      if (input.checked) set.delete(input.dataset.memeId);
      else set.add(input.dataset.memeId);
      settings.disabledMemes = [...set];
      audio.setDisabledMemes(settings.disabledMemes);
      saveSettings();
    };
  }
}

const kindLabel = (k) => (k === 'human' ? 'Humain' : k === 'bot' ? 'Robot' : 'Absent');
const teamSuffix = (color) => (['red', 'yellow'].includes(color) ? ' · Équipe A' : ' · Équipe B');

/* -------------------------------------------------------------------- */
/* Enregistrement vocal du message de capture (Kill Message)            */
/* -------------------------------------------------------------------- */

let activeRecorder = null;

function stopKillRecording() {
  if (!activeRecorder) return;
  const rec = activeRecorder;
  clearTimeout(rec.timer);
  try {
    if (rec.mr.state !== 'inactive') rec.mr.stop();
  } catch {}
  for (const t of rec.stream.getTracks()) t.stop();
  activeRecorder = null;
  buildSetup();
}

async function toggleKillRecording(color) {
  if (activeRecorder) {
    const same = activeRecorder.color === color;
    stopKillRecording();
    if (same) return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Micro non disponible sur cet appareil', 2200);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) =>
      MediaRecorder.isTypeSupported?.(m),
    );
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
    const chunks = [];
    mr.ondataavailable = (ev) => {
      if (ev.data?.size > 0) chunks.push(ev.data);
    };
    mr.onstop = () => {
      for (const t of stream.getTracks()) t.stop();
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') return;
        customKills[color] = reader.result;
        audio.setCustomKill(color, reader.result);
        saveCustomKills();
        audio.ensure();
        audio.playCustomKill(color);
        buildSetup();
      };
      reader.readAsDataURL(blob);
    };
    const timer = setTimeout(() => stopKillRecording(), 3500);
    activeRecorder = { color, mr, stream, timer };
    mr.start();
    audio.vibrate(14, 0.7);
    buildSetup();
  } catch {
    toast('Autorisez le micro pour enregistrer votre message', 2400);
  }
}

/* -------------------------------------------------------------------- */
/* Session de jeu                                                       */
/* -------------------------------------------------------------------- */

let S = null;
let SESSION_SEQ = 0;

function startGame() {
  demoEpoch += 1;
  const players = COLORS.filter((c) => setup.kinds[c] !== 'off').map((color) => ({
    color,
    kind: setup.kinds[color],
    name: COLOR_LABELS[color],
  }));

  const baseOpts = ['classic', 'sprint'].includes(setup.mode) ? {} : { ...selectedOptions() };
  const game = new LudoGame({
    mode: setup.mode,
    players,
    options: { ...baseOpts, endAtTwo: Boolean(setup.endAtTwo) },
  });
  S = {
    id: ++SESSION_SEQ,
    game,
    level: settings.level,
    resolving: false,
    awaiting: null, // 'roll' | 'move' | 'shield'
    moves: [],
    timer: null,
    pauseRemain: null,
    quit: false,
    capturesThisGame: 0,
    prediction: null,
  };

  stats.games += 1;
  saveStats();

  scene.setAutoOrbit(false);
  scene.baseAzimuth = 0;
  Object.assign(scene.orbit, { az: 0, tAz: 0, el: AERIAL_EL, tEl: AERIAL_EL, zoom: 1, tZoom: 1 });
  scene.flush();
  scene.setGame(game);
  showScreen('screen-game');

  $('#powers').classList.toggle('hidden', !game.rules.powers);
  closeModal('#modal-end');
  updateHUD();
  requestAnimationFrame(fitSceneRect);

  audio.ensure();
  if (audio.musicOn) audio.startMusic();

  runTurn();
}

/* -------------------------------------------------------------------- */
/* Chrono (15 s, humains uniquement)                                    */
/* -------------------------------------------------------------------- */

const TURN_MS = 15000;

function startTimer() {
  stopTimer();
  const bar = $('#timer-bar');
  bar.classList.remove('hidden', 'warn');
  S.timer = { deadline: performance.now() + TURN_MS, warned: false, raf: 0 };
  const tick = () => {
    if (!S || !S.timer) return;
    const remain = S.timer.deadline - performance.now();
    const k = Math.max(0, remain / TURN_MS);
    $('#timer-fill').style.transform = `scaleX(${k})`;
    bar.classList.toggle('warn', remain < 5000);
    if (remain < 3200 && !S.timer.warned) {
      S.timer.warned = true;
      audio.play('timeout');
    }
    if (remain <= 0) {
      stopTimer();
      onTimeout();
      return;
    }
    S.timer.raf = requestAnimationFrame(tick);
  };
  S.timer.raf = requestAnimationFrame(tick);
}

function stopTimer() {
  if (S?.timer) {
    cancelAnimationFrame(S.timer.raf);
    S.timer = null;
    $('#timer-bar').classList.add('hidden');
  }
}

function onTimeout() {
  if (!S || S.resolving) return;
  const g = S.game;
  if (S.awaiting === 'roll') {
    toast('Temps écoulé — lancer automatique');
    doRoll();
  } else if (S.awaiting === 'move') {
    toast('Temps écoulé — coup automatique');
    cancelShieldTargeting();
    const move = chooseMove(g, S.moves, 'normal');
    if (move) applyMoveFlow(move);
    else {
      g.passTurn();
      S.awaiting = null;
      runTurn();
    }
  }
}

/* -------------------------------------------------------------------- */
/* Déroulé d'un tour                                                    */
/* -------------------------------------------------------------------- */

function guard(sid = null) {
  return !S || S.quit || (sid !== null && S.id !== sid);
}

/** Référence de session à capturer dans les fonctions async. */
function sessionRef() {
  return S?.id ?? null;
}

function runTurn() {
  if (guard()) return;
  const g = S.game;
  S.resolving = false;
  S.awaiting = null;
  S.moves = [];

  const actor = g.actor;
  // Le dé prend immédiatement la couleur du joueur dont c'est le tour
  scene.setDieColor(actor.color);
  updateHUD();

  const isBot = actor.kind === 'bot';

  if (isBot) {
    setHint(`${actor.name} joue…`);
    startBotTurn();
  } else {
    if (g.hasExitRight()) toast('Sortie garantie — trois tours sans jouer !');
    S.awaiting = 'roll';
    if (g.canPredict) {
      S.awaiting = 'predict';
      setHint('Prédiction activée : choisissez le résultat ou lancez sans miser');
      $('#prediction-panel').classList.remove('hidden');
    } else setHint('Tapez le <b>dé</b> pour lancer');
    scene.setDiePickable(true);
    startTimer();
  }
}

async function startBotTurn() {
  const g = S.game;
  const sid = sessionRef();
  await wait(500 + Math.random() * 500);
  if (guard(sid) || g.phase !== 'roll') return;
  await doRoll();
}

async function doRoll() {
  const g = S.game;
  const sid = sessionRef();
  if (guard() || g.phase !== 'roll') return;
  scene.setDiePickable(false);
  stopTimer();
  S.resolving = true;
  S.awaiting = null;
  setHint('');

  const r = g.roll();
  audio.play('die');
  await scene.rollDie(r.value, g.actor.color, { bot: g.actor.kind === 'bot' });
  if (guard(sid)) return;

  if (S.prediction != null) {
    const prediction = S.prediction;
    S.prediction = null;
    const wager = g.predictRoll(prediction);
    if (wager.affected) {
      const affected = g.players.get(wager.affected.color);
      scene.syncPositions(g, true);
      if (wager.correct) {
        toast(`${g.actor.name} avait raison : ${affected.name} perd un pion !`, 2000);
        audio.play('capture', { color: g.actor.color });
      } else {
        toast(`Mauvaise prédiction : un de tes pions revient à sa base`, 2000);
        audio.play('forfeit');
      }
      await wait(1150);
      if (guard(sid)) return;
      g.endTurn(false);
      return runTurn();
    }
  }

  if (r.forfeited) {
    audio.play('forfeit', { color: g.actor.color });
    toast('Trois 6 d\'affilée — tour perdu !', 1900);
    await wait(900);
    if (guard(sid)) return;
    g.endTurn(false);
    return runTurn();
  }

  const moves = g.legalMoves();
  if (!moves.length) {
    if (Math.random() < 0.42 || audio.getPlayerEventSound(g.actor.color, 'stuck') !== 'auto') {
      audio.play('stuck', { color: g.actor.color });
    }
    await wait(260);
    if (guard(sid)) return;
    g.passTurn();
    return runTurn();
  }
  if (r.value === 6 && !moves.every((m) => m.kind === 'exit') && (Math.random() < 0.45 || audio.getPlayerEventSound(g.actor.color, 'six') !== 'auto')) {
    audio.play('six', { color: g.actor.color });
  }

  S.moves = moves;
  const actor = g.actor;
  if (actor.kind === 'bot') {
    await botDecide(moves);
  } else {
    const autoMove = autoPlayableMove(moves);
    if (autoMove) {
      setHint(`Dé <b>${g.die}</b> — déplacement automatique`);
      await wait(240);
      if (guard(sid)) return;
      return applyMoveFlow(autoMove);
    }
    S.resolving = false;
    enterMovePhase();
  }
}

async function doPrediction(value) {
  const g = S?.game;
  if (!g?.canPredict || S.resolving || S.awaiting !== 'predict') return;
  const sid = sessionRef();
  S.prediction = value;
  $('#prediction-panel').classList.add('hidden');
  S.awaiting = 'roll';
  await doRoll();
}
document.querySelectorAll('[data-predict]').forEach((button) => {
  button.onclick = () => doPrediction(Number(button.dataset.predict));
});
$('#prediction-skip').onclick = () => {
  $('#prediction-panel').classList.add('hidden');
  S.awaiting = 'roll';
  setHint('Tapez le dé pour lancer sans miser');
};

function autoPlayableMove(moves) {
  if (S?.game.actor.kind === 'human' && ['shield', 'boost', 'reroll'].some((p) => S.game.canUsePower(p))) return null;
  if (!moves.length) return null;
  if (moves.length === 1) return moves[0];
  if (moves.every((m) => m.kind === 'exit')) return moves[0];
  const first = moves[0];
  if (moves.every((m) => m.from === first.from && m.to === first.to)) return first;
  return null;
}

/** Phase « move » pour un humain : pions jouables + pouvoirs actifs. */
function enterMovePhase() {
  const g = S.game;
  S.awaiting = 'move';
  updateHUD();
  refreshHighlights();
  const bonus = g.dieNatural === 6 && !g.boosted ? ' — <b>lancer bonus</b> !' : '';
  setHint(`Dé <b>${g.die}</b>${g.boosted ? ' (+2 boost)' : ''} — choisissez un pion${bonus}`);
  startTimer();
}

function refreshHighlights() {
  scene.clearHighlights();
  const skin = SKINS[settings.skin];
  const tint = parseInt(skin.colors[S.game.actor.color].base.slice(1), 16);
  scene.setDestinations(
    S.moves.map((m) => ({ color: S.game.moverColor, pos: m.to, tint })),
  );
  if (S.awaiting === 'move') {
    const ids = [...new Set(S.moves.map((m) => m.tokenId))];
    scene.setMovable(ids.map((id) => ({ color: S.game.moverColor, id })));
  }
}

async function botDecide(moves) {
  const g = S.game;
  const sid = sessionRef();
  await wait(420);
  if (guard(sid)) return;

  const plan = planPowers(g, moves, S.level);
  if (plan) {
    await wait(300);
    if (guard(sid)) return;
    if (plan.kind === 'shield') {
      g.usePower('shield', plan);
      scene.setShield(plan.color, plan.tokenId, true);
      audio.play('shield');
      floatAtToken(plan.color, plan.tokenId, '🛡️', 'info');
    } else if (plan.kind === 'boost') {
      g.usePower('boost');
      moves = g.legalMoves();
      audio.play('boost');
      toast(`${g.actor.name} boost son dé !`);
    } else {
      g.usePower('reroll');
      audio.play('reroll');
      await scene.rollDie(g.die, g.actor.color, { bot: true });
      if (guard(sid)) return;
      if (g.forfeited) {
        audio.play('forfeit');
        toast('Trois 6 — tour perdu !');
        await wait(800);
        if (guard(sid)) return;
        g.endTurn(false);
        runTurn();
        return;
      }
      moves = g.legalMoves();
      if (!moves.length) {
        g.passTurn();
        runTurn();
        return;
      }
    }
    S.moves = moves;
    updateHUD();
    await wait(320);
    if (guard(sid)) return;
  }

  const move = chooseMove(g, S.moves, S.level);
  scene.flashToken(g.moverColor, move.tokenId);
  await wait(380);
  if (guard(sid)) return;
  applyMoveFlow(move);
}

async function applyMoveFlow(move) {
  const g = S.game;
  const sid = sessionRef();
  stopTimer();
  S.resolving = true;
  S.awaiting = null;
  scene.clearHighlights();
  updateHUD();
  setHint('');

  let res;
  try {
    res = g.applyMove(move);
  } catch {
    S.resolving = false;
    return runTurn();
  }

  if (res.kind === 'exit') audio.play('exit', { color: g.actor.color });
  await scene.animateMove(res.token, res.from, res.to, g);
  if (guard(sid)) return;

  // Captures et boucliers consommés.
  const fx = [];
  for (const c of res.captured) {
    audio.play('capture', { color: g.actor.color });
    S.capturesThisGame += 1;
    fx.push(scene.animateCapture(c, g));
    floatAtToken(c.color, c.tokenId, 'Capturé !', 'bad');
  }
  for (const b of res.blocked) {
    audio.play('block', { color: b.color });
    scene.shieldBlock(b.color, b.tokenId);
    floatAtToken(b.color, b.tokenId, 'Protégé 🛡️', 'info');
  }
  await Promise.all(fx);
  if (guard(sid)) return;

  if (res.finished) {
    audio.play('finish', { color: g.actor.color });
    floatAtToken(g.moverColor, res.token.tokenId, '🎉 Arrivé !', 'good');
  }
  if (res.energyGain > 0) {
    audio.play('energy');
    floatAtToken(g.moverColor, res.token.tokenId, `+${res.energyGain} ⚡`, 'energy');
  }
  if (res.catchUp.length) {
    audio.play('bonus');
    toast('⚡ offert aux joueurs en retard !', 1700);
  }

  updateHUD();
  await wait(res.gameOver ? 150 : 300);
  if (guard(sid)) return;

  if (res.gameOver) return endGame();

  if (res.extraRoll) {
    if (g.actor.kind === 'human') toast('Lancer bonus !', 1200);
    g.endTurn(true);
  } else {
    g.endTurn(false);
  }
  runTurn();
}

function floatAtToken(color, id, html, cls) {
  const v = scene.tokens.get(`${color}:${id}`);
  if (v) scene.floatText(v.group.position, html, cls);
}

function setHint(html) {
  const el = $('#hint');
  el.innerHTML = html;
  el.classList.toggle('clickable', Boolean(S && S.awaiting === 'roll' && S.game.actor.kind === 'human'));
}

$('#hint').onclick = () => {
  if (S && !S.resolving && S.awaiting === 'roll' && S.game.actor.kind === 'human') {
    doRoll();
  }
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if ($('.modal.visible')) return;
    if (S && !S.resolving && S.awaiting === 'roll' && S.game.actor.kind === 'human' && $('#screen-game').classList.contains('visible')) {
      e.preventDefault();
      doRoll();
    }
  }
});

/* -------------------------------------------------------------------- */
/* Fin de partie                                                        */
/* -------------------------------------------------------------------- */

function endGame() {
  stopTimer();
  scene.clearHighlights();
  const g = S.game;

  const rows = [...g.order]
    .map((c) => ({
      color: c,
      rank: g.players.get(c).rank,
      name: g.players.get(c).name,
      finished: g.players.get(c).finishedCount,
      pct: g.progressOf(c),
    }))
    .sort((a, b) => a.rank - b.rank);

  const medals = ['🥇', '🥈', '🥉', '4ᵉ'];
  $('#end-ranks').innerHTML = rows
    .map((r, i) => {
      const isLoser = !g.rules.teams && i === rows.length - 1 && r.pct < 100;
      const badge = isLoser ? ' · <strong class="loser-tag">Perdant</strong>' : '';
      return `
      <div class="rank-row${isLoser ? ' loser' : ''}">
        <span class="medal">${medals[i] ?? `${i + 1}ᵉ`}</span>
        <span class="p-dot" style="background:${SKINS[settings.skin].colors[r.color].base}"></span>
        <span class="rname">${r.name}</span>
        <span class="rsub"><b>${r.pct}%</b> · ${r.finished}/${g.rules.tokens}${badge}</span>
      </div>`;
    })
    .join('');

  const mine = g.order.find((c) => g.players.get(c).kind === 'human');
  const humanWon = mine ? (g.rules.teams ? g.players.get(mine).rank === 1 : g.players.get(mine).rank === 1) : false;
  $('#end-title').textContent = mine ? (humanWon ? 'Victoire ! 🎉' : 'Partie terminée') : 'Partie terminée';

  stats.captures += S.capturesThisGame;
  if (humanWon) stats.wins += 1;
  stats.byMode[g.mode] = (stats.byMode[g.mode] ?? 0) + 1;
  saveStats();

  const winnerColor = rows[0]?.color ?? mine;
  audio.play(humanWon ? 'win' : 'lose', { color: humanWon ? winnerColor : mine });
  if (g.rules.teams) {
    const teamA = rows.filter((r) => r.rank === 1).map((r) => r.name).join(' & ');
    toast(`Équipe ${teamA} l'emporte !`, 2200);
  }
  setTimeout(() => openModal('#modal-end'), 700);
}

/* -------------------------------------------------------------------- */
/* HUD                                                                  */
/* -------------------------------------------------------------------- */

function updateHUD() {
  if (!S) return;
  const g = S.game;
  const actor = g.actor;
  const mover = g.mover;
  const skin = SKINS[settings.skin];

  // Garantit que le dé porte toujours la couleur du joueur actif dès le début de son tour
  if (!scene.dieRolling) scene.setDieColor(actor.color);

  $('#turn-dot').style.background = skin.colors[mover.color].base;
  $('#turn-dot').style.color = skin.colors[mover.color].base;
  $('#turn-name').textContent = actor.name;
  $('#turn-chip').style.borderColor = `${skin.colors[actor.color].base}66`;

  // Progression et énergie ⚡ en direct, placées dans la zone de chaque joueur.
  const progStrip = $('#progress-strip');
  if (progStrip) {
    progStrip.innerHTML = g.order
      .map((c) => {
        const p = g.players.get(c);
        const pct = g.progressOf(c);
        const col = skin.colors[c].base;
        const done = p.rank > 0 ? ` #${p.rank}` : '';
        const energyDots = g.rules.powers
          ? `<span class="prog-energy" aria-label="${p.energy} énergie">${Array.from({ length: 3 }, (_, i) => `<b class="${i < p.energy ? 'on' : ''}"></b>`).join('')}</span>`
          : '';
        return `<span class="prog-pill${c === actor.color ? ' active' : ''}" data-player-color="${c}" style="--pcol:${col}">
          <i class="prog-dot"></i>
          <span class="prog-pct">${pct}%${done}</span>${energyDots}
        </span>`;
      })
      .join('');
  }
  $('#powers')?.style.setProperty('--actor-col', skin.colors[actor.color].base);

  $('#player-strip').innerHTML = g.order
    .map((c) => {
      const p = g.players.get(c);
      const pips = Array.from({ length: g.rules.tokens }, (_, i) => `<i class="${i < p.finishedCount ? 'on' : ''}"></i>`).join('');
      const bolt = g.rules.powers ? `<span class="bolt">⚡${p.energy}</span>` : '';
      return `<span class="pchip${c === actor.color ? ' actor' : ''}">
        <span class="pdot" style="background:${skin.colors[c].base}"></span>
        <span class="pstack">${pips}</span>${bolt}</span>`;
    })
    .join('');

  const pips = document.querySelectorAll('#energy-pips .pip');
  $('#energy-pips').setAttribute('aria-label', `${actor.name} : ${actor.energy} énergie sur 3`);
  $('#energy-status').textContent = `${actor.name} · ${actor.energy}/3 énergie`;
  pips.forEach((el, i) => el.classList.toggle('on', i < (actor.energy ?? 0)));

  updatePowerBar();
  updateProgressZonePositions();
  requestAnimationFrame(fitSceneRect);
}

function updateProgressZonePositions() {
  const strip = $('#progress-strip');
  if (strip) strip.style.visibility = scene.dieRolling ? 'hidden' : 'visible';
  if (!S || !$('#screen-game').classList.contains('visible')) return;
  for (const pill of document.querySelectorAll('#progress-strip [data-player-color]')) {
    const point = scene.projectPoint(scene.yardCenter(pill.dataset.playerColor));
    pill.style.left = `${point.x}px`;
    pill.style.top = `${point.y}px`;
  }
}

function updatePowerBar() {
  if (!S) return;
  const g = S.game;
  const humanTurn = g.actor.kind === 'human' && g.phase === 'move' && !g.forfeited && !S.resolving;
  const busyPower = S.awaiting === 'shield';

  const bShield = $('#pw-shield');
  const bBoost = $('#pw-boost');
  const bReroll = $('#pw-reroll');
  bShield.classList.toggle('armed', busyPower);
  const canShield = humanTurn && !busyPower && g.canUsePower('shield');
  const canBoost = humanTurn && !busyPower && g.canUsePower('boost');
  const canReroll = humanTurn && !busyPower && g.canUsePower('reroll');
  bShield.disabled = !canShield;
  bBoost.disabled = !canBoost;
  bReroll.disabled = !canReroll;
  $('#powers')?.classList.toggle('idle', !(canShield || canBoost || canReroll || busyPower));
}

/* -------------------------------------------------------------------- */
/* Interactions de jeu                                                  */
/* -------------------------------------------------------------------- */

scene.onPick = (hit) => {
  if (!S || S.resolving) return;
  const g = S.game;
  if (hit.type === 'die') {
    if (S.awaiting === 'roll' && g.actor.kind === 'human') doRoll();
    return;
  }
  if (hit.type === 'dest' && S.awaiting === 'move' && g.actor.kind === 'human') {
    const matches = S.moves.filter((m) => m.to === hit.pos && g.moverColor === hit.color);
    if (matches.length === 1 || (matches.length > 1 && matches.every((m) => m.kind === 'exit'))) {
      audio.play('click');
      applyMoveFlow(matches[0]);
    }
    return;
  }
  if (hit.type !== 'token') return;

  if (S.awaiting === 'shield') {
    tryShieldOn(hit.color, hit.id);
    return;
  }
  if (S.awaiting === 'move' && g.actor.kind === 'human') {
    const move = S.moves.find((m) => m.tokenId === hit.id && g.moverColor === hit.color);
    if (move) {
      audio.play('click');
      applyMoveFlow(move);
    }
  }
};

function cancelShieldTargeting() {
  if (S?.awaiting === 'shield') {
    $('#btn-cancel-power').classList.add('hidden');
    enterMovePhase();
    return true;
  }
  return false;
}

function tryShieldOn(color, id) {
  const g = S.game;
  const res = g.usePower('shield', { color, tokenId: id });
  if (!res.ok) {
    toast('Cible invalide');
    return;
  }
  audio.play('shield');
  scene.setShield(color, id, true);
  floatAtToken(color, id, '🛡️', 'info');
  cancelShieldTargeting();
  updateHUD();
  refreshHighlights();
}

$('#pw-shield').onclick = () => {
  if (!S || S.awaiting !== 'move' || !S.game.canUsePower('shield')) return;
  audio.play('click');
  S.awaiting = 'shield';
  scene.clearHighlights();
  scene.setShieldTargets(S.game.shieldTargets());
  $('#btn-cancel-power').classList.remove('hidden');
  setHint('Tapez le pion à <b>protéger</b>');
  updatePowerBar();
  stopTimer();
};

$('#pw-boost').onclick = () => {
  const g = S?.game;
  if (!g || S.awaiting !== 'move' || !g.canUsePower('boost')) return;
  stopTimer();
  const res = g.usePower('boost');
  if (!res.ok) return;
  audio.play('boost');
  audio.play('power');
  toast(`Boost ! Le dé passe à ${g.die}`, 1300);
  updateHUD();
  S.moves = g.legalMoves();
  if (!S.moves.length) {
    toast('Toujours bloqué…');
    g.passTurn();
    runTurn();
    return;
  }
  enterMovePhase();
};

$('#pw-reroll').onclick = async () => {
  const g = S?.game;
  if (!g || S.awaiting !== 'move' || !g.canUsePower('reroll')) return;
  stopTimer();
  S.resolving = true;
  S.awaiting = null;
  updatePowerBar();
  const sid = sessionRef();
  const res = g.usePower('reroll');
  if (!res.ok) return;
  audio.play('reroll');
  await scene.rollDie(g.die, g.actor.color);
  if (guard(sid)) return;
  if (res.forfeited) {
    audio.play('forfeit');
    toast('Trois 6 — tour perdu !', 1700);
    await wait(850);
    if (guard(sid)) return;
    g.endTurn(false);
    return runTurn();
  }
  S.moves = g.legalMoves();
  if (!S.moves.length) {
    S.resolving = false;
    g.passTurn();
    return runTurn();
  }
  const autoMove = autoPlayableMove(S.moves);
  if (autoMove) {
    setHint(`Dé <b>${g.die}</b> — déplacement automatique`);
    await wait(240);
    if (guard(sid)) return;
    return applyMoveFlow(autoMove);
  }
  S.resolving = false;
  enterMovePhase();
};

$('#btn-cancel-power').onclick = () => {
  audio.play('click');
  if (cancelShieldTargeting()) startTimer();
};

$('#btn-rotate').onclick = () => {
  audio.play('click');
  scene.rotateView();
};

/* -------------------------------------------------------------------- */
/* Écrans et modales                                                    */
/* -------------------------------------------------------------------- */

$('#btn-play').onclick = () => {
  audio.ensure();
  audio.play('open');
  buildSetup();
  showScreen('screen-setup');
};

function syncMenuSound() {
  const button = $('#btn-menu-sound');
  button.textContent = settings.sfx ? 'Son activé' : 'Son coupé';
  button.setAttribute('aria-pressed', String(settings.sfx));
}
$('#btn-menu-sound').onclick = () => {
  settings.sfx = !settings.sfx;
  audio.setSfx(settings.sfx);
  saveSettings();
  syncMenuSound();
  if (settings.sfx) audio.play('select');
};
syncMenuSound();

for (const b of document.querySelectorAll('#menu-skins button')) {
  b.onclick = () => {
    audio.ensure();
    audio.play('click');
    applySkin(b.dataset.skin);
  };
}

$('#btn-rules-menu').onclick = () => {
  audio.play('open');
  openModal('#modal-rules');
};

$('#btn-rules-close').onclick = () => {
  audio.play('click');
  closeModal('#modal-rules');
};

$('#btn-stats-menu').onclick = () => {
  audio.play('open');
  buildStats();
  openModal('#modal-stats');
};

$('#btn-stats-close').onclick = () => closeModal('#modal-stats');

$('#btn-stats-reset').onclick = () => {
  Object.assign(stats, { games: 0, wins: 0, captures: 0, byMode: {} });
  saveStats();
  buildStats();
  audio.play('click');
};

function buildStats() {
  const rate = stats.games ? Math.round((stats.wins / stats.games) * 100) : 0;
  const modes = Object.entries(stats.byMode)
    .map(([m, n]) => `<div class="stat-row"><span>${RULESETS[m]?.label ?? m}</span><b>${n}</b></div>`)
    .join('');
  $('#stats-body').innerHTML = `
    <div class="stat-row"><span>Parties jouées</span><b>${stats.games}</b></div>
    <div class="stat-row"><span>Victoires</span><b>${stats.wins}</b></div>
    <div class="stat-row"><span>Taux de victoire</span><b>${rate}%</b></div>
    <div class="stat-row"><span>Captures infligées</span><b>${stats.captures}</b></div>
    ${modes}`;
}

$('#btn-setup-back').onclick = () => {
  audio.play('click');
  showScreen('screen-menu');
  startMenuDemo();
};

$('#btn-start').onclick = () => {
  startGame();
  audio.play('start');
};

$('#btn-pause').onclick = () => {
  if (!S) return;
  audio.play('click');
  if (S.timer) {
    S.pauseRemain = S.timer.deadline - performance.now();
    stopTimer();
  }
  scene.inputEnabled = false;
  syncOptionInputs();
  openModal('#modal-pause');
};

$('#btn-resume').onclick = () => {
  audio.play('click');
  closeModal('#modal-pause');
  scene.inputEnabled = true;
  if (S?.pauseRemain != null) {
    if (S.awaiting === 'roll' || S.awaiting === 'move' || S.awaiting === 'shield') {
      startTimerWith(Math.max(2000, S.pauseRemain));
    }
    S.pauseRemain = null;
  }
};

function startTimerWith(ms) {
  stopTimer();
  $('#timer-bar').classList.remove('hidden');
  const bar = $('#timer-bar');
  const deadline = performance.now() + ms;
  S.timer = { deadline, warned: true, raf: 0 };
  const tick = () => {
    if (!S || !S.timer) return;
    const remain = deadline - performance.now();
    $('#timer-fill').style.transform = `scaleX(${Math.max(0, remain / ms)})`;
    bar.classList.toggle('warn', remain < 5000);
    if (remain <= 0) {
      stopTimer();
      onTimeout();
      return;
    }
    S.timer.raf = requestAnimationFrame(tick);
  };
  S.timer.raf = requestAnimationFrame(tick);
}

$('#btn-restart').onclick = () => {
  audio.play('click');
  closeModal('#modal-pause');
  scene.inputEnabled = true;
  startGame();
};

$('#btn-quit').onclick = () => {
  audio.play('click');
  S.quit = true;
  stopTimer();
  closeModal('#modal-pause');
  scene.inputEnabled = true;
  showScreen('screen-menu');
  startMenuDemo();
};

$('#btn-rematch').onclick = () => {
  closeModal('#modal-end');
  startGame();
  audio.play('start');
};

$('#btn-end-menu').onclick = () => {
  audio.play('click');
  S.quit = true;
  closeModal('#modal-end');
  showScreen('screen-menu');
  startMenuDemo();
};

/* Options */
function syncOptionInputs() {
  $('#opt-sfx').checked = settings.sfx;
  $('#opt-haptics').checked = settings.haptics;
  $('#opt-speed').checked = settings.speed;
  buildSoundCustomizer();
  syncMemeModeButtons();
  const skins = $('#skin-list');
  skins.innerHTML = SKIN_IDS.map(
    (id) => `<button data-skin="${id}" class="${id === settings.skin ? 'active' : ''}">${SKINS[id].label}</button>`,
  ).join('');
  for (const b of skins.querySelectorAll('button')) {
    b.onclick = () => {
      audio.play('click');
      applySkin(b.dataset.skin);
      if (S) scene.syncPositions(S.game, false);
    };
  }
}

function buildSoundCustomizer() {
  const root = $('#sound-event-list');
  if (!root) return;
  root.innerHTML = AUDIO_EVENTS.map(([event, label]) => {
    const saved = customEventSounds[event] ?? 'random';
    const currentClip = saved.startsWith?.('clip:') ? saved.slice(5) : '';
    const clipChoices = MEME_CATALOG.filter((m) => audio.isMemeAllowed(m.id) || m.id === currentClip).map((m) => `<option value="clip:${m.id}" ${audio.isMemeAllowed(m.id) ? '' : 'disabled'}>${m.category === 'spicy' ? '[Potes] ' : ''}${m.label}</option>`);
    const options = ['<option value="random">Aléatoire 🎲</option>', '<option value="classic">Son du jeu seulement</option>', '<option value="off">Muet</option>', ...clipChoices, ...(customEventSounds[`recording:${event}`] ? ['<option value="custom">Mon son 🎙️</option>'] : [])].join('');
    return `<div class="sound-event-row"><label for="sound-${event}">${label}</label><select id="sound-${event}" data-sound-event="${event}">${options}</select><span class="sound-event-actions"><button type="button" data-preview-sound="${event}" aria-label="Écouter">${icon('play')}</button><button type="button" data-record-sound="${event}" aria-label="Enregistrer">${icon(activeRecorder?.event === event ? 'stop' : 'mic')}</button><label class="sound-upload" title="Importer un son">${icon('plus')}<input type="file" accept="audio/*" data-upload-sound="${event}" hidden></label></span></div>`;
  }).join('');
  root.querySelectorAll('[data-sound-event]').forEach((select) => {
    const event = select.dataset.soundEvent;
    const saved = customEventSounds[event] ?? 'random';
    select.value = saved;
    select.onchange = () => {
      customEventSounds[event] = select.value;
      audio.setEventSound(event, customEventSounds[event]); saveEventSounds();
    };
  });
  root.querySelectorAll('[data-preview-sound]').forEach((button) => button.onclick = () => {
    const event = button.dataset.previewSound;
    const choice = customEventSounds[event] ?? 'random';
    audio.ensure();
    if (choice === 'custom') audio.playCustomEvent(event, customEventSounds[`recording:${event}`]);
    else if (choice.startsWith?.('clip:')) audio.previewMeme(choice.slice(5));
    else audio.playMeme(event);
  });
  root.querySelectorAll('[data-record-sound]').forEach((button) => button.onclick = () => toggleEventRecording(button.dataset.recordSound));
  root.querySelectorAll('[data-upload-sound]').forEach((input) => input.onchange = () => {
    const file = input.files?.[0]; if (!file) return;
    if (file.size > 150_000) { toast('Son trop volumineux (maximum 150 Ko)', 2200); input.value = ''; return; }
    const event = input.dataset.uploadSound; const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      customEventSounds[`recording:${event}`] = reader.result; customEventSounds[event] = 'custom';
      audio.setEventSound(event, 'custom'); audio.setCustomEvent(event, reader.result); saveEventSounds(); buildSoundCustomizer(); toast('Son ajouté à cet événement', 1600);
    };
    reader.readAsDataURL(file); input.value = '';
  });
}

async function toggleEventRecording(event) {
  if (activeRecorder?.event === event) { stopEventRecording(); return; }
  if (activeRecorder) stopKillRecording();
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { toast('Enregistrement micro indisponible sur cet appareil', 2200); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported?.(m));
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
    const chunks = []; mr.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach((track) => track.stop()); if (!chunks.length) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') return;
        customEventSounds[`recording:${event}`] = reader.result; customEventSounds[event] = 'custom';
        audio.setEventSound(event, 'custom'); audio.setCustomEvent(event, reader.result); saveEventSounds(); buildSoundCustomizer();
        audio.ensure(); audio.playCustomEvent(event, reader.result);
      };
      reader.readAsDataURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
    };
    activeRecorder = { event, mr, stream, timer: setTimeout(() => stopEventRecording(), 2800) };
    mr.start(); buildSoundCustomizer();
  } catch { toast('Autorisez le micro pour enregistrer un son', 2200); }
}

function stopEventRecording() {
  const rec = activeRecorder; if (!rec) return;
  clearTimeout(rec.timer); activeRecorder = null;
  try { if (rec.mr.state !== 'inactive') rec.mr.stop(); } catch {}
  rec.stream.getTracks().forEach((track) => track.stop()); buildSoundCustomizer();
}

$('#opt-sfx').onchange = (e) => {
  settings.sfx = e.target.checked;
  audio.setSfx(settings.sfx);
  saveSettings();
  syncMenuSound();
};
$('#opt-haptics').onchange = (e) => {
  settings.haptics = e.target.checked;
  audio.hapticsOn = settings.haptics;
  saveSettings();
};
$('#opt-speed').onchange = (e) => {
  settings.speed = e.target.checked;
  scene.speed = settings.speed ? 1.9 : 1;
  saveSettings();
};

/* -------------------------------------------------------------------- */
/* Démarrage                                                            */
/* -------------------------------------------------------------------- */

let demoEpoch = 0;

async function runMenuDemo(demo, epoch) {
  const step = async () => {
    if (epoch !== demoEpoch || !$('#screen-menu').classList.contains('visible')) return;
    if (demo.over) return;
    scene.setDieColor(demo.actor.color);
    const r = demo.roll();
    await scene.rollDie(r.value, demo.actor.color, { quick: false, bot: true });
    if (epoch !== demoEpoch || !$('#screen-menu').classList.contains('visible')) return;
    if (r.forfeited) {
      demo.endTurn(false);
    } else {
      const moves = demo.legalMoves();
      if (!moves.length) {
        demo.passTurn();
      } else {
        const mv = chooseMove(demo, moves, 'normal');
        const res = demo.applyMove(mv);
        await scene.animateMove(res.token, res.from, res.to, demo);
        if (epoch !== demoEpoch) return;
        for (const c of res.captured) await scene.animateCapture(c, demo);
        if (epoch !== demoEpoch) return;
        demo.endTurn(res.extraRoll);
      }
    }
    await wait(550);
    step();
  };
  await wait(700);
  step();
}

function startMenuDemo() {
  demoEpoch += 1;
  const epoch = demoEpoch;
  const demo = new LudoGame({
    mode: 'shift',
    players: COLORS.map((color) => ({ color, kind: 'bot', name: COLOR_LABELS[color] })),
  });
  // Place quelques pions sur la piste pour montrer la partie vivante dès l'accueil
  demo.players.get('red').tokens[0].pos = 3;
  demo.players.get('green').tokens[0].pos = 8;
  demo.players.get('yellow').tokens[0].pos = 14;
  demo.players.get('blue').tokens[0].pos = 21;
  scene.setGame(demo);
  scene.setAutoOrbit(true);
  runMenuDemo(demo, epoch);
}

function boot() {
  document.body.dataset.skin = settings.skin;
  document.body.style.background = SKINS[settings.skin].board;
  for (const b of document.querySelectorAll('#menu-skins button')) {
    b.classList.toggle('active', b.dataset.skin === settings.skin);
  }
  for (const b of document.querySelectorAll('#menu-modes button')) {
    b.classList.toggle('active', b.dataset.mode === setup.mode);
  }

  startMenuDemo();
  showScreen('screen-menu');
  syncOptionInputs();
  fitSceneRect();

  // Réactive le son au premier geste (politique navigateur).
  const kick = () => {
    audio.ensure();
    if (audio.musicOn) audio.startMusic();
    window.removeEventListener('pointerdown', kick);
  };
  window.addEventListener('pointerdown', kick, { once: true });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  initAutoUpdater();
  $('#btn-ps-close')?.addEventListener('click', () => {
    stopPlayerEventRec();
    audio.play('click');
    closeModal('#modal-player-sounds');
    buildSetup();
  });
}

/* -------------------------------------------------------------------- */
/* Personnalisation des sons & enregistrements par joueur et événement  */
/* -------------------------------------------------------------------- */

const PLAYER_SOUND_EVENTS = [
  ['capture', 'Capture (Kill)'],
  ['exit', 'Sortie de la maison'],
  ['six', 'Faire un 6'],
  ['finish', 'Pion rentré'],
  ['win', 'Victoire'],
  ['block', 'Bouclier qui bloque'],
  ['stuck', 'Tour bloqué'],
  ['forfeit', 'Trois 6 (tour perdu)'],
];

let psActiveColor = 'red';
let psRecorder = null;

function stopPlayerEventRec() {
  if (!psRecorder) return;
  const r = psRecorder;
  clearTimeout(r.timer);
  try { if (r.mr.state !== 'inactive') r.mr.stop(); } catch {}
  for (const t of r.stream.getTracks()) t.stop();
  psRecorder = null;
  renderPlayerSoundsModal();
}

async function togglePlayerEventRec(color, eventName) {
  if (psRecorder) {
    const same = psRecorder.color === color && psRecorder.eventName === eventName;
    stopPlayerEventRec();
    if (same) return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Micro non disponible sur cet appareil', 2200);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) =>
      MediaRecorder.isTypeSupported?.(m),
    );
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
    const chunks = [];
    mr.ondataavailable = (ev) => { if (ev.data?.size > 0) chunks.push(ev.data); };
    mr.onstop = () => {
      for (const t of stream.getTracks()) t.stop();
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') return;
        const val = `custom:${reader.result}`;
        (playerSounds[color] ??= {})[eventName] = val;
        audio.setPlayerEventSound(color, eventName, val);
        savePlayerSounds();
        audio.ensure();
        audio.playMeme(eventName, color);
        renderPlayerSoundsModal();
      };
      reader.readAsDataURL(blob);
    };
    const timer = setTimeout(() => stopPlayerEventRec(), 3500);
    psRecorder = { color, eventName, mr, stream, timer };
    mr.start();
    audio.vibrate(14, 0.7);
    renderPlayerSoundsModal();
  } catch {
    toast('Autorisez le micro pour enregistrer votre son', 2400);
  }
}

function openPlayerSoundsModal(color = 'red') {
  psActiveColor = color;
  renderPlayerSoundsModal();
  openModal('#modal-player-sounds');
}

function renderPlayerSoundsModal() {
  const skin = SKINS[settings.skin];
  $('#ps-title').textContent = `Sons de ${COLOR_LABELS[psActiveColor]}`;
  const tabs = $('#ps-color-tabs');
  tabs.innerHTML = COLORS.map(
    (c) => `<button type="button" class="ps-tab${c === psActiveColor ? ' active' : ''}" data-c="${c}" style="--tcol:${skin.colors[c].base}"><i></i>${COLOR_LABELS[c]}</button>`,
  ).join('');
  for (const b of tabs.querySelectorAll('.ps-tab')) {
    b.onclick = () => {
      stopPlayerEventRec();
      psActiveColor = b.dataset.c;
      audio.play('click');
      renderPlayerSoundsModal();
    };
  }

  const list = $('#ps-event-list');
  list.innerHTML = PLAYER_SOUND_EVENTS.map(([ev, label]) => {
    const cur = audio.getPlayerEventSound(psActiveColor, ev);
    const isCustom = typeof cur === 'string' && cur.startsWith('custom:');
    const isRec = psRecorder?.color === psActiveColor && psRecorder?.eventName === ev;
    const currentClip = typeof cur === 'string' && cur.startsWith('clip:') ? cur.slice(5) : '';
    const clipOpts = MEME_CATALOG.filter((m) => audio.isMemeAllowed(m.id) || m.id === currentClip)
      .map((m) => `<option value="clip:${m.id}" ${audio.isMemeAllowed(m.id) ? '' : 'disabled'}>${m.category === 'spicy' ? '[Potes] ' : ''}${m.label}</option>`)
      .join('');
    return `
      <div class="ps-row">
        <div class="ps-row-top">
          <span>${label}</span>
          ${isCustom ? '<small style="color:#3ddc84">Voix enregistrée</small>' : ''}
        </div>
        <div class="ps-controls">
          <select class="ps-select" data-ev="${ev}">
            <option value="auto">Aléatoire (défaut)</option>
            <option value="classic">Classique (sans voix)</option>
            <option value="off">Coupé</option>
            ${isCustom ? '<option value="__custom__" selected>🎙️ Ma voix enregistrée</option>' : ''}
            ${clipOpts}
          </select>
          <button type="button" class="p-vbtn ps-rec${isRec ? ' recording' : isCustom ? ' saved' : ''}" data-ev="${ev}" title="Enregistrer ma voix">${isRec ? '⏹' : '🎙️'}</button>
          <button type="button" class="p-vbtn ps-prev" data-ev="${ev}" title="Écouter">▶</button>
        </div>
      </div>`;
  }).join('');

  for (const sel of list.querySelectorAll('.ps-select')) {
    const ev = sel.dataset.ev;
    const cur = audio.getPlayerEventSound(psActiveColor, ev);
    if (!cur.startsWith('custom:')) sel.value = cur;
    sel.onchange = () => {
      const val = sel.value;
      if (val === '__custom__') return;
      if (val === 'auto') {
        if (playerSounds[psActiveColor]) delete playerSounds[psActiveColor][ev];
      } else {
        (playerSounds[psActiveColor] ??= {})[ev] = val;
      }
      audio.setPlayerEventSound(psActiveColor, ev, val);
      savePlayerSounds();
      renderPlayerSoundsModal();
    };
  }
  for (const btn of list.querySelectorAll('.ps-rec')) {
    btn.onclick = () => togglePlayerEventRec(psActiveColor, btn.dataset.ev);
  }
  for (const btn of list.querySelectorAll('.ps-prev')) {
    btn.onclick = () => {
      audio.ensure();
      const ev = btn.dataset.ev;
      const cur = audio.getPlayerEventSound(psActiveColor, ev);
      if (cur.startsWith('clip:')) audio.previewMeme(cur.slice(5));
      else audio.playMeme(ev, psActiveColor);
    };
  }
}

/* -------------------------------------------------------------------- */
/* Mise à jour OTA intégrée à l'APK (sans retélécharger l'APK)          */
/* -------------------------------------------------------------------- */

function initAutoUpdater() {
  const btnOpen = $('#btn-update-menu');
  const btnCheck = $('#btn-update-check');
  const btnClose = $('#btn-update-close');
  const inputUrl = $('#update-url');
  const elStatus = $('#update-status');
  const elVer = $('#update-version');

  const getUpdater = () => (typeof window !== 'undefined' ? window.AndroidUpdater : null);

  const refreshMeta = () => {
    const up = getUpdater();
    if (up) {
      try {
        const info = JSON.parse(up.getInfo());
        elVer.textContent = `Version installée : ${info.version || 'locale'}${info.hasOta ? ' (OTA)' : ''}`;
        if (!inputUrl.value && info.serverUrl) inputUrl.value = info.serverUrl;
      } catch {}
    } else {
      fetch('version.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((v) => {
          if (v?.version) elVer.textContent = `Version web : ${v.version}`;
        })
        .catch(() => {});
    }
  };

  window.__onUpdateStatus = (ev) => {
    if (!ev) return;
    if (elStatus) elStatus.textContent = ev.message || ev.status;
    if (ev.status === 'updated') {
      toast('Mise à jour installée !', 2000);
      btnOpen?.classList.remove('has-update');
    } else if (ev.status === 'up-to-date') {
      btnOpen?.classList.remove('has-update');
    }
  };

  btnOpen?.addEventListener('click', () => {
    audio.play('open');
    refreshMeta();
    openModal('#modal-update');
  });

  btnClose?.addEventListener('click', () => {
    audio.play('click');
    closeModal('#modal-update');
  });

  btnCheck?.addEventListener('click', () => {
    audio.play('click');
    const up = getUpdater();
    if (up) {
      const url = inputUrl.value.trim();
      up.checkAndApply(url);
    } else {
      elStatus.textContent = 'Actualisation web en cours…';
      location.reload();
    }
  });

  // Vérification automatique silencieuse au lancement de l'APK si un serveur OTA est configuré
  const up = getUpdater();
  if (up) {
    try {
      const info = JSON.parse(up.getInfo());
      if (info.serverUrl) {
        setTimeout(() => up.checkAndApply(info.serverUrl), 1800);
      }
    } catch {}
  }
}

boot();
