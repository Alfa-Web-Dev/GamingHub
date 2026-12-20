/* GamingHub sound engine (ES module). Original code, fully synthesized with WebAudio — no audio files.
   Spatial one-shots (distance gain, low-pass, stereo pan, speed-of-sound delay), surface footsteps, weapon-specific shots,
   reload mechanics, bullet impacts, ambience (wind, birds), freefall wind, plane drone, siren, indoor reverb and a small music bed. */
let ctx = null, master, comp, dry, wetIn, wetRet, conv, noiseBuf;
let L = { x: 0, z: 0, yaw: 0 }, indoor = false, muted = false;
let windG, windF, fallG, planeG, musicG, musicOn = false, musicNext = 0, musicStep = 0;
let birdT = 2, t0 = 0;

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mkNoise(sec) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; d[i] = w; last = w; }
  return b;
}
function mkIR(sec, decay) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}

/* Build a per-sound output chain: gain -> lowpass -> pan -> (dry + reverb send). Returns the input node. */
function chain(gain, pan, lp, send = 0.5) {
  const g = ctx.createGain(); g.gain.value = gain;
  const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; f.Q.value = 0.4;
  g.connect(f);
  let last = f;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); f.connect(p); last = p; }
  last.connect(dry);
  const s = ctx.createGain(); s.gain.value = send; last.connect(s); s.connect(wetIn);
  return g;
}
function spatial(x, z, base, ref = 14) {
  const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz) || 0.001;
  const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
  const pan = (dx * rx + dz * rz) / d * Math.min(1, d / 3 + 0.15);
  const g = base * ref / (ref + d * 1.1);
  const lp = clamp(16000 / (1 + d / 22), 650, 16000);
  const delay = Math.min(0.7, d / 343);
  return { g, pan, lp, delay, d };
}
function noiseSrc(t, dur, rate = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rate;
  s.start(t, Math.random() * (noiseBuf.duration - dur - 0.1)); s.stop(t + dur + 0.05); return s;
}
/* filtered, enveloped noise burst */
function nb(dest, t, dur, { type = "bandpass", f = 1000, q = 1, g = 1, a = 0.002, rate = 1 } = {}) {
  const s = noiseSrc(t, dur, rate), fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(e); e.connect(dest);
}
/* enveloped oscillator with optional pitch slide */
function osc(dest, t, dur, { type = "sine", f = 440, f2 = 0, g = 1, a = 0.002 } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(e); e.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

const GUN = {
  pistol:  { crack: 0.55, body: 1100, bq: 0.9, len: 0.13, thump: 150, tg: 0.55, tail: 0.22, vol: 0.85 },
  smg:     { crack: 0.6, body: 1500, bq: 0.8, len: 0.1, thump: 170, tg: 0.45, tail: 0.18, vol: 0.85 },
  rifle:   { crack: 0.8, body: 760, bq: 0.7, len: 0.2, thump: 95, tg: 0.9, tail: 0.5, vol: 1.1 },
  shotgun: { crack: 0.7, body: 420, bq: 0.6, len: 0.3, thump: 70, tg: 1.1, tail: 0.65, vol: 1.25 }
};

export const SFX = {
  get ready() { return !!ctx; },
  init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    wetIn = ctx.createGain(); conv = ctx.createConvolver(); conv.buffer = mkIR(1.5, 3);
    wetRet = ctx.createGain(); wetRet.gain.value = 0.22; wetIn.connect(conv); conv.connect(wetRet); wetRet.connect(master);
    noiseBuf = mkNoise(4);
    // ambience: wind
    const ws = ctx.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true;
    windF = ctx.createBiquadFilter(); windF.type = "bandpass"; windF.frequency.value = 420; windF.Q.value = 0.6;
    windG = ctx.createGain(); windG.gain.value = 0.05; ws.connect(windF); windF.connect(windG); windG.connect(master); ws.start();
    // freefall wind
    const fs = ctx.createBufferSource(); fs.buffer = noiseBuf; fs.loop = true; fs.playbackRate.value = 1.3;
    const ff = ctx.createBiquadFilter(); ff.type = "highpass"; ff.frequency.value = 700;
    fallG = ctx.createGain(); fallG.gain.value = 0; fs.connect(ff); ff.connect(fallG); fallG.connect(master); fs.start();
    // plane drone
    planeG = ctx.createGain(); planeG.gain.value = 0; planeG.connect(master);
    const pf = ctx.createBiquadFilter(); pf.type = "lowpass"; pf.frequency.value = 260; pf.connect(planeG);
    [47, 49.4, 94.5].forEach((fr, i) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; const og = ctx.createGain(); og.gain.value = i == 2 ? 0.25 : 0.5; o.connect(og); og.connect(pf); o.start(); });
    const ps = ctx.createBufferSource(); ps.buffer = noiseBuf; ps.loop = true; const pn = ctx.createBiquadFilter(); pn.type = "lowpass"; pn.frequency.value = 500; const pg = ctx.createGain(); pg.gain.value = 0.35; ps.connect(pn); pn.connect(pg); pg.connect(planeG); ps.start();
    // music bed
    musicG = ctx.createGain(); musicG.gain.value = 0; musicG.connect(master);
    t0 = ctx.currentTime;
  },
  mute(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; },
  listener(x, z, yaw) { L.x = x; L.z = z; L.yaw = yaw; },
  setIndoor(v) {
    if (!ctx || v === indoor) return; indoor = v;
    wetRet.gain.setTargetAtTime(v ? 0.85 : 0.22, ctx.currentTime, 0.12);
    windG.gain.setTargetAtTime(v ? 0.012 : 0.05, ctx.currentTime, 0.2);
  },

  /* ── weapons ── */
  shot(type, x, z, own = false, vol = 1) {
    if (!ctx) return; const G = GUN[type] || GUN.pistol;
    const s = own ? { g: 0.9, pan: 0, lp: 16000, delay: 0, d: 0 } : spatial(x, z, 1.0 * G.vol, 22);
    if (s.g < 0.004) return;
    const t = ctx.currentTime + s.delay + 0.003, h = chain(s.g * vol, s.pan, s.lp, own ? 0.5 : 0.7 + Math.min(0.5, s.d / 120));
    const far = Math.min(1, s.d / 90), p = rnd(0.93, 1.07);
    nb(h, t, 0.035, { type: "highpass", f: 2400, g: G.crack * (1 - far * 0.6), q: 0.5 });
    nb(h, t, G.len, { type: "bandpass", f: G.body * p, q: G.bq, g: 0.9 });
    osc(h, t, 0.11, { type: "sine", f: G.thump * 1.7 * p, f2: G.thump * 0.45, g: G.tg });
    nb(h, t + 0.02, G.tail + far * 0.3, { type: "lowpass", f: 900, g: 0.22 + far * 0.1, a: 0.02 });
    if (type === "shotgun") nb(h, t + 0.01, 0.25, { type: "bandpass", f: 200, q: 0.8, g: 0.7 });
  },
  empty(x, z, own) { if (!ctx) return; const s = own ? { g: 0.5, pan: 0, lp: 12000, delay: 0 } : spatial(x, z, 0.4, 8), t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.2); nb(h, t, 0.02, { type: "highpass", f: 3000, g: 0.8 }); osc(h, t, 0.04, { f: 900, f2: 500, g: 0.2 }); },
  reload(type, x, z, own = true) {
    if (!ctx) return; const s = own ? { g: 0.55, pan: 0, lp: 12000, delay: 0 } : spatial(x, z, 0.45, 8), t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.3);
    const click = (dt, f = 2600, g = 0.8) => { nb(h, t + dt, 0.025, { type: "highpass", f, g }); osc(h, t + dt, 0.05, { type: "square", f: 700, f2: 300, g: 0.08 }); };
    if (type === "shotgun") { for (let i = 0; i < 4; i++) click(0.25 + i * 0.4, 1800, 0.7); click(1.9, 1300, 1); nb(h, t + 1.95, 0.08, { type: "bandpass", f: 500, g: 0.6 }); return; }
    click(0.0, 2200, 0.9);                     // mag release
    nb(h, t + 0.22, 0.09, { type: "bandpass", f: 700, q: 2, g: 0.35 }); // mag slides out
    click(0.85, 1800, 1); nb(h, t + 0.88, 0.07, { type: "lowpass", f: 600, g: 0.6 }); // mag in
    click(1.25, 3000, 0.8); click(1.32, 2000, 0.9);                    // bolt / slide
  },
  swap(x, z, own = true) { if (!ctx) return; const t = ctx.currentTime, h = chain(own ? 0.45 : 0.2, 0, 9000, 0.2); nb(h, t, 0.06, { type: "bandpass", f: 1800, g: 0.7 }); nb(h, t + 0.07, 0.04, { type: "highpass", f: 2500, g: 0.6 }); },
  whiz(x, z) { if (!ctx) return; const s = spatial(x, z, 0.7, 6), t = ctx.currentTime, h = chain(s.g, s.pan, 14000, 0.1); const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(2600, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.14); const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.3, t + 0.03); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(e); e.connect(h); o.start(t); o.stop(t + 0.2); },
  impact(surf, x, z) {
    if (!ctx) return; const s = spatial(x, z, 0.8, 10); if (s.g < 0.01) return;
    const t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.3);
    if (surf === "flesh") { nb(h, t, 0.09, { type: "lowpass", f: 500, g: 0.9 }); osc(h, t, 0.08, { f: 120, f2: 50, g: 0.5 }); }
    else if (surf === "metal") { nb(h, t, 0.03, { type: "highpass", f: 3000, g: 0.8 }); osc(h, t, 0.35, { f: 1180 * rnd(0.9, 1.1), g: 0.18 }); osc(h, t, 0.25, { f: 2210 * rnd(0.9, 1.1), g: 0.1 }); }
    else if (surf === "wood") { nb(h, t, 0.07, { type: "bandpass", f: 900, q: 1, g: 0.9 }); osc(h, t, 0.06, { f: 260, f2: 120, g: 0.4 }); }
    else if (surf === "dirt") { nb(h, t, 0.1, { type: "lowpass", f: 700, g: 0.8 }); }
    else { nb(h, t, 0.05, { type: "highpass", f: 2200, g: 0.7 }); nb(h, t, 0.08, { type: "bandpass", f: 3500, q: 2, g: 0.4 }); }
  },

  /* ── movement ── */
  step(surf, x, z, own = false, run = false) {
    if (!ctx) return; const s = own ? { g: run ? 0.5 : 0.32, pan: 0, lp: 14000, delay: 0 } : spatial(x, z, run ? 0.5 : 0.32, 5);
    if (s.g < 0.012) return;
    const t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, indoor ? 0.35 : 0.08), v = rnd(0.85, 1.15);
    if (surf === "grass") nb(h, t, 0.1, { type: "bandpass", f: 650 * v, q: 0.6, g: 0.9, a: 0.015 });
    else if (surf === "dirt") nb(h, t, 0.085, { type: "bandpass", f: 480 * v, q: 0.5, g: 1 });
    else if (surf === "sand") nb(h, t, 0.13, { type: "lowpass", f: 1100 * v, g: 0.8, a: 0.03 });
    else if (surf === "wood") { osc(h, t, 0.09, { f: 230 * v, f2: 120, g: 0.7 }); nb(h, t, 0.05, { type: "bandpass", f: 950 * v, q: 1, g: 0.45 }); }
    else if (surf === "metal") { nb(h, t, 0.04, { type: "highpass", f: 2000, g: 0.7 }); osc(h, t, 0.16, { f: 820 * v, g: 0.07 }); osc(h, t, 0.12, { f: 1330 * v, g: 0.05 }); }
    else { nb(h, t, 0.045, { type: "highpass", f: 1400 * v, g: 0.7 }); osc(h, t, 0.07, { f: 150 * v, f2: 70, g: 0.45 }); }
  },
  jump(own = true) { if (!ctx) return; const t = ctx.currentTime, h = chain(0.3, 0, 8000, 0.1); nb(h, t, 0.12, { type: "bandpass", f: 500, g: 0.5 }); },
  land(surf, x, z, own = true) { if (!ctx) return; const s = own ? { g: 0.7, pan: 0, lp: 9000, delay: 0 } : spatial(x, z, 0.6, 6), t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.2); osc(h, t, 0.14, { f: 120, f2: 45, g: 0.8 }); nb(h, t, 0.1, { type: "lowpass", f: 800, g: 0.7 }); },

  /* ── UI / feedback ── */
  tick(kind) {
    if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 16000, 0.05);
    if (kind === "head") { osc(h, t, 0.11, { type: "triangle", f: 2400, g: 0.5 }); osc(h, t + 0.06, 0.14, { type: "triangle", f: 3200, g: 0.45 }); }
    else if (kind === "kill") { osc(h, t, 0.12, { type: "square", f: 520, g: 0.12 }); osc(h, t + 0.09, 0.12, { type: "square", f: 780, g: 0.12 }); osc(h, t + 0.18, 0.22, { type: "square", f: 1040, g: 0.14 }); }
    else osc(h, t, 0.07, { type: "triangle", f: 1900, g: 0.45 });
  },
  hurt(big) { if (!ctx) return; const t = ctx.currentTime, h = chain(0.8, 0, 6000, 0.2); osc(h, t, 0.18, { f: 90, f2: 40, g: 0.9 }); nb(h, t, 0.12, { type: "bandpass", f: 400, g: 0.6 }); if (big) osc(h, t + 0.02, 0.25, { type: "sawtooth", f: 220, f2: 110, g: 0.12 }); },
  death(x, z, own) { if (!ctx) return; const s = own ? { g: 0.9, pan: 0, lp: 6000, delay: 0 } : spatial(x, z, 0.8, 10), t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.3); osc(h, t, 0.5, { type: "sawtooth", f: 180, f2: 60, g: 0.14 }); nb(h, t + 0.05, 0.25, { type: "lowpass", f: 500, g: 0.8 }); osc(h, t + 0.2, 0.2, { f: 100, f2: 40, g: 0.6 }); },
  pickup(kind) {
    if (!ctx) return; const t = ctx.currentTime, h = chain(0.45, 0, 16000, 0.1);
    if (kind === "weapon") { nb(h, t, 0.05, { type: "bandpass", f: 1600, g: 0.7 }); nb(h, t + 0.08, 0.05, { type: "highpass", f: 2500, g: 0.6 }); }
    else if (kind === "ammo") { nb(h, t, 0.04, { type: "highpass", f: 3000, g: 0.7 }); nb(h, t + 0.06, 0.03, { type: "highpass", f: 3500, g: 0.5 }); osc(h, t, 0.1, { f: 1500, g: 0.05 }); }
    else { osc(h, t, 0.15, { type: "triangle", f: 660, g: 0.3 }); osc(h, t + 0.09, 0.2, { type: "triangle", f: 990, g: 0.3 }); }
  },
  heal() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.4, 0, 12000, 0.2); [523, 659, 784, 1047].forEach((f, i) => osc(h, t + i * 0.1, 0.35, { type: "sine", f, g: 0.22 })); },
  healStart() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.35, 0, 9000, 0.1); nb(h, t, 0.12, { type: "bandpass", f: 900, g: 0.5 }); nb(h, t + 0.15, 0.1, { type: "bandpass", f: 1400, g: 0.4 }); },
  beep(f = 880, n = 1) { if (!ctx) return; const t = ctx.currentTime, h = chain(0.3, 0, 12000, 0.1); for (let i = 0; i < n; i++) osc(h, t + i * 0.16, 0.1, { type: "square", f, g: 0.12 }); },
  siren() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 6000, 0.35); const o = ctx.createOscillator(); o.type = "triangle"; const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.35, t + 0.3); e.gain.setValueAtTime(0.35, t + 3.4); e.gain.linearRampToValueAtTime(0.0001, t + 4);
    for (let i = 0; i < 8; i++) { o.frequency.setValueAtTime(i % 2 ? 760 : 520, t + i * 0.5); o.frequency.linearRampToValueAtTime(i % 2 ? 520 : 760, t + i * 0.5 + 0.45); }
    o.connect(e); e.connect(h); o.start(t); o.stop(t + 4.1); },
  zoneTick() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 5000, 0.1); osc(h, t, 0.25, { type: "sawtooth", f: 90, f2: 70, g: 0.2 }); nb(h, t, 0.18, { type: "bandpass", f: 300, g: 0.3 }); },
  heart() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.7, 0, 400, 0); osc(h, t, 0.16, { f: 62, f2: 40, g: 0.9 }); osc(h, t + 0.2, 0.18, { f: 55, f2: 38, g: 0.7 }); },
  chuteOpen() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.8, 0, 9000, 0.3); nb(h, t, 0.35, { type: "bandpass", f: 600, q: 0.7, g: 1, a: 0.05 }); nb(h, t + 0.05, 0.5, { type: "highpass", f: 1500, g: 0.3, a: 0.1 }); },
  win() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 12000, 0.4); [523, 659, 784, 1047, 1319].forEach((f, i) => { osc(h, t + i * 0.13, 0.6, { type: "triangle", f, g: 0.2 }); osc(h, t + i * 0.13, 0.5, { type: "sine", f: f / 2, g: 0.15 }); }); },
  lose() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 6000, 0.4); [392, 349, 311, 262].forEach((f, i) => osc(h, t + i * 0.22, 0.6, { type: "triangle", f, g: 0.22 })); },
  click() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.4, 0, 12000, 0); osc(h, t, 0.05, { type: "triangle", f: 1200, g: 0.3 }); },
  door(x, z) { if (!ctx) return; const s = spatial(x, z, 0.5, 8), t = ctx.currentTime, h = chain(s.g, s.pan, s.lp, 0.3); osc(h, t, 0.2, { type: "sawtooth", f: 140, f2: 90, g: 0.06 }); nb(h, t, 0.12, { type: "bandpass", f: 600, g: 0.4 }); },

  /* ── vehicles & explosions ── */
  engine(on) {
    if (!ctx) return;
    if (!SFX._eng) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = 500; g.gain.value = 0;
      const g2 = ctx.createGain(); g2.gain.value = 0.5; o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start();
      const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = "lowpass"; nf.frequency.value = 300; const ng = ctx.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(ng); ng.connect(master); ns.start();
      SFX._eng = { o1, o2, f, g, ng };
    }
    SFX._eng.g.gain.setTargetAtTime(on ? 0.1 : 0, ctx.currentTime, 0.15); SFX._eng.ng.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.15);
  },
  engineSet(rpm, thr) {
    const e = SFX._eng; if (!ctx || !e) return; const t = ctx.currentTime, f = 38 + rpm * 110 + thr * 14;
    e.o1.frequency.setTargetAtTime(f, t, 0.08); e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.08); e.f.frequency.setTargetAtTime(260 + rpm * 1300 + thr * 500, t, 0.1); e.g.gain.setTargetAtTime(0.07 + thr * 0.07 + rpm * 0.05, t, 0.1);
  },
  crash(v = 1) { if (!ctx) return; const t = ctx.currentTime, h = chain(clamp(v, 0.3, 1) * 0.9, 0, 6000, 0.4); nb(h, t, 0.25, { type: "bandpass", f: 400, q: 0.6, g: 1 }); osc(h, t, 0.2, { f: 110, f2: 40, g: 0.9 }); nb(h, t + 0.02, 0.18, { type: "highpass", f: 2500, g: 0.4 }); },
  horn() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 5000, 0.2); osc(h, t, 0.5, { type: "square", f: 420, g: 0.12 }); osc(h, t, 0.5, { type: "square", f: 530, g: 0.1 }); },
  boom(x, z, own) { if (!ctx) return; const s = own ? { g: 1, pan: 0, lp: 9000, delay: 0 } : spatial(x, z, 1.6, 40); const t = ctx.currentTime + s.delay, h = chain(s.g, s.pan, s.lp, 0.8); nb(h, t, 0.9, { type: "lowpass", f: 700, g: 1, a: 0.01 }); osc(h, t, 0.9, { f: 90, f2: 25, g: 1.2 }); nb(h, t, 0.12, { type: "highpass", f: 1800, g: 0.7 }); nb(h, t + 0.15, 1.2, { type: "lowpass", f: 300, g: 0.5, a: 0.1 }); },
  drop() { if (!ctx) return; const t = ctx.currentTime, h = chain(0.5, 0, 9000, 0.3); for (let i = 0; i < 3; i++) osc(h, t + i * 0.25, 0.35, { type: "triangle", f: 440 + i * 220, g: 0.2 }); osc(h, t + 0.8, 0.8, { type: "sine", f: 880, g: 0.15 }); },

  /* ── beds ── */
  fall(v) { if (ctx && fallG) fallG.gain.setTargetAtTime(clamp(v, 0, 1) * 0.5, ctx.currentTime, 0.1); },
  plane(on) { if (ctx && planeG) planeG.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, on ? 0.4 : 0.8); },
  music(on) { musicOn = on; if (ctx && musicG) musicG.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.6); if (on && ctx) { musicNext = ctx.currentTime + 0.1; } },
  update(dt) {
    if (!ctx) return; const t = ctx.currentTime, tt = t - t0;
    // wind
    windF.frequency.setTargetAtTime(380 + Math.sin(tt * 0.31) * 140 + Math.sin(tt * 0.83) * 60, t, 0.3);
    if (!indoor) windG.gain.setTargetAtTime(0.045 + Math.sin(tt * 0.22) * 0.02, t, 0.5);
    // birds (outdoors)
    birdT -= dt;
    if (birdT <= 0 && !indoor) {
      birdT = rnd(2.5, 8); const n = 2 + (Math.random() * 3 | 0), pan = rnd(-1, 1), base = rnd(2600, 4200), h = chain(0.08, pan, 9000, 0.4);
      for (let i = 0; i < n; i++) osc(h, t + i * 0.11, 0.07, { type: "sine", f: base, f2: base * rnd(0.7, 1.4), g: 0.5 });
    }
    // music: slow minor progression (pad + heartbeat pulse)
    if (musicOn) {
      const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
      while (musicNext < t + 0.5) {
        const st = musicStep++, ch = chords[(st >> 2) % 4], tn = musicNext;
        if (st % 4 === 0) ch.forEach((f, i) => { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f * (i === 0 ? 0.5 : 1); o.detune.value = rnd(-6, 6); const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, tn); e.gain.linearRampToValueAtTime(0.06, tn + 1.4); e.gain.linearRampToValueAtTime(0.0001, tn + 4.6); const lf = ctx.createBiquadFilter(); lf.type = "lowpass"; lf.frequency.value = 900; o.connect(lf); lf.connect(e); e.connect(musicG); o.start(tn); o.stop(tn + 4.8); });
        osc(musicG, tn, 0.3, { f: 58, f2: 38, g: st % 2 ? 0.22 : 0.4 });
        if (st % 2 === 1) nb(musicG, tn + 0.25, 0.05, { type: "highpass", f: 6000, g: 0.05 });
        musicNext += 0.5 * 1.2;
      }
    }
  }
};

/* ── Recorded-sample layer: when games/_shared/rs.js is loaded, the main sounds are real CC0 recordings (positioned with spatial());
      the synthesized versions above stay as the fallback until the samples have loaded. ── */
(function () {
  const R = () => window.RS;
  const pos = (x, z, base, ref) => spatial(x, z, base, ref);
  const GN = { pistol: "pistol", smg: "rifle", rifle: "rifle", shotgun: "shotgun" };
  const at = (name, x, z, base, ref, o = {}) => { const s = pos(x, z, base, ref); if (s.g < 0.01) return true; return R().play(name, Object.assign({ v: Math.min(1, s.g), pan: s.pan }, o)); };
  const own = (name, v, o = {}) => R().play(name, Object.assign({ v }, o));
  const MAP = {
    shot: (type, x, z, ownS = false, vol = 1) => { const n = GN[type] || "pistol"; return ownS ? own(n, 0.95 * vol) : at(n, x, z, 1.0, 22); },
    empty: (x, z, o) => own("empty", 0.5), reload: () => own("reload", 0.7), swap: () => own("reload", 0.6, { r: 1.2 }),
    whiz: (x, z) => at("ricochet", x, z, 0.7, 6),
    impact: (surf, x, z) => at(surf === "flesh" ? "thud" : surf === "metal" ? "metal" : surf === "wood" ? "wood" : "bump", x, z, 0.9, 10),
    step: (surf, x, z, o = false, run = false) => { const n = surf === "grass" || surf === "dirt" ? "step_grass" : surf === "sand" ? "step_snow" : surf === "wood" ? "step_wood" : "step_concrete"; return o ? own(n, run ? 0.6 : 0.4) : at(n, x, z, run ? 0.6 : 0.4, 5); },
    jump: () => own("jump", 0.35), land: (surf, x, z, o = true) => (o ? own("land", 0.5) : at("land", x, z, 0.6, 6)),
    hurt: (big) => own("hurt", big ? 1 : 0.8), death: (x, z, o) => (o ? own("die", 1) : at("die", x, z, 0.8, 10)),
    pickup: (kind) => own("pickup", 0.7), heal: () => own("powerup", 0.7), click: () => own("click", 0.7),
    tick: (kind) => own("hitmark", 0.8, { r: kind === "head" ? 1.35 : 1 }),
    music: (on) => { if (on) R().music("chronos", 0.28); else R().stopMusic(); return true; },
    win: () => own("win", 0.8), lose: () => own("fail", 0.8),
    boom: (x, z, o) => (o ? own("explosion", 1) : at("explosion", x, z, 1.6, 40)), crash: (v = 1) => own("explosion", Math.min(1, v)),
  };
  Object.keys(MAP).forEach((k) => {
    const orig = SFX[k], f = MAP[k];
    SFX[k] = function (...a) { if (R()) { try { if (f(...a)) return; } catch (e) {} } return orig.apply(SFX, a); };
  });
  const oInit = SFX.init;
  SFX.init = function () { if (R()) R().preload(["pistol", "rifle", "shotgun", "empty", "reload", "ricochet", "thud", "metal", "wood", "bump", "step_grass", "step_snow", "step_wood", "step_concrete", "jump", "land", "hurt", "die", "pickup", "powerup", "click", "hitmark", "win", "fail", "explosion"]); return oInit.apply(SFX, arguments); };
})();
