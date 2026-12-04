import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {paintPicture, paintQuestion} from './ornamentArt.js';
import firBranchUrl from '../../assets/tree/fir-branch.png';
import firBranchNormalUrl from '../../assets/tree/fir-branch-normal.png';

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
    bg.addColorStop(0, '#12070b'); bg.addColorStop(0.55, '#2a0f17'); bg.addColorStop(1, '#3a1a14');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const rand = seeded(7);
    for (let i = 0; i < 70; i++) {
      const x = rand() * w, y = rand() * h, r = 10 + rand() * 46;
      const warm = rand() > 0.3;
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      const col = warm ? '255,196,120' : '255,120,140';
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
export function createTreeScene(container, {topics, word, onOrnamentClick, onStarReached}) {
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = backgroundTexture();
  scene.fog = new THREE.Fog(0x22090f, 14, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 80);

  // lights
  scene.add(new THREE.HemisphereLight(0xffe2c4, 0x2a0d10, 0.55));
  const key = new THREE.DirectionalLight(0xffd7a8, 1.2);
  key.position.set(4, 9, 9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8f8f, 0.7);
  rim.position.set(-6, 5, -4);
  scene.add(rim);
  const treeGlow = [0.15, 0.38, 0.6, 0.82].map(t => {
    const p = new THREE.PointLight(0xffb867, 0, 5.5, 1.6);
    p.position.set(0, BASE_Y + t * HEIGHT, radiusAt(t) * 0.55);
    scene.add(p);
    return p;
  });

  // floor, skirt, trunk
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({color: 0x2b1512, roughness: 0.55, metalness: 0.1}));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 0.08, 64), new THREE.MeshStandardMaterial({color: 0x7d1420, roughness: 0.9}));
  skirt.position.y = 0.04;
  scene.add(skirt);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, BASE_Y + HEIGHT * 0.7, 10), new THREE.MeshStandardMaterial({color: 0x3d2416, roughness: 0.95}));
  trunk.position.y = (BASE_Y + HEIGHT * 0.7) / 2;
  scene.add(trunk);
  const core = new THREE.Mesh(new THREE.ConeGeometry(RADIUS * 0.62, HEIGHT * 0.96, 40, 1, true), new THREE.MeshStandardMaterial({color: 0x10261a, roughness: 1, side: THREE.DoubleSide}));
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
    flipper.add(frame);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(p.R, p.R, 0.07, 80), goldBody);
    body.rotation.x = Math.PI / 2;
    flipper.add(body);

    const picCanvas = paintPicture(null, p.topic.scene, p.i);
    const picTex = new THREE.CanvasTexture(picCanvas);
    picTex.colorSpace = THREE.SRGBColorSpace; picTex.anisotropy = 8;
    const front = new THREE.Mesh(new THREE.CircleGeometry(p.R - 0.02, 80), new THREE.MeshBasicMaterial({map: picTex}));
    front.position.z = 0.037;
    flipper.add(front);
    const domeR = (p.R - 0.02) / Math.sin(0.45);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(domeR, 48, 12, 0, Math.PI * 2, 0, 0.45), glassMat);
    glass.rotation.x = Math.PI / 2;
    glass.position.z = 0.038 - domeR * Math.cos(0.45);
    flipper.add(glass);

    const qCanvas = paintQuestion(null, p.i, p.topic.prompt, word);
    const qTex = new THREE.CanvasTexture(qCanvas);
    qTex.colorSpace = THREE.SRGBColorSpace; qTex.anisotropy = 8;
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

    Object.assign(p, {pivot, flipper, frame, picCanvas, picTex, qCanvas, qTex, angle: 0, vel: 0, target: 0, done: false});
  });

  // Keeps foliage and decorations from covering an ornament's face.
  const blocksPicture = (pt, pad = 0) => pictures.some(p => {
    const dx = pt.x - p.center.x, dy = pt.y - p.center.y;
    return pt.z > p.center.z - 0.35 && Math.hypot(dx, dy) < p.R * 1.12 + pad;
  });
  const nearPicture = (pt, pad) => pictures.some(p => pt.distanceTo(p.center) < p.R + pad);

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
        if ([pos, mid, tip, mid.clone().addScaledVector(h, len * 0.25), mid.clone().addScaledVector(h, -len * 0.25)].some(pt => blocksPicture(pt))) continue;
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

  function shotFor(index) {
    const aspect = camera.aspect || 1;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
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
  const onMove = e => { renderer.domElement.style.cursor = hitActive(e) ? 'pointer' : 'default'; };
  renderer.domElement.addEventListener('click', onClick);
  renderer.domElement.addEventListener('pointermove', onMove);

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
      const s = shotFor(starMode ? 'star' : focused);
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

  // ── Loop ──
  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!container.clientWidth) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    if (introPending && camera.aspect) {
      introPending = false;
      moveTo(shotFor(0), 3.2);
    }

    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.duration);
      const k = ease(tween.t);
      camPos.lerpVectors(tween.fromPos, tween.toPos, k);
      camLook.lerpVectors(tween.fromLook, tween.toLook, k);
      if (tween.t >= 1) { const d = tween.done; tween = null; d?.(); }
    }
    camera.position.copy(camPos);
    camera.position.x += Math.sin(time * 0.31) * 0.05;
    camera.position.y += Math.sin(time * 0.23) * 0.03;
    camera.lookAt(camLook);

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
    treeGlow.forEach(p => { p.intensity = glow * 3.2; });

    // star
    const starGoal = starMode ? 1 : litTarget >= 1 ? 0.55 : 0;
    starPower += (starGoal - starPower) * Math.min(1, dt * 1.5);
    star.rotation.y = Math.sin(time * 0.5) * 0.35;
    starMat.emissiveIntensity = 0.05 + starPower * 4.5;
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
  }
  frame();

  // ── Public API ──
  return {
    focus(index) {
      if (index === focused && !starMode) return;
      starMode = false;
      focused = index;
      introPending = false;
      moveTo(shotFor(index), 2.8);
    },
    setFlipped(index, flipped) {
      const p = pictures[index];
      p.target = flipped ? Math.PI : 0;
      p.vel += flipped ? 1.5 : -1.5;
    },
    setDone(doneList) { pictures.forEach((p, i) => { p.done = !!doneList[i]; }); },
    setLit(fraction) { litTarget = Math.max(0, Math.min(1, fraction)); applyLit(); },
    setWord(nextWord) {
      pictures.forEach(p => { paintQuestion(p.qCanvas, p.i, p.topic.prompt, nextWord); p.qTex.needsUpdate = true; });
    },
    repaint(nextWord) {
      pictures.forEach(p => {
        paintPicture(p.picCanvas, p.topic.scene, p.i, loadedPhotos.find(img => img.src.endsWith(p.topic.photo)));
        p.picTex.needsUpdate = true;
      });
      this.setWord(nextWord);
    },
    flyToStar() {
      starMode = true;
      pictures.forEach(p => { p.target = 0; });
      moveTo(shotFor('star'), 4.2, () => setTimeout(() => onStarReached?.(), 1400));
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('pointermove', onMove);
      scene.traverse(o => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach(mt => { mt.map?.dispose?.(); mt.dispose?.(); });
      });
      pmrem.dispose();
      composer.dispose?.();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
