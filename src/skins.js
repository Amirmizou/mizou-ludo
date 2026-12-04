/**
 * Ludo Shift — thèmes visuels haute fidélité (plateau réaliste, pions laqués, décor).
 */
export const SKINS = {
  classic: {
    id: 'classic',
    label: 'Classique',
    bg: '#ebe3d3',
    board: '#ebe3d3',
    boardEdge: '#d8ccb6',
    tile: '#fcf9f2',
    yardPanel: '#fbf8f0',
    line: 'rgba(42, 26, 12, 0.22)',
    star: '#ffffff',
    starOutline: 'rgba(42, 26, 12, 0.28)',
    wood: { base: '#dfd4bf', dark: '#c9bba1', light: '#efe7d6' },
    brass: '#d4a64a',
    tokenBase: '#fffaf0',
    colors: {
      red: { base: '#e03532', light: '#ff9690', dark: '#991816' },
      green: { base: '#19ad52', light: '#7ee8a3', dark: '#0d6b31' },
      yellow: { base: '#f2ae00', light: '#ffe066', dark: '#a87200' },
      blue: { base: '#1f75eb', light: '#87c0ff', dark: '#0f469c' },
    },
  },
  midnight: {
    id: 'midnight',
    label: 'Minuit',
    bg: '#1a202e',
    board: '#1a202e',
    boardEdge: '#131824',
    tile: '#262e42',
    yardPanel: '#131724',
    line: 'rgba(255, 255, 255, 0.14)',
    star: '#ffffff',
    starOutline: 'rgba(0, 0, 0, 0.5)',
    wood: { base: '#1a202e', dark: '#141925', light: '#262e42' },
    brass: '#c49b45',
    tokenBase: '#edf1fa',
    colors: {
      red: { base: '#ff4757', light: '#ffa8b0', dark: '#b31b28' },
      green: { base: '#26de81', light: '#96f7c4', dark: '#0f8f4d' },
      yellow: { base: '#fed330', light: '#ffeb94', dark: '#bf8b00' },
      blue: { base: '#3b95ff', light: '#a8d1ff', dark: '#155ec2' },
    },
  },
  mint: {
    id: 'mint',
    label: 'Menthe',
    bg: '#e3eee9',
    board: '#e3eee9',
    boardEdge: '#cfe0d8',
    tile: '#ffffff',
    yardPanel: '#fcfefd',
    line: 'rgba(16, 44, 34, 0.16)',
    star: '#ffffff',
    starOutline: 'rgba(16, 44, 34, 0.26)',
    wood: { base: '#e3eee9', dark: '#cadcd4', light: '#eff6f3' },
    brass: '#c9a24e',
    tokenBase: '#ffffff',
    colors: {
      red: { base: '#eb4946', light: '#ffa09c', dark: '#b31d1b' },
      green: { base: '#1fb36d', light: '#85e6b7', dark: '#0e7845' },
      yellow: { base: '#f5b818', light: '#ffe073', dark: '#ba8300' },
      blue: { base: '#2186db', light: '#88c6ff', dark: '#11549c' },
    },
  },
  wood: {
    id: 'wood',
    label: 'Bois',
    woodBoard: true,
    bg: '#b98349',
    board: '#d5a870',
    boardEdge: '#7d4a1e',
    tile: '#f7ebd4',
    yardPanel: '#fbf2e0',
    line: 'rgba(64, 34, 12, 0.34)',
    star: '#fffaf0',
    starOutline: 'rgba(64, 34, 12, 0.42)',
    wood: { base: '#9e6734', dark: '#5d3414', light: '#cfa067' },
    brass: '#d9a93c',
    tokenBase: '#fff8ea',
    colors: {
      red: { base: '#c92a2a', light: '#ff8787', dark: '#7c1414' },
      green: { base: '#1b8a44', light: '#6ee097', dark: '#0d5427' },
      yellow: { base: '#e09b00', light: '#ffd859', dark: '#8f5f00' },
      blue: { base: '#1c5fc4', light: '#7cb4ff', dark: '#0e3778' },
    },
  },
};

export const SKIN_IDS = Object.keys(SKINS);

/* -------------------------------------------------------------------- */
/* Utilitaires couleur                                                   */
/* -------------------------------------------------------------------- */

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export const lighten = (hex, t) => mix(hex, '#ffffff', t);
export const darken = (hex, t) => mix(hex, '#000000', t);

/** Version rgba d'une couleur hexadécimale. */
export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
