/**
 * Ludo Shift — scène 3D unifiée (Three.js) en vue aérienne plein écran :
 * plateau haute définition, vrais pions 3D mobiles et dé 3D à physique réaliste.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as TX from './textures.js';
import { SKINS } from './skins.js';
import { cellOf, YARD_ORIGIN, COLORS, POS_YARD, POS_HOME } from './board.js';

const TOP = 0;
const PAWN_SCALE = 1.34;
const HOME_SCALE = 0.35;
const FRAME_HALF = 60;
export const AERIAL_EL = THREE.MathUtils.degToRad(82.5);

const STACK_OFFSETS = {
  1: [[0, 0]],
  2: [
    [-0.2, 0.12],
    [0.2, -0.12],
  ],
  3: [
    [0, -0.21],
    [-0.2, 0.14],
    [0.2, 0.14],
  ],
  4: [
    [-0.19, -0.19],
    [0.19, -0.19],
    [-0.19, 0.19],
    [0.19, 0.19],
  ],
};
const STACK_SCALE = { 1: 1, 2: 0.74, 3: 0.64, 4: 0.56 };
const YARD_OFFSETS = {
  2: [
    [-1.5, 0],
    [1.5, 0],
  ],
  4: [
    [-1.5, -1.5],
    [1.5, -1.5],
    [-1.5, 1.5],
    [1.5, 1.5],
  ],
};
const HOME_DIR = { green: [-1, 0], yellow: [0, -1], blue: [1, 0], red: [0, 1] };
const HOME_SLOTS = {
  2: [
    [1.14, -0.27],
    [1.14, 0.27],
  ],
  4: [
    [1.22, -0.25],
    [1.22, 0.25],
    [0.94, -0.31],
    [0.94, 0.31],
  ],
};
const DIE_FACES = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
};

const UP = new THREE.Vector3(0, 1, 0);
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const { clamp, degToRad } = THREE.MathUtils;
const key = (color, id) => `${color}:${id}`;
const rand = (a, b) => a + Math.random() * (b - a);

export function throwVelocity(samples) {
  if (samples.length < 2) return { x: 0, y: 0 };
  const end = samples[samples.length - 1];
  let start = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    if (end.t - samples[i].t > 120 && start !== samples[0]) break;
    start = samples[i];
    if (end.t - start.t >= 70) break;
  }
  const dt = Math.max(16, end.t - start.t);
  return { x: (end.x - start.x) / dt, y: (end.y - start.y) / dt };
}

function pawnGeometries() {
  const base = [
    [0, 0],
    [0.38, 0],
    [0.41, 0.028],
    [0.41, 0.072],
    [0.37, 0.105],
    [0, 0.105],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const body = [
    [0.365, 0.098],
    [0.34, 0.13],
    [0.275, 0.175],
    [0.22, 0.25],
    [0.19, 0.34],
    [0.175, 0.415],
    [0.23, 0.445],
    [0.23, 0.478],
    [0.165, 0.505],
  ];
  const cy = 0.68;
  const r = 0.265;
  for (let a = -52; a <= 90; a += 2) {
    const t = degToRad(a);
    body.push([a === 90 ? 0 : r * Math.cos(t), cy + r * Math.sin(t)]);
  }

  return {
    base: new THREE.LatheGeometry(base, 48),
    body: new THREE.LatheGeometry(body.map(([rr, y]) => new THREE.Vector2(rr, y)), 48),
  };
}

export class LudoScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(22, 1, 0.5, 260);
    this.target = new THREE.Vector3(0, 0, 0);
    this.raycaster = new THREE.Raycaster();
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector2();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();

    this.skin = SKINS.classic;
    this.speed = 1;
    this.tweens = [];
    this.epoch = 0;
    this.tokens = new Map();
    this.tokensPerPlayer = 4;
    this.energyCells = true;
    this.pickable = [];
    this.destTargets = [];
    this.diePickable = false;
    this.dieRolling = false;
    this.dieDragging = false;
    this.dieColor = 'red';
    this.autoOrbit = false;
    this.inputEnabled = true;
    this.baseAzimuth = 0;
    this.orbit = { az: 0, el: AERIAL_EL, zoom: 1, tAz: 0, tEl: AERIAL_EL, tZoom: 1 };
    this.fitDist = 26;
    this.rect = { left: 0, top: 0, right: 1, bottom: 1 };
    this.width = 1;
    this.height = 1;
    this.shakeT = 0;
    this.time = 0;
    this._demoTimer = 1.4;

    this.onPick = null;
    this.onFloatText = null;
    this.onStep = null;
    this.onDieBounce = null;
    this.onDieTouch = null;
    this.onDieGrab = null;
    this.onFrame = null;

    this._tex = { boardKey: '', particle: null, glow: null };

    this._initLights();
    this._initBoard();
    this._initTokens();
    this._initDie();
    this._initFx();
    this._bindInput();
    this.resize();

    this._last = performance.now();
    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);
  }

  /* ------------------------------------------------------------------ */
  /* Construction 3D                                                     */
  /* ------------------------------------------------------------------ */

  _initLights() {
    this.scene.add(new THREE.HemisphereLight(0xfff3dc, 0x526078, 1.2));

    const keyLight = new THREE.DirectionalLight(0xffedcf, 3.1);
    keyLight.position.set(-5.5, 18, -6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1536, 1536);
    const sc = keyLight.shadow.camera;
    sc.left = sc.bottom = -10.5;
    sc.right = sc.top = 10.5;
    sc.near = 2;
    sc.far = 42;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.028;
    keyLight.shadow.radius = 5;
    this.scene.add(keyLight);

    const fill = new THREE.DirectionalLight(0xd6e5ff, 1.15);
    fill.position.set(8, 12, 8);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.65);
    rim.position.set(0, 8, 12);
    this.scene.add(rim);
  }

  _texture(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  _applyTableSurface() {
    const skin = this.skin;
    if (this.frameMat.map) {
      this.frameMat.map.dispose();
      this.frameMat.map = null;
    }
    if (skin.woodBoard) {
      const tex = this._texture(TX.makeWoodTexture(skin.wood));
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(5, 5);
      this.frameMat.color.set('#ffffff');
      this.frameMat.map = tex;
    } else {
      this.frameMat.color.set(skin.board);
    }
    this.frameMat.needsUpdate = true;
  }

  _initBoard() {
    const skin = this.skin;
    // Surface continue de la couleur (ou bois verni) du plateau sur tout l'écran
    this.frameMat = new THREE.MeshBasicMaterial({ color: skin.board });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_HALF * 2, FRAME_HALF * 2), this.frameMat);
    frame.rotation.x = -Math.PI / 2;
    frame.position.y = TOP - 0.012;
    this.scene.add(frame);

    this.boardMat = new THREE.MeshBasicMaterial();
    const top = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), this.boardMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = TOP;
    this.scene.add(top);

    this._applyTableSurface();
    this._applyBoardTexture(true, 4, true);
  }

  _applyBoardTexture(energy, tokens, force = false) {
    const k = `${this.skin.id}|${energy}|${tokens}`;
    if (!force && k === this._tex.boardKey) return;
    this._tex.boardKey = k;
    this.energyCells = energy;
    this.tokensPerPlayer = tokens;
    this.boardMat.map?.dispose();
    this.boardMat.map = this._texture(TX.makeBoardTexture(this.skin, { energy, tokens }));
    this.boardMat.needsUpdate = true;
  }

  _initTokens() {
    const skin = this.skin;
    this.geo = pawnGeometries();
    this.geo.proxy = new THREE.CylinderGeometry(0.68, 0.68, 1.35, 12);
    this.geo.shield = new THREE.SphereGeometry(0.52, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    this.geo.collar = new THREE.TorusGeometry(0.228, 0.026, 8, 40);
    this.geo.foot = new THREE.TorusGeometry(0.382, 0.02, 8, 48);
    this.geo.shadow = new THREE.CircleGeometry(0.49, 32);

    this.matBase = new THREE.MeshPhysicalMaterial({
      color: skin.tokenBase,
      roughness: 0.32,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
    });
    this.matBody = {};
    this.matAccent = {};
    for (const c of COLORS) {
      this.matBody[c] = new THREE.MeshPhysicalMaterial({
        color: skin.colors[c].base,
        roughness: 0.32,
        clearcoat: 0.65,
        clearcoatRoughness: 0.2,
      });
      this.matAccent[c] = new THREE.MeshStandardMaterial({
        color: skin.colors[c].light,
        metalness: 0.28,
        roughness: 0.3,
      });
    }
  }

  _makeToken(color, id) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(this.geo.base, this.matBase);
    const body = new THREE.Mesh(this.geo.body, this.matBody[color]);
    const collar = new THREE.Mesh(this.geo.collar, this.matAccent[color]);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.462;
    const foot = new THREE.Mesh(this.geo.foot, this.matAccent[color]);
    foot.rotation.x = Math.PI / 2;
    foot.position.y = 0.067;
    const contact = new THREE.Mesh(this.geo.shadow, new THREE.MeshBasicMaterial({
      color: 0x101725, transparent: true, opacity: 0.2, depthWrite: false,
    }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = TOP + 0.006;
    base.castShadow = body.castShadow = true;
    base.receiveShadow = body.receiveShadow = true;
    const shield = new THREE.Mesh(
      this.geo.shield,
      new THREE.MeshBasicMaterial({
        color: 0x9fe6ff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    shield.visible = false;
    const proxy = new THREE.Mesh(this.geo.proxy, HIDDEN);
    proxy.position.y = 0.45;
    proxy.userData = { color, id };
    group.add(base, body, collar, foot, shield, proxy);
    group.scale.setScalar(PAWN_SCALE);
    this.scene.add(group);
    this.scene.add(contact);
    return { color, id, group, shield, proxy, contact, busy: false, bobbing: false, phase: Math.random() * 6 };
  }

  _initDie() {
    this.dieSize = 1.84;
    this.dieGeo = new RoundedBoxGeometry(this.dieSize, this.dieSize, this.dieSize, 7, this.dieSize * 0.17);
    this.dieBumpMaps = [3, 4, 1, 6, 2, 5].map((face) => {
      const tex = new THREE.CanvasTexture(TX.makeDieBumpMap(face));
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      return tex;
    });
    this.dieMats = {};
    for (const c of COLORS) {
      this.dieMats[c] = [3, 4, 1, 6, 2, 5].map(
        (face, i) =>
          new THREE.MeshStandardMaterial({
            map: this._texture(TX.makeDieFace(face, this.skin.colors[c].base)),
            bumpMap: this.dieBumpMaps[i],
            bumpScale: 0.028,
            roughness: 0.48,
            metalness: 0.02,
            envMapIntensity: 0.26,
          }),
      );
    }
    this.die = new THREE.Mesh(this.dieGeo, this.dieMats.red);
    this.die.castShadow = true;
    this.die.position.set(0, TOP + this.dieSize / 2, 0);
    this.scene.add(this.die);

    this.dieShadow = new THREE.Mesh(
      new THREE.CircleGeometry(this.dieSize * 0.76, 32),
      new THREE.MeshBasicMaterial({
        map: this._tex.glow ?? (this._tex.glow = this._texture(TX.makeGlowTexture(128, 0.08))),
        color: 0x16120c,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    );
    this.dieShadow.rotation.x = -Math.PI / 2;
    this.dieShadow.position.set(0, TOP + 0.008, 0);
    this.scene.add(this.dieShadow);

    this.dieHalo = new THREE.Mesh(
      new THREE.RingGeometry(this.dieSize * 0.68, this.dieSize * 0.82, 48),
      new THREE.MeshBasicMaterial({
        color: this.skin.colors.red.base,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.dieHalo.rotation.x = -Math.PI / 2;
    this.dieHalo.position.set(0, TOP + 0.012, 0);
    this.dieHalo.visible = false;
    this.scene.add(this.dieHalo);

    this.dieRestQuat = new THREE.Quaternion();
    this.dieRestPos = this.die.position.clone();
    this.dieHit = new THREE.Mesh(new THREE.SphereGeometry(this.dieSize * 1.22, 12, 8), HIDDEN);
    this.scene.add(this.dieHit);
  }

  _initFx() {
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.4, 0.53, 48);
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.rings.push({ mesh, active: false, type: '', follow: null, phase: Math.random() * 6, age: 0 });
    }

    this.bursts = [];
    for (let i = 0; i < 4; i++) this.bursts.push(this._makeBurst());
  }

  _makeBurst() {
    const n = 40;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this._tex.particle ?? (this._tex.particle = this._texture(TX.makeGlowTexture(64, 0.05))),
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.visible = false;
    points.frustumCulled = false;
    this.scene.add(points);
    return { points, vel: new Float32Array(n * 3), life: 0, n };
  }

  /* ------------------------------------------------------------------ */
  /* Entrées tactiles / souris                                          */
  /* ------------------------------------------------------------------ */

  _bindInput() {
    const pointers = new Map();
    let pinchDist = 0;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.inputEnabled) return;
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}
      const at = performance.now();
      const touchedDie = !this.dieRolling && this._hitsDie(e.clientX, e.clientY);
      if (touchedDie && pointers.size === 0) this.onDieTouch?.();
      const dieTouch = this.diePickable && touchedDie;
      pointers.set(e.pointerId, {
        x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at, moved: false,
        dieTouch, dieOrigin: this.dieRestPos.clone(),
        boardOrigin: dieTouch ? this._screenOnBoard(e.clientX, e.clientY) : null,
        samples: [{ x: e.clientX, y: e.clientY, t: at }],
      });
      if (pointers.size === 2) {
        for (const p of pointers.values()) p.cancelled = true;
        this.dieDragging = false;
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (p) {
        const now = performance.now();
        p.x = e.clientX;
        p.y = e.clientY;
        p.samples.push({ x: p.x, y: p.y, t: now });
        if (p.samples.length > 12) p.samples.shift();
        if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 14) p.moved = true;
        if (p.dieTouch && p.moved && pointers.size === 1 && this.diePickable) {
          const board = this._screenOnBoard(e.clientX, e.clientY);
          if (board && p.boardOrigin) {
            if (!this.dieDragging) this.onDieGrab?.();
            this.dieDragging = true;
            const dragRim = 7.35 - this.dieSize / 2;
            this.dieRestPos.set(
              clamp(p.dieOrigin.x + board.x - p.boardOrigin.x, -dragRim, dragRim),
              TOP + this.dieSize / 2,
              clamp(p.dieOrigin.z + board.z - p.boardOrigin.z, -dragRim, dragRim),
            );
            this.die.position.copy(this.dieRestPos);
          }
        }
        if (pointers.size === 2) {
          this.dieDragging = false;
          const [a, b] = [...pointers.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinchDist > 0) this.orbit.tZoom = clamp(this.orbit.tZoom * (d / pinchDist), 0.95, 1.85);
          pinchDist = d;
          for (const q of pointers.values()) q.moved = true;
        }
      }
      if (!this.inputEnabled) {
        this.canvas.classList.remove('interactive');
        return;
      }
      const hover = this.pick(e.clientX, e.clientY);
      this.canvas.classList.toggle('interactive', Boolean(hover));
    });

    const release = (e) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      this.dieDragging = false;
      if (!p || p.cancelled || !this.inputEnabled) return;
      const dx = e.clientX - p.sx;
      const dy = e.clientY - p.sy;
      const dist = Math.hypot(dx, dy);
      if (p.dieTouch && p.moved && this.diePickable && pointers.size === 0) {
          p.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
          const velocity = throwVelocity(p.samples);
          this._pendingThrow = { x: e.clientX, y: e.clientY, vx: velocity.x, vy: velocity.y };
          this.onPick?.({ type: 'die' });
      } else if (dist < 24 && pointers.size === 0) {
        const hit = this.pick(e.clientX, e.clientY);
        if (hit) this.onPick?.(hit);
      }
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', (e) => {
      pointers.delete(e.pointerId);
      this.dieDragging = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.inputEnabled) return;
        e.preventDefault();
        this.orbit.tZoom = clamp(this.orbit.tZoom * (1 - e.deltaY * 0.001), 0.95, 1.85);
      },
      { passive: false },
    );

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }

  /* ------------------------------------------------------------------ */
  /* Thème et contenu                                                    */
  /* ------------------------------------------------------------------ */

  setSkin(id) {
    this.skin = SKINS[id] ?? SKINS.classic;
    const skin = this.skin;
    this._applyTableSurface();
    this.matBase.color.set(skin.tokenBase);
    for (const c of COLORS) {
      this.matBody[c].color.set(skin.colors[c].base);
      this.matAccent[c].color.set(skin.colors[c].light);
    }
    for (const c of COLORS) {
      this.dieMats[c].forEach((m, i) => {
        m.map?.dispose();
        m.map = this._texture(TX.makeDieFace([3, 4, 1, 6, 2, 5][i], skin.colors[c].base));
        m.needsUpdate = true;
      });
    }
    this._applyBoardTexture(this.energyCells, this.tokensPerPlayer, true);
  }

  setGame(game) {
    this.flush();
    for (const v of this.tokens.values()) {
      this.scene.remove(v.group, v.contact);
      v.contact.material.dispose();
    }
    this.tokens.clear();
    for (const c of game.order) {
      for (let i = 0; i < game.rules.tokens; i++) this.tokens.set(key(c, i), this._makeToken(c, i));
    }
    this._applyBoardTexture(game.rules.energyCells, game.rules.tokens);
    this.setDieColor(game.actor.color);
    this.setDieFace(6, game.actor.color);
    this.syncPositions(game, false);
    this.clearHighlights();
  }

  /* ------------------------------------------------------------------ */
  /* Géométrie du plateau                                                */
  /* ------------------------------------------------------------------ */

  cellCenter(color, pos) {
    const c = cellOf(color, pos);
    return new THREE.Vector3(c.col - 7, TOP, c.row - 7);
  }

  yardSlot(color, id) {
    const o = YARD_ORIGIN[color];
    const off = YARD_OFFSETS[this.tokensPerPlayer]?.[id] ?? [0, 0];
    return new THREE.Vector3(o.col - 4.5 + off[0], TOP, o.row - 4.5 + off[1]);
  }

  yardCenter(color) {
    const o = YARD_ORIGIN[color];
    const x = (o.col < 5 ? 2.5 : 11.5) - 7;
    const z = (o.row < 5 ? 2.5 : 11.5) - 7;
    return new THREE.Vector3(x, TOP, z);
  }

  homeSlot(color, slot) {
    const [dx, dz] = HOME_DIR[color];
    const [dist, lat] = HOME_SLOTS[this.tokensPerPlayer]?.[slot] ?? [1, 0];
    return new THREE.Vector3(dx * dist - dz * lat, TOP, dz * dist + dx * lat);
  }

  _homeRank(owner, id) {
    let n = 0;
    for (const t of owner.tokens) if (t.id < id && t.pos === POS_HOME) n += 1;
    return n;
  }

  syncPositions(game, animate = true) {
    const groups = new Map();
    for (const v of this.tokens.values()) {
      if (v.busy) continue;
      const t = game.players.get(v.color).tokens[v.id];
      if (t.pos >= 0 && t.pos < POS_HOME) {
        const c = cellOf(v.color, t.pos);
        const k = `${c.col},${c.row}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(v);
      }
    }
    for (const v of this.tokens.values()) {
      if (v.busy) continue;
      const owner = game.players.get(v.color);
      const t = owner.tokens[v.id];
      const pos = new THREE.Vector3(0, TOP, 0);
      let scale = PAWN_SCALE;
      if (t.pos === POS_YARD) {
        pos.copy(this.yardSlot(v.color, v.id));
      } else if (t.pos === POS_HOME) {
        pos.copy(this.homeSlot(v.color, this._homeRank(owner, v.id)));
        scale *= HOME_SCALE;
      } else {
        const c = cellOf(v.color, t.pos);
        const g = groups.get(`${c.col},${c.row}`) ?? [v];
        const n = clamp(g.length, 1, 4);
        const off = STACK_OFFSETS[n][g.indexOf(v) % n];
        pos.set(c.col - 7 + off[0], TOP, c.row - 7 + off[1]);
        scale *= STACK_SCALE[n];
      }
      this._moveTokenTo(v, pos, scale, animate ? 170 : 0);
    }
  }

  _moveTokenTo(v, pos, scale, ms) {
    if (ms <= 0) {
      v.group.position.copy(pos);
      v.group.scale.setScalar(scale);
      return;
    }
    if (v.group.position.distanceTo(pos) < 1e-3 && Math.abs(v.group.scale.x - scale) < 1e-3) return;
    const start = v.group.position.clone();
    const s0 = v.group.scale.x;
    this.tween({
      duration: ms,
      ease: easeOut,
      onUpdate: (t) => {
        if (v.busy) return;
        v.group.position.lerpVectors(start, pos, t);
        v.group.scale.setScalar(s0 + (scale - s0) * t);
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* Surbrillances                                                       */
  /* ------------------------------------------------------------------ */

  _ring(type, color, pos, follow = null) {
    let r = this.rings.find((x) => !x.active);
    if (!r) r = this.rings[0];
    r.active = true;
    r.type = type;
    r.follow = follow;
    r.age = 0;
    r.mesh.visible = true;
    r.mesh.material.color.set(color);
    r.mesh.position.set(pos.x, TOP + 0.018, pos.z);
    r.mesh.scale.setScalar(1);
    return r;
  }

  /** Pions 3D jouables : anneau blanc pulsant + léger saut + sélectionnable. */
  setMovable(list) {
    this.pickable = list.map((p) => ({ color: p.color, id: p.id }));
    for (const { color, id } of list) {
      const v = this.tokens.get(key(color, id));
      if (!v) continue;
      v.bobbing = true;
      this._ring('move', 0xffffff, v.group.position, v);
    }
  }

  /** Cases d'arrivée possibles. */
  setDestinations(cells) {
    this.destTargets = cells.map((c) => ({ color: c.color, pos: c.pos }));
    for (const { color, pos, tint } of cells) {
      this._ring('dest', tint, this.cellCenter(color, pos));
    }
  }

  /** Pions que l'on peut protéger avec un Bouclier. */
  setShieldTargets(list) {
    this.pickable = list.map((p) => ({ color: p.color, id: p.id }));
    for (const { color, id } of list) {
      const v = this.tokens.get(key(color, id));
      if (v) this._ring('shield', 0x9fe6ff, v.group.position, v);
    }
  }

  flashToken(color, id) {
    const v = this.tokens.get(key(color, id));
    if (v) this._ring('flash', 0xffffff, v.group.position, v);
  }

  clearHighlights() {
    this.pickable = [];
    this.destTargets = [];
    for (const v of this.tokens.values()) v.bobbing = false;
    for (const r of this.rings) {
      if (r.type === 'flash') continue;
      r.active = false;
      r.mesh.visible = false;
      r.follow = null;
    }
  }

  setShield(color, id, on, animate = true) {
    const v = this.tokens.get(key(color, id));
    if (!v) return;
    v.shield.visible = on;
    v.shield.scale.setScalar(1);
    if (!on || !animate) return;
    const epoch = this.epoch;
    v.shield.scale.setScalar(0.2);
    this.tween({
      duration: 320,
      ease: easeOut,
      onUpdate: (t) => v.shield.scale.setScalar(0.2 + 0.8 * t + Math.sin(t * Math.PI) * 0.18),
    }).then(() => {
      if (epoch === this.epoch) v.shield.scale.setScalar(1);
    });
  }

  shieldBlock(color, id) {
    const v = this.tokens.get(key(color, id));
    if (!v) return;
    const pos = v.group.position.clone();
    this._ring('flash', 0x9fe6ff, pos, v);
    this.burst(pos.clone().setY(TOP + 0.35), '#bfefff');
    v.shield.visible = false;
    v.shield.scale.setScalar(1);
  }

  /* ------------------------------------------------------------------ */
  /* Dé 3D (physique réaliste sur le plateau + vibrations)              */
  /* ------------------------------------------------------------------ */

  setDieColor(color) {
    this.dieColor = color;
    this.die.material = this.dieMats[color] ?? this.dieMats.red;
    if (this.dieHalo && this.skin.colors[color]) {
      this.dieHalo.material.color.set(this.skin.colors[color].base);
    }
  }

  setDieFace(value, color = this.dieColor) {
    this.setDieColor(color);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...DIE_FACES[value]));
    this.dieRestQuat.copy(new THREE.Quaternion().setFromAxisAngle(UP, rand(-0.28, 0.28)).multiply(q));
    this.die.quaternion.copy(this.dieRestQuat);
    this.die.position.set(0, TOP + this.dieSize / 2, 0);
    this.dieRestPos.copy(this.die.position);
  }

  setDiePickable(on) {
    this.diePickable = on;
    if (!on) this.dieDragging = false;
  }

  _screenOnBoard(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    this._v2.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this._v2, this.camera);
    return this.raycaster.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), new THREE.Vector3(),
    );
  }

  rollDie(value, color = this.dieColor, { quick = false, bot = false } = {}) {
    this.setDieColor(color);
    this.dieRolling = true;
    this.die.scale.setScalar(1);
    const epoch = this.epoch;
    const half = this.dieSize / 2;
    const restY = TOP + half;

    const q0 = this.die.quaternion.clone();
    const qFace = new THREE.Quaternion().setFromEuler(new THREE.Euler(...DIE_FACES[value]));

    const throwHint = this._pendingThrow;
    this._pendingThrow = null;

    // Simulation rigide Newton-Euler haute fidélité :
    // recherche parmi les lancers physiques naturels partant de `q0` une trajectoire pure qui retombe
    // directement à plat sur `value` (zéro interpolation au départ comme à l'arrivée !).
    const simDt = 1 / 120;
    const maxSteps = quick ? 105 : 172;
    const minSteps = quick ? 50 : 78;
    const rim = Math.max(2.2, 7.25 - half);
    const gravity = 40;

    const snapAxis = (v) => {
      const ax = Math.abs(v.x);
      const ay = Math.abs(v.y);
      const az = Math.abs(v.z);
      if (ax >= ay && ax >= az) return new THREE.Vector3(Math.sign(v.x) || 1, 0, 0);
      if (ay >= ax && ay >= az) return new THREE.Vector3(0, Math.sign(v.y) || 1, 0);
      return new THREE.Vector3(0, 0, Math.sign(v.z) || 1);
    };
    const nVal = snapAxis(UP.clone().applyQuaternion(qFace.clone().invert()));

    const startX = clamp(this.die.position.x, -rim, rim);
    const startZ = clamp(this.die.position.z, -rim, rim);
    const startY = Math.max(restY + 0.16, this.die.position.y);

    let baseAngle = rand(0, Math.PI * 2);
    let baseSpeed = quick ? rand(7.2, 9.6) : rand(8.6, 12.0);
    if (throwHint) {
      const a = this._screenOnBoard(throwHint.x, throwHint.y);
      const b = this._screenOnBoard(
        throwHint.x + throwHint.vx * 80, throwHint.y + throwHint.vy * 80,
      );
      if (a && b) baseAngle = Math.atan2(b.z - a.z, b.x - a.x);
      const shortSide = Math.min(this.canvas.clientWidth, this.canvas.clientHeight) || 500;
      const gestureSpeed = (Math.hypot(throwHint.vx, throwHint.vy) * 500) / shortSide;
      baseSpeed = clamp(gestureSpeed * 11, 1.1, 21);
    } else if (bot) {
      // Lancer réaliste de robot : vrai jeté franc à travers le plateau (5 à 9 cases + rebonds nets)
      let tx = rand(-4.6, 4.6);
      let tz = rand(-4.6, 4.6);
      if (Math.hypot(tx - startX, tz - startZ) < 4.2) {
        tx = startX >= 0 ? rand(-4.8, -1.6) : rand(1.6, 4.8);
        tz = startZ >= 0 ? rand(-4.8, -1.6) : rand(1.6, 4.8);
      }
      baseAngle = Math.atan2(tz - startZ, tx - startX) + rand(-0.22, 0.22);
      baseSpeed = quick ? rand(9.2, 12.2) : rand(11.4, 15.8);
    } else {
      // Au simple toucher humain : roule franchement à travers le plateau (jamais un petit saut sur place)
      const distCenter = Math.hypot(startX, startZ);
      if (distCenter > 1.4) {
        baseAngle = Math.atan2(-startZ, -startX) + rand(-0.42, 0.42);
        baseSpeed = clamp(6.8 + distCenter * 1.05, 8.2, 13.0);
      } else {
        baseAngle = rand(0, Math.PI * 2);
        baseSpeed = quick ? rand(6.8, 9.0) : rand(8.4, 11.8);
      }
    }

    const spinAxis = new THREE.Vector3();
    const dq = new THREE.Quaternion();
    const rotMat = new THREE.Matrix4();

    const simulateCandidate = () => {
      let px = startX;
      let pz = startZ;
      let py = startY;

      const angle = throwHint ? baseAngle + rand(-0.04, 0.04) : baseAngle + rand(-0.18, 0.18);
      const speed = throwHint ? baseSpeed : baseSpeed * rand(0.92, 1.08);
      let vx = Math.cos(angle) * speed;
      let vz = Math.sin(angle) * speed;
      let vy = throwHint
        ? clamp(4.2 + speed * 0.34, 4.6, 10.2)
        : bot
          ? rand(6.8, 9.2)
          : quick
            ? rand(5.6, 7.2)
            : rand(6.4, 8.4);

      // Rotation naturelle couplée au roulement vers l'avant + roulis réaliste en 3D
      let wx = vz * 1.75 + rand(-16, 16);
      let wy = rand(-12, 12);
      let wz = -vx * 1.75 + rand(-16, 16);
      if (Math.hypot(wx, wz) < 16) {
        wx += (wx >= 0 ? 1 : -1) * 12;
        wz += (wz >= 0 ? 1 : -1) * 12;
      }

      const simQ = q0.clone();
      const posFrames = [];
      const quatFrames = [];
      const bounces = [];
      let settledSteps = 0;

      for (let i = 0; i <= maxSteps; i++) {
        posFrames.push({ x: px, y: py, z: pz });
        quatFrames.push(simQ.clone());

        const e = rotMat.makeRotationFromQuaternion(simQ).elements;
        const supportY = half * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
        const sx = e[1] >= 0 ? -1 : 1;
        const sy = e[5] >= 0 ? -1 : 1;
        const sz = e[9] >= 0 ? -1 : 1;
        const rx = half * (sx * e[0] + sy * e[4] + sz * e[8]);
        const rz = half * (sx * e[2] + sy * e[6] + sz * e[10]);

        vy -= gravity * simDt;
        px += vx * simDt;
        pz += vz * simDt;
        py += vy * simDt;

        // Rebond franc sur les bords du plateau
        if (px > rim) {
          px = rim;
          vx = -Math.abs(vx) * 0.62;
          wz += rand(-4.5, 4.5);
          bounces.push({ step: i, strength: clamp(Math.abs(vx) / 9.5, 0.22, 0.88) });
        } else if (px < -rim) {
          px = -rim;
          vx = Math.abs(vx) * 0.62;
          wz += rand(-4.5, 4.5);
          bounces.push({ step: i, strength: clamp(Math.abs(vx) / 9.5, 0.22, 0.88) });
        }
        if (pz > rim) {
          pz = rim;
          vz = -Math.abs(vz) * 0.62;
          wx += rand(-4.5, 4.5);
          bounces.push({ step: i, strength: clamp(Math.abs(vz) / 9.5, 0.22, 0.88) });
        } else if (pz < -rim) {
          pz = -rim;
          vz = Math.abs(vz) * 0.62;
          wx += rand(-4.5, 4.5);
          bounces.push({ step: i, strength: clamp(Math.abs(vz) / 9.5, 0.22, 0.88) });
        }

        // Contact coin/arête avec le plateau : rebond vif, roulement continu et bascule gravitaire
        const minY = TOP + supportY;
        if (py <= minY) {
          py = minY;
          if (vy < -0.9) {
            const strength = clamp(Math.abs(vy) / 10.5, 0.18, 1);
            bounces.push({ step: i, strength });
            vy = -vy * 0.45;
            vx *= 0.78;
            vz *= 0.78;
            const kick = strength * 8.4;
            wx = wx * 0.56 - (rz / half) * kick + vz * 1.2;
            wz = wz * 0.56 + (rx / half) * kick - vx * 1.2;
            wy *= 0.68;
          } else {
            vy = 0;
            vx *= 0.87;
            vz *= 0.87;
            if (supportY > half + 0.012 && Math.hypot(rx, rz) < half * 0.18) {
              wx += (wx >= 0 ? 1 : -1) * 4.4;
              wz += (wz >= 0 ? 1 : -1) * 4.4;
            }
            wx = wx * 0.80 - (rz / half) * 140 * simDt;
            wz = wz * 0.80 + (rx / half) * 140 * simDt;
            wy *= 0.78;
          }
        }

        const wLen = Math.hypot(wx, wy, wz);
        if (wLen > 0.001) {
          spinAxis.set(wx / wLen, wy / wLen, wz / wLen);
          dq.setFromAxisAngle(spinAxis, wLen * simDt);
          simQ.premultiply(dq).normalize();
        }

        if (
          i >= minSteps &&
          supportY <= half + 0.006 &&
          py <= restY + 0.01 &&
          Math.abs(vy) < 0.05 &&
          Math.hypot(vx, vz) < 0.06 &&
          wLen < 0.2
        ) {
          settledSteps += 1;
          if (settledSteps >= 6) break;
        } else {
          settledSteps = 0;
        }
      }

      const simEnd = quatFrames[quatFrames.length - 1];
      const nSim = snapAxis(UP.clone().applyQuaternion(simEnd.clone().invert()));
      return { posFrames, quatFrames, bounces, nSim };
    };

    // Tire jusqu'à 36 trajectoires physiques réelles pour tomber naturellement sur `value` sans aucun trucage
    let chosen = null;
    for (let attempt = 0; attempt < 36; attempt++) {
      const cand = simulateCandidate();
      chosen = cand;
      if (cand.nSim.dot(nVal) > 0.5) break;
    }

    const { posFrames, quatFrames, bounces, nSim } = chosen;
    const dot = nVal.dot(nSim);
    const needsStartBlend = dot < 0.5;
    if (needsStartBlend) {
      const qSym = new THREE.Quaternion();
      if (dot < -0.5) {
        const perp = Math.abs(nVal.x) < 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        qSym.setFromAxisAngle(perp, Math.PI);
      } else {
        const cross = new THREE.Vector3().crossVectors(nVal, nSim).normalize();
        qSym.setFromAxisAngle(cross, Math.PI / 2);
      }
      for (let i = 0; i < quatFrames.length; i++) quatFrames[i].multiply(qSym);
    }

    const lastIdx = quatFrames.length - 1;
    const endUp = nVal.clone().applyQuaternion(quatFrames[lastIdx]).normalize();
    const qLevel = new THREE.Quaternion().setFromUnitVectors(endUp, UP);
    const qFinal = qLevel.clone().multiply(quatFrames[lastIdx]).normalize();
    const settleSpan = Math.min(8, lastIdx);
    for (let k = 0; k <= settleSpan; k++) {
      const idx = lastIdx - settleSpan + k;
      const w = k / Math.max(1, settleSpan);
      const qTarget = qLevel.clone().multiply(quatFrames[idx]).normalize();
      quatFrames[idx].slerp(qTarget, w);
    }
    quatFrames[lastIdx].copy(qFinal);
    posFrames[lastIdx].y = restY;

    const actualSteps = posFrames.length - 1;
    const endP = posFrames[actualSteps];
    for (const b of bounces) b.frac = b.step / actualSteps;
    this.dieRestPos.set(endP.x, restY, endP.z);
    this.dieRestQuat.copy(qFinal);

    let nextBounce = 0;
    const duration = actualSteps * simDt * 1000;

    return this.tween({
      duration,
      onUpdate: (t) => {
        if (epoch !== this.epoch) return;
        const f = clamp(t, 0, 1) * actualSteps;
        const idx = Math.min(actualSteps - 1, Math.floor(f));
        const alpha = f - idx;

        while (nextBounce < bounces.length && t >= bounces[nextBounce].frac) {
          const b = bounces[nextBounce++];
          this.onDieBounce?.(b.strength);
        }

        const pA = posFrames[idx];
        const pB = posFrames[idx + 1];
        this.die.position.set(
          pA.x + (pB.x - pA.x) * alpha,
          pA.y + (pB.y - pA.y) * alpha,
          pA.z + (pB.z - pA.z) * alpha,
        );

        this.die.quaternion.slerpQuaternions(quatFrames[idx], quatFrames[idx + 1], alpha);
        if (needsStartBlend && t < 0.09) {
          this.die.quaternion.slerpQuaternions(q0, this.die.quaternion, t / 0.09);
        }
      },
    }).then(() => {
      this.dieRolling = false;
      if (epoch !== this.epoch) return;
      this.die.position.copy(this.dieRestPos);
      this.die.quaternion.copy(qFinal);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Animations de pions 3D                                              */
  /* ------------------------------------------------------------------ */

  animateMove(token, from, to, game) {
    const tokenId = token.tokenId;
    const v = this.tokens.get(key(token.color, tokenId));
    if (!v) return Promise.resolve();
    const epoch = this.epoch;
    v.busy = true;
    v.bobbing = false;
    const owner = game.players.get(token.color);

    const steps = [];
    if (from === POS_YARD) steps.push({ pos: 0, hop: 0.72, ms: 440 });
    else for (let p = from + 1; p <= to; p++) steps.push({ pos: p, hop: 0.23, ms: 190 });
    if (to === POS_HOME) Object.assign(steps[steps.length - 1], { hop: 0.72, ms: 420 });

    let chain = Promise.resolve();
    steps.forEach((s, stepIdx) => {
      chain = chain.then(async () => {
        if (epoch !== this.epoch) return;
        const dest =
          s.pos === POS_HOME
            ? this.homeSlot(token.color, this._homeRank(owner, tokenId))
            : this.cellCenter(token.color, s.pos);
        const start = v.group.position.clone();
        const dx = dest.x - start.x;
        const dz = dest.z - start.z;
        this.onStep?.(stepIdx, s.pos);
        await this.tween({
          duration: s.ms,
          ease: easeInOut,
          onUpdate: (t) => {
            v.group.position.lerpVectors(start, dest, t);
            v.group.position.y = TOP + Math.sin(Math.PI * t) * s.hop;
            const lean = Math.sin(Math.PI * t) * 0.12;
            v.group.rotation.z = -dx * lean;
            v.group.rotation.x = dz * lean;
            v.group.scale.setScalar(PAWN_SCALE);
          },
        });
        if (epoch !== this.epoch) return;
        v.group.position.copy(dest);
        v.group.position.y = TOP;
        v.group.rotation.x = v.group.rotation.z = 0;
      });
    });

    return chain.then(async () => {
      if (epoch !== this.epoch) return;
      if (to === POS_HOME) {
        await this.tween({
          duration: 240,
          ease: easeOut,
          onUpdate: (t) => v.group.scale.setScalar(PAWN_SCALE * (1 + (HOME_SCALE - 1) * t)),
        });
        if (epoch !== this.epoch) return;
        v.group.scale.setScalar(PAWN_SCALE * HOME_SCALE);
      }
      v.busy = false;
      this.syncPositions(game, true);
    });
  }

  animateCapture(token, game) {
    const v = this.tokens.get(key(token.color, token.id));
    if (!v) return Promise.resolve();
    const epoch = this.epoch;
    v.busy = true;
    v.bobbing = false;
    v.shield.visible = false;
    const start = v.group.position.clone();
    const dest = this.yardSlot(token.color, token.id);
    this.burst(start.clone().setY(TOP + 0.3), this.skin.colors[token.color].light);
    this.shakeT = 0.3;
    const spin = Math.PI * 4;

    return this.tween({
      duration: 680,
      ease: easeInOut,
      onUpdate: (t) => {
        v.group.position.lerpVectors(start, dest, t);
        v.group.position.y = TOP + Math.sin(Math.PI * t) * 2.4;
        v.group.rotation.y = spin * t;
        v.group.scale.setScalar(PAWN_SCALE);
      },
    }).then(() => {
      if (epoch !== this.epoch) return;
      v.group.rotation.y = 0;
      v.group.rotation.x = v.group.rotation.z = 0;
      v.busy = false;
      this.syncPositions(game, true);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Effets                                                              */
  /* ------------------------------------------------------------------ */

  burst(pos, colorHex) {
    const b = this.bursts.find((x) => x.life <= 0) ?? this.bursts[0];
    const positions = b.points.geometry.attributes.position.array;
    const colors = b.points.geometry.attributes.color.array;
    const c = new THREE.Color(colorHex);
    for (let i = 0; i < b.n; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const speed = rand(1.2, 4.2);
      b.vel[i * 3] = Math.cos(a) * speed;
      b.vel[i * 3 + 1] = rand(1.5, 5.5);
      b.vel[i * 3 + 2] = Math.sin(a) * speed;
      const k = rand(0.75, 1.25);
      colors[i * 3] = Math.min(1, c.r * k + 0.25);
      colors[i * 3 + 1] = Math.min(1, c.g * k + 0.25);
      colors[i * 3 + 2] = Math.min(1, c.b * k + 0.25);
    }
    b.points.geometry.attributes.position.needsUpdate = true;
    b.points.geometry.attributes.color.needsUpdate = true;
    b.life = 0.75;
    b.points.visible = true;
    b.points.material.opacity = 1;
  }

  floatText(pos, html, cls = '') {
    const p = this._v.copy(pos);
    p.y += 0.9;
    const s = this.projectPoint(p);
    this.onFloatText?.(s.x, s.y, html, cls);
  }

  projectPoint(v) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /* ------------------------------------------------------------------ */
  /* Caméra aérienne plein écran                                         */
  /* ------------------------------------------------------------------ */

  resize() {
    const viewport = window.visualViewport;
    this.width = Math.max(1, Math.round(viewport?.width ?? window.innerWidth));
    this.height = Math.max(1, Math.round(viewport?.height ?? window.innerHeight));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();
  }

  setRect(rect) {
    this.rect = rect;
  }

  _placeCamera(dist) {
    const az = this.baseAzimuth + this.orbit.az;
    const el = this.orbit.el;
    const t = this.target;
    this.camera.position.set(
      t.x + dist * Math.sin(az) * Math.cos(el),
      t.y + dist * Math.sin(el),
      t.z + dist * Math.cos(az) * Math.cos(el),
    );
    this.camera.lookAt(t);
    if (this.shakeT > 0) {
      const s = this.shakeT * 0.26;
      this.camera.position.x += rand(-s, s);
      this.camera.position.y += rand(-s, s);
    }
    this.camera.updateMatrixWorld();
  }

  fit() {
    const w = this.width;
    const h = this.height;
    const r = this.rect;
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    const hw = Math.max(1, (r.right - r.left) / 2);
    const hh = Math.max(1, (r.bottom - r.top) / 2);
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);

    const az = this.baseAzimuth + this.orbit.az;
    const cos = Math.cos(az);
    const sin = Math.sin(az);
    const pts = this._fitPoints ?? (this._fitPoints = Array.from({ length: 8 }, () => new THREE.Vector3()));
    // Cadrage bord à bord maximal sur téléphone ET tablette
    const E = Math.min(w, h) <= 1100 ? 7.43 : 7.48;
    const corners = [
      [-E, -E],
      [E, -E],
      [E, E],
      [-E, E],
      [0, -E],
      [E, 0],
      [0, E],
      [-E, 0],
    ];
    corners.forEach(([x, z], i) => pts[i].set(x * cos + z * sin, TOP, -x * sin + z * cos));

    let dist = this.fitDist;
    const v = this._v;
    let shiftX = 0;
    let shiftY = 0;
    for (let i = 0; i < 12; i++) {
      this.camera.setViewOffset(w, h, w / 2 - cx + shiftX, h / 2 - cy + shiftY, w, h);
      this._placeCamera(dist);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        v.copy(p).project(this.camera);
        const px = ((v.x + 1) / 2) * w;
        const py = ((1 - v.y) / 2) * h;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const m = Math.max((maxX - minX) / (2 * hw), (maxY - minY) / (2 * hh));
      shiftX += (minX + maxX) / 2 - cx;
      shiftY += (minY + maxY) / 2 - cy;
      if (!Number.isFinite(m) || m <= 0) break;
      if (Math.abs(m - 1) < 0.002) break;
      dist = Math.min(dist * m, 200);
    }
    this.fitDist = Math.min(Math.max(dist, 6), 200);
  }

  setAutoOrbit(on) {
    this.autoOrbit = on;
    this.inputEnabled = !on;
    if (on) {
      this.setRect({ left: 0, top: 0, right: this.width, bottom: this.height });
      this._demoTimer = 1.2;
    }
  }

  rotateView() {
    const from = this.baseAzimuth;
    const to = from + Math.PI / 2;
    const epoch = this.epoch;
    return this.tween({
      duration: 550,
      ease: easeInOut,
      onUpdate: (t) => {
        this.baseAzimuth = from + (to - from) * t;
      },
    }).then(() => {
      if (epoch === this.epoch) this.baseAzimuth = to;
    });
  }

  get quarterTurns() {
    return ((Math.round(this.baseAzimuth / (Math.PI / 2)) % 4) + 4) % 4;
  }

  _hitsDie(x, y) {
    this._v2.set((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1);
    this.raycaster.setFromCamera(this._v2, this.camera);
    this.dieHit.position.copy(this.die.position);
    if (this.raycaster.intersectObject(this.dieHit, false).length) return true;
    const ds = this.projectPoint(this.die.position);
    return Math.hypot(ds.x - x, ds.y - y) < 66;
  }

  pick(x, y) {
    this._v2.set((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1);
    this.raycaster.setFromCamera(this._v2, this.camera);
    this.dieHit.position.copy(this.die.position);

    if (this.diePickable && !this.dieRolling && this._hitsDie(x, y)) {
      return { type: 'die' };
    }

    if (this.pickable.length) {
      const views = this.pickable.map((p) => this.tokens.get(key(p.color, p.id))).filter(Boolean);
      const hits = this.raycaster.intersectObjects(
        views.map((v) => v.proxy),
        false,
      );
      if (hits.length) {
        const u = hits[0].object.userData;
        return { type: 'token', color: u.color, id: u.id };
      }
      let best = null;
      let bestD = 46;
      for (const v of views) {
        const s = this.projectPoint(v.group.position);
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < bestD) {
          bestD = d;
          best = v;
        }
      }
      if (best) return { type: 'token', color: best.color, id: best.id };
    }

    if (this.destTargets.length) {
      let bestDest = null;
      let bestDestD = 36;
      for (const dt of this.destTargets) {
        const c = this.cellCenter(dt.color, dt.pos);
        const s = this.projectPoint(c);
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < bestDestD) {
          bestDestD = d;
          bestDest = dt;
        }
      }
      if (bestDest) return { type: 'dest', color: bestDest.color, pos: bestDest.pos };
    }

    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Tweens                                                              */
  /* ------------------------------------------------------------------ */

  tween({ duration, onUpdate, onComplete, ease = (t) => t }) {
    return new Promise((resolve) => {
      this.tweens.push({
        t: 0,
        duration: Math.max(1, duration / this.speed),
        onUpdate,
        onComplete,
        ease,
        resolve,
      });
    });
  }

  wait(ms) {
    return this.tween({ duration: ms });
  }

  flush() {
    this.epoch += 1;
    this.dieRolling = false;
    this.dieDragging = false;
    const list = this.tweens;
    this.tweens = [];
    for (const tw of list) {
      tw.onUpdate?.(1);
      tw.onComplete?.();
      tw.resolve();
    }
    for (const v of this.tokens.values()) {
      v.busy = false;
      v.bobbing = false;
      v.group.rotation.y = 0;
    }
  }

  _updateTweens(dt) {
    if (!this.tweens.length) return;
    const list = this.tweens;
    this.tweens = [];
    for (const tw of list) {
      tw.t += dt * 1000;
      const k = Math.min(1, tw.t / tw.duration);
      tw.onUpdate?.(tw.ease(k));
      if (k >= 1) {
        tw.onComplete?.();
        tw.resolve();
      } else {
        this.tweens.push(tw);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Boucle                                                              */
  /* ------------------------------------------------------------------ */

  _updateTokens() {
    for (const v of this.tokens.values()) {
      v.contact.position.x = v.group.position.x;
      v.contact.position.z = v.group.position.z;
      const height = Math.max(0, v.group.position.y - TOP);
      v.contact.scale.setScalar(v.group.scale.x * (1 + height * 0.22));
      v.contact.material.opacity = 0.2 / (1 + height * 1.8);
      if (v.bobbing && !v.busy) {
        v.group.position.y = TOP + Math.abs(Math.sin(this.time * 5 + v.phase)) * 0.14;
      }
      if (v.shield.visible) {
        const k = 1 + Math.sin(this.time * 3 + v.phase) * 0.04;
        if (v.shield.scale.x < 1.05) v.shield.scale.setScalar(k);
        v.shield.material.opacity = 0.28 + Math.sin(this.time * 3 + v.phase) * 0.07;
      }
    }

    if (!this.dieRolling) {
      const restY = TOP + this.dieSize / 2;
      if (this.dieDragging) {
        this.die.position.set(this.dieRestPos.x, TOP + this.dieSize * 0.72, this.dieRestPos.z);
        this.die.quaternion.copy(this.dieRestQuat);
        this.die.scale.setScalar(1.03);
      } else {
        // Le dé repose physiquement à plat sur le plateau (sans flottement ni déformation élastique artificielle)
        this.die.position.copy(this.dieRestPos);
        this.die.quaternion.copy(this.dieRestQuat);
        this.die.scale.setScalar(1);
      }
    }
    if (this.dieHalo) {
      const showHalo = this.diePickable && !this.dieRolling && !this.dieDragging;
      this.dieHalo.visible = showHalo;
      if (showHalo) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
        this.dieHalo.position.set(this.dieRestPos.x, TOP + 0.012, this.dieRestPos.z);
        this.dieHalo.scale.setScalar(1 + pulse * 0.14);
        this.dieHalo.material.opacity = 0.38 + pulse * 0.44;
      }
    }
    if (this.dieShadow) {
      const alt = Math.max(0, this.die.position.y - (TOP + this.dieSize / 2));
      this.dieShadow.position.set(this.die.position.x, TOP + 0.008, this.die.position.z);
      this.dieShadow.scale.setScalar(1 + alt * 0.28);
      this.dieShadow.material.opacity = 0.42 / (1 + alt * 0.75);
    }
    this.dieHit.position.copy(this.die.position);
  }

  _updateRings(dt) {
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5 + r.phase);
      if (r.type === 'flash') {
        if (r.age > 0.45) {
          r.active = false;
          r.mesh.visible = false;
          continue;
        }
        const k = r.age / 0.45;
        r.mesh.material.opacity = 1 - k;
        r.mesh.scale.setScalar(1 + k * 0.9);
      } else if (r.type === 'move') {
        r.mesh.material.opacity = 0.55 + pulse * 0.42;
        r.mesh.scale.setScalar(1 + pulse * 0.12);
      } else if (r.type === 'dest') {
        r.mesh.material.opacity = 0.4 + pulse * 0.35;
        r.mesh.scale.setScalar(0.8 + pulse * 0.12);
      } else {
        r.mesh.material.opacity = 0.55 + pulse * 0.4;
        r.mesh.scale.setScalar(1 + pulse * 0.08);
      }
      if (r.follow) {
        r.mesh.position.set(r.follow.group.position.x, TOP + 0.018, r.follow.group.position.z);
      }
    }
  }

  _updateParticles(dt) {
    for (const b of this.bursts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.points.visible = false;
        continue;
      }
      const arr = b.points.geometry.attributes.position.array;
      for (let i = 0; i < b.n; i++) {
        b.vel[i * 3 + 1] -= 7 * dt;
        arr[i * 3] += b.vel[i * 3] * dt;
        arr[i * 3 + 1] += b.vel[i * 3 + 1] * dt;
        arr[i * 3 + 2] += b.vel[i * 3 + 2] * dt;
      }
      b.points.geometry.attributes.position.needsUpdate = true;
      b.points.material.opacity = Math.min(1, b.life / 0.35);
    }
  }

  _frame(now) {
    requestAnimationFrame(this._frame);
    const viewport = window.visualViewport;
    const width = Math.round(viewport?.width ?? window.innerWidth);
    const height = Math.round(viewport?.height ?? window.innerHeight);
    if (this.width !== width || this.height !== height) {
      this.resize();
    }
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    this.time += dt;

    this._updateTweens(dt);
    const o = this.orbit;
    const k = 1 - Math.pow(0.0015, dt);
    o.az += (o.tAz - o.az) * k;
    o.el += (o.tEl - o.el) * k;
    o.zoom += (o.tZoom - o.zoom) * k;

    this.fit();
    this._placeCamera(this.fitDist / o.zoom);
    this.onFrame?.();
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);

    this._updateTokens();
    this._updateRings(dt);
    this._updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
