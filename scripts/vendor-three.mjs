/**
 * Recopie Three.js (build + deux modules d'appoint) dans vendor/three/.
 *   npm install && npm run vendor
 * Le dossier vendor/ est livré : cette étape n'est utile que pour changer de version.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'three');
const dst = join(root, 'vendor', 'three');

const files = [
  ['build/three.module.js', 'three.module.js'],
  ['build/three.core.js', 'three.core.js'],
  ['examples/jsm/geometries/RoundedBoxGeometry.js', 'addons/geometries/RoundedBoxGeometry.js'],
  ['examples/jsm/environments/RoomEnvironment.js', 'addons/environments/RoomEnvironment.js'],
  ['LICENSE', 'LICENSE'],
];

for (const [from, to] of files) {
  mkdirSync(dirname(join(dst, to)), { recursive: true });
  copyFileSync(join(src, from), join(dst, to));
  console.log('vendor/three/' + to);
}
