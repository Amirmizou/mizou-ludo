# Mizou Ludo

Ludo classique en **3D**, pensé pour le mobile — avec une pointe de stratégie : une réserve
d'**énergie** et **trois pouvoirs**. La philosophie : **80 % Ludo classique, 20 % innovation**.

## Jouer

```bash
npm install      # installe Three.js (dev only)
npm start        # → http://localhost:5173
```

Sur téléphone, ouvrez l'adresse affichée par le serveur depuis un appareil du même réseau Wi-Fi
(`PORT=8080 npm start` puis `http://<ip-du-pc>:8080`). L'app est une **PWA** : « Ajouter à
l'écran d'accueil » la rend installable et 100 % hors ligne.

## Les 4 modes

| Mode          | Pions | Pouvoirs | Particularité                          |
| ------------- | ----- | -------- | -------------------------------------- |
| **Shift**     | 4     | ✅       | Énergie + 3 pouvoirs                   |
| **Classique** | 4     | ❌       | Les règles d'origine                   |
| **Rush**      | 2     | ✅       | Parties express (~150 lancers)         |
| **Duo 2 vs 2**| 4     | ✅       | Rouge+Jaune vs Vert+Bleu, coéquipiers  |

## Règles Shift (résumé)

- **Énergie ⚡ (max 3)** : gagnée en capturant (+1) ou en finissant un déplacement sur une case ⚡ (+1).
- **🛡️ Bouclier (⚡1)** : protège un pion contre la prochaine capture, jusqu'à votre prochain tour.
- **🚀 Boost (⚡2)** : ajoute 2 cases au dé (sans le bonus du 6).
- **🎲 Relance (⚡2)** : relance le dé, nouveau résultat obligatoire.
- Un seul pouvoir par tour.
- **Coups de pouce** : sortie avec 1 ou 6 · sortie garantie après 3 tours bloqués · 1 ⚡ offert
  aux joueurs sans pion rentré quand un adversaire rentre la moitié des siens · 3 six d'affilée
  = tour perdu · chrono de 15 s pour les humains.

## Choses à savoir

- **Aucun achat, aucune pub, aucune carte aléatoire** — tout est local.
- Sons et musique **synthétisés** en Web Audio (aucun fichier audio), vibrations sur capture.
- Textures du plateau et des dés **dessinées au canvas** (aucune image à charger).
- 3 thèmes : Classique, Minuit, Menthe (dans Pause → Thème).
- 3 niveaux de robots : Facile / Normal / Expert.

## Architecture

```
index.html            Interface (menu, setup, HUD, modales) + import map
styles.css            Style mobile-first (safe-areas, thèmes)
server.js             Serveur statique sans dépendance (npm start)
src/
  board.js            Plateau 15×15 : piste, couloirs, cases sûres/énergie
  engine.js           Moteur de règles (tours, captures, pouvoirs, modes)
  ai.js               3 niveaux d'IA (heuristique + pouvoirs)
  scene.js            Scène 3D Three.js (pions, dé, anneaux, caméra, tweens)
  textures.js         Textures canvas (plateau, bois, faces de dé)
  skins.js            Thèmes visuels
  audio.js            Sons synthétisés + musique d'ambiance + vibrations
  main.js             Contrôleur : écrans, tours, chrono, réglages
tests/run.mjs         38 tests (npm test) : règles, IA, 960 parties simulées
scripts/
  vendor-three.mjs    Copie Three.js dans vendor/ (npm run vendor)
  make-icons.mjs      Génère les icônes PNG sans dépendance
vendor/three/         Three.js r187 autoportant (aucun build)
sw.js + manifest      PWA installable hors ligne
```

## Emballage mobile (Capacitor)

```bash
npm i -D @capacitor/cli @capacitor/core @capacitor/android
npx cap init "Mizou Ludo" fr.ludoshift.app --web-dir .
npx cap add android && npx cap sync && npx cap open android
```

Le dossier `vendor/` rend le projet autoportant : aucun bundler ni CDN requis.

## Tests

```bash
npm test
```

Couvre : géométrie du plateau, sorties, captures, cases ⚡, les trois pouvoirs, coups de pouce,
mode Duo, classement, validité des choix d'IA et 960 parties simulées sans état invalide.
