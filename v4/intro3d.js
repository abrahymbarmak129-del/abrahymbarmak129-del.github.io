/* Thertix entrance v4 — real-time WebGL scene (three.js bundled in /vendor).
   Same contract as the 2D entrance: gate on first touch (so audio is allowed),
   mute toggle, HUD, portrait burn, hero hand-off.
   Falls back to intro.js when WebGL is missing, on ?classic=1, or if it throws. */
import * as THREE from './vendor/three.module.min.js?v=5';
import { FontLoader } from './vendor/FontLoader.js?v=5';
import { TextGeometry } from './vendor/TextGeometry.js?v=5';

const qs = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen = false;
try { seen = sessionStorage.getItem('ie_intro_v4') === '1'; } catch (e) {}
const force = qs.has('intro');
const MONO = (qs.get('mono') || 'IE').toUpperCase().slice(0, 12);
const FIX = qs.has('introat') ? parseFloat(qs.get('introat')) : null;

const run = (window.__IE_MODE === '3d') && !reduce && !qs.has('noanim') && (!seen || force) && !window.__IE_2D_ACTIVE;
if (run) {
  try { sessionStorage.setItem('ie_intro_v4', '1'); } catch (e) {}
  try { boot(); } catch (e) { window.__IE3D_ABORT = true; }
}

function boot() {
  'use strict';
  const CY = 0x2ee6c8, RED = 0xff4d5e;
  const cCyan = new THREE.Color(CY), cRed = new THREE.Color(RED), cWhite = new THREE.Color(0xd8fff8);
  const small = Math.min(innerWidth, innerHeight) < 620;
  let W = innerWidth, H = innerHeight, DPR = Math.min(small ? 1.75 : 2, devicePixelRatio || 1);

  /* ---------- overlay (same DOM the 2D entrance used) ---------- */
  const ov = document.createElement('div');
  ov.id = 'ie-intro';
  ov.innerHTML =
    '<canvas class="ie-gl"></canvas>' +
    '<canvas class="ie-burn"></canvas>' +
    '<div class="ie-hud ie-tl">THERTIX // ACTIVE DEFENSE</div>' +
    '<div class="ie-hud ie-alert">&#9650; intrusion detected</div>' +
    '<div class="ie-hud ie-tr">NODE 01 · CAIRO</div>' +
    '<div class="ie-hud ie-bl">establishing link…</div>' +
    '<div class="ie-hint"><span>tap to enter</span><b>اضغط للدخول</b></div>' +
    '<button class="ie-mute" type="button" title="sound" aria-label="sound">♪</button>';
  /* one entrance, ever: if anything already put an overlay on the page, it owns it */
  if (window.__IE_ENTRANCE_MOUNTED || document.querySelector('#ie-intro')) return;
  document.documentElement.classList.add('ie-intro-lock');
  let mounted = false;
  function mount() {
    if (mounted) return;
    mounted = true;
    window.__IE_ENTRANCE_MOUNTED = '3d';
    if (document.body) document.body.appendChild(ov); else addEventListener('DOMContentLoaded', () => document.body.appendChild(ov), { once: true });
    ov.setAttribute('data-live', '1');
  }

  const glCanvas = ov.querySelector('.ie-gl');
  const burnCanvas = ov.querySelector('.ie-burn');
  const bctx = burnCanvas.getContext('2d');
  const hudBL = ov.querySelector('.ie-bl'), hudAL = ov.querySelector('.ie-alert');

  /* ---------- renderer (before anything is mounted: if this fails, nothing is left on the page) ---------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas, antialias: !small, powerPreference: 'high-performance',
      alpha: false, stencil: false, depth: true
    });
  } catch (e) {
    document.documentElement.classList.remove('ie-intro-lock');
    window.__IE3D_ABORT = true;
    return;
  }
  window.__IE3D_BOOTED = true;
  mount();
  renderer.setPixelRatio(DPR);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = small ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.FogExp2(0x05070c, 0.024);

  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 400);
  camera.position.set(0, 3.4, 18);

  /* ---------- environment map: a small studio, baked once, so metal has something to reflect ---------- */
  const env = (function () {
    const s = new THREE.Scene();
    const c = document.createElement('canvas'); c.width = 32; c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, '#2b4a55'); grd.addColorStop(0.35, '#16303a'); grd.addColorStop(0.7, '#0a1a22'); grd.addColorStop(1, '#03060a');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    s.add(dome);
    const strip = (w, h, x, y, z, col, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    strip(20, 4, -12, 9, -6, 0x9dfff0, 6.5);   /* big soft key: this is what makes the metal read as metal */
    strip(7, 2.2, -4, 11, 4, 0xffffff, 6);     /* a white edge for the specular streak */
    strip(13, 13, 11, 4, 8, 0xcdeeff, 4.5);
    strip(26, 1.6, 0, 12, 2, CY, 7);
    strip(8, 2, 6, -6, -12, RED, 2.2);
    strip(30, 6, 0, 0, 22, 0x8fd8ff, 2.0);
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(s, 0.03);
    pm.dispose();
    return rt.texture;
  })();

  /* a second studio env just for the monogram: bright horizon band + hard strips is what makes chrome read as chrome */
  const envChrome = (function () {
    const s = new THREE.Scene();
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0.00, '#05080c');
    grd.addColorStop(0.34, '#141d24');
    grd.addColorStop(0.455, '#c9d6de');
    grd.addColorStop(0.492, '#ffffff');   /* hard horizon band: the bright line that sweeps a chrome face */
    grd.addColorStop(0.525, '#2a343d');
    grd.addColorStop(0.62, '#4d5a65');
    grd.addColorStop(0.78, '#1b242b');
    grd.addColorStop(1.00, '#04070a');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    /* a couple of hard light shapes so the reflection has structure, not just a gradient */
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillRect(30, 40, 26, 74);
    g.fillRect(196, 30, 18, 96);
    g.fillStyle = 'rgba(46,230,200,0.55)';
    g.fillRect(120, 60, 22, 46);
    g.fillStyle = 'rgba(255,122,96,0.5)';
    g.fillRect(78, 150, 34, 16);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 18), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    s.add(dome);
    const strip = (w, h, x, y, z, col, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    strip(22, 5.5, -2, 14, -4, 0xffffff, 9);    /* big top softbox */
    strip(4.0, 18, -15, 3, 0, 0xffffff, 7);     /* hard left edge */
    strip(3.0, 18, 15, 1, 2, 0xdff2ff, 6);      /* hard right edge */
    strip(30, 1.4, 0, 8, 12, 0xffffff, 8);      /* second horizon streak */
    strip(10, 10, 3, -9, 11, 0x2ee6c8, 2.6);    /* cool bounce */
    strip(7, 7, -10, -7, -9, 0xff7a60, 1.6);    /* warm accent */
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(s, 0.02);
    pm.dispose();
    return rt.texture;
  })();

  /* a real reflection probe at the monogram: the metal reflects the hall itself, not a painted gradient */
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cubeCam = new THREE.CubeCamera(0.5, 220, cubeRT);
  cubeCam.position.set(0, 4.6, -31);

  /* ---------- world: floor, racks, skyline, LEDs ---------- */
  const world = new THREE.Group(); scene.add(world);
  const MONO_Z = -34, MONO_Y = 4.6;

  const gridTex = (function () {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    g.fillStyle = '#05070c'; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(46,230,200,0.5)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, n - 3, n - 3);
    g.strokeStyle = 'rgba(46,230,200,0.13)'; g.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      const p = i * n / 4;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, n); g.moveTo(0, p); g.lineTo(n, p); g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 60);
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const floorMat = new THREE.MeshStandardMaterial({
    map: gridTex, color: 0x0a141b, metalness: 0.34, roughness: 0.62, envMap: env, envMapIntensity: 0.32,
    emissive: 0x0d3a36, emissiveMap: gridTex, emissiveIntensity: 0.42,
    transparent: true, opacity: 0.82, depthWrite: false
  });
  floorMat.side = THREE.DoubleSide;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 260), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -50);
  floor.receiveShadow = true;
  floor.renderOrder = 1;
  world.add(floor);

  /* server racks: one instanced mesh, lit strips read as machines */
  const rackGeo = new THREE.BoxGeometry(3.4, 5.2, 2.4);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x0d1620, metalness: 0.85, roughness: 0.38, envMap: env, envMapIntensity: 0.7 });
  const RACKS = [];
  for (let z = 24; z > -96; z -= 7.2) {
    for (let s = -1; s <= 1; s += 2) {
      if (z < MONO_Z + 4 && z > MONO_Z - 4) continue;      /* keep the monogram itself clear */
      RACKS.push([s * (7.4 + Math.random() * 1.6), 2.6, z + Math.random() * 1.2, s]);
    }
  }
  const rackMesh = new THREE.InstancedMesh(rackGeo, rackMat, RACKS.length);
  rackMesh.castShadow = true; rackMesh.receiveShadow = true;
  const dummy = new THREE.Object3D(), baseCol = new THREE.Color(0x0d1620), hotCol = new THREE.Color(0x9ffff2);
  RACKS.forEach((r, i) => {
    dummy.position.set(r[0], r[1], r[2]);
    dummy.rotation.set(0, r[3] * 0.06, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rackMesh.setMatrixAt(i, dummy.matrix);
    rackMesh.setColorAt(i, baseCol);
  });
  rackMesh.instanceMatrix.needsUpdate = true;
  world.add(rackMesh);

  /* lit slot bars on the rack faces: this is what makes the hall read as machines */
  const slotGeo = new THREE.BoxGeometry(2.6, 0.07, 0.05);
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x8ffff0, fog: true });
  const SLOTS = [];
  RACKS.forEach(r => {
    for (let i = 0; i < 7; i++) {
      SLOTS.push([r[0] - r[3] * 1.72, 0.7 + Math.random() * 4.2, r[2] + 1.21, r[3]]);
    }
  });
  const slotMesh = new THREE.InstancedMesh(slotGeo, slotMat, SLOTS.length);
  SLOTS.forEach((sl, i) => {
    dummy.position.set(sl[0], sl[1], sl[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.7 + Math.random() * 0.3, 1, 1);
    dummy.updateMatrix();
    slotMesh.setMatrixAt(i, dummy.matrix);
    slotMesh.setColorAt(i, Math.random() > 0.86 ? cRed : Math.random() > 0.5 ? cCyan : cWhite);
  });
  slotMesh.instanceMatrix.needsUpdate = true;
  slotMesh.instanceColor.needsUpdate = true;
  world.add(slotMesh);

  /* the hall has a ceiling: structure instead of floating UI bars, and a real sense of enclosure */
  const ceilMat = new THREE.MeshStandardMaterial({
    map: gridTex, color: 0x04090d, metalness: 0.3, roughness: 0.8,
    emissive: 0x0a2622, emissiveMap: gridTex, emissiveIntensity: 0.30, side: THREE.DoubleSide
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(90, 260), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 9.2, -50);
  world.add(ceiling);

  /* skyline further out: dark towers in the fog */
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x070d14, metalness: 0.6, roughness: 0.7, envMap: env, envMapIntensity: 0.35 });
  const NT = small ? 46 : 78;
  const towerMesh = new THREE.InstancedMesh(towerGeo, towerMat, NT);
  for (let i = 0; i < NT; i++) {
    const side = i % 2 ? 1 : -1;
    const h = 10 + Math.random() * 46;
    dummy.position.set(side * (18 + Math.random() * 46), h / 2, 30 - Math.random() * 170);
    dummy.rotation.set(0, Math.random() * 0.6, 0);
    dummy.scale.set(4 + Math.random() * 8, h, 4 + Math.random() * 8);
    dummy.updateMatrix();
    towerMesh.setMatrixAt(i, dummy.matrix);
  }
  towerMesh.instanceMatrix.needsUpdate = true;
  world.add(towerMesh);

  /* LED field on the racks + a few red ones that read as alerts */
  const ledN = small ? 420 : 820;
  const ledPos = new Float32Array(ledN * 3), ledCol = new Float32Array(ledN * 3);
  for (let i = 0; i < ledN; i++) {
    const r = RACKS[(Math.random() * RACKS.length) | 0] || [8, 2.6, 0, 1];
    ledPos[i * 3] = r[0] + (Math.random() - 0.5) * 2.6 - r[3] * 1.0;
    ledPos[i * 3 + 1] = 0.4 + Math.random() * 4.6;
    ledPos[i * 3 + 2] = r[2] + (Math.random() - 0.5) * 1.9;
    const p = Math.random();
    const col = p > 0.93 ? cRed : p > 0.72 ? cWhite : cCyan;
    ledCol[i * 3] = col.r; ledCol[i * 3 + 1] = col.g; ledCol[i * 3 + 2] = col.b;
  }
  const ledGeo = new THREE.BufferGeometry();
  ledGeo.setAttribute('position', new THREE.BufferAttribute(ledPos, 3));
  ledGeo.setAttribute('color', new THREE.BufferAttribute(ledCol, 3));
  const ledMat = new THREE.PointsMaterial({
    size: 0.17, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9,
    depthWrite: false, blending: THREE.AdditiveBlending, map: dotTexture()
  });
  const leds = new THREE.Points(ledGeo, ledMat);
  world.add(leds);

  function dotTexture() {
    const n = 32, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, n, n);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  const backMat = new THREE.MeshStandardMaterial({
    map: gridTex, color: 0x02050a, metalness: 0.2, roughness: 0.9,
    emissive: 0x07201d, emissiveMap: gridTex, emissiveIntensity: 0.10
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(120, 46), backMat);
  backWall.position.set(0, 16, MONO_Z - 16);
  backWall.receiveShadow = true;
  world.add(backWall);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0x1d4450, 0x02040a, 0.85); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xeafffb, 3.1);
  key.position.set(-11, 13, MONO_Z + 10);
  key.target.position.set(0, MONO_Y, MONO_Z);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
  key.shadow.camera.left = -12; key.shadow.camera.right = 12;
  key.shadow.camera.top = 12; key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1; key.shadow.camera.far = 70;
  key.shadow.bias = -0.0012; key.shadow.radius = 2;
  scene.add(key); scene.add(key.target);
  const rim = new THREE.SpotLight(CY, 34, 80, 0.8, 0.65, 1.3);
  rim.position.set(5, 9, MONO_Z - 13); rim.target.position.set(0, MONO_Y, MONO_Z);
  scene.add(rim); scene.add(rim.target);
  const accent = new THREE.PointLight(RED, 8, 40, 2);
  accent.position.set(-11, 2.2, MONO_Z + 6); scene.add(accent);
  const fill = new THREE.PointLight(0x8fd8ff, 6, 55, 2);
  fill.position.set(10, 6, MONO_Z + 10); scene.add(fill);
  const corridor = [];
  for (let i = 0; i < 5; i++) {
    const pl = new THREE.PointLight(i % 2 ? 0x8fd8ff : CY, 4.2, 26, 2);
    pl.position.set(i % 2 ? 4.6 : -4.6, 6.2, 12 - i * 14);
    scene.add(pl); corridor.push(pl);
  }


  /* ---------- the monogram, extruded in 3D ---------- */
  const monoGroup = new THREE.Group();
  monoGroup.position.set(0, MONO_Y, MONO_Z);
  monoGroup.rotation.y = -0.11;
  scene.add(monoGroup);
  let mono = null, monoGeo = null, monoMat = null, monoMirror = null, monoReady = false;
  let monoWidth = 9, monoHeightNatural = 3.2, monoY = 2.6;

  function buildMonogram(font) {
    let geo;
    try {
      geo = new TextGeometry(MONO, {
        font: font, size: 3.2, height: 0.92, curveSegments: small ? 4 : 9,
        bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelOffset: 0, bevelSegments: small ? 2 : 3
      });
    } catch (e) { return; }
    geo.center();
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
    const maxW = small ? 8.2 : 12.4;
    if (w > maxW) { const k = maxW / w; geo.scale(k, k, k); }
    geo.computeBoundingBox();
    monoWidth = geo.boundingBox.max.x - geo.boundingBox.min.x;
    monoHeightNatural = geo.boundingBox.max.y - geo.boundingBox.min.y;

    monoMat = new THREE.MeshPhysicalMaterial({
      color: 0xe9eff3, metalness: 1.0, roughness: 0.022, clearcoat: 1, clearcoatRoughness: 0.01,
      envMap: envChrome, envMapIntensity: 1.0, emissive: new THREE.Color(0x000000), emissiveIntensity: 0.0,
      transparent: true, opacity: 0
    });
    mono = new THREE.Mesh(geo, monoMat);
    mono.castShadow = true; mono.receiveShadow = false;
    monoGroup.add(mono);

    /* a mirrored copy under the floor reads as a real reflection for one extra draw call */
    const mirMat = new THREE.MeshBasicMaterial({
      color: 0x18a596, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    if (!small) {
      monoMirror = new THREE.Mesh(geo, mirMat);
      monoMirror.scale.y = -1;
      monoMirror.position.y = -MONO_Y * 2;
      monoMirror.renderOrder = 2;
      monoMirror.material.depthWrite = false;
      monoGroup.add(monoMirror);
    }

    /* bake the hall into the probe once: from here the chrome reflects the real racks and lights */
    try {
      monoGroup.visible = false;
      cubeCam.position.set(0, MONO_Y, MONO_Z + 2);
      cubeCam.update(renderer, scene);
      monoGroup.visible = true;
      monoMat.envMap = cubeRT.texture;
      monoMat.envMapIntensity = 2.8;
      monoMat.needsUpdate = true;
    } catch (e) { monoGroup.visible = true; }

    monoGeo = geo;
    monoNaturalW = monoGeo.boundingBox.max.x - monoGeo.boundingBox.min.x;
    monoReady = true;
    buildCollapseTargets(geo);
    fitMonogram();
  }

  /* area-weighted surface sampling: the particles land on the real glyph, not a box around it */
  function sampleSurface(geo, n) {
    const pos = geo.attributes.position.array;
    const idx = geo.index ? geo.index.array : null;
    const triN = idx ? idx.length / 3 : pos.length / 9;
    const areas = new Float32Array(triN), cum = new Float32Array(triN);
    let total = 0;
    for (let i = 0; i < triN; i++) {
      const a = (idx ? idx[i * 3] : i * 3) * 3, b = (idx ? idx[i * 3 + 1] : i * 3 + 1) * 3, c = (idx ? idx[i * 3 + 2] : i * 3 + 2) * 3;
      const ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2];
      const bx = pos[c] - pos[a], by = pos[c + 1] - pos[a + 1], bz = pos[c + 2] - pos[a + 2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      const ar = Math.sqrt(cx * cx + cy * cy + cz * cz) * 0.5;
      areas[i] = ar; total += ar; cum[i] = total;
    }
    const out = new Float32Array(n * 3);
    for (let s = 0; s < n; s++) {
      const r = Math.random() * total;
      let lo = 0, hi = triN - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
      const i = lo;
      const a = (idx ? idx[i * 3] : i * 3) * 3, b = (idx ? idx[i * 3 + 1] : i * 3 + 1) * 3, c = (idx ? idx[i * 3 + 2] : i * 3 + 2) * 3;
      let u = Math.random(), v = Math.random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w0 = 1 - u - v;
      out[s * 3] = pos[a] * w0 + pos[b] * u + pos[c] * v;
      out[s * 3 + 1] = pos[a + 1] * w0 + pos[b + 1] * u + pos[c + 1] * v;
      out[s * 3 + 2] = pos[a + 2] * w0 + pos[b + 2] * u + pos[c + 2] * v;
    }
    return out;
  }

  new FontLoader().load('./vendor/helvetiker_bold.typeface.json?v=4', f => { try { buildMonogram(f); } catch (e) {} });

  /* ---------- particle globe ---------- */
  const GN = small ? 1000 : 1700;
  const gBase = new Float32Array(GN * 3);
  const gTgt = new Float32Array(GN * 3);
  const gDelay = new Float32Array(GN);
  const GR = 3.15;
  for (let i = 0; i < GN; i++) {
    const k = i + 0.5;
    const phi = Math.acos(1 - 2 * k / GN);
    const th = Math.PI * (1 + Math.sqrt(5)) * k;
    const rr = GR * (0.985 + Math.random() * 0.03);
    gBase[i * 3] = Math.sin(phi) * Math.cos(th) * rr;
    gBase[i * 3 + 1] = Math.cos(phi) * rr;
    gBase[i * 3 + 2] = Math.sin(phi) * Math.sin(th) * rr;
    gDelay[i] = Math.random() * 0.35;
  }
  const gPos = new Float32Array(gBase);
  const gCol = new Float32Array(GN * 3);
  for (let i = 0; i < GN; i++) {
    const p = Math.random();
    const c = p > 0.96 ? cRed : p > 0.7 ? cWhite : cCyan;
    gCol[i * 3] = c.r; gCol[i * 3 + 1] = c.g; gCol[i * 3 + 2] = c.b;
  }
  const globeGeo = new THREE.BufferGeometry();
  globeGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  globeGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const dot = dotTexture();
  const globeMat = new THREE.PointsMaterial({
    size: 0.115, sizeAttenuation: true, vertexColors: true, map: dot,
    transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const globe = new THREE.Points(globeGeo, globeMat);
  globe.frustumCulled = false;
  monoGroup.add(globe);

  /* the halo: a sparse outer shell so the sphere reads as volume, not a sprinkle */
  const haloGeo = new THREE.BufferGeometry();
  const hPos = new Float32Array(GN * 0.22 * 3);
  for (let i = 0; i < hPos.length / 3; i++) {
    const k = i + 0.5, phi = Math.acos(1 - 2 * k / (hPos.length / 3)), th = Math.PI * (1 + Math.sqrt(5)) * k;
    const rr = GR * (1.18 + Math.random() * 0.35);
    hPos[i * 3] = Math.sin(phi) * Math.cos(th) * rr;
    hPos[i * 3 + 1] = Math.cos(phi) * rr;
    hPos[i * 3 + 2] = Math.sin(phi) * Math.sin(th) * rr;
  }
  haloGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  const haloMat = new THREE.PointsMaterial({
    size: 0.19, sizeAttenuation: true, color: CY, map: dot, transparent: true, opacity: 0.32,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const halo = new THREE.Points(haloGeo, haloMat);
  halo.frustumCulled = false;
  monoGroup.add(halo);

  const glowTex = (function () {
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    rg.addColorStop(0, 'rgba(180,255,244,0.95)');
    rg.addColorStop(0.28, 'rgba(46,230,200,0.42)');
    rg.addColorStop(0.6, 'rgba(46,230,200,0.12)');
    rg.addColorStop(1, 'rgba(46,230,200,0)');
    g.fillStyle = rg; g.fillRect(0, 0, n, n);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffffff, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
  }));
  glow.scale.setScalar(GR * 4.2);
  monoGroup.add(glow);

  function buildCollapseTargets(geo) {
    const t = sampleSurface(geo, GN);
    gTgt.set(t.subarray(0, GN * 3));
  }

  /* ---------- ignition: rings, sparks, flash ---------- */
  const ringGeo = new THREE.RingGeometry(0.55, 0.72, 48);
  const rings = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: CY, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    m.visible = false; scene.add(m);
    rings.push({ mesh: m, life: 0, max: 1, scale: 1 });
  }
  let ringIx = 0;

  const SPN = small ? 130 : 240;
  const sPos = new Float32Array(SPN * 3), sVel = new Float32Array(SPN * 3), sLife = new Float32Array(SPN);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.PointsMaterial({
    size: 0.14, sizeAttenuation: true, color: 0xdcfff8, map: dot, transparent: true,
    opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const sparks = new THREE.Points(sGeo, sMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkHead = 0;

  const flashLight = new THREE.PointLight(CY, 0, 26, 2);
  scene.add(flashLight);
  let flashI = 0;

  const hitPoint = new THREE.Vector3();
  function ignite(p, power) {
    power = power || 1;
    hitPoint.copy(p);
    /* rings */
    for (let n = 0; n < 2; n++) {
      const r = rings[ringIx = (ringIx + 1) % rings.length];
      r.mesh.position.copy(p);
      r.mesh.lookAt(camera.position);
      r.mesh.visible = true;
      r.life = 0; r.max = 0.55 + n * 0.18; r.scale = (2.6 + n * 2.2) * power;
      r.mesh.material.opacity = 0.9;
      r.mesh.material.color.setHex(n ? 0xdcfff8 : CY);
    }
    /* sparks */
    const n = small ? 26 : 42;
    for (let i = 0; i < n; i++) {
      const j = sparkHead = (sparkHead + 1) % SPN;
      const a = Math.random() * 6.283, b = Math.random() * 3.14;
      const sp = (1.6 + Math.random() * 5.2) * power;
      sPos[j * 3] = p.x; sPos[j * 3 + 1] = p.y; sPos[j * 3 + 2] = p.z;
      sVel[j * 3] = Math.sin(b) * Math.cos(a) * sp;
      sVel[j * 3 + 1] = Math.cos(b) * sp * 0.8 + 1.1;
      sVel[j * 3 + 2] = Math.sin(b) * Math.sin(a) * sp;
      sLife[j] = 1;
    }
    sGeo.attributes.position.needsUpdate = true;
    flashLight.position.copy(p);
    flashI = Math.min(1.6, flashI + 0.9 * power);
    sfx('zap');
    /* light up nearby racks */
    rackHeat = Math.min(1, rackHeat + 0.55);
  }

  function stepIgnition(dt) {
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.mesh.visible) continue;
      r.life += dt;
      const u = Math.min(1, r.life / r.max);
      const s = 0.4 + u * r.scale;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = (1 - u) * 0.85;
      if (u >= 1) r.mesh.visible = false;
    }
    let live = false;
    for (let i = 0; i < SPN; i++) {
      if (sLife[i] <= 0) continue;
      live = true;
      sLife[i] -= dt * 1.35;
      sVel[i * 3 + 1] -= dt * 6.2;
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      if (sLife[i] <= 0) sPos[i * 3 + 1] = -999;
    }
    if (live) sGeo.attributes.position.needsUpdate = true;
    flashI *= Math.pow(0.02, dt);
    flashLight.intensity = flashI * 18;
    rackHeat *= Math.pow(0.15, dt);
    if (rackHeat > 0.002) {
      for (let i = 0; i < RACKS.length; i++) {
        const d = Math.hypot(RACKS[i][0] - hitPoint.x, RACKS[i][2] - hitPoint.z);
        const k = Math.max(0, 1 - d / 14) * rackHeat;
        tmpCol.copy(baseCol).lerp(hotCol, k);
        rackMesh.setColorAt(i, tmpCol);
      }
      rackMesh.instanceColor.needsUpdate = true;
    }
  }
  const tmpCol = new THREE.Color();
  let rackHeat = 0;

  /* ---------- pointer + tilt ---------- */
  let tmx = 0, tmy = 0, mx = 0, my = 0;     /* pointer, -1..1 */
  let tiltX = 0, tiltY = 0, tTiltX = 0, tTiltY = 0;
  const ndc = new THREE.Vector2(0, 0);
  addEventListener('mousemove', e => {
    tmx = (e.clientX / innerWidth - 0.5) * 2; tmy = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!e.touches[0]) return;
    tmx = (e.touches[0].clientX / innerWidth - 0.5) * 2; tmy = (e.touches[0].clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  function enableTilt() {
    if (!window.DeviceOrientationEvent) return;
    const bind = () => addEventListener('deviceorientation', e => {
      if (e.gamma == null || e.beta == null) return;
      tTiltX = Math.max(-1, Math.min(1, e.gamma / 45));
      tTiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 45));
    }, { passive: true });
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') bind(); }).catch(() => {});
    } else bind();
  }

  const ray = new THREE.Raycaster();
  ray.params.Points.threshold = 0.55;
  const hitTargets = [rackMesh, towerMesh, floor];
  function castIgnite(clientX, clientY) {
    ndc.x = (clientX / innerWidth) * 2 - 1;
    ndc.y = -(clientY / innerHeight) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const list = hitTargets.slice();
    if (monoReady) list.push(mono);
    list.push(globe, halo);
    const hits = ray.intersectObjects(list, false);
    if (hits.length) {
      const h = hits[0];
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
      const p = h.point.clone().add(n ? n.multiplyScalar(0.25) : new THREE.Vector3());
      ignite(p, h.object === floor ? 1.35 : 1);
      return true;
    }
    /* empty air: the shield still takes the hit, at the depth of the globe */
    const dir = ray.ray.direction;
    const t = (MONO_Z + 6 - camera.position.z) / (dir.z || -1);
    const p = camera.position.clone().add(dir.multiplyScalar(Math.max(2, Math.min(60, t))));
    ignite(p, 0.7);
    return true;
  }

  /* ---------- audio: synthesized, no files ---------- */
  let AC = null, master = null, audioOn = true;
  function audioInit() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { AC = new C(); } catch (e) { AC = null; return; }
    master = AC.createGain();
    master.gain.value = audioOn ? 1 : 0;
    master.connect(AC.destination);
    if (AC.state === 'suspended') AC.resume();
  }
  function noiseBuf(dur) {
    const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    return b;
  }
  function whoosh(dur, g0) {
    const s = AC.createBufferSource(); s.buffer = noiseBuf(dur);
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480; f.Q.value = 0.7;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(g0, AC.currentTime + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function impact() {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(42, AC.currentTime + 0.7);
    g.gain.setValueAtTime(0.5, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.9);
    o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 0.95);
    const s = AC.createBufferSource(); s.buffer = noiseBuf(0.25);
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 220; f.Q.value = 0.9;
    const g2 = AC.createGain(); g2.gain.setValueAtTime(0.2, AC.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.3);
    s.connect(f); f.connect(g2); g2.connect(master); s.start();
  }
  function sub() {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(72, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(28, AC.currentTime + 1.1);
    g.gain.setValueAtTime(0.32, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.2);
    o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 1.25);
  }
  function shimmer() {
    [1760, 2640, 3520].forEach((hz, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = hz * (1 + i * 0.002);
      g.gain.setValueAtTime(0.0001, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.07 / (i + 1), AC.currentTime + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.55 + i * 0.1);
      o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 0.8);
    });
  }
  function riser() {
    const s = AC.createBufferSource(); s.buffer = noiseBuf(1.5);
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(380, AC.currentTime);
    f.frequency.exponentialRampToValueAtTime(2800, AC.currentTime + 1.4);
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.1, AC.currentTime + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.5);
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function settle() {
    [110, 165].forEach((hz, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.1 / (i + 1), AC.currentTime + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.6);
      o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 1.7);
    });
  }
  function zap() {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(1100 + Math.random() * 500, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(90, AC.currentTime + 0.16);
    g.gain.setValueAtTime(0.10, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.2);
    o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 0.22);
    const s = AC.createBufferSource(); s.buffer = noiseBuf(0.08);
    const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
    const g2 = AC.createGain(); g2.gain.setValueAtTime(0.05, AC.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.09);
    s.connect(f); f.connect(g2); g2.connect(master); s.start();
  }
  function sfx(name) {
    if (!AC || !audioOn) return;
    try {
      if (name === 'whoosh') whoosh(2.6, 0.1);
      else if (name === 'impact') { impact(); sub(); }
      else if (name === 'shimmer') shimmer();
      else if (name === 'riser') riser();
      else if (name === 'settle') settle();
      else if (name === 'zap') zap();
    } catch (e) {}
  }

  /* ---------- 2D portrait burn (kept from the v3 entrance: it is the part he signed off) ---------- */
  let PIMG = null, PRECT = null, MASK = null, MCTX = null;
  const CELL = small ? 18 : 14;
  let cells = [], morphSet = false;
  function layoutPortrait() {
    if (!PIMG) return;
    const ar = PIMG.naturalWidth / PIMG.naturalHeight;
    let h = Math.min(H * 0.56, 520), w = h * ar;
    if (w > W * 0.86) { w = W * 0.86; h = w / ar; }
    if (PRECT && Math.abs(PRECT.w - w) < 1 && Math.abs(PRECT.h - h) < 1) {
      PRECT.x = W / 2 - w / 2; PRECT.y = H / 2 - h / 2; return;
    }
    PRECT = { x: W / 2 - w / 2, y: H / 2 - h / 2, w: w, h: h };
    MASK = document.createElement('canvas');
    MASK.width = Math.ceil(w); MASK.height = Math.ceil(h);
    MCTX = MASK.getContext('2d');
    cells = [];
    for (let yy = 0; yy < h; yy += CELL) for (let xx = 0; xx < w; xx += CELL) {
      cells.push({ x: xx, y: yy, t: 0.02 + Math.random() * 0.98, d: Math.random() * 0.18 });
    }
  }
  (function initPortrait() {
    const el = document.querySelector('.hero .portrait img');
    const im = new Image();
    im.onload = () => { PIMG = im; layoutPortrait(); };
    im.src = el ? el.src : '/ibrahim-essam.jpg';
  })();

  function metalSlab(a, ctx) {
    if (!PRECT) return;
    const g = ctx.createLinearGradient(PRECT.x, PRECT.y, PRECT.x + PRECT.w, PRECT.y + PRECT.h);
    g.addColorStop(0, 'rgba(180,245,235,' + (0.30 * a).toFixed(3) + ')');
    g.addColorStop(0.38, 'rgba(22,70,64,' + (0.80 * a).toFixed(3) + ')');
    g.addColorStop(0.52, 'rgba(205,255,250,' + (0.42 * a).toFixed(3) + ')');
    g.addColorStop(0.60, 'rgba(14,48,44,' + (0.85 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(6,22,20,' + (0.90 * a).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(PRECT.x, PRECT.y, PRECT.w, PRECT.h);
    ctx.strokeStyle = 'rgba(46,230,200,' + (0.35 * a).toFixed(3) + ')';
    ctx.lineWidth = 1; ctx.strokeRect(PRECT.x + 0.5, PRECT.y + 0.5, PRECT.w - 1, PRECT.h - 1);
  }

  const burnSparks = [];
  function drawBurn(prog, dark) {
    const ctx = bctx;
    ctx.clearRect(0, 0, W, H);
    if (dark > 0) { ctx.fillStyle = 'rgba(4,6,10,' + dark.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (!PIMG || !PRECT || !MCTX) { metalSlab(1, ctx); return; }
    const w = PRECT.w, h = PRECT.h;
    MCTX.clearRect(0, 0, w, h);
    MCTX.fillStyle = '#fff';
    const edge = [];
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i], v = Math.max(0, Math.min(1, (prog - c.d) / 0.85));
      if (c.t < v) {
        MCTX.fillRect(c.x, c.y, CELL, CELL);
        if (c.t > v - 0.10) edge.push(c);
      }
    }
    MCTX.globalCompositeOperation = 'source-in';
    MCTX.drawImage(PIMG, 0, 0, w, h);
    MCTX.globalCompositeOperation = 'source-over';
    metalSlab(1 - Math.min(1, prog * 4), ctx);
    ctx.save();
    ctx.globalAlpha = Math.min(1, prog * 3);
    ctx.drawImage(MASK, PRECT.x, PRECT.y);
    ctx.restore();
    for (let e = 0; e < edge.length; e++) {
      const c2 = edge[e];
      ctx.fillStyle = 'rgba(220,255,250,' + (0.25 + Math.random() * 0.5).toFixed(2) + ')';
      ctx.fillRect(PRECT.x + c2.x + (Math.random() * CELL - 1), PRECT.y + c2.y + (Math.random() * CELL - 1), 2, 2);
    }
    if (edge.length && Math.random() < 0.6) {
      const c3 = edge[(Math.random() * edge.length) | 0];
      burnSparks.push({ x: PRECT.x + c3.x, y: PRECT.y + c3.y, vx: Math.random() - 0.5, vy: -0.6 - Math.random() * 1.8, l: 1 });
    }
    for (let z = burnSparks.length - 1; z >= 0; z--) {
      const S = burnSparks[z]; S.x += S.vx; S.y += S.vy; S.l -= 0.012;
      ctx.fillStyle = 'rgba(46,230,200,' + Math.max(0, S.l * 0.9).toFixed(3) + ')';
      ctx.fillRect(S.x - 1.2, S.y - 1.2, 2.4, 2.4);
      if (S.l <= 0) burnSparks.splice(z, 1);
    }
    const na = Math.max(0, Math.min(1, (prog - 0.42) / 0.35));
    if (na > 0) {
      ctx.save();
      ctx.textBaseline = 'middle';
      const fam = "'Space Grotesk',Arial,sans-serif";
      const pad = 26;
      let fs = Math.min(W * 0.045, 34);
      ctx.font = '700 ' + fs + 'px ' + fam;
      const wIB = ctx.measureText('IBRAHIM').width, wES = ctx.measureText('ESSAM').width;
      const availL = PRECT.x - pad, availR = W - (PRECT.x + PRECT.w) - pad;
      const sideFits = wIB + 4 <= availL && wES + 4 <= availR;
      if (!sideFits) {
        fs = Math.min(W * 0.065, 30);
        ctx.font = '700 ' + fs + 'px ' + fam;
        const widest = Math.max(ctx.measureText('IBRAHIM').width, ctx.measureText('ESSAM').width);
        if (widest > W * 0.86) { fs = fs * (W * 0.86) / widest; ctx.font = '700 ' + fs + 'px ' + fam; }
      }
      ctx.fillStyle = 'rgba(232,241,255,' + (0.92 * na).toFixed(3) + ')';
      ctx.shadowColor = 'rgba(46,230,200,.45)'; ctx.shadowBlur = 18;
      if (!sideFits) {
        const yTop = Math.max(PRECT.y - fs * 0.95, fs * 0.85);
        const yBot = Math.min(PRECT.y + PRECT.h + fs * 0.95, H - fs * 0.85);
        ctx.textAlign = 'center';
        ctx.fillText('IBRAHIM', W / 2, yTop);
        ctx.fillText('ESSAM', W / 2, yBot);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText('IBRAHIM', PRECT.x - pad, H / 2 - fs * 0.15);
        ctx.textAlign = 'left';
        ctx.fillText('ESSAM', PRECT.x + PRECT.w + pad, H / 2 - fs * 0.15);
      }
      ctx.restore();
    }
  }

  /* ---------- framing: the monogram is sized from the viewport, not hard-coded ---------- */
  const lookTarget = new THREE.Vector3(0, monoY, MONO_Z);
  let monoNaturalW = 1;
  function fitMonogram() {
    if (!monoReady) return;
    const dEnd = 13;
    const screenH = 2 * dEnd * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const screenW = screenH * camera.aspect;
    let k = (screenH * (small ? 0.28 : 0.29)) / monoHeightNatural;   /* letters keep a steady height */
    if (monoNaturalW * k > screenW * 0.64) k = (screenW * 0.64) / monoNaturalW;  /* long monograms shrink to fit */
    monoGroup.scale.setScalar(k);
    monoY = 0.75 + (monoHeightNatural * k) / 2;
    monoGroup.position.y = monoY;
    if (monoMirror) {
      const hk = monoHeightNatural * k;
      monoMirror.scale.y = -0.45;                                  /* a compressed, dim reflection reads better than a full mirror */
      monoMirror.position.y = (0.04 - monoY - 0.3 * hk) / k;
    }
    /* keep the rig aimed at wherever the monogram ended up */
    lookTarget.y = monoY;
    key.target.position.set(0, monoY, MONO_Z);
    rim.target.position.set(0, monoY, MONO_Z);
    accent.position.set(-11, monoY * 0.7, MONO_Z + 6);
    fill.position.set(10, monoY + 3, MONO_Z + 10);
  }
  const sweep = new THREE.PointLight(0xffffff, 0, 34, 2);
  scene.add(sweep);

  /* ---------- timeline ---------- */
  const T = { travel: 3900, collapse: 4900, lock: 6100, hold: 7500, morph: 8100, burn: 8800, rise: 10400, end: 11800 };
  const easeOut = u => 1 - Math.pow(1 - u, 3);
  const easeInOut = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

  let armed = FIX !== null, done = false, runStart = 0, lastNow = 0, firedCue = {};
  const heldStart = performance.now();

  function startRun() {
    if (armed || done) return;
    armed = true;
    audioInit();
    enableTilt();
    const h = ov.querySelector('.ie-hint'); if (h) h.classList.add('gone');
    const m = ov.querySelector('.ie-mute'); if (m) m.classList.add('on');
    runStart = performance.now(); firedCue = {};
    sfx('whoosh');
  }
  function toggleMute(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    audioOn = !audioOn;
    if (master) master.gain.value = audioOn ? 1 : 0;
    const b = ov.querySelector('.ie-mute');
    if (b) { b.textContent = audioOn ? '♪' : '✕'; b.title = audioOn ? 'sound on' : 'muted'; }
  }
  ov.querySelector('.ie-mute').addEventListener('click', toggleMute);
  ov.addEventListener('pointerdown', e => {
    if (e.target && e.target.closest && e.target.closest('.ie-mute')) return;
    if (!armed) startRun();
    try { castIgnite(e.clientX, e.clientY); } catch (err) {}
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { finish(); return; }
    if (!armed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); startRun(); }
  });
  addEventListener('wheel', () => { if (armed) finish(); }, { passive: true });
  addEventListener('pageshow', e => { if (e.persisted) finish(); });
  if (qs.has('autoplay')) setTimeout(startRun, 60);
  if (FIX !== null) {
    const h0 = ov.querySelector('.ie-hint'), m0 = ov.querySelector('.ie-mute');
    if (h0 && FIX > 0) h0.classList.add('gone');   /* only when the timeline is pinned past the gate */
    if (m0) m0.classList.add('on');
  }

  function finish() {
    if (done) return; done = true;
    ov.style.opacity = '0';
    document.documentElement.classList.remove('ie-intro-lock');
    document.documentElement.classList.add('ie-in');
    setTimeout(() => {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      try { renderer.dispose(); } catch (e) {}
    }, 700);
  }

  function setHud(bl, al) {
    if (bl != null && hudBL.textContent !== bl) hudBL.textContent = bl;
    if (al != null && hudAL.textContent !== al) hudAL.textContent = al;
  }

  /* ---------- per-frame ---------- */
  const tmpV = new THREE.Vector3();
  let flashScreen = 0, sweepOn = 0;

  function placeCamera(t) {
    const u = clamp01(t / T.travel);
    const ez = easeOut(u);
    let z = (small ? 7 : 16) + (-21 - (small ? 7 : 16)) * ez;
    let y = 3.6 + (3.9 - 3.6) * ez;
    const x = Math.sin(u * 2.3) * 1.1 * (1 - ez);
    if (t > T.travel) {
      const v = clamp01((t - T.travel) / 900);
      z += -1.4 * v; y += -0.15 * v;
    }
    const bob = Math.sin(t * 0.0009) * 0.15 + Math.sin(t * 0.00037) * 0.1;
    camera.position.set(x + mx * 0.5, y + bob + my * 0.28, z);
    camera.fov = 46 + (40 - 46) * ez - 1.4 * clamp01((t - T.travel) / 900);
    camera.updateProjectionMatrix();
    lookTarget.set(mx * 1.3, monoY + my * 0.7, MONO_Z);
    camera.lookAt(lookTarget);
    camera.rotateZ(Math.sin(t * 0.00031) * 0.006 + mx * 0.004);
  }

  function spinGlobe(t, collapseU) {
    const ang = t * 0.00038 + mx * 0.35;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tilt = 0.28 + my * 0.16 + tiltY * 0.18;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const pulse = 1 + Math.sin(t * 0.0012) * 0.012;
    const arr = globeGeo.attributes.position.array;
    for (let i = 0; i < GN; i++) {
      const bx = gBase[i * 3], by = gBase[i * 3 + 1], bz = gBase[i * 3 + 2];
      /* spin about Y, then tilt about X */
      let x = bx * ca - bz * sa, z = bx * sa + bz * ca;
      let y = by * ct - z * st; z = by * st + z * ct;
      x *= pulse; y *= pulse; z *= pulse;
      if (collapseU > 0) {
        const uu = clamp01((collapseU - gDelay[i]) / 0.7);
        const e = easeInOut(uu);
        const tx = gTgt[i * 3], ty = gTgt[i * 3 + 1], tz = gTgt[i * 3 + 2];
        /* a curved path so the stream arcs instead of sliding straight */
        const arc = Math.sin(e * Math.PI) * 0.55;
        x = x + (tx - x) * e + x * arc;
        y = y + (ty - y) * e + y * arc;
        z = z + (tz - z) * e + z * arc;
      }
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
    }
    globeGeo.attributes.position.needsUpdate = true;
    globe.rotation.z = tiltX * 0.12;
    halo.rotation.y = -ang * 0.35;
    halo.rotation.x = tilt * 0.6;
  }

  function frame(now) {
    if (done) return;
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    const t = armed ? ((FIX !== null || window.__IE_FIX) ? (window.__IE_FIX || FIX) : (now - runStart)) : 0;

    /* damping for pointer + tilt */
    const kk = 1 - Math.pow(1 - 0.08, dt * 60);
    mx += (tmx - mx) * kk; my += (tmy - my) * kk;
    tiltX += (tTiltX - tiltX) * kk; tiltY += (tTiltY - tiltY) * kk;

    placeCamera(t);

    /* globe + collapse */
    let collapseU = 0;
    if (t >= T.travel) collapseU = clamp01((t - T.travel) / (T.collapse - T.travel));
    if (monoReady) spinGlobe(t, collapseU);

    const globeFade = 1 - clamp01((t - (T.collapse - 150)) / 700);
    globeMat.opacity = 0.95 * globeFade;
    haloMat.opacity = 0.32 * (1 - collapseU * 0.8) * (t < T.travel ? 1 : Math.max(0, 1 - (t - T.travel) / 1200));
    globe.visible = globeFade > 0.01;
    glow.material.opacity = 0.55 * globeFade * (1 - collapseU * 0.5) + 0.04 * (collapseU > 0 ? 1 : 0);
    glow.scale.setScalar(GR * (4.2 - collapseU * 1.2) * (1 + Math.sin(t * 0.0016) * 0.03));
    glow.visible = globeFade > 0.01;

    /* monogram reveal + specular sweep */
    if (monoReady) {
      const mIn = clamp01((t - (T.travel + 520)) / (T.lock - (T.travel + 520)));
      mono.visible = mIn > 0.02;
      if (monoMirror) monoMirror.visible = mIn > 0.02;
      monoMat.opacity = mIn;
      monoMat.emissiveIntensity = 0.10 + 0.55 * Math.max(0, 1 - Math.abs(mIn - 0.72) * 3);
      const pop = 1 + 0.05 * (1 - clamp01((t - T.lock) / 700));
      mono.scale.setScalar(pop);
      if (monoMirror) monoMirror.material.opacity = 0.10 * mIn;
      if (mIn > 0.55) {
        sweepOn = 1;
        const sw = clamp01((t - (T.travel + 700)) / 1500);
        sweep.position.set(-11 + sw * 22, monoY + 3.0, MONO_Z + 5.5);
        sweep.intensity = 34 * Math.sin(sw * Math.PI);
      } else { sweep.intensity = 0; sweepOn = 0; }
    }

    /* ignition fx */
    stepIgnition(dt);
    leds.material.opacity = 0.9;
    leds.rotation.y = Math.sin(t * 0.0002) * 0.02;

    /* light rig breathes with the alert state */
    const alert = t < T.collapse ? 0.55 + 0.45 * Math.sin(t * 0.004) : 0.35;
    accent.intensity = 6 + alert * 6;
    rim.intensity = 20 + (t > T.lock ? 10 : 0);

    /* screen flash */
    const f1 = t >= T.collapse - 40 ? Math.max(0, 1 - (t - T.collapse + 40) / 260) * 0.42 : 0;
    const f2 = t >= T.lock - 30 ? Math.max(0, 1 - (t - T.lock + 30) / 240) * 0.22 : 0;
    flashScreen = Math.max(f1, f2);

    /* 2D burn layer takes over */
    if (t >= T.morph) {
      const dark = clamp01((t - T.morph) / 380);
      if (t < T.burn) drawBurn(0, dark);
      else {
        const bp = clamp01((t - T.burn) / (T.rise - T.burn));
        const rise = clamp01((t - T.rise) / (T.end - T.rise));
        drawBurn(bp, 1);
        burnCanvas.style.transform = rise > 0
          ? 'translateY(' + (-rise * 46).toFixed(1) + 'px) scale(' + (1 + rise * 0.05).toFixed(3) + ')'
          : 'none';
      }
      if (t < T.burn) { /* keep 3D visible under the darkening */ } 
    } else {
      bctx.clearRect(0, 0, W, H);
    }

    /* HUD */
    if (t < T.travel) setHud('establishing link…', '▲ intrusion detected');
    else if (t < T.collapse) setHud('breach in progress · 412 pkts', '▲ intrusion detected · 412 pkts');
    else if (t < T.hold) setHud('intrusion blocked · 33/33', '◈ threat neutralised');
    else if (t < T.morph) setHud('firewall engaged', '');
    else if (t < T.burn) setHud('resolving identity…', '');
    else setHud('identity resolved · 0 active threats', '');

    /* cues */
    if (FIX === null) {
      if (t >= T.collapse && !firedCue.impact) { firedCue.impact = 1; sfx('impact'); }
      if (t >= T.lock && !firedCue.shimmer) { firedCue.shimmer = 1; sfx('shimmer'); }
      if (t >= T.morph && !firedCue.riser) { firedCue.riser = 1; sfx('riser'); }
      if (t >= T.burn + 300 && !firedCue.settle) { firedCue.settle = 1; sfx('settle'); }
    }

    renderer.render(scene, camera);
    if (flashScreen > 0.003) {
      bctx.save();
      bctx.globalCompositeOperation = 'lighter';
      bctx.fillStyle = 'rgba(228,255,250,' + Math.min(0.42, flashScreen).toFixed(3) + ')';
      bctx.fillRect(0, 0, W, H);
      bctx.restore();
    }
    if (t >= T.end && FIX === null) { finish(); return; }
    requestAnimationFrame(frame);
  }

  /* ---------- sizing ---------- */
  function resize() {
    W = innerWidth; H = innerHeight;
    DPR = Math.min(small ? 1.75 : 2, devicePixelRatio || 1);
    renderer.setPixelRatio(DPR);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    burnCanvas.width = Math.floor(W * DPR); burnCanvas.height = Math.floor(H * DPR);
    bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    layoutPortrait();
    fitMonogram();
  }
  resize();
  addEventListener('resize', () => { resize(); });

  requestAnimationFrame(frame);
}
