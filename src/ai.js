/**
 * Ludo Shift — intelligence artificielle (pure : ne dépend que du moteur).
 *
 * Trois niveaux :
 *   easy   — mouvements presque au hasard, n'utilise jamais les pouvoirs
 *   normal — heuristique bruitée, pouvoirs 6 fois sur 10
 *   hard   — heuristique fine, pouvoirs systématiques
 */
import { POS_HOME, POS_YARD, SAFE_INDICES, trackIndexOf } from './board.js';

export const LEVELS = ['easy', 'normal', 'hard'];

const LEVEL_PARAMS = {
  easy: { jitter: 240, weight: 0.25, powers: 0, boostGain: 140, rerollUseful: 4, shieldNeed: 40 },
  normal: { jitter: 70, weight: 0.85, powers: 0.6, boostGain: 95, rerollUseful: 3, shieldNeed: 16 },
  hard: { jitter: 10, weight: 1, powers: 1, boostGain: 55, rerollUseful: 2, shieldNeed: 9 },
};

const params = (level) => LEVEL_PARAMS[level] ?? LEVEL_PARAMS.normal;

/** Valeur d'un pion située à `pos` (servant à peser les risques). */
const tokenValue = (pos) => pos * 0.55 + 22;

/**
 * Score d'un mouvement : plus haut = meilleur. Indépendant du niveau.
 */
export function scoreMove(game, move) {
  const mover = game.moverColor;
  const owner = game.players.get(mover);
  let s = 0;

  const realCaptures = [];
  const blocks = [];
  for (const c of move.captures) {
    const ct = game.players.get(c.color).tokens[c.tokenId];
    (ct.shield ? blocks : realCaptures).push(ct);
  }

  if (move.kind === 'finish') s += 150;
  for (const ct of realCaptures) s += 105 + ct.pos * 0.8;
  s -= blocks.length * 20;

  if (move.kind === 'exit') {
    const onBoard = owner.tokens.filter((t) => t.pos > POS_YARD && t.pos < POS_HOME).length;
    s += onBoard < 2 ? 80 : 48;
  }
  if (move.kind === 'home') s += 42;

  if (move.to >= 0 && move.to <= 50) {
    const idx = trackIndexOf(mover, move.to);
    const safe = SAFE_INDICES.has(idx);
    if (move.kind === 'move' && safe) s += 26;
    if (!safe) s -= game.dangerAt(mover, move.to) * tokenValue(move.to);
    if (move.energy) s += 20;
    if (move.kind !== 'exit') s += Math.min(game.countAhead(mover, move.to), 3) * 6;
  }

  // Fuir une menace pèse presque autant que le danger lui-même.
  if (move.from >= 0 && move.from <= 50) {
    s += game.dangerAt(mover, move.from) * tokenValue(move.from) * 0.9;
  }

  s += move.to * 0.3;
  return s;
}

export function chooseMove(game, moves, level = 'normal', rng = Math.random) {
  if (!moves.length) return null;
  const P = params(level);
  let best = null;
  let bestScore = -Infinity;
  for (const m of moves) {
    const score = scoreMove(game, m) * P.weight + (rng() * 2 - 1) * P.jitter;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** Pion à protéger en priorité, ou null si aucun ne le mérite. */
export function pickShieldTarget(game, level = 'normal') {
  let best = null;
  let bestValue = 0;
  for (const t of game.shieldTargets()) {
    const tok = game.players.get(t.color).tokens[t.tokenId];
    const danger = game.dangerAt(t.color, tok.pos);
    if (danger <= 0) continue;
    const value = danger * (tok.pos * 0.6 + 14);
    if (value > bestValue) {
      bestValue = value;
      best = t;
    }
  }
  return bestValue >= params(level).shieldNeed ? best : null;
}

/**
 * Décide du pouvoir à utiliser ce tour (un seul) :
 *   { kind: 'reroll' } | { kind: 'boost' } | { kind: 'shield', color, tokenId } | null
 */
export function planPowers(game, moves, level = 'normal', rng = Math.random) {
  if (!game.rules.powers) return null;
  const P = params(level);
  if (P.powers <= 0 || rng() > P.powers) return null;

  // 1. Relance quand on est bloqué et qu'un nouveau lancer a de bonnes chances de servir.
  if (moves.length === 0 && game.canUsePower('reroll')) {
    if (game.countUsefulRolls() >= P.rerollUseful) return { kind: 'reroll' };
  }

  // 2. Boost quand il débloque une situation nettement meilleure.
  if (game.canUsePower('boost')) {
    const boosted = game.legalMovesFor(game.die + 2, false);
    if (boosted.length) {
      const best = moves.length ? Math.max(...moves.map((m) => scoreMove(game, m))) : -60;
      const bestBoosted = Math.max(...boosted.map((m) => scoreMove(game, m)));
      const threshold = moves.length ? P.boostGain : 0;
      if (bestBoosted - best >= threshold) return { kind: 'boost' };
    }
  }

  // 3. Bouclier sur le pion le plus menacé.
  if (game.canUsePower('shield')) {
    const target = pickShieldTarget(game, level);
    if (target) return { kind: 'shield', ...target };
  }

  return null;
}
