/* Metro Sprint — original endless-runner. Code © GamingHub.
   3D: three.js (MIT). Models: Quaternius Zombie Apocalypse Kit characters/props (CC0), Kenney City Kit buildings (CC0). Trains, tracks, sky, audio: procedural. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { createStage, input } from "../_shared/gh3d.js";
import * as W from "./world.js";
import * as AU from "./audio.js";
const { LW, TILE, ROOF, BEND } = W, sfx = AU.sfx;
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, pick = (a) => a[Math.floor(Math.random() * a.length)];
const laneX = (l) => (l - 1) * LW;

/* ───────────── save ───────────── */
const CHARS = [{ key: "Matt", name: "RYDER", price: 0 }, { key: "Sam", name: "KAI", price: 600 }, { key: "Lis", name: "NOVA", price: 1500 }, { key: "Shaun", name: "BLAZE", price: 3000 }];
const UPS = [{ k: "mag", name: "COIN MAGNET", ic: "🧲", base: 9, step: 2, desc: "Pulls coins toward you" }, { k: "jet", name: "JETPACK", ic: "🚀", base: 6, step: 1, desc: "Fly over everything" }, { k: "snk", name: "SUPER SNEAKERS", ic: "👟", base: 10, step: 2, desc: "Jump much higher" }, { k: "mul", name: "SCORE BOOSTER", ic: "✖2", base: 15, step: 3, desc: "Double your score" }];
const upCost = (lv) => 250 * (lv + 1) * (lv + 1);
let SAVE = { coins: 0, best: 0, own: [1, 0, 0, 0], sel: 0, up: { mag: 0, jet: 0, snk: 0, mul: 0 }, snd: 1, q: "high", tut: 0, miss: [], stats: { runs: 0, coins: 0, dist: 0, jumps: 0, rolls: 0, power: 0, roof: 0 } };
let saveT = 0;
function save() { try { GH.save(SAVE); } catch (e) {} }

/* ───────────── stage ───────────── */
const S = createStage({ background: 0xcfe6fa, fog: [0xcfe6fa, 50, 250], fov: 60, near: 0.1, far: 700, maxDpr: 1.75 });
if (!S) throw new Error("no webgl");
const { scene, camera, renderer } = S;
scene.add(camera);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const hemi = new THREE.HemisphereLight(0xdff0ff, 0x8a8070, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4); sun.position.set(30, 60, 20); scene.add(sun, sun.target);
const sky = W.makeSky(); scene.add(sky.mesh);
const skyline = W.makeSkyline(); scene.add(skyline.group);
const stars = W.makeStars(); scene.add(stars);
function applyQ() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SAVE.q === "low" ? 1 : SAVE.q === "med" ? 1.35 : 1.75)); }

/* themes (changes every 1400 m with a smooth blend) */
const C = (h) => new THREE.Color(h);
const THEMES = [
  { name: "MORNING", top: C(0x3d95f5), mid: C(0x9fd3ff), hor: C(0xeaf4ff), fog: C(0xcfe6fa), hs: C(0xdff0ff), hg: C(0x8a8070), hi: 1.25, sc: C(0xfff1d6), si: 2.4, sp: [30, 60, 20], win: 0.1, sky: C(0xb8cfe6), stars: 0, lamp: 1 },
  { name: "SUNSET", top: C(0x3b3a92), mid: C(0xea6a5c), hor: C(0xffc58a), fog: C(0xf0b08a), hs: C(0xffd9b8), hg: C(0x6b4a4a), hi: 1.05, sc: C(0xffa25c), si: 2.4, sp: [-60, 28, 30], win: 0.45, sky: C(0x8a5a7a), stars: 0, lamp: 1 },
  { name: "NIGHT", top: C(0x050824), mid: C(0x1a1f5c), hor: C(0x44307a), fog: C(0x1d2250), hs: C(0x7d92e6), hg: C(0x2a2a58), hi: 0.95, sc: C(0x9db4ff), si: 1.2, sp: [-25, 50, 30], win: 1.0, sky: C(0x1b2146), stars: 1, lamp: 1 },
  { name: "DAWN", top: C(0x5c5ab0), mid: C(0xff9fb0), hor: C(0xffe0b8), fog: C(0xf2c6c0), hs: C(0xffe3d0), hg: C(0x7a5a60), hi: 1.15, sc: C(0xffd0a0), si: 2.0, sp: [60, 26, 20], win: 0.3, sky: C(0xb883a3), stars: 0.2, lamp: 1 },
];
const TH_LEN = 1400, cur = { top: C(0), mid: C(0), hor: C(0), fog: C(0), hs: C(0), hg: C(0), sc: C(0), sky: C(0) };
function applyTheme(dist) {
  const i = Math.floor(dist / TH_LEN) % 4, A = THEMES[i], B = THEMES[(i + 1) % 4], p = dist % TH_LEN, f = clamp((p - (TH_LEN - 260)) / 260, 0, 1), k = f * f * (3 - 2 * f);
  for (const n of ["top", "mid", "hor", "fog", "hs", "hg", "sc", "sky"]) cur[n].copy(A[n]).lerp(B[n], k);
  sky.u.top.value.copy(cur.top); sky.u.mid.value.copy(cur.mid); sky.u.hor.value.copy(cur.hor);
  scene.fog.color.copy(cur.fog); scene.background.copy(cur.fog); hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = lerp(A.hi, B.hi, k);
  sun.color.copy(cur.sc); sun.intensity = lerp(A.si, B.si, k); sun.position.set(lerp(A.sp[0], B.sp[0], k), lerp(A.sp[1], B.sp[1], k), lerp(A.sp[2], B.sp[2], k));
  const w = lerp(A.win, B.win, k); W.matWin.color.setScalar(w); W.matPoster.forEach((m) => m.color.setScalar(0.55 + 0.45 * w));
  skyline.mat.color.copy(cur.sky); stars.material.opacity = lerp(A.stars, B.stars, k);
  BEND.uCurve.value = Math.sin(dist / 520) * 0.00065 + Math.sin(dist / 170) * 0.0002;
  return k > 0.5 ? B.name : A.name;
}

/* ───────────── assets ───────────── */
const A = { char: {}, env: {}, city: {} };
const LIST = [...CHARS.map((c) => ["char", c.key, "gltf"]), ...["Container_Red", "Container_Green", "Barrel", "TrashBag_1", "CinderBlock", "Pallet", "WaterTower"].map((n) => ["env", n, "gltf"]), ...["building-small-a", "building-small-b", "building-small-c", "building-small-d", "building-garage", "grass-trees", "grass-trees-tall"].map((n) => ["city", n, "glb"])];
async function loadAll() {
  const loader = new GLTFLoader(); let done = 0, next = 0;
  const worker = async () => { while (next < LIST.length) { const [g, n, ext] = LIST[next++]; const r = await loader.loadAsync(`assets/${g}/${n}.${ext}`); A[g][n] = r; r.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { W.bendify(m); if (m.map) m.map.anisotropy = 4; }); } }); done++; $("lbar").firstElementChild.style.width = (done / LIST.length * 85) + "%"; } };
  await Promise.all([worker(), worker(), worker()]);
}

/* ───────────── characters ───────────── */
let CS = 1.3;
function makeRunner(key, tint) {
  const src = A.char[key], model = SkeletonUtils.clone(src.scene);
  model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.name === "Knife" || o.name.startsWith("WoodenBat") || /bat|knife|pistol|guitar|smg|shotgun|rifle/i.test(o.name)) o.visible = false; if (tint) { o.material = o.material.clone(); W.bendify(o.material); o.material.color.multiply(tint); } } });
  model.scale.setScalar(CS);
  const root = new THREE.Group(), piv = new THREE.Group(); piv.position.y = 0.9; model.position.y = -0.9 * 1; piv.add(model); root.add(piv);
  const mixer = new THREE.AnimationMixer(model), acts = {};
  const nm = { idle: "Idle", run: "Run", jump: "Jump_Idle", hit: "HitReact", death: "Death", wave: "Wave", duck: "Duck" };
  for (const k in nm) { const c = src.animations.find((a) => a.name === nm[k]); if (c) acts[k] = mixer.clipAction(c); }
  acts.death.setLoop(THREE.LoopOnce, 1); acts.death.clampWhenFinished = true; acts.hit.setLoop(THREE.LoopOnce, 1); acts.hit.clampWhenFinished = true;
  const r = { root, piv, model, mixer, acts, cur: null, name: "" };
  r.play = (n, ts = 1, fade = 0.15) => { const a = acts[n]; if (!a) return; if (r.name === n) { a.timeScale = ts; return; } a.reset().fadeIn(fade).play(); a.timeScale = ts; if (r.cur) r.cur.fadeOut(fade); r.cur = a; r.name = n; };
  return r;
}
const blobTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function makeBlob(s) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), W.bendify(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }))); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.frustumCulled = false; return m; }

/* ───────────── world: tiles, pools ───────────── */
const NT = 9, tiles = [], VARS = {}, world = new THREE.Group(); scene.add(world);
let tunnelLeft = 0, lastKind = "";
let forceKind = null;
function nextKind(dist) {
  if (forceKind) { const k = forceKind; if (k === "tunnelIn") { tunnelLeft = 2; } forceKind = null; return k; }
  if (tunnelLeft > 0) { tunnelLeft--; return "tunnel"; }
  if (dist > 350 && Math.random() < 0.07) { tunnelLeft = 2; return "tunnelIn"; }
  const w = [["yard", 3], ["station", 2], ["downtown", 3], ["overpass", lastKind === "overpass" ? 0 : 1], ["industrial", 2]]; let t = 0; w.forEach((x) => (t += x[1])); let r = Math.random() * t;
  for (const [k, v] of w) { r -= v; if (r <= 0) return k; } return "yard";
}
function fillTile(t, z, dist) {
  if (t.v) t.g.remove(t.v);
  const k = nextKind(dist); lastKind = k; t.kind = k; t.v = pick(VARS[k]).clone(true); t.g.add(t.v); t.z = z; t.g.position.z = z;
}
function initTiles() {
  for (const k of ["yard", "station", "downtown", "overpass", "industrial"]) VARS[k] = [W.buildVariant(k, A), W.buildVariant(k, A)];
  VARS.tunnel = [W.buildVariant("tunnel", A)]; VARS.tunnelIn = [W.buildVariant("tunnelIn", A)];
  for (let i = 0; i < NT; i++) { const g = new THREE.Group(); g.add(W.makeBase()); world.add(g); const t = { g, v: null, z: 0, kind: "" }; tiles.push(t); }
}
function resetTiles(pz, dist) { tunnelLeft = 0; lastKind = ""; tiles.forEach((t, i) => fillTile(t, Math.ceil(pz / TILE) * TILE + TILE * 1.2 - i * TILE, dist)); tiles.sort((a, b) => b.z - a.z); }
function updateTiles(pz, dist) {
  while (tiles[0].z - TILE > pz + 40) { const t = tiles.shift(), last = tiles[tiles.length - 1]; fillTile(t, last.z - TILE, dist); tiles.push(t); }
}

/* entities (obstacles) and pools */
const ents = [], pools = {};
function getObj(key, make) { const p = (pools[key] = pools[key] || []); const o = p.pop() || make(); o.visible = true; if (!o.parent) world.add(o); return o; }
function freeObj(key, o) { o.visible = false; (pools[key] = pools[key] || []).push(o); }
function containerObj(color, cars) { const g = new THREE.Group(); for (let i = 0; i < cars; i++) { const m = A.env[color].scene.clone(true); m.rotation.y = Math.PI / 2; m.position.z = -2.85 - i * 5.75; g.add(m); } return g; }
function entObj(e) {
  switch (e.t) {
    case "train": case "mtrain": e.key = "tr" + e.cars + "_" + e.li; return getObj(e.key, () => W.makeTrainObject(e.cars, e.li));
    case "ramp": e.key = "ramp"; return getObj(e.key, () => W.makeRamp(9));
    case "low": e.key = "low"; return getObj(e.key, () => W.makeLow());
    case "gantry": e.key = "gan"; return getObj(e.key, () => W.makeGantry());
    case "block": e.key = "blk" + e.col + e.cars; return getObj(e.key, () => containerObj(e.col, e.cars));
  }
}
function addEnt(e) { e.obj = entObj(e); e.obj.position.set(laneX(e.lane), 0, e.z); ents.push(e); return e; }
const addTrain = (lane, z, cars, li, vz = 0) => addEnt({ t: vz ? "mtrain" : "train", lane, z, len: cars * 14, cars, li, vz, top: ROOF, walk: !vz, horned: false, passed: false });
const addRamp = (lane, z) => addEnt({ t: "ramp", lane, z, len: 9, walk: true });
const addLow = (lane, z) => addEnt({ t: "low", lane, z, len: 0.5, top: 1.0 });
const addGantry = (lane, z) => addEnt({ t: "gantry", lane, z, len: 0.5 });
const addBlock = (lane, z, cars) => addEnt({ t: "block", lane, z, len: cars * 5.75, cars, col: Math.random() < 0.5 ? "Container_Red" : "Container_Green", top: 2.6, walk: true });
function clearEnts() { for (const e of ents) freeObj(e.key, e.obj); ents.length = 0; }

/* coins (instanced) */
const COIN_MAX = 700, coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18); coinGeo.rotateX(Math.PI / 2);
const coinMesh = new THREE.InstancedMesh(coinGeo, W.bendify(new THREE.MeshStandardMaterial({ color: 0xffc41a, emissive: 0x7a4a00, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.3 })), COIN_MAX);
coinMesh.frustumCulled = false; coinMesh.count = 0; world.add(coinMesh);
const coins = [];
const coinAt = (x, y, z, roof = false) => coins.push({ x, y, z, on: true, roof });

/* pickups */
const PK = { mag: { ic: "🧲", col: 0xff4d6d }, jet: { ic: "🚀", col: 0x38bdf8 }, snk: { ic: "👟", col: 0x84cc16 }, mul: { ic: "✖2", col: 0xfacc15 }, shield: { ic: "🛡", col: 0x22d3ee } };
const pkTex = {};
function pickupObj(kind) {
  const g = new THREE.Group();
  if (!pkTex[kind]) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#" + PK[kind].col.toString(16).padStart(6, "0"); x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.25)"; x.beginPath(); x.arc(64, 44, 44, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = "#fff"; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke(); x.font = "64px Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(PK[kind].ic, 64, 70); pkTex[kind] = new THREE.CanvasTexture(c); pkTex[kind].colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), W.bendify(new THREE.MeshBasicMaterial({ map: pkTex[kind], transparent: true, toneMapped: false, depthWrite: false })));
  m.frustumCulled = false; g.add(m); g.userData.face = m; return g;
}

/* particles */
const NP = 320, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pGeo = new THREE.BufferGeometry();
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.4, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const pMat = W.bendify(new THREE.PointsMaterial({ size: 0.5, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
const pts = new THREE.Points(pGeo, pMat); pts.frustumCulled = false; world.add(pts);
const parts = []; for (let i = 0; i < NP; i++) { parts.push({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 }); pPos[i * 3 + 1] = -999; }
let pi = 0;
function burst(x, y, z, n, col, spd = 4, up = 2, life = 0.6) { _col.set(col); for (let i = 0; i < n; i++) { const p = parts[pi++ % NP]; p.life = life * rnd(0.6, 1.2); p.x = x; p.y = y; p.z = z; p.vx = rnd(-1, 1) * spd; p.vy = rnd(0, 1) * spd + up; p.vz = rnd(-1, 1) * spd; p.r = _col.r; p.g = _col.g; p.b = _col.b; } }
const _col = new THREE.Color();
function updateParts(dt) { for (let i = 0; i < NP; i++) { const p = parts[i]; if (p.life > 0) { p.life -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = clamp(p.life * 2, 0, 1); pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z; pCol[i * 3] = p.r * f; pCol[i * 3 + 1] = p.g * f; pCol[i * 3 + 2] = p.b * f; } else pPos[i * 3 + 1] = -999; } pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true; }

/* ───────────── game state ───────────── */
let phase = "load", R = null; // R = current run state
const P = { x: 0, y: 0, vy: 0, z: 0, lane: 1, prevLane: 1, grounded: true };
let hero, chaser, heroBlob, chaseBlob, jetMesh, shieldMesh, magMesh;
let speed = 0, dist = 0, themeName = "MORNING", shake = 0, camX = 0, camLean = 0, menuT = 0, countT = 0;
let genZ = -70, prevFree = 1, lastPickDist = 0, runBase = 14;

function startRunState() {
  R = { score: 0, coins: 0, roofCoins: 0, jumps: 0, rolls: 0, power: 0, mult: 1, pw: { mag: 0, jet: 0, snk: 0, mul: 0 }, pwMax: { mag: 1, jet: 1, snk: 1, mul: 1 }, shield: false, chaseT: 0, stumbleT: 0, invul: 0, rollT: 0, rollSpin: 0, slam: false, dead: false, deadT: 0, combo: 0, comboT: 0, revives: 0, jumpBuf: 0, speedPen: 0, why: "", newBest: false, missDone: [] };
}

/* pattern generator */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const chooseFree = (f) => pick([f - 1, f, f + 1].filter((l) => l >= 0 && l <= 2));
function coinLine(lane, z0, n, y = 0.95, step = 1.9, roof = false) { for (let i = 0; i < n; i++) coinAt(laneX(lane), y, z0 - i * step, roof); }
function coinArc(lane, zc, n = 7) { for (let i = 0; i < n; i++) { const t = i / (n - 1), y = 0.95 + Math.sin(t * Math.PI) * 1.25; coinAt(laneX(lane), y, zc + 6 - t * 12); } }
function spawnPick(lane, z) { const kinds = ["mag", "jet", "snk", "mul", "shield"], w = [30, 20, 25, 20, 18]; let r = Math.random() * 113, k = "mag"; for (let i = 0; i < 5; i++) { r -= w[i]; if (r <= 0) { k = kinds[i]; break; } } ents.push({ t: "pick", kind: k, lane, z, len: 0.5, obj: getObj("pk" + k, () => pickupObj(k)), key: "pk" + k, y: 1.25 }); ents[ents.length - 1].obj.position.set(laneX(lane), 1.25, z); }
function genRow(force) {
  const d = Math.min(1, dist / 4000), z = genZ; let ext = 10; const nf = chooseFree(prevFree), others = [0, 1, 2].filter((l) => l !== nf);
  const wts = [["coins", 3], ["low", 3 + d * 2], ["gantry", 2 + d * 2], ["train", 3 + d * 3], ["ramp", 2.4 + d], ["mixed", 1 + d * 3], ["moving", d > 0.12 ? 1.5 + d * 2 : 0], ["block", dist > 150 ? 1.5 + d : 0], ["zig", d > 0.22 ? 1 + d * 2 : 0]];
  let tot = 0; wts.forEach((w) => (tot += w[1])); let r = Math.random() * tot, kind = "coins"; for (const [k, w] of wts) { r -= w; if (r <= 0) { kind = k; break; } }
  if (force) kind = force;
  if (!force && dist < 120 && kind !== "coins" && kind !== "low") kind = Math.random() < 0.5 ? "coins" : "low";
  let np = nf;
  switch (kind) {
    case "coins": coinLine(nf, z - 2, 9); if (dist - lastPickDist > 300) { spawnPick(nf, z - 22); lastPickDist = dist; } ext = 26; break;
    case "low": { const n = Math.random() < 0.4 + d * 0.3 ? 2 : 1, ls = n === 2 && d > 0.5 && Math.random() < 0.35 ? [0, 1, 2] : shuffle([0, 1, 2]).slice(0, n); ls.forEach((l) => addLow(l, z)); coinArc(pick(ls), z); const o = [0, 1, 2].filter((l) => !ls.includes(l)); if (o.length) coinLine(o[0], z + 2, 7); ext = 8; break; }
    case "gantry": { const ls = shuffle([0, 1, 2]).slice(0, Math.random() < 0.45 + d * 0.3 ? 2 : 1); ls.forEach((l) => addGantry(l, z)); for (const l of ls.slice(0, 1)) for (let i = 0; i < 6; i++) coinAt(laneX(l), 0.7, z + 7 - i * 2.4); ext = 8; break; }
    case "train": { const hc = Math.random() < 0.35 + d * 0.4 ? 2 : 1, hl = shuffle(others.slice()).slice(0, hc); let mx = 0; hl.forEach((l) => { const c = 1 + Math.floor(Math.random() * 2.6), len = c * 14; mx = Math.max(mx, len); addTrain(l, z, c, Math.floor(Math.random() * 6)); }); const rest = others.filter((l) => !hl.includes(l)); rest.forEach((l) => { if (Math.random() < 0.55) addLow(l, z - 2); }); coinLine(nf, z, Math.min(14, Math.floor(mx / 1.9)), 0.95, 1.9); ext = mx; break; }
    case "ramp": { const rl = pick(others), c = 2 + (Math.random() < 0.4 ? 1 : 0), len = c * 14; addRamp(rl, z); addTrain(rl, z - 9, c, Math.floor(Math.random() * 6)); coinLine(rl, z - 12, Math.floor((len - 4) / 2), ROOF + 0.95, 2, true); const o = others.find((l) => l !== rl); if (Math.random() < 0.7) addLow(o, z - 3); coinLine(nf, z - 4, 8); ext = 9 + len; break; }
    case "mixed": { const [a, b] = shuffle(others.slice()); addTrain(a, z, 1, Math.floor(Math.random() * 6)); Math.random() < 0.5 ? addLow(b, z - 1) : addGantry(b, z - 1); coinLine(nf, z, 8); coinArc(nf, z - 14, 5); ext = 16; break; }
    case "moving": { const m = pick(others), o = others.find((l) => l !== m), c = 1 + (Math.random() < 0.4 ? 1 : 0), vz = rnd(22, 30), T = Math.max(0.5, (P.z - z) / Math.max(12, speed)), tz = z - vz * T; addEnt({ t: "mtrain", lane: m, z: tz, len: c * 14, cars: c, li: Math.floor(Math.random() * 6), vz, top: ROOF, walk: false, horned: false, passed: false, anchor: z }); addLow(o, z); coinLine(nf, z, 10); ext = 28; break; }
    case "block": { const hc = Math.random() < 0.3 + d * 0.3 ? 2 : 1, hl = shuffle(others.slice()).slice(0, hc); hl.forEach((l) => addBlock(l, z, Math.random() < 0.5 ? 1 : 2)); coinLine(nf, z, 8); ext = 14; break; }
    case "zig": { let f = nf; for (let i = 0; i < 3; i++) { const zz = z - i * 24; [0, 1, 2].filter((l) => l !== f).forEach((l) => addTrain(l, zz, 1, (i * 2 + l) % 6)); coinLine(f, zz, 7); f = chooseFree(f); np = f; } ext = 62; break; }
  }
  prevFree = np; genZ = z - ext - Math.max(15, speed * 0.78);
}
function ensureGen() { while (genZ > P.z - 270) genRow(); }

/* ───────────── physics helpers ───────────── */
const G = 44;
function groundAt(px, pz, py) {
  let g = 0;
  for (const e of ents) {
    if (!e.walk || e.dead) continue; if (Math.abs(px - laneX(e.lane)) > 1.12) continue; if (pz > e.z || pz < e.z - e.len) continue;
    const h = e.t === "ramp" ? ROOF * (e.z - pz) / e.len : e.top, tol = e.t === "ramp" ? 0.75 : 0.4;
    if (h <= py + tol && h > g) g = h;
  }
  return g;
}
function surfH(e, pz) { return e.t === "ramp" ? ROOF * (e.z - pz) / e.len : e.top; }
function laneBlocked(nl) {
  for (const e of ents) { if (e.dead || e.lane !== nl || !(e.t === "train" || e.t === "mtrain" || e.t === "block" || e.t === "ramp")) continue; if (P.z - 0.7 > e.z || P.z + 0.9 < e.z - e.len) continue; if (P.y < surfH(e, clamp(P.z, e.z - e.len, e.z)) - 0.55) return true; }
  return false;
}

/* ───────────── actions ───────────── */
function moveLane(dir) {
  if (phase !== "run" || R.dead) return;
  const nl = P.lane + dir; if (nl < 0 || nl > 2) { shake = Math.max(shake, 0.12); sfx.swish(); camLean = -dir * 0.3; return; }
  if (laneBlocked(nl)) { sfx.bump(); shake = Math.max(shake, 0.35); stumble("side", dir); return; }
  P.prevLane = P.lane; P.lane = nl; sfx.swish(); camLean = dir * 0.5;
}
function jump() {
  if (phase !== "run" || R.dead) return;
  if (R.pw.jet > 0) return;
  if (P.grounded) { const sn = R.pw.snk > 0, h = sn ? 3.9 : 1.95; P.vy = Math.sqrt(2 * G * h); P.grounded = false; R.rollT = 0; R.jumps++; SAVE.stats.jumps++; sfx.jump(sn); burst(P.x, P.y + 0.1, P.z, 8, 0xdddddd, 1.5, 1, 0.4); }
  else R.jumpBuf = 0.14;
}
function roll() {
  if (phase !== "run" || R.dead) return; if (R.pw.jet > 0) return;
  if (P.grounded) { if (R.rollT <= 0) { R.rollT = 0.62; R.rolls++; SAVE.stats.rolls++; sfx.roll(); } }
  else { P.vy = -30; R.slam = true; }
}
function stumble(kind, dir) {
  if (R.invul > 0 || R.dead) return;
  if (R.shield) { R.shield = false; sfx.shield(); R.invul = 1.4; burst(P.x, P.y + 1, P.z, 30, 0x22d3ee, 5, 2, 0.7); return; }
  if (R.chaseT > 0) { die("caught"); return; }
  R.chaseT = 14; R.stumbleT = 0.75; R.invul = 1.6; R.speedPen = 0.5; shake = Math.max(shake, 0.5); sfx.stumble(); burst(P.x, P.y + 1, P.z, 14, 0xffaa55, 4, 2, 0.5);
  hero.play("hit", 1.2, 0.05); if (kind === "side") camLean = -(dir || 0) * 0.6;
  if (kind === "side") { P.x += (laneX(P.prevLane) - P.x) * 0.0; }
}
function crash(e) {
  if (R.invul > 0 || R.dead) return;
  if (R.shield) { R.shield = false; sfx.shield(); R.invul = 1.5; burst(P.x, P.y + 1, P.z, 40, 0x22d3ee, 6, 3, 0.8); if (e) { e.dead = true; e.obj.visible = false; burst(e.obj.position.x, 1.5, P.z - 1, 30, 0xffffff, 6, 3, 0.8); } return; }
  die(e && (e.t === "train" || e.t === "mtrain") ? "train" : "crash");
}
function die(why) {
  if (R.dead) return; R.dead = true; R.deadT = 0; R.why = why; shake = 0.9; sfx.crash(); AU.music(false); hero.play("death", 1, 0.05);
  burst(P.x, P.y + 1, P.z, 30, 0xffcc55, 6, 3, 0.8); if (R.pw.jet > 0) { R.pw.jet = 0; }
}
function pickup(e) {
  e.dead = true; e.obj.visible = false; sfx.power(); R.power++; SAVE.stats.power++; burst(P.x, P.y + 1.2, P.z, 24, PK[e.kind].col, 5, 2, 0.7);
  if (e.kind === "shield") { R.shield = true; toast("🛡 SHIELD READY"); return; }
  const u = UPS.find((x) => x.k === e.kind), dur = u.base + u.step * SAVE.up[e.kind]; R.pw[e.kind] = dur; R.pwMax[e.kind] = dur;
  toast(u.ic + " " + u.name + "!"); if (e.kind === "jet") { P.grounded = false; P.vy = 0; R.rollT = 0; sfx.power(); for (let i = 0; i < Math.floor(dur * speed / 2.6); i++) coinAt(laneX(1 + Math.round(Math.sin(i / 7) * 1.0)), 6.2, P.z - 8 - i * 2.6); }
}

/* ───────────── run update ───────────── */
const curSpeed = () => 15 + 20 * (1 - Math.exp(-dist / 2600));
function updateRun(dt) {
  const r = R;
  // timers
  r.invul = Math.max(0, r.invul - dt); r.stumbleT = Math.max(0, r.stumbleT - dt); r.comboT -= dt; if (r.comboT <= 0) r.combo = 0;
  if (r.chaseT > 0) r.chaseT -= dt; r.speedPen = Math.max(0, r.speedPen - dt * 0.35);
  for (const k in r.pw) if (r.pw[k] > 0) r.pw[k] = Math.max(0, r.pw[k] - dt);
  r.mult = r.pw.mul > 0 ? 2 : 1;
  // speed
  if (r.dead) { speed = Math.max(0, speed - 40 * dt); }
  else { const tgt = curSpeed() * (1 - r.speedPen * 0.6) * (r.stumbleT > 0 ? 0.6 : 1); speed += clamp(tgt - speed, -30 * dt, 12 * dt); }
  const mv = speed * dt;
  P.z -= mv; dist = -P.z; if (!r.dead) { r.score += mv * r.mult; }
  // lateral
  const tx = laneX(P.lane), dx = tx - P.x; P.x += clamp(dx, -23 * dt, 23 * dt);
  // vertical
  const jet = r.pw.jet > 0 && !r.dead;
  if (jet) { const ty = 6.2; P.y += (ty - P.y) * Math.min(1, 5 * dt); P.vy = 0; P.grounded = false; r.slam = false; }
  else if (!r.dead || P.y > 0.01) {
    const gh = groundAt(P.x, P.z, P.y + Math.max(0, -P.vy * dt));
    if (P.grounded) { if (gh < P.y - 0.08) { P.grounded = false; P.vy = 0; } else P.y = gh; }
    if (!P.grounded) { P.vy -= G * dt; P.y += P.vy * dt; if (P.y <= gh && P.vy <= 0) { P.y = gh; P.vy = 0; P.grounded = true; sfx.land(); burst(P.x, P.y + 0.1, P.z, 6, 0xcccccc, 1.5, 0.8, 0.35); if (r.slam) { r.slam = false; r.rollT = 0.5; sfx.roll(); } if (r.jumpBuf > 0 && !r.dead) { r.jumpBuf = 0; jump(); } } }
  }
  r.jumpBuf = Math.max(0, r.jumpBuf - dt);
  if (r.rollT > 0) r.rollT -= dt; if (r.rollT > 0 && P.grounded) r.rollSpin = (1 - r.rollT / 0.62); else r.rollSpin = 0;
  // collisions
  if (!r.dead && !jet) {
    const inTrans = Math.abs(P.x - tx) > 0.32, px0 = P.z - 0.35, px1 = P.z + 0.35, hh = r.rollT > 0 ? 0.8 : 1.75;
    for (const e of ents) {
      if (e.dead || e.t === "pick") continue; if (e.z < px0 || e.z - e.len > px1) continue;
      const hw = e.t === "low" || e.t === "gantry" ? 1.15 : 1.05; if (Math.abs(P.x - laneX(e.lane)) > hw + 0.22) continue;
      if (e.t === "low") { if (P.y < e.top - 0.08) { stumble("low"); } }
      else if (e.t === "gantry") { if (P.y + hh > 1.5 && P.y < 2.4) stumble("low"); }
      else if (e.t === "ramp") { const h = surfH(e, clamp(P.z, e.z - e.len, e.z)); if (P.y < h - 0.7) { if (inTrans) { P.lane = P.prevLane; sfx.bump(); stumble("side"); } else crash(e); } }
      else { if (P.y < e.top - 0.4) { if (inTrans) { P.lane = P.prevLane; sfx.bump(); stumble("side", 0); } else crash(e); } }
      if (r.dead) break;
    }
  }
  // pickups + coins
  const pw = r.pw.mag > 0 ? 8.5 : 0;
  for (const e of ents) if (e.t === "pick" && !e.dead && Math.abs(e.z - P.z) < 1.3 && Math.abs(laneX(e.lane) - P.x) < 1.3 && Math.abs(P.y + 0.9 - e.y) < 1.6 && !r.dead) pickup(e);
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i]; if (!c.on) continue; if (c.z > P.z + 14) { c.on = false; continue; }
    if (r.dead) continue; const dzp = c.z - P.z; if (dzp < -26) continue;
    if (pw && Math.abs(dzp) < pw) { const dxx = c.x - P.x, dyy = c.y - (P.y + 0.9), dd = Math.hypot(dxx, dyy, dzp); if (dd < pw) { const k = Math.min(1, 20 * dt / Math.max(0.5, dd)); c.x -= dxx * k; c.y -= dyy * k; c.z -= dzp * k; } }
    if (Math.abs(c.z - P.z) < 0.9 && Math.abs(c.x - P.x) < 1.0 && Math.abs(c.y - (P.y + 0.9)) < 1.2) { c.on = false; r.coins++; SAVE.stats.coins++; r.score += 5 * r.mult; r.combo++; r.comboT = 0.7; if (c.roof) { r.roofCoins++; SAVE.stats.roof++; } sfx.coin(r.combo); burst(c.x, c.y, c.z, 3, 0xffd23f, 2, 1, 0.3); SAVE.coins++; }
  }
  // entity upkeep: movement, horns, recycling
  for (let i = ents.length - 1; i >= 0; i--) {
    const e = ents[i];
    if (e.t === "mtrain") { e.z += e.vz * dt; if (!e.horned && e.z - P.z < -130) { e.horned = true; sfx.horn(); showWarn(e.lane); } if (!e.passed && e.z > P.z && Math.abs(laneX(e.lane) - P.x) < 3.6) { e.passed = true; sfx.pass(Math.abs(laneX(e.lane) - P.x) < 1.5 ? 1 : 0.6); } }
    e.obj.position.z = e.z;
    if (e.t === "pick") { e.obj.userData.face.rotation.y = Math.atan2(camera.position.x - e.obj.position.x, camera.position.z - e.obj.position.z); e.obj.position.y = e.y + Math.sin(menuT * 3 + e.z) * 0.12; }
    if (e.z - e.len > P.z + 40 || (e.t === "mtrain" && e.z - e.len > P.z + 40)) { freeObj(e.key, e.obj); ents.splice(i, 1); }
  }
  if (coins.length > 900 || (coins.length && coins[0].z > P.z + 30)) { let k = 0; while (k < coins.length && coins[k].z > P.z + 14) k++; if (k > 0) coins.splice(0, k); }
  ensureGen();
  // difficulty/theme/mission progress
  themeName = applyTheme(dist); if (dist > 70 && $("tut").style.display !== "none") $("tut").style.display = "none";
  if (!r.dead) { SAVE.stats.dist += mv; checkMissions(); }
  if (r.dead) { r.deadT += dt; if (r.deadT > 1.15 && phase === "run") showOver(); }
}
let warnT = 0;
function showWarn(lane) { $("warn").style.display = "block"; $("warn").textContent = lane === 0 ? "⚠ TRAIN ◀" : lane === 2 ? "TRAIN ▶ ⚠" : "⚠ TRAIN AHEAD"; warnT = 1.3; }

/* ───────────── missions ───────────── */
const MPOOL = [
  { id: "coins", t: (n) => `Collect ${n} coins in one run`, tg: [60, 120, 200, 320, 500], v: () => R.coins },
  { id: "dist", t: (n) => `Run ${n} m in one run`, tg: [800, 1500, 2500, 4000, 6000], v: () => dist },
  { id: "score", t: (n) => `Score ${n} points in one run`, tg: [3000, 8000, 15000, 30000, 60000], v: () => R.score },
  { id: "jumps", t: (n) => `Jump ${n} times`, tg: [20, 50, 100, 200, 400], cum: true, v: () => SAVE.stats.jumps },
  { id: "rolls", t: (n) => `Roll ${n} times`, tg: [15, 40, 80, 150, 300], cum: true, v: () => SAVE.stats.rolls },
  { id: "roof", t: (n) => `Collect ${n} coins on train roofs`, tg: [15, 40, 80, 150, 250], cum: true, v: () => SAVE.stats.roof },
  { id: "power", t: (n) => `Pick up ${n} power-ups`, tg: [3, 6, 12, 20, 35], cum: true, v: () => SAVE.stats.power },
];
function newMission(used = []) { const pool = MPOOL.filter((m) => !used.includes(m.id)), m = pick(pool.length ? pool : MPOOL), tier = Math.min(4, Math.floor(SAVE.stats.runs / 6) + Math.floor(Math.random() * 2)); const mm = { id: m.id, tg: m.tg[tier], tier, base: m.cum ? SAVE.stats[{ jumps: "jumps", rolls: "rolls", roof: "roof", power: "power" }[m.id]] : 0, done: false }; return mm; }
function ensureMissions() { while (SAVE.miss.length < 3) SAVE.miss.push(newMission(SAVE.miss.map((m) => m.id))); }
const mdef = (id) => MPOOL.find((m) => m.id === id);
function missProg(m) { const d = mdef(m.id); const v = d.v(); return clamp(d.cum ? v - m.base : v, 0, m.tg); }
function checkMissions() { if (!R) return; for (const m of SAVE.miss) if (!m.done && missProg(m) >= m.tg) { m.done = true; R.missDone.push(m); toast("🎯 MISSION COMPLETE!"); sfx.mission(); } }
const reward = (m) => 150 + 100 * m.tier;

/* ───────────── UI ───────────── */
let toastT = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); toastT = 1.6; }
function big(t) { const el = $("big"); el.textContent = t; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
function setLayer(id) { for (const l of ["menu", "hud", "over", "pauseL"]) $(l).classList.toggle("on", l === id || (id === "hud" && false)); }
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
    const b = document.createElement("button"); b.className = "btn3d sm gold" + (max || SAVE.coins < cost ? " dim" : ""); b.innerHTML = max ? "MAX" : `<span class="coinic" style="display:inline-block;width:16px;height:16px;vertical-align:-3px"></span> ${fmt(cost)}`;
    b.onclick = () => { if (max || SAVE.coins < cost) return; SAVE.coins -= cost; SAVE.up[u.k]++; sfx.buy(); save(); renderShop("up"); refreshMenu(); }; row.appendChild(b); L.appendChild(row);
  });
  else CHARS.forEach((c, i) => {
    const own = SAVE.own[i], row = document.createElement("div"); row.className = "row";
    row.innerHTML = `<div style="font-size:30px">🏃</div><div class="t">${c.name}<small>${own ? (SAVE.sel === i ? "Selected" : "Owned") : "Locked"}</small></div>`;
    const b = document.createElement("button"); b.className = "btn3d sm " + (own ? "" : "gold") + (!own && SAVE.coins < c.price ? " dim" : ""); b.textContent = own ? (SAVE.sel === i ? "✔" : "SELECT") : fmt(c.price);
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
  let h = ""; for (const k in r.pw) if (r.pw[k] > 0) { const u = UPS.find((x) => x.k === k); h += `<div class="pwi">${u.ic}<i><b style="width:${(r.pw[k] / r.pwMax[k]) * 100}%"></b></i></div>`; } if (r.shield) h += `<div class="pwi">🛡</div>`;
  if (h !== updHud.last) { $("pw").innerHTML = h; updHud.last = h; }
  $("chase").style.display = r.chaseT > 0 && !r.dead ? "block" : "none";
}
function showOver() {
  phase = "over"; const r = R; const sc = Math.floor(r.score); let nb = false;
  SAVE.stats.runs++; if (sc > SAVE.best) { SAVE.best = sc; nb = true; } let txt = "";
  SAVE.miss.forEach((m, i) => { if (m.done && !m.paid) { m.paid = true; SAVE.coins += reward(m); txt += `🎯 Mission complete +${reward(m)} coins  `; } });
  SAVE.miss = SAVE.miss.filter((m) => !m.paid); ensureMissions();
  save(); GH.score(sc);
  $("oTitle").textContent = r.why === "caught" ? "CAUGHT!" : r.why === "train" ? "TRAIN HIT!" : "CRASHED!"; $("oScore").textContent = fmt(sc); $("oCoins").textContent = fmt(r.coins); $("oDist").textContent = fmt(dist); $("oBest").textContent = fmt(SAVE.best);
  $("oNew").style.display = nb ? "block" : "none"; $("oMiss").textContent = txt;
  const cost = 50 * Math.pow(2, r.revives); $("rcost").textContent = `${cost} coins`; $("revive").style.display = SAVE.coins >= cost && r.revives < 3 && r.why !== "x" ? "" : "none"; $("revive").dataset.cost = cost;
  setLayer("over"); $("tut").style.display = "none";
}
$("revive").onclick = () => {
  const cost = +$("revive").dataset.cost; if (SAVE.coins < cost) return; SAVE.coins -= cost; save(); sfx.revive(); R.revives++; R.dead = false; R.deadT = 0; R.invul = 3; R.chaseT = 0; R.speedPen = 0.4;
  for (let i = ents.length - 1; i >= 0; i--) { const e = ents[i]; if (e.z > P.z - 90 && e.z - e.len < P.z + 25 || e.t === "mtrain") { freeObj(e.key, e.obj); ents.splice(i, 1); } }
  P.y = 0; P.vy = 0; P.grounded = true; P.lane = 1; R.pw.jet = 0; speed = 8; hero.name = ""; hero.play("run", 1.2, 0.1); setLayer("hud"); phase = "run"; AU.music(true);
  genZ = Math.min(genZ, P.z - 70); big("GO!"); sfx.count(true);
};
$("again").onclick = () => { sfx.click(); startRun(); };
$("home").onclick = () => { sfx.click(); goMenu(); };
$("bPause").onclick = () => pause(true);
$("resume").onclick = () => pause(false);
$("pHome").onclick = () => { $("pauseL").classList.remove("on"); R.why = "x"; AU.music(false); goMenu(); };
function pause(on) { if (phase === "run" && on) { phase = "pause"; setLayer("pauseL"); $("hud").classList.add("on"); AU.music(false); } else if (phase === "pause" && !on) { phase = "run"; setLayer("hud"); AU.music(true); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });

/* menu handlers */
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

/* ───────────── hero / menu / flow ───────────── */
function buildHero() {
  if (hero) { scene.remove(hero.root); }
  hero = makeRunner(CHARS[SAVE.sel].key); hero.root.rotation.y = 0.35; scene.add(hero.root); hero.play("idle", 1);
  if (!heroBlob) { heroBlob = makeBlob(1.8); scene.add(heroBlob); }
  if (!jetMesh) {
    jetMesh = new THREE.Group(); const m = W.bendify(new THREE.MeshStandardMaterial({ color: 0x59606b, metalness: 0.6, roughness: 0.4 }));
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.55, 10), m); c.position.set(sx * 0.14, 0, 0); jetMesh.add(c); const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 8), W.bendify(new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false }))); f.rotation.x = Math.PI; f.position.set(sx * 0.14, -0.6, 0); f.name = "flame"; jetMesh.add(f); }
    shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), W.bendify(new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    magMesh = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 8, 32), W.bendify(new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    for (const o of [jetMesh, shieldMesh, magMesh]) { o.visible = false; o.frustumCulled = false; }
  }
  hero.piv.add(jetMesh); jetMesh.position.set(0, 0.35, 0.3); hero.piv.add(shieldMesh); shieldMesh.position.set(0, 0.0, 0); hero.piv.add(magMesh); magMesh.position.set(0, 0.0, 0); magMesh.rotation.x = Math.PI / 2;
  hero.root.position.set(0, 0, P.z);
}
function buildChaser() {
  if (chaser) scene.remove(chaser.root);
  const k = CHARS.find((c, i) => i !== SAVE.sel).key; chaser = makeRunner(k, new THREE.Color(1, 0.38, 0.38)); chaser.root.rotation.y = Math.PI; chaser.root.visible = false; scene.add(chaser.root); chaser.play("run", 1);
  if (!chaseBlob) { chaseBlob = makeBlob(1.8); scene.add(chaseBlob); } chaseBlob.visible = false;
}
function goMenu() {
  phase = "menu"; R = null; clearEnts(); coins.length = 0; ents.length = 0; for (const p of parts) p.life = 0;
  P.x = 0; P.y = 0; P.z = 0; P.lane = 1; P.vy = 0; P.grounded = true; speed = 0; dist = 0; genZ = -70; prevFree = 1;
  resetTiles(P.z, 0); applyTheme(0); buildHero(); buildChaser(); chaser.root.visible = false;
  setLayer("menu"); refreshMenu(); AU.music(false); $("hud").classList.remove("on"); ensureMissions();
}
function startRun() {
  startRunState(); clearEnts(); coins.length = 0; ents.length = 0; for (const p of parts) p.life = 0;
  P.x = 0; P.y = 0; P.z = 0; P.lane = 1; P.prevLane = 1; P.vy = 0; P.grounded = true; speed = 0; dist = 0; genZ = -70; prevFree = 1; lastPickDist = 0;
  resetTiles(P.z, 0); hero.root.rotation.y = Math.PI; hero.play("run", 1.0); chaser.root.visible = false;
  genRow(); ensureGen(); phase = "count"; countT = 0; setLayer("hud"); $("tut").style.display = SAVE.tut < 3 ? "block" : "none"; SAVE.tut++; $("warn").style.display = "none";
  AU.unlock(); AU.music(true); sfx.count(false); big("GO!"); updHud.last = ""; save(); ensureMissions();
}
input({ left: () => moveLane(-1), right: () => moveLane(1), up: jump, down: roll, tap: () => {} }, () => phase === "run");
addEventListener("keydown", (e) => { if (e.key === "p" || e.key === "Escape") { if (phase === "run") pause(true); else if (phase === "pause") pause(false); } });
addEventListener("pointerdown", () => AU.unlock(), { once: true });

/* ───────────── per-frame ───────────── */
const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(); let camInit = false;
function updateCamera(dt, t) {
  const asp = camera.aspect, vf = 58, base = asp < 0.8 ? vf + (0.8 - asp) * 42 : vf;
  const hfT = Math.tan(THREE.MathUtils.degToRad(base) / 2) * asp, land = asp > 1, cd = clamp(4.3 / hfT, land ? 9.5 : 7.2, 14);
  if (phase === "menu") {
    const k = 1 - Math.exp(-4 * dt), mx = asp < 0.8 ? 0.0 : 1.4;
    camPos.set(lerp(camPos.x, 2.1 + mx, k), lerp(camPos.y, 1.55, k), lerp(camPos.z, P.z + (asp < 0.8 ? 6.8 : 5.4), k)); camTarget.set(asp < 0.8 ? -0.2 : -1.5, 1.05, P.z - 3);
    camera.position.copy(camPos); camera.lookAt(camTarget); camera.fov = base - 8; camera.updateProjectionMatrix(); camera.rotation.z = 0; return;
  }
  const ht = (land ? 2.8 : 1.9) + cd * 0.27, tx = P.x * 0.6, ty = ht + P.y * 0.55, tz = P.z + cd;
  if (!camInit) { camPos.set(camPos.x, camPos.y, camPos.z); camInit = true; }
  const k = 1 - Math.exp(-(phase === "count" ? 3.5 : 9) * dt);
  camPos.set(lerp(camPos.x, tx, k), lerp(camPos.y, ty, k), tz);
  if (phase === "count" || true) camPos.z = lerp(camPos.z, tz, phase === "count" ? k : 1);
  camera.position.copy(camPos); camera.position.x += rnd(-1, 1) * shake * 0.35; camera.position.y += rnd(-1, 1) * shake * 0.3;
  camTarget.set(P.x * 0.35, 1.2 + P.y * 0.5, P.z - 15); camera.lookAt(camTarget);
  camLean = lerp(camLean, 0, 1 - Math.exp(-6 * dt)); camera.rotation.z += -camLean * 0.04 + (P.x - laneX(P.lane)) * 0.01;
  const nf = base + (speed - 12) * 0.22 + (R && R.pw.jet > 0 ? 4 : 0); if (Math.abs(camera.fov - nf) > 0.05) { camera.fov = lerp(camera.fov, nf, 1 - Math.exp(-4 * dt)); camera.updateProjectionMatrix(); }
}
let lastDist = 0;
S.onFrame((dt, t) => {
  menuT += dt; toastT -= dt; if (toastT < 0) $("toast").classList.remove("on"); if (warnT > 0) { warnT -= dt; if (warnT <= 0) $("warn").style.display = "none"; }
  if (phase === "load") return;
  AU.musicTick(); shake = Math.max(0, shake - dt * 1.8);
  if (phase === "menu") {
    hero.mixer.update(dt); hero.root.rotation.y = 0.5 + Math.sin(menuT * 0.6) * 0.18; hero.root.position.set(0, 0, P.z); P.z = 0;
    if (Math.floor(menuT) % 9 === 4 && hero.name === "idle" && !hero._w) { hero._w = true; hero.play("wave", 1, 0.2); setTimeout(() => { hero._w = false; hero.play("idle", 1, 0.2); }, 2200); }
    heroBlob.position.set(0, 0.03, P.z); heroBlob.scale.setScalar(1);
    chaseBlob && (chaseBlob.visible = false);
    skyline.group.position.set(camera.position.x, 0, camera.position.z); sky.mesh.position.copy(camera.position); stars.position.copy(camera.position);
    updateParts(dt); updateCamera(dt, t); AU.update(dt, 0, false, false, false); return;
  }
  if (phase === "pause") { return; }
  if (phase === "count") {
    countT += dt; hero.mixer.update(dt); updateCamera(dt, t); hero.root.position.set(P.x, 0, P.z); heroBlob.position.set(P.x, 0.03, P.z);
    if (countT > 0.9) { phase = "run"; speed = 10; hero.play("run", 1); }
    skyline.group.position.set(camera.position.x, 0, camera.position.z); sky.mesh.position.copy(camera.position); stars.position.copy(camera.position); return;
  }
  if (phase === "run" || phase === "over") {
    if (phase === "run") updateRun(dt); else { speed = Math.max(0, speed - 40 * dt); }
    const r = R;
    // hero visuals
    hero.root.position.set(P.x, P.y, P.z);
    const air = !P.grounded, jet = r.pw.jet > 0 && !r.dead;
    if (!r.dead) {
      if (r.stumbleT > 0) hero.play("hit", 1.2, 0.05); else if (jet) hero.play("jump", 1, 0.2); else if (air) hero.play("jump", 1, 0.12); else hero.play("run", 0.8 + speed / 26, 0.1);
      if (r.stumbleT <= 0 && hero.name === "hit") hero.play("run", 1, 0.1);
    }
    hero.mixer.update(dt);
    hero.piv.rotation.x = r.rollT > 0 && P.grounded ? -r.rollSpin * Math.PI * 2 : (jet ? -0.5 : 0);
    hero.piv.position.y = r.rollT > 0 && P.grounded ? 0.55 : 0.9; hero.model.position.y = -hero.piv.position.y;
    hero.root.rotation.y = Math.PI + (P.x - laneX(P.lane)) * -0.12;
    hero.root.visible = !(r.invul > 0 && !r.dead && Math.floor(menuT * 16) % 2 === 0 && !r.shield);
    jetMesh.visible = jet; shieldMesh.visible = r.shield; magMesh.visible = r.pw.mag > 0 && !r.dead; if (jet) { jetMesh.children.forEach((c) => { if (c.name === "flame") c.scale.set(1, 0.6 + Math.random() * 0.8, 1); }); if (Math.random() < 0.7) burst(P.x + rnd(-0.2, 0.2), P.y + 0.3, P.z + 0.5, 1, 0xffa030, 1, -1, 0.4); }
    if (shieldMesh.visible) shieldMesh.scale.setScalar(1 + Math.sin(menuT * 6) * 0.03); if (magMesh.visible) { magMesh.rotation.z += dt * 4; magMesh.scale.setScalar(1 + Math.sin(menuT * 5) * 0.08); }
    heroBlob.position.set(P.x, 0.03 + groundAt(P.x, P.z, P.y + 0.5) + 0.01, P.z); heroBlob.scale.setScalar(clamp(1 - (P.y - groundAt(P.x, P.z, P.y + 0.5)) * 0.12, 0.35, 1));
    // chaser
    if (r.chaseT > 0 || (r.dead && r.why === "caught")) {
      chaser.root.visible = true; chaseBlob.visible = true; const gap = r.dead && r.why === "caught" ? 0.9 : 3.4 - clamp((14 - r.chaseT) * 0.0, 0, 1) + Math.sin(menuT * 5) * 0.2;
      chaser.root.position.set(lerp(chaser.root.position.x, P.x, 1 - Math.exp(-8 * dt)), 0, P.z + gap); chaser.play(r.dead ? "idle" : "run", 0.8 + speed / 24); chaser.mixer.update(dt);
      chaseBlob.position.set(chaser.root.position.x, 0.04, chaser.root.position.z);
    } else { chaser.root.visible = false; chaseBlob.visible = false; }
    // coins draw
    let n = 0; const m4 = _m4, q = _q, sc = _v3, spin = menuT * 4;
    for (const c of coins) { if (!c.on) continue; const dz = c.z - P.z; if (dz > 8 || dz < -270) continue; _e.set(0, spin + c.z * 0.5, 0); q.setFromEuler(_e); sc.set(1, 1, 1); m4.compose(_p.set(c.x, c.y, c.z), q, sc); coinMesh.setMatrixAt(n++, m4); if (n >= COIN_MAX) break; }
    coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
    updateParts(dt); updateTiles(P.z, dist);
    skyline.group.position.set(camera.position.x, 0, camera.position.z); sky.mesh.position.copy(camera.position); stars.position.copy(camera.position);
    updateCamera(dt, t);
    if (phase === "run") { updHud(); AU.update(dt, speed, true, jet, !P.grounded); }
    else AU.update(dt, 0, false, false, false);
    saveT += dt; if (saveT > 20) { saveT = 0; save(); }
  }
});
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v3 = new THREE.Vector3(), _e = new THREE.Euler(), _p = new THREE.Vector3();

/* ───────────── boot ───────────── */
async function boot() {
  const saved = await new Promise((res) => GH.load(res));
  if (saved && typeof saved === "object") { SAVE = Object.assign(SAVE, saved); SAVE.up = Object.assign({ mag: 0, jet: 0, snk: 0, mul: 0 }, saved.up); SAVE.stats = Object.assign({ runs: 0, coins: 0, dist: 0, jumps: 0, rolls: 0, power: 0, roof: 0 }, saved.stats); SAVE.own = (saved.own || [1, 0, 0, 0]).slice(0, 4); }
  AU.setMuted(!SAVE.snd); applyQ();
  try { await loadAll(); } catch (e) { $("ltxt").textContent = "Failed to load assets — check your connection and reload."; throw e; }
  W.initPosters();
  { const probe = A.char.Matt.scene.clone(true); probe.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(probe, true); CS = 1.78 / Math.max(0.5, bb.max.y - bb.min.y); }
  $("ltxt").textContent = "LAYING TRACKS…"; await new Promise((r) => setTimeout(r, 30));
  initTiles(); $("lbar").firstElementChild.style.width = "96%";
  camPos.set(2.1, 1.55, 5.4); goMenu();
  $("lbar").firstElementChild.style.width = "100%"; setTimeout(() => $("load").classList.add("off"), 150); $("load").classList.remove("on");
  GH.ready();
}
boot();
window.__ms = { get phase() { return phase; }, get R() { return R; }, P, ents, coins, get speed() { return speed; }, set speed(v) { speed = v; }, get dist() { return dist; }, startRun, goMenu, jump, roll, moveLane, die, camera, scene, THREE, tiles, W, genRow, gen: (k) => { genZ = P.z - 40; genRow(k); }, jumpTo(z, k) { P.z = z; dist = -z; clearEnts(); coins.length = 0; genZ = z - 70; if (k) forceKind = k; resetTiles(z, -z); }, pickup: (k) => pickup({ kind: k, obj: { visible: true } }), renderer, get hero() { return hero; }, SAVE, set dist(v) { dist = v; }, pause };
