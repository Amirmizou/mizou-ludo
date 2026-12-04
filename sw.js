/* Mizou Ludo — réseau d'abord, cache de secours (hors ligne). */
const VERSION = 'mizou-ludo-v16';
const CORE = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'fonts/display-700.woff2',
  'fonts/display-800.woff2',
  'fonts/ui-500.woff2',
  'fonts/ui-700.woff2',
  'fonts/ui-800.woff2',
  'sounds/marhba.mp3',
  'sounds/salam.mp3',
  'sounds/salam_khoya.mp3',
  'sounds/okhroj.mp3',
  'sounds/l3ab.mp3',
  'sounds/qiw.mp3',
  'sounds/cheh.mp3',
  'sounds/darba_zit.mp3',
  'sounds/qabda_bo3bo3.mp3',
  'sounds/dhk.mp3',
  'sounds/dz_rigole.mp3',
  'sounds/chakdir.mp3',
  'sounds/malou.mp3',
  'sounds/arrete_mentir.mp3',
  'sounds/shbik.mp3',
  'sounds/ahrob_tahar.mp3',
  'sounds/dj_rafik.mp3',
  'sounds/samir.mp3',
  'sounds/ayayay.mp3',
  'sounds/shkoun_dakhalni.mp3',
  'sounds/khouya_moussa.mp3',
  'sounds/jeddi.mp3',
  'sounds/la3nat_amoun.mp3',
  'sounds/zaghrouta.mp3',
  'sounds/youyou.mp3',
  'src/main.js',
  'src/board.js',
  'src/engine.js',
  'src/ai.js',
  'src/scene.js',
  'src/audio.js',
  'src/skins.js',
  'src/textures.js',
  'vendor/three/three.module.js',
  'vendor/three/three.core.js',
  'vendor/three/addons/geometries/RoundedBoxGeometry.js',
  'vendor/three/addons/environments/RoomEnvironment.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  // Réseau d'abord : l'app est toujours à jour en ligne ; le cache ne sert qu'hors ligne.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? Response.error())),
  );
});
