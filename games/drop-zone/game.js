/* Drop Zone — solo battle royale vs AI bots. Original game code.
   3D models: Quaternius "Zombie Apocalypse Kit" (CC0). three.js (MIT). All audio is synthesized (sfx.js). */
import { createStage, THREE, glowTexture, makeBurst } from "../_shared/gh3d.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { SFX } from "../_shared/sfx.js";
import { buildWorld, ISLAND_R } from "./world.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer:coarse)").matches;
document.body.classList.add(touch ? "touch" : "desk");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const pick = (a) => a[(Math.random() * a.length) | 0];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const fmtT = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

/* ───────────── save data & settings ───────────── */
const SAVE = { best: 99, wins: 0, kills: 0, games: 0, skin: "Matt", q: touch ? "med" : "high", sens: 1 };
const QS = { low: { veg: 0.45, shadow: 0, dpr: 1 }, med: { veg: 0.7, shadow: 1024, dpr: 1.25 }, high: { veg: 1, shadow: 2048, dpr: 2 } };
const SKINS = { Matt: "RANGER", Sam: "SCOUT", Lis: "VIPER", Shaun: "ROOKIE" };
const WEAP = {
  pistol: { name: "P-9 PISTOL", dmg: 24, rate: 0.17, mag: 15, spread: 0.012, range: 95, reload: 1.5, ammo: "light", pellets: 1, auto: true, rank: 1, col: 0xffffff },
  smg: { name: "VECTOR SMG", dmg: 17, rate: 0.075, mag: 30, spread: 0.03, range: 75, reload: 1.8, ammo: "light", pellets: 1, auto: true, rank: 2, col: 0x4ade80 },
  shotgun: { name: "BREAKER SHOTGUN", dmg: 13, rate: 0.85, mag: 6, spread: 0.065, range: 40, reload: 2.6, ammo: "shell", pellets: 8, auto: true, rank: 3, col: 0x38bdf8 },
  rifle: { name: "AR-7 RIFLE", dmg: 30, rate: 0.105, mag: 30, spread: 0.017, range: 150, reload: 2.2, ammo: "heavy", pellets: 1, auto: true, rank: 4, col: 0xc084fc }
};
const WFILE = { pistol: "Pistol", smg: "SMG", shotgun: "Shotgun", rifle: "Rifle" };
const AMMO_COL = { light: 0xe6b84a, heavy: 0xd9573a, shell: 0xd13a3a };
const NAMES = ["Viper", "Nova", "Rogue", "Blaze", "Shadow", "Ghost", "Falcon", "Raven", "Titan", "Cobra", "Ace", "Zero", "Storm", "Wolf", "Hunter", "Dagger", "Echo", "Frost", "Pixel", "Rocket", "Mamba", "Jinx", "Onyx", "Tango", "Havoc", "Reaper", "Axel", "Bolt", "Cipher", "Drift", "Ember", "Fang", "Gizmo", "Halo", "Ivy", "Jolt", "Kilo", "Lynx", "Maverick", "Ninja", "Orbit", "Phantom", "Quartz", "Rex", "Sable", "Talon", "Umbra", "Vortex", "Wraith", "Xeno", "Yeti", "Zephyr", "Bandit", "Comet", "Dusk", "Flint", "Gunner", "Hawk", "Iron", "Joker", "Knight", "Lotus", "Mystic", "Nitro", "Omen", "Pharaoh"];
const TOTAL = 51, NBOTS = TOTAL - 1;
const PROFILES = [
  { id: "pro", w: 7, skill: 1.5, aimMul: 0.7, react: [0.2, 0.45], strafe: 1, pref: 1, heal: 62, healP: 1, speed: 1.06, burst: 1, memory: 7, lv: [45, 70], col: "#ffd23f", noise: 6 },
  { id: "vet", w: 15, skill: 1.2, aimMul: 0.85, react: [0.3, 0.65], strafe: 1, pref: 1, heal: 55, healP: 1, speed: 1.02, burst: 1, memory: 6, lv: [28, 45], col: "#7dd3fc", noise: 12 },
  { id: "reg", w: 30, skill: 0.9, aimMul: 1, react: [0.45, 0.95], strafe: 0.7, pref: 1, heal: 50, healP: 0.8, speed: 1, burst: 1, memory: 5, lv: [12, 28], col: "#ffffff", noise: 20 },
  { id: "noob", w: 25, skill: 0.55, aimMul: 1.9, react: [0.9, 1.8], strafe: 0.15, pref: 0.8, heal: 28, healP: 0.4, speed: 0.94, burst: 1.8, memory: 2.5, lv: [1, 10], col: "#b8b8b8", noise: 40, flee: true },
  { id: "rusher", w: 9, skill: 1, aimMul: 1, react: [0.3, 0.6], strafe: 0.9, pref: 0.35, heal: 40, healP: 0.7, speed: 1.12, burst: 1.2, memory: 6, lv: [20, 40], col: "#fb923c", noise: 15 },
  { id: "camper", w: 7, skill: 1.1, aimMul: 0.9, react: [0.25, 0.6], strafe: 0.3, pref: 1.2, heal: 55, healP: 1, speed: 0.97, burst: 1, memory: 8, lv: [25, 45], col: "#86efac", noise: 10, camp: true },
  { id: "sniper", w: 7, skill: 1.35, aimMul: 0.75, react: [0.4, 0.8], strafe: 0.4, pref: 2, heal: 55, healP: 1, speed: 0.98, burst: 0.8, memory: 7, lv: [35, 60], col: "#c084fc", noise: 10 }
];
function pickProfile() { let t = PROFILES.reduce((a, p) => a + p.w, 0), r = Math.random() * t; for (const p of PROFILES) { r -= p.w; if (r <= 0) return p; } return PROFILES[2]; }

/* ───────────── stage ───────────── */
let Q = QS[SAVE.q];
const S = createStage({ background: 0xcfe4f4, fog: [0xcfe4f4, 95, 400], fov: 62, near: 0.1, far: 900, maxDpr: 2 });
if (!S) throw new Error("no webgl");
const { scene, camera, renderer } = S;
scene.add(camera);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x7a7255, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6); sun.position.set(60, 90, 35); scene.add(sun, sun.target);
function applyQuality() {
  Q = QS[SAVE.q];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.dpr));
  renderer.shadowMap.enabled = Q.shadow > 0;
  sun.castShadow = Q.shadow > 0;
  if (Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); const c = sun.shadow.camera; c.left = -48; c.right = 48; c.top = 48; c.bottom = -48; c.near = 5; c.far = 220; c.updateProjectionMatrix(); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  dispatchEvent(new Event("resize"));
}
applyQuality();

/* ───────────── asset loading ───────────── */
const A = { char: {}, wpn: {}, env: {}, veh: {} };
const loader = new GLTFLoader();
const LIST = [
  ["env", "Chest_Special"], ["char", "Matt"], ["char", "Sam"], ["char", "Lis"], ["char", "Shaun"],
  ["wpn", "Pistol"], ["wpn", "SMG"], ["wpn", "Shotgun"], ["wpn", "Rifle"],
  ...["Barrel", "Chest", "CinderBlock", "Container_Green", "Container_Red", "FireHydrant", "Pallet", "Pipes", "PlasticBarrier", "StreetLights", "TrafficCone_1", "TrafficLight_1", "TrashBag_1", "TrashBag_2", "WaterTower", "Wheels_Stack"].map((n) => ["env", n]),
  ...["Vehicle_Pickup", "Vehicle_Sports", "Vehicle_Truck", "Vehicle_Pickup_Armored"].map((n) => ["veh", n])
];
async function loadAll() {
  let done = 0; const total = LIST.length; let next = 0;
  const upd = () => { const p = Math.round(done / total * 100); $("lfill").style.width = p + "%"; $("ltxt").textContent = "LOADING ASSETS " + p + "%"; };
  const worker = async () => { while (next < total) { const [g, n] = LIST[next++]; A[g][n] = await loader.loadAsync(`assets/${g}/${n}.gltf`); done++; upd(); } };
  await Promise.all([worker(), worker(), worker(), worker(), worker()]);
}

/* ───────────── globals ───────────── */
let W = null;               // world
let phase = "loading";      // loading | menu | plane | play | dead | over
let paused = false, matchT = 0;
const actors = [], bots = [], items = [];
let player = null;
const burst = makeBurst(scene, 300);
const flashTex = glowTexture("#ffcf6a");
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
let CS = 1; // character scale
const wInfo = {};
const noiseEvents = []; // {x,z,t}

/* ───────────── characters ───────────── */
function makeChar(skin) {
  const src = A.char[skin], model = SkeletonUtils.clone(src.scene); let hand = null;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.name === "Knife" || o.name.startsWith("WoodenBat")) o.visible = false; }
    if (o.isBone && o.name === "Middle1L") hand = o;
  });
  model.scale.setScalar(CS);
  const g = new THREE.Group(); g.add(model);
  const mixer = new THREE.AnimationMixer(model), acts = {};
  const nm = { idle: "Idle_Gun", walk: "Walk_Gun", run: "Run_Gun", death: "Death", jump: "Jump_Idle", crouch: "Duck", hit: "HitReact" };
  for (const k in nm) { const c = src.animations.find((a) => a.name === nm[k]); if (c) acts[k] = mixer.clipAction(c); }
  acts.death.setLoop(THREE.LoopOnce, 1); acts.death.clampWhenFinished = true;
  return { g, model, hand, mixer, acts };
}
function setAnim(a, name, ts = 1, fade = 0.2) {
  if (a.anim === name) { if (a.cur) a.cur.timeScale = ts; return; }
  const n = a.acts[name]; if (!n) return;
  n.reset().fadeIn(fade).play(); n.timeScale = ts; if (a.cur) a.cur.fadeOut(fade); a.cur = n; a.anim = name;
}
const HOLD_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, Math.PI / 2));
const wMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.5, metalness: 0.6 });
function setWeaponModel(a) {
  if (a.wm) { a.hand.remove(a.wm); a.wm = null; }
  const w = a.weapons[a.cur2]; if (!w || !a.hand) return;
  const m = A.wpn[WFILE[w.type]].scene.clone(true);
  m.position.set(0.03575, 0.04549, -0.04505); m.quaternion.set(0.4333, 0.5569, 0.4398, 0.5556).premultiply(HOLD_Q);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  a.hand.add(m); a.wm = m;
}
function muzzlePos(a, out) {
  if (a.wm) { const L = wInfo[a.weapons[a.cur2].type]; a.wm.updateWorldMatrix(true, false); out.set(0, L.y, L.z).applyMatrix4(a.wm.matrixWorld); }
  else out.set(a.x, a.y + 1.3, a.z);
  return out;
}

class Actor {
  constructor(name, skin, isPlayer) {
    this.name = name; this.isPlayer = isPlayer; this.skin = skin;
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.grounded = true;
    this.hp = 100; this.armor = 0; this.dead = false; this.kills = 0; this.dmgDealt = 0;
    this.weapons = [null, null]; this.cur2 = 0; this.ammo = { light: 0, heavy: 0, shell: 0 }; this.kit = 0; this.band = 0;
    this.cool = 0; this.reloadT = 0; this.reloading = null; this.lastFire = -9; this.crouch = false; this.state = "plane"; this.healT = 0; this.healKind = null;
    this.stepD = 0; this.r = 0.36; this.chute = false; this.lastHit = -9;
    Object.assign(this, makeChar(skin)); this.model.rotation.y = 0; scene.add(this.g);
    this.g.visible = false;
    this.chuteM = null;
  }
  get w() { return this.weapons[this.cur2]; }
  get eyeY() { return this.y + (this.crouch ? 1.15 : 1.5); }
}

/* ───────────── items ───────────── */
const itemMats = {}; const IM = (c) => itemMats[c] || (itemMats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.1 }));
const beamGeo = new THREE.CylinderGeometry(0.2, 0.2, 4.5, 8, 1, true); beamGeo.translate(0, 2.25, 0);
const beams = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 600);
beams.frustumCulled = false; beams.count = 0; scene.add(beams);
const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
function itemInfo(it) {
  switch (it.t) {
    case "weapon": return { label: WEAP[it.w].name, col: WEAP[it.w].col };
    case "ammo": return { label: it.k.toUpperCase() + " AMMO +" + it.n, col: AMMO_COL[it.k] };
    case "kit": return { label: "MEDKIT", col: 0xff4d4d };
    case "band": return { label: "BANDAGE", col: 0xffffff };
    default: return { label: "BODY ARMOR", col: 0x38bdf8 };
  }
}
function itemMesh(it) {
  const g = new THREE.Group();
  if (it.t === "weapon") { const m = A.wpn[WFILE[it.w]].scene.clone(true); m.scale.setScalar(1.15); m.rotation.set(0, 0, 0); g.add(m); }
  else if (it.t === "ammo") { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.28), IM(AMMO_COL[it.k])); b.position.y = 0.11; const s = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.3), IM(0x333333)); s.position.y = 0.1; g.add(b, s); }
  else if (it.t === "kit") { const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.32), IM(0xf4f4f4)); b.position.y = 0.13; const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.27, 0.07), IM(0xe02020)), c2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.27, 0.28), IM(0xe02020)); c1.position.y = c2.position.y = 0.13; g.add(b, c1, c2); }
  else if (it.t === "band") { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), IM(0xf0f0f0)); b.position.y = 0.08; const s = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 12), IM(0xe02020)); s.position.y = 0.08; g.add(b, s); }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.2), IM(0x2d6aa6)); b.position.y = 0.3; const s = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.22), IM(0x1c4a78)); s.position.y = 0.46; g.add(b, s); }
  return g;
}
function spawnItem(it, x, z) {
  it.x = x; it.z = z; it.alive = true; const info = itemInfo(it); it.col = info.col; it.label = info.label;
  it.mesh = itemMesh(it); it.mesh.position.set(x, it.t === "weapon" ? 0.55 : 0.12, z); it.mesh.visible = false; scene.add(it.mesh);
  it.bi = beams.count++; V.set(x, 0, z); beams.setMatrixAt(it.bi, new THREE.Matrix4().makeTranslation(x, 0, z)); beams.setColorAt(it.bi, new THREE.Color(info.col));
  beams.instanceMatrix.needsUpdate = true; if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
  items.push(it); return it;
}
function removeItem(it) {
  it.alive = false; scene.remove(it.mesh); beams.setMatrixAt(it.bi, zeroM); beams.instanceMatrix.needsUpdate = true;
}
function clearItems() { for (const it of items) if (it.alive) scene.remove(it.mesh); items.length = 0; beams.count = 0; }
function rollItem(tier) {
  const r = Math.random(); let it;
  const wpn = (w) => ({ t: "weapon", w, mag: WEAP[w].mag });
  const wTable = tier >= 3 ? [["pistol", 0.05], ["smg", 0.25], ["shotgun", 0.25], ["rifle", 0.45]] : tier === 2 ? [["pistol", 0.15], ["smg", 0.3], ["shotgun", 0.25], ["rifle", 0.3]] : [["pistol", 0.4], ["smg", 0.2], ["shotgun", 0.28], ["rifle", 0.12]];
  const pw = tier >= 3 ? 0.5 : tier === 2 ? 0.38 : 0.24, pa = 0.3, pk = tier >= 2 ? 0.1 : 0.08, pb = 0.14, pv = tier >= 3 ? 0.13 : tier === 2 ? 0.1 : 0.04;
  if (r < pw) { let q = Math.random(), w = "pistol"; for (const [n, p] of wTable) { if (q < p) { w = n; break; } q -= p; } return wpn(w); }
  if (r < pw + pa) { const k = pick(["light", "light", "heavy", "heavy", "shell"]); return { t: "ammo", k, n: k === "shell" ? 8 : 30 }; }
  if (r < pw + pa + pk) return { t: "kit" };
  if (r < pw + pa + pk + pb) return { t: "band" };
  if (r < pw + pa + pk + pb + pv) return { t: "vest" };
  const k = pick(["light", "heavy", "shell"]); return { t: "ammo", k, n: k === "shell" ? 8 : 30 };
}
function freeSpot(x, z) { if (W.buildingAt(x, z)) return false; return !W.blockedAt(x, z, 0.7); }
function populateLoot() {
  clearItems();
  const rich = new Set(); const bl = W.buildings.slice().sort(() => Math.random() - 0.5); for (let i = 0; i < 7; i++) rich.add(bl[i].id);   // a different set of "hot" buildings every match
  const spots = W.spots.slice().sort(() => Math.random() - 0.5), base = 0.38 + Math.random() * 0.1;
  for (const s of spots) {
    const p = rich.has(s.b) ? 0.92 : base; if (Math.random() > p) continue;
    let tier = s.tier + (rich.has(s.b) ? 1 : 0) + (Math.random() < 0.12 ? 1 : 0); tier = Math.min(3, tier);
    let x = s.x + rnd(-0.35, 0.35), z = s.z + rnd(-0.35, 0.35); if (W.blockedAt(x, z, 0.3)) { x = s.x; z = s.z; }
    const it = rollItem(tier); spawnItem(it, x, z);
    if (it.t === "weapon" && Math.random() < 0.55) { const k = WEAP[it.w].ammo; spawnItem({ t: "ammo", k, n: k === "shell" ? 8 : 30 }, x + rnd(-0.9, 0.9), z + rnd(-0.9, 0.9)); }
  }
  for (let i = 0, n = 0; i < 2000 && n < 150; i++) { // outdoor loot at random places
    const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * (ISLAND_R - 25), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!freeSpot(x, z)) continue; spawnItem(rollItem(Math.random() < 0.15 ? 2 : 1), x, z); n++;
  }
}
function dropItemAt(it, x, z) { spawnItem(it, x + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6)); }
const wrank = (w) => (w ? WEAP[w.type].rank : 0);
function giveWeapon(a, type, mag) {
  const w = { type, mag: mag ?? WEAP[type].mag };
  let slot = a.weapons[0] ? (a.weapons[1] ? -1 : 1) : 0;
  if (slot < 0) { slot = a.cur2; const old = a.weapons[slot]; if (old) dropItemAt({ t: "weapon", w: old.type, mag: old.mag }, a.x, a.z); }
  a.weapons[slot] = w; a.cur2 = slot; a.reloading = null; a.reloadT = 0; setWeaponModel(a); return w;
}
function applyItem(a, it) {
  if (it.t === "ammo") { a.ammo[it.k] = Math.min(a.ammo[it.k] + it.n, 240); return true; }
  if (it.t === "kit") { if (a.kit >= 4) return false; a.kit++; return true; }
  if (it.t === "band") { if (a.band >= 8) return false; a.band++; return true; }
  if (it.t === "vest") { if (a.armor >= 100) return false; a.armor = 100; return true; }
  return false;
}

/* ───────────── combat ───────────── */
const tracers = [], flashes = [];
const trMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const trGeo = new THREE.BoxGeometry(0.025, 0.025, 1); trGeo.translate(0, 0, 0.5);
for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(trGeo, trMat); m.visible = false; m.frustumCulled = false; scene.add(m); tracers.push({ m, t: 0 }); }
const flashMat = new THREE.SpriteMaterial({ map: flashTex, color: 0xffd080, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(flashMat); s.visible = false; s.scale.set(0.8, 0.8, 1); scene.add(s); flashes.push({ s, t: 0 }); }
function tracer(a, b) {
  const t = tracers.find((q) => q.t <= 0) || tracers[0]; t.t = 0.07; const m = t.m; m.visible = true; m.position.copy(a);
  m.scale.set(1, 1, Math.max(0.1, a.distanceTo(b) - 0.2)); m.lookAt(b);
}
function flash(p) { const f = flashes.find((q) => q.t <= 0) || flashes[0]; f.t = 0.05; f.s.visible = true; f.s.position.copy(p); f.s.material.rotation = Math.random() * 6; }

function rayCyl(ox, oy, oz, dx, dy, dz, cx, cz, r, y0, y1, maxT) {
  const a = dx * dx + dz * dz; if (a < 1e-9) return -1; const px = ox - cx, pz = oz - cz, b = px * dx + pz * dz, c = px * px + pz * pz - r * r; const disc = b * b - a * c; if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a; if (t < 0 || t > maxT) return -1; const y = oy + dy * t; return y >= y0 && y <= y1 ? t : -1;
}
function raySph(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, maxT) {
  const px = ox - cx, py = oy - cy, pz = oz - cz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - r * r, disc = b * b - c; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return t >= 0 && t <= maxT ? t : -1;
}
function castAll(shooter, ox, oy, oz, dx, dy, dz, maxT) {
  const wh = W.ray(ox, oy, oz, dx, dy, dz, maxT); let best = wh ? { t: wh.t, kind: wh.kind, actor: null, head: false } : { t: maxT, kind: null, actor: null, head: false };
  for (const t of actors) {
    if (t === shooter || t.dead || t.state === "plane" || t.state === "fall" || t.state === "chute" || t.state === "car") continue;
    const ddx = t.x - ox, ddz = t.z - oz; if (ddx * ddx + ddz * ddz > (best.t + 2) * (best.t + 2)) continue;
    const hy = t.y + (t.crouch ? 1.28 : 1.6), hh = raySph(ox, oy, oz, dx, dy, dz, t.x, hy, t.z, 0.21, best.t);
    if (hh >= 0 && hh < best.t) { best = { t: hh, kind: "flesh", actor: t, head: true }; continue; }
    const bh = rayCyl(ox, oy, oz, dx, dy, dz, t.x, t.z, 0.38, t.y, t.y + (t.crouch ? 1.15 : 1.45), best.t);
    if (bh >= 0 && bh < best.t) best = { t: bh, kind: "flesh", actor: t, head: false };
  }
  for (const v of vehicles) { const ddx = v.x - ox, ddz = v.z - oz; if (ddx * ddx + ddz * ddz > (best.t + 4) * (best.t + 4)) continue; const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); for (const off of [1.5, 0, -1.5]) { const h = rayCyl(ox, oy, oz, dx, dy, dz, v.x + fx * off, v.z + fz * off, 1.2, 0, 1.7, best.t); if (h >= 0 && h < best.t) best = { t: h, kind: "metal", actor: null, head: false, vehicle: v }; } }
  return best;
}
function damage(t, dmg, src, head, wname) {
  if (t.dead) return;
  if (t.armor > 0) { const ab = Math.min(t.armor, dmg * 0.55); t.armor -= ab; dmg -= ab * 0.9; }
  t.hp -= dmg; t.lastHit = matchT; if (src && src !== t) src.dmgDealt += dmg;
  if (t.isPlayer) {
    SFX.hurt(dmg > 25); $("vig").style.opacity = Math.min(0.9, 0.25 + dmg / 60); setTimeout(() => $("vig").style.opacity = 0, 160);
    if (src) { const ang = Math.atan2(-(src.x - t.x), -(src.z - t.z)) - camYaw; showDmgDir(ang); }
    t.healT = 0; t.healKind = null; $("prog").style.display = "none";
  } else if (t.hitT === undefined || matchT - t.hitT > 0.8) { t.hitT = matchT; }
  if (t.hp <= 0) kill(t, src, wname, head);
}
function kill(t, src, wname, head) {
  if (t.isPlayer && t.vehicle) { const v = t.vehicle; v.driver = null; t.vehicle = null; t.state = "ground"; SFX.engine(false); t.g.visible = true; t.x = v.x; t.z = v.z; t.g.position.set(t.x, 0, t.z); }
  t.dead = true; t.hp = 0; alive--; t.diedAt = matchT; t.place = alive + 1;
  setAnim(t, "death", 1, 0.1); if (t.chuteM) t.chuteM.visible = false;
  SFX.death(t.x, t.z, t.isPlayer);
  if (src && src !== t) { src.kills++; if (src.isPlayer) { SFX.tick("kill"); banner("ELIMINATED " + t.name.toUpperCase(), "+" + (head ? "HEADSHOT " : "") + "KILL"); } }
  feed((src && src !== t ? src.name : "Zone") + " ⟶ " + t.name + (wname ? "  [" + wname + "]" : ""), src && src.isPlayer);
  // loot drop
  if (!t.isPlayer || true) {
    for (const w of t.weapons) if (w && w.type !== "pistol" || (w && Math.random() < 0.5)) dropItemAt({ t: "weapon", w: w.type, mag: w.mag }, t.x, t.z);
    for (const k of ["light", "heavy", "shell"]) if (t.ammo[k] > 10) dropItemAt({ t: "ammo", k, n: Math.min(t.ammo[k], k === "shell" ? 8 : 30) }, t.x, t.z);
    if (t.armor > 20 || Math.random() < 0.2) dropItemAt({ t: "vest" }, t.x, t.z);
    if (t.kit) dropItemAt({ t: "kit" }, t.x, t.z); else if (t.band) dropItemAt({ t: "band" }, t.x, t.z);
  }
  $("alive").textContent = alive;
  if (t.isPlayer) { endMatch(false); } else if (alive === 1 && !player.dead) endMatch(true);
}
function shoot(a, ox, oy, oz, dx, dy, dz) {
  const w = a.w, D = WEAP[w.type];
  const muz = muzzlePos(a, V3).clone();
  flash(muz); noiseEvents.push({ x: a.x, z: a.z, t: matchT, by: a });
  const near = Math.hypot(a.x - player.x, a.z - player.z) < 130;
  SFX.shot(w.type, a.x, a.z, a.isPlayer);
  for (let p = 0; p < D.pellets; p++) {
    let sx = dx, sy = dy, sz = dz;
    const sp = (a.isPlayer ? D.spread * (a.aim ? 0.55 : 1) * (a.moving ? 1.4 : 1) * (a.crouch ? 0.75 : 1) : D.spread + (a.aimErr || 0.05)) * (D.pellets > 1 ? 1 : 1);
    const ang = rnd(0, TAU), rr = Math.sqrt(Math.random()) * sp;
    // build perpendicular basis
    const ux = -dz, uz = dx, ul = Math.hypot(ux, uz) || 1; const rx = ux / ul, rz = uz / ul; const vx = dy * rz * -1, vy = dx * rz - dz * rx, vz = dy * rx;
    const cx = Math.cos(ang) * rr, cy = Math.sin(ang) * rr;
    sx += rx * cx + vx * cy; sy += vy * cy; sz += rz * cx + vz * cy; const l = Math.hypot(sx, sy, sz); sx /= l; sy /= l; sz /= l;
    const h = castAll(a, ox, oy, oz, sx, sy, sz, D.range);
    const hx = ox + sx * h.t, hy = oy + sy * h.t, hz = oz + sz * h.t;
    if (!a.isPlayer && player && !player.dead) { // near-miss whiz
      const px = player.x - ox, py = player.y + 1.2 - oy, pz = player.z - oz, tt = clamp(px * sx + py * sy + pz * sz, 0, h.t), ex = ox + sx * tt - player.x, ey = oy + sy * tt - player.y - 1.2, ez = oz + sz * tt - player.z;
      if (h.actor !== player && Math.hypot(ex, ey, ez) < 3.2 && tt > 4) SFX.whiz(ox + sx * tt, oz + sz * tt);
    }
    if (near || a.isPlayer) { V.set(ox, oy, oz); if (a.isPlayer || a.wm) { V2.set(hx, hy, hz); tracer(a.isPlayer || near ? muz : V, V2); } }
    if (h.actor) {
      const dmg = D.dmg * (h.head ? 2.2 : 1) * (h.actor.crouch ? 1 : 1);
      burst.emit(new THREE.Vector3(hx, hy, hz), 0xb01818, 6, 3);
      if (a.isPlayer) { hitMarker(h.head); SFX.tick(h.head ? "head" : "hit"); }
      SFX.impact("flesh", hx, hz);
      damage(h.actor, dmg, a, h.head, D.name);
      if (!h.actor.isPlayer && h.actor.onHit) h.actor.onHit(a);
    } else if (h.vehicle) {
      burst.emit(new THREE.Vector3(hx, hy, hz), 0xffd070, 4, 2.5); SFX.impact("metal", hx, hz); damageVehicle(h.vehicle, D.dmg * 0.7, a);
      if (h.vehicle.driver && !h.vehicle.dead) { damage(h.vehicle.driver, D.dmg * 0.22, a, false, D.name); if (a.isPlayer) { hitMarker(false); SFX.tick("hit"); } }
    } else if (h.kind) {
      burst.emit(new THREE.Vector3(hx, hy, hz), h.kind === "metal" ? 0xffd070 : h.kind === "wood" ? 0xa07a50 : h.kind === "concrete" ? 0xbdbdb5 : 0x8a7a5a, 4, 2.2);
      SFX.impact(h.kind === "sand" ? "dirt" : h.kind, hx, hz);
    }
  }
}
function tryFire(a, ox, oy, oz, dx, dy, dz) {
  const w = a.w; if (!w || a.cool > 0 || a.reloading || a.healT > 0 || a.state !== "ground") return false;
  if (w.mag <= 0) { if (a.isPlayer) { SFX.empty(a.x, a.z, true); startReload(a); } return false; }
  w.mag--; a.cool = WEAP[w.type].rate; a.lastFire = matchT; shoot(a, ox, oy, oz, dx, dy, dz);
  if (a.isPlayer) { recoil += 0.012 + (w.type === "shotgun" ? 0.03 : 0.0); if (w.mag === 0) startReload(a); updateAmmoUI(); }
  return true;
}
function startReload(a) {
  const w = a.w; if (!w || a.reloading) return; const D = WEAP[w.type]; if (w.mag >= D.mag || a.ammo[D.ammo] <= 0) return;
  a.reloading = true; a.reloadT = D.reload; SFX.reload(w.type, a.x, a.z, a.isPlayer);
}
function finishReload(a) {
  const w = a.w; if (!w) { a.reloading = null; return; } const D = WEAP[w.type]; const need = D.mag - w.mag, take = Math.min(need, a.ammo[D.ammo]); w.mag += take; a.ammo[D.ammo] -= take; a.reloading = null; if (a.isPlayer) updateAmmoUI();
}
function updateAmmo(a, dt) {
  if (a.cool > 0) a.cool -= dt; if (a.reloading) { a.reloadT -= dt; if (a.reloadT <= 0) finishReload(a); }
  if (a.healT > 0) { a.healT -= dt; if (a.isPlayer) $("progf").style.width = (100 - a.healT / a.healTot * 100) + "%"; if (a.healT <= 0) { const k = a.healKind; a.healKind = null; if (k === "kit") { a.hp = Math.min(100, a.hp + 60); } else { a.hp = Math.min(100, a.hp + 25); } if (a.isPlayer) { SFX.heal(); $("prog").style.display = "none"; updateConsUI(); } } }
}
function useHeal(a, kind) {
  if (a.dead || a.healT > 0 || a.hp >= 100 || a.state !== "ground") return;
  if (kind === "kit" && a.kit > 0) { a.kit--; a.healT = a.healTot = 3.0; } else if (kind === "band" && a.band > 0) { a.band--; a.healT = a.healTot = 1.4; } else return;
  a.healKind = kind; a.reloading = null; if (a.isPlayer) { SFX.healStart(); $("prog").style.display = "block"; $("progf").style.width = "0"; updateConsUI(); }
}

/* ───────────── zone ───────────── */
const ZP = [{ r: 235, wait: 60, shrink: 55, dps: 1.5 }, { r: 160, wait: 45, shrink: 45, dps: 2.5 }, { r: 105, wait: 40, shrink: 38, dps: 4 }, { r: 62, wait: 35, shrink: 30, dps: 6 }, { r: 30, wait: 30, shrink: 24, dps: 9 }, { r: 8, wait: 15, shrink: 16, dps: 12 }];
const zone = { cx: 0, cz: 0, r: 420, tx: 0, tz: 0, tr: 420, fx: 0, fz: 0, fr: 420, phase: -1, state: "idle", t: 0, dps: 0 };
const zoneWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 140, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
zoneWall.position.y = 70; zoneWall.frustumCulled = false; scene.add(zoneWall);
const zoneRing = new THREE.Mesh(new THREE.RingGeometry(0.992, 1, 128), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); zoneRing.rotation.x = -Math.PI / 2; zoneRing.position.y = 0.3; scene.add(zoneRing); zoneRing.visible = false;
function zoneReset() { Object.assign(zone, { cx: 0, cz: 0, r: 420, tx: 0, tz: 0, tr: 420, phase: -1, state: "idle", t: 0, dps: 0 }); zoneRing.visible = false; zoneWall.visible = false; }
function zoneNextPhase() {
  zone.phase++; const P = ZP[zone.phase]; if (!P) return;
  const baseR = zone.phase === 0 ? (ISLAND_R - 10) : zone.r, maxOff = Math.max(0, baseR - P.r) * 0.75, ang = rnd(0, TAU), off = Math.random() * maxOff;
  zone.fx = zone.cx; zone.fz = zone.cz; zone.fr = zone.phase === 0 ? (ISLAND_R - 10) : zone.r;
  zone.tx = zone.cx + Math.cos(ang) * off; zone.tz = zone.cz + Math.sin(ang) * off; zone.tr = P.r;
  if (zone.phase === 0) { zone.cx = 0; zone.cz = 0; zone.r = (ISLAND_R - 10); zone.fx = 0; zone.fz = 0; zone.fr = (ISLAND_R - 10); zone.tx = Math.cos(ang) * off; zone.tz = Math.sin(ang) * off; }
  zone.state = "wait"; zone.t = P.wait; zoneRing.visible = true; zoneWall.visible = true; zoneRing.position.set(zone.tx, 0.3, zone.tz); zoneRing.scale.set(zone.tr, zone.tr, 1);
  banner("SAFE ZONE MARKED", "Closing in " + P.wait + "s"); SFX.beep(660, 2);
}
function updateZone(dt) {
  if (zone.phase < 0) return;
  const P = ZP[zone.phase]; zone.t -= dt;
  if (zone.state === "wait") { if (zone.t <= 0) { zone.state = "shrink"; zone.t = P.shrink; zone.dps = P.dps; SFX.siren(); banner("ZONE CLOSING", "Move to the safe zone!"); } }
  else if (zone.state === "shrink") {
    const k = clamp(1 - zone.t / P.shrink, 0, 1), e = k * k * (3 - 2 * k) * 0 + k;
    zone.cx = lerp(zone.fx, zone.tx, e); zone.cz = lerp(zone.fz, zone.tz, e); zone.r = lerp(zone.fr, zone.tr, e);
    if (zone.t <= 0) { zone.cx = zone.tx; zone.cz = zone.tz; zone.r = zone.tr; if (zone.phase < ZP.length - 1) zoneNextPhase(); else { zone.state = "final"; } }
  }
  zoneWall.position.set(zone.cx, 70, zone.cz); zoneWall.scale.set(zone.r, 1, zone.r);
}
const outsideZone = (x, z) => Math.hypot(x - zone.cx, z - zone.cz) > zone.r;


/* ───────────── vehicles ───────────── */
const VDEF = {
  Vehicle_Pickup: { name: "PICKUP", max: 27, acc: 11, hp: 360 },
  Vehicle_Sports: { name: "SPORTS CAR", max: 38, acc: 17, hp: 260 },
  Vehicle_Truck: { name: "TRUCK", max: 21, acc: 8, hp: 560 },
  Vehicle_Pickup_Armored: { name: "ARMORED PICKUP", max: 25, acc: 10, hp: 760 }
};
const vehicles = [];
const burntMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 1 });
const VFLIP = 0; // model faces +Z in glTF; character convention is the same, so no extra flip
class Vehicle {
  constructor(name, x, z, yaw) {
    this.name = name; this.def = VDEF[name]; this.x = x; this.z = z; this.yaw = yaw; this.v = 0; this.hp = this.def.hp; this.driver = null; this.dead = false; this.lastHitBy = null;
    this.g = new THREE.Group(); this.mesh = A.veh[name].scene.clone(true); this.g.add(this.mesh); this.mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(this.g); this.place();
  }
  place() { this.g.position.set(this.x, 0, this.z); this.g.rotation.y = this.yaw + Math.PI + VFLIP; }
}
function clearVehicles() { for (const v of vehicles) scene.remove(v.g); vehicles.length = 0; }
function spawnVehicles() {
  clearVehicles(); const names = Object.keys(VDEF), want = 20;
  const yards = W.carYards.slice().sort(() => Math.random() - 0.5);
  for (const y of yards.slice(0, 7)) { if (!W.blockedAt(y[0], y[1], 1.8)) vehicles.push(new Vehicle(pick(names), y[0], y[1], y[2])); }
  const roads = W.roads.filter((r) => (r.x1 - r.x0) * (r.z1 - r.z0) > 600), tot = roads.reduce((a, r) => a + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  for (let tries = 0; tries < 400 && vehicles.length < want; tries++) {
    let q = Math.random() * tot, r = roads[0]; for (const rr of roads) { q -= (rr.x1 - rr.x0) * (rr.z1 - rr.z0); if (q <= 0) { r = rr; break; } }
    const horiz = (r.x1 - r.x0) > (r.z1 - r.z0), lane = (Math.random() < 0.5 ? -1 : 1) * 1.8, dirS = Math.random() < 0.5 ? 1 : -1;
    const x = horiz ? rnd(r.x0 + 6, r.x1 - 6) : (r.x0 + r.x1) / 2 + lane, z = horiz ? (r.z0 + r.z1) / 2 + lane : rnd(r.z0 + 6, r.z1 - 6);
    if (W.blockedAt(x, z, 2.0) || W.buildingAt(x, z) || Math.hypot(x, z) > ISLAND_R - 20) continue; if (vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 14)) continue;
    const yaw = horiz ? (dirS > 0 ? -Math.PI / 2 : Math.PI / 2) : (dirS > 0 ? Math.PI : 0);
    vehicles.push(new Vehicle(pick(names), x, z, yaw));
  }
}
const vCircles = (v) => { const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); return [[v.x + fx * 1.5, v.z + fz * 1.5], [v.x, v.z], [v.x - fx * 1.5, v.z - fz * 1.5]]; };
function pushOutOfVehicles(a) {
  for (const v of vehicles) {
    if (v.driver === a) continue; const dd = Math.hypot(v.x - a.x, v.z - a.z); if (dd > 4.5) continue;
    for (const c of vCircles(v)) { const dx = a.x - c[0], dz = a.z - c[1], d = Math.hypot(dx, dz), m = 1.2 + a.r; if (d < m) { const k = (m - d) / (d || 1); if (d < 0.001) a.x += m; else { a.x += dx * k; a.z += dz * k; } } }
  }
}
function damageVehicle(v, dmg, src) {
  if (v.dead) return; v.hp -= dmg; if (src) v.lastHitBy = src;
  if (v.hp <= 0) explodeVehicle(v);
}
function explodeVehicle(v) {
  v.dead = true; v.hp = 0; v.v = 0; burst.emit(new THREE.Vector3(v.x, 1, v.z), 0xff8a1a, 28, 7); burst.emit(new THREE.Vector3(v.x, 1.5, v.z), 0x333333, 16, 4);
  SFX.boom(v.x, v.z, false); noiseEvents.push({ x: v.x, z: v.z, t: matchT, by: null });
  v.mesh.traverse((o) => { if (o.isMesh) o.material = burntMat; });
  const drv = v.driver; if (drv) { v.driver = null; if (drv.isPlayer) leaveCarState(drv, v, true); }
  for (const t of actors) { if (t.dead || t.state === "plane" || t.state === "fall" || t.state === "chute") continue; const d = Math.hypot(t.x - v.x, t.z - v.z); if (d < 9) damage(t, 105 * (1 - d / 9), v.lastHitBy || drv, false, "Explosion"); }
}
function driveVehicle(v, thr, steer, brake, dt, driver) {
  const D = v.def; if (v.dead) return;
  let target = thr > 0.05 ? D.max * thr : thr < -0.05 ? (v.v > 1.5 ? 0 : -9 * -thr) : 0;
  let rate = thr === 0 || Math.abs(thr) < 0.05 ? 4.5 : (Math.sign(target) === Math.sign(v.v) || Math.abs(v.v) < 0.5) && Math.abs(target) > Math.abs(v.v) ? D.acc : 24;
  if (brake) rate = 34, target = 0;
  v.v += clamp(target - v.v, -rate * dt, rate * dt);
  const sa = steer * (0.62 - Math.min(0.32, Math.abs(v.v) / D.max * 0.32)); v.yaw -= (v.v / 3.1) * Math.tan(sa) * dt * (brake && Math.abs(v.v) > 6 ? 1.6 : 1);
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); v.x += fx * v.v * dt; v.z += fz * v.v * dt;
  let hit = false; const p = { x: 0, z: 0 };
  for (const off of [1.5, -1.5]) { p.x = v.x + fx * off; p.z = v.z + fz * off; const bx = p.x, bz = p.z; W.resolve(p, 1.15, 0, 1.5); const dx = p.x - bx, dz = p.z - bz; if (dx * dx + dz * dz > 1e-5) { v.x += dx; v.z += dz; hit = true; } }
  for (const o of vehicles) { if (o === v) continue; const dx = v.x - o.x, dz = v.z - o.z, d = Math.hypot(dx, dz); if (d < 3.1 && d > 0.01) { const k = (3.1 - d) / d * 0.5; v.x += dx * k; v.z += dz * k; if (!o.driver) { o.x -= dx * k; o.z -= dz * k; o.place(); } hit = true; } }
  if (hit) { const imp = Math.abs(v.v); if (imp > 4 && (!v.hitT || matchT - v.hitT > 0.4)) { v.hitT = matchT; SFX.crash(imp / 25); if (imp > 9) damageVehicle(v, (imp - 8) * 9, driver); } v.v *= imp > 6 ? 0.45 : 0.9; }
  // run over people
  if (Math.abs(v.v) > 4 && driver) for (const t of actors) { if (t === driver || t.dead || t.state !== "ground") continue; const dx = t.x - (v.x + fx * 1.3 * Math.sign(v.v)), dz = t.z - (v.z + fz * 1.3 * Math.sign(v.v)); if (dx * dx + dz * dz < 2.2 * 2.2 && (!t.rover || matchT - t.rover > 0.6)) { t.rover = matchT; damage(t, 14 + Math.abs(v.v) * 3.4, driver, false, v.def.name); if (driver.isPlayer) { hitMarker(false); SFX.tick("hit"); } v.v *= 0.9; t.vx += fx * v.v * 0.5; t.vz += fz * v.v * 0.5; } }
  v.place();
}
let nearVeh = null;
function nearestVehicle(p) { let b = null, bd = 3.8; for (const v of vehicles) { if (v.dead || v.driver) continue; const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; b = v; } } return b; }
function enterVehicle(p, v) {
  p.vehicle = v; v.driver = p; p.state = "car"; p.g.visible = false; p.x = v.x; p.z = v.z; p.crouch = false; btn.fire = false; btn.aim = false; p.reloading = null; p.healT = 0; $("prog").style.display = "none";
  SFX.engine(true); SFX.click(); showTb(CAR_TB); $("bDrive").innerHTML = "EXIT"; $("bJump").textContent = "BRAKE"; camPitch = -0.2; banner(v.def.name, touch ? "Left stick: steer & gas · BRAKE · EXIT" : "WASD drive · Space brake · F exit");
}
function leaveCarState(p, v, dead) {
  p.vehicle = null; p.state = "ground"; p.grounded = true; p.vx = p.vz = 0; p.g.visible = true; SFX.engine(false); showTb(GROUND_TB); $("bJump").textContent = "JUMP"; updateAmmoUI(); $("bDrive").innerHTML = "DRIVE";
}
function exitVehicle(p) {
  const v = p.vehicle; if (!v) return; const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw); let done = false;
  for (const s of [2.3, -2.3, 3.4, -3.4]) { const x = v.x + rx * s, z = v.z + rz * s; if (!W.blockedAt(x, z, 0.5) && !W.buildingAt(x, z)) { p.x = x; p.z = z; done = true; break; } }
  if (!done) { p.x = v.x + rx * 2.3; p.z = v.z + rz * 2.3; W.resolve(p, p.r, 0, 1.75); }
  v.driver = null; p.y = 0; leaveCarState(p, v, false); p.yaw = v.yaw; camYaw = v.yaw;
}
function updateCarPlayer(dt) {
  const p = player, v = p.vehicle; let thr = stick.y, steer = stick.x; if (key.KeyW || key.ArrowUp) thr += 1; if (key.KeyS || key.ArrowDown) thr -= 1; if (key.KeyD || key.ArrowRight) steer += 1; if (key.KeyA || key.ArrowLeft) steer -= 1; thr = clamp(thr, -1, 1); steer = clamp(steer, -1, 1);
  driveVehicle(v, thr, steer, btn.hand || key.Space, dt, p); if (!p.vehicle) return;
  p.x = v.x; p.z = v.z; p.y = 0; p.yaw = v.yaw; SFX.engineSet(Math.abs(v.v) / v.def.max, Math.max(0, thr)); p.g.position.set(p.x, 0, p.z);
  if (matchT - lastLookT > 1.2) { camYaw = lerpAngle(camYaw, v.yaw, Math.min(1, dt * 2.2)); camPitch = lerp(camPitch, -0.2, Math.min(1, dt * 2)); }
  SFX.setIndoor(false); p.inB = null;
}

/* ───────────── airdrops ───────────── */
const drops = []; let nextDropT = 1e9;
function spawnDrop() {
  let x = 0, z = 0, ok = false;
  for (let i = 0; i < 60 && !ok; i++) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * (zone.phase >= 0 ? zone.tr * 0.8 : ISLAND_R - 70); x = (zone.phase >= 0 ? zone.tx : 0) + Math.cos(a) * d; z = (zone.phase >= 0 ? zone.tz : 0) + Math.sin(a) * d; if (Math.hypot(x, z) < ISLAND_R - 25 && freeSpot(x, z) && !W.blockedAt(x, z, 3)) ok = true; }
  if (!ok) return; const grp = new THREE.Group(); const crate = A.env.Chest_Special.scene.clone(true); crate.scale.setScalar(2.4); crate.traverse((o) => { if (o.isMesh) o.castShadow = true; }); grp.add(crate);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe0242a, roughness: 0.7, side: THREE.DoubleSide })); dome.scale.y = 0.8; dome.position.y = 6; grp.add(dome);
  const lm = new THREE.LineBasicMaterial({ color: 0xeeeeee }); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, pts = [new THREE.Vector3(Math.cos(an) * 3.2, 6, Math.sin(an) * 3.2), new THREE.Vector3(0, 1.2, 0)]; grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lm)); }
  grp.position.set(x, 160, z); scene.add(grp);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 260, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.set(x, 130, z); scene.add(beam);
  drops.push({ x, z, y: 160, grp, beam, landed: false, t: 0, dome }); SFX.drop(); banner("SUPPLY DROP INBOUND", "Red flare on the map — high-tier loot!");
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt;
    if (!d.landed) { d.y -= 9 * dt; d.grp.position.y = Math.max(0, d.y); if (d.y <= 0) { d.landed = true; d.dome.visible = false; d.grp.children.forEach((c) => { if (c.isLine) c.visible = false; });
      const loot = [{ t: "weapon", w: "rifle", mag: 30 }, { t: "weapon", w: Math.random() < 0.5 ? "shotgun" : "smg", mag: 30 }, { t: "vest" }, { t: "kit" }, { t: "band" }, { t: "ammo", k: "heavy", n: 60 }, { t: "ammo", k: "light", n: 60 }, { t: "ammo", k: "shell", n: 16 }];
      loot.forEach((it, k) => { const a = k / loot.length * TAU; spawnItem(it, d.x + Math.cos(a) * 1.9, d.z + Math.sin(a) * 1.9); }); SFX.land("dirt", d.x, d.z, false); } }
    else if (d.t > 120) { scene.remove(d.grp); scene.remove(d.beam); drops.splice(i, 1); }
  }
}
function clearDrops() { for (const d of drops) { scene.remove(d.grp); scene.remove(d.beam); } drops.length = 0; }

/* ───────────── input ───────────── */
const key = {};
let camYaw = 0, camPitch = -0.1, recoil = 0;
const stick = { x: 0, y: 0, id: -1 }; const btn = { fire: false, aim: false, crouch: false, jump: false, hand: false };
let sens = 1;
let lastLookT = -9;
function look(dx, dy, mul = 1) { lastLookT = matchT; const s = (player && player.aim ? 0.6 : 1) * sens * mul; camYaw -= dx * 0.0046 * s; camPitch = clamp(camPitch - dy * 0.0038 * s, -1.05, 1.15); }
const lookPtrs = new Map();
function bindButtons() {
  const hold = (id, on, off, lookToo) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (_) {} el.classList.add("on"); on(); if (lookToo) lookPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); SFX.init(); });
    const up = (e) => { el.classList.remove("on"); off && off(); lookPtrs.delete(e.pointerId); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    if (lookToo) el.addEventListener("pointermove", (e) => { const p = lookPtrs.get(e.pointerId); if (p) { look(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; } });
  };
  hold("bFire", () => btn.fire = true, () => btn.fire = false, true);
  const tapB = (id, fn) => { const el = $(id); el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); SFX.init(); el.classList.add("on"); fn(); }); const o = () => el.classList.remove("on"); el.addEventListener("pointerup", o); el.addEventListener("pointercancel", o); };
  tapB("bAim", () => { btn.aim = !btn.aim; $("bAim").classList.toggle("act", btn.aim); });
  hold("bJump", () => { btn.hand = true; doJump(); }, () => { btn.hand = false; }); tapB("bDrive", () => doAction()); tapB("bCrouch", () => { btn.crouch = !btn.crouch; $("bCrouch").style.borderColor = btn.crouch ? "#ffd23f" : ""; });
  tapB("bReload", () => startReload(player)); tapB("bPick", () => doPick());
  tapB("bKit", () => useHeal(player, "kit")); tapB("bBand", () => useHeal(player, "band"));
  tapB("bPause", () => setPause(true));
  $("s0").addEventListener("pointerdown", (e) => { e.stopPropagation(); selSlot(0); }); $("s1").addEventListener("pointerdown", (e) => { e.stopPropagation(); selSlot(1); });
  $("mmw").addEventListener("pointerdown", (e) => { e.stopPropagation(); openBigMap(); });
}
addEventListener("pointerdown", (e) => {
  if (phase !== "play" && phase !== "plane") return; if (e.target.closest && (e.target.closest(".tb") || e.target.closest("#slots") || e.target.closest("#mmw") || e.target.closest(".ov.on"))) return;
  SFX.init();
  if (e.pointerType === "mouse") { if (document.pointerLockElement !== renderer.domElement) { renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock(); } if (e.button === 0) btn.fire = true; if (e.button === 2) btn.aim = true; return; }
  if (e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.3 && stick.id < 0) {
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const st = $("stick"); st.style.left = clamp(e.clientX - st.offsetWidth / 2, 4, innerWidth * 0.45) + "px"; st.style.bottom = clamp(innerHeight - e.clientY - st.offsetHeight / 2, 4, innerHeight * 0.7) + "px";
  } else lookPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") return;
  if (e.pointerId === stick.id) { const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, R = $("stick").offsetWidth * 0.5, l = Math.hypot(dx, dy) || 1, m = Math.min(1, l / R); stick.x = dx / l * m; stick.y = -dy / l * m; $("knob").style.transform = `translate(${dx / l * m * R * 0.7}px,${dy / l * m * R * 0.7}px)`; return; }
  const p = lookPtrs.get(e.pointerId); if (p && !e.target.closest(".tb")) { look(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; }
});
const endPtr = (e) => {
  if (e.pointerType === "mouse") { if (e.button === 0) btn.fire = false; if (e.button === 2) btn.aim = false; return; }
  if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; $("knob").style.transform = ""; const st = $("stick"); st.style.left = ""; st.style.bottom = ""; }
  lookPtrs.delete(e.pointerId);
};
addEventListener("pointerup", endPtr); addEventListener("pointercancel", endPtr);
addEventListener("mousemove", (e) => { if (document.pointerLockElement === renderer.domElement && (phase === "play" || phase === "plane") && !paused) look(e.movementX, e.movementY, 0.55); });
addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && (phase === "play" || phase === "plane") && !paused && !touch) setPause(true); });
addEventListener("keydown", (e) => {
  if (e.repeat) return; key[e.code] = true;
  if (phase !== "play" && phase !== "plane") return;
  if (e.code === "Space") { e.preventDefault(); doJump(); } if (e.code === "KeyR") startReload(player); if (e.code === "KeyF" || e.code === "KeyE") doAction();
  if (e.code === "Digit1") selSlot(0); if (e.code === "Digit2") selSlot(1); if (e.code === "KeyH") useHeal(player, "kit"); if (e.code === "KeyG") useHeal(player, "band");
  if (e.code === "KeyC" || e.code === "ControlLeft") btn.crouch = !btn.crouch; if (e.code === "KeyM") openBigMap(); if (e.code === "Escape" || e.code === "KeyP") setPause(true);
});
addEventListener("keyup", (e) => { key[e.code] = false; });
addEventListener("wheel", (e) => { if (phase === "play") selSlot(player.cur2 ? 0 : 1); }, { passive: true });
addEventListener("blur", () => { if ((phase === "play" || phase === "plane") && !paused) setPause(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden && (phase === "play" || phase === "plane") && !paused) setPause(true); });

function selSlot(i) { if (!player || player.dead || player.cur2 === i || !player.weapons[i]) return; player.cur2 = i; player.reloading = null; setWeaponModel(player); SFX.swap(0, 0, true); updateAmmoUI(); }
let nearItem = null;
function doAction() { if (!player || player.dead) return; if (player.state === "car") { exitVehicle(player); return; } if (nearItem && nearItem.alive) doPick(); else if (nearVeh && player.state === "ground") enterVehicle(player, nearVeh); }
function doPick() {
  if (!nearItem || !nearItem.alive) return; const it = nearItem;
  if (it.t === "weapon") {
    const have = player.weapons.findIndex((w) => w && w.type === it.w);
    if (have >= 0) { const D = WEAP[it.w]; player.ammo[D.ammo] += it.mag; msg("Took ammo from " + D.name); }
    else giveWeapon(player, it.w, it.mag);
    SFX.pickup("weapon"); removeItem(it); updateAmmoUI();
  }
}
function doJump() {
  if (phase === "plane") { if (matchT > 2.5) dropPlayer(); return; }
  if (!player || player.dead) return;
  if (player.state === "car") return;
  if (player.state === "fall") { openChute(player); return; }
  if (player.state === "ground" && player.grounded && player.healT <= 0) { player.vy = 6.4; player.grounded = false; SFX.jump(); }
}

/* ───────────── plane / drop ───────────── */
const planeG = new THREE.Group(); {
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 }), bx = (w, h, d, c, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.set(x, y, z); o.castShadow = true; planeG.add(o); return o; };
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 22, 12), m(0xdadde2)); body.rotation.x = Math.PI / 2; planeG.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 12), m(0xdadde2)); nose.rotation.x = Math.PI / 2; nose.position.z = 13.5; planeG.add(nose);
  bx(28, 0.45, 4.2, 0xc9ccd2, 0, 0.1, 1); bx(9, 0.35, 2.6, 0xc9ccd2, 0, 1.9, -10); bx(0.4, 4.2, 3.2, 0xea580c, 0, 3.6, -10.4); bx(22.2, 0.3, 0.1, 0xea580c, 0, 0.2, 0.2);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 10), m(0x555a62)); e.rotation.x = Math.PI / 2; e.position.set(s * 7, -0.5, 2.4); planeG.add(e); }
  planeG.visible = false; scene.add(planeG);
}
const plane = { x: 0, y: 135, z: 0, dx: 1, dz: 0, t: 0, sp: 38, sx: 0, sz: 0 };
function chuteFor(a) {
  if (!a.chuteM) {
    const g = new THREE.Group(); const col = [0xff6a1a, 0x2f7de1, 0xe0b020, 0x3aa35c, 0xcf3a5a][Math.random() * 5 | 0];
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, side: THREE.DoubleSide })); dome.scale.y = 0.75; dome.position.y = 3.0; g.add(dome);
    const lm = new THREE.LineBasicMaterial({ color: 0xdddddd }); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, p = [new THREE.Vector3(Math.cos(an) * 2.6, 3.0, Math.sin(an) * 2.6), new THREE.Vector3(0, 1.4, 0)]; g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), lm)); }
    a.chuteM = g; a.g.add(g);
  }
  return a.chuteM;
}
function openChute(a) { if (a.chute) return; a.chute = true; a.state = "chute"; chuteFor(a).visible = true; if (a.isPlayer) { SFX.chuteOpen(); } }
function dropPlayer() {
  if (phase !== "plane") return; phase = "play"; planeG.visible = true; SFX.plane(false);
  player.state = "fall"; player.x = plane.x; player.y = plane.y - 3; player.z = plane.z; player.vy = 0; player.g.visible = true; setAnim(player, "jump", 1, 0.2);
  camYaw = Math.atan2(-plane.dx, -plane.dz); camPitch = -0.35; $("bJump").textContent = "CHUTE"; banner("SKYDIVING", "Tap CHUTE to open the parachute");
}
function planeStart() {
  const lz = rnd(-150, 150), lz2 = lz + rnd(-90, 90), sx = -(ISLAND_R + 45), ex = ISLAND_R + 45; plane.sx = sx; plane.sz = lz; const len = Math.hypot(ex - sx, lz2 - lz);
  plane.dx = (ex - sx) / len; plane.dz = (lz2 - lz) / len; plane.x = sx; plane.z = lz; plane.y = 135; plane.t = 0; plane.end = len / plane.sp;
  planeG.visible = true; planeG.rotation.y = Math.atan2(plane.dx, plane.dz);
}
function planeAt(t) { return { x: plane.sx + plane.dx * plane.sp * t, z: plane.sz + plane.dz * plane.sp * t }; }

/* ───────────── player ───────────── */
function newPlayer() {
  if (player) { scene.remove(player.g); actors.splice(actors.indexOf(player), 1); }
  player = new Actor("You", SAVE.skin, true); actors.push(player);
  giveWeapon(player, "pistol"); player.ammo.light = 45; player.kit = 0; player.band = 1; return player;
}
let footAcc = 0, lastSurf = "grass";
function updatePlayer(dt) {
  const p = player; if (p.dead) return;
  if (p.state === "car") { updateCarPlayer(dt); updateAmmo(p, dt); if (zone.dps > 0 && outsideZone(p.x, p.z)) { p.zt = (p.zt || 0) + dt; if (p.zt >= 1) { p.zt -= 1; damage(p, zone.dps, null, false, "Zone"); SFX.zoneTick(); } } return; }
  const aimOn = btn.aim || key.__rmb; p.aim = aimOn;
  // movement input
  let mx = stick.x, my = stick.y; if (key.KeyW || key.ArrowUp) my += 1; if (key.KeyS || key.ArrowDown) my -= 1; if (key.KeyD || key.ArrowRight) mx += 1; if (key.KeyA || key.ArrowLeft) mx -= 1;
  let mag = Math.hypot(mx, my); if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
  p.crouch = btn.crouch && p.state === "ground";
  const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
  const fx = -sinY, fz = -cosY, rx = cosY, rz = -sinY;
  const wx = fx * my + rx * mx, wz = fz * my + rz * mx;
  p.moving = mag > 0.1;
  if (p.state === "fall" || p.state === "chute") {
    const hs = p.state === "fall" ? 20 : 13; p.vx = lerp(p.vx, wx * hs * (mag > 0.1 ? 1 : 0.0), Math.min(1, dt * 2)); p.vz = lerp(p.vz, wz * hs * (mag > 0.1 ? 1 : 0), Math.min(1, dt * 2));
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.state === "fall") { p.vy = Math.max(p.vy - 22 * dt, -44); if (p.y < 55) openChute(p); } else p.vy = lerp(p.vy, -6.2, Math.min(1, dt * 3));
    p.y += p.vy * dt; SFX.fall(p.state === "fall" ? Math.abs(p.vy) / 44 : 0.1);
    const lim = ISLAND_R + 20, d = Math.hypot(p.x, p.z); if (d > lim) { p.x *= lim / d; p.z *= lim / d; }
    if (p.y <= 0) { landActor(p); }
    p.yaw = camYaw; p.model.rotation.y = p.yaw + Math.PI; setAnim(p, "jump", 1, 0.2);
  } else {
    const firing = (btn.fire || key.__lmb) && p.w; const combat = firing || aimOn || matchT - p.lastFire < 2.2;
    const sprint = (touch ? mag > 0.92 : (key.ShiftLeft || key.ShiftRight)) && !aimOn && !firing && !p.crouch;
    const spd = p.healT > 0 ? 1.6 : p.crouch ? 2.0 : aimOn ? 2.4 : sprint ? 6.4 : mag > 0.55 ? 4.7 : 2.6;
    const tx = wx * spd * (mag > 0.1 ? Math.min(1, mag * 1.1) : 0), tz = wz * spd * (mag > 0.1 ? Math.min(1, mag * 1.1) : 0), acc = p.grounded ? 14 : 4;
    p.vx = lerp(p.vx, tx, Math.min(1, dt * acc)); p.vz = lerp(p.vz, tz, Math.min(1, dt * acc));
    p.x += p.vx * dt; W.resolve(p, p.r, p.y, p.crouch ? 1.2 : 1.75); p.z += p.vz * dt; W.resolve(p, p.r, p.y, p.crouch ? 1.2 : 1.75);
    if (!p.grounded) { p.vy -= 17 * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; p.grounded = true; SFX.land(W.surfaceAt(p.x, p.z), p.x, p.z, true); } }
    const sp = Math.hypot(p.vx, p.vz);
    // facing
    if (combat) { p.yaw = lerpAngle(p.yaw, camYaw, Math.min(1, dt * 14)); } else if (sp > 0.4) { p.yaw = lerpAngle(p.yaw, Math.atan2(-p.vx, -p.vz), Math.min(1, dt * 10)); }
    p.model.rotation.y = p.yaw + Math.PI;
    // anim
    if (!p.grounded) setAnim(p, "jump", 1); else if (p.crouch && sp < 0.5) setAnim(p, "crouch", 1); else if (sp > 4.0) setAnim(p, "run", clamp(sp / 5.2, 0.7, 1.5)); else if (sp > 0.5) setAnim(p, "walk", clamp(sp / 2.4, 0.6, 1.4)); else setAnim(p, "idle", 1);
    // footsteps
    if (p.grounded && sp > 0.8) { footAcc += sp * dt; const stride = sp > 4 ? 1.9 : 1.3; if (footAcc > stride) { footAcc = 0; SFX.step(W.surfaceAt(p.x, p.z), p.x, p.z, true, sp > 4); } }
    // firing
    if (firing && p.w) {
      const o = camRay(); let dx = o.dx, dy = o.dy, dz = o.dz;
      if (touch) { const as = aimAssist(o); if (as) { dx = lerp(dx, as.dx, 0.5); dy = lerp(dy, as.dy, 0.5); dz = lerp(dz, as.dz, 0.5); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; } }
      if (WEAP[p.w.type].auto || !p.fireLatch) tryFire(p, o.ox, o.oy, o.oz, dx, dy, dz); p.fireLatch = true;
    } else p.fireLatch = false;
    pushOutOfVehicles(p); nearVeh = nearestVehicle(p);
    // pickup scan
    nearItem = null; let bd = 2.1;
    for (const it of items) { if (!it.alive) continue; const d = Math.hypot(it.x - p.x, it.z - p.z); if (d > 2.1) continue;
      if (it.t !== "weapon") { if (applyItem(p, it)) { SFX.pickup(it.t === "ammo" ? "ammo" : "med"); removeItem(it); msg("+ " + it.label); updateAmmoUI(); updateConsUI(); } }
      else if (d < bd) { bd = d; nearItem = it; } }
  }
  updateAmmo(p, dt);
  // zone damage
  if (zone.dps > 0 && outsideZone(p.x, p.z)) { p.zt = (p.zt || 0) + dt; if (p.zt >= 1) { p.zt -= 1; damage(p, zone.dps, null, false, "Zone"); SFX.zoneTick(); } }
  p.g.position.set(p.x, p.y, p.z); p.mixer.update(dt);
  // indoor audio + roof visibility
  p.inB = W.buildingAt(p.x, p.z); SFX.setIndoor(!!p.inB && p.state === "ground");
}
function lerpAngle(a, b, t) { return a + angDiff(a, b) * t; }
const camRayO = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: -1 };
function camRay() {
  const cp = Math.cos(camPitch), fx = -Math.sin(camYaw) * cp, fy = Math.sin(camPitch), fz = -Math.cos(camYaw) * cp;
  const d = camDist; camRayO.ox = camera.position.x + fx * d; camRayO.oy = camera.position.y + fy * d; camRayO.oz = camera.position.z + fz * d;
  // aim point = first hit along the crosshair ray, then shoot from the muzzle area to it
  const h = castAll(player, camRayO.ox, camRayO.oy, camRayO.oz, fx, fy, fz, 200);
  const px = camRayO.ox + fx * h.t, py = camRayO.oy + fy * h.t, pz = camRayO.oz + fz * h.t;
  const mx = player.x - Math.sin(player.yaw) * 0.4, my = player.eyeY - 0.12, mz = player.z - Math.cos(player.yaw) * 0.4;
  let dx = px - mx, dy = py - my, dz = pz - mz; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const blk = W.ray(mx, my, mz, dx, dy, dz, l - 0.2); // wall between body and aim point -> shoot at it instead
  return { ox: mx, oy: my, oz: mz, dx, dy, dz };
}
function aimAssist(o) {
  let best = null, bd = 0.97;
  for (const t of actors) { if (t === player || t.dead || t.state !== "ground") continue; const tx = t.x - o.ox, ty = t.y + 1.2 - o.oy, tz = t.z - o.oz, l = Math.hypot(tx, ty, tz); if (l > 70 || l < 1) continue; const d = (tx * o.dx + ty * o.dy + tz * o.dz) / l; if (d > bd) { bd = d; best = { dx: tx / l, dy: ty / l, dz: tz / l, l }; } }
  if (best) { const h = W.ray(o.ox, o.oy, o.oz, best.dx, best.dy, best.dz, best.l - 1); if (h) return null; }
  return best;
}
function landActor(a) {
  a.y = 0; a.vy = 0; a.state = "ground"; a.grounded = true; a.chute = false; if (a.chuteM) a.chuteM.visible = false; a.vx = a.vz = 0;
  if (a.isPlayer) { SFX.land("grass", a.x, a.z, true); SFX.fall(0); $("bJump").textContent = "JUMP"; showTb(GROUND_TB); setPhaseBanner(); W.resolve(a, a.r, 0, 1.75); }
  else SFX.land(W.surfaceAt(a.x, a.z), a.x, a.z, false);
}
function setPhaseBanner() { const z = nearestZone(player.x, player.z); banner("LANDED" + (z ? " · " + z.name : ""), "Find a weapon — survive!"); }
function nearestZone(x, z) { let b = null, bd = 1e9; for (const q of W.zones) { const d = Math.hypot(q.x - x, q.z - z); if (d < q.r && d < bd) { bd = d; b = q; } } return b; }

/* ───────────── camera ───────────── */
let camDist = 3.4, camFov = 62, shoulder = 1, shake = 0;
function updateCamera(dt) {
  if (window.__fc) { camera.position.set(...__fc.p); camera.lookAt(...__fc.l); if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); } return; }
  const p = player, aim = p && p.aim;
  if (phase === "menu") {
    const t = performance.now() / 1000 * 0.12, cx = menuC.x, cz = menuC.z;
    camera.position.set(cx + Math.sin(t) * 4.2, 1.5, cz + Math.cos(t) * 4.2); camera.lookAt(cx, 1.15, cz); camera.fov = 48; camera.updateProjectionMatrix(); return;
  }
  if (phase === "plane") {
    const t = performance.now() / 1000 * 0.3; camera.position.set(plane.x + Math.sin(t) * 30, plane.y + 9, plane.z + Math.cos(t) * 30); camera.lookAt(plane.x, plane.y, plane.z);
    if (camera.fov !== 62) { camera.fov = 62; camera.updateProjectionMatrix(); } return;
  }
  if (p.state === "car" && p.vehicle) { const v = p.vehicle; camDist = lerp(camDist, 8.2, Math.min(1, dt * 4)); const wf = 66 + Math.min(14, Math.abs(v.v) * 0.4); camFov = lerp(camFov, wf, Math.min(1, dt * 3)); if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); } const cp = Math.cos(camPitch), fx = -Math.sin(camYaw) * cp, fy = Math.sin(camPitch), fz = -Math.cos(camYaw) * cp; const px = v.x, py = 1.9, pz = v.z; let d = camDist; const hit = W.ray(px, py, pz, -fx, -fy, -fz, d + 0.3); if (hit) d = Math.max(1.5, hit.t - 0.3); camera.position.set(px - fx * d, Math.max(0.5, py - fy * d), pz - fz * d); camera.rotation.order = "YXZ"; camera.rotation.set(camPitch, camYaw, 0); SFX.listener(v.x, v.z, camYaw); sun.position.set(v.x + 55, 85, v.z + 32); sun.target.position.set(v.x, 0, v.z); sun.target.updateMatrixWorld(); return; }
  const falling = p.state !== "ground";
  const wantD = falling ? 6.5 : p.crouch ? 3.0 : aim ? 1.9 : 3.4; camDist = lerp(camDist, wantD, Math.min(1, dt * 8));
  const wantFov = (innerWidth / innerHeight < 0.9 ? 72 : 62) * (aim ? 0.72 : 1); camFov = lerp(camFov, wantFov, Math.min(1, dt * 8)); if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
  const pit = camPitch + recoil; recoil = Math.max(0, recoil - dt * 0.35);
  const cp = Math.cos(pit), fx = -Math.sin(camYaw) * cp, fy = Math.sin(pit), fz = -Math.cos(camYaw) * cp;
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw), sh = falling ? 0 : 0.55 * shoulder;
  const px = p.x + rx * sh, py = p.y + (p.crouch ? 1.2 : 1.55), pz = p.z + rz * sh;
  let d = camDist; const hit = W.ray(px, py, pz, -fx, -fy, -fz, d + 0.3); if (hit) d = Math.max(0.5, hit.t - 0.3);
  let cx = px - fx * d, cy = py - fy * d, cz = pz - fz * d; if (cy < 0.25) cy = 0.25;
  camera.position.set(cx, cy, cz); camera.rotation.order = "YXZ"; camera.rotation.set(pit, camYaw, 0);
  p.camDist = d; camDist = lerp(camDist, Math.min(camDist, d + 0.01), 1);
  SFX.listener(p.x, p.z, camYaw);
  p.g.visible = true; // hide the body if camera is almost inside
  const cd = Math.hypot(cx - p.x, cz - p.z); p.model.visible = cd > 0.9 || falling;
  // sun follows
  sun.position.set(p.x + 55, 85, p.z + 32); sun.target.position.set(p.x, 0, p.z); sun.target.updateMatrixWorld();
}

/* ───────────── bots ───────────── */
function labelSprite(name, lv, col) {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const g = cv.getContext("2d"); g.font = "bold 32px sans-serif"; g.textAlign = "center"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.8)"; const tx = "Lv" + lv + " " + name; g.strokeText(tx, 128, 42); g.fillStyle = col || "#fff"; g.fillText(tx, 128, 42);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(2.2, 0.55, 1); return s;
}
class Bot extends Actor {
  constructor(name, skin, i, prof) {
    super(name, skin, false); this.id = i; this.p = prof; this.level = Math.floor(rnd(prof.lv[0], prof.lv[1])); this.skill = prof.skill * rnd(0.93, 1.07); this.aimErr = 0.045; this.campUntil = 0; this.goal = null; this.path = []; this.mode = "plane"; this.target = null; this.think = rnd(0, 0.5);
    this.seenT = -9; this.lastSeen = null; this.reactT = 0; this.burst = 0; this.pause = 0; this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0; this.stuckT = 0; this.px = 0; this.pz = 0; this.sT = 0; this.detour = 0; this.detDir = 1;
    this.label = labelSprite(name, this.level, prof.col); this.label.position.y = 2.35; this.label.visible = false; this.g.add(this.label); this.fallTarget = null; this.jumpT = 0; this.speedMul = rnd(0.94, 1.04) * prof.speed;
    this.inB = null;
  }
  onHit(src) { if (!this.target && src) { this.target = src; this.seenT = matchT; this.reactT = 0.3; this.lastSeen = { x: src.x, z: src.z }; } }
}
function makeBots() {
  for (const b of bots) { scene.remove(b.g); const i = actors.indexOf(b); if (i >= 0) actors.splice(i, 1); } bots.length = 0;
  const names = NAMES.slice().sort(() => Math.random() - 0.5), skins = Object.keys(SKINS);
  for (let i = 0; i < NBOTS; i++) { const b = new Bot(names[i], skins[i % 4], i, pickProfile()); giveWeapon(b, "pistol"); b.ammo.light = 30; if (Math.random() < 0.4) b.band = 1; bots.push(b); actors.push(b); }
}
function pickBotTarget() {
  // choose a loot spot near the plane flight line
  const cand = W.spots.filter((s) => { const t = ((s.x - plane.sx) * plane.dx + (s.z - plane.sz) * plane.dz); const lx = plane.sx + plane.dx * t, lz = plane.sz + plane.dz * t; return t > 40 && t < 700 && Math.hypot(s.x - lx, s.z - lz) < 118; });
  const pool = cand.length ? cand : W.spots; const w = pool.map((s) => s.tier * s.tier + 0.5); let tot = w.reduce((a, b) => a + b, 0), r = Math.random() * tot; for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; } return pool[0];
}
function botsStart() {
  for (const b of bots) {
    const s = pickBotTarget(); b.fallTarget = s; const t = ((s.x - plane.sx) * plane.dx + (s.z - plane.sz) * plane.dz) / plane.sp; b.jumpT = clamp(t - rnd(1.5, 3.5), 1.5, plane.end - 1);
    b.hp = 100; b.dead = false; b.state = "plane"; b.mode = "plane"; b.g.visible = false; b.x = plane.sx; b.z = plane.sz; b.y = 130; b.armor = 0; b.kit = 0; b.band = Math.random() < 0.4 ? 1 : 0; b.kills = 0; b.dmgDealt = 0;
    b.weapons = [null, null]; b.cur2 = 0; giveWeapon(b, "pistol"); b.ammo = { light: 30, heavy: 0, shell: 0 }; b.target = null; b.path = []; b.goal = null; b.chute = false; if (b.chuteM) b.chuteM.visible = false;
    b.acts.death.stop(); b.anim = null; b.cur = null; setAnim(b, "idle");
  }
}
function wBonus(p, it) { if (it.t !== "weapon") return 0; if (p.id === "rusher" && (it.w === "shotgun" || it.w === "smg")) return 30; if (p.id === "sniper" && it.w === "rifle") return 30; return 0; }
function botEnemies(b) {
  let best = null, bd = 1e9;
  for (const t of actors) { if (t === b || t.dead || (t.state !== "ground" && t.state !== "car")) continue; const d = Math.hypot(t.x - b.x, t.z - b.z); if (d > (b.p.id === "sniper" ? 115 : 78) || d >= bd) continue; const fwdX = -Math.sin(b.yaw), fwdZ = -Math.cos(b.yaw), dot = ((t.x - b.x) * fwdX + (t.z - b.z) * fwdZ) / (d || 1); if (dot < -0.2 && d > 12 && b.mode !== "fight") continue; bd = d; best = t; }
  return best;
}
function hasLOS(b, t) { const ex = b.x, ey = b.y + 1.5, ez = b.z, tx = t.x, ty = t.y + 1.2, tz = t.z, dx = tx - ex, dy = ty - ey, dz = tz - ez, l = Math.hypot(dx, dy, dz); if (l < 0.1) return true; const h = W.ray(ex, ey, ez, dx / l, dy / l, dz / l, l - 0.3); return !h; }
function botBuildPath(b, gx, gz, gb) {
  const out = []; const cur = W.buildingAt(b.x, b.z);
  if (cur && cur !== gb) { let bi = 0, bd = 1e9; cur.route.forEach((r, i) => { const d = Math.hypot(r[0] - b.x, r[1] - b.z); if (d < bd) { bd = d; bi = i; } }); for (let i = bi; i >= 0; i--) out.push(cur.route[i]); out.push(cur.doorIn, cur.doorOut); }
  if (gb) { if (cur !== gb) out.push(gb.doorOut, gb.doorIn); let ti = 0, td = 1e9; gb.route.forEach((r, i) => { const d = Math.hypot(r[0] - gx, r[1] - gz); if (d < td) { td = d; ti = i; } }); if (cur !== gb) { for (let i = 0; i <= ti; i++) out.push(gb.route[i]); } else { /* inside the same building: go via route */ let ci = 0, cd = 1e9; gb.route.forEach((r, i) => { const d = Math.hypot(r[0] - b.x, r[1] - b.z); if (d < cd) { cd = d; ci = i; } }); if (ci <= ti) for (let i = ci; i <= ti; i++) out.push(gb.route[i]); else for (let i = ci; i >= ti; i--) out.push(gb.route[i]); } }
  out.push([gx, gz]); return out;
}
function botChooseGoal(b) {
  // 1 zone
  const zr = zone.state === "shrink" || zone.state === "final" ? zone.tr : (zone.phase >= 0 ? zone.tr : 999);
  const dz = Math.hypot(b.x - zone.tx, b.z - zone.tz);
  if (zone.phase >= 0 && (outsideZone(b.x, b.z) || dz > zr - 6 && (zone.state !== "wait" || zone.t < 25))) {
    const a = rnd(0, TAU), rr = Math.sqrt(Math.random()) * Math.max(2, zone.tr * 0.6), gx = zone.tx + Math.cos(a) * rr, gz = zone.tz + Math.sin(a) * rr, gb = W.buildingAt(gx, gz);
    b.goal = { x: gx, z: gz, kind: "zone" }; b.path = botBuildPath(b, gx, gz, gb); return;
  }
  // 2 items
  let best = null, bs = -1e9; const bw = Math.max(wrank(b.weapons[0]), wrank(b.weapons[1]));
  for (const it of items) {
    if (!it.alive) continue; const d = Math.hypot(it.x - b.x, it.z - b.z); if (d > 130) continue; let v = 0;
    if (it.t === "weapon") v = WEAP[it.w].rank > bw ? 60 + WEAP[it.w].rank * 12 : (b.weapons[1] ? -5 : 20);
    else if (it.t === "ammo") { const need = b.weapons.some((w) => w && WEAP[w.type].ammo === it.k); v = need && b.ammo[it.k] < 60 ? 38 : 2; }
    else if (it.t === "kit") v = b.kit < 2 ? 28 : 0; else if (it.t === "band") v = b.band < 3 ? 22 : 0; else v = b.armor < 50 ? 44 : 0;
    if (it.claimed && it.claimed !== b && matchT - it.claimT < 12) v -= 50; if (v <= 0) continue;
    const sc = v - d * 0.45 + rnd(-1, 1) * b.p.noise + wBonus(b.p, it); if (sc > bs) { bs = sc; best = it; }
  }
  if (best) { best.claimed = b; best.claimT = matchT; const gb = W.buildingAt(best.x, best.z); b.goal = { x: best.x, z: best.z, kind: "item", item: best }; b.path = botBuildPath(b, best.x, best.z, gb); return; }
  // 3 camper: hide inside a nearby building and wait
  if (b.p.camp && bw >= 2 && Math.random() < 0.6) { let cb = null, cd = 1e9; for (const bl of W.buildings) { const d = Math.hypot(bl.cx - b.x, bl.cz - b.z); if (d < cd && d < 140) { cd = d; cb = bl; } } if (cb) { const s = cb.route[cb.route.length - 1]; b.goal = { x: s[0], z: s[1], kind: "camp" }; b.campUntil = matchT + rnd(35, 80); b.path = botBuildPath(b, s[0], s[1], cb); return; } }
  // 4 roam to a random building / point inside zone
  const bl = W.buildings[(Math.random() * W.buildings.length) | 0]; const s = bl.spots[0] || [bl.cx, bl.cz]; b.goal = { x: s[0], z: s[1], kind: "roam" }; b.path = botBuildPath(b, s[0], s[1], bl);
}
function steerMove(b, tx, tz, spd, dt, face = true) {
  let dx = tx - b.x, dz = tz - b.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  let h = Math.atan2(dx, dz); // heading angle in world (x=sin, z=cos)
  b.sT -= dt;
  if (b.sT <= 0) { // probe obstacles, throttled
    b.sT = 0.12; const probe = (a) => { const px = Math.sin(a), pz = Math.cos(a); const r = W.ray(b.x, b.y + 0.7, b.z, px, 0, pz, 2.6); return r ? r.t : 2.6; };
    const free0 = probe(h);
    if (free0 < 2.2 && !b.inB) { let best = h, bf = free0; for (const off of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const f = probe(h + off); if (f > bf + 0.3) { bf = f; best = h + off; if (f >= 2.6) break; } } b.steerH = best; b.steerT = 0.5; } else if (free0 < 1.4 && b.inB) { let best = h, bf = free0; for (const off of [0.8, -0.8, 1.6, -1.6]) { const f = probe(h + off); if (f > bf + 0.3) { bf = f; best = h + off; } } b.steerH = best; b.steerT = 0.35; }
  }
  if (b.steerT > 0) { b.steerT -= dt; h = b.steerH; }
  if (b.detour > 0) { b.detour -= dt; h += b.detDir * 1.3; }
  const vx = Math.sin(h) * spd, vz = Math.cos(h) * spd;
  b.vx = lerp(b.vx, vx, Math.min(1, dt * 8)); b.vz = lerp(b.vz, vz, Math.min(1, dt * 8));
  b.x += b.vx * dt; b.z += b.vz * dt; W.resolve(b, b.r, 0, 1.75);
  if (face) { b.yaw = lerpAngle(b.yaw, Math.atan2(-b.vx, -b.vz), Math.min(1, dt * 8)); }
  // stuck detection
  b.stuckT += dt; if (b.stuckT > 0.8) { const m = Math.hypot(b.x - b.px, b.z - b.pz); if (m < 0.35 * spd / 3) { b.detour = 0.9; b.detDir = Math.random() < 0.5 ? 1 : -1; b.stuckN = (b.stuckN || 0) + 1; if (b.stuckN > 3) { b.goal = null; b.path = []; b.stuckN = 0; } } else b.stuckN = 0; b.px = b.x; b.pz = b.z; b.stuckT = 0; }
}
function botUpdate(b, dt) {
  if (b.dead) { b.mixer.update(dt); return; }
  const dPl = Math.hypot(b.x - player.x, b.z - player.z);
  if (b.state === "plane") {
    if (matchT >= b.jumpT) { const p = planeAt(matchT); b.x = p.x; b.z = p.z; b.y = plane.y - 3; b.vy = 0; b.state = "fall"; b.g.visible = true; setAnim(b, "jump", 1, 0.1); }
    else return;
  }
  b.g.visible = dPl < 150 || b.state !== "ground";
  if (b.state === "fall" || b.state === "chute") {
    const tg = b.fallTarget; const dx = tg.x - b.x, dz = tg.z - b.z, d = Math.hypot(dx, dz) || 1, hs = b.state === "fall" ? 19 : 12.5;
    const sp = Math.min(hs, d / 0.8 + 1); b.x += dx / d * sp * dt; b.z += dz / d * sp * dt;
    if (b.state === "fall") { b.vy = Math.max(b.vy - 22 * dt, -44); if (b.y < 55 + rnd(0, 15)) openChute(b); } else b.vy = lerp(b.vy, -6.2, Math.min(1, dt * 3));
    b.y += b.vy * dt; b.yaw = Math.atan2(-dx, -dz); b.model.rotation.y = b.yaw + Math.PI; if (b.y <= 0) { landActor(b); b.mode = "loot"; b.think = 0.2; }
    b.g.position.set(b.x, Math.max(b.y, 0), b.z); b.mixer.update(dt); return;
  }
  updateAmmo(b, dt);
  b.inB = null; if (((b.id + (matchT * 4 | 0)) & 3) === 0) b.inB = W.buildingAt(b.x, b.z); else b.inB = b.lastB || null; b.lastB = b.inB;
  // zone damage
  if (zone.dps > 0 && outsideZone(b.x, b.z)) { b.zt = (b.zt || 0) + dt; if (b.zt >= 1) { b.zt -= 1; damage(b, zone.dps, null, false, "Zone"); if (b.dead) return; } }
  // thinking
  b.think -= dt;
  if (b.think <= 0) {
    b.think = 0.28 + Math.random() * 0.12;
    // perception
    let t = botEnemies(b), seen = false;
    if (t && hasLOS(b, t)) { seen = true; if (b.target !== t) { b.target = t; b.reactT = rnd(b.p.react[0], b.p.react[1]); } b.seenT = matchT; b.lastSeen = { x: t.x, z: t.z }; }
    else if (b.target && (b.target.dead || matchT - b.seenT > b.p.memory)) { b.target = null; }
    if (!seen) { // hear gunfire
      if (!b.target) for (let i = noiseEvents.length - 1; i >= 0; i--) { const n = noiseEvents[i]; if (matchT - n.t > 1.2) break; if (n.by === b) continue; const d = Math.hypot(n.x - b.x, n.z - b.z); if (d < 80 && Math.random() < 0.3 && b.mode !== "heal") { b.lastSeen = { x: n.x, z: n.z }; b.seenT = matchT; b.mode = "hunt"; b.goal = { x: n.x, z: n.z, kind: "hunt" }; b.path = botBuildPath(b, n.x, n.z, W.buildingAt(n.x, n.z)); break; } }
    }
    if (b.target && matchT - b.seenT < 1.2 && b.w && (b.w.mag > 0 || b.ammo[WEAP[b.w.type].ammo] > 0)) b.mode = "fight";
    else if (b.mode === "fight") { b.mode = b.lastSeen && matchT - b.seenT < 4.5 ? "hunt" : "loot"; if (b.mode === "hunt") { b.goal = { x: b.lastSeen.x, z: b.lastSeen.z, kind: "hunt" }; b.path = botBuildPath(b, b.lastSeen.x, b.lastSeen.z, W.buildingAt(b.lastSeen.x, b.lastSeen.z)); } else b.goal = null; }
    if (b.mode !== "fight") {
      if (b.hp < b.p.heal && b.healT <= 0 && (b.kit || b.band) && Math.random() < b.p.healP && (!b.target || matchT - b.seenT > 3)) { b.mode = "heal"; useHeal(b, b.kit ? "kit" : "band"); }
      if (b.mode === "heal" && b.healT <= 0) b.mode = "loot";
      if (b.mode === "hunt" && (!b.goal || b.goal.kind !== "hunt" || matchT - b.seenT > 6)) b.mode = "loot";
      if (b.mode === "loot") { // reselect when needed / periodically for urgent things
        const urgent = zone.phase >= 0 && (outsideZone(b.x, b.z) || Math.hypot(b.x - zone.tx, b.z - zone.tz) > zone.tr - 6 && (zone.state !== "wait" || zone.t < 25));
        const campHold = b.goal && b.goal.kind === "camp" && matchT < b.campUntil && !urgent;
        if (!campHold && (!b.goal || (urgent && b.goal.kind !== "zone") || (b.goal.kind === "item" && !b.goal.item.alive) || (b.goal.kind === "camp" && matchT >= b.campUntil))) botChooseGoal(b);
      }
    }
    // weapon management
    if (b.w && b.w.mag <= 0 && !b.reloading) { if (b.ammo[WEAP[b.w.type].ammo] > 0) startReload(b); else { const o = b.cur2 ^ 1; if (b.weapons[o] && (b.weapons[o].mag > 0 || b.ammo[WEAP[b.weapons[o].type].ammo] > 0)) { b.cur2 = o; setWeaponModel(b); } } }
    if (b.mode !== "fight" && b.w && b.w.mag < WEAP[b.w.type].mag * 0.5 && !b.reloading) startReload(b);
    // better weapon in second slot
    if (b.weapons[1] && wrank(b.weapons[1]) > wrank(b.weapons[0]) && b.cur2 === 0 && (b.weapons[1].mag > 0 || b.ammo[WEAP[b.weapons[1].type].ammo] > 0)) { b.cur2 = 1; setWeaponModel(b); }
    // item pickup
    if (b.goal && b.goal.kind === "item" && b.goal.item.alive && Math.hypot(b.goal.item.x - b.x, b.goal.item.z - b.z) < 1.9) {
      const it = b.goal.item; let ok = false;
      if (it.t === "weapon") { if (WEAP[it.w].rank > Math.max(wrank(b.weapons[0]), wrank(b.weapons[1])) || !b.weapons[1]) { giveWeapon(b, it.w, it.mag); ok = true; } else ok = true; } else ok = applyItem(b, it);
      if (ok) { removeItem(it); if (dPl < 35) SFX.pickup("ammo"); } b.goal = null; if (b.weapons[0] && b.weapons[1] && wrank(b.weapons[1]) > wrank(b.weapons[0])) { b.cur2 = 1; setWeaponModel(b); }
    }
    for (const it of items) if (it.alive && it.t !== "weapon" && Math.abs(it.x - b.x) < 1.2 && Math.abs(it.z - b.z) < 1.2) { if (it.t === "ammo" && b.weapons.some((w) => w && WEAP[w.type].ammo === it.k) && applyItem(b, it)) removeItem(it); else if (it.t !== "ammo" && applyItem(b, it)) removeItem(it); }
  }
  // actions per frame
  let spd = 0, moved = false;
  if (b.healT > 0) { b.vx *= 0.9; b.vz *= 0.9; }
  else if (b.mode === "fight" && b.target && !b.target.dead) {
    const t = b.target, dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz);
    b.yaw = lerpAngle(b.yaw, want, Math.min(1, dt * 9));
    b.reactT -= dt;
    const D = b.w ? WEAP[b.w.type] : null; const pref = (D ? (b.w.type === "shotgun" ? 9 : b.w.type === "smg" ? 18 : 30) : 20) * b.p.pref;
    b.strafeT -= dt; if (b.strafeT <= 0) { b.strafe = -b.strafe; b.strafeT = rnd(0.8, 2.2); }
    let vxw = 0, vzw = 0; const nx = dx / (d || 1), nz = dz / (d || 1);
    const fleeing = b.p.flee && b.hp < 32; if (fleeing) { vxw -= nx * 1.4; vzw -= nz * 1.4; }
    else if (d > pref + 6) { vxw += nx; vzw += nz; } else if (d < pref - 6) { vxw -= nx * 0.9; vzw -= nz * 0.9; }
    vxw += -nz * b.strafe * 0.7 * b.p.strafe; vzw += nx * b.strafe * 0.7 * b.p.strafe; const vl = Math.hypot(vxw, vzw) || 1;
    b.vx = lerp(b.vx, vxw / vl * (fleeing ? 4.6 : 3.0) * b.speedMul, Math.min(1, dt * 6)); b.vz = lerp(b.vz, vzw / vl * (fleeing ? 4.6 : 3.0) * b.speedMul, Math.min(1, dt * 6)); b.x += b.vx * dt; b.z += b.vz * dt; W.resolve(b, b.r, 0, 1.75);
    // fire
    if (!fleeing && b.reactT <= 0 && D && !b.reloading && matchT - b.seenT < 0.5 && d < D.range * 0.9) {
      b.burst -= dt; if (b.burst <= -b.pause) { b.burst = (D.auto ? rnd(0.5, 1.4) : rnd(0.3, 0.8)) * b.p.burst; b.pause = rnd(0.3, 0.9) / b.skill; }
      if (b.burst > 0) { b.aimErr = ((0.02 + d * 0.0012) / b.skill) * b.p.aimMul + (Math.hypot(b.vx, b.vz) > 1 ? 0.012 : 0); const ex = b.x, ey = b.y + 1.5, ez = b.z, tx = t.x, ty = t.y + 1.25 + (Math.random() < 0.18 ? 0.35 : 0), tz = t.z, l = Math.hypot(tx - ex, ty - ey, tz - ez); b.aim = false; tryFire(b, ex - Math.sin(b.yaw) * 0.3, ey - 0.1, ez - Math.cos(b.yaw) * 0.3, (tx - ex) / l, (ty - ey) / l, (tz - ez) / l); }
    }
    spd = Math.hypot(b.vx, b.vz); moved = true;
  } else if (b.path.length) {
    const wp = b.path[0], d = Math.hypot(wp[0] - b.x, wp[1] - b.z); const run = b.mode === "zone" || (b.goal && b.goal.kind === "zone") || b.mode === "hunt";
    if (d < 0.9) b.path.shift(); else { spd = (b.inB ? 2.6 : run ? 5.1 : 4.2) * b.speedMul; steerMove(b, wp[0], wp[1], spd, dt); moved = true; spd = Math.hypot(b.vx, b.vz); }
    if (!b.path.length && b.goal && b.goal.kind !== "item" && b.goal.kind !== "camp") { b.goal = null; }
  } else { b.vx *= 0.8; b.vz *= 0.8; if (b.mode === "loot" && !b.goal) { b.think = Math.min(b.think, 0.05); } }
  // anim + audio
  b.model.rotation.y = b.yaw + Math.PI;
  const sp = Math.hypot(b.vx, b.vz);
  if (dPl < 85) {
    if (sp > 3.6) setAnim(b, "run", clamp(sp / 5.0, 0.7, 1.4)); else if (sp > 0.5) setAnim(b, "walk", clamp(sp / 2.4, 0.6, 1.4)); else setAnim(b, "idle", 1);
    b.mixer.update(dt);
    if (sp > 0.8 && dPl < 55) { b.stepD += sp * dt; if (b.stepD > (sp > 3.6 ? 1.9 : 1.3)) { b.stepD = 0; SFX.step(W.surfaceAt(b.x, b.z), b.x, b.z, false, sp > 3.6); } }
  }
  b.g.position.set(b.x, b.y, b.z);
  // label
  const showL = dPl < 38 && b.g.visible; b.label.visible = showL;
}

/* ───────────── bullets / effects update ───────────── */
function updateFx(dt) {
  burst.update(dt);
  for (const t of tracers) if (t.t > 0) { t.t -= dt; if (t.t <= 0) t.m.visible = false; }
  for (const f of flashes) if (f.t > 0) { f.t -= dt; if (f.t <= 0) f.s.visible = false; }
}

/* ───────────── HUD ───────────── */
let hitT = 0;
function hitMarker(head) { const h = $("hitm"); h.classList.toggle("hs", !!head); h.classList.add("on"); clearTimeout(hitT); hitT = setTimeout(() => h.classList.remove("on"), 120); }
function banner(t, s) { const b = $("banner"); b.innerHTML = t + (s ? "<small>" + s + "</small>" : ""); b.classList.add("on"); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove("on"), 2600); }
function msg(t) { const m = $("msg"); m.textContent = t; m.classList.add("on"); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove("on"), 1600); }
function feed(t, me) { const f = $("feed"), d = document.createElement("div"); d.textContent = t; if (me) d.className = "me"; f.appendChild(d); while (f.children.length > 4) f.removeChild(f.firstChild); setTimeout(() => d.remove(), 6000); }
function showDmgDir(a) { const root = $("dmgdir"); const i = document.createElement("i"); i.style.transform = `rotate(${-a}rad)`; root.appendChild(i); requestAnimationFrame(() => { i.style.opacity = 1; setTimeout(() => { i.style.opacity = 0; }, 350); }); setTimeout(() => i.remove(), 1200); }
function updateAmmoUI() { const p = player, w = p.w; if (!w) { $("wn").textContent = "UNARMED"; $("am").textContent = "-"; $("ar").textContent = ""; } else { const D = WEAP[w.type]; $("wn").textContent = D.name; $("am").textContent = w.mag; $("ar").textContent = "/ " + p.ammo[D.ammo]; }
  for (let i = 0; i < 2; i++) { const s = $("s" + i), ww = p.weapons[i]; s.innerHTML = ww ? WEAP[ww.type].name + "<small>" + ww.mag + " / " + p.ammo[WEAP[ww.type].ammo] + "</small>" : "—"; s.classList.toggle("sel", p.cur2 === i); } }
function updateConsUI() { $("nKit").textContent = player.kit; $("nBand").textContent = player.band; }
function setHud(on) { document.body.classList.toggle("play", on); }
const GROUND_TB = ["bFire", "bAim", "bJump", "bCrouch", "bReload", "bKit", "bBand"], CAR_TB = ["bJump", "bDrive"];
function showTb(ids) { for (const id of ["bFire", "bAim", "bJump", "bCrouch", "bReload", "bPick", "bKit", "bBand", "bDrive"]) $(id).classList.toggle("show", ids.includes(id)); }
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; const p = player;
  $("hpfill").style.width = clamp(p.hp, 0, 100) + "%"; $("hpnum").textContent = Math.ceil(p.hp) + (p.armor > 0 ? "  ·  🛡 " + Math.ceil(p.armor) : ""); $("arfill").style.width = clamp(p.armor, 0, 100) + "%";
  $("cross").style.setProperty("--s", (p.aim ? 3 : 6) + (p.moving ? 4 : 0) + recoil * 120 + "px");
  const bd2 = $("bDrive"); if (p.state === "car") { bd2.classList.add("show"); bd2.innerHTML = "EXIT"; } else if (nearVeh && !nearItem && phase === "play" && p.state === "ground") { bd2.classList.add("show"); bd2.innerHTML = "DRIVE<br><small style='font-size:.7em'>" + nearVeh.def.name + "</small>"; } else bd2.classList.remove("show");
  if (p.state === "car") { const v = p.vehicle; if (v) { $("wn").textContent = v.def.name + " · HP " + Math.max(0, Math.round(v.hp)); $("am").textContent = Math.round(Math.abs(v.v) * 3.6); $("ar").textContent = "km/h"; } }
  const bp = $("bPick"); if (nearItem && nearItem.alive && phase === "play" && p.state === "ground") { bp.classList.add("show"); bp.innerHTML = "PICK UP<br><small style='font-size:.7em'>" + nearItem.label + "</small>"; } else bp.classList.remove("show");
  if (!touch) { const pr = $("ping"); if (p.state === "car") { pr.style.opacity = 1; pr.textContent = "[F] Exit vehicle"; } else if (nearItem && nearItem.alive) { pr.style.opacity = 1; pr.textContent = "[F] Pick up " + nearItem.label; } else if (nearVeh) { pr.style.opacity = 1; pr.textContent = "[F] Drive " + nearVeh.def.name; } else pr.style.opacity = 0; }
  if (hudT <= 0) {
    hudT = 0.12; drawMini($("mm"), 1, player.x, player.z, camYaw, 0.9);
    const zc = $("zonec");
    if (zone.phase >= 0) { const out = outsideZone(p.x, p.z); zc.style.opacity = 1; zc.classList.toggle("warn", out || zone.state === "shrink"); zc.textContent = (out ? "⚠ OUTSIDE ZONE  " : "") + (zone.state === "wait" ? "ZONE CLOSES IN " + Math.ceil(zone.t) + "s" : zone.state === "shrink" ? "ZONE SHRINKING " + Math.ceil(zone.t) + "s" : "FINAL ZONE"); } else { zc.style.opacity = phase === "play" && matchT < 45 ? 1 : 0; zc.textContent = "ZONE MARKS IN " + Math.max(0, Math.ceil(30 - Math.max(0, matchT - planeJumpT))) + "s"; zc.classList.remove("warn"); }
    const z = nearestZone(p.x, p.z); $("loc").textContent = z ? "📍 " + z.name : "📍 WILDERNESS";
  }
}
/* minimap */
const mapCv = document.createElement("canvas"); mapCv.width = mapCv.height = 1400; const MAPR = ISLAND_R + 25;
function drawStaticMap() {
  const g = mapCv.getContext("2d"), k = 1400 / (MAPR * 2); g.fillStyle = "#1c5f86"; g.fillRect(0, 0, 1400, 1400); g.save(); g.translate(700, 700); g.scale(k, k);
  g.fillStyle = "#e0cf9a"; g.beginPath(); g.arc(0, 0, ISLAND_R - 6, 0, TAU); g.fill(); g.fillStyle = "#6f9f4a"; g.beginPath(); g.arc(0, 0, ISLAND_R - 24, 0, TAU); g.fill();
  g.fillStyle = "rgba(30,90,40,.35)"; for (const z of W.zones) if (z.name.includes("WOODS") || z.name.includes("PINE")) { g.beginPath(); g.arc(z.x, z.z, z.r, 0, TAU); g.fill(); }
  for (const r of W.rects) if (r.kind === "f") { g.fillStyle = "#c9b45a"; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }
  for (const r of W.roads) { g.fillStyle = r.type === "dirt" ? "#a98a5e" : "#5b5e66"; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }
  for (const b of W.buildings) { g.fillStyle = b.tier >= 3 ? "#c79a4a" : b.tier === 2 ? "#cfd2d8" : "#e8e2d2"; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }
  g.restore();
  g.font = "bold 28px sans-serif"; g.textAlign = "center"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.75)"; g.fillStyle = "#fff";
  for (const z of W.zones) { const x = 700 + z.x * k, y = 700 + z.z * k; g.strokeText(z.name, x, y); g.fillText(z.name, x, y); }
}
function drawMini(cv, scale, cx, cz, rot, zoom, big) {
  const g = cv.getContext("2d"), s = cv.width; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s, s); g.fillStyle = "#1c5f86"; g.fillRect(0, 0, s, s);
  g.save(); g.translate(s / 2, s / 2);
  let k; if (big) { k = s / (MAPR * 2); g.scale(k, k); g.translate(0, 0); g.drawImage(mapCv, -MAPR, -MAPR, MAPR * 2, MAPR * 2); }
  else { k = s / 2 / (70 / zoom); g.rotate(rot); g.scale(k, k); g.translate(-cx, -cz); g.drawImage(mapCv, -MAPR, -MAPR, MAPR * 2, MAPR * 2); }
  // zone
  g.lineWidth = (big ? 3 : 2) / k; g.strokeStyle = "#3b82f6"; g.beginPath(); g.arc(zone.cx, zone.cz, zone.r, 0, TAU); g.stroke();
  if (zone.phase >= 0) { g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(zone.tx, zone.tz, zone.tr, 0, TAU); g.stroke(); }
  g.fillStyle = "rgba(60,110,255,.22)"; g.beginPath(); g.rect(-700, -700, 1400, 1400); g.arc(zone.cx, zone.cz, zone.r, 0, TAU, true); g.fill("evenodd");
  for (const v of vehicles) if (!v.dead) { g.fillStyle = "#fb923c"; g.fillRect(v.x - (big ? 3.5 : 2.2), v.z - (big ? 3.5 : 2.2), big ? 7 : 4.4, big ? 7 : 4.4); }
  for (const d of drops) { g.fillStyle = "#ff3030"; g.beginPath(); g.moveTo(d.x, d.z - (big ? 9 : 5)); g.lineTo(d.x + (big ? 7 : 4), d.z); g.lineTo(d.x, d.z + (big ? 9 : 5)); g.lineTo(d.x - (big ? 7 : 4), d.z); g.closePath(); g.fill(); }
  g.restore();
  g.save(); g.translate(s / 2, s / 2); let px = 0, py = 0;
  if (big) { px = player.x * k; py = player.z * k; g.translate(px, py); g.rotate(-camYaw); } else g.rotate(0);
  g.fillStyle = "#ffd23f"; g.strokeStyle = "#000"; g.lineWidth = 2; const a = (big ? 9 : s * 0.05);
  g.beginPath(); g.moveTo(0, -a * 1.2); g.lineTo(a * 0.8, a); g.lineTo(0, a * 0.5); g.lineTo(-a * 0.8, a); g.closePath(); g.fill(); g.stroke();
  if (!big) { g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s * 0.45, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.closePath(); g.fill(); }
  g.restore();
}
function openBigMap() { if (phase !== "play" && phase !== "plane") return; setPaused(true, true); $("bigmap").classList.add("on"); drawMini($("bm"), 1, 0, 0, 0, 1, true); }
$("bmClose").onclick = () => { $("bigmap").classList.remove("on"); setPaused(false); };

/* ───────────── match flow ───────────── */
let alive = TOTAL, planeJumpT = 0, startedAt = 0, menuC = { x: 48, z: 16 };
function setPaused(v, silent) { paused = v; if (!v) { $("pause").classList.remove("on"); if (!touch && phase !== "menu") renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock(); } }
function setPause(v) { if (v) { if (paused) return; setPaused(true); $("pause").classList.add("on"); document.exitPointerLock && document.exitPointerLock(); } else setPaused(false); }
function startMatch() {
  SFX.init(); SFX.music(false); SFX.plane(true);
  clearItems(); populateLoot(); newPlayer(); makeBots(); zoneReset(); spawnVehicles(); clearDrops();
  alive = TOTAL; matchT = 0; nextDropT = 1e9; paused = false; planeStart(); botsStart(); noiseEvents.length = 0;
  player.state = "plane"; player.g.visible = false; player.dead = false; player.x = plane.x; player.z = plane.z; player.y = plane.y; planeJumpT = 0;
  phase = "plane"; setHud(true); $("menu").classList.remove("on"); $("result").classList.remove("on");
  $("alive").textContent = alive; $("kills").textContent = 0; $("feed").innerHTML = ""; updateAmmoUI(); updateConsUI();
  showTb(["bJump"]); $("bJump").textContent = "JUMP"; $("hud").style.display = "block";
  banner("DEPLOYING", "Tap JUMP to leave the plane · pick your landing spot"); startedAt = performance.now();
  btn.fire = btn.aim = false; camYaw = Math.atan2(-plane.dx, -plane.dz); camPitch = -0.2;
  if (!touch) renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
}
function endMatch(won) {
  if (phase === "over" || phase === "dead") return; phase = "dead";
  const place = won ? 1 : player.place || alive + 1;
  SAVE.games++; SAVE.kills += player.kills; if (won) SAVE.wins++; SAVE.best = Math.min(SAVE.best || 99, place); persist();
  GH.score(Math.max(0, player.kills * 100 + (25 - place) * 20 + (won ? 500 : 0)));
  if (won) { SFX.win(); banner("WINNER WINNER!", "Last one standing"); } else SFX.lose();
  btn.fire = false; document.exitPointerLock && document.exitPointerLock();
  setTimeout(() => {
    phase = "over"; setHud(false);
    $("rt").textContent = won ? "WINNER WINNER!" : "ELIMINATED"; $("rp").textContent = "#" + place; $("rk").textContent = player.kills; $("rd").textContent = Math.round(player.dmgDealt); $("rs").textContent = fmtT(matchT - planeJumpT);
    $("result").classList.add("on"); SFX.music(true);
  }, won ? 2500 : 2600);
}
function toMenu() { phase = "menu"; setHud(false); paused = false; $("result").classList.remove("on"); $("pause").classList.remove("on"); showMenu(); }
function showMenu() {
  clearVehicles(); clearDrops(); SFX.engine(false);
  phase = "menu"; SFX.music(true); setHud(false); planeG.visible = false; zoneWall.visible = false; zoneRing.visible = false; clearItems(); makeBots(); for (const b of bots) b.g.visible = false;
  if (player) { scene.remove(player.g); actors.splice(actors.indexOf(player), 1); } player = new Actor("You", SAVE.skin, true); actors.push(player); player.state = "ground"; player.x = menuC.x; player.z = menuC.z; player.g.visible = true; player.g.position.set(menuC.x, 0, menuC.z); player.model.rotation.y = 0.6; giveWeapon(player, "rifle"); setAnim(player, "idle"); player.yaw = 0;
  buildMenuUI(); $("menu").classList.add("on"); $("hud").style.display = "none";
}
function buildMenuUI() {
  const sk = $("skins"); sk.innerHTML = ""; for (const k in SKINS) { const b = document.createElement("button"); b.className = "pill" + (SAVE.skin === k ? " sel" : ""); b.textContent = SKINS[k]; b.onclick = () => { SFX.init(); SFX.click(); SAVE.skin = k; persist(); showMenu(); }; sk.appendChild(b); }
  const q = $("quals"); q.innerHTML = ""; for (const k of ["low", "med", "high"]) { const b = document.createElement("button"); b.className = "pill" + (SAVE.q === k ? " sel" : ""); b.textContent = "GRAPHICS: " + k.toUpperCase(); b.style.display = SAVE.q === k ? "" : "none"; b.onclick = () => { SFX.init(); SFX.click(); SAVE.q = k; persist(); applyQuality(); buildMenuUI(); }; q.appendChild(b); }
  // cycle button instead of three
  const cyc = document.createElement("button"); cyc.className = "pill"; cyc.textContent = "GRAPHICS: " + SAVE.q.toUpperCase() + "  ⟳"; cyc.onclick = () => { SFX.init(); SFX.click(); SAVE.q = SAVE.q === "low" ? "med" : SAVE.q === "med" ? "high" : "low"; persist(); applyQuality(); buildMenuUI(); }; q.innerHTML = ""; q.appendChild(cyc);
  $("mstats").textContent = `BEST PLACE ${SAVE.best >= 99 ? "—" : "#" + SAVE.best}  ·  WINS ${SAVE.wins}  ·  KILLS ${SAVE.kills}  ·  MATCHES ${SAVE.games}`;
  $("hintk").textContent = touch ? "Left thumb: move (push fully to sprint) · Right thumb: look · FIRE button: shoot while dragging to aim · AIM zooms · PICK UP appears near loot." : "WASD move · Shift sprint · Mouse look · LMB fire · RMB aim · Space jump · C crouch · R reload · F pick up · 1/2 weapons · H medkit · G bandage · M map · Esc pause";
  $("deploy").disabled = false;
}
function persist() { GH.save(SAVE); }
function buildSens() { const r = $("sens"); r.innerHTML = ""; for (const [n, v] of [["LOW", 0.6], ["MEDIUM", 1], ["HIGH", 1.5]]) { const b = document.createElement("button"); b.className = "pill" + (SAVE.sens === v ? " sel" : ""); b.textContent = "SENS " + n; b.onclick = () => { SAVE.sens = v; sens = v; persist(); buildSens(); }; r.appendChild(b); } }

/* ───────────── main loop ───────────── */
let sndT = 0, roofT = 0;
function frame(dt, time) {
  if (phase === "loading") return;
  if (!paused) {
    if (phase === "plane" || phase === "play" || phase === "dead") {
      matchT += dt;
      if (phase === "plane") {
        const p = planeAt(matchT); plane.x = p.x; plane.z = p.z; planeG.position.set(plane.x, plane.y, plane.z); player.x = plane.x; player.z = plane.z; player.y = plane.y;
        if (matchT >= plane.end - 1) dropPlayer();
        if (matchT > 2.5 && matchT < 3) $("bJump").style.borderColor = "#4ade80";
      } else if (planeG.visible) { const p = planeAt(matchT); planeG.position.set(p.x, plane.y, p.z); if (matchT > plane.end + 3) planeG.visible = false; }
      if (phase === "play" && player.state === "ground" && !planeJumpT) { planeJumpT = matchT; zoneStartT = matchT; }
      if (planeJumpT === 0 && phase === "play") planeJumpT = matchT;
      if (phase === "play" && zone.phase < 0 && planeJumpT && matchT - planeJumpT > 30) { zoneNextPhase(); nextDropT = matchT + 45; }
      if (phase === "play" && matchT >= nextDropT && drops.length < 3) { spawnDrop(); nextDropT = matchT + rnd(75, 100); }
      if (phase === "play") updateDrops(dt);
      if (phase === "play" || phase === "dead") for (const v of vehicles) { if (v.driver === null && !v.dead && Math.abs(v.v) > 0.05) driveVehicle(v, 0, 0, true, dt, null); }
      if (phase === "play" || phase === "dead") { updateZone(dt); }
      if (phase === "play") { updatePlayer(dt); }
      else if (phase === "dead") { player.mixer.update(dt); }
      for (const b of bots) botUpdate(b, dt);
      updateFx(dt);
      // item visuals
      sndT -= dt; if (sndT <= 0) { sndT = 0.25; for (const it of items) if (it.alive) { const d = Math.hypot(it.x - player.x, it.z - player.z); it.mesh.visible = d < 48; } while (noiseEvents.length && matchT - noiseEvents[0].t > 2) noiseEvents.shift(); }
      for (const it of items) if (it.alive && it.mesh.visible) it.mesh.rotation.y += dt * 1.4;
      roofT -= dt; if (roofT <= 0) { roofT = 0.15; const inB = player.inB; for (const b of W.buildings) if (b.roof) b.roof.visible = b !== inB; }
      if (W.windmill) W.windmill.rotation.z += dt * 0.5;
      updateHud(dt);
    }
    if (phase === "menu" || phase === "over") { player.mixer.update(dt); }
    // gentle world animation
    for (const c of W.clouds) { c.position.x += dt * 1.2; if (c.position.x > 600) c.position.x = -600; }
  }
  updateCamera(paused ? 0 : dt);
  W.sky.position.copy(camera.position);
  SFX.update(paused ? 0 : dt);
}
let zoneStartT = 0;

/* ───────────── boot ───────────── */
(async function boot() {
  GH.load((d) => { if (d && typeof d === "object") Object.assign(SAVE, d); if (!QS[SAVE.q]) SAVE.q = "med"; sens = SAVE.sens || 1; applyQuality(); });
  await new Promise((r) => setTimeout(r, 750));
  Q = QS[SAVE.q]; Q = Object.assign({}, Q);
  try { await loadAll(); } catch (e) { $("ltxt").textContent = "FAILED TO LOAD: " + e.message; console.error(e); return; }
  $("ltxt").textContent = "BUILDING ISLAND…"; await new Promise((r) => setTimeout(r, 30));
  // character scale: ~1.78 m tall
  { const probe = A.char.Matt.scene.clone(true); probe.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(probe, true); CS = 1.78 / Math.max(0.5, bb.max.y - bb.min.y); }
  for (const k in WFILE) { const bb = new THREE.Box3().setFromObject(A.wpn[WFILE[k]].scene); wInfo[k] = { z: bb.max.z, y: (bb.min.y + bb.max.y) / 2 }; }
  W = buildWorld(scene, A, Q); window.__W = W;
  drawStaticMap(); bindButtons(); buildSens();
  window.__dz = { get player() { return player; }, bots, items, zone, W, THREE, scene, camera, get phase() { return phase; }, startMatch, dropPlayer, vehicles, drops, spawnDrop, enterVehicle, exitVehicle, spawnVehicles, kill, SFX, actors, tryFire, camRay, damage, botChooseGoal, get matchT() { return matchT; }, set matchT(v) { matchT = v; }, set cam(v) { } };
  $("loading").classList.remove("on"); showMenu(); GH.ready();
  S.onFrame(frame);
})();
$("deploy").onclick = () => { SFX.init(); SFX.click(); startMatch(); };
$("again").onclick = () => { SFX.click(); toMenu(); startMatch(); };
$("toMenu").onclick = () => { SFX.click(); toMenu(); };
$("resume").onclick = () => { SFX.click(); setPause(false); };
$("quit").onclick = () => { SFX.click(); $("pause").classList.remove("on"); paused = false; if (phase === "play" || phase === "plane") { SFX.fall(0); SFX.plane(false); toMenu(); } };
document.addEventListener("pointerdown", () => SFX.init(), { once: false, capture: true });
