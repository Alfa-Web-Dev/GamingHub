/* GamingHub 3D helper (ES module). Original code. Uses the vendored three.js (MIT).
   Gives every 3D game: renderer + camera + resize, a game loop, swipe/keyboard input and tiny synthesized sounds. */
import * as THREE from "../../vendor/three/three.module.js";
export { THREE };

export function createStage(opts = {}) {
  const o = Object.assign({ fov: 60, near: 0.1, far: 400, background: 0x0b1030, fog: null, maxDpr: 2 }, opts);
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none";
  document.body.prepend(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    const d = document.createElement("div");
    d.className = "overlay on";
    d.innerHTML = "<h2>3D not supported</h2><p>Your browser or device can't run 3D graphics. Try updating your browser.</p>";
    document.body.appendChild(d);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.maxDpr));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(o.background);
  if (o.fog) scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);
  const camera = new THREE.PerspectiveCamera(o.fov, 1, o.near, o.far);

  function resize() {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the action in view on tall phone screens
    camera.fov = w / h < 0.8 ? o.fov + (0.8 - w / h) * 40 : o.fov;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  let last = 0, cb = null;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    if (cb) cb(dt, t / 1000);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  return { THREE, renderer, scene, camera, onFrame(fn) { cb = fn; } };
}

/* Swipe / tap / keyboard input. handlers: left,right,up,down,tap,press,release (all optional). */
export function input(h, isActive = () => true) {
  let sx = 0, sy = 0, st = 0, down = false, fired = false;
  const TH = 28;
  addEventListener("pointerdown", (e) => {
    if (!isActive()) return;
    down = true; fired = false; sx = e.clientX; sy = e.clientY; st = performance.now();
    h.press && h.press(e.clientX / innerWidth, e.clientY / innerHeight);
  });
  addEventListener("pointermove", (e) => {
    if (!down || !isActive()) return;
    h.move && h.move(e.clientX / innerWidth, e.clientY / innerHeight);
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < TH) return;
    fired = true;
    if (Math.abs(dx) > Math.abs(dy)) (dx > 0 ? h.right : h.left) && (dx > 0 ? h.right : h.left)();
    else (dy > 0 ? h.down : h.up) && (dy > 0 ? h.down : h.up)();
    sx = e.clientX; sy = e.clientY;
  });
  const up = () => {
    if (!down) return; down = false;
    h.release && h.release();
    if (!fired && performance.now() - st < 350 && isActive()) h.tap && h.tap();
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("keydown", (e) => {
    if (!isActive()) return;
    const k = e.key.toLowerCase();
    const map = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down", " ": "tap", enter: "tap" };
    const act = map[k];
    if (act && h[act]) { h[act](); e.preventDefault(); }
    if (k === " " && h.press) h.press(0.5, 0.5);
  });
  addEventListener("keyup", (e) => { if (e.key === " " && h.release) h.release(); });
}

/* Tiny synthesized sound effects (no audio files). Works after the first tap. */
let ac = null;
export function unlockAudio() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) { /* no audio */ }
}
addEventListener("pointerdown", unlockAudio);
addEventListener("keydown", unlockAudio);
export function tone(freq, dur = 0.12, type = "sine", vol = 0.06, slide = 0) {
  if (!ac) return;
  try {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* ignore */ }
}

/* Soft round glow texture for sprites/particles. */
export function glowTexture(color = "#ffffff") {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color); g.addColorStop(0.35, color + "aa"); g.addColorStop(1, color + "00");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Simple particle burst; call burst.emit(pos, color, n) and burst.update(dt). */
export function makeBurst(scene, max = 120) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.35, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const vel = new Float32Array(max * 3), life = new Float32Array(max); let i = 0;
  return {
    emit(p, color, n = 24, speed = 6) {
      const c = new THREE.Color(color);
      for (let k = 0; k < n; k++) {
        i = (i + 1) % max;
        pos.set([p.x, p.y, p.z], i * 3); col.set([c.r, c.g, c.b], i * 3);
        vel.set([(Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed], i * 3);
        life[i] = 0.5 + Math.random() * 0.5;
      }
    },
    update(dt) {
      for (let k = 0; k < max; k++) {
        if (life[k] > 0) {
          life[k] -= dt; vel[k * 3 + 1] -= 9 * dt;
          pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] += vel[k * 3 + 1] * dt; pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
          if (life[k] <= 0) pos[k * 3 + 1] = -999;
        } else pos[k * 3 + 1] = -999;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}

/* Looping engine hum. e = engineSound(); e.set(0..1); e.stop(). Needs a prior user tap (unlockAudio). */
export function engineSound() {
  unlockAudio();
  if (!ac) return { set() {}, stop() {} };
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = 500; g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g).connect(ac.destination); o.start(); o2.start();
  const onVis = () => { try { document.hidden ? ac.suspend() : ac.resume(); } catch (e) { /* ignore */ } };
  document.addEventListener("visibilitychange", onVis);
  return {
    set(v) { const t = ac.currentTime; o.frequency.setTargetAtTime(48 + v * 150, t, .08); o2.frequency.setTargetAtTime(24 + v * 75, t, .08); f.frequency.setTargetAtTime(350 + v * 900, t, .1); g.gain.setTargetAtTime(.035 + v * .03, t, .1); },
    stop() { try { g.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => { o.stop(); o2.stop(); }, 300); } catch (e) { /* ignore */ } document.removeEventListener("visibilitychange", onVis); }
  };
}

/* Short noise burst (gunshots, impacts). hp = highpass Hz, lp = lowpass Hz. */
export function noise(dur = .1, vol = .2, hp = 200, lp = 6000) {
  if (!ac) return;
  try {
    const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const s = ac.createBufferSource(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
    f1.type = "highpass"; f1.frequency.value = hp; f2.type = "lowpass"; f2.frequency.value = lp; g.gain.value = vol;
    s.buffer = b; s.connect(f1); f1.connect(f2); f2.connect(g); g.connect(ac.destination); s.start();
  } catch (e) { /* ignore */ }
}
