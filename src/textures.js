/**
 * Ludo Shift — textures haute définition (plateau réaliste, bois verni,
 * faces de dé sculptées et bump map concave).
 */
import {
  TRACK,
  HOME_CELLS,
  YARD_ORIGIN,
  COLORS,
  START_INDEX,
  SAFE_INDICES,
  ENERGY_INDICES,
  arcOwnerOfIndex,
} from './board.js';
import { lighten, darken, mix, rgba } from './skins.js';

const BOARD_SIZE = 2048;

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, cx, cy, R, r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 ? r : R;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

const BOLT = [
  [0.14, -0.5],
  [-0.26, 0.1],
  [-0.02, 0.1],
  [-0.14, 0.5],
  [0.26, -0.1],
  [0.02, -0.1],
];

/** Case plate aux couleurs imprimées. */
function drawTile(ctx, x, y, s, fill, line, lw) {
  const pad = s * 0.025;
  const rad = s * 0.07;
  const tx = x + pad;
  const ty = y + pad;
  const ts = s - pad * 2;

  roundRectPath(ctx, tx, ty, ts, ts, rad);
  ctx.fillStyle = fill;
  ctx.fill();
  roundRectPath(ctx, tx, ty, ts, ts, rad);
  ctx.strokeStyle = line;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function drawChevron(ctx, cx, cy, dx, dy, size, color, lw) {
  const [px, py] = [-dy, dx];
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - dx * size * 0.5 + px * size * 0.85, cy - dy * size * 0.5 + py * size * 0.85);
  ctx.lineTo(cx + dx * size * 0.65, cy + dy * size * 0.65);
  ctx.lineTo(cx - dx * size * 0.5 - px * size * 0.85, cy - dy * size * 0.5 - py * size * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawYard(ctx, skin, color, tokens, u) {
  const o = YARD_ORIGIN[color];
  const pad = u * 0.04;
  const x = o.col * u + pad;
  const y = o.row * u + pad;
  const s = 6 * u - pad * 2;
  const c = skin.colors[color];
  const outerR = u * 0.68;

  // Zone de départ imprimée, sans relief ni lumière.
  roundRectPath(ctx, x, y, s, s, outerR);
  ctx.fillStyle = c.base;
  ctx.fill();

  // Panneau intérieur clair.
  const inset = 0.72 * u;
  const px = x + inset;
  const py = y + inset;
  const ps = s - 2 * inset;
  const rad = 0.52 * u;

  roundRectPath(ctx, px, py, ps, ps, rad);
  ctx.fillStyle = skin.yardPanel;
  ctx.fill();

  roundRectPath(ctx, px, py, ps, ps, rad);
  ctx.strokeStyle = rgba(c.dark, 0.32);
  ctx.lineWidth = u * 0.04;
  ctx.stroke();

  // Alvéoles creusées pour les pions
  const centers =
    tokens === 2
      ? [
          [1.5, 3],
          [4.5, 3],
        ]
      : [
          [1.5, 1.5],
          [4.5, 1.5],
          [1.5, 4.5],
          [4.5, 4.5],
        ];
  for (const [cx, cy] of centers) {
    const X = o.col * u + cx * u;
    const Y = o.row * u + cy * u;
    const R = 1.02 * u;

    // Emplacement plat du pion.
    ctx.beginPath();
    ctx.arc(X, Y, R, 0, Math.PI * 2);
    ctx.fillStyle = lighten(c.base, 0.78);
    ctx.fill();

    // Anneau central discret
    ctx.beginPath();
    ctx.arc(X, Y, R * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(c.base, 0.22);
    ctx.lineWidth = u * 0.03;
    ctx.stroke();

    // Bordure nette
    ctx.beginPath();
    ctx.arc(X, Y, R, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(c.base, 0.55);
    ctx.lineWidth = u * 0.05;
    ctx.stroke();
  }
}

function drawCenter(ctx, skin, u) {
  const pad = u * 0.06;
  const x0 = 6 * u + pad;
  const y0 = 6 * u + pad;
  const s = 3 * u - pad * 2;
  const cx = 7.5 * u;
  const cy = 7.5 * u;
  const tris = [
    { color: 'yellow', pts: [[x0, y0], [x0 + s, y0]], base: [cx, y0] },
    { color: 'blue', pts: [[x0 + s, y0], [x0 + s, y0 + s]], base: [x0 + s, cy] },
    { color: 'red', pts: [[x0 + s, y0 + s], [x0, y0 + s]], base: [cx, y0 + s] },
    { color: 'green', pts: [[x0, y0 + s], [x0, y0]], base: [x0, cy] },
  ];

  roundRectPath(ctx, x0, y0, s, s, u * 0.26);
  ctx.fillStyle = skin.board;
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, x0, y0, s, s, u * 0.26);
  ctx.clip();

  for (const t of tris) {
    const c = skin.colors[t.color];
    ctx.beginPath();
    ctx.moveTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = c.base;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = u * 0.032;
    ctx.stroke();
  }
  ctx.restore();

  roundRectPath(ctx, x0, y0, s, s, u * 0.26);
  ctx.strokeStyle = skin.line;
  ctx.lineWidth = u * 0.035;
  ctx.stroke();

  // Cercle central imprimé sous le dé 3D.
  const pedR = 0.92 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, pedR, 0, Math.PI * 2);
  ctx.fillStyle = skin.yardPanel;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, pedR * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(skin.brass ?? '#d4a64a', 0.65);
  ctx.lineWidth = u * 0.035;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, pedR, 0, Math.PI * 2);
  ctx.strokeStyle = skin.line;
  ctx.lineWidth = u * 0.028;
  ctx.stroke();
}

const HOME_ENTRY_INDICES = new Map([
  [(START_INDEX.red + 50) % 52, { color: 'red', dir: [0, -1] }],
  [(START_INDEX.green + 50) % 52, { color: 'green', dir: [1, 0] }],
  [(START_INDEX.yellow + 50) % 52, { color: 'yellow', dir: [0, 1] }],
  [(START_INDEX.blue + 50) % 52, { color: 'blue', dir: [-1, 0] }],
]);

export function makeBoardTexture(skin, { energy = true, tokens = 4 } = {}) {
  const S = BOARD_SIZE;
  const u = S / 15;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  const lw = u * 0.022;

  ctx.fillStyle = skin.board;
  ctx.fillRect(0, 0, S, S);

  // Veinage bois chaleureux inspiré des plateaux de Ludo classiques en bois verni
  if (skin.woodBoard) {
    const wood = makeWoodTexture({
      base: skin.board,
      dark: skin.wood.dark,
      light: skin.wood.light,
    });
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.drawImage(wood, 0, 0, S, S);
    ctx.restore();
  }

  for (const c of COLORS) drawYard(ctx, skin, c, tokens, u);

  for (let i = 0; i < 52; i++) {
    const { col, row } = TRACK[i];
    const owner = arcOwnerOfIndex(i);
    const base = skin.colors[owner].base;
    const isEnergy = energy && ENERGY_INDICES.has(i);
    const isSafe = SAFE_INDICES.has(i);
    const isStart = i === START_INDEX[owner];

    const tileFill = isStart
      ? base
      : isEnergy
        ? mix(skin.tile, '#ffca2c', 0.32)
        : skin.tile;
    drawTile(ctx, col * u, row * u, u, tileFill, isStart ? rgba(base, 0.95) : skin.line, lw);

    const cx = (col + 0.5) * u;
    const cy = (row + 0.5) * u;
    if (isEnergy) {
      ctx.beginPath();
      ctx.arc(cx, cy, u * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#fff9e6';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, u * 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = '#f59f00';
      ctx.lineWidth = u * 0.04;
      ctx.stroke();

      const size = u * 0.48;
      ctx.beginPath();
      BOLT.forEach(([bx, by], k) => {
        const X = cx + bx * size;
        const Y = cy + by * size;
        if (k) ctx.lineTo(X, Y);
        else ctx.moveTo(X, Y);
      });
      ctx.closePath();
      ctx.fillStyle = '#d97706';
      ctx.fill();
    } else if (isSafe) {
      starPath(ctx, cx, cy, u * 0.31, u * 0.13);
      ctx.fillStyle = isStart ? skin.star : base;
      ctx.fill();

      starPath(ctx, cx, cy, u * 0.31, u * 0.13);
      ctx.strokeStyle = isStart ? skin.starOutline : rgba(base, 0.45);
      ctx.lineWidth = lw;
      ctx.stroke();

      if (isStart) {
        ctx.beginPath();
        ctx.arc(cx, cy, u * 0.41, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = u * 0.042;
        ctx.stroke();
      }
    } else if (HOME_ENTRY_INDICES.has(i)) {
      const entry = HOME_ENTRY_INDICES.get(i);
      drawChevron(ctx, cx, cy, entry.dir[0], entry.dir[1], u * 0.22, base, u * 0.075);
    }
  }

  const dirs = { green: [1, 0], yellow: [0, 1], blue: [-1, 0], red: [0, -1] };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const c of COLORS) {
    const [dx, dy] = dirs[c];
    for (const { col, row } of HOME_CELLS[c]) {
      drawTile(ctx, col * u, row * u, u, skin.colors[c].base, skin.line, lw);
      const cx = (col + 0.5) * u;
      const cy = (row + 0.5) * u;
      for (const off of [-0.1 * u, 0.12 * u]) {
        drawChevron(ctx, cx + dx * off, cy + dy * off, dx, dy, u * 0.16, 'rgba(255,255,255,0.68)', u * 0.055);
      }
    }
  }

  drawCenter(ctx, skin, u);

  // Fine bordure d'encadrement imprimée (ou filet bois/laiton pour le thème Bois)
  roundRectPath(ctx, lw, lw, S - lw * 2, S - lw * 2, u * 0.22);
  ctx.strokeStyle = skin.woodBoard ? skin.wood.dark : skin.line;
  ctx.lineWidth = skin.woodBoard ? lw * 3.4 : lw * 1.3;
  ctx.stroke();

  if (skin.woodBoard) {
    roundRectPath(ctx, lw * 3.2, lw * 3.2, S - lw * 6.4, S - lw * 6.4, u * 0.18);
    ctx.strokeStyle = rgba(skin.brass ?? '#d9a93c', 0.72);
    ctx.lineWidth = lw * 1.1;
    ctx.stroke();
  }

  return canvas;
}

/** Bois verni réaliste pour le cadre du plateau. */
export function makeWoodTexture(w) {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = w.base;
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 20; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = 100 + Math.random() * 280;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  for (let i = 0; i < 160; i++) {
    const x = Math.random() * S;
    const amp = 2 + Math.random() * 10;
    const period = 160 + Math.random() * 440;
    const phase = Math.random() * Math.PI * 2;
    ctx.beginPath();
    for (let y = -8; y <= S + 8; y += 8) {
      const xx = x + Math.sin((y / period) * Math.PI * 2 + phase) * amp;
      if (y < 0) ctx.moveTo(xx, y);
      else ctx.lineTo(xx, y);
    }
    ctx.strokeStyle = Math.random() < 0.55 ? w.dark : w.light;
    ctx.globalAlpha = 0.06 + Math.random() * 0.14;
    ctx.lineWidth = 1 + Math.random() * 2.8;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

const PIPS = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.5, 0.5],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  6: [
    [0.27, 0.23],
    [0.73, 0.23],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.77],
    [0.73, 0.77],
  ],
};

/** Face de dé 3D teintée aux couleurs du joueur actif (512×512) avec points blancs creusés haute lisibilité. */
export function makeDieFace(value, bodyColor) {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Corps du dé intégralement à la couleur du joueur dont c'est le tour
  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, S, S);

  const g = ctx.createRadialGradient(S * 0.42, S * 0.38, S * 0.08, S / 2, S / 2, S * 0.76);
  g.addColorStop(0, lighten(bodyColor, 0.14));
  g.addColorStop(0.62, bodyColor);
  g.addColorStop(1, darken(bodyColor, 0.22));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Léger filet intérieur sur la face pour souligner le biseau 3D du cube
  roundRectPath(ctx, S * 0.075, S * 0.075, S * 0.85, S * 0.85, S * 0.13);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = S * 0.014;
  ctx.stroke();

  const rimDark = darken(bodyColor, 0.56);
  for (const [px, py] of PIPS[value]) {
    const X = px * S;
    const Y = py * S;
    const R = value === 1 ? S * 0.158 : S * 0.112;

    // Alvéole creusée sombre autour du point blanc (contraste parfait même sur le jaune)
    ctx.beginPath();
    ctx.arc(X, Y + R * 0.05, R * 1.08, 0, Math.PI * 2);
    ctx.fillStyle = rimDark;
    ctx.fill();

    // Point blanc ivoire net et lumineux
    const p = ctx.createRadialGradient(X - R * 0.18, Y - R * 0.18, R * 0.06, X, Y, R);
    p.addColorStop(0, '#ffffff');
    p.addColorStop(0.76, '#fbfaf6');
    p.addColorStop(1, '#e4dfd4');
    ctx.beginPath();
    ctx.arc(X, Y, R, 0, Math.PI * 2);
    ctx.fillStyle = p;
    ctx.fill();
  }
  return canvas;
}

/** Bump map (hauteur) pour creuser physiquement les points du dé 3D. */
export function makeDieBumpMap(value) {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);

  for (const [px, py] of PIPS[value]) {
    const X = px * S;
    const Y = py * S;
    const R = value === 1 ? S * 0.14 : S * 0.102;
    const g = ctx.createRadialGradient(X, Y, R * 0.15, X, Y, R * 1.05);
    g.addColorStop(0, '#181818');
    g.addColorStop(0.72, '#353535');
    g.addColorStop(1, '#ffffff');
    ctx.beginPath();
    ctx.arc(X, Y, R * 1.05, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }
  return canvas;
}

/** Disque flou (halos, particules). */
export function makeGlowTexture(size = 128, inner = 0.1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * inner, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
