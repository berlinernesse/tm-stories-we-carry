import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {paintPicture, paintQuestion, paintQuestionText} from './ornamentArt.js';
import {createReindeerDiorama} from './reindeer.js';
import firBranchUrl from '../../assets/tree/fir-branch.png';
import firBranchNormalUrl from '../../assets/tree/fir-branch-normal.png';
import firBranchToonUrl from '../../assets/tree/fir-branch-toon.png';
import firBranchSnowUrl from '../../assets/tree/fir-branch-snow.png';
import skyUrl from '../../assets/tree/sky.jpg';

const SKY_TURN = 0.8; // radians: turns the panorama so the sunset glow sits beside the star, not behind it

// ── Tree dimensions ──────────────────────────────────────────
const BASE_Y = 0.55;      // where the foliage starts
const HEIGHT = 10;        // foliage height
const RADIUS = 3.3;       // radius at the bottom
const TOP_Y = BASE_Y + HEIGHT;
const STAR_Y = TOP_Y + 0.42;
const FOV = 38;

const radiusAt = t => RADIUS * Math.pow(1 - t, 1.02) * (1 + 0.05 * Math.sin(t * 44));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ── Small canvas textures ────────────────────────────────────
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function backgroundTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1830'); bg.addColorStop(0.55, '#1d3a5e'); bg.addColorStop(1, '#35597d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const rand = seeded(7);
    for (let i = 0; i < 70; i++) {
      const x = rand() * w, y = rand() * h, r = 10 + rand() * 46;
      const warm = rand() > 0.75;
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      const col = warm ? '255,214,150' : rand() > 0.5 ? '200,225,255' : '150,190,255';
      glow.addColorStop(0, `rgba(${col},${0.10 + rand() * 0.16})`);
      glow.addColorStop(0.8, `rgba(${col},${0.05 + rand() * 0.06})`);
      glow.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
}

function stripeTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#b3121f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3ec';
    for (let i = 0; i < 6; i++) g.fillRect(0, 10 + i * 20, w, 3);
    const rand = seeded(3);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.15})`; g.fillRect(rand() * w, rand() * h, 1, 1); }
  });
}

function glitterTexture(base) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rand = seeded(base.length * 31);
    for (let i = 0; i < 6000; i++) {
      const v = rand();
      g.fillStyle = v > 0.6 ? `rgba(255,255,255,${rand() * 0.7})` : `rgba(80,30,40,${rand() * 0.25})`;
      g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
    }
  });
}

function snowSprite() {
  return canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}

// One branch card: a plane carrying the fir-branch PNG, bent down toward
// its tip and cupped at the edges so it reads as a drooping bough.
// `variant` picks the left or right half of the texture atlas.
function branchCardGeometry(variant) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 6);
  g.translate(0, 0.5, 0);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, -0.2 * y * y - 0.35 * x * x);
    uv.setX(i, uv.getX(i) * 0.5 + variant * 0.5);
  }
  g.computeVertexNormals();
  return g;
}

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.24 : 0.58;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3});
  g.center();
  return g;
}

// ─────────────────────────────────────────────────────────────
export function createTreeScene(container, {topics, word, onOrnamentClick, onStarReached, onLoadProgress, onReady, holdIntro = false}) {
  // Loading: every texture goes through three's default loading manager, so
  // its progress is the page's progress. Ready once they're all in (or after
  // 10 s, so a slow or failed image never leaves the loading screen stuck).
  let readyFired = false;
  const markReady = () => {
    if (readyFired) return;
    readyFired = true;
    onLoadProgress?.(1);
    onReady?.();
  };
  const manager = THREE.DefaultLoadingManager;
  manager.onProgress = (url, loaded, total) => onLoadProgress?.(loaded / total);
  manager.onLoad = markReady;
  manager.onError = () => {};
  const readyFallback = setTimeout(markReady, 10000);

  const renderer = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance'});
  // Render resolution: a fixed level, or 'auto', which starts at up to 1.5x
  // and steps down if frames run slow. Question text is drawn separately at
  // full screen sharpness (see the text layer below), so it never blurs.
  const screenDpr = window.devicePixelRatio || 1;
  const LEVELS = {low: 0.75, medium: 1, high: 1.5, ultra: 2};
  let quality = 'medium';
  let autoDpr = Math.min(screenDpr, 1.5);
  let dpr = LEVELS.medium;
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // skybox: a 360° winter-twilight panorama (equirectangular), so it turns with the
  // camera; the generated gradient shows for the moment it takes to load
  scene.background = backgroundTexture();
  scene.backgroundRotation.y = SKY_TURN;
  new THREE.TextureLoader().load(skyUrl, tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const old = scene.background;
    scene.background = tex;
    old?.dispose?.();
  });
  scene.fog = new THREE.Fog(0x0a1626, 30, 110); // starts past the tree so it only hazes the distance
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 600);
  scene.add(camera); // keep the 3D reindeer corner fixed during ornament close-ups
  const reindeer = createReindeerDiorama(camera);

  // lights
  const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x1a2a40, 0.55);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0dc, 1.2);
  key.position.set(4, 9, 9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb6ff, 0.7);
  rim.position.set(-6, 5, -4);
  scene.add(rim);
  const treeGlow = [0.25, 0.65].map(t => {
    const p = new THREE.PointLight(0xffb867, 0, 7, 1.5);
    p.position.set(0, BASE_Y + t * HEIGHT, radiusAt(t) * 0.55);
    scene.add(p);
    return p;
  });

  // floor, skirt, trunk
  const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 96), new THREE.MeshStandardMaterial({color: 0xb8c9de, roughness: 0.85, metalness: 0}));
  floor.rotation.x = -Math.PI / 2;
  floor.userData.snowColor = 0xdce6f2;
  scene.add(floor);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 0.08, 64), new THREE.MeshStandardMaterial({color: 0x7d1420, roughness: 0.9}));
  skirt.position.y = 0.04;
  skirt.userData.outline = true;
  scene.add(skirt);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, BASE_Y + HEIGHT * 0.7, 10), new THREE.MeshStandardMaterial({color: 0x3d2416, roughness: 0.95}));
  trunk.position.y = (BASE_Y + HEIGHT * 0.7) / 2;
  scene.add(trunk);
  const core = new THREE.Mesh(new THREE.ConeGeometry(RADIUS * 0.62, HEIGHT * 0.96, 40, 1, true), new THREE.MeshStandardMaterial({color: 0x173a22, roughness: 1, side: THREE.DoubleSide}));
  core.position.y = BASE_Y + HEIGHT / 2;
  scene.add(core);

  // ── Picture ornaments (the ten table topics) ──
  const pictures = [];
  const flipSide = [-1, 1, -1, 1, -1, 1, -1, 1, -1, 1];
  topics.forEach((topic, i) => {
    const t = 0.065 + i * 0.083;
    const R = 0.5 - i * 0.019;
    const phi = [-0.42, 0.3, -0.12, 0.5, -0.36, 0.08, -0.5, 0.34, -0.2, 0.22][i];
    const rr = radiusAt(t) * 0.93 + 0.12;
    const center = new THREE.Vector3(Math.sin(phi) * rr, BASE_Y + t * HEIGHT, Math.cos(phi) * rr);
    pictures.push({i, t, R, phi, center, topic});
  });

  const goldFrame = new THREE.MeshPhysicalMaterial({color: 0xd9ae63, metalness: 1, roughness: 0.42, clearcoat: 0, envMapIntensity: 0.55, emissive: 0xffb347, emissiveIntensity: 0});
  const goldBody = new THREE.MeshStandardMaterial({color: 0xc9a05a, metalness: 0.9, roughness: 0.4});
  const ribbonMat = new THREE.MeshStandardMaterial({color: 0xd8d0c6, roughness: 0.45, side: THREE.DoubleSide});
  const glassMat = new THREE.MeshPhysicalMaterial({color: 0xffffff, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.06, depthWrite: false, envMapIntensity: 0.4});

  const loadedPhotos = [];
  pictures.forEach(p => {
    const pivot = new THREE.Group();
    const hookY = p.center.y + p.R + 0.07;
    pivot.position.set(p.center.x, hookY, p.center.z);
    scene.add(pivot);

    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.34), ribbonMat);
    ribbon.position.y = 0.16;
    ribbon.rotation.z = flipSide[p.i] * 0.12;
    pivot.add(ribbon);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20), goldFrame);
    pivot.add(loop);

    const flipper = new THREE.Group();
    flipper.position.y = -(p.R + 0.07);
    pivot.add(flipper);

    const frame = new THREE.Mesh(new THREE.TorusGeometry(p.R, 0.07, 22, 80), goldFrame.clone());
    frame.userData.outline = true;
    flipper.add(frame);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(p.R, p.R, 0.07, 80), goldBody);
    body.rotation.x = Math.PI / 2;
    flipper.add(body);

    const picCanvas = paintPicture(null, p.topic.scene, p.i);
    const picTex = new THREE.CanvasTexture(picCanvas);
    picTex.colorSpace = THREE.SRGBColorSpace; picTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const front = new THREE.Mesh(new THREE.CircleGeometry(p.R - 0.02, 80), new THREE.MeshBasicMaterial({map: picTex}));
    front.position.z = 0.037;
    flipper.add(front);
    const domeR = (p.R - 0.02) / Math.sin(0.45);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(domeR, 48, 12, 0, Math.PI * 2, 0, 0.45), glassMat);
    glass.userData.hideInToon = true;
    glass.rotation.x = Math.PI / 2;
    glass.position.z = 0.038 - domeR * Math.cos(0.45);
    flipper.add(glass);

    const qCanvas = paintQuestion(null, p.i, p.topic.prompt, word);
    const qTex = new THREE.CanvasTexture(qCanvas);
    qTex.colorSpace = THREE.SRGBColorSpace; qTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const back = new THREE.Mesh(new THREE.CircleGeometry(p.R - 0.02, 80), new THREE.MeshBasicMaterial({map: qTex}));
    back.position.z = -0.037;
    back.rotation.y = Math.PI;
    flipper.add(back);

    if (p.topic.photo) {
      const img = new Image();
      img.onload = () => { paintPicture(picCanvas, p.topic.scene, p.i, img); picTex.needsUpdate = true; };
      img.src = p.topic.photo;
      loadedPhotos.push(img);
    }

    Object.assign(p, {back, pivot, flipper, frame, picCanvas, picTex, qCanvas, qTex, angle: 0, vel: 0, target: 0, done: false});
  });

  // Keeps foliage and decorations from covering an ornament's face.
  const blocksPicture = (pt, pad = 0) => pictures.some(p => {
    const dx = pt.x - p.center.x, dy = pt.y - p.center.y;
    return pt.z > p.center.z - 0.35 && Math.hypot(dx, dy) < p.R * 1.12 + pad;
  });
  const nearPicture = (pt, pad) => pictures.some(p => pt.distanceTo(p.center) < p.R + pad);
  // Boughs only need clearing in front of the face; the ones behind it frame it.
  const coversPicture = pt => pictures.some(p => {
    const dx = pt.x - p.center.x, dy = pt.y - p.center.y;
    return pt.z > p.center.z - 0.1 && Math.hypot(dx, dy) < p.R * 1.06;
  });

  // ── Branches, sprigs, light and bauble slots ──
  const rand = seeded(2026);
  const cards = [[], []]; // one list per texture variant
  const lightSpots = [], baubleSpots = [], berrySpots = [];
  const sticks = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tmpQ = new THREE.Quaternion();
  const BRANCHES = 300;
  const TOP_FILL = 140; // extra short branches so the crown is as full as the base
  for (let b = 0; b < BRANCHES + TOP_FILL; b++) {
    const t = b < BRANCHES ? Math.min(0.97, 1 - Math.sqrt(rand()) * 0.99 + 0.005) : 0.55 + rand() * 0.43;
    const a = rand() * Math.PI * 2;
    const y = BASE_Y + t * HEIGHT;
    const L = radiusAt(t) * (0.92 + rand() * 0.18) + 0.08;
    const droop = -0.12 - 0.22 * (1 - t) * rand();
    const dir = new THREE.Vector3(Math.sin(a), droop, Math.cos(a)).normalize();
    const base = new THREE.Vector3(0, y + 0.15, 0);
    sticks.push({base, dir, L});
    // Boughs: overlapping branch cards from near the trunk out past the tip.
    const cl = THREE.MathUtils.clamp(0.5 + L * 0.28, 0.5, 1.25) * (1 - t * 0.25);
    const n = Math.max(1, Math.ceil((L * 1.02 - cl * 0.85) / (cl * 0.45)) + 1);
    for (let k = 0; k < n; k++) {
      const along = n === 1 ? Math.max(0, L - cl * 0.8) : (k / (n - 1)) * Math.max(0, L * 1.02 - cl * 0.85);
      const s = along / L;
      const pos = base.clone().addScaledVector(dir, along);
      const extra = rand() < 0.75 ? 2 : 1;
      for (let e = 0; e < extra; e++) {
        const yaw = e ? (rand() < 0.5 ? -1 : 1) * (0.55 + rand() * 0.5) : (rand() - 0.5) * 0.5;
        const cd = dir.clone().applyAxisAngle(up, yaw);
        cd.y += -0.05 - rand() * 0.12;
        cd.normalize();
        const len = cl * (e ? 0.75 : 1) * (0.85 + rand() * 0.3);
        const h = new THREE.Vector3().crossVectors(cd, up).normalize();
        const roll = (rand() - 0.5) * 0.9;
        const nrm = new THREE.Vector3().crossVectors(h, cd).normalize();
        h.applyAxisAngle(cd, roll); nrm.applyAxisAngle(cd, roll);
        const tip = pos.clone().addScaledVector(cd, len);
        const mid = pos.clone().addScaledVector(cd, len * 0.5);
        if ([pos, mid, tip, mid.clone().addScaledVector(h, len * 0.25), mid.clone().addScaledVector(h, -len * 0.25)].some(coversPicture)) continue;
        cards[rand() < 0.5 ? 0 : 1].push({pos, h, d: cd, n: nrm, len, shade: 0.55 + 0.5 * Math.min(1, s * 1.2) + (rand() - 0.5) * 0.18});
      }
    }
    // fairy lights tucked just under the boughs
    for (let q = Math.round(L * 0.6 + rand()); q > 0; q--) {
      const lp = base.clone().addScaledVector(dir, L * (0.55 + rand() * 0.38));
      lp.y -= 0.06 + rand() * 0.06;
      if (!blocksPicture(lp, 0.05)) lightSpots.push(lp);
    }
    if (t < 0.86 && rand() < 0.42) baubleSpots.push({pos: base.clone().addScaledVector(dir, L * (0.86 + rand() * 0.1)), t});
    if (rand() < 0.2) berrySpots.push({pos: base.clone().addScaledVector(dir, L * (0.8 + rand() * 0.15)), a});
  }

  // Backing boughs: a cushion of foliage right behind each picture ornament,
  // fanned out flat toward the camera so no gap shows around the frame.
  const backRand = seeded(77);
  pictures.forEach(p => {
    const out = new THREE.Vector3(Math.sin(p.phi), 0, Math.cos(p.phi));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + backRand() * 0.4;
      const r = p.R * (0.15 + backRand() * 0.75);
      const pos = p.center.clone()
        .add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.9, 0))
        .addScaledVector(out, -(0.14 + backRand() * 0.3));
      // point outward across the picture plane, drooping a little, tips leaning forward
      const cd = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.8 - 0.25, 0.22).normalize();
      const len = (0.55 + backRand() * 0.35) * (0.7 + p.R * 0.6);
      const facing = out.clone().add(new THREE.Vector3(0, 0.35, 0)).normalize();
      const h = new THREE.Vector3().crossVectors(cd, facing).normalize();
      const nrm = new THREE.Vector3().crossVectors(h, cd).normalize();
      const tip = pos.clone().addScaledVector(cd, len);
      const mid = pos.clone().addScaledVector(cd, len * 0.5);
      if ([tip, mid].some(coversPicture)) continue;
      cards[backRand() < 0.5 ? 0 : 1].push({pos, h, d: cd, n: nrm, len, shade: 0.7 + backRand() * 0.2});
    }
  });

  // The leader: boughs angled upward around the very top, like a real fir.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + rand() * 0.3;
    const lean = 0.25 + (k % 2) * 0.35 + rand() * 0.15;
    const cd = new THREE.Vector3(Math.sin(a) * Math.sin(lean), Math.cos(lean), Math.cos(a) * Math.sin(lean)).normalize();
    const len = 0.7 + rand() * 0.5 - (k % 2) * 0.15;
    const pos = new THREE.Vector3(0, TOP_Y - 1.35 + (k % 2) * 0.35 + rand() * 0.2, 0);
    const h = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    const nrm = new THREE.Vector3().crossVectors(h, cd).normalize();
    cards[k % 2].push({pos, h, d: cd, n: nrm, len, shade: 0.95 + rand() * 0.15});
  }

  const loader = new THREE.TextureLoader();
  const branchMap = loader.load(firBranchUrl);
  branchMap.colorSpace = THREE.SRGBColorSpace;
  branchMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const branchNormal = loader.load(firBranchNormalUrl);
  const branchMat = new THREE.MeshStandardMaterial({
    map: branchMap, normalMap: branchNormal, roughness: 0.8, metalness: 0,
    side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true,
  });
  // the cel-shaded look swaps in hand-inked boughs (loaded only when first needed)
  branchMat.userData.toonMapUrl = firBranchToonUrl;
  branchMat.userData.snowMapUrl = firBranchSnowUrl;
  const m = new THREE.Matrix4(), col = new THREE.Color(), v = new THREE.Vector3();
  const boughs = cards.map((list, variant) => {
    const mesh = new THREE.InstancedMesh(branchCardGeometry(variant), branchMat, list.length);
    const sx = new THREE.Vector3(), sy = new THREE.Vector3(), sz = new THREE.Vector3();
    list.forEach((c, i) => {
      // width is half the length: each atlas tile is 1:2
      sx.copy(c.h).multiplyScalar(c.len * 0.6);
      sy.copy(c.d).multiplyScalar(c.len);
      sz.copy(c.n).multiplyScalar(c.len);
      m.makeBasis(sx, sy, sz).setPosition(c.pos);
      mesh.setMatrixAt(i, m);
      const warm = 1 + (rand() - 0.5) * 0.12;
      mesh.setColorAt(i, col.setRGB(c.shade * warm, c.shade * (1 + (rand() - 0.5) * 0.08), c.shade));
    });
    scene.add(mesh);
    return mesh;
  });

  const stickMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.022, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({color: 0x24170e, roughness: 1}), sticks.length);
  sticks.forEach((s, i) => {
    m.compose(s.base, tmpQ.setFromUnitVectors(up, s.dir), v.set(1, s.L * 0.6, 1));
    stickMesh.setMatrixAt(i, m);
  });
  scene.add(stickMesh);

  // ── Fairy lights ──
  const lights = lightSpots.map(p => ({pos: p, key: p.y + rand() * 1.4, level: 0, delay: 0, phase: rand() * 10, speed: 1.5 + rand() * 2.5}));
  lights.sort((a, b) => a.key - b.key);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 10, 8), new THREE.MeshBasicMaterial({toneMapped: false}), lights.length);
  lights.forEach((l, i) => { m.makeTranslation(l.pos.x, l.pos.y, l.pos.z); bulbs.setMatrixAt(i, m); bulbs.setColorAt(i, col.set(0x241a12)); });
  scene.add(bulbs);
  const lightOn = new THREE.Color(1.0, 0.72, 0.36);
  const lightOff = new THREE.Color(0.11, 0.085, 0.06);

  // ── Decorative baubles, matching the photo: magenta, blush glitter,
  //    champagne gold, silver glitter, red-and-white velvet, mirror balls ──
  const baubleKinds = [
    {mat: new THREE.MeshPhysicalMaterial({color: 0xc2185b, metalness: 0.85, roughness: 0.12, clearcoat: 1}), geo: new THREE.SphereGeometry(1, 28, 20)},
    {mat: new THREE.MeshStandardMaterial({map: glitterTexture('#e9a5b0'), metalness: 0.55, roughness: 0.42}), geo: new THREE.SphereGeometry(1, 28, 20)},
    {mat: new THREE.MeshPhysicalMaterial({color: 0xdcb98a, metalness: 1, roughness: 0.3, clearcoat: 0.5}), geo: new THREE.SphereGeometry(1, 28, 20)},
    {mat: new THREE.MeshStandardMaterial({map: glitterTexture('#cfc8c0'), metalness: 0.8, roughness: 0.38}), geo: new THREE.SphereGeometry(1, 28, 20)},
    {mat: new THREE.MeshStandardMaterial({map: stripeTexture(), roughness: 0.85}), geo: new THREE.SphereGeometry(1, 28, 20)},
    {mat: new THREE.MeshStandardMaterial({color: 0xe6cf9f, metalness: 1, roughness: 0.06, flatShading: true}), geo: new THREE.IcosahedronGeometry(1, 2)},
  ];
  const perKind = baubleKinds.map(() => []);
  const capSpots = [];
  baubleSpots.forEach((b, i) => {
    const size = (0.11 + rand() * 0.11) * (1 - b.t * 0.45);
    const pos = b.pos.clone();
    pos.y -= size + 0.1;
    if (nearPicture(pos, size + 0.35) || blocksPicture(pos, size)) return;
    const kind = Math.floor(rand() * baubleKinds.length);
    perKind[kind].push({pos, size, rot: rand() * Math.PI});
    capSpots.push({pos: pos.clone().add(new THREE.Vector3(0, size * 0.98, 0)), size});
  });
  baubleKinds.forEach((k, ki) => {
    const list = perKind[ki];
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(k.geo, k.mat, list.length);
    mesh.userData.outline = true;
    list.forEach((b, i) => {
      m.compose(b.pos, tmpQ.setFromAxisAngle(up, b.rot), v.setScalar(b.size));
      mesh.setMatrixAt(i, m);
    });
    scene.add(mesh);
  });
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 12), new THREE.MeshStandardMaterial({color: 0xd8b16f, metalness: 1, roughness: 0.3}), capSpots.length);
  capSpots.forEach((c, i) => { m.compose(c.pos, tmpQ.identity(), v.setScalar(c.size)); caps.setMatrixAt(i, m); });
  scene.add(caps);

  // velvet berry clusters and gold glitter leaves
  const berryList = [], leafList = [];
  berrySpots.forEach(bs => {
    if (nearPicture(bs.pos, 0.6) || blocksPicture(bs.pos, 0.15)) return;
    for (let k = 0; k < 5; k++) {
      berryList.push(bs.pos.clone().add(new THREE.Vector3((rand() - 0.5) * 0.18, (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.18)));
    }
    for (let k = 0; k < 3; k++) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6 + rand() * 0.6, bs.a + (rand() - 0.5) * 1.6, rand() * Math.PI));
      leafList.push({pos: bs.pos.clone().add(new THREE.Vector3((rand() - 0.5) * 0.3, -0.05, (rand() - 0.5) * 0.3)), q});
    }
  });
  const berries = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({color: 0x8a0f1e, roughness: 0.95}), berryList.length);
  berries.userData.outline = true;
  berryList.forEach((p, i) => { m.compose(p, tmpQ.identity(), v.setScalar(0.8 + rand() * 0.5)); berries.setMatrixAt(i, m); });
  scene.add(berries);
  const leafGeo = new THREE.CircleGeometry(1, 16);
  leafGeo.scale(0.07, 0.16, 1); leafGeo.translate(0, 0.14, 0);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({map: glitterTexture('#c9a46a'), metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide}), leafList.length);
  leafList.forEach((l, i) => { m.compose(l.pos, l.q, v.setScalar(1)); leaves.setMatrixAt(i, m); });
  scene.add(leaves);

  // ── Gifts under the tree ──
  const giftSpecs = [
    {x: 1.2, z: 2.3, w: 0.8, h: 0.55, d: 0.7, c: 0x8f1b2c, r: 0xe8c07a, rot: 0.3},
    {x: 2.15, z: 1.5, w: 0.6, h: 0.75, d: 0.6, c: 0xf2e6d8, r: 0xb3121f, rot: -0.4},
    {x: -2.6, z: 1.3, w: 0.9, h: 0.5, d: 0.8, c: 0x1f4a33, r: 0xe8c07a, rot: 0.6},
    {x: -1.9, z: 2.25, w: 0.45, h: 0.4, d: 0.45, c: 0xd88a9c, r: 0xfdf3e7, rot: 0.2},
    {x: 0.3, z: 1.6, w: 0.55, h: 0.35, d: 0.55, c: 0xc9a05a, r: 0x8f1b2c, rot: -0.2},
  ];
  giftSpecs.forEach(g => {
    const grp = new THREE.Group();
    grp.position.set(g.x, 0.08, g.z);
    grp.rotation.y = g.rot;
    const box = new THREE.Mesh(new THREE.BoxGeometry(g.w, g.h, g.d), new THREE.MeshStandardMaterial({color: g.c, roughness: 0.6}));
    box.position.y = g.h / 2;
    box.userData.outline = true;
    const rMat = new THREE.MeshStandardMaterial({color: g.r, roughness: 0.35, metalness: 0.4});
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.01, g.h + 0.01, 0.08), rMat); r1.position.y = g.h / 2;
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, g.h + 0.01, g.d + 0.01), rMat); r2.position.y = g.h / 2;
    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.08, 0.025, 48, 6, 2, 3), rMat); bow.position.y = g.h + 0.05;
    grp.add(box, r1, r2, bow);
    scene.add(grp);
  });

  // ── Star ──
  const starMat = new THREE.MeshStandardMaterial({color: 0xf1c862, metalness: 0.85, roughness: 0.22, emissive: 0xffc94d, emissiveIntensity: 0.05});
  const star = new THREE.Mesh(starGeometry(), starMat);
  star.userData.outline = true;
  star.position.set(0, STAR_Y, 0);
  scene.add(star);
  const starLight = new THREE.PointLight(0xffd88a, 0, 7, 1.5);
  starLight.position.set(0, STAR_Y, 0.6);
  scene.add(starLight);
  const haloMat = new THREE.SpriteMaterial({map: snowSprite(), color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending});
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(3.2);
  halo.position.copy(star.position);
  scene.add(halo);

  // ── Snow ──
  const SNOW = 900;
  const snowPos = new Float32Array(SNOW * 3), snowVel = new Float32Array(SNOW);
  for (let i = 0; i < SNOW; i++) {
    snowPos[i * 3] = (rand() - 0.5) * 18;
    snowPos[i * 3 + 1] = rand() * 15;
    snowPos[i * 3 + 2] = -4 + rand() * 13;
    snowVel[i] = 0.15 + rand() * 0.35;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({map: snowSprite(), size: 0.07, transparent: true, opacity: 0.75, depthWrite: false, color: 0xfff1e6}));
  scene.add(snow);

  // ── Post-processing ──
  // multisampled target so the alpha-to-coverage branch edges stay smooth
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4}));
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 1.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Camera choreography ──
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let tween = null;
  let focused = 0;
  let starMode = false;
  let starPower = 0;
  // whole-tree view: the camera circles the finished tree; drag to spin it
  let wholeView = false, orbiting = false, orbitAngle = 0, dragging = null, resumeAt = 0;

  function shotFor(index) {
    const aspect = camera.aspect || 1;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    if (index === 'whole') {
      const cy = STAR_Y * 0.5 + 0.2;
      const tall = (STAR_Y + 0.9) / 2 / half;
      const wide = (RADIUS * 1.25) / (half * aspect);
      const d = Math.max(tall, wide) * 1.32;
      // aim a little low so the tree sits above the bottom bar
      const pos = new THREE.Vector3(Math.sin(orbitAngle) * d, cy + 0.6, Math.cos(orbitAngle) * d);
      return {pos, look: new THREE.Vector3(0, cy - 1.1, 0)};
    }
    if (index === 'star') {
      const d = Math.max(4.2, 1.6 / (half * Math.min(aspect, 1)));
      return {pos: new THREE.Vector3(0, STAR_Y - 0.3, d), look: new THREE.Vector3(0, STAR_Y - 0.45, 0)};
    }
    const p = pictures[index];
    let d = p.R / (half * 0.56);
    d = Math.max(d, (p.R * 1.25) / (half * aspect));
    const out = new THREE.Vector3(Math.sin(p.phi), 0, Math.cos(p.phi));
    const pos = p.center.clone().addScaledVector(out, d * 0.25);
    pos.z += d * 0.97;
    pos.y += p.R * 0.18;
    const look = p.center.clone();
    look.y -= p.R * 0.32;
    return {pos, look};
  }

  function moveTo(shot, duration, done) {
    tween = {fromPos: camPos.clone(), fromLook: camLook.clone(), toPos: shot.pos, toLook: shot.look, t: 0, duration, done};
  }

  // Opening shot: start wide at the foot of the tree, then glide in.
  {
    const s = shotFor(0);
    camPos.copy(s.pos).add(new THREE.Vector3(0, 1.4, 5.5));
    camLook.copy(s.look).add(new THREE.Vector3(0, 0.6, 0));
  }
  let introPending = true;
  let held = holdIntro; // title screen: drift slowly round the tree until begin()

  // ── Interaction ──
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function hitActive(e) {
    if (starMode || tween) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(pictures[focused].flipper, true).length > 0;
  }
  const onClick = e => { if (hitActive(e)) onOrnamentClick?.(focused); };
  const onMove = e => {
    if (wholeView) {
      renderer.domElement.style.cursor = dragging ? 'grabbing' : 'grab';
      if (dragging && orbiting) {
        orbitAngle -= (e.clientX - dragging.x) * 0.006;
        dragging.x = e.clientX;
      }
      return;
    }
    renderer.domElement.style.cursor = hitActive(e) ? 'pointer' : 'default';
  };
  const onDown = e => {
    if (!wholeView) return;
    dragging = {x: e.clientX};
    renderer.domElement.setPointerCapture?.(e.pointerId);
  };
  const onUp = () => { if (dragging) { dragging = null; resumeAt = performance.now() + 2500; } };
  renderer.domElement.addEventListener('click', onClick);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointercancel', onUp);

  // ── Resize ──
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
    if (!tween && !introPending) {
      const s = shotFor(wholeView ? 'whole' : starMode ? 'star' : focused);
      camPos.copy(s.pos); camLook.copy(s.look);
    }
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ── Lit state ──
  let litTarget = 0;
  function applyLit() {
    const count = Math.round(litTarget * lights.length);
    let stagger = 0;
    lights.forEach((l, i) => {
      const want = i < count ? 1 : 0;
      if (want && l.goal !== 1) { l.delay = stagger; stagger += 0.035; }
      l.goal = want;
    });
  }

  // ── Look: realistic or cel-shaded ──
  // Every lit material gets a MeshToonMaterial twin (three flat light bands),
  // and marked decorations get an ink outline (inverted hull).
  const INK = 0x10241a;
  let toonReady = false;
  const outlines = [];
  let ramp = null;
  function setRamp(levels) {
    levels.forEach((v, i) => ramp.image.data.set([v, v, v, 255], i * 4));
    ramp.needsUpdate = true;
  }
  function makeRamp() {
    const data = new Uint8Array([105, 105, 105, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
    const ramp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.generateMipmaps = false;
    ramp.needsUpdate = true;
    return ramp;
  }
  function outlineMaterial(thickness) {
    const mat = new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide});
    mat.onBeforeCompile = sh => {
      sh.uniforms.inkWidth = {value: thickness};
      sh.vertexShader = 'uniform float inkWidth;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(normal) * inkWidth;');
    };
    mat.customProgramCacheKey = () => `ink-${thickness.toFixed(4)}`;
    return mat;
  }
  function buildToon() {
    ramp = makeRamp();
    const twins = new Map();
    const toonOf = mat => {
      if (twins.has(mat)) return twins.get(mat);
      const loadMap = url => {
        const tex = loader.load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        return tex;
      };
      let map = mat.map;
      if (mat.userData.toonMapUrl) map = loadMap(mat.userData.toonMapUrl);
      const t = new THREE.MeshToonMaterial({
        color: mat.color.clone().multiplyScalar(mat.metalness > 0.5 ? 1.15 : 1),
        map, gradientMap: ramp,
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
        emissiveIntensity: mat.emissiveIntensity ?? 1,
        side: mat.side, alphaTest: mat.alphaTest, alphaToCoverage: mat.alphaToCoverage,
        transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite,
      });
      if (mat.userData.snowMapUrl) {
        t.userData.greenMap = map;
        t.userData.snowMap = loadMap(mat.userData.snowMapUrl);
      }
      twins.set(mat, t);
      return t;
    };
    const meshes = [];
    scene.traverse(o => { if (o.isMesh && (o.material?.isMeshStandardMaterial)) meshes.push(o); });
    meshes.forEach(o => {
      o.userData.realMat = o.material;
      o.userData.toonMat = toonOf(o.material);
      if (!o.userData.outline) return;
      o.geometry.computeBoundingSphere();
      const width = THREE.MathUtils.clamp(o.geometry.boundingSphere.radius * 0.05, 0.008, 0.03);
      let ink;
      if (o.isInstancedMesh) {
        ink = new THREE.InstancedMesh(o.geometry, outlineMaterial(width), o.count);
        ink.instanceMatrix = o.instanceMatrix;
        ink.frustumCulled = false;
        o.parent.add(ink);
      } else {
        ink = new THREE.Mesh(o.geometry, outlineMaterial(width));
        o.add(ink);
      }
      ink.visible = false;
      outlines.push(ink);
    });
    toonReady = true;
  }
  let style = 'realistic';
  const snowMat = snow.material;
  function applyStyle(next) {
    style = ['toon', 'snow'].includes(next) ? next : 'realistic';
    const toon = style !== 'realistic';
    const snowy = style === 'snow';
    if (toon && !toonReady) buildToon();
    if (!toonReady) return;
    scene.traverse(o => {
      if (o.userData.realMat) {
        const target = toon ? o.userData.toonMat : o.userData.realMat;
        if (o.material !== target) {
          // carry animated values (frame pulse, star glow) across the swap
          target.emissiveIntensity = o.material.emissiveIntensity;
          o.material = target;
        }
        const tm = o.userData.toonMat;
        // Snowy: snow-capped boughs and a snowy floor
        if (tm.userData.snowMap) tm.map = snowy ? tm.userData.snowMap : tm.userData.greenMap;
        if (o.userData.snowColor) tm.color.set(snowy ? o.userData.snowColor : o.userData.realMat.color);
      }
      if (o.userData.hideInToon) o.visible = !toon;
    });
    outlines.forEach(ink => { ink.visible = toon; });
    bloom.strength = toon ? 0.45 : 0.6;
    snowMat.size = snowy ? 0.12 : 0.07;
    // snow needs cool, brighter light or it turns beige under the warm room light
    setRamp(snowy ? [150, 215, 255] : [105, 180, 255]);
    key.color.set(snowy ? 0xeef3ff : 0xffd7a8);
    hemi.color.set(snowy ? 0xe6eeff : 0xffe2c4);
    hemi.intensity = snowy ? 0.75 : 0.55;
    snowMat.opacity = snowy ? 0.95 : 0.75;
  }

  // ── Sharp question text ──
  // A transparent canvas over the WebGL view, painted at the screen's full
  // pixel density and warped with a CSS perspective transform onto the face of
  // the flipped ornament. The 3D text stays underneath, so nothing jumps.
  const textLayer = document.createElement('canvas');
  const TEXT_BOX = 512; // CSS size before the transform
  Object.assign(textLayer.style, {
    position: 'absolute', left: '0', top: '0',
    transformOrigin: '0 0', pointerEvents: 'none', opacity: '0', transition: 'opacity .15s', willChange: 'transform',
  });
  // (the page's stylesheet stretches canvases in this container to fill it)
  textLayer.style.setProperty('width', `${TEXT_BOX}px`, 'important');
  textLayer.style.setProperty('height', `${TEXT_BOX}px`, 'important');
  container.appendChild(textLayer);
  let textFor = -1, textShown = false;
  const corner = new THREE.Vector3();
  const quad = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; // canvas TL, TR, BR, BL in face units
  function toScreen(p, x, y, w, h) {
    const r = p.R - 0.02;
    corner.set(x * r, y * r, 0);
    p.back.localToWorld(corner).project(camera);
    return [(corner.x + 1) / 2 * w, (1 - corner.y) / 2 * h];
  }
  function updateTextLayer() {
    const p = pictures[focused];
    const show = !starMode && !tween && p.target === Math.PI
      && Math.abs(p.angle - Math.PI) < 0.03 && Math.abs(p.vel) < 0.1;
    if (show !== textShown) { textShown = show; textLayer.style.opacity = show ? '1' : '0'; }
    if (!show) return;
    const w = container.clientWidth, h = container.clientHeight;
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad.map(([x, y]) => toScreen(p, x, y, w, h));
    // backing resolution: the face's on-screen size in device pixels
    const need = Math.min(2048, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * (window.devicePixelRatio || 1) / 64) * 64);
    if (textFor !== focused || textLayer.width !== need) {
      textLayer.width = textLayer.height = need;
      paintQuestionText(textLayer, p.topic.prompt);
      textFor = focused;
    }
    // projective map from the TEXT_BOX square onto the four projected corners
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1;
    const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
    const S = TEXT_BOX;
    textLayer.style.transform = `matrix3d(${a / S},${d / S},0,${g / S},${b / S},${e / S},0,${k / S},0,0,1,0,${x0},${y0},0,1)`;
  }

  // ── Loop ──
  const clock = new THREE.Clock();
  let raf = 0;
  let paused = false;
  let perfTime = 0, perfFrames = 0;
  function applyDpr() {
    const base = quality === 'auto' ? autoDpr : LEVELS[quality];
    const next = base;
    if (next === dpr) return;
    dpr = next;
    renderer.setPixelRatio(dpr);
    composer.setPixelRatio(dpr);
    resize();
  }

  // ambience: a dark winter night that brightens as the tree is lit
  let amb = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const fogDark = new THREE.Color(0x08111f), fogLight = new THREE.Color(0xa9c3cc);
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!container.clientWidth) return;
    const raw = clock.getDelta();
    if (paused) return;
    const dt = Math.min(raw, 0.05);
    const time = clock.elapsedTime;

    // performance governor: every ~1.5 s, drop resolution a step if frames
    // average under ~45 fps (and stay there, so it never flickers between sizes)
    perfTime += raw; perfFrames++;
    if (perfFrames >= 90) {
      const avg = perfTime / perfFrames;
      perfTime = perfFrames = 0;
      if (quality === 'auto' && !tween && document.visibilityState === 'visible'
          && avg > 1 / 45 && autoDpr > 0.75) {
        autoDpr = Math.max(0.75, autoDpr - 0.25);
        applyDpr();
      }
    }

    const ambGoal = starMode ? 1 : litTarget;
    amb += (ambGoal - amb) * Math.min(1, dt * 1.2);
    hemi.intensity = lerp(0.04, 0.95, amb);
    key.intensity = lerp(0.12, 1.4, amb);
    rim.intensity = lerp(0.1, 0.8, amb);
    scene.environmentIntensity = lerp(0.08, 0.65, amb);
    scene.backgroundIntensity = lerp(0.4, 1, amb);
    scene.fog.color.copy(fogDark).lerp(fogLight, amb);

    if (held && !tween) {
      // a slow, wide drift around the dark tree behind the title
      orbitAngle = Math.sin(time * 0.06) * 0.45;
      const s = shotFor('whole');
      camPos.copy(s.pos); camLook.copy(s.look);
    }
    if (introPending && !held && camera.aspect) {
      introPending = false;
      moveTo(shotFor(0), holdIntro ? 3.0 : 2.0);
    }

    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.duration);
      const k = ease(tween.t);
      camPos.lerpVectors(tween.fromPos, tween.toPos, k);
      camLook.lerpVectors(tween.fromLook, tween.toLook, k);
      if (tween.t >= 1) { const d = tween.done; tween = null; d?.(); }
    }
    if (orbiting && !tween) {
      if (!dragging && performance.now() > resumeAt) orbitAngle += dt * 0.14;
      const s = shotFor('whole');
      camPos.copy(s.pos); camLook.copy(s.look);
    }
    camera.position.copy(camPos);
    camera.position.x += Math.sin(time * 0.31) * 0.05;
    camera.position.y += Math.sin(time * 0.23) * 0.03;
    camera.lookAt(camLook);
    reindeer.update(dt, time, camera.aspect, starMode);

    // ornaments: gentle sway + spring flip
    pictures.forEach(p => {
      p.pivot.rotation.z = Math.sin(time * 0.7 + p.i) * 0.025;
      p.vel += (p.target - p.angle) * 70 * dt;
      p.vel *= Math.exp(-11 * dt);
      p.angle += p.vel * dt;
      p.flipper.rotation.y = p.angle;
      const active = p.i === focused && !starMode;
      const pulse = active && p.target === 0 ? 0.06 + 0.06 * Math.sin(time * 3) : p.done ? 0.05 : 0;
      p.frame.material.emissiveIntensity += (pulse - p.frame.material.emissiveIntensity) * Math.min(1, dt * 6);
    });

    // fairy lights fade in one after another and twinkle
    let litCount = 0;
    lights.forEach((l, i) => {
      if (l.goal && l.delay > 0) l.delay -= dt;
      const goal = l.goal && l.delay <= 0 ? 1 : 0;
      l.level += (goal - l.level) * Math.min(1, dt * 5);
      litCount += l.level;
      const tw = 0.78 + 0.22 * Math.sin(time * l.speed + l.phase);
      col.copy(lightOff).lerp(lightOn, l.level).multiplyScalar(1 + l.level * (6 * tw - 1));
      bulbs.setColorAt(i, col);
    });
    bulbs.instanceColor.needsUpdate = true;
    const glow = litCount / Math.max(1, lights.length);
    treeGlow.forEach(p => { p.intensity = glow * 5; });

    // star
    const starGoal = starMode ? 1 : litTarget >= 1 ? 0.55 : 0;
    starPower += (starGoal - starPower) * Math.min(1, dt * 1.5);
    star.rotation.y = Math.sin(time * 0.5) * 0.35;
    star.material.emissiveIntensity = 0.05 + starPower * 4.5;
    starLight.intensity = starPower * 8;
    haloMat.opacity = starPower * 0.9;
    halo.scale.setScalar(3 + Math.sin(time * 2) * 0.15 + starPower * 1.5);

    // snow
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW; i++) {
      sp[i * 3 + 1] -= snowVel[i] * dt;
      sp[i * 3] += Math.sin(time * 0.6 + i) * 0.002;
      if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 15;
    }
    snowGeo.attributes.position.needsUpdate = true;

    composer.render();
    updateTextLayer();
  }
  frame();

  // ── Public API ──
  return {
    // leave the title screen: glide from the drift into the first ornament
    begin() {
      if (!held) return;
      held = false;
      orbitAngle = 0;
    },
    focus(index) {
      if (index === focused && !starMode) return;
      starMode = false;
      wholeView = orbiting = false;
      focused = index;
      introPending = false;
      held = false;
      moveTo(shotFor(index), 1.3);
    },
    setFlipped(index, flipped) {
      const p = pictures[index];
      p.target = flipped ? Math.PI : 0;
      p.vel += flipped ? 1.5 : -1.5;
    },
    setDone(doneList) { pictures.forEach((p, i) => { p.done = !!doneList[i]; }); },
    setQuality(next) { quality = next in LEVELS ? next : 'auto'; perfTime = perfFrames = 0; applyDpr(); },
    setPaused(next) { paused = !!next; if (!paused) clock.getDelta(); },
    setLit(fraction) { litTarget = Math.max(0, Math.min(1, fraction)); applyLit(); },
    setReindeerCount(count, options) { reindeer.setCount(count, options); },
    setWord(nextWord) {
      pictures.forEach(p => { paintQuestion(p.qCanvas, p.i, p.topic.prompt, nextWord); p.qTex.needsUpdate = true; });
    },
    repaint(nextWord) {
      textFor = -1;
      pictures.forEach(p => {
        paintPicture(p.picCanvas, p.topic.scene, p.i, loadedPhotos.find(img => img.src.endsWith(p.topic.photo)));
        p.picTex.needsUpdate = true;
      });
      this.setWord(nextWord);
    },
    flyToStar() {
      starMode = true;
      pictures.forEach(p => { p.target = 0; });
      moveTo(shotFor('star'), 2.6, () => setTimeout(() => onStarReached?.(), 600));
    },
    setStyle(next) { applyStyle(next); },
    viewWholeTree() {
      starMode = true;
      wholeView = true;
      orbiting = false;
      orbitAngle = 0;
      pictures.forEach(p => { p.target = 0; });
      moveTo(shotFor('whole'), 2.4, () => { orbiting = wholeView; });
    },
    dispose() {
      clearTimeout(readyFallback);
      if (manager.onLoad === markReady) manager.onLoad = manager.onProgress = manager.onError = undefined;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      scene.traverse(o => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach(mt => { mt.map?.dispose?.(); mt.dispose?.(); });
      });
      pmrem.dispose();
      composer.dispose?.();
      renderer.dispose();
      renderer.domElement.remove();
      textLayer.remove();
    },
  };
}
