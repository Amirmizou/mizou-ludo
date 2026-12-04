/**
 * Ludo Shift — données du plateau 15×15.
 * Module pur (aucune dépendance) : utilisable dans Node pour les tests.
 *
 * Repère : (col, row) avec (0,0) en haut à gauche du plateau.
 * La piste principale (52 cases) se parcourt dans le sens horaire.
 * Les yards occupent les quatre coins :
 *   vert (haut-gauche), jaune (haut-droit), bleu (bas-droit), rouge (bas-gauche).
 *
 * Position d'un pion (pos) :
 *   -1            yard
 *    0 … 50       piste principale, relative à la case de départ du pion
 *    51 … 55      couloir de sortie (5 cases)
 *    56           maison (terminé)
 */

export const COLORS = ['red', 'green', 'yellow', 'blue'];
export const COLOR_LABELS = { red: 'Rouge', green: 'Vert', yellow: 'Jaune', blue: 'Bleu' };

export const POS_YARD = -1;
export const POS_HOME = 56;

/** Index sur la piste de la case de départ de chaque couleur. */
export const START_INDEX = { red: 39, green: 0, yellow: 13, blue: 26 };

/** Case (col,row) en haut à gauche du yard de chaque couleur. */
export const YARD_ORIGIN = {
  red: { col: 0, row: 9 },
  green: { col: 0, row: 0 },
  yellow: { col: 9, row: 0 },
  blue: { col: 9, row: 9 },
};

export const TRACK = buildTrack();

function buildTrack() {
  const cells = [];
  const push = (col, row) => cells.push({ col, row });

  for (let c = 1; c <= 5; c++) push(c, 6); //   0- 4  bras gauche, ligne du haut →
  for (let r = 5; r >= 0; r--) push(6, r); //   5-10  bras haut, colonne de gauche ↑
  push(7, 0); //                             11     sommet
  for (let r = 0; r <= 5; r++) push(8, r); //  12-17  bras haut, colonne de droite ↓
  for (let c = 9; c <= 14; c++) push(c, 6); // 18-23  bras droit, ligne du haut →
  push(14, 7); //                            24     bord droit
  for (let c = 14; c >= 9; c--) push(c, 8); // 25-30  bras droit, ligne du bas ←
  for (let r = 9; r <= 14; r++) push(8, r); // 31-36  bras bas, colonne de droite ↓
  push(7, 14); //                            37     bas
  for (let r = 14; r >= 9; r--) push(6, r); // 38-43  bras bas, colonne de gauche ↑
  for (let c = 5; c >= 0; c--) push(c, 8); //  44-49  bras gauche, ligne du bas ←
  push(0, 7); //                             50     bord gauche
  push(0, 6); //                             51     bord gauche

  return cells;
}

/** Couloir de sortie : 5 cases, de l'entrée vers le centre. */
export const HOME_CELLS = {
  red: [
    { col: 7, row: 13 },
    { col: 7, row: 12 },
    { col: 7, row: 11 },
    { col: 7, row: 10 },
    { col: 7, row: 9 },
  ],
  green: [
    { col: 1, row: 7 },
    { col: 2, row: 7 },
    { col: 3, row: 7 },
    { col: 4, row: 7 },
    { col: 5, row: 7 },
  ],
  yellow: [
    { col: 7, row: 1 },
    { col: 7, row: 2 },
    { col: 7, row: 3 },
    { col: 7, row: 4 },
    { col: 7, row: 5 },
  ],
  blue: [
    { col: 13, row: 7 },
    { col: 12, row: 7 },
    { col: 11, row: 7 },
    { col: 10, row: 7 },
    { col: 9, row: 7 },
  ],
};

/** Cases sûres : les 4 départs et les 4 étoiles (8 cases après chaque départ). */
export const SAFE_INDICES = new Set(
  COLORS.flatMap((c) => [START_INDEX[c], (START_INDEX[c] + 8) % 52]),
);

/** Cases énergie : une par couleur, 5 cases après son départ. */
export const ENERGY_OFFSET = 5;
export const ENERGY_INDICES = new Set(COLORS.map((c) => (START_INDEX[c] + ENERGY_OFFSET) % 52));

export const mod52 = (n) => ((n % 52) + 52) % 52;

export function trackIndexOf(color, pos) {
  return pos >= 0 && pos <= 50 ? mod52(START_INDEX[color] + pos) : null;
}

/** Case (col,row) correspondant à la position pos d'un pion de la couleur donnée. */
export function cellOf(color, pos) {
  if (pos <= 50) return TRACK[trackIndexOf(color, pos)];
  if (pos < POS_HOME) return HOME_CELLS[color][pos - 51];
  return { col: 7, row: 7 };
}

/**
 * Couleur de la zone (arc de 13 cases + couloir) à laquelle appartient une case
 * de la piste : chaque couleur peint les cases de son entrée de sortie (départ − 2)
 * jusqu'à 10 cases après son départ.
 */
export function arcOwnerOfIndex(idx) {
  const d = mod52(idx + 2);
  for (const c of COLORS) {
    if (mod52(d - START_INDEX[c]) < 13) return c;
  }
  return null;
}

export function opposite(color) {
  return COLORS[(COLORS.indexOf(color) + 2) % 4];
}

export function isEnergyCell(color, pos) {
  return pos >= 0 && pos <= 50 && ENERGY_INDICES.has(trackIndexOf(color, pos));
}

export function isSafePos(color, pos) {
  return pos >= 0 && pos <= 50 && SAFE_INDICES.has(trackIndexOf(color, pos));
}
