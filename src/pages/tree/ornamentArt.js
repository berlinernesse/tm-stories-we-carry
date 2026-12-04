// Canvas painters for the picture ornaments: the Christmas picture on the
// front, and the Table Topic question on the back.

const SIZE = 1024;

const SCENES = {
  tree:     {sky: ['#16243f', '#3b2550'], ground: '#e9eef6', glyph: '🎄', glow: '#ffd27a'},
  gift:     {sky: ['#4a1020', '#8a2433'], ground: '#f3dccb', glyph: '🎁', glow: '#ffb3a1'},
  snowman:  {sky: ['#1a2b4d', '#47689a'], ground: '#f2f6fb', glyph: '⛄', glow: '#cfe3ff'},
  reindeer: {sky: ['#2a1438', '#c2566c'], ground: '#f4e6ee', glyph: '🦌', glow: '#ffc2a8'},
  cocoa:    {sky: ['#3a1d14', '#8b4b2b'], ground: '#f3e1cf', glyph: '☕', glow: '#ffd09a'},
  candle:   {sky: ['#120d1c', '#3e2433'], ground: '#ead9c6', glyph: '🕯️', glow: '#ffcf6b'},
  stocking: {sky: ['#173322', '#2f6b45'], ground: '#f2ece0', glyph: '🧦', glow: '#ffe0a3'},
  bell:     {sky: ['#3b2a0f', '#9c7430'], ground: '#f7ecd6', glyph: '🔔', glow: '#fff0b0'},
  cookie:   {sky: ['#4b1f1a', '#b05c3b'], ground: '#f6e4d2', glyph: '🍪', glow: '#ffd9a6'},
  star:     {sky: ['#0d1430', '#2c2f6e'], ground: '#e7ebf7', glyph: '⭐', glow: '#fff3b8'},
};

function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return c;
}

export function paintPicture(canvas, sceneKey, index, photo) {
  canvas = canvas || makeCanvas();
  const g = canvas.getContext('2d');
  const s = SCENES[sceneKey] || SCENES.tree;
  const rand = rng(index + 3);
  const C = SIZE / 2;

  g.clearRect(0, 0, SIZE, SIZE);
  g.save();
  g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.clip();

  if (photo && photo.complete && photo.naturalWidth) {
    const r = Math.max(SIZE / photo.naturalWidth, SIZE / photo.naturalHeight);
    const w = photo.naturalWidth * r, h = photo.naturalHeight * r;
    g.drawImage(photo, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  } else {
    // sky
    const sky = g.createLinearGradient(0, 0, 0, SIZE);
    sky.addColorStop(0, s.sky[0]); sky.addColorStop(0.75, s.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, SIZE, SIZE);
    // glow behind subject
    const glow = g.createRadialGradient(C, C * 0.95, 20, C, C * 0.95, C * 0.85);
    glow.addColorStop(0, s.glow + 'cc'); glow.addColorStop(1, s.glow + '00');
    g.fillStyle = glow; g.fillRect(0, 0, SIZE, SIZE);
    // distant hills
    g.fillStyle = s.ground; g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(0, SIZE * 0.72);
    for (let x = 0; x <= SIZE; x += 64) g.lineTo(x, SIZE * 0.70 + Math.sin(x / 140 + index) * 26);
    g.lineTo(SIZE, SIZE); g.lineTo(0, SIZE); g.fill();
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(0, SIZE * 0.8);
    g.quadraticCurveTo(C * 0.6, SIZE * 0.72, C, SIZE * 0.79);
    g.quadraticCurveTo(C * 1.5, SIZE * 0.86, SIZE, SIZE * 0.77);
    g.lineTo(SIZE, SIZE); g.lineTo(0, SIZE); g.fill();
    // little pines on the hills
    g.fillStyle = '#0f2a1d';
    for (let i = 0; i < 7; i++) {
      const x = rand() * SIZE, y = SIZE * (0.74 + rand() * 0.04), h = 50 + rand() * 60;
      g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.32, y); g.lineTo(x + h * 0.32, y); g.fill();
    }
    // the subject
    g.font = `${SIZE * 0.42}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#0008'; g.shadowBlur = 40; g.shadowOffsetY = 18;
    g.fillText(s.glyph, C, C * 1.02);
    g.shadowColor = 'transparent';
    // snow
    for (let i = 0; i < 140; i++) {
      const r = 2 + rand() * 7;
      g.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.6})`;
      g.beginPath(); g.arc(rand() * SIZE, rand() * SIZE * 0.85, r, 0, Math.PI * 2); g.fill();
    }
  }
  // warm film tone + vignette, so every picture reads like an old print
  g.globalCompositeOperation = 'soft-light';
  g.fillStyle = '#f0b66a55'; g.fillRect(0, 0, SIZE, SIZE);
  g.globalCompositeOperation = 'source-over';
  const vig = g.createRadialGradient(C, C, C * 0.55, C, C, C);
  vig.addColorStop(0, '#0000'); vig.addColorStop(1, '#000a');
  g.fillStyle = vig; g.fillRect(0, 0, SIZE, SIZE);
  g.restore();
  return canvas;
}

function wrap(g, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function paintQuestion(canvas, index, prompt, word) {
  canvas = canvas || makeCanvas();
  const g = canvas.getContext('2d');
  const C = SIZE / 2;
  g.clearRect(0, 0, SIZE, SIZE);
  g.save();
  g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.clip();

  const paper = g.createRadialGradient(C, C * 0.8, 40, C, C, C);
  paper.addColorStop(0, '#fff9ee'); paper.addColorStop(0.8, '#f6e6cd'); paper.addColorStop(1, '#e8cfa6');
  g.fillStyle = paper; g.fillRect(0, 0, SIZE, SIZE);

  // fine gold rings
  g.strokeStyle = '#b8893f'; g.lineWidth = 6;
  g.beginPath(); g.arc(C, C, C - 46, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(C, C, C - 62, 0, Math.PI * 2); g.stroke();

  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#9a2433';
  g.font = '700 34px "DM Sans", sans-serif';
  g.letterSpacing = '8px';
  g.fillText(`TABLE TOPIC ${String(index + 1).padStart(2, '0')}`, C, 196);
  g.letterSpacing = '0px';
  g.fillStyle = '#b8893f';
  g.font = '40px serif';
  g.fillText('✦', C, 250);

  // fit the question into the circle
  let size = 74, lines;
  do {
    g.font = `600 ${size}px "Playfair Display", Georgia, serif`;
    lines = wrap(g, prompt, SIZE * 0.66);
    size -= 3;
  } while (lines.length * size * 1.22 > 430 && size > 34);
  const lh = (size + 3) * 1.22;
  const top = C + 20 - (lines.length - 1) * lh / 2;
  g.fillStyle = '#2b1518';
  lines.forEach((l, i) => g.fillText(l, C, top + i * lh));

  g.fillStyle = '#7b5a3c';
  g.font = 'italic 500 32px "Playfair Display", Georgia, serif';
  g.fillText(`Weave in the word: “${word}”`, C, SIZE - 190);
  g.restore();
  return canvas;
}
