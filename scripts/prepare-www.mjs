/**
 * Prépare le dossier `www/` pour l'emballage Android (Capacitor)
 * et génère `www/version.json` pour la détection & mise à jour OTA dans l'APK.
 */
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'www');

const FILES = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js'];
const DIRS = ['src', 'vendor', 'icons', 'fonts', 'sounds'];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const file of FILES) {
  await cp(join(root, file), join(out, file));
}
for (const dir of DIRS) {
  await cp(join(root, dir), join(out, dir), { recursive: true });
}

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const list = [];
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) list.push(...(await listFiles(full)));
    else list.push(relative(out, full).replaceAll('\\', '/'));
  }
  return list;
}

const files = (await listFiles(out)).sort();
const version = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const manifest = JSON.stringify({ version, files }, null, 2);
await writeFile(join(out, 'version.json'), manifest);
await writeFile(join(root, 'version.json'), manifest);

console.log(`Dossier www/ prêt (version OTA ${version}, ${files.length} fichiers).`);
