/**
 * Ludo Shift — tests du moteur de règles et de l'IA (sans dépendance).
 *   node tests/run.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COLORS,
  TRACK,
  START_INDEX,
  HOME_CELLS,
  SAFE_INDICES,
  ENERGY_INDICES,
  arcOwnerOfIndex,
  trackIndexOf,
  POS_YARD,
  POS_HOME,
} from '../src/board.js';
import { LudoGame, MAX_ENERGY, TEAM_OF } from '../src/engine.js';
import { chooseMove, planPowers, scoreMove } from '../src/ai.js';
import * as THREE from 'three';
import { LudoScene, throwVelocity } from '../src/scene.js';
import { AudioFX, MEME_CATALOG, MEME_META, MEME_FILES, MEME_BANKS } from '../src/audio.js';
import { SKINS } from '../src/skins.js';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures.push({ name, e });
    console.log(`  FAIL ${name}\n       ${e.message}`);
  }
}

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dé truqué qui sort toujours la même valeur. */
const rigged = (die) => () => (die - 0.5) / 6;
/** Dé truqué qui sort une suite de valeurs puis 6. */
const sequence = (values) => {
  let i = 0;
  return () => (values[Math.min(i++, values.length - 1)] - 0.5) / 6;
};

function makeGame(mode, colors = COLORS, opts = {}) {
  const players = colors.map((color) => ({
    color,
    kind: opts.kinds?.[color] ?? 'bot',
    name: color,
  }));
  return new LudoGame({ mode, players, options: opts.options, rng: opts.rng, startWith: opts.startWith });
}

/** Place directement les pions d'une couleur (raccourci de test). */
function place(game, color, positions) {
  const p = game.players.get(color);
  positions.forEach((pos, i) => {
    p.tokens[i].pos = pos;
  });
  p.finishedCount = positions.filter((pos) => pos === POS_HOME).length;
}

/* -------------------------------------------------------------------- */
console.log('\nPlateau');

test('la piste compte 52 cases uniques, toutes sur la croix', () => {
  assert.equal(TRACK.length, 52);
  assert.equal(new Set(TRACK.map((c) => `${c.col},${c.row}`)).size, 52);
  for (const { col, row } of TRACK) {
    const onCross =
      (col >= 6 && col <= 8 && (row <= 5 || row >= 9)) ||
      (row >= 6 && row <= 8 && (col <= 5 || col >= 9));
    assert.ok(onCross, `case hors croix : ${col},${row}`);
  }
});

test('les cases de départ touchent le yard de leur couleur', () => {
  assert.deepEqual(TRACK[START_INDEX.red], { col: 6, row: 13 });
  assert.deepEqual(TRACK[START_INDEX.green], { col: 1, row: 6 });
  assert.deepEqual(TRACK[START_INDEX.yellow], { col: 8, row: 1 });
  assert.deepEqual(TRACK[START_INDEX.blue], { col: 13, row: 8 });
});

test('8 cases sûres : 4 départs et 4 étoiles', () => {
  assert.equal(SAFE_INDICES.size, 8);
  assert.deepEqual(TRACK[(START_INDEX.red + 8) % 52], { col: 2, row: 8 });
  assert.deepEqual(TRACK[(START_INDEX.green + 8) % 52], { col: 6, row: 2 });
  assert.deepEqual(TRACK[(START_INDEX.yellow + 8) % 52], { col: 12, row: 6 });
  assert.deepEqual(TRACK[(START_INDEX.blue + 8) % 52], { col: 8, row: 12 });
});

test('4 cases énergie symétriques, à 5 cases de chaque départ, non sûres', () => {
  assert.equal(ENERGY_INDICES.size, 4);
  const expected = { red: [5, 8], green: [6, 5], yellow: [9, 6], blue: [8, 9] };
  for (const c of COLORS) {
    const idx = trackIndexOf(c, 5);
    assert.ok(ENERGY_INDICES.has(idx));
    assert.ok(!SAFE_INDICES.has(idx));
    assert.deepEqual([TRACK[idx].col, TRACK[idx].row], expected[c]);
    assert.equal(arcOwnerOfIndex(idx), c);
  }
});

test('les 4 arcs de 13 cases couvrent la piste sans chevauchement', () => {
  const counts = Object.fromEntries(COLORS.map((c) => [c, 0]));
  for (let i = 0; i < 52; i++) counts[arcOwnerOfIndex(i)] += 1;
  assert.deepEqual(counts, { red: 13, green: 13, yellow: 13, blue: 13 });
});

test('les couloirs de sortie font 5 cases hors piste, orientées vers le centre', () => {
  const trackKeys = new Set(TRACK.map((c) => `${c.col},${c.row}`));
  for (const c of COLORS) {
    assert.equal(HOME_CELLS[c].length, 5);
    for (const cell of HOME_CELLS[c]) assert.ok(!trackKeys.has(`${cell.col},${cell.row}`));
    const last = HOME_CELLS[c][4];
    const dist = Math.abs(last.col - 7) + Math.abs(last.row - 7);
    assert.equal(dist, 2);
  }
});

test('un pion parcourt 51 cases de piste puis 5 cases de couloir', () => {
  const g = makeGame('shift', ['red', 'yellow']);
  for (const c of ['red', 'yellow']) {
    const idx50 = trackIndexOf(c, 50);
    const idx49 = trackIndexOf(c, 49);
    assert.equal((idx50 - idx49 + 52) % 52, 1);
    assert.equal(arcOwnerOfIndex(idx50), c);
  }
  assert.equal(g.players.get('red').tokens.length, 4);
});

/* -------------------------------------------------------------------- */
console.log('\nSortie des pions');

test('Classique : on ne sort qu\'avec un 6', () => {
  const g1 = makeGame('classic', ['red', 'yellow'], { rng: rigged(1) });
  g1.roll();
  assert.equal(g1.legalMoves().length, 0);

  const g2 = makeGame('classic', ['red', 'yellow'], { rng: rigged(6) });
  g2.roll();
  const moves = g2.legalMoves();
  assert.equal(moves.length, 4);
  assert.ok(moves.every((m) => m.kind === 'exit' && m.to === 0));
});

test('Classique reste sans pouvoirs ni énergie malgré les options', () => {
  const g = new LudoGame({ mode: 'classic',
    players: ['red', 'yellow'].map((color) => ({ color })),
    options: { powers: true, energyCells: true, easyExit: true, guaranteedExit: true, catchUp: true },
    rng: rigged(1) });
  assert.equal(g.rules.powers, false);
  assert.equal(g.rules.energyCells, false);
  assert.deepEqual(g.rules.exitOn, [6]);
  g.roll();
  assert.equal(g.legalMoves().length, 0);
});

test('Sprint et Tactique proposent des règles distinctes', () => {
  const sprint = makeGame('sprint', ['red', 'yellow']);
  const tactics = makeGame('tactics', ['red', 'yellow']);
  assert.equal(sprint.rules.tokens, 2);
  assert.equal(sprint.rules.powers, false);
  assert.equal(tactics.rules.tokens, 4);
  assert.equal(tactics.rules.powers, true);
  assert.deepEqual(tactics.rules.exitOn, [6]);
});

test('les options de variante modifient réellement les règles', () => {
  const g = new LudoGame({ mode: 'shift',
    players: ['red', 'yellow'].map((color) => ({ color })),
    options: { powers: false, easyExit: false, guaranteedExit: false, catchUp: true, captureBonus: false } });
  assert.equal(g.rules.powers, false);
  assert.equal(g.rules.energyCells, false);
  assert.equal(g.rules.catchUp, false);
  assert.equal(g.rules.guaranteedExit, false);
  assert.deepEqual(g.rules.exitOn, [6]);
  assert.equal(g.rules.captureBonus, false);
});

test('désactiver les cases énergie supprime leur gain', () => {
  const g = new LudoGame({ mode: 'shift',
    players: ['red', 'yellow'].map((color) => ({ color })),
    options: { energyCells: false }, rng: rigged(3) });
  place(g, 'red', [2, -1, -1, -1]);
  g.roll();
  const move = g.legalMoves().find((m) => m.tokenId === 0);
  assert.equal(move.energy, false);
  assert.equal(g.applyMove(move).energyGain, 0);
});

test('Shift : on sort avec un 1 ou un 6', () => {
  for (const die of [1, 6]) {
    const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(die) });
    g.roll();
    assert.equal(g.legalMoves().length, 4);
  }
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  g.roll();
  assert.equal(g.legalMoves().length, 0);
});

test('un 6, une capture ou un pion rentré offrent un lancer bonus', () => {
  const g = makeGame('classic', ['red', 'yellow'], { rng: sequence([6, 3, 1]) });
  g.roll();
  assert.equal(g.applyMove(g.legalMoves()[0]).extraRoll, true);
  g.endTurn(true);
  assert.equal(g.actor.color, 'red');
  g.roll(); // 3
  assert.equal(g.applyMove(g.legalMoves()[0]).extraRoll, false);
  g.endTurn(false);
  assert.equal(g.actor.color, 'yellow');
});

test('il faut un compte exact pour rentrer un pion', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(2) });
  place(g, 'red', [55, 54, -1, -1]);
  g.roll();
  const moves = g.legalMoves();
  assert.deepEqual(moves.map((m) => [m.tokenId, m.to, m.kind]), [[1, 56, 'finish']]);
  const res = g.applyMove(moves[0]);
  assert.equal(res.finished, true);
  assert.equal(res.extraRoll, true);
  assert.equal(g.players.get('red').finishedCount, 1);
});

test('trois 6 d\'affilée font perdre le tour', () => {
  const g = makeGame('classic', ['red', 'yellow'], { rng: rigged(6) });
  place(g, 'red', [0, -1, -1, -1]);
  for (let i = 0; i < 2; i++) {
    assert.equal(g.roll().forfeited, false);
    g.applyMove(g.legalMoves()[0]);
    g.endTurn(true);
  }
  const third = g.roll();
  assert.equal(third.value, 6);
  assert.equal(third.forfeited, true);
  assert.equal(g.legalMoves().length, 0);
  g.endTurn(false);
  assert.equal(g.actor.color, 'yellow');
  assert.equal(g.roll().forfeited, false);
});

test('Classique : un 6 sans déplacement possible garde le lancer bonus', () => {
  const g = makeGame('classic', ['red', 'yellow'], { rng: sequence([6, 2]) });
  place(g, 'red', [55, 55, 55, 55]);
  assert.equal(g.roll().value, 6);
  assert.equal(g.legalMoves().length, 0);
  g.passTurn();
  assert.equal(g.actor.color, 'red');
  assert.equal(g.phase, 'roll');
  assert.equal(g.roll().value, 2);
  assert.equal(g.legalMoves().length, 0);
  g.passTurn();
  assert.equal(g.actor.color, 'yellow');
});

test('sortie garantie après trois tours sans mouvement possible', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  for (let i = 0; i < 3; i++) {
    assert.equal(g.actor.color, 'red');
    g.roll();
    assert.equal(g.legalMoves().length, 0);
    g.passTurn();
    g.roll(); // jaune, même dé : bloqué lui aussi
    g.passTurn();
  }
  assert.equal(g.players.get('red').blockedStreak, 3);
  g.roll();
  const moves = g.legalMoves();
  assert.equal(moves.length, 4);
  assert.ok(moves.every((m) => m.kind === 'exit'));
  g.applyMove(moves[0]);
  assert.equal(g.players.get('red').blockedStreak, 0);
});

/* -------------------------------------------------------------------- */
console.log('\nCaptures, cases et énergie');

/** Joueur jaune dont le pion 0 se trouve 3 cases devant le départ rouge. */
function hunterSetup(mode = 'shift', die = 3) {
  const g = makeGame(mode, ['red', 'yellow'], { rng: rigged(die) });
  place(g, 'red', [0, -1, -1, -1]);
  place(g, 'yellow', [29, -1, -1, -1]);
  return g;
}

test('capture : le pion adverse repart au yard et rapporte 1 ϟ', () => {
  const g = hunterSetup();
  g.roll();
  const move = g.legalMoves().find((m) => m.tokenId === 0);
  assert.equal(move.captures.length, 1);
  const res = g.applyMove(move);
  assert.deepEqual(res.captured, [{ color: 'yellow', tokenId: 0 }]);
  assert.equal(g.players.get('yellow').tokens[0].pos, POS_YARD);
  assert.equal(g.players.get('red').energy, 1);
  assert.equal(res.extraRoll, true);
});

test('Classique : la capture ne donne pas d\'énergie', () => {
  const g = makeGame('classic', ['red', 'yellow'], { rng: rigged(3) });
  place(g, 'red', [0, -1, -1, -1]);
  place(g, 'yellow', [29, -1, -1, -1]);
  g.roll();
  g.applyMove(g.legalMoves()[0]);
  assert.equal(g.players.get('red').energy, 0);
});

test('case énergie : +1 ϟ en finissant dessus, +2 avec une capture sur place', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  place(g, 'red', [2, -1, -1, -1]);
  g.roll();
  const res = g.applyMove(g.legalMoves()[0]);
  assert.equal(res.energyGain, 1);
  assert.equal(g.players.get('red').energy, 1);

  const g2 = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  place(g2, 'red', [2, -1, -1, -1]);
  place(g2, 'yellow', [31, -1, -1, -1]); // même case : rouge p=5 ↔ jaune p=31
  assert.equal(trackIndexOf('yellow', 31), trackIndexOf('red', 5));
  g2.roll();
  const res2 = g2.applyMove(g2.legalMoves()[0]);
  assert.equal(res2.captured.length, 1);
  assert.equal(res2.energyGain, 2);
  assert.equal(g2.players.get('red').energy, 2);
});

test('l\'énergie est plafonnée à 3', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  place(g, 'red', [2, -1, -1, -1]);
  place(g, 'yellow', [31, -1, -1, -1]);
  g.players.get('red').energy = 3;
  g.roll();
  g.applyMove(g.legalMoves()[0]);
  assert.equal(g.players.get('red').energy, MAX_ENERGY);
});

test('pas de capture sur une case sûre (départ adverse ou étoile)', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(6) });
  place(g, 'red', [-1, -1, -1, -1]);
  place(g, 'yellow', [26, 34, -1, -1]); // 26 = départ rouge, 34 = étoile rouge
  assert.equal(trackIndexOf('yellow', 26), START_INDEX.red);
  assert.equal(trackIndexOf('yellow', 34), (START_INDEX.red + 8) % 52);
  g.roll();
  assert.equal(g.legalMoves()[0].captures.length, 0);
  g.applyMove(g.legalMoves()[0]);
  assert.equal(g.players.get('yellow').tokens[0].pos, 26);
});

/* -------------------------------------------------------------------- */
console.log('\nPouvoirs');

test('Bouclier : bloque une capture, se consomme, ne rapporte rien à l\'attaquant', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: sequence([4, 3]) });
  place(g, 'red', [0, -1, -1, -1]);
  place(g, 'yellow', [29, 20, -1, -1]);
  g.players.get('yellow').energy = 1;

  g.turnIndex = g.order.indexOf('yellow');
  g.roll(); // jaune joue 4
  const res = g.usePower('shield', { color: 'yellow', tokenId: 0 });
  assert.equal(res.ok, true);
  assert.equal(g.players.get('yellow').energy, 0);
  assert.equal(g.players.get('yellow').tokens[0].shield, true);
  assert.equal(g.usePower('boost').ok, false, 'un seul pouvoir par tour');
  g.applyMove(g.legalMoves().find((m) => m.tokenId === 1));
  g.endTurn(false);
  assert.equal(g.players.get('yellow').tokens[0].shield, true, 'actif pendant le tour adverse');

  assert.equal(g.actor.color, 'red');
  g.roll(); // rouge joue 3 → tombe sur le pion protégé
  const res2 = g.applyMove(g.legalMoves()[0]);
  assert.deepEqual(res2.blocked, [{ color: 'yellow', tokenId: 0 }]);
  assert.equal(res2.captured.length, 0);
  assert.equal(res2.energyGain, 0);
  assert.equal(res2.extraRoll, false);
  assert.equal(g.players.get('yellow').tokens[0].pos, 29, 'le pion protégé reste en place');
  assert.equal(g.players.get('yellow').tokens[0].shield, false, 'bouclier consommé');
});

test('Bouclier : expire au début du prochain tour de son lanceur', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: sequence([4, 2, 2, 2]) });
  place(g, 'red', [0, -1, -1, -1]);
  place(g, 'yellow', [10, -1, -1, -1]);
  g.players.get('yellow').energy = 1;
  g.turnIndex = g.order.indexOf('yellow');

  g.roll(); // 4
  g.usePower('shield', { color: 'yellow', tokenId: 0 });
  g.applyMove(g.legalMoves()[0]); // 10 → 14
  g.endTurn(false);
  assert.equal(g.players.get('yellow').tokens[0].shield, true);

  g.roll(); // rouge 2
  g.applyMove(g.legalMoves()[0]);
  g.endTurn(false);
  assert.equal(g.actor.color, 'yellow');
  assert.equal(g.players.get('yellow').tokens[0].shield, false);
});

test('Bouclier : refusé sans énergie, hors piste, ou sur une cible invalide', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(4) });
  place(g, 'red', [0, 53, -1, -1]);
  g.roll();
  assert.equal(g.usePower('shield', { color: 'red', tokenId: 0 }).ok, false, 'pas d\'énergie');
  g.players.get('red').energy = 1;
  assert.equal(g.usePower('shield', { color: 'red', tokenId: 1 }).ok, false, 'dans le couloir');
  assert.equal(g.usePower('shield', { color: 'red', tokenId: 2 }).ok, false, 'au yard');
  assert.equal(g.usePower('shield', { color: 'red', tokenId: 0 }).ok, true);
  assert.equal(g.players.get('red').energy, 0);
});

test('Boost : +2 cases, pas de lancer bonus même si le total fait 6, un seul pouvoir', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(4) });
  place(g, 'red', [2, -1, -1, -1]);
  g.players.get('red').energy = 2;
  g.roll();
  assert.equal(g.legalMoves()[0].to, 6);
  const res = g.usePower('boost');
  assert.equal(res.ok, true);
  assert.equal(g.die, 6);
  assert.equal(g.players.get('red').energy, 0);
  assert.deepEqual(g.legalMoves().map((m) => [m.tokenId, m.to]), [[0, 8]]);
  assert.equal(g.usePower('shield').ok, false);
  const out = g.applyMove(g.legalMoves()[0]);
  assert.equal(out.extraRoll, false, 'un 6 obtenu par Boost ne redonne pas la main');
});

test('Boost : refusé sans mouvement possible avec la nouvelle valeur', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  g.players.get('red').energy = 2;
  g.roll();
  assert.equal(g.usePower('boost').ok, false, 'tous les pions au yard');
  assert.equal(g.players.get('red').energy, 2);
  place(g, 'red', [54, -1, -1, -1]);
  g.players.get('red').energy = 0;
});

test('Relance : nouveau résultat imposé, coût 2, un seul pouvoir', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: sequence([3, 6]) });
  g.players.get('red').energy = 2;
  g.roll();
  assert.equal(g.die, 3);
  const res = g.usePower('reroll');
  assert.equal(res.ok, true);
  assert.equal(g.die, 6);
  assert.equal(g.players.get('red').energy, 0);
  assert.equal(g.usePower('boost').ok, false);
  const moves = g.legalMoves();
  assert.ok(moves.every((m) => m.kind === 'exit'));
  assert.equal(g.applyMove(moves[0]).extraRoll, true, 'un vrai 6 donne le lancer bonus');
});

test('Relance : un troisième 6 fait perdre le tour', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: sequence([6, 6, 2, 6]) });
  place(g, 'red', [0, 0 + 6, -1, -1]);
  g.players.get('red').energy = 3;

  g.roll(); // 6
  g.applyMove(g.legalMoves()[1]); // 6 → 12
  g.endTurn(true);
  g.roll(); // 6
  g.applyMove(g.legalMoves().find((m) => m.tokenId === 1));
  g.endTurn(true);
  g.roll(); // 2
  assert.equal(g.forfeited, false);
  const res = g.usePower('reroll'); // → 6
  assert.equal(res.ok, true);
  assert.equal(res.forfeited, true);
  assert.equal(g.legalMoves().length, 0);
});

/* -------------------------------------------------------------------- */
console.log('\nCoups de pouce');

test('ϟ de rattrapage : une seule fois, aux adversaires sans pion rentré', () => {
  const g = makeGame('shift', COLORS, { rng: sequence([1, 1, 1, 1, 1, 1, 1, 1]) });
  place(g, 'red', [55, POS_HOME, -1, -1]);
  g.roll();
  const res = g.applyMove(g.legalMoves()[0]);
  assert.deepEqual(res.catchUp.sort(), ['blue', 'green', 'yellow']);
  assert.equal(g.players.get('green').energy, 1);
  assert.equal(g.players.get('red').energy, 0);

  // Un troisième pion rentré, ou un cadeau déjà reçu : plus rien.
  const g2 = makeGame('shift', COLORS, { rng: rigged(1) });
  place(g2, 'red', [55, POS_HOME, POS_HOME, -1]);
  g2.roll();
  assert.deepEqual(g2.applyMove(g2.legalMoves()[0]).catchUp, []);

  const g3 = makeGame('shift', COLORS, { rng: rigged(1) });
  place(g3, 'red', [55, POS_HOME, -1, -1]);
  for (const c of ['green', 'yellow', 'blue']) g3.players.get(c).catchUpUsed = true;
  g3.roll();
  assert.deepEqual(g3.applyMove(g3.legalMoves()[0]).catchUp, []);
});

/** État aléatoire cohérent pour l'IA. */
function randomState(mode, rng) {
  const colors = mode === 'duo' ? COLORS : COLORS.slice(0, 2 + Math.floor(rng() * 3));
  const g = new LudoGame({
    mode,
    players: colors.map((color) => ({ color, kind: 'bot', name: color })),
    rng,
  });
  for (const c of g.order) {
    const p = g.players.get(c);
    p.energy = Math.floor(rng() * 4);
    const positions = [];
    for (let i = 0; i < p.tokens.length; i++) {
      const r = rng();
      if (r < 0.3) positions.push(POS_YARD);
      else if (r < 0.9) positions.push(Math.floor(rng() * 51));
      else positions.push(51 + Math.floor(rng() * 5));
    }
    place(g, c, positions);
  }
  return g;
}

test('l\'IA renvoie toujours un mouvement légal', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 300; i++) {
    const g = randomState('shift', rng);
    g.roll();
    const moves = g.legalMoves();
    for (const level of ['easy', 'normal', 'hard']) {
      const move = chooseMove(g, moves, level, rng);
      if (moves.length) assert.ok(moves.includes(move));
      else assert.equal(move, null);
    }
  }
});

test('l\'IA ne propose que des pouvoirs utilisables', () => {
  const rng = mulberry32(11);
  const seen = { reroll: 0, boost: 0, shield: 0 };
  for (let i = 0; i < 600; i++) {
    const g = randomState(rng() < 0.5 ? 'shift' : 'duo', rng);
    g.roll();
    const plan = planPowers(g, g.legalMoves(), 'hard', rng);
    if (!plan) continue;
    seen[plan.kind] += 1;
    assert.equal(g.canUsePower(plan.kind), true, plan.kind);
    if (plan.kind === 'shield') {
      assert.ok(g.shieldTargets().some((t) => t.color === plan.color && t.tokenId === plan.tokenId));
    }
  }
  assert.ok(seen.reroll > 0 && seen.boost > 0 && seen.shield > 0, JSON.stringify(seen));
});

test('l\'IA préfère capturer plutôt qu\'avancer un autre pion', () => {
  const g = makeGame('shift', ['red', 'yellow'], { rng: rigged(3) });
  place(g, 'red', [0, 52, -1, -1]);
  place(g, 'yellow', [29, -1, -1, -1]);
  g.roll();
  const moves = g.legalMoves();
  const capture = moves.find((m) => m.tokenId === 0);
  const other = moves.find((m) => m.tokenId === 1);
  assert.ok(capture.captures.length === 1 && other);
  assert.ok(scoreMove(g, capture) > scoreMove(g, other));
  assert.equal(chooseMove(g, moves, 'hard', () => 0.5).tokenId, 0);
});

test('l\'IA « easy » n\'utilise jamais les pouvoirs', () => {
  const rng = mulberry32(3);
  for (let i = 0; i < 100; i++) {
    const g = randomState('shift', rng);
    g.roll();
    assert.equal(planPowers(g, g.legalMoves(), 'easy', rng), null);
  }
});

/* -------------------------------------------------------------------- */
console.log('\nSimulations');

function checkInvariants(g) {
  for (const c of g.order) {
    const p = g.players.get(c);
    assert.ok(p.energy >= 0 && p.energy <= MAX_ENERGY, `énergie hors bornes (${p.energy})`);
    assert.equal(p.tokens.length, g.rules.tokens);
    const finished = p.tokens.filter((t) => t.pos === POS_HOME).length;
    assert.equal(p.finishedCount, finished, 'finishedCount incohérent');
    for (const t of p.tokens) {
      assert.ok(t.pos >= POS_YARD && t.pos <= POS_HOME, `position invalide (${t.pos})`);
      if (t.shield) assert.ok(t.pos >= 0 && t.pos <= 50, 'bouclier hors piste');
    }
    if (!g.rules.teams) {
      assert.equal(p.rank > 0, finished === g.rules.tokens, 'classement incohérent');
    }
  }
}

/**
 * Joue une partie entière. `decide` applique pouvoirs et mouvement, et renvoie
 * le résultat d'applyMove ou null si rien n'a été joué.
 */
function playOut(mode, seed, decide, maxTurns = 30000) {
  const rng = mulberry32(seed);
  const count = mode === 'duo' ? 4 : 2 + (seed % 3);
  const g = new LudoGame({
    mode,
    players: COLORS.slice(0, count).map((color) => ({ color, kind: 'bot', name: color })),
    rng,
  });
  let turns = 0;
  while (!g.over && turns < maxTurns) {
    turns += 1;
    const roll = g.roll();
    if (roll.forfeited) {
      g.endTurn(false);
    } else {
      const result = decide(g, rng);
      if (g.over) break;
      if (g.forfeited) g.endTurn(false);
      else if (result) g.endTurn(result.extraRoll);
      else g.passTurn();
    }
    checkInvariants(g);
  }
  assert.ok(g.over, `partie ${mode} non terminée après ${turns} tours`);
  if (g.rules.teams) {
    for (const c of g.order) assert.ok([1, 2].includes(g.players.get(c).rank));
  }
  return turns;
}

/** Décideur au hasard : pouvoirs inclus, moitié du temps. */
function randomDecide(g, rng) {
  if (g.rules.powers && rng() < 0.5) {
    const kinds = ['shield', 'boost', 'reroll'].filter((k) => g.canUsePower(k));
    if (kinds.length) {
      const kind = kinds[Math.floor(rng() * kinds.length)];
      if (kind === 'shield') {
        const targets = g.shieldTargets();
        g.usePower(kind, targets[Math.floor(rng() * targets.length)]);
      } else {
        g.usePower(kind);
      }
    }
  }
  if (g.forfeited) return null;
  const legal = g.legalMoves();
  if (!legal.length) return null;
  return g.applyMove(legal[Math.floor(rng() * legal.length)]);
}

/** Décideur IA : plan de pouvoirs puis mouvement le mieux noté. */
function botDecide(level) {
  return (g, rng) => {
    const plan = planPowers(g, g.legalMoves(), level, rng);
    if (plan) {
      if (plan.kind === 'shield') g.usePower('shield', plan);
      else g.usePower(plan.kind);
    }
    if (g.forfeited) return null;
    const legal = g.legalMoves();
    if (!legal.length) return null;
    return g.applyMove(chooseMove(g, legal, level, rng));
  };
}

function average(mode, games, decide) {
  let total = 0;
  for (let i = 0; i < games; i++) total += playOut(mode, i * 7919 + 1, decide);
  return total / games;
}

for (const mode of ['classic', 'shift', 'rush', 'duo']) {
  test(`200 parties aléatoires en mode ${mode} se terminent sans état invalide`, () => {
    console.log(`       (moyenne : ${average(mode, 200, randomDecide).toFixed(0)} lancers par partie)`);
  });
}

for (const mode of ['classic', 'shift', 'rush', 'duo']) {
  test(`40 parties entre IA « hard » en mode ${mode}`, () => {
    console.log(`       (moyenne : ${average(mode, 40, botDecide('hard')).toFixed(0)} lancers par partie)`);
  });
}

/* -------------------------------------------------------------------- */
console.log('\nAnimation');
test('les vibrations de rebond restent actives sans les sons et sont espacées', () => {
  const audio = new AudioFX();
  audio.sfxOn = false;
  audio._lastDieHaptic = -1000;
  const pulses = [];
  audio.vibrate = (duration) => pulses.push(duration);
  audio.vibrateFor = () => {};
  audio.play('dieBounce', { strength: 0.8 });
  audio.play('dieBounce', { strength: 0.8 });
  assert.equal(pulses.length, 1);
  assert.equal(pulses[0], 21);
});

test('la passerelle haptique Android native est utilisée au toucher du dé', () => {
  const prevWin = globalThis.window;
  const impacts = [];
  globalThis.window = {
    AndroidHaptics: {
      impact: (ms, amp) => impacts.push({ ms, amp }),
      pattern: () => {},
    },
  };
  try {
    const audio = new AudioFX();
    audio.vibrate(18, 0.78);
    assert.equal(impacts.length, 1);
    assert.equal(impacts[0].ms, 18);
    assert.ok(impacts[0].amp >= 190);
  } finally {
    globalThis.window = prevWin;
  }
});

test('les sons mèmes algériens existent tous sur disque et respectent le réglage memesOn', () => {
  for (const id of MEME_FILES) {
    const file = path.join(process.cwd(), 'sounds', `${id}.mp3`);
    assert.ok(fs.existsSync(file), `fichier manquant : sounds/${id}.mp3`);
    assert.ok(fs.statSync(file).size > 4000, `fichier trop petit : sounds/${id}.mp3`);
  }
  for (const bank of Object.values(MEME_BANKS)) {
    for (const clip of bank.clips) {
      assert.ok(MEME_FILES.includes(clip), `clip non déclaré : ${clip}`);
    }
  }
  const audio = new AudioFX();
  // Par défaut en mode 'clean' (Famille) : aucun mème 'spicy' ne doit être autorisé
  assert.equal(audio.memeMode, 'clean');
  for (const eventName of Object.keys(MEME_BANKS)) {
    const allowed = audio.getAllowedClips(eventName);
    assert.ok(allowed.length >= 1, `au moins un mème famille requis pour ${eventName}`);
    for (const id of allowed) {
      assert.equal(MEME_META[id].category, 'clean', `${id} ne doit pas jouer en mode Famille`);
    }
  }
  // En mode 'spicy' (Entre potes) : les mèmes classés spicy deviennent disponibles
  audio.setMemeMode('spicy');
  assert.ok(audio.getAllowedClips('capture').some((id) => MEME_META[id].category === 'spicy'));
  // Désactivation individuelle d'un mème
  audio.setDisabledMemes(['cheh']);
  assert.equal(audio.isMemeAllowed('cheh'), false);
  // Désactivation totale
  audio.setMemeMode('off');
  assert.equal(audio.playMeme('capture'), false);
  audio.setCustomKill('red', 'data:audio/webm;base64,AAAA');
  assert.equal(audio.hasCustomKill('red'), true);
  audio.setCustomKill('red', null);
  assert.equal(audio.hasCustomKill('red'), false);
  // Son dédié par joueur et par événement + thème Bois classique
  audio.setPlayerEventSound('yellow', 'exit', 'clip:okhroj');
  assert.equal(audio.getPlayerEventSound('yellow', 'exit'), 'clip:okhroj');
  audio.setPlayerEventSound('yellow', 'exit', 'auto');
  assert.equal(audio.getPlayerEventSound('yellow', 'exit'), 'auto');
  assert.equal(SKINS.wood.woodBoard, true);
});

try {
  // Vérifie que le lancer d'un robot déplace franchement le dé à travers le plateau (au moins 2.5 cases)
  let maxTravel = 0;
  for (let i = 0; i < 6; i++) {
    const die = new THREE.Mesh();
    die.position.set(0, 0.78, 0);
    const scene = {
      die, dieSize: 1.56, dieColor: 'green', dieRestQuat: new THREE.Quaternion(),
      dieRestPos: die.position.clone(), epoch: 0, speed: 1,
      canvas: { clientWidth: 390, clientHeight: 844 },
      _screenOnBoard: () => new THREE.Vector3(0, 0, 0),
      _pendingThrow: null,
      skin: { colors: { green: { base: '#19ad52' } } },
      setDieColor: () => {}, _ring: () => {}, onDieBounce: () => {},
      tween: ({ onUpdate }) => {
        for (const t of [0.25, 0.5, 0.75, 1]) {
          onUpdate(t);
          maxTravel = Math.max(maxTravel, Math.hypot(die.position.x, die.position.z));
        }
        return Promise.resolve();
      },
    };
    await LudoScene.prototype.rollDie.call(scene, (i % 6) + 1, 'green', { bot: true });
  }
  assert.ok(maxTravel > 2.5, `le lancer robot doit parcourir le plateau (obtenu ${maxTravel.toFixed(2)})`);
  passed += 1;
  console.log('  ok   le lancer des robots déplace franchement le dé sur le plateau');
} catch (e) {
  failures.push({ name: 'lancer robot réaliste', e });
  console.log(`  FAIL lancer robot réaliste\n       ${e.message}`);
}
try {
  const g = makeGame('classic', ['red', 'yellow'], { rng: sequence([6, 3]) });
  g.roll();
  const result = g.applyMove(g.legalMoves()[0]);
  const group = new THREE.Group();
  const view = { group, busy: false, bobbing: false };
  const scene = {
    epoch: 0,
    tokens: new Map([['red:0', view]]),
    cellCenter: LudoScene.prototype.cellCenter,
    homeSlot: LudoScene.prototype.homeSlot,
    _homeRank: LudoScene.prototype._homeRank,
    onStep: () => {},
    tween: ({ onUpdate }) => { onUpdate?.(1); return Promise.resolve(); },
    syncPositions: () => {},
  };
  await LudoScene.prototype.animateMove.call(scene, result.token, result.from, result.to, g);
  assert.equal(view.busy, false);
  assert.deepEqual(group.position.toArray(), scene.cellCenter('red', 0).toArray());
  g.endTurn(true);
  g.roll();
  const next = g.applyMove(g.legalMoves().find((m) => m.tokenId === 0));
  await LudoScene.prototype.animateMove.call(scene, next.token, next.from, next.to, g);
  assert.deepEqual(group.position.toArray(), scene.cellCenter('red', 3).toArray());
  passed += 1;
  console.log('  ok   un pion sort puis avance de trois cases sur le plateau 3D');
} catch (e) {
  failures.push({ name: 'animation du pion', e });
  console.log(`  FAIL animation du pion\n       ${e.message}`);
}

try {
  const velocity = throwVelocity([
    { x: 0, y: 0, t: 0 },
    { x: 80, y: 0, t: 400 },
    { x: 160, y: 0, t: 440 },
  ]);
  assert.ok(velocity.x > 1.5, 'la vitesse du dernier geste compte davantage que la traînée lente');
  passed += 1;
  console.log('  ok   la vitesse du lâcher suit le dernier mouvement du doigt');
} catch (e) {
  failures.push({ name: 'vitesse tactile', e });
  console.log(`  FAIL vitesse tactile\n       ${e.message}`);
}

try {
  const makeScene = (duration) => {
    const die = new THREE.Mesh();
    die.position.set(0, 0.59, 0);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 140);
    camera.position.set(0, 25, 10);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const scene = {
      die, dieSize: 1.18, dieColor: 'red', dieRestQuat: new THREE.Quaternion(),
      dieRestPos: die.position.clone(), epoch: 0, speed: 1,
      camera, raycaster: new THREE.Raycaster(), _v2: new THREE.Vector2(),
      canvas: { clientWidth: 500, clientHeight: 500 },
      _screenOnBoard: (x, y) => new THREE.Vector3((x - 250) / 25, 0, (y - 250) / 25),
      _pendingThrow: { x: 250, y: 250, vx: 100 / duration, vy: 0 },
      skin: { colors: { red: { base: '#ff0000' } } },
      setDieColor: () => {}, _ring: () => {}, onDieBounce: () => {},
      tween: ({ onUpdate }) => {
        onUpdate(0.12);
        scene.earlyDistance = Math.hypot(die.position.x, die.position.z);
        onUpdate(1);
        return Promise.resolve();
      },
    };
    return scene;
  };
  const slow = makeScene(400);
  const fast = makeScene(80);
  await LudoScene.prototype.rollDie.call(slow, 4, 'red');
  await LudoScene.prototype.rollDie.call(fast, 4, 'red');
  assert.ok(fast.earlyDistance > slow.earlyDistance * 1.5);
  assert.deepEqual(fast.die.position.toArray(), fast.dieRestPos.toArray());
  passed += 1;
  console.log('  ok   le geste rapide lance plus loin et le dé reste à sa position finale');
} catch (e) {
  failures.push({ name: 'force du lancer', e });
  console.log(`  FAIL force du lancer\n       ${e.message}`);
}

try {
  // Vérifie que pour les 6 faces (1..6), le dé atterrit directement sur la bonne face
  // sans jamais changer de chiffre en fin de course (t = 0.88 vs t = 1.0).
  const FACE_LOCAL_NORMALS = {
    1: new THREE.Vector3(0, 1, 0),
    6: new THREE.Vector3(0, -1, 0),
    3: new THREE.Vector3(1, 0, 0),
    4: new THREE.Vector3(-1, 0, 0),
    2: new THREE.Vector3(0, 0, 1),
    5: new THREE.Vector3(0, 0, -1),
  };
  const topFaceOf = (q) => {
    let best = 1;
    let bestY = -Infinity;
    for (let f = 1; f <= 6; f++) {
      const y = FACE_LOCAL_NORMALS[f].clone().applyQuaternion(q).y;
      if (y > bestY) {
        bestY = y;
        best = f;
      }
    }
    return { face: best, y: bestY };
  };
  for (let val = 1; val <= 6; val++) {
    for (let trial = 0; trial < 5; trial++) {
      const die = new THREE.Mesh();
      die.position.set(0, 0.78, 0);
      let nearEndTop = null;
      const scene = {
        die, dieSize: 1.56, dieColor: 'red', dieRestQuat: new THREE.Quaternion(),
        dieRestPos: die.position.clone(), epoch: 0, speed: 1,
        canvas: { clientWidth: 390, clientHeight: 844 },
        _screenOnBoard: () => new THREE.Vector3(0, 0, 0),
        _pendingThrow: null,
        skin: { colors: { red: { base: '#ff0000' } } },
        setDieColor: () => {}, _ring: () => {}, onDieBounce: () => {},
        tween: ({ onUpdate }) => {
          onUpdate(0.92);
          nearEndTop = topFaceOf(die.quaternion);
          onUpdate(1);
          return Promise.resolve();
        },
      };
      await LudoScene.prototype.rollDie.call(scene, val, 'red');
      const finalTop = topFaceOf(die.quaternion);
      assert.equal(finalTop.face, val, `la face finale doit être ${val}`);
      assert.ok(finalTop.y > 0.999, `le dé doit être parfaitement à plat pour ${val}`);
      assert.equal(nearEndTop.face, val, `le dé ne doit pas changer de face après l'atterrissage (${val})`);
    }
  }
  passed += 1;
  console.log('  ok   le dé atterrit directement sur le bon chiffre sans changer de face après sa chute');
} catch (e) {
  failures.push({ name: 'cohérence de la face du dé', e });
  console.log(`  FAIL cohérence de la face du dé\n       ${e.message}`);
}

test('pourcentage de progression et fin à 2 gagnants (le perdant a le plus petit %)', () => {
  const g = makeGame('classic', ['red', 'green', 'yellow', 'blue'], {
    options: { endAtTwo: true },
    rng: sequence([1, 1]),
  });
  assert.equal(g.progressOf('red'), 0);
  const red = g.players.get('red');
  red.tokens[0].pos = POS_HOME;
  red.tokens[1].pos = POS_HOME;
  red.tokens[2].pos = POS_HOME;
  red.tokens[3].pos = POS_HOME - 1;
  red.finishedCount = 3;
  const green = g.players.get('green');
  green.tokens[0].pos = POS_HOME;
  green.tokens[1].pos = POS_HOME;
  green.tokens[2].pos = POS_HOME;
  green.tokens[3].pos = POS_HOME - 1;
  green.finishedCount = 3;
  const yellow = g.players.get('yellow');
  yellow.tokens[0].pos = POS_HOME;
  yellow.tokens[1].pos = POS_HOME;
  yellow.finishedCount = 2;
  assert.equal(g.progressOf('yellow'), 50);
  assert.equal(g.progressOf('blue'), 0);

  g.roll();
  const r1 = g.applyMove(g.legalMoves()[0]);
  assert.equal(r1.completed, true);
  assert.equal(r1.gameOver, false);
  assert.equal(red.rank, 1);
  assert.equal(g.progressOf('red'), 100);
  g.endTurn(false);

  g.roll();
  const r2 = g.applyMove(g.legalMoves()[0]);
  assert.equal(r2.completed, true);
  assert.equal(r2.gameOver, true);
  assert.equal(green.rank, 2);
  assert.equal(yellow.rank, 3);
  assert.equal(g.players.get('blue').rank, 4);
});

/* -------------------------------------------------------------------- */
console.log(`\n${passed} tests réussis, ${failures.length} échec(s)\n`);
if (failures.length) {
  for (const f of failures) console.error(f.name, '\n', f.e.stack, '\n');
  process.exit(1);
}


