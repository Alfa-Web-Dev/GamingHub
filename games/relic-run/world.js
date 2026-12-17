/* Relic Run world builders. Real CC0 models (KayKit Dungeon Remastered + Medieval Hexagon + Adventurers/Skeletons packs by Kay Lousberg)
   are baked into merged meshes per path segment; layout, lighting, sky and dressing are original code. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const PW = 8, LANE_T = [-2.4, 0, 2.4], TILE = 4, PLAZA = 8;
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

/* ───── asset loading ───── */
export const DUN = "floor_tile_large floor_tile_large_rocks floor_tile_small_broken_A floor_tile_small_weeds_A floor_dirt_large floor_dirt_large_rocky wall wall_arched wall_broken wall_cracked wall_doorway wall_half wall_pillar wall_corner wall_window_open wall_archedwindow_open wall_gated wall_endcap pillar pillar_decorated column barrier barrier_half barrier_column rubble_half rubble_large floor_tile_big_spikes stairs stairs_walled torch_lit torch_mounted banner_patternA_red banner_patternA_blue banner_patternA_green banner_thin_red banner_thin_blue banner_triple_red banner_triple_blue coin coin_stack_large coin_stack_medium chest_gold chest crates_stacked barrel_large box_stacked floor_foundation_allsides sword_shield_gold key candle_lit".split(" ");
export const HEX = "trees_A_large trees_A_medium trees_A_small trees_B_large trees_B_medium trees_B_small tree_single_A tree_single_B rock_single_A rock_single_B rock_single_C rock_single_D rock_single_E hills_A_trees hills_B_trees hills_C_trees hills_A hills_B hills_C mountain_A mountain_B mountain_C mountain_A_grass mountain_B_grass mountain_C_grass mountain_A_grass_trees mountain_B_grass_trees mountain_C_grass_trees hill_single_A hill_single_B hill_single_C cloud_big cloud_small waterplant_A waterplant_B waterplant_C".split(" ");
export const CHARS = ["Rogue_Hooded", "Barbarian", "Knight", "Mage"], SKELS = ["Skeleton_Warrior", "Skeleton_Minion", "Skeleton_Rogue"];
export const A = { char: {}, skel: {} };
export let matDun, matHex; const bake = { dun: {}, hex: {} };
export async function loadAssets(onProg) {
  const loader = new GLTFLoader(), jobs = [];
  DUN.forEach((n) => jobs.push(["dun", n, `assets/dun/${n}.glb`])); HEX.forEach((n) => jobs.push(["hex", n, `assets/hex/${n}.gltf`]));
  CHARS.forEach((n) => jobs.push(["char", n, `assets/char/${n}.glb`])); SKELS.forEach((n) => jobs.push(["skel", n, `assets/skel/${n}.glb`]));
  let done = 0, next = 0; const raw = { dun: {}, hex: {} };
  const worker = async () => { while (next < jobs.length) { const [g, n, u] = jobs[next++]; const r = await loader.loadAsync(u); if (g === "dun" || g === "hex") raw[g][n] = r; else A[g][n] = r; onProg && onProg(++done / jobs.length); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  for (const g of ["dun", "hex"]) {
    let shared = null;
    for (const n in raw[g]) {
      const sc = raw[g][n].scene; sc.updateMatrixWorld(true); const parts = [];
      sc.traverse((o) => {
        if (!o.isMesh) return; if (!shared) { shared = o.material; if (shared.map) { shared.map.anisotropy = 4; } shared.roughness = 0.9; shared.metalness = 0; }
        const ge = o.geometry.clone(); ge.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(ge.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") ge.deleteAttribute(k);
        if (!ge.attributes.uv) ge.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(ge.attributes.position.count * 2), 2));
        parts.push(ge);
      });
      bake[g][n] = parts;
    }
    if (g === "dun") matDun = shared; else matHex = shared;
  }
  matDun.side = THREE.FrontSide; matHex.side = THREE.FrontSide;
}
export function modelSize(g, n) { const b = new THREE.Box3(); for (const ge of bake[g][n]) { ge.computeBoundingBox(); b.union(ge.boundingBox); } return b.getSize(new THREE.Vector3()); }

/* ───── batch: place many baked models, then merge into one mesh per atlas ───── */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class Batch {
  constructor() { this.d = []; this.h = []; this.tris = 0; }
  add(set, name, x, y, z, ry = 0, sc = 1, rx = 0, rz = 0) {
    const parts = bake[set][name]; if (!parts) { console.warn("missing model", name); return; }
    if (typeof sc === "number") _s.set(sc, sc, sc); else _s.set(sc[0], sc[1], sc[2]);
    _e.set(rx, ry, rz, "YXZ"); _q.setFromEuler(_e); _p.set(x, y, z); _m.compose(_p, _q, _s);
    const list = set === "dun" ? this.d : this.h;
    for (const g of parts) { const c = g.clone(); c.applyMatrix4(_m); list.push(c); }
  }
  build(parent, cast = true) {
    const out = [];
    for (const [list, mat] of [[this.d, matDun], [this.h, matHex]]) {
      if (!list.length) continue; const g = mergeGeometries(list, false); list.length = 0; list.length = 0;
      const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); out.push(m);
    }
    return out;
  }
}

/* ───── ground quads (drawn first, no depth write → overlapping quads of different segments never z-fight) ───── */
const grassTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#5c9a3c"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const g = 120 + Math.random() * 70; x.fillStyle = `rgba(${40 + Math.random() * 50},${g},${30 + Math.random() * 30},${0.25 + Math.random() * 0.3})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
export const matGround = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, metalness: 0, depthWrite: false });
export const matMist = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
export const matVoid = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
function quad(x0, z0, x1, z1, y, mat, uvScale = 0.06) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) < 0 ? x0 : x1, z = p.getZ(i) < 0 ? z0 : z1; p.setXYZ(i, x, y, z); uv.setXY(i, x * uvScale, z * uvScale); }
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = mat === matGround; m.renderOrder = -5; return m;
}

/* ───── segment visuals ───── */
const FRONT = 0; // wall/barrier models face +Z in their local space; we rotate as needed
export function laneRange(l) { return [LANE_T[l] - 1.2, LANE_T[l] + 1.2]; }
const sideSign = [-1, 1];
function torch(b, flames, x, z, s) { b.add("dun", "torch_mounted", x, 2.5, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1.5); flames.push([x - s * 0.55, 3.25, z]); }

/* seg: { len, floorStart, gaps:[[s0,s1]], obs:[{type,s,len,lanes:[],variant}], biome, flames } — local frame: forward = -z, right = +x */
export function buildStraight(seg, grp) {
  const b = new Batch(), bw = new Batch(), flames = seg.flames = [], L = seg.len, biome = seg.biome;
  const inGap = (s0, s1) => seg.gaps.some((g) => s0 < g[1] && s1 > g[0]);
  // floor + side walls
  for (let r = Math.floor((seg.floorStart || 0) / TILE); r < Math.ceil(L / TILE); r++) {
    const s = r * TILE + TILE / 2, z = -s; if (inGap(r * TILE + 0.1, r * TILE + TILE - 0.1)) continue;
    for (const t of [-2, 2]) { const v = Math.random(); b.add("dun", v < 0.07 ? "floor_tile_large_rocks" : "floor_tile_large", t, 0, z, 0, 1); }
    for (const sg of sideSign) {
      if (biome === "hall") {
        const kind = r % 4 === 1 ? "wall_arched" : r % 2 === 1 ? "wall_window_open" : "barrier_column";
        if (kind === "barrier_column") bw.add("dun", kind, sg * 4.4, 0, z, Math.PI / 2, 1); else bw.add("dun", kind, sg * 5.0, 0, z, sg > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
        bw.add("dun", "floor_tile_large", sg * 6.0, 0, z, 0, 1);
      } else {
        const broken = biome === "forest" && Math.random() < 0.18;
        b.add("dun", broken ? "rubble_half" : "barrier", sg * 4.4, 0, z, Math.PI / 2, broken ? [0.35, 0.28, 0.3] : 1);
        if (!broken && Math.random() < 0.07) b.add("dun", "floor_tile_small_weeds_A", sg * 5.6, 0, z + rnd(-1.5, 1.5), Math.random() * 6, 1);
      }
    }
  }
  // pillars + torches
  for (let s = 6; s < L - 2; s += 12) {
    const z = -s; if (inGap(s - 1, s + 1)) continue;
    for (const sg of sideSign) {
      if (biome === "hall") { b.add("dun", s % 32 === 6 ? "pillar_decorated" : "pillar", sg * 4.25, 0, z, 0, 0.7); }
      else b.add("dun", (s / 12) % 4 === 0 ? "pillar_decorated" : "pillar", sg * 4.55, 0, z, sg > 0 ? Math.PI : 0, 0.7);
      torch(b, flames, sg * 3.95, z, sg);
    }
    if (biome === "hall" && (s - 6) % 24 === 0) { b.add("dun", "banner_patternA_red", -4.6, 0.6, z - 4, Math.PI / 2, 1.2); b.add("dun", "banner_patternA_blue", 4.6, 0.6, z - 4, -Math.PI / 2, 1.2); }
    if (biome === "hall" && (s - 6) % 24 === 0) for (let t = -2; t <= 2; t += 4) b.add("dun", "barrier", t, 4.1, z - 4, 0, [1, 1, 1.4], 0);  // ceiling beams
  }
  // obstacles
  for (const o of seg.obs) {
    const z0 = -o.s, zc = -(o.s + o.len / 2);
    if (o.type === "low") for (const l of o.lanes) b.add("dun", o.variant ? "barrier_column" : "barrier", LANE_T[l], 0, z0, 0, [0.6, 1, 1.5]);
    else if (o.type === "spikes") for (const l of o.lanes) b.add("dun", "floor_tile_big_spikes", LANE_T[l], 0.04, zc, 0, [0.6, 0.55, 1]);
    else if (o.type === "slide") for (const l of o.lanes) {
      b.add("dun", "barrier", LANE_T[l], 1.45, z0, 0, [0.66, 1, 1.5]); for (const sg of sideSign) b.add("dun", "pillar", LANE_T[l] + sg * 1.3, 0, z0, 0, [0.5, 0.62, 0.5]);
    } else if (o.type === "block") for (const l of o.lanes) {
      const v = o.variant % 3; if (v === 0) b.add("dun", "rubble_half", LANE_T[l], 0, z0 - 1, Math.random() * 6, [0.58, 0.62, 0.7]);
      else if (v === 1) b.add("dun", "crates_stacked", LANE_T[l], 0, z0 - 1, Math.PI * Math.floor(Math.random() * 2), [1.05, 1.1, 1.0]);
      else b.add("dun", "barrel_large", LANE_T[l], 0, z0 - 1, 0, 1.3);
    }
  }
  // gap edges: broken floor + chasm
  for (const g of seg.gaps) {
    for (const t of [-3, -1, 1, 3]) { if (Math.random() < 0.6) b.add("dun", "floor_tile_small_broken_A", t, 0, -g[0] + 1, Math.PI * Math.floor(Math.random() * 4) / 2, 1); }
    const w = new THREE.Mesh(chasmGeo(g[1] - g[0]), matVoid); w.position.set(0, 0, -(g[0] + g[1]) / 2); w.frustumCulled = false; grp.add(w);
  }
  const bs = new Batch(); dress(bs, seg, grp);
  b.build(grp, true); bw.build(grp, false); bs.build(grp, false);
  // ground / mist
  if (biome === "bridge") { const m = quad(-90, -L - 30, 90, 30, -32, matMist); grp.add(m); } else { grp.add(quad(-60, -L, 60, 0, -0.16, matGround)); }
}
let chasmCache = {};
function chasmGeo(len) {
  if (chasmCache[len]) return chasmCache[len];
  const v = [], c = [], D = 22, w = PW / 2 + 0.2, top = new THREE.Color(0x4a4640), bot = new THREE.Color(0x05060c);
  const q = (a, b2, c2, d) => { for (const p of [a, b2, c2, a, c2, d]) { v.push(...p.slice(0, 3)); const k = p[3]; c.push(top.r * k + bot.r * (1 - k), top.g * k + bot.g * (1 - k), top.b * k + bot.b * (1 - k)); } };
  const h = len / 2;
  q([-w, 0, -h, 1], [w, 0, -h, 1], [w, -D, -h, 0], [-w, -D, -h, 0]); q([-w, 0, h, 1], [-w, -D, h, 0], [w, -D, h, 0], [w, 0, h, 1]);
  q([-w, 0, -h, 1], [-w, -D, -h, 0], [-w, -D, h, 0], [-w, 0, h, 1]); q([w, 0, -h, 1], [w, 0, h, 1], [w, -D, h, 0], [w, -D, -h, 0]);
  q([-w, -D, -h, 0], [w, -D, -h, 0], [w, -D, h, 0], [-w, -D, h, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return (chasmCache[len] = g);
}
/* scenery outside the path */
function dress(bb, seg, grp) {
  const L = seg.len, biome = seg.biome, lo = seg.floorStart ? 18 : 0, hi = seg.plazaNext ? L - 16 : L;
  const b = { add(set, name, x, y, z, ...r) { const s = -z; if (s < lo || s > hi) return; bb.add(set, name, x, y, z, ...r); } };
  for (const sg of sideSign) {
    if (biome === "hall") {
      for (let s = 0; s < L; s += 8) b.add("hex", pick(["trees_A_small", "tree_single_A", "tree_single_B", "tree_single_A"]), sg * rnd(9, 40), -0.05, -s - rnd(0, 4), Math.random() * 6.3, rnd(4.5, 7));
      continue;
    }
    // near trees and boulders
    for (let s = 2; s < L; s += rnd(3.5, 6)) {
      const r = Math.random(), t = sg * (biome === "bridge" ? rnd(9, 16) : rnd(7.5, 13)), z = -s;
      if (biome === "bridge") { if (r < 0.5) b.add("hex", pick(["rock_single_A", "rock_single_C", "rock_single_E"]), t, -rnd(1, 6), z, Math.random() * 6.3, rnd(14, 26)); continue; }
      if (r < 0.45) b.add("hex", pick(["tree_single_A", "tree_single_B"]), t + sg * rnd(0, 4), -0.05, z, Math.random() * 6.3, rnd(5.5, 9));
      else if (r < 0.72) b.add("hex", pick(["trees_A_small", "trees_A_medium", "tree_single_A"]), t + sg * rnd(2, 8), -0.05, z, Math.random() * 6.3, rnd(3.6, 5.2));
      else if (r < 0.9) b.add("hex", pick(["rock_single_A", "rock_single_B", "rock_single_C", "rock_single_D", "rock_single_E"]), sg * rnd(5.7, 9), -0.1, z, Math.random() * 6.3, rnd(5, 11));
      else b.add("hex", pick(["waterplant_A", "waterplant_B", "waterplant_C"]), sg * rnd(5.3, 8), 0, z, Math.random() * 6.3, rnd(5, 9));
    }
    // mid forest + hills
    if (biome !== "bridge") for (let s = 0; s < L; s += rnd(8, 12)) b.add("hex", pick(["trees_A_medium", "trees_A_small", "tree_single_B"]), sg * rnd(15, 34), -0.05, -s - rnd(0, 6), Math.random() * 6.3, rnd(4.5, 7));
    for (let s = 0; s < L; s += rnd(6, 9)) b.add("hex", pick(["tree_single_A", "tree_single_B", "trees_A_small"]), sg * rnd(34, 70), -0.05, -s - rnd(0, 4), Math.random() * 6.3, rnd(5, 8));
  }
  if (Math.random() < 0.55) b.add("hex", pick(["cloud_big", "cloud_small"]), rnd(-60, 60), rnd(40, 70), -rnd(0, L), Math.random() * 6.3, rnd(8, 16));
}

/* turn plazas: local frame like a straight (forward -z), spans s∈[0,PLAZA]; exits: 'L','R' or both */
export function buildPlaza(seg, grp) {
  const b = new Batch(), flames = seg.flames = [], S = PLAZA, ex = seg.exits;
  for (const t of [-2, 2]) for (const s of [2, 6]) b.add("dun", (s + t) % 8 === 0 ? "floor_tile_large_rocks" : "floor_tile_large", t, 0, -s, 0, 1);
  // far wall with arches
  for (const t of [-2, 2]) b.add("dun", t < 0 ? "wall_arched" : "wall_archedwindow_open", t, 0, -S - 0.5, Math.PI, 1);
  for (const sg of sideSign) {
    const open = (sg < 0 && ex.includes("L")) || (sg > 0 && ex.includes("R"));
    if (!open) for (const s of [2, 6]) b.add("dun", s === 2 ? "wall" : "wall_cracked", sg * 4.5, 0, -s, sg > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
    else for (const s of [0.3, S - 0.3]) b.add("dun", "pillar_decorated", sg * 4.6, 0, -s, 0, 1);
    torch(b, flames, sg * 3.95, -S + 0.8, sg);
  }
  for (const t of [-4.4, 4.4]) b.add("dun", "pillar", t, 0, -S - 0.6, 0, 1);
  b.add("dun", "banner_triple_red", 0, 0.6, -S + 0.3, Math.PI, 1.0);
  const bs = new Batch();
  // big dressing around the courtyard
  for (const sg of sideSign) for (let i = 0; i < 4; i++) { bs.add("hex", pick(["tree_single_A", "tree_single_B", "trees_A_medium"]), sg * rnd(9, 22), -0.05, -rnd(-6, 20), Math.random() * 6.3, rnd(5, 9)); }
  b.build(grp, true); bs.build(grp, false);
  grp.add(quad(-70, -70, 70, 70, -0.16, matGround));
}

/* ───── characters ───── */
export function cloneSkinned(src) {
  const root = src.scene.clone(true), map = new Map(); const bonesSrc = [], bonesDst = [];
  src.scene.traverse((o) => { if (o.isBone) bonesSrc.push(o); }); root.traverse((o) => { if (o.isBone) bonesDst.push(o); });
  return root;
}

/* ───── sky ───── */
export function makeSky() {
  const g = new THREE.SphereGeometry(520, 24, 16), u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 top,mid,hor;varying vec3 vP;void main(){float h=clamp(vP.y,-0.1,1.);vec3 c=mix(hor,mid,smoothstep(0.0,0.28,h));c=mix(c,top,smoothstep(0.22,0.9,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}" });
  const m = new THREE.Mesh(g, mat); m.renderOrder = -10; m.frustumCulled = false; return { mesh: m, u };
}
export function makeStars() {
  const n = 420, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.3 + 0.15, r = 480; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); m.frustumCulled = false; return m;
}
/* distant mountain ring (follows the camera; unlit, tinted by theme) */
export function makeFarRing() {
  const b = new Batch(), N = 26;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + rnd(-0.08, 0.08), R = rnd(330, 400), sc = rnd(28, 48); b.add("hex", pick(["mountain_A", "mountain_B", "mountain_C", "mountain_A_grass", "mountain_B_grass", "mountain_C_grass"]), Math.cos(a) * R, -8, Math.sin(a) * R, Math.random() * 6.3, sc); }
  const grp = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: matHex.map, fog: false, color: 0x9fb3d0 });
  const g = mergeGeometries(b.h, false); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; grp.add(m); return { group: grp, mat };
}

export function coinGeo() { const g = mergeGeometries(bake.dun.coin.map((x) => x.clone()), false); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); return g; }
export function partsGeo(set, name) { return mergeGeometries(bake[set][name].map((x) => x.clone()), false); }
