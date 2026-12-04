// ─────────────────────────────────────────────────────────────
//  Star burst sound: a soft boom followed by a shower of twinkles.
//  Synthesised with the Web Audio API, so there is no file to load.
// ─────────────────────────────────────────────────────────────

let ctx = null;

// high notes of a C major pentatonic, for sparkles that always sound sweet
const SPARKLE = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349.3, 2637, 3136, 3520];
const CHORD = [1046.5, 1318.5, 1568, 2093]; // C6 E6 G6 C7

export const STAR_BURST_SECONDS = 4;

export function playStarBurst() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
  } catch { return; }
  const now = ctx.currentTime + 0.02;

  // master: gentle compressor and an echo so the twinkles ring on
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(comp);
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.23;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.38;
  const wet = ctx.createGain();
  wet.gain.value = 0.45;
  echo.connect(feedback).connect(echo);
  echo.connect(wet).connect(master);

  // 1. the burst: noise swept from bright to dark
  const len = 1.6;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(5000, now);
  lp.frequency.exponentialRampToValueAtTime(180, now + len);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, now);
  ng.gain.exponentialRampToValueAtTime(0.55, now + 0.03);
  ng.gain.exponentialRampToValueAtTime(0.0001, now + len);
  noise.connect(lp).connect(ng).connect(master);
  noise.start(now);
  noise.stop(now + len);

  // 2. a low thump underneath
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(120, now);
  thump.frequency.exponentialRampToValueAtTime(38, now + 0.7);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.0001, now);
  tg.gain.exponentialRampToValueAtTime(0.8, now + 0.02);
  tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
  thump.connect(tg).connect(master);
  thump.start(now);
  thump.stop(now + 0.85);

  // 3. a bell chord that hangs in the air
  CHORD.forEach((f, i) => bell(f, now + 0.05 + i * 0.04, 3.2, 0.07, (i / 3) * 1.2 - 0.6));

  // 4. a shower of twinkles, thick at first and thinning out
  for (let i = 0; i < 46; i++) {
    const t = now + 0.08 + Math.pow(Math.random(), 1.8) * (STAR_BURST_SECONDS - 1);
    const f = SPARKLE[Math.floor(Math.random() * SPARKLE.length)];
    bell(f, t, 0.35 + Math.random() * 0.9, 0.035 + Math.random() * 0.05, Math.random() * 2 - 1);
  }

  function bell(freq, t, decay, level, pan) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) p.pan.value = pan;
    const out = p ? (g.connect(p), p) : g;
    out.connect(master);
    out.connect(echo);
    // a sine plus a quiet overtone gives a glassy, chime-like ring
    [[1, 1], [2.76, 0.25]].forEach(([mult, amp]) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq * mult;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + decay + 0.05);
    });
  }
}
