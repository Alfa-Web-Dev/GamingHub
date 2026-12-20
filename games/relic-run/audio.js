/* Metro Sprint audio — original, fully synthesized with WebAudio (no audio files). */
let ctx = null, master, sfxBus, musBus, noiseBuf, comp;
let muted = false, musicOn = false, nextT = 0, step = 0, bpm = 124, runGain, runFilt, jetG, jetF, windG, intensity = 0;
const rnd = (a, b) => a + Math.random() * (b - a);

export function unlock() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(comp);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
  musBus = ctx.createGain(); musBus.gain.value = 0.42; musBus.connect(master);
  const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  // continuous beds: rail rumble + wind + jetpack
  runGain = ctx.createGain(); runGain.gain.value = 0; runFilt = ctx.createBiquadFilter(); runFilt.type = "lowpass"; runFilt.frequency.value = 400;
  const rs = ctx.createBufferSource(); rs.buffer = noiseBuf; rs.loop = true; rs.connect(runFilt); runFilt.connect(runGain); runGain.connect(sfxBus); rs.start();
  windG = ctx.createGain(); windG.gain.value = 0; const wf = ctx.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 900; wf.Q.value = 0.6;
  const ws = ctx.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true; ws.playbackRate.value = 0.7; ws.connect(wf); wf.connect(windG); windG.connect(sfxBus); ws.start();
  jetG = ctx.createGain(); jetG.gain.value = 0; jetF = ctx.createBiquadFilter(); jetF.type = "lowpass"; jetF.frequency.value = 1200;
  const js = ctx.createBufferSource(); js.buffer = noiseBuf; js.loop = true; js.connect(jetF); jetF.connect(jetG); jetG.connect(sfxBus); js.start();
}
export function setMuted(m) { muted = m; if (window.RS) RS.mute(m); if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); }
export function isMuted() { return muted; }

function osc(type, f, t, dur, vol, slideTo, dest = sfxBus, lp) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let last = o;
  if (lp) { const f2 = ctx.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = lp; o.connect(f2); last = f2; }
  last.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function nz(t, dur, vol, type, f0, f1, q = 0.8, dest = sfxBus) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rnd(0.8, 1.2);
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, rnd(0, 1)); s.stop(t + dur + 0.05);
}
const ok = () => ctx && !muted;
export const sfx = {
  coin(combo = 0) { if (!ok()) return; const t = ctx.currentTime, k = [0, 2, 4, 7, 9, 12, 14, 16][combo % 8], f = 988 * Math.pow(2, k / 12); osc("square", f, t, 0.09, 0.07, 0, sfxBus, 4000); osc("square", f * 1.5, t + 0.05, 0.16, 0.06, 0, sfxBus, 4000); },
  jump(high) { if (!ok()) return; const t = ctx.currentTime; osc("sine", 260, t, 0.22, 0.12, high ? 900 : 620); nz(t, 0.18, 0.06, "bandpass", 600, 2400, 1); },
  land() { if (!ok()) return; const t = ctx.currentTime; osc("sine", 110, t, 0.16, 0.2, 50); nz(t, 0.08, 0.1, "lowpass", 900, 200); },
  roll() { if (!ok()) return; const t = ctx.currentTime; nz(t, 0.34, 0.16, "bandpass", 1800, 500, 1.2); osc("sine", 200, t, 0.3, 0.05, 90); },
  swish() { if (!ok()) return; const t = ctx.currentTime; nz(t, 0.14, 0.07, "bandpass", 1200, 3200, 1.5); },
  bump() { if (!ok()) return; const t = ctx.currentTime; osc("triangle", 150, t, 0.2, 0.28, 55); nz(t, 0.16, 0.18, "lowpass", 1500, 200); },
  stumble() { if (!ok()) return; const t = ctx.currentTime; osc("sawtooth", 180, t, 0.3, 0.2, 60, sfxBus, 900); nz(t, 0.25, 0.28, "lowpass", 2200, 180); },
  crash() { if (!ok()) return; const t = ctx.currentTime; osc("sawtooth", 220, t, 0.9, 0.3, 35, sfxBus, 1400); osc("sine", 90, t, 0.7, 0.4, 28); nz(t, 0.9, 0.5, "lowpass", 4000, 120, 0.6); nz(t + 0.05, 0.5, 0.25, "highpass", 3000, 1200); },
  power() { if (!ok()) return; const t = ctx.currentTime; [0, 4, 7, 12, 16].forEach((k, i) => osc("square", 440 * Math.pow(2, k / 12), t + i * 0.055, 0.2, 0.07, 0, sfxBus, 3500)); },
  shield() { if (!ok()) return; const t = ctx.currentTime; osc("sine", 900, t, 0.4, 0.14, 200); nz(t, 0.3, 0.2, "bandpass", 3000, 600, 2); },
  horn(pan = 0) { if (!ok()) return; const t = ctx.currentTime; [233, 294].forEach((f) => { osc("sawtooth", f, t, 0.9, 0.09, f * 0.96, sfxBus, 1200); osc("sawtooth", f * 1.005, t + 0.02, 0.9, 0.06, f * 0.96, sfxBus, 1200); }); },
  pass(near) { if (!ok()) return; const t = ctx.currentTime; nz(t, 0.7, 0.28 * near, "bandpass", 300, 1800, 0.8); },
  click() { if (!ok()) return; const t = ctx.currentTime; osc("triangle", 700, t, 0.07, 0.1, 1000); },
  buy() { if (!ok()) return; const t = ctx.currentTime; [0, 7, 12].forEach((k, i) => osc("triangle", 523 * Math.pow(2, k / 12), t + i * 0.07, 0.25, 0.12)); },
  fail() { if (!ok()) return; const t = ctx.currentTime; osc("square", 220, t, 0.25, 0.1, 140, sfxBus, 1500); },
  revive() { if (!ok()) return; const t = ctx.currentTime; [0, 4, 7, 12, 16, 19].forEach((k, i) => osc("triangle", 330 * Math.pow(2, k / 12), t + i * 0.06, 0.3, 0.1)); },
  mission() { if (!ok()) return; const t = ctx.currentTime; [0, 4, 7, 12].forEach((k, i) => osc("square", 392 * Math.pow(2, k / 12), t + i * 0.09, 0.3, 0.08, 0, sfxBus, 3500)); },
  count(go) { if (!ok()) return; const t = ctx.currentTime; osc("square", go ? 880 : 440, t, go ? 0.4 : 0.15, 0.1, 0, sfxBus, 3000); },
};
let clackT = 0;
export function update(dt, speed, running, jet, airborne) {
  if (!ctx) return;
  const t = ctx.currentTime, v = running ? Math.min(1, speed / 34) : 0;
  runGain.gain.setTargetAtTime(airborne ? v * 0.05 : v * 0.16, t, 0.08); runFilt.frequency.setTargetAtTime(250 + v * 700, t, 0.1);
  windG.gain.setTargetAtTime(v * 0.1, t, 0.15);
  jetG.gain.setTargetAtTime(jet && ok() ? 0.18 : 0, t, 0.06); jetF.frequency.setTargetAtTime(900 + Math.sin(t * 20) * 120, t, 0.05);
  if (running && !airborne && ok()) { clackT -= dt * speed; if (clackT <= 0) { clackT = 6.8; nz(t, 0.05, 0.05 + v * 0.05, "bandpass", 1400, 700, 2); } }
  intensity = running ? 1 : 0.35;
}
/* ── music: 16-step loop, Am–F–C–G, kick/hat/clap, saw bass and square arpeggio ── */
const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], ROOT = [33, 29, 36, 31];
const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
export let music = function (on) { musicOn = on; if (on && ctx) { nextT = ctx.currentTime + 0.1; step = 0; } };
export let musicTick = function () {
  if (!ctx || !musicOn || muted) return;
  const spb = 60 / bpm / 4;
  while (nextT < ctx.currentTime + 0.15) {
    const t = nextT, s = step % 16, bar = Math.floor(step / 16) % 4, d = musBus;
    if (s % 4 === 0) { osc("sine", 150, t, 0.2, 0.55, 42, d); }
    if (s % 2 === 1) nz(t, 0.05, 0.08, "highpass", 7000, 0, 0.5, d);
    if (s === 4 || s === 12) { nz(t, 0.14, 0.2, "bandpass", 1800, 900, 0.7, d); osc("triangle", 200, t, 0.09, 0.15, 120, d); }
    const bn = ROOT[bar] + (s % 8 === 6 ? 12 : 0); if (s % 2 === 0 || s % 8 === 7) osc("sawtooth", mf(bn), t, spb * 1.7, 0.14, 0, d, 520 + (bar % 2) * 200);
    const c = CH[bar], an = c[[0, 1, 2, 1, 0, 2, 1, 2][s % 8]] + 12 + (s >= 8 ? 12 * (s % 4 === 0 ? 1 : 0) : 0); osc("square", mf(an), t, spb * 0.9, 0.05, 0, d, 2600);
    if (s === 0 && step % 64 < 16) osc("triangle", mf(c[0] + 12), t, spb * 14, 0.06, 0, d, 1600);
    nextT += spb; step++;
  }
};

/* ── Recorded-sample layer (games/_shared/rs.js): real CC0 recordings replace the synthesized effects and music ── */
(function () {
  const R = () => window.RS, P = (n, v, o) => R() && R().play(n, Object.assign({ v }, o || {}));
  const M = {
    coin: (c = 0) => P("coin", 0.8, { r: 1 + (c % 8) * 0.06 }), jump: () => P("jump", 0.4), land: () => P("land", 0.45), roll: () => P("whoosh", 0.7, { r: 0.8 }),
    swish: () => P("whoosh", 0.45, { r: 1.3 }), bump: () => P("thud", 0.9), stumble: () => P("hurt", 0.8), crash: () => P("explosion", 0.9),
    power: () => P("powerup", 0.8), shield: () => P("powerup", 0.7, { r: 1.25 }), pass: (n = 1) => P("whoosh", Math.min(0.7, 0.2 + 0.5 * n), { r: 0.7 }),
    click: () => P("click", 0.7), buy: () => P("coin", 0.9, { r: 0.9 }), fail: () => P("fail", 0.8), revive: () => P("powerup", 0.8, { r: 1.1 }), mission: () => P("ok", 0.8),
    count: (go) => P("countdown", 0.8, { r: go ? 1.5 : 1 }),
  };
  Object.keys(M).forEach((k) => { const o = sfx[k]; sfx[k] = function (...a) { if (R()) { try { if (M[k](...a)) return; } catch (e) {} } return o && o.apply(sfx, a); }; });
  const TRACK = /relic/.test(location.pathname) ? "fireworks" : "beatone";
  const om = music; music = function (on) { if (R()) { if (on) R().music(TRACK, 0.28); else R().stopMusic(); return; } return om(on); };
  const mt = musicTick; musicTick = function () { if (!R()) return mt(); };
  if (R()) R().preload(["coin", "jump", "land", "whoosh", "thud", "hurt", "explosion", "powerup", "click", "fail", "ok", "countdown"]);
})();
