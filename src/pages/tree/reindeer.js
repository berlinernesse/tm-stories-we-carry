import * as THREE from 'three';

// A tiny camera-anchored 3D diorama. Unlike objects at the foot of the tree,
// it remains visible when the camera zooms in on a Table Topics ornament.
// Only the word count comes from React/Supabase; animation stays local.
const GOAL = 20;
const ease = t => t * t * (3 - 2 * t);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createReindeerDiorama(camera) {
  const root = new THREE.Group();
  camera.add(root);

  const mat = (color) => new THREE.MeshBasicMaterial({color});
  // Warm, storybook colors: still legible at small presentation sizes.
  const brown = mat(0xae6945), darkBrown = mat(0x6b3e35);
  const cream = mat(0xffedd3), antler = mat(0xc49a72);
  const hoof = mat(0x47312c), blush = mat(0xee9893);
  const nosePink = mat(0xd96e79), eyeWhite = mat(0xfffaf1);
  const black = mat(0x291d22), eyeSparkle = mat(0xffffff);
  const earPink = mat(0xf6b1a4), tuftBrown = mat(0xbd7a50);
  const scarf = mat(0xb74858), snow = mat(0xe4ebef);
  const wood = mat(0x805037), gold = mat(0xffdb96);
  const milk = mat(0xe8f8ff), cookieMat = mat(0xe4a45d);

  const shape = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const ball = (parent, material, x, y, z, sx, sy = sx, sz = sx) => {
    const o = shape(parent, new THREE.SphereGeometry(1, 12, 9), material, x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const rod = (parent, material, start, end, radius = 0.035) => {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const line = shape(parent, new THREE.CylinderGeometry(radius * 0.8, radius, a.distanceTo(b), 7), material);
    line.position.copy(a).add(b).multiplyScalar(0.5);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return line;
  };

  const snowPatch = shape(root, new THREE.CircleGeometry(1.28, 40), snow, 0, 0.08, -0.22);
  snowPatch.scale.set(1.18, 0.39, 1);
  ball(root, mat(0xbeced4), -0.9, 0.13, -0.15, 0.06);
  ball(root, mat(0xbeced4), 0.88, 0.13, -0.15, 0.045);

  // Baby-reindeer proportions: an expressive face above a modest belly.
  // His snack-fuelled belly still grows into a huge cookie orb by 20/20.
  // +Z points toward the viewer (this diorama is attached to the camera).
  const deer = new THREE.Group();
  deer.position.set(-0.52, 0.08, 0.28);
  root.add(deer);
  const belly = ball(deer, brown, 0, 0.66, 0, 0.28, 0.30, 0.26);
  const bib = ball(deer, cream, 0, 0.56, 0.265, 0.175, 0.20, 0.055); // plush tummy patch
  ball(deer, cream, 0, 0.75, -0.29, 0.12, 0.11, 0.105); // tiny fluffy tail

  // Short, stout legs and little chocolate-colored hooves.
  for (const x of [-0.19, 0.19]) {
    for (const z of [-0.16, 0.16]) {
      rod(deer, brown, [x, 0.45, z], [x * 1.06, 0.17, z], 0.055);
      ball(deer, hoof, x * 1.06, 0.14, z + 0.016, 0.073, 0.055, 0.08);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.22);
  deer.add(head);
  ball(head, brown, 0, 0, 0, 0.275, 0.275, 0.225); // bigger, softer baby face
  ball(head, cream, 0, -0.04, 0.20, 0.205, 0.19, 0.072); // lighter face mask
  ball(head, cream, 0, -0.137, 0.244, 0.135, 0.093, 0.10); // small muzzle
  ball(head, nosePink, 0, -0.115, 0.346, 0.066, 0.055, 0.048);

  // A subtle little smile, visible without adding a separate texture file.
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.064, -0.19, 0.325),
    new THREE.Vector3(0, -0.213, 0.318),
    new THREE.Vector3(0.064, -0.19, 0.325),
  ]);
  shape(head, new THREE.TubeGeometry(smileCurve, 12, 0.007, 5, false), darkBrown);

  const eyes = [];
  const ears = [];
  for (const side of [-1, 1]) {
    // Large glossy eyes with white highlights that remain readable at low quality.
    const eye = ball(head, eyeWhite, side * 0.117, 0.073, 0.251, 0.064, 0.071, 0.033);
    const pupil = ball(head, black, side * 0.111, 0.072, 0.280, 0.042, 0.051, 0.026);
    const glint = ball(head, eyeSparkle, side * 0.111 - 0.015, 0.097, 0.304, 0.015, 0.017, 0.012);
    const glintSmall = ball(head, eyeSparkle, side * 0.111 + 0.014, 0.054, 0.307, 0.006);
    eyes.push([eye, pupil, glint, glintSmall]);
    ball(head, blush, side * 0.197, -0.071, 0.196, 0.064, 0.035, 0.028); // pink cheeks

    // Rounded ears, with rosy inner ears that face the audience.
    const ear = new THREE.Group();
    ear.position.set(side * 0.269, 0.16, 0.006);
    head.add(ear);
    ball(ear, brown, side * 0.04, 0.02, 0, 0.125, 0.082, 0.077);
    ball(ear, earPink, side * 0.045, 0.02, 0.065, 0.079, 0.049, 0.020);
    ear.rotation.z = side * -0.15;
    ears.push({ear, side});

    // Round-tipped, gentler antlers rather than sharp bare twigs.
    const x = side * 0.13;
    rod(head, antler, [x, 0.22, -0.035], [x + side * 0.052, 0.51, -0.04], 0.035);
    rod(head, antler, [x + side * 0.034, 0.41, -0.04], [x + side * 0.175, 0.50, -0.04], 0.022);
    rod(head, antler, [x + side * 0.051, 0.47, -0.04], [x + side * 0.012, 0.57, -0.04], 0.022);
    ball(head, antler, x + side * 0.052, 0.51, -0.04, 0.035);
    ball(head, antler, x + side * 0.175, 0.50, -0.04, 0.022);
    ball(head, antler, x + side * 0.012, 0.57, -0.04, 0.022);
  }

  // A fluffy forehead tuft and little festive scarf + bell.
  for (const [x, y, z, r] of [[-0.055, 0.255, 0.15, 0.058], [0.01, 0.276, 0.15, 0.067], [0.075, 0.245, 0.15, 0.052]]) {
    ball(head, tuftBrown, x, y, z, r, r * 0.85, r * 0.85);
  }
  ball(deer, scarf, 0, 0.922, 0.225, 0.19, 0.041, 0.09);
  ball(deer, gold, 0, 0.893, 0.325, 0.047, 0.048, 0.039);

  // Cookies, milk and a deliberately fragile table.
  // Rotate the table around its TOP, not its feet. This keeps the sign in
  // camera view when it tips, instead of throwing the whole table offscreen.
  const tablePivot = new THREE.Group();
  tablePivot.position.set(0.56, 0.70, 0.10);
  root.add(tablePivot);
  const table = new THREE.Group();
  table.position.y = -0.62;
  tablePivot.add(table);
  shape(table, new THREE.BoxGeometry(0.8, 0.09, 0.46), wood, 0, 0.62, 0);
  for (const x of [-0.32, 0.32]) for (const z of [-0.15, 0.15]) {
    shape(table, new THREE.BoxGeometry(0.075, 0.59, 0.075), darkBrown, x, 0.3, z);
  }
  const plate = shape(table, new THREE.CylinderGeometry(0.2, 0.2, 0.035, 24), cream, -0.15, 0.69, 0.025);
  const stationaryCookies = [];
  for (let i = 0; i < 3; i++) {
    const c = shape(table, new THREE.CylinderGeometry(0.075, 0.075, 0.024, 10), cookieMat,
      -0.27 + i * 0.1, 0.73 + i * 0.004, 0.03 + (i % 2) * 0.08);
    stationaryCookies.push(c);
  }
  const glass = shape(table, new THREE.CylinderGeometry(0.075, 0.07, 0.23, 16), milk, 0.21, 0.80, -0.04);
  // The warning sign belongs to the SAME camera-anchored diorama as the
  // reindeer, instead of floating separately in screen-space CSS. Its distance
  // from the reindeer therefore stays consistent across window sizes / zoom.
  // It is attached to the table, so it falls with the table at 20 words.
  shape(table, new THREE.BoxGeometry(0.055, 0.73, 0.065), wood, 0.12, 1.03, -0.10);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 768;
  signCanvas.height = 288;
  const ctx = signCanvas.getContext('2d');
  // A drawn wooden plaque with subtle edge and nail details; no external assets.
  ctx.fillStyle = '#352017';
  ctx.fillRect(14, 19, 740, 253);
  const plank = ctx.createLinearGradient(0, 14, 0, 276);
  plank.addColorStop(0, '#a46c43');
  plank.addColorStop(0.2, '#805135');
  plank.addColorStop(1, '#593620');
  ctx.fillStyle = plank;
  ctx.fillRect(17, 16, 734, 252);
  ctx.lineWidth = 17;
  ctx.strokeStyle = '#c69860';
  ctx.strokeRect(17, 16, 734, 252);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#f3c88b';
  ctx.strokeRect(31, 30, 706, 224);
  ctx.fillStyle = '#f5d39b';
  for (const x of [64, 704]) for (const y of [60, 222]) {
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 66px Arial, sans-serif';
  ctx.fillStyle = '#26150e';
  ctx.fillText("DON'T FEED", 387, 114);
  ctx.fillText('THE REINDEER!', 387, 199);
  ctx.fillStyle = '#fff0cc';
  ctx.fillText("DON'T FEED", 384, 110);
  ctx.fillText('THE REINDEER!', 384, 195);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  signTexture.anisotropy = 4;
  const sign = shape(table,
    new THREE.PlaneGeometry(1.16, 0.435),
    new THREE.MeshBasicMaterial({map: signTexture, transparent: true, side: THREE.DoubleSide, depthWrite: false}),
    0.12, 1.46, 0.13);
  sign.rotation.z = -0.035;
  const flyingCookie = shape(root, new THREE.CylinderGeometry(0.078, 0.078, 0.028, 12), cookieMat, 0.41, 0.88, 0.5);
  flyingCookie.visible = false;

  // Detached cookie crumbs and spilled milk stay in FRONT of the big belly,
  // so the catastrophe is still visible when the reindeer becomes a sphere.
  const crumbLandings = [
    [-0.37, 0.18, 0.95], [-0.10, 0.14, 0.99], [0.19, 0.12, 1.04],
    [0.50, 0.15, 1.06], [0.79, 0.16, 1.06], [1.01, 0.21, 1.01],
  ];
  const crashCrumbs = crumbLandings.map((landing, i) => {
    const crumb = shape(root, new THREE.CylinderGeometry(0.055 + i % 2 * 0.012, 0.055 + i % 2 * 0.012, 0.026, 10),
      cookieMat, 0.42, 0.77, 0.76);
    crumb.rotation.x = Math.PI / 2;
    crumb.visible = false;
    return {mesh: crumb, landing};
  });
  const milkPuddle = ball(root, milk, 0.72, 0.11, 0.98, 0.26, 0.022, 0.14);
  milkPuddle.visible = false;
  const milkDrops = Array.from({length: 5}, (_, i) => {
    const drop = ball(root, milk, 0.68, 0.76, 0.92, 0.035 + (i % 2) * 0.016);
    drop.visible = false;
    return drop;
  });

  function showDebris(progress) {
    const u = ease(clamp(progress, 0, 1));
    const visible = progress > 0.16;
    crashCrumbs.forEach(({mesh, landing}, i) => {
      mesh.visible = visible;
      if (!visible) return;
      const startX = 0.52 + i * 0.055;
      mesh.position.set(
        startX + (landing[0] - startX) * u,
        0.75 + (landing[1] - 0.75) * u + Math.sin(Math.PI * u) * (0.38 + i % 3 * 0.13),
        0.88 + (landing[2] - 0.88) * u,
      );
      mesh.rotation.set(Math.PI / 2 + u * (i % 2 ? 2.3 : -1.7), u * (i + 1), u * i * 1.1);
    });
    milkPuddle.visible = progress > 0.68;
    milkPuddle.scale.set(0.26 * clamp((progress - 0.68) / 0.32, 0, 1), 0.022, 0.14);
    milkDrops.forEach((drop, i) => {
      drop.visible = visible && progress < 0.90;
      if (drop.visible) {
        drop.position.set(0.7 + (i - 2) * 0.12 * u,
          0.76 + 0.5 * Math.sin(Math.PI * u) - 0.61 * u + (i % 2) * 0.08,
          0.94 + i * 0.012);
      }
    });
  }

  function hideDebris() {
    crashCrumbs.forEach(({mesh}) => {mesh.visible = false;});
    milkPuddle.visible = false;
    milkDrops.forEach(drop => {drop.visible = false;});
  }

  let count = 0;
  let queue = 0;
  let animation = null;
  let catastrophe = false;
  const original = {x: deer.position.x, y: deer.position.y};

  function setCount(next, {animate = false} = {}) {
    const n = clamp(Number(next) || 0, 0, GOAL);
    const old = count;
    count = n;
    if (n < GOAL && old === GOAL) {
      catastrophe = false;
      animation = null;
      queue = 0;
      hideDebris();
    }
    if (animate && n > old) {
      queue = clamp(queue + (n - old), 0, 3);
    }
    if (n === GOAL && !catastrophe && !animation && queue === 0) {
      catastrophe = true; // restore finale after a page reload, no replay
    }
  }

  function update(dt, time, aspect, hidden = false) {
    // Fixed inset in camera coordinates, away from the tree's tight zooms.
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2;
    const halfW = halfH * aspect;
    const scale = clamp(0.29 * Math.min(1, aspect / 1.45), 0.18, 0.30);
    root.scale.setScalar(scale);
    root.position.set(halfW - 1.37 * scale - 0.09, -halfH + 0.19, -2);
    root.visible = !hidden;
    if (hidden) return;

    if (!animation && queue > 0 && !catastrophe) {
      animation = {type: 'feed', elapsed: 0};
      queue--;
    }
    if (!animation && count === GOAL && !catastrophe) {
      animation = {type: 'crash', elapsed: 0};
      catastrophe = true;
    }
    if (animation) {
      animation.elapsed += dt;
      const t = animation.elapsed;
      if (animation.type === 'feed') {
        const p = clamp(t / 1.35, 0, 1);
        const reach = Math.sin(Math.PI * p);
        deer.position.x = original.x + 0.22 * reach;
        deer.rotation.y = -0.32 * reach; // turn toward the cookie table
        // Pops up from behind the snowbank before lunging for the cookie.
        deer.position.y = original.y - 0.18 * (1 - ease(clamp(p / 0.2, 0, 1))) + 0.12 * reach;
        head.rotation.z = -0.25 * reach;
        flyingCookie.visible = p > 0.10 && p < 0.78;
        if (flyingCookie.visible) {
          const f = ease(clamp((p - 0.10) / 0.68, 0, 1));
          flyingCookie.position.set(0.41 - 0.53 * f, 0.87 + 0.34 * f, 0.5);
          flyingCookie.rotation.z = f * 5;
        }
        if (p >= 1) animation = null;
      } else {
        const p = clamp(t / 2.8, 0, 1), roll = ease(p);
        deer.position.x = original.x + 0.83 * roll;
        deer.rotation.z = -Math.PI * 1.65 * roll;
        const topple = ease(clamp((p - 0.32) / 0.58, 0, 1));
        tablePivot.rotation.z = -0.62 * topple;
        tablePivot.rotation.x = -0.48 * topple;
        tablePivot.position.set(0.56 + 0.07 * topple, 0.70 - 0.22 * topple, 0.10 + 0.46 * topple);
        glass.rotation.z = 1.1 * roll;
        showDebris(p);
        stationaryCookies.forEach((cookie, i) => {
          cookie.position.x = -0.27 + i * 0.10 + (i - 1) * 0.20 * roll;
          cookie.position.y = 0.73 + i * 0.004 + 0.25 * Math.sin(Math.PI * roll);
        });
        if (p >= 1) animation = null;
      }
    }

    const feeding = animation?.type === 'feed';
    const crashed = animation?.type === 'crash';
    if (!feeding && !crashed && !catastrophe) {
      deer.position.set(original.x, original.y + Math.sin(time * 2) * 0.015, 0.28);
      deer.rotation.z = 0;
      deer.rotation.y = 0;
      head.rotation.z = Math.sin(time * 1.4) * 0.05;
      tablePivot.rotation.set(0, 0, 0);
      tablePivot.position.set(0.56, 0.70, 0.10);
      hideDebris();
      glass.rotation.z = 0;
      stationaryCookies.forEach((cookie, i) => {
        cookie.position.set(-0.27 + i * 0.10, 0.73 + i * 0.004, 0.03 + (i % 2) * 0.08);
      });
    }
    if (catastrophe && !crashed && !feeding) {
      deer.position.x = original.x + 0.83;
      deer.rotation.z = -Math.PI * 1.65;
      tablePivot.rotation.set(-0.48, 0, -0.62);
      tablePivot.position.set(0.63, 0.48, 0.56);
      glass.rotation.z = 1.1;
      showDebris(1);
    }
    flyingCookie.visible = !!feeding && flyingCookie.visible;

    const chonk = count / GOAL;
    // Smaller at zero, yet still wonderfully round at twenty.
    const f = 1 + 2.05 * Math.pow(chonk, 1.55);
    belly.scale.set(0.28 * f, 0.30 * (1 + chonk * 1.05), 0.26 * (1 + chonk * 1.2));
    // Keep the cream bib on the FRONT of the growing sphere, not buried in it.
    bib.position.z = belly.scale.z + 0.014;
    bib.scale.set(0.175 * (1 + 0.76 * chonk), 0.20 * (1 + 1.15 * chonk), 0.055);
    // Bring his face forward as his tummy grows, so the eyes stay visible at 20.
    head.position.z = 0.22 + 0.33 * Math.pow(chonk, 1.5);
    head.position.y = 1.05 + 0.07 * chonk;
    head.scale.setScalar(1 + 0.07 * chonk);

    // Occasional little blinks and an almost imperceptible ear wiggle.
    const blinkPhase = time % 5.1;
    const eyeHeight = blinkPhase < 0.15
      ? 0.15 + 0.85 * Math.abs(blinkPhase - 0.075) / 0.075
      : 1;
    eyes.forEach(([white, pupil, sparkle, smallSparkle]) => {
      white.scale.y = 0.071 * eyeHeight;
      pupil.scale.y = 0.051 * eyeHeight;
      sparkle.scale.y = 0.017 * eyeHeight;
      smallSparkle.scale.y = 0.006 * eyeHeight;
    });
    ears.forEach(({ear, side}) => { ear.rotation.z = -side * (0.15 + 0.045 * Math.sin(time * 1.6)); });
    // A tiny, increasingly dramatic head tilt with each milestone.
    if (!feeding && !crashed && !catastrophe) head.rotation.z -= 0.04 * Math.floor(count / 5);
  }

  return {setCount, update};
}
