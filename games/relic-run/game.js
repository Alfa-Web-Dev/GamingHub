/* Relic Run — original endless runner. Code © GamingHub.
   3D: three.js (MIT). Models: KayKit Dungeon Remastered, Medieval Hexagon, Adventurers & Skeletons packs by Kay Lousberg (CC0). Path generation, turns, lighting, audio: original code. */
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { createStage, input } from "../_shared/gh3d.js";
import * as W from "./world.js";
import * as AU from "./audio.js";
const { LANE_T, PLAZA } = W, sfx = AU.sfx;
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, pick = (a) => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/* ───────────── save ───────────── */
const CHARS = [{ key: "Rogue_Hooded", name: "SHADE", price: 0 }, { key: "Barbarian", name: "BRUTUS", price: 700 }, { key: "Knight", name: "SIR AURELIUS", price: 1800 }, { key: "Mage", name: "ELARA", price: 3500 }];
const UPS = [{ k: "mag", name: "COIN MAGNET", ic: "🧲", base: 9, step: 2, desc: "Pulls coins toward you" }, { k: "shd", name: "SPIRIT SHIELD", ic: "🛡", base: 8, step: 2, desc: "Blocks one hit" }, { k: "dsh", name: "SPIRIT DASH", ic: "⚡", base: 5, step: 1, desc: "Unstoppable speed burst" }, { k: "mul", name: "RELIC BOOST", ic: "✖2", base: 15, step: 3, desc: "Double your score" }];
const upCost = (lv) => 250 * (lv + 1) * (lv + 1);
let SAVE = { coins: 0, best: 0, own: [1, 0, 0, 0], sel: 0, up: { mag: 0, shd: 0, dsh: 0, mul: 0 }, snd: 1, q: "high", tut: 0, miss: [], stats: { runs: 0, coins: 0, dist: 0, jumps: 0, slides: 0, turns: 0, power: 0 } };
function save() { try { GH.save(SAVE); } catch (e) {} }

/* ───────────── stage ───────────── */
const S = createStage({ background: 0xc9dff0, fog: [0xc9dff0, 40, 250], fov: 58, near: 0.1, far: 900, maxDpr: 1.75 });
if (!S) throw new Error("no webgl");
const { scene, camera, renderer } = S;
scene.add(camera);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const hemi = new THREE.HemisphereLight(0xdff0ff, 0x7a7060, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6); sun.castShadow = true; scene.add(sun, sun.target);
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160;
const lantern = new THREE.PointLight(0xffa850, 0, 22, 1.6); scene.add(lantern);
const sky = W.makeSky(); scene.add(sky.mesh);
const stars = W.makeStars(); scene.add(stars);
let far = null;
function applyQ() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SAVE.q === "low" ? 1 : SAVE.q === "med" ? 1.35 : 1.75));
  const on = SAVE.q !== "low"; renderer.shadowMap.enabled = on; sun.castShadow = on;
  const sz = SAVE.q === "high" ? 2048 : 1024; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
}

/* themes: change every 1000 m with a smooth blend */
const C = (h) => new THREE.Color(h);
const THEMES = [
  { name: "MORNING", top: C(0x3d86e0), mid: C(0x9ccaf2), hor: C(0xfff0d0), fog: C(0xcfe0ee), hs: C(0xdff0ff), hg: C(0x7a7060), hi: 1.2, sc: C(0xfff1d6), si: 2.8, sp: [40, 60, 25], far: C(0xa6bcd6), stars: 0, lan: 0 },
  { name: "SUNSET", top: C(0x3a2f7a), mid: C(0xe0645a), hor: C(0xffb47a), fog: C(0xe0a07e), hs: C(0xffd2b0), hg: C(0x6b4a4a), hi: 1.0, sc: C(0xff9a50), si: 2.6, sp: [-60, 24, 30], far: C(0xa06a80), stars: 0, lan: 0.5 },
  { name: "MOONLIT NIGHT", top: C(0x040720), mid: C(0x14205a), hor: C(0x3a2f70), fog: C(0x151b48), hs: C(0x7087e0), hg: C(0x2a2a58), hi: 1.05, sc: C(0x90a8ff), si: 1.5, sp: [-30, 55, 25], far: C(0x1e2656), stars: 1, lan: 1 },
  { name: "MISTY DAWN", top: C(0x6a6ab8), mid: C(0xffa7b8), hor: C(0xffe6c4), fog: C(0xe6c8c6), hs: C(0xffe3d0), hg: C(0x7a5a60), hi: 1.1, sc: C(0xffd0a0), si: 2.2, sp: [60, 28, 20], far: C(0xb88aa8), stars: 0.15, lan: 0.2 },
];
const TH_LEN = 1000, cur = {}; for (const n of ["top", "mid", "hor", "fog", "hs", "hg", "sc", "far"]) cur[n] = C(0);
function applyTheme(dist) {
  const i = Math.floor(dist / TH_LEN) % 4, A = THEMES[i], B = THEMES[(i + 1) % 4], p = dist % TH_LEN, f = clamp((p - (TH_LEN - 220)) / 220, 0, 1), k = f * f * (3 - 2 * f);
  for (const n in cur) cur[n].copy(A[n]).lerp(B[n], k);
  sky.u.top.value.copy(cur.top); sky.u.mid.value.copy(cur.mid); sky.u.hor.value.copy(cur.hor);
  scene.fog.color.copy(cur.fog); scene.background.copy(cur.fog); hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = lerp(A.hi, B.hi, k);
  sun.color.copy(cur.sc); sun.intensity = lerp(A.si, B.si, k); themeSun.set(lerp(A.sp[0], B.sp[0], k), lerp(A.sp[1], B.sp[1], k), lerp(A.sp[2], B.sp[2], k));
  stars.material.opacity = lerp(A.stars, B.stars, k); lantern.intensity = lerp(A.lan, B.lan, k) * 3.2; lantern.visible = lantern.intensity > 0.05;
  W.matMist.color.copy(cur.fog); W.matVoid.color && 0;
  if (far) far.mat.color.copy(cur.far).lerp(cur.fog, 0.35);
  W.matGround.color.setScalar(lerp(1, 0.55, i === 2 ? 1 - k : i === 1 ? 0.2 : 0)); // darker grass at night
  return k > 0.5 ? B.name : A.name;
}
const themeSun = new THREE.Vector3(40, 60, 25);

/* ───────────── characters ───────────── */
const heightCache = {};
function normScale(model, key, target) {
  if (heightCache[key]) return heightCache[key];
  model.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(model); const h = Math.max(0.5, b.max.y - Math.max(b.min.y, -0.2));
  return (heightCache[key] = clamp(target / h, 0.4, 1.6));
}
function makeActor(src, key, target, names) {
  const model = SkeletonUtils.clone(src.scene);
  model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
  const sc = normScale(model, key, target); model.scale.setScalar(sc);
  const root = new THREE.Group(), piv = new THREE.Group(); piv.position.y = 0.9; model.position.y = 0; piv.add(model); root.add(piv); model.position.y = -0.9;
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const k in names) { const c = src.animations.find((a) => a.name === names[k]); if (c) acts[k] = mixer.clipAction(c); }
  for (const k of ["hit", "death", "land", "jstart", "attack", "spawn"]) if (acts[k]) { acts[k].setLoop(THREE.LoopOnce, 1); acts[k].clampWhenFinished = true; }
  const r = { root, piv, model, mixer, acts, cur: null, name: "", sc };
  r.play = (n, ts = 1, fade = 0.12) => { const a = acts[n]; if (!a) return; if (r.name === n) { a.timeScale = ts; return; } a.reset().fadeIn(fade).play(); a.timeScale = ts; if (r.cur) r.cur.fadeOut(fade); r.cur = a; r.name = n; };
  return r;
}
const CH_ANIM = { idle: "Idle", run: "Running_A", jump: "Jump_Idle", jstart: "Jump_Start", land: "Jump_Land", hit: "Hit_A", death: "Death_A", death2: "Death_B", cheer: "Cheer", slide: "Lie_Idle", slidei: "Lie_Pose" };
const SK_ANIM = { run: "Running_A", run2: "Running_B", run3: "Running_C", taunt: "Taunt", attack: "1H_Melee_Attack_Jump_Chop", idle: "Idle_Combat", spawn: "Spawn_Ground" };
const makeRunner = (key) => makeActor(W.A.char[key], key, 2.0, CH_ANIM);
const blobTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, "rgba(0,0,0,.5)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function makeBlob(s) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.frustumCulled = false; return m; }
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,250,200,1)"); g.addColorStop(0.25, "rgba(255,190,70,.9)"); g.addColorStop(0.6, "rgba(255,90,10,.35)"); g.addColorStop(1, "rgba(255,60,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const flameMat = new THREE.PointsMaterial({ map: glowTex, size: 1.5, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

/* ───────────── path: segments ───────────── */
const world = new THREE.Group(); scene.add(world);
const FW = new THREE.Vector3(), RT = new THREE.Vector3();
function fwd(th, o = FW) { return o.set(-Math.sin(th), 0, -Math.cos(th)); }
function rgt(th, o = RT) { return o.set(Math.cos(th), 0, -Math.sin(th)); }
function wpos(seg, s, x, y, o) { const f = fwd(seg.th, new THREE.Vector3()), r = rgt(seg.th, new THREE.Vector3()); return o.copy(seg.origin).addScaledVector(f, s).addScaledVector(r, x).setY(y); }
const BIOMES = ["forest", "hall", "bridge", "forest"];
let R = null, segs = [], tail = null, tailBlocked = false, curSeg = null, dying = [], plazaCount = 0, genBiome = "forest", genBiomeLeft = 0, genDist = 0;
const P = { s: 0, x: 0, y: 0, vy: 0, lane: 1, slide: 0, grounded: true, th: 0, camTh: 0, wp: new THREE.Vector3() };
let speed = 0, dist = 0, phase = "load", themeName = "MORNING";

function newSeg(type, origin, th, len) { return { type, origin: origin.clone(), th, len, gaps: [], obs: [], coins: [], picks: [], prev: null, next: null, g: null, exits: [], flames: [] }; }
function addCoinLine(seg, s, x, n, y = 0.95, gap = 2.2) { for (let i = 0; i < n; i++) seg.coins.push({ s: s + i * gap, x, y, taken: false }); }
function genStraight(origin, th, len, opts = {}) {
  const seg = newSeg("s", origin, th, len); seg.floorStart = opts.floorStart || 0; seg.plazaNext = !!opts.plazaNext;
  if (genBiomeLeft <= 0) { genBiome = pick(BIOMES.filter((b) => b !== genBiome)); genBiomeLeft = 2 + Math.floor(Math.random() * 2); } genBiomeLeft--; seg.biome = genBiome;
  const diff = clamp(genDist / 2500, 0, 1); let s = opts.firstClear || 30; const end = len - (opts.plazaNext ? 20 : 8);
  let lastGap = -99;
  while (s < end) {
    const r = Math.random(), lanes = [0, 1, 2], free = pick(lanes);
    const take = (n, keep) => { const a = lanes.filter((l) => l !== keep); while (a.length > n) a.splice(Math.floor(Math.random() * a.length), 1); return a; };
    let adv = rnd(15, 24) - diff * 5;
    if (r < 0.18 && s > 44 && s - lastGap > 60 && s + 12 < len - 12 && (seg.biome !== "hall" || Math.random() < 0.4)) {
      const g0 = Math.round(s / 4) * 4, k = genDist < 600 ? 1 : 2; seg.gaps.push([g0, g0 + 4 * k]); lastGap = g0; seg.obs.push({ type: "gap", s: g0, len: 4 * k });
      for (let i = 0; i < 6; i++) seg.coins.push({ s: g0 - 2 + i * (4 * k + 4) / 5, x: 0, y: 1.0 + Math.sin((i / 5) * Math.PI) * 1.3, taken: false });
      adv = 4 * k + rnd(14, 20);
    } else if (r < 0.40) { const ls = Math.random() < 0.45 ? [0, 1, 2] : take(1 + Math.floor(Math.random() * 2), free); seg.obs.push({ type: "low", s, len: 1.2, lanes: ls, variant: Math.random() < 0.5 ? 1 : 0 }); const cl = lanes.filter((l) => !ls.includes(l)); const cx = LANE_T[cl.length ? pick(cl) : 1]; for (let i = 0; i < 5; i++) seg.coins.push({ s: s - 4 + i * 2, x: cx, y: 0.95 + Math.sin((i / 4) * Math.PI) * (cl.length ? 0 : 1.1), taken: false }); }
    else if (r < 0.55) { const ls = Math.random() < 0.5 ? [0, 1, 2] : take(2, free); seg.obs.push({ type: "slide", s, len: 1.2, lanes: ls }); addCoinLine(seg, s - 5, LANE_T[free], 5, 0.9); }
    else if (r < 0.70) { const ls = take(2, free); seg.obs.push({ type: "spikes", s, len: 3.2, lanes: ls }); addCoinLine(seg, s - 2, LANE_T[free], 6, 0.95); }
    else if (r < 0.88) { const ls = take(Math.random() < 0.4 ? 1 : 2, free), v = Math.floor(Math.random() * 3); seg.obs.push({ type: "block", s, len: 2.3, lanes: ls, variant: v }); addCoinLine(seg, s - 3, LANE_T[free], 7, 0.95); }
    else { addCoinLine(seg, s, LANE_T[pick(lanes)], 8 + Math.floor(Math.random() * 6), 0.95); adv = 22; }
    if (Math.random() < 0.13) { const kinds = ["shd", "mag", "dsh", "mul"]; seg.picks.push({ s: s + adv * 0.5, x: LANE_T[pick(lanes)], y: 1.15, kind: pick(kinds), taken: false }); }
    s += adv;
  }
  return seg;
}
function genPlaza(origin, th) {
  const seg = newSeg("p", origin, th, PLAZA); const r = Math.random(); seg.exits = r < 0.4 ? ["L"] : r < 0.8 ? ["R"] : ["L", "R"]; seg.biome = "plaza";
  for (let i = 0; i < 4; i++) seg.coins.push({ s: 1.2 + i * 1.6, x: 0, y: 0.95, taken: false });
  return seg;
}
function realize(seg) {
  const g = new THREE.Group(); g.position.copy(seg.origin); g.rotation.y = seg.th; world.add(g); seg.g = g;
  if (seg.type === "s") W.buildStraight(seg, g); else W.buildPlaza(seg, g);
  seg.casters = []; g.traverse((o) => { if (o.isMesh && o.castShadow) seg.casters.push(o); });
  if (seg.flames.length) { const arr = new Float32Array(seg.flames.length * 3); seg.flames.forEach((f, i) => { arr[i * 3] = f[0]; arr[i * 3 + 1] = f[1]; arr[i * 3 + 2] = f[2]; }); const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(arr, 3)); const pts = new THREE.Points(pg, flameMat); pts.frustumCulled = false; g.add(pts); }
}
function freeSeg(seg) { if (!seg.g) return; seg.g.traverse((o) => { if (o.geometry && o.geometry !== undefined && !o.isPoints) o.geometry.dispose(); else if (o.isPoints) o.geometry.dispose(); }); world.remove(seg.g); seg.g = null; }
function link(a, b) { if (a) { a.next = b; } b.prev = a; }
function lenAhead() { let t = 0, s = curSeg; if (!s) return 0; t = s.len - P.s; s = s.next; let n = 0; while (s && n < 12) { t += s.len; s = s.next; n++; } return t; }
function extend() {
  if (tailBlocked || !tail) return false;
  if (tail.type === "s") {
    const e = tail.origin.clone().addScaledVector(fwd(tail.th, new THREE.Vector3()), tail.len);
    if (plazaCount % 1 === 0 && Math.random() < 0.72 && tail.len > 40) { const p = genPlaza(e, tail.th); realize(p); link(tail, p); tail = p; if (p.exits.length > 1) tailBlocked = true; branchFrom(p); return true; }
    const n = genStraight(e, tail.th, 4 * Math.floor(rnd(18, 30)), { plazaNext: true }); genDist += n.len; realize(n); link(tail, n); tail = n; return true;
  }
  // after a plaza (single exit)
  branchFrom(tail); return true;
}
/* make the straight(s) that leave a plaza. one exit → chain continues; two (T) → both built, generator pauses until the player picks */
function branchFrom(p) {
  if (p.branches || p.next) return;
  const o = p.origin.clone().addScaledVector(fwd(p.th, new THREE.Vector3()), PLAZA / 2); p.branches = {};
  for (const ex of p.exits) { const th = p.th + (ex === "L" ? Math.PI / 2 : -Math.PI / 2); const n = genStraight(o, th, 4 * Math.floor(rnd(16, 26)), { floorStart: 4, firstClear: 22, plazaNext: true }); n.prev = p; genDist += n.len; realize(n); p.branches[ex] = n; }
  if (p.exits.length === 1) { const n = p.branches[p.exits[0]]; p.next = n; tail = n; tailBlocked = false; } else { tailBlocked = true; }
}
function resetWorld() {
  for (const s of segs) freeSeg(s); for (const d of dying) freeSeg(d.seg); dying = [];
  for (const s of all) freeSeg(s); all.length = 0; segs = []; genBiomeLeft = 0; genBiome = "forest"; genDist = 0; tailBlocked = false;
  const a = genStraight(new THREE.Vector3(0, 0, 0), 0, 100, { firstClear: 46, plazaNext: true }); a.biome = "forest"; realize(a); all.push(a); tail = a; curSeg = a;
  P.s = 10; P.x = 0; P.y = 0; P.vy = 0; P.lane = 1; P.slide = 0; P.grounded = true; P.th = 0; P.camTh = 0; dist = 0; speed = 0; camInit = false;
  fillAhead(6);
}
const all = [];
function fillAhead(max = 1) { let n = 0; while (lenAhead() < 260 && n < max && extend()) { n++; all.push(tail); } }
function sweepSeg(seg) { /* remember everything for disposal at reset */ }

/* ───────────── coins, pickups, fx ───────────── */
const coinGeo = (() => { let g = null; return () => (g = g || W.coinGeo()); })();
let coinMesh, pickSprites = [], fxPts, fxData = [];
const PICK_IC = { shd: "🛡", mag: "🧲", dsh: "⚡", mul: "✖2" }, PICK_COL = { shd: "#22d3ee", mag: "#ff4d6d", dsh: "#ffd23f", mul: "#a3e635" };
function makePickTex(k) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 10, 64, 64, 62); g.addColorStop(0, PICK_COL[k] + "ff"); g.addColorStop(0.6, PICK_COL[k] + "88"); g.addColorStop(1, PICK_COL[k] + "00"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.font = "56px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(PICK_IC[k], 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const pickTex = {};
function initFx() {
  const m = W.matDun.clone(); m.emissive = new THREE.Color(0xb07800); m.emissiveMap = m.map; m.emissiveIntensity = 0.35; m.color = new THREE.Color(1.35, 1.2, 0.5); m.metalness = 0.4; m.roughness = 0.35;
  const g = coinGeo(); g.scale(1.9, 1.9, 1.9);
  coinMesh = new THREE.InstancedMesh(g, m, 420); coinMesh.frustumCulled = false; coinMesh.count = 0; coinMesh.castShadow = false; scene.add(coinMesh);
  for (const k in PICK_IC) pickTex[k] = makePickTex(k);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pickTex.shd, transparent: true, depthWrite: false, toneMapped: false })); sp.scale.setScalar(1.6); sp.visible = false; scene.add(sp); pickSprites.push(sp); }
  const N = 160, pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  fxPts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.38, vertexColors: true, map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fxPts.frustumCulled = false; scene.add(fxPts);
  for (let i = 0; i < N; i++) fxData.push({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), life: 0, c: new THREE.Color() });
}
let fxI = 0;
function puff(pos, col, n, spd, up = 2) { for (let i = 0; i < n; i++) { const d = fxData[fxI++ % fxData.length]; d.p.copy(pos); d.v.set(rnd(-1, 1), rnd(0, 1) * up, rnd(-1, 1)).multiplyScalar(spd); d.life = rnd(0.35, 0.8); d.c.set(col); } }
function updFx(dt) {
  const pa = fxPts.geometry.attributes.position, ca = fxPts.geometry.attributes.color;
  for (let i = 0; i < fxData.length; i++) { const d = fxData[i]; if (d.life > 0) { d.life -= dt; d.v.y -= 6 * dt; d.p.addScaledVector(d.v, dt); } const a = Math.max(0, Math.min(1, d.life * 2)); pa.setXYZ(i, d.p.x, d.life > 0 ? d.p.y : -99, d.p.z); ca.setXYZ(i, d.c.r * a, d.c.g * a, d.c.b * a); }
  pa.needsUpdate = true; ca.needsUpdate = true;
}
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _pp = new THREE.Vector3();
const STAND = new THREE.Matrix4().makeRotationX(Math.PI / 2);
function updItems(dt, t) {
  let n = 0, pi = 0; const spin = t * 3.2;
  let seg = curSeg, range = 0; const pw = P.wp, mag = R && R.pw.mag > 0;
  while (seg && range < 170) {
    for (const c of seg.coins) {
      if (c.taken) continue;
      let wp;
      if (c.w) wp = c.w; else { wp = wpos(seg, c.s, c.x, c.y, _pp); }
      const dx = wp.x - pw.x, dz = wp.z - pw.z; const d2 = dx * dx + dz * dz;
      if (R && !R.dead && phase === "run") {
        if (mag && !c.w && d2 < 64 && Math.abs(wp.y - (pw.y + 0.9)) < 5) { c.w = wp.clone(); wp = c.w; }
        if (c.w) { const dd = Math.sqrt(d2) + 0.001, st = Math.min(1, (34 * dt) / dd); c.w.x -= dx * st; c.w.z -= dz * st; c.w.y += (pw.y + 0.9 - c.w.y) * Math.min(1, 9 * dt); }
        if (d2 < 1.0 && Math.abs(wp.y - (P.y + 0.95)) < 1.25) { collectCoin(seg, c, wp); continue; }
      }
      if (n < 420 && d2 < 170 * 170) { _m.makeRotationY(spin + c.s); _m.multiply(STAND); _m.setPosition(wp.x, wp.y, wp.z); coinMesh.setMatrixAt(n++, _m); }
    }
    for (const k of seg.picks) {
      if (k.taken) continue; const wp = wpos(seg, k.s, k.x, k.y + Math.sin(t * 3 + k.s) * 0.12, _pp); const dx = wp.x - pw.x, dz = wp.z - pw.z, d2 = dx * dx + dz * dz;
      if (R && !R.dead && phase === "run" && d2 < 1.6 && Math.abs(wp.y - (P.y + 0.9)) < 1.6) { k.taken = true; grabPower(k.kind); continue; }
      if (pi < pickSprites.length && d2 < 150 * 150) { const sp = pickSprites[pi++]; sp.material.map = pickTex[k.kind]; sp.position.copy(wp); sp.visible = true; }
    }
    range += seg === curSeg ? seg.len - P.s : seg.len; seg = seg.next || (seg.branches ? seg.branches[R && R.pendingExit] : null);
  }
  coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true; for (let i = pi; i < pickSprites.length; i++) pickSprites[i].visible = false;
}
let coinCombo = 0, coinComboT = 0;
function collectCoin(seg, c, wp) {
  c.taken = true; R.coins++; coinCombo = coinComboT > 0 ? coinCombo + 1 : 0; coinComboT = 0.6; R.score += 10 * R.mult; SAVE.stats.coins++; sfx.coin(coinCombo);
  puff(wp, 0xffd23f, 3, 2.2);
}
function grabPower(k) {
  const u = UPS.find((x) => x.k === k), d = u.base + u.step * SAVE.up[k]; R.pw[k] = d; R.pwMax[k] = d; sfx.power(); SAVE.stats.power++; toast(u.ic + " " + u.name + "!");
  if (k === "mul") R.mult = 2; if (k === "shd") { R.shield = true; sfx.shield(); } if (k === "dsh") { R.invul = Math.max(R.invul, d); }
  puff(P.wp, 0xffffff, 18, 4);
}

/* ───────────── collision & movement ───────────── */
function currentSegLocalHit() {
  const seg = curSeg; if (seg.type !== "s" || R.invul > 0 || R.dead) return null;
  const hh = P.slide > 0 ? 0.75 : 1.7;
  for (const o of seg.obs) {
    if (o.type === "gap") continue;
    const s0 = o.type === "block" ? o.s + 1 - 1.15 : o.type === "spikes" ? o.s - 0.2 : o.s - 0.8, s1 = o.type === "block" ? o.s + 1 + 1.15 : o.type === "spikes" ? o.s + o.len + 0.2 : o.s + 0.8;
    if (P.s < s0 || P.s > s1) continue;
    let hit = false; for (const l of o.lanes) if (Math.abs(P.x - LANE_T[l]) < 1.5) hit = true; if (!hit) continue;
    if (o.type === "low" && P.y < 0.95) return o; if (o.type === "spikes" && P.y < 0.75) return o; if (o.type === "block" && P.y < 2.0) return o;
    if (o.type === "slide" && P.y + hh > 1.45 && P.y < 2.5) return o;
  }
  return null;
}
function moveLane(d) {
  if (phase !== "run" || !R || R.dead) return;
  // near a corner: swipe means "turn"
  const c = nextPlaza(); if (c && c.dist < 14 + speed * 0.25) { const ex = d < 0 ? "L" : "R"; if (c.seg.exits.includes(ex)) { R.pendingTurn = { ex, t: 1.3 }; sfx.swish(); return; } }
  if (curSeg.type === "p") { const ex = d < 0 ? "L" : "R"; if (curSeg.exits.includes(ex)) { R.pendingTurn = { ex, t: 1.3 }; sfx.swish(); return; } }
  const nl = clamp(P.lane + d, 0, 2); if (nl !== P.lane) { P.lane = nl; sfx.swish(); }
}
function nextPlaza() { if (curSeg.type === "p") return { seg: curSeg, dist: -P.s }; const n = curSeg.next; if (n && n.type === "p") return { seg: n, dist: curSeg.len - P.s }; return null; }
function jump() {
  if (phase !== "run" || !R || R.dead) return;
  if (P.grounded || P.coyote > 0) { P.vy = 10.2; P.grounded = false; P.coyote = 0; P.slide = 0; SAVE.stats.jumps++; sfx.jump(); hero.play("jstart", 1.4, 0.05); hero.name = "jump"; setTimeout(() => R && !P.grounded && hero.play("jump", 1, 0.2), 140); puff(P.wp, 0xcdbf9a, 6, 1.5, 0.8); }
}
function slide() {
  if (phase !== "run" || !R || R.dead) return;
  if (!P.grounded) { P.vy = -20; P.pendingSlide = true; return; }
  if (P.slide <= 0) { P.slide = 0.78; SAVE.stats.slides++; sfx.roll(); }
}
function doTurn(ex) {
  const seg = curSeg, n = seg.type === "p" && seg.branches && seg.branches[ex]; if (!n) return;
  const old = seg, s0 = P.s, x0 = P.x;
  // convert plaza coords into the new straight's frame
  let ns, nx; if (ex === "L") { ns = -x0; nx = s0 - PLAZA / 2; } else { ns = x0; nx = PLAZA / 2 - s0; }
  P.s = Math.max(0, ns); P.x = nx; P.lane = clamp(Math.round(nx / 2.4) + 1, 0, 2); curSeg = n; old.chosen = ex; R.pendingExit = null; R.pendingTurn = null;
  if (old.exits.length > 1) { const other = old.branches[ex === "L" ? "R" : "L"]; freeSeg(other); old.branches = { [ex]: n }; old.next = n; tail = n; tailBlocked = false; }
  link(old, n); dying.push({ seg: old.prev, t: 3 });
  SAVE.stats.turns++; sfx.swish(); R.score += 25; puff(P.wp, 0xcdbf9a, 10, 2.5, 1.2);
}
function die(why) {
  if (!R || R.dead) return; R.dead = true; R.deadT = 0; R.why = why; sfx.crash(); AU.music(false);
  if (why === "fall") { P.fall = true; } else { hero.play(why === "caught" ? "death2" : "death", 1, 0.05); }
  R.safe = { seg: curSeg, s: P.s, why }; navigator.vibrate && navigator.vibrate(120);
}
function stumble(o) {
  if (R.shield) { R.shield = false; R.pw.shd = 0; R.invul = Math.max(R.invul, 1.2); sfx.shield(); puff(P.wp, 0x22d3ee, 22, 5); toast("SHIELD BROKEN!"); return; }
  if (R.chaseT > 0) { chase.caught = true; die("caught"); return; }
  R.chaseT = 14; R.invul = 1.4; R.stumbleT = 0.6; speed = Math.max(8, speed * 0.62); sfx.stumble(); hero.play("hit", 1.2, 0.05); hero.name = "hit"; puff(P.wp, 0xffffff, 12, 3); toast("THE GUARDIANS WOKE!"); chase.dist = 14; chase.show = true; navigator.vibrate && navigator.vibrate(60);
}

/* ───────────── run state ───────────── */
function startRunState() {
  R = { score: 0, coins: 0, mult: 1, pw: { mag: 0, shd: 0, dsh: 0, mul: 0 }, pwMax: { mag: 1, shd: 1, dsh: 1, mul: 1 }, shield: false, invul: 0, chaseT: 0, stumbleT: 0, dead: false, deadT: 0, why: "", revives: 0, missDone: [], pendingTurn: null, pendingExit: null, safe: null };
  P.coyote = 0; P.fall = false; P.pendingSlide = false; chase.dist = 40; chase.show = false; chase.caught = false; coinCombo = 0; coinComboT = 0;
}
const chase = { dist: 40, show: false, caught: false, grp: null, list: [], pos: new THREE.Vector3(), init: false };
const missions = {};
/* ───────────── missions ───────────── */
const MPOOL = [
  { id: "coins", t: (n) => `Collect ${n} coins in one run`, tg: [60, 120, 200, 320, 500], v: () => R.coins },
  { id: "dist", t: (n) => `Run ${n} m in one run`, tg: [600, 1200, 2000, 3500, 5500], v: () => dist },
  { id: "score", t: (n) => `Score ${n} points in one run`, tg: [3000, 8000, 15000, 30000, 60000], v: () => R.score },
  { id: "jumps", t: (n) => `Jump ${n} times`, tg: [20, 50, 100, 200, 400], cum: true, v: () => SAVE.stats.jumps },
  { id: "slides", t: (n) => `Slide ${n} times`, tg: [15, 40, 80, 150, 300], cum: true, v: () => SAVE.stats.slides },
  { id: "turns", t: (n) => `Take ${n} corners`, tg: [10, 25, 50, 100, 200], cum: true, v: () => SAVE.stats.turns },
  { id: "power", t: (n) => `Pick up ${n} power-ups`, tg: [3, 6, 12, 20, 35], cum: true, v: () => SAVE.stats.power },
];
function newMission(used = []) { const pool = MPOOL.filter((m) => !used.includes(m.id)), m = pick(pool.length ? pool : MPOOL), tier = Math.min(4, Math.floor(SAVE.stats.runs / 6) + Math.floor(Math.random() * 2)); return { id: m.id, tg: m.tg[tier], tier, base: m.cum ? SAVE.stats[m.id === "jumps" ? "jumps" : m.id] : 0, done: false }; }
function ensureMissions() { while (SAVE.miss.length < 3) SAVE.miss.push(newMission(SAVE.miss.map((m) => m.id))); }
const mdef = (id) => MPOOL.find((m) => m.id === id);
function missProg(m) { const d = mdef(m.id); if (!d) return 0; const v = R || !d.cum ? (R ? d.v() : 0) : d.v(); return clamp(d.cum ? d.v() - m.base : v, 0, m.tg); }
function checkMissions() { if (!R) return; for (const m of SAVE.miss) if (!m.done && missProg(m) >= m.tg) { m.done = true; R.missDone.push(m); toast("🎯 MISSION COMPLETE!"); sfx.mission(); } }
const reward = (m) => 150 + 100 * m.tier;

/* ───────────── UI ───────────── */
let toastT = 0, hero = null, heroBlob = null, warnT = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); toastT = 1.6; }
function big(t) { const el = $("big"); el.textContent = t; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
function setLayer(id) { for (const l of ["menu", "hud", "over", "pauseL"]) $(l).classList.toggle("on", l === id); }
function fmt(n) { return Math.floor(n).toLocaleString("en-US"); }
function refreshMenu() {
  $("mCoins").textContent = fmt(SAVE.coins); $("best").textContent = "BEST " + fmt(SAVE.best);
  const c = CHARS[SAVE.sel], owned = SAVE.own[SAVE.sel];
  $("cname").innerHTML = `${c.name}<small>${owned ? "SELECTED" : "🔒 " + fmt(c.price) + " COINS"}</small>`;
  $("playbtn").textContent = owned ? "PLAY" : "BUY " + fmt(c.price);
  $("playbtn").classList.toggle("go", !!owned); $("playbtn").classList.toggle("gold", !owned);
  $("bSnd").textContent = SAVE.snd ? "🔊" : "🔇";
}
function renderShop(tab) {
  $("sCoins").textContent = fmt(SAVE.coins); $("tUp").classList.toggle("off", tab !== "up"); $("tCh").classList.toggle("off", tab !== "ch");
  const L = $("sList"); L.innerHTML = "";
  if (tab === "up") UPS.forEach((u) => {
    const lv = SAVE.up[u.k], cost = upCost(lv), max = lv >= 5, row = document.createElement("div"); row.className = "row";
    row.innerHTML = `<div style="font-size:30px">${u.ic}</div><div class="t">${u.name}<small>${u.desc} · ${u.base + u.step * lv}s</small><div class="lv">${[0, 1, 2, 3, 4].map((i) => `<u class="${i < lv ? "on" : ""}"></u>`).join("")}</div></div>`;
    const b = document.createElement("button"); b.className = "btn3d sm gold" + (max || SAVE.coins < cost ? " off" : ""); b.innerHTML = max ? "MAX" : `<span class="coinic" style="display:inline-block;width:16px;height:16px;vertical-align:-3px"></span> ${fmt(cost)}`;
    b.onclick = () => { if (max || SAVE.coins < cost) return; SAVE.coins -= cost; SAVE.up[u.k]++; sfx.buy(); save(); renderShop("up"); refreshMenu(); }; row.appendChild(b); L.appendChild(row);
  });
  else CHARS.forEach((c, i) => {
    const own = SAVE.own[i], row = document.createElement("div"); row.className = "row";
    row.innerHTML = `<div style="font-size:30px">🏃</div><div class="t">${c.name}<small>${own ? (SAVE.sel === i ? "Selected" : "Owned") : "Locked"}</small></div>`;
    const b = document.createElement("button"); b.className = "btn3d sm " + (own ? "" : "gold") + (!own && SAVE.coins < c.price ? " off" : ""); b.textContent = own ? (SAVE.sel === i ? "✔" : "SELECT") : fmt(c.price);
    b.onclick = () => { if (own) { SAVE.sel = i; sfx.click(); } else if (SAVE.coins >= c.price) { SAVE.coins -= c.price; SAVE.own[i] = 1; SAVE.sel = i; sfx.buy(); } else return; save(); renderShop("ch"); refreshMenu(); buildHero(); }; row.appendChild(b); L.appendChild(row);
  });
}
function renderMissions() {
  const L = $("mList"); L.innerHTML = ""; ensureMissions();
  SAVE.miss.forEach((m) => { const d = mdef(m.id), p = missProg(m), row = document.createElement("div"); row.className = "row"; row.innerHTML = `<div style="font-size:28px">${m.done ? "✅" : "🎯"}</div><div class="t">${d.t(fmt(m.tg))}<small>${fmt(p)} / ${fmt(m.tg)} · Reward <span class="coinic" style="display:inline-block;width:12px;height:12px;vertical-align:-2px"></span> ${reward(m)}</small><div class="bar"><b style="width:${(p / m.tg) * 100}%"></b></div></div>`; L.appendChild(row); });
}
function updHud() {
  const r = R; $("hs").textContent = fmt(r.score); $("hd").textContent = fmt(dist) + " M · " + themeName; $("hc").textContent = fmt(r.coins);
  const m = $("mult"); m.style.display = r.mult > 1 ? "block" : "none"; if (r.mult > 1) m.textContent = "x" + r.mult;
  let h = ""; for (const k in r.pw) if (r.pw[k] > 0) { const u = UPS.find((x) => x.k === k); h += `<div class="pwi">${u.ic}<i><b style="width:${(r.pw[k] / r.pwMax[k]) * 100}%"></b></i></div>`; }
  if (h !== updHud.last) { $("pw").innerHTML = h; updHud.last = h; }
  $("chase").style.display = r.chaseT > 0 && !r.dead ? "block" : "none";
}
function showOver() {
  phase = "over"; const r = R, sc2 = Math.floor(r.score); let nb = false;
  SAVE.stats.runs++; SAVE.stats.dist += Math.floor(dist); if (sc2 > SAVE.best) { SAVE.best = sc2; nb = true; } let txt = "";
  SAVE.coins += r.coins;
  SAVE.miss.forEach((m) => { if (m.done && !m.paid) { m.paid = true; SAVE.coins += reward(m); txt += `🎯 Mission complete +${reward(m)} coins  `; } });
  SAVE.miss = SAVE.miss.filter((m) => !m.paid); ensureMissions();
  save(); GH.score(sc2);
  $("oTitle").textContent = r.why === "caught" ? "CAUGHT!" : r.why === "fall" ? "YOU FELL!" : r.why === "crash" ? "WRONG TURN!" : "CRASHED!"; $("oScore").textContent = fmt(sc2); $("oCoins").textContent = fmt(r.coins); $("oDist").textContent = fmt(dist); $("oBest").textContent = fmt(SAVE.best);
  $("oNew").style.display = nb ? "block" : "none"; $("oMiss").textContent = txt;
  const cost = 50 * Math.pow(2, r.revives); $("rcost").textContent = `${cost} coins`; $("revive").style.display = SAVE.coins >= cost && r.revives < 3 && r.why !== "x" ? "" : "none"; $("revive").dataset.cost = cost;
  setLayer("over"); $("tut").style.display = "none";
}
$("revive").onclick = () => {
  const cost = +$("revive").dataset.cost; if (SAVE.coins < cost) return; SAVE.coins -= cost; save(); sfx.revive(); R.revives++; R.dead = false; R.deadT = 0; R.invul = 5; R.pw.dsh = 5; R.pwMax.dsh = 5; R.chaseT = 0; R.coins = Math.max(0, R.coins); chase.show = false; chase.dist = 40;
  const sf = R.safe; if (sf) { curSeg = sf.seg; if (sf.why === "fall") { const g = curSeg.gaps.find((g) => P.s > g[0] - 1 && P.s < g[1] + 1) || curSeg.gaps[0]; P.s = g ? g[1] + 1.2 : P.s; } else if (sf.why === "crash") { P.s = 2.4; R.pendingTurn = { ex: curSeg.exits[0], t: 3 }; } else P.s += 1; }
  P.y = 0; P.vy = 0; P.grounded = true; P.fall = false; P.slide = 0; speed = 10; hero.name = ""; hero.model.rotation.set(0, 0, 0); hero.piv.rotation.set(0, 0, 0); hero.play("run", 1.2, 0.1); setLayer("hud"); phase = "run"; AU.music(true); big("GO!"); sfx.count(true);
};
$("again").onclick = () => { sfx.click(); startRun(); };
$("home").onclick = () => { sfx.click(); goMenu(); };
$("bPause").onclick = () => pause(true);
$("resume").onclick = () => pause(false);
$("pHome").onclick = () => { $("pauseL").classList.remove("on"); if (R) { R.why = "x"; showOverSilent(); } AU.music(false); goMenu(); };
function showOverSilent() { SAVE.coins += R.coins; SAVE.stats.runs++; if (Math.floor(R.score) > SAVE.best) SAVE.best = Math.floor(R.score); save(); GH.score(Math.floor(R.score)); }
function pause(on) { if (phase === "run" && on) { phase = "pause"; setLayer("pauseL"); $("hud").classList.add("on"); AU.music(false); } else if (phase === "pause" && !on) { phase = "run"; setLayer("hud"); AU.music(true); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
function pickChar(d) { SAVE.sel = (SAVE.sel + d + CHARS.length) % CHARS.length; sfx.click(); refreshMenu(); buildHero(); }
$("cPrev").onclick = () => pickChar(-1); $("cNext").onclick = () => pickChar(1);
$("playbtn").onclick = () => { AU.unlock(); const c = CHARS[SAVE.sel]; if (!SAVE.own[SAVE.sel]) { if (SAVE.coins >= c.price) { SAVE.coins -= c.price; SAVE.own[SAVE.sel] = 1; sfx.buy(); save(); refreshMenu(); } else { sfx.fail(); toast2("NOT ENOUGH COINS"); } return; } sfx.click(); startRun(); };
function toast2(t) { const b = $("cname"); b.firstElementChild && (b.firstElementChild.textContent = t); setTimeout(refreshMenu, 1200); }
$("bShop").onclick = () => { AU.unlock(); sfx.click(); $("shop").classList.add("on"); renderShop("up"); };
$("tUp").onclick = () => renderShop("up"); $("tCh").onclick = () => renderShop("ch");
$("sClose").onclick = () => { $("shop").classList.remove("on"); refreshMenu(); };
$("bMiss").onclick = () => { AU.unlock(); sfx.click(); renderMissions(); $("miss").classList.add("on"); };
$("mClose").onclick = () => $("miss").classList.remove("on");
$("bSnd").onclick = () => { AU.unlock(); SAVE.snd = SAVE.snd ? 0 : 1; AU.setMuted(!SAVE.snd); save(); refreshMenu(); };
$("bQ").onclick = () => { AU.unlock(); SAVE.q = SAVE.q === "high" ? "med" : SAVE.q === "med" ? "low" : "high"; applyQ(); save(); toast2("GRAPHICS " + SAVE.q.toUpperCase()); };

/* ───────────── hero / flow ───────────── */
function buildHero() {
  if (hero) scene.remove(hero.root);
  hero = makeRunner(CHARS[SAVE.sel].key); scene.add(hero.root); hero.play("idle", 1);
  if (!heroBlob) { heroBlob = makeBlob(1.8); scene.add(heroBlob); }
  if (!shieldMesh) {
    shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); shieldMesh.visible = false; shieldMesh.frustumCulled = false;
    dashMesh = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); dashMesh.visible = false; dashMesh.frustumCulled = false;
  }
  hero.piv.add(shieldMesh, dashMesh);
}
let shieldMesh = null, dashMesh = null;
function buildChasers() {
  if (chase.grp) scene.remove(chase.grp); chase.grp = new THREE.Group(); chase.list = [];
  const defs = [["Skeleton_Warrior", -1.1, 0, "run"], ["Skeleton_Minion", 1.2, 0.8, "run2"], ["Skeleton_Rogue", 0, 1.9, "run3"]];
  for (const [k, ox, oz, an] of defs) { const a = makeActor(W.A.skel[k], k, 1.8, SK_ANIM); a.root.position.set(ox, 0, oz); a.ox = ox; a.oz = oz; a.play(an, 1.15, 0); a.mixer.update(Math.random()); chase.grp.add(a.root); chase.list.push(a); }
  chase.grp.visible = false; scene.add(chase.grp);
}
function goMenu() {
  phase = "menu"; R = null; resetWorld(); applyTheme(0); buildHero(); buildChasers();
  setLayer("menu"); refreshMenu(); AU.music(false); $("hud").classList.remove("on"); ensureMissions(); hero.play("idle", 1);
}
function startRun() {
  resetWorld(); startRunState(); applyTheme(0);
  hero.model.rotation.set(0, 0, 0); hero.piv.rotation.set(0, 0, 0); hero.name = ""; hero.play("run", 1.0); chase.grp.visible = false;
  phase = "count"; countT = 0; setLayer("hud"); $("tut").style.display = SAVE.tut < 3 ? "block" : "none"; SAVE.tut++; $("warn").style.display = "none";
  AU.unlock(); AU.music(true); sfx.count(false); big("RUN!"); updHud.last = ""; save(); ensureMissions();
}
let countT = 0;
input({ left: () => moveLane(-1), right: () => moveLane(1), up: jump, down: slide, tap: () => {} }, () => phase === "run");
addEventListener("keydown", (e) => { if (e.key === "p" || e.key === "Escape") { if (phase === "run") pause(true); else if (phase === "pause") pause(false); } });
addEventListener("pointerdown", () => AU.unlock(), { once: true });

/* ───────────── camera ───────────── */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false;
function updateCamera(dt, t) {
  if (window.__rrCam) { const c = window.__rrCam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); return; }
  const asp = camera.aspect, base = asp < 0.8 ? 58 + (0.8 - asp) * 42 : 58, hfT = Math.tan(THREE.MathUtils.degToRad(base) / 2) * asp, land = asp > 1;
  const cd = clamp(4.0 / hfT, land ? 5.6 : 6.2, 13);
  const ps = P.wp;
  if (phase === "menu") {
    const k = 1 - Math.exp(-4 * dt), portrait = asp < 0.8;
    const tx = ps.x + (portrait ? 1.6 : 2.6), ty = portrait ? 1.7 : 1.5, tz = ps.z + (portrait ? 5.4 : 4.6);
    if (!camInit) { camPos.set(tx, ty, tz); camInit = true; } camPos.lerp(_pp.set(tx, ty, tz), k);
    camera.position.copy(camPos); camera.lookAt(ps.x - (portrait ? 0.1 : 1.1), 1.05, ps.z - 1.5); camera.fov = base - 8; camera.updateProjectionMatrix(); return;
  }
  const k = 1 - Math.exp(-(P.camTh === undefined ? 20 : 5.2) * dt); P.camTh += angDiff(P.camTh, curSeg.th) * k;
  const f = fwd(P.camTh, new THREE.Vector3()), r = rgt(P.camTh, new THREE.Vector3());
  const cx = ps.x - Math.sin(0) , lat = (P.x * 0.55);
  const ht = (land ? 2.0 : 1.5) + cd * 0.24 + Math.max(0, P.y) * 0.5;
  const tgt = new THREE.Vector3(ps.x, 0, ps.z).addScaledVector(f, -cd).addScaledVector(r, 0); tgt.y = ht;
  // lateral offset measured in camera space
  const pr = new THREE.Vector3(ps.x - curSeg.origin.x, 0, ps.z - curSeg.origin.z); // not used; keep camera centred behind runner with partial lateral follow
  tgt.addScaledVector(rgt(curSeg.th, new THREE.Vector3()), -P.x * 0.45);
  if (!camInit) { camPos.copy(tgt); camInit = true; }
  const kk = 1 - Math.exp(-(phase === "count" ? 3.5 : 11) * dt); camPos.lerp(tgt, kk);
  camera.position.copy(camPos);
  if (P.fall) { camera.lookAt(ps.x, Math.max(-2, ps.y * 0.5), ps.z); }
  else camera.lookAt(camLook.set(ps.x, 0.9 + P.y * 0.4, ps.z).addScaledVector(f, 11).addScaledVector(rgt(curSeg.th, new THREE.Vector3()), -P.x * 0.2));
  camera.fov = base + (R && R.invul > 0 && R.pw.dsh > 0 ? 6 : 0) + Math.min(5, (speed - 12) * 0.3); camera.updateProjectionMatrix();
}

/* ───────────── per-frame ───────────── */
S.onFrame((dt, t) => {
  if (phase === "load") return;
  AU.musicTick();
  if (phase === "pause") return;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("on"); }
  flameMat.size = 1.45 + Math.sin(t * 17) * 0.12 + Math.sin(t * 29) * 0.08;
  // dying segments
  for (let i = dying.length - 1; i >= 0; i--) { dying[i].t -= dt; if (dying[i].t <= 0) { if (dying[i].seg && dying[i].seg !== curSeg) freeSeg(dying[i].seg); dying.splice(i, 1); } }
  if (phase === "menu") { stepMenu(dt, t); return; }
  stepRun(dt, t);
});
function placeHero(dt) {
  wpos(curSeg, P.s, P.x, P.y, P.wp); hero.root.position.copy(P.wp);
  const target = curSeg.th + Math.PI; hero.root.rotation.y += angDiff(hero.root.rotation.y, target) * (1 - Math.exp(-14 * dt));
  heroBlob.position.set(P.wp.x, 0.03, P.wp.z); heroBlob.scale.setScalar(clamp(1 - P.y * 0.18, 0.4, 1)); heroBlob.material.opacity = 1;
}
function stepMenu(dt, t) {
  P.s = 10; P.x = 0; P.y = 0; curSeg = all[0] || curSeg; wpos(curSeg, 10, 0, 0, P.wp); hero.root.position.copy(P.wp); hero.root.rotation.y = 0.7; hero.mixer.update(dt); heroBlob.position.set(P.wp.x, 0.03, P.wp.z);
  sun.position.copy(P.wp).add(themeSun); sun.target.position.copy(P.wp); lantern.position.set(P.wp.x + 1, 2.5, P.wp.z + 1.5);
  sky.mesh.position.copy(camera.position); stars.position.copy(camera.position); if (far) far.group.position.set(camera.position.x, 0, camera.position.z);
  updateCamera(dt, t); updItems(dt, t); updFx(dt);
}
function stepRun(dt, t) {
  const r = R;
  if (phase === "count") { countT += dt; speed = lerp(0, 12, clamp(countT / 1.1, 0, 1)); if (countT > 1.2) { phase = "run"; $("tut").style.display = SAVE.tut <= 3 ? "block" : "none"; setTimeout(() => ($("tut").style.display = "none"), 4500); } }
  if (!r.dead) {
    const target = (12.5 + Math.min(11, dist * 0.0046)) * (r.invul > 0 && r.pw.dsh > 0 ? 1.55 : 1) * (r.stumbleT > 0 ? 0.7 : 1);
    if (phase === "run") speed += (target - speed) * (1 - Math.exp(-1.6 * dt));
    const ds = speed * dt; P.s += ds; dist += ds; genDist += 0; r.score += ds * r.mult;
    // segment transitions
    if (P.s >= curSeg.len) {
      const n = curSeg.next;
      if (n) { P.s -= curSeg.len; if (curSeg.prev) dying.push({ seg: curSeg.prev, t: 3 }); const prev = curSeg; curSeg = n; if (curSeg.type === "p") { r.pendingExit = null; } }
      else if (curSeg.type === "p") {
        // end of plaza: auto-turn while dashing or crash
        if (r.invul > 0 && r.pw.dsh > 0 && curSeg.exits.length) doTurn(curSeg.exits[0]); else if (P.s > curSeg.len + 0.2 || true) { P.s = curSeg.len; if (curSeg.exits.length && curSeg.branches) { stumbleWall(); } }
      }
    }
    // pending / immediate turn in plaza
    if (curSeg.type === "p") {
      const pt = r.pendingTurn; if (r.invul > 0 && r.pw.dsh > 0 && P.s > 2.4 && !pt) r.pendingTurn = { ex: curSeg.exits[0], t: 1 };
      if (r.pendingTurn && P.s >= 2.3 && curSeg.exits.includes(r.pendingTurn.ex)) doTurn(r.pendingTurn.ex);
    }
    if (r.pendingTurn) { r.pendingTurn.t -= dt; if (r.pendingTurn.t <= 0) r.pendingTurn = null; }
    // lateral
    const lx = LANE_T[P.lane]; P.x += (lx - P.x) * (1 - Math.exp(-15 * dt));
    // vertical
    P.coyote = Math.max(0, (P.coyote || 0) - dt);
    if (!P.grounded) { P.vy -= 26 * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.vy = 0; P.grounded = true; sfx.land(); puff(P.wp, 0xcdbf9a, 6, 1.6, 0.8); if (P.pendingSlide) { P.pendingSlide = false; P.slide = 0.78; SAVE.stats.slides++; sfx.roll(); } else hero.play("run", speed / 12.5, 0.08); } }
    if (r.invul > 0 && r.pw.dsh > 0) { P.y = Math.max(P.y, 0.55 + Math.sin(t * 9) * 0.08); P.grounded = false; P.vy = 0; if (!r.pw.dsh) P.grounded = true; }
    if (P.slide > 0) { P.slide -= dt; if (P.slide <= 0) { P.slide = 0; } }
    // gaps
    if (curSeg.type === "s" && P.grounded && P.y <= 0.02 && !(r.invul > 0 && r.pw.dsh > 0) && r.invul < 1e3) { for (const g of curSeg.gaps) if (P.s > g[0] + 0.45 && P.s < g[1] - 0.45) { die("fall"); break; } }
    // obstacles
    if (!r.dead) { const o = currentSegLocalHit(); if (o) stumble(o); }
    // powerups timers
    for (const k in r.pw) if (r.pw[k] > 0 && phase === "run") { r.pw[k] -= dt; if (r.pw[k] <= 0) { r.pw[k] = 0; if (k === "mul") r.mult = 1; if (k === "shd") r.shield = false; if (k === "dsh") { /* end dash */ r.invul = Math.max(r.invul, 1.0); P.grounded = false; } } }
    if (r.invul > 0) r.invul -= dt; if (r.stumbleT > 0) r.stumbleT -= dt;
    if (r.chaseT > 0) { r.chaseT -= dt; chase.dist += ((r.chaseT > 2 ? 3.0 : 14) - chase.dist) * (1 - Math.exp(-1.6 * dt)); if (r.chaseT <= 0) chase.show = false; } else if (chase.dist < 40) chase.dist += 10 * dt;
    if (coinComboT > 0) coinComboT -= dt;
  } else {
    r.deadT += dt; speed *= Math.exp(-4 * dt);
    if (P.fall) { P.vy -= 30 * dt; P.y += P.vy * dt; }
    if (r.deadT > 1.25 && phase === "run") showOver();
  }
  placeHero(dt);
  // animation
  if (!r.dead) {
    if (P.slide > 0) { hero.piv.rotation.x += (-1.25 - hero.piv.rotation.x) * (1 - Math.exp(-22 * dt)); hero.piv.position.y += (0.38 - hero.piv.position.y) * (1 - Math.exp(-22 * dt)); hero.play("slidei", 1, 0.08); }
    else { hero.piv.rotation.x += (0 - hero.piv.rotation.x) * (1 - Math.exp(-14 * dt)); hero.piv.position.y += (0.9 - hero.piv.position.y) * (1 - Math.exp(-14 * dt)); if (P.grounded && hero.name !== "run" && hero.name !== "hit") hero.play("run", speed / 12.5, 0.1); else if (hero.name === "run") hero.play("run", clamp(speed / 12.5, 0.6, 1.8)); if (hero.name === "hit" && r.stumbleT <= 0) hero.play("run", 1, 0.2); }
    hero.piv.rotation.z += ((P.x - LANE_T[P.lane]) * -0.12 - hero.piv.rotation.z) * 0.2;
    const blink = r.invul > 0 && r.invul < 20 && !(r.pw.dsh > 0) ? (Math.floor(t * 14) % 2 === 0) : true; hero.model.visible = blink;
  }
  hero.mixer.update(dt);
  shieldMesh.visible = r.shield && !r.dead; shieldMesh.scale.setScalar(1 + Math.sin(t * 6) * 0.04); dashMesh.visible = r.invul > 0 && r.pw.dsh > 0; dashMesh.rotation.y = t * 3;
  // chasers
  updChasers(dt, t);
  // lights follow
  sun.position.copy(P.wp).add(themeSun); sun.target.position.copy(P.wp); lantern.position.set(P.wp.x, 3, P.wp.z);
  const q = P.wp; sky.mesh.position.copy(camera.position); stars.position.copy(camera.position); if (far) far.group.position.set(camera.position.x, 0, camera.position.z);
  themeName = applyTheme(dist);
  // shadows only where the shadow camera looks
  for (const sg of all) if (sg.casters && sg.g) { const on = sg === curSeg || sg === curSeg.next || sg === curSeg.prev; if (sg.cOn !== on) { sg.cOn = on; for (const m of sg.casters) m.castShadow = on; } }
  // generator
  if (!tailBlocked || curSeg.type === "p") fillAhead(1);
  if (tailBlocked && curSeg.type === "p" && !curSeg.branches) branchFrom(curSeg);
  updateCamera(dt, t); updItems(dt, t); updFx(dt);
  // HUD
  if (r && !r.dead && phase === "run") {
    const c = nextPlaza(); if (c && c.dist > -2 && c.dist < 45 && curSeg.type === "s" || (c && curSeg.type === "p" && !r.pendingTurn && P.s < 5)) { const e = c.seg.exits; $("warn").style.display = "block"; $("warn").textContent = e.length > 1 ? "◀ TURN ▶" : e[0] === "L" ? "◀ TURN LEFT" : "TURN RIGHT ▶"; $("warn").style.top = "30%"; } else $("warn").style.display = "none";
    checkMissions(); updHud();
  } else if (phase !== "run") $("warn").style.display = "none";
  AU.update(dt, speed, phase === "run" && !r.dead, false, !P.grounded);
  saveT += dt; if (saveT > 8) { saveT = 0; save(); }
}
let saveT = 0;
function stumbleWall() {
  const r = R; if (r.dead) return; if (r.invul > 0) { /* shielded: auto-turn instead of dying */ doTurn(curSeg.exits[Math.floor(Math.random() * curSeg.exits.length)]); return; }
  die("crash");
}
function updChasers(dt, t) {
  const show = chase.show || chase.caught, g = chase.grp; g.visible = show && chase.dist < 30;
  if (!g.visible) return;
  const f = fwd(curSeg.th, new THREE.Vector3()), r = rgt(curSeg.th, new THREE.Vector3());
  const d = chase.caught ? 1.5 : chase.dist;
  const tx = P.wp.x - f.x * d + r.x * P.x * 0.4, tz = P.wp.z - f.z * d + r.z * P.x * 0.4;
  if (!chase.init || chase.dist > 30) { chase.pos.set(tx, 0, tz); chase.init = true; }
  const k = 1 - Math.exp(-(R.dead ? 8 : 5) * dt); chase.pos.x += (tx - chase.pos.x) * k; chase.pos.z += (tz - chase.pos.z) * k;
  g.position.copy(chase.pos); g.rotation.y += angDiff(g.rotation.y, curSeg.th + Math.PI) * (1 - Math.exp(-10 * dt));
  for (const a of chase.list) { if (chase.caught && R.dead) { a.play(a.acts.attack ? "attack" : "idle", 1, 0.1); } else a.play(a.name === "attack" ? "run" : a.name || "run", 1.1 + speed * 0.01, 0); a.mixer.update(dt); }
}

/* debug hooks for QA */
window.__rr = { W, get far() { return far; }, get P() { return P; }, get R() { return R; }, get curSeg() { return curSeg; }, get phase() { return phase; }, get speed() { return speed; }, set speed(v) { speed = v; }, get dist() { return dist; }, jump, slide, moveLane, die, doTurn, setDist(d) { dist = d; }, segs: all, setLane(l) { P.lane = l; }, info: () => renderer.info, scene, camera, hero: () => hero, god() { R.invul = 9999; }, teleport(s) { P.s = s; }, setPhase(p) { phase = p; } };

/* ───────────── boot ───────────── */
(async function boot() {
  try { GH.ready(); } catch (e) {} // the game shows its own loading screen
  try {
    const stored = await new Promise((res) => { try { GH.load((d) => res(d)); } catch (e) { res(null); } });
    if (stored && typeof stored === "object") { SAVE = Object.assign(SAVE, stored); SAVE.up = Object.assign({ mag: 0, shd: 0, dsh: 0, mul: 0 }, stored.up || {}); SAVE.stats = Object.assign({ runs: 0, coins: 0, dist: 0, jumps: 0, slides: 0, turns: 0, power: 0 }, stored.stats || {}); if (!Array.isArray(SAVE.own) || SAVE.own.length < 4) SAVE.own = [1, 0, 0, 0]; if (!Array.isArray(SAVE.miss)) SAVE.miss = []; SAVE.miss = SAVE.miss.filter((m) => mdef(m.id)); }
  } catch (e) {}
  AU.setMuted(!SAVE.snd);
  await W.loadAssets((p) => { $("lbar").firstElementChild.style.width = Math.round(p * 80) + "%"; });
  $("ltxt").textContent = "BUILDING THE TEMPLE…"; await new Promise((r) => setTimeout(r, 30));
  far = W.makeFarRing(); scene.add(far.group); initFx(); applyQ();
  buildHero(); buildChasers(); goMenu();
  $("lbar").firstElementChild.style.width = "100%"; setTimeout(() => { $("load").classList.add("off"); }, 200);
})().catch((e) => { console.error(e); $("ltxt").textContent = "ERROR: " + e.message; window.__rrErr = String(e && e.stack || e); });
