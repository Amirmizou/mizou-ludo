/**
 * Ludo Shift — moteur de règles (pur : ni DOM ni rendu, testable dans Node).
 *
 * Un tour se déroule ainsi :
 *   roll()        → le dé est lancé (phase « move »)
 *   usePower()    → facultatif : Bouclier, Boost ou Relance (un seul par tour)
 *   applyMove()   → le pion choisi avance, captures et énergie résolues
 *   endTurn()     → tour suivant, ou lancer bonus si applyMove l'a décidé
 *   passTurn()    → aucun mouvement possible
 */
import {
  COLORS,
  COLOR_LABELS,
  POS_YARD,
  POS_HOME,
  trackIndexOf,
  SAFE_INDICES,
  isEnergyCell,
  opposite,
  mod52,
} from './board.js';

export const RULESETS = Object.freeze({
  classic: {
    id: 'classic',
    label: 'Classique',
    tokens: 4,
    powers: false,
    energyCells: false,
    exitOn: [6],
    guaranteedExit: false,
    catchUp: false,
    captureBonus: true,
    teams: false,
  },
  sprint: {
    id: 'sprint', label: 'Sprint', tokens: 2, powers: false,
    energyCells: false, exitOn: [6], guaranteedExit: false,
    catchUp: false, teams: false,
    captureBonus: true,
  },
  tactics: {
    id: 'tactics', label: 'Tactique', tokens: 4, powers: true,
    energyCells: true, exitOn: [6], guaranteedExit: false,
    catchUp: false, teams: false,
    captureBonus: true,
  },
  shift: {
    id: 'shift',
    label: 'Shift',
    tokens: 4,
    powers: true,
    energyCells: true,
    exitOn: [1, 6],
    guaranteedExit: true,
    catchUp: true,
    captureBonus: true,
    teams: false,
  },
  rush: {
    id: 'rush',
    label: 'Rush',
    tokens: 2,
    powers: true,
    energyCells: true,
    exitOn: [1, 6],
    guaranteedExit: true,
    catchUp: true,
    captureBonus: true,
    teams: false,
  },
  duo: {
    id: 'duo',
    label: 'Duo 2 vs 2',
    tokens: 4,
    powers: true,
    energyCells: true,
    exitOn: [1, 6],
    guaranteedExit: true,
    catchUp: true,
    captureBonus: true,
    teams: true,
  },
});

export const POWERS = Object.freeze({
  shield: Object.freeze({ cost: 1 }),
  boost: Object.freeze({ cost: 2 }),
  reroll: Object.freeze({ cost: 2 }),
});

export const MAX_ENERGY = 3;
export const BLOCKED_STREAK_FOR_EXIT = 3;
export const SIXES_FOR_FORFEIT = 3;

/** Équipes du mode Duo : Rouge + Jaune contre Vert + Bleu. */
export const TEAM_OF = Object.freeze({ red: 'A', yellow: 'A', green: 'B', blue: 'B' });

export class LudoGame {
  /**
   * @param {object} opts
   * @param {string} opts.mode      classic | sprint | tactics | shift | rush | duo
   * @param {Array}  opts.players   [{ color, kind: 'human' | 'bot', name }]
   * @param {string} [opts.startWith] couleur du joueur qui commence
   * @param {() => number} [opts.rng] générateur aléatoire (0 ≤ n < 1)
   */
  constructor({ mode = 'shift', players, options = {}, startWith = null, rng = Math.random } = {}) {
    const preset = RULESETS[mode];
    if (!preset) throw new Error(`Mode inconnu : ${mode}`);
    // Classique et Sprint restent des règles fixes, sans bonus stratégiques.
    const fixed = mode === 'classic' || mode === 'sprint';
    const baseRules = fixed ? preset : {
      ...preset,
      tokens: options.shortGame ? 2 : preset.tokens,
      powers: options.powers ?? preset.powers,
      energyCells: options.powers === false ? false : (options.energyCells ?? preset.energyCells),
      exitOn: (options.easyExit ?? preset.exitOn.includes(1)) ? [1, 6] : [6],
      guaranteedExit: options.guaranteedExit ?? preset.guaranteedExit,
      catchUp: options.powers === false ? false : (options.catchUp ?? preset.catchUp),
      captureBonus: options.captureBonus ?? preset.captureBonus,
      prediction: options.prediction ?? false,
    };
    const rules = {
      ...baseRules,
      endAtTwo: Boolean(options.endAtTwo && !baseRules.teams),
    };
    this.mode = mode;
    this.rules = rules;
    this.rng = rng;

    this.players = new Map();
    for (const p of players) {
      if (!COLORS.includes(p.color) || this.players.has(p.color)) {
        throw new Error('Joueur inconnu ou dupliqué');
      }
      this.players.set(p.color, {
        color: p.color,
        kind: p.kind === 'bot' ? 'bot' : 'human',
        name: p.name ?? COLOR_LABELS[p.color],
        tokens: Array.from({ length: rules.tokens }, (_, i) => ({
          id: i,
          pos: POS_YARD,
          shield: false,
          shieldBy: null,
        })),
        energy: 0,
        powerUsed: false,
        blockedStreak: 0,
        catchUpUsed: false,
        finishedCount: 0,
        predictionUsed: false,
        rank: 0,
      });
    }
    if (this.players.size < 2) throw new Error('Il faut au moins deux joueurs');

    let order = COLORS.filter((c) => this.players.has(c));
    if (startWith && order.includes(startWith)) {
      const i = order.indexOf(startWith);
      order = order.slice(i).concat(order.slice(0, i));
    }
    this.order = order;

    this.turnIndex = 0;
    this.die = 0;
    this.dieNatural = 0;
    this.boosted = false;
    this.sixStreak = 0;
    this.streakBefore = 0;
    this.forfeited = false;
    this.phase = 'roll'; // roll | move | over
    this.over = false;
    this.nextRank = 1;
    this.lastResult = null;
  }

  /* ------------------------------------------------------------------ */
  /* Accès pratiques                                                     */
  /* ------------------------------------------------------------------ */

  get actor() {
    return this.players.get(this.order[this.turnIndex]);
  }

  /** Couleur des pions joués ce tour (le coéquipier en Duo si l'acteur a fini). */
  get moverColor() {
    const a = this.actor;
    if (this.rules.teams && a.finishedCount === this.rules.tokens) return opposite(a.color);
    return a.color;
  }

  get mover() {
    return this.players.get(this.moverColor);
  }

  teammateOf(color) {
    return this.rules.teams ? opposite(color) : null;
  }

  isAllied(a, b) {
    if (a === b) return true;
    return this.rules.teams && TEAM_OF[a] === TEAM_OF[b];
  }

  hasExitRight(actor = this.actor) {
    return this.rules.guaranteedExit && actor.blockedStreak >= BLOCKED_STREAK_FOR_EXIT;
  }

  get canPredict() {
    return Boolean(this.rules.prediction && this.actor.finishedCount > 0 &&
      !this.actor.predictionUsed && this.phase === 'roll' && !this.over);
  }

  predictRoll(value) {
    if (!this.canPredict || !Number.isInteger(value) || value < 1 || value > 6) return { ok: false };
    const actor = this.actor;
    actor.predictionUsed = true;
    const roll = this.roll();
    const result = { ok: true, prediction: value, value: roll.value, correct: roll.value === value,
      forfeited: roll.forfeited, affected: null };
    if (result.correct) {
      const targets = this.order.filter((c) => !this.isAllied(c, actor.color)).flatMap((c) =>
        this.players.get(c).tokens.filter((t) => t.pos >= 0 && t.pos < POS_HOME)
          .map((t) => ({ color: c, tokenId: t.id })),
      );
      if (this.rules.teams) {
        result.correct = false;
        result.reason = 'team';
      }
      if (!targets.length) {
        result.correct = false;
        result.reason = 'no-target';
      } else {
        result.affected = targets[Math.floor(this.rng() * targets.length)];
        this.players.get(result.affected.color).tokens[result.affected.tokenId].pos = POS_YARD;
      }
    }
    if (!result.correct) {
      const tokens = actor.tokens.filter((t) => t.pos === POS_HOME);
      const token = tokens[Math.floor(this.rng() * tokens.length)];
      token.pos = POS_YARD;
      actor.finishedCount -= 1;
      if (actor.rank) actor.rank = 0;
      result.affected = { color: actor.color, tokenId: token.id };
    }
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Lancer                                                              */
  /* ------------------------------------------------------------------ */

  rollValue() {
    return 1 + Math.floor(this.rng() * 6);
  }

  roll() {
    if (this.phase !== 'roll' || this.over) throw new Error('Aucun lancer attendu');
    this.streakBefore = this.sixStreak;
    const value = this.rollValue();
    this.setDie(value);
    return { value, forfeited: this.forfeited };
  }

  /** Applique le résultat d'un vrai lancer (ni Boost ni autre effet). */
  setDie(value) {
    this.die = value;
    this.dieNatural = value;
    this.boosted = false;
    this.sixStreak = this.streakBefore + (value === 6 ? 1 : 0);
    this.forfeited = this.sixStreak >= SIXES_FOR_FORFEIT;
    this.phase = 'move';
  }

  /* ------------------------------------------------------------------ */
  /* Mouvements                                                          */
  /* ------------------------------------------------------------------ */

  /**
   * Mouvements légaux pour une valeur de dé donnée.
   * `natural = false` quand la valeur vient d'un Boost : seul le déplacement
   * est augmenté, sans déclencher la sortie ni le lancer bonus du 6.
   */
  legalMovesFor(value, natural = true, actor = this.actor) {
    const moverColor = this.moverColor;
    const mover = this.players.get(moverColor);
    const canExit =
      (natural && this.rules.exitOn.includes(value)) ||
      (natural && this.hasExitRight(actor));
    const moves = [];

    for (const t of mover.tokens) {
      if (t.pos === POS_HOME) continue;
      if (t.pos === POS_YARD) {
        if (canExit) {
          moves.push({
            tokenId: t.id,
            from: POS_YARD,
            to: 0,
            kind: 'exit',
            captures: this.capturesAt(moverColor, 0),
            energy: this.rules.energyCells && isEnergyCell(moverColor, 0),
          });
        }
        continue;
      }
      const to = t.pos + value;
      if (to > POS_HOME) continue;
      moves.push({
        tokenId: t.id,
        from: t.pos,
        to,
        kind: to === POS_HOME ? 'finish' : to > 50 ? 'home' : 'move',
        captures: this.capturesAt(moverColor, to),
        energy: this.rules.energyCells && to <= 50 && isEnergyCell(moverColor, to),
      });
    }
    return moves;
  }

  legalMoves() {
    if (this.phase !== 'move' || this.forfeited) return [];
    return this.legalMovesFor(this.die, !this.boosted);
  }

  /** Pions adverses présents sur la case d'arrivée (vide si case sûre). */
  capturesAt(moverColor, to) {
    if (to > 50) return [];
    const idx = trackIndexOf(moverColor, to);
    if (SAFE_INDICES.has(idx)) return [];
    const out = [];
    for (const c of this.order) {
      if (this.isAllied(c, moverColor)) continue;
      for (const t of this.players.get(c).tokens) {
        if (t.pos >= 0 && t.pos <= 50 && trackIndexOf(c, t.pos) === idx) {
          out.push({ color: c, tokenId: t.id, shielded: t.shield });
        }
      }
    }
    return out;
  }

  applyMove(move) {
    if (this.phase !== 'move' || this.forfeited) throw new Error('Aucun mouvement attendu');
    const legal = this.legalMoves().find((m) => m.tokenId === move.tokenId);
    if (!legal) throw new Error('Mouvement illégal');

    const actor = this.actor;
    const moverColor = this.moverColor;
    const owner = this.players.get(moverColor);
    const token = owner.tokens[legal.tokenId];

    token.pos = legal.to;
    if (legal.to > 50) token.shield = false;

    const captured = [];
    const blocked = [];
    for (const c of legal.captures) {
      const ct = this.players.get(c.color).tokens[c.tokenId];
      if (ct.shield) {
        ct.shield = false;
        ct.shieldBy = null;
        blocked.push({ color: c.color, tokenId: c.tokenId });
      } else {
        ct.pos = POS_YARD;
        captured.push({ color: c.color, tokenId: c.tokenId });
      }
    }

    const finished = legal.to === POS_HOME;
    if (finished) owner.finishedCount += 1;

    let energyGain = 0;
    if (this.rules.powers) {
      energyGain = captured.length + (legal.energy ? 1 : 0);
      if (energyGain) actor.energy = Math.min(MAX_ENERGY, actor.energy + energyGain);
    }

    // ϟ de rattrapage : un joueur vient de rentrer la moitié de ses pions.
    const catchUp = [];
    if (this.rules.catchUp && finished && owner.finishedCount === this.rules.tokens / 2) {
      for (const c of this.order) {
        const p = this.players.get(c);
        if (this.isAllied(c, moverColor)) continue;
        if (p.finishedCount === 0 && !p.catchUpUsed) {
          p.catchUpUsed = true;
          p.energy = Math.min(MAX_ENERGY, p.energy + 1);
          catchUp.push(c);
        }
      }
    }

    actor.blockedStreak = 0;

    const completed = finished && owner.finishedCount === this.rules.tokens;
    let gameOver = false;
    if (completed) {
      if (this.rules.teams) {
        const ally = this.players.get(this.teammateOf(moverColor));
        if (ally.finishedCount === this.rules.tokens) {
          for (const c of this.order) {
            this.players.get(c).rank = TEAM_OF[c] === TEAM_OF[moverColor] ? 1 : 2;
          }
          gameOver = true;
        }
      } else {
        owner.rank = this.nextRank++;
        const unfinished = this.order.filter((c) => this.players.get(c).rank === 0);
        const finishedPlayers = this.order.length - unfinished.length;
        const stopAtTwo = this.rules.endAtTwo && this.order.length >= 3 && finishedPlayers >= 2;
        if (unfinished.length <= 1 || stopAtTwo) {
          // Classe les joueurs restants par % de progression décroissant : le plus faible % est perdant.
          const rest = [...unfinished].sort((a, b) => this.progressOf(b) - this.progressOf(a));
          for (const c of rest) this.players.get(c).rank = this.nextRank++;
          gameOver = true;
        }
      }
    }
    if (gameOver) {
      this.phase = 'over';
      this.over = true;
    }

    const extraRoll = this.dieNatural === 6 || (this.rules.captureBonus && captured.length > 0) || finished;
    this.lastResult = {
      token: { color: moverColor, tokenId: legal.tokenId },
      from: legal.from,
      to: legal.to,
      kind: legal.kind,
      captured,
      blocked,
      finished,
      energyGain,
      catchUp,
      completed,
      gameOver,
      extraRoll,
    };
    return this.lastResult;
  }

  /** Pourcentage de progression d'un joueur (0 % au nid → 100 % tous les pions rentrés). */
  progressOf(color) {
    const p = this.players.get(color);
    if (!p || !p.tokens.length) return 0;
    const maxSteps = p.tokens.length * (POS_HOME + 1);
    let done = 0;
    for (const t of p.tokens) {
      if (t.pos >= 0) done += Math.min(POS_HOME + 1, t.pos + 1);
    }
    return Math.round((done / maxSteps) * 100);
  }

  /* ------------------------------------------------------------------ */
  /* Pouvoirs                                                            */
  /* ------------------------------------------------------------------ */

  canUsePower(kind, actor = this.actor) {
    if (!this.rules.powers || this.over) return false;
    if (this.phase !== 'move' || this.forfeited) return false;
    if (actor.powerUsed || actor.energy < POWERS[kind].cost) return false;
    if (kind === 'shield') return this.shieldTargets(actor).length > 0;
    return true;
  }

  /** Pions protégeables : les siens, ou ceux de son équipe en Duo. */
  shieldTargets(actor = this.actor) {
    const colors = this.rules.teams
      ? this.order.filter((c) => this.isAllied(c, actor.color))
      : [actor.color];
    const out = [];
    for (const c of colors) {
      for (const t of this.players.get(c).tokens) {
        if (t.pos >= 0 && t.pos <= 50 && !t.shield) out.push({ color: c, tokenId: t.id });
      }
    }
    return out;
  }

  /**
   * Bouclier : cible = { color, tokenId }.
   * Boost / Relance : la cible est ignorée.
   */
  usePower(kind, target = null) {
    if (!POWERS[kind] || !this.canUsePower(kind)) return { ok: false };
    const actor = this.actor;

    if (kind === 'shield') {
      const found = this.shieldTargets().find(
        (t) => t.color === target?.color && t.tokenId === target?.tokenId,
      );
      if (!found) return { ok: false };
      const t = this.players.get(found.color).tokens[found.tokenId];
      t.shield = true;
      t.shieldBy = actor.color;
      actor.energy -= POWERS.shield.cost;
      actor.powerUsed = true;
      return { ok: true, target: found, energy: actor.energy };
    }

    if (kind === 'boost') {
      const value = this.die + 2;
      if (this.legalMovesFor(value, false).length === 0) return { ok: false };
      this.die = value;
      this.boosted = true;
      actor.energy -= POWERS.boost.cost;
      actor.powerUsed = true;
      return { ok: true, die: value, energy: actor.energy };
    }

    // reroll
    actor.energy -= POWERS.reroll.cost;
    actor.powerUsed = true;
    const value = this.rollValue();
    this.setDie(value);
    return { ok: true, die: value, forfeited: this.forfeited, energy: actor.energy };
  }

  /* ------------------------------------------------------------------ */
  /* Fin de tour                                                         */
  /* ------------------------------------------------------------------ */

  /** Aucun mouvement n'a été joué ce tour. */
  passTurn() {
    if (this.rules.guaranteedExit) this.actor.blockedStreak += 1;
    // Un 6 naturel conserve son lancer bonus, même si aucun pion ne peut avancer.
    this.endTurn(this.dieNatural === 6 && !this.forfeited);
  }

  endTurn(extraRoll) {
    if (this.over) return;
    this.forfeited = false;
    this.die = 0;
    this.dieNatural = 0;
    this.boosted = false;

    if (extraRoll) {
      this.phase = 'roll';
      return;
    }

    this.actor.powerUsed = false;
    do {
      this.turnIndex = (this.turnIndex + 1) % this.order.length;
    } while (!this.rules.teams && this.actor.rank > 0);

    this.sixStreak = 0;
    this.phase = 'roll';

    // Les boucliers lancés par ce joueur expirent au début de son nouveau tour.
    for (const c of this.order) {
      for (const t of this.players.get(c).tokens) {
        if (t.shield && t.shieldBy === this.actor.color) {
          t.shield = false;
          t.shieldBy = null;
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Évaluation (pour l'IA et l'interface)                               */
  /* ------------------------------------------------------------------ */

  /**
   * Probabilité estimée (0…1) qu'un pion posé à `pos` soit capturable par un
   * adversaire lors de son prochain tour. 0 sur une case sûre.
   */
  dangerAt(color, pos) {
    if (pos < 0 || pos > 50) return 0;
    const idx = trackIndexOf(color, pos);
    if (SAFE_INDICES.has(idx)) return 0;

    let pNone = 1;
    for (const c of this.order) {
      if (this.isAllied(c, color)) continue;
      const pl = this.players.get(c);
      if (!this.rules.teams && pl.rank > 0) continue;
      let threats = 0;
      let far = 0;
      for (const t of pl.tokens) {
        if (t.pos < 0 || t.pos > 50) continue;
        const d = mod52(idx - trackIndexOf(c, t.pos));
        if (d >= 1 && d <= 6) threats += 1;
        else if (d === 7 || d === 8) far += 1;
      }
      let p = threats ? 1 - Math.pow(5 / 6, threats) : 0;
      if (far && pl.energy >= 2) p += 0.05 * far;
      pNone *= 1 - Math.min(0.95, p);
    }
    return 1 - pNone;
  }

  danger(color, tokenId) {
    return this.dangerAt(color, this.players.get(color).tokens[tokenId].pos);
  }

  /** Nombre de pions adverses situés 1 à 6 cases devant `pos`. */
  countAhead(color, pos) {
    if (pos < 0 || pos > 50) return 0;
    const idx = trackIndexOf(color, pos);
    let n = 0;
    for (const c of this.order) {
      if (this.isAllied(c, color)) continue;
      for (const t of this.players.get(c).tokens) {
        if (t.pos < 0 || t.pos > 50) continue;
        const d = mod52(trackIndexOf(c, t.pos) - idx);
        if (d >= 1 && d <= 6) n += 1;
      }
    }
    return n;
  }

  /** Nombre de valeurs de dé (1…6) qui donneraient au moins un mouvement. */
  countUsefulRolls() {
    let n = 0;
    for (let v = 1; v <= 6; v++) if (this.legalMovesFor(v).length) n += 1;
    return n;
  }
}
