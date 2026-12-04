/**
 * Génère les icônes PNG de la PWA (aucune dépendance : PNG écrit à la main).
 *   node scripts/make-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ---------- CRC32 ---------- */
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Fabrique un RGBA carré via une fonction de pixel, puis l'encode en PNG. */
function png(size, pixelFn) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0; // filtre None
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x, y, size);
      raw[p++] = r;
      raw[p++] = g;
      raw[p++] = b;
      raw[p++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- Dessin de l'icône ---------- */
const COLORS = { red: [226, 67, 59], green: [47, 174, 91], yellow: [243, 179, 1], blue: [47, 128, 230] };

function inRounded(x, y, s, r) {
  const cx = Math.min(Math.max(x, r), s - r);
  const cy = Math.min(Math.max(y, r), s - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function inCircle(x, y, cx, cy, r) {
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** Icône plate : quatre bases du Ludo autour d'une croix claire. */
function icon(maskable = false) {
  return (x, y, s) => {
    if (!maskable && !inRounded(x, y, s, s * 0.2)) return [0, 0, 0, 0];
    const paper = [248, 245, 235, 255];
    const inset = s * (maskable ? 0.24 : 0.14);
    const edge = s - inset;
    if (x < inset || x > edge || y < inset || y > edge) return paper;
    const mid = s / 2;
    const gap = s * (maskable ? 0.038 : 0.05);
    if (Math.abs(x - mid) < gap || Math.abs(y - mid) < gap) return paper;
    const name = x < mid ? (y < mid ? 'green' : 'red') : (y < mid ? 'yellow' : 'blue');
    const cx = x < mid ? (inset + mid - gap) / 2 : (mid + gap + edge) / 2;
    const cy = y < mid ? (inset + mid - gap) / 2 : (mid + gap + edge) / 2;
    if (inCircle(x, y, cx, cy, s * (maskable ? 0.032 : 0.042))) return paper;
    return [...COLORS[name], 255];
  };
}

mkdirSync(join(root, 'icons'), { recursive: true });
const out = (name, size, fn) => {
  writeFileSync(join(root, 'icons', name), png(size, fn));
  console.log('icons/' + name);
};

out('icon-192.png', 192, icon());
out('icon-512.png', 512, icon());
out('maskable-512.png', 512, icon(true));

for (const [density, size] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  const dir = join(root, 'android', 'app', 'src', 'main', 'res', `mipmap-${density}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'ic_launcher.png'), png(size, icon()));
  writeFileSync(join(dir, 'ic_launcher_round.png'), png(size, icon()));
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), png(Math.round(size * 2.25), icon(true)));
}
