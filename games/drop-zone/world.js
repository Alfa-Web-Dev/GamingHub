/* Drop Zone — world builder. Original code (procedural island, buildings with interiors, roads, forest).
   Props are Quaternius "Zombie Apocalypse Kit" glTF models (CC0). three.js is MIT. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const CELL = 8, GOFF = 64;
const TAU = Math.PI * 2;
export const ISLAND_R = 330;

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const colCache = {};
function C(hex) { return colCache[hex] || (colCache[hex] = new THREE.Color(hex)); }

/* ───────────── geometry merger: world-space boxes/quads with vertex colors + colliders ───────────── */
class Merger {
  constructor(cols) { this.p = []; this.n = []; this.c = []; this.i = []; this.turns = 0; this.ox = 0; this.oz = 0; this.cols = cols; this.rnd = mulberry(99); }
  at(x, z, turns) { this.ox = x; this.oz = z; this.turns = turns & 3; return this; }
  xf(x, z) {
    switch (this.turns) { case 0: return [x + this.ox, z + this.oz]; case 1: return [z + this.ox, -x + this.oz]; case 2: return [-x + this.ox, -z + this.oz]; default: return [-z + this.ox, x + this.oz]; }
  }
  face(a, b, c, d, nx, ny, nz, col, shade) {
    const base = this.p.length / 3, k = C(col), r = k.r * shade, g = k.g * shade, bl = k.b * shade;
    for (const q of [a, b, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(r, g, bl); }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  box(cx, cy, cz, sx, sy, sz, col, o = {}) {
    const [wx, wz] = this.xf(cx, cz); if (this.turns & 1) { const t = sx; sx = sz; sz = t; }
    const x0 = wx - sx / 2, x1 = wx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = wz - sz / 2, z1 = wz + sz / 2;
    const v = 1 + (this.rnd() - 0.5) * (o.vary === undefined ? 0.07 : o.vary), cc = col;
    this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, cc, 1.0 * v);
    this.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, cc, 0.86 * v);
    this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, cc, 0.76 * v);
    this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, cc, 0.82 * v);
    this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, cc, 0.72 * v);
    if (o.bottom) this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, cc, 0.5 * v);
    if (o.col && this.cols) this.cols.push({ x0, x1, y0, y1, z0, z1, k: o.kind || "wood" });
  }
  /* free quad in local coordinates (x,y,z) with auto normal */
  quad(p0, p1, p2, p3, col, shade = 1) {
    const w = [p0, p1, p2, p3].map((p) => { const [x, z] = this.xf(p[0], p[2]); return [x, p[1], z]; });
    const ux = w[1][0] - w[0][0], uy = w[1][1] - w[0][1], uz = w[1][2] - w[0][2], vx = w[2][0] - w[0][0], vy = w[2][1] - w[0][1], vz = w[2][2] - w[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.face(w[0], w[1], w[2], w[3], nx, ny, nz, col, shade * (0.8 + 0.2 * Math.max(0, ny)));
  }
  tri(p0, p1, p2, col, shade = 1) {
    const w = [p0, p1, p2].map((p) => { const [x, z] = this.xf(p[0], p[2]); return [x, p[1], z]; });
    const ux = w[1][0] - w[0][0], uy = w[1][1] - w[0][1], uz = w[1][2] - w[0][2], vx = w[2][0] - w[0][0], vy = w[2][1] - w[0][1], vz = w[2][2] - w[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = C(col), s = shade * 0.85, base = this.p.length / 3;
    for (const q of w) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(k.r * s, k.g * s, k.b * s); }
    this.i.push(base, base + 1, base + 2);
  }
  gable(cx, cy, cz, w, d, h, over, col, ridgeZ = false) {
    const X = w / 2 + over, Z = d / 2 + over, c = col;
    const P = (x, y, z) => [cx + x, cy + y, cz + z];
    if (!ridgeZ) {
      this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, h, 0), P(-X, h, 0), c, 1);
      this.quad(P(X, 0, -Z), P(-X, 0, -Z), P(-X, h, 0), P(X, h, 0), c, 0.9);
      const gc = C(col).getHex(); this.tri(P(X - over, 0, d / 2), P(X - over, 0, -d / 2), P(X - over, h * (d / 2) / Z, 0), 0xcfc6b2, 1);
      this.tri(P(-X + over, 0, -d / 2), P(-X + over, 0, d / 2), P(-X + over, h * (d / 2) / Z, 0), 0xcfc6b2, 1);
    } else {
      this.quad(P(X, 0, Z), P(X, 0, -Z), P(0, h, -Z), P(0, h, Z), c, 1);
      this.quad(P(-X, 0, -Z), P(-X, 0, Z), P(0, h, Z), P(0, h, -Z), c, 0.9);
      this.tri(P(-w / 2, 0, d / 2), P(w / 2, 0, d / 2), P(0, h * (w / 2) / X, d / 2), 0xcfc6b2, 1);
      this.tri(P(w / 2, 0, -d / 2), P(-w / 2, 0, -d / 2), P(0, h * (w / 2) / X, -d / 2), 0xcfc6b2, 1);
    }
  }
  pyramid(cx, cy, cz, w, d, h, col) {
    const x = w / 2, z = d / 2, P = (a, b, c) => [cx + a, cy + b, cz + c];
    this.tri(P(-x, 0, z), P(x, 0, z), P(0, h, 0), col); this.tri(P(x, 0, z), P(x, 0, -z), P(0, h, 0), col, 0.9);
    this.tri(P(x, 0, -z), P(-x, 0, -z), P(0, h, 0), col, 0.8); this.tri(P(-x, 0, -z), P(-x, 0, z), P(0, h, 0), col, 0.85);
  }
  cyl(cx, cy, cz, r, h, col, seg = 10, o = {}) {
    const [wx, wz] = this.xf(cx, cz);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am);
      const x0 = wx + Math.cos(a0) * r, z0 = wz + Math.sin(a0) * r, x1 = wx + Math.cos(a1) * r, z1 = wz + Math.sin(a1) * r;
      this.face([x0, cy, z0], [x1, cy, z1], [x1, cy + h, z1], [x0, cy + h, z0], nx, 0, nz, col, 0.78 + 0.22 * (nx * 0.5 + 0.5));
      const base = this.p.length / 3, k = C(col);
      for (const q of [[wx, cy + h, wz], [x0, cy + h, z0], [x1, cy + h, z1]]) { this.p.push(q[0], q[1], q[2]); this.n.push(0, 1, 0); this.c.push(k.r, k.g, k.b); }
      this.i.push(base, base + 2, base + 1);
    }
    if (o.col && this.cols) this.cols.push({ x0: wx - r, x1: wx + r, y0: cy, y1: cy + h, z0: wz - r, z1: wz + r, k: o.kind || "metal" });
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  get empty() { return this.p.length === 0; }
}

/* ───────────── textures ───────────── */
function canvasTex(w, h, draw, repeat = true) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t;
}
function noiseFill(g, w, h, base, amp, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random() * amp; g.fillStyle = `rgba(${Math.random() < .5 ? "255,255,255" : "0,0,0"},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
}
const asphaltTex = () => canvasTex(128, 256, (g, w, h) => {
  noiseFill(g, w, h, "#3d3f44", 0.08, 1800);
  g.fillStyle = "rgba(230,230,200,.85)"; for (let y = 0; y < h; y += 64) g.fillRect(w / 2 - 2, y + 8, 4, 30);
  g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(3, 0, 2, h); g.fillRect(w - 5, 0, 2, h);
});
const dirtTex = () => canvasTex(128, 128, (g, w, h) => { noiseFill(g, w, h, "#8a6d49", 0.12, 2500); g.fillStyle = "rgba(60,45,25,.25)"; g.fillRect(30, 0, 14, h); g.fillRect(82, 0, 14, h); });
const grassTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 205 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 4); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(150,150,150,${Math.random() * .2})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 7, 0, TAU); g.fill(); }
});
function facadeTex(wall, glass, frame) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const X = x * 64 + 12, Y = y * 64 + 10; g.fillStyle = frame; g.fillRect(X - 3, Y - 3, 46, 50);
      const gr = g.createLinearGradient(X, Y, X + 40, Y + 44); gr.addColorStop(0, glass); gr.addColorStop(1, "#1d3550"); g.fillStyle = gr; g.fillRect(X, Y, 40, 44);
      g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(X, Y + 44); g.lineTo(X + 18, Y); g.lineTo(X + 28, Y); g.lineTo(X + 6, Y + 44); g.fill();
    }
    g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 60, w, 4); g.fillRect(0, 124, w, 4);
  });
}
function cloudTex() {
  return canvasTex(256, 128, (g, w, h) => {
    for (let i = 0; i < 34; i++) { const x = 40 + Math.random() * 176, y = 50 + Math.random() * 30, r = 16 + Math.random() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }, false);
}

/* ───────────── main ───────────── */
export function buildWorld(scene, A, Q) {
  const rnd = mulberry(20240615);
  const R = (a, b) => a + rnd() * (b - a), pick = (arr) => arr[(rnd() * arr.length) | 0];
  const W = { colliders: [], buildings: [], roads: [], spots: [], zones: [], grid: new Map(), staticMeshes: [], facades: [], clouds: [], rects: [], vehicles: [] };
  const cols = W.colliders;
  const S = new Merger(cols); // global static geometry (world coordinates)
  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0 });
  const noInd = (g) => { const x = g.index ? g.toNonIndexed() : g; return x; };

  /* ----- helpers ----- */
  const inCircle = (x, z) => x * x + z * z < (ISLAND_R - 8) * (ISLAND_R - 8);
  function reserve(x0, x1, z0, z1, kind = "b") { W.rects.push({ x0, x1, z0, z1, kind }); }
  function free(x, z, m = 2) { for (const r of W.rects) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return false; return true; }

  /* ----- props (kit glTF, batched per 64 m cell) ----- */
  const propParts = {};
  function partsOf(name, src) {
    const key = src + name; if (propParts[key]) return propParts[key];
    const g = A[src][name]; if (!g) { console.warn("missing prop", name); return propParts[key] = []; }
    g.scene.updateMatrixWorld(true); const out = [];
    g.scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) out.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone() }); });
    return propParts[key] = out;
  }
  const batches = new Map();
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpB = new THREE.Box3();
  function prop(name, x, z, ry = 0, s = 1, o = {}) {
    const src = o.src || "env", parts = partsOf(name, src); if (!parts.length) return;
    const y = o.y || 0;
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); tmpV.set(x, y, z); tmpS.set(s, s, s);
    const place = new THREE.Matrix4().compose(tmpV, tmpQ, tmpS);
    const key = ((x + 300) / 64 | 0) + "," + ((z + 300) / 64 | 0);
    let bb = new THREE.Box3();
    for (const p of parts) {
      const m = new THREE.Matrix4().multiplyMatrices(place, p.m);
      const g = noInd(p.geo).clone(); g.applyMatrix4(m);
      for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal" && a !== "uv") g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.computeBoundingBox(); bb.union(g.boundingBox);
      const k2 = key + "|" + p.mat.uuid; let b = batches.get(k2); if (!b) batches.set(k2, b = { mat: p.mat, geos: [] }); b.geos.push(g);
    }
    if (o.col !== false) {
      const sh = o.shrink === undefined ? 0.9 : o.shrink;
      if (o.col) { // explicit [sx,h,sz] centred on x,z
        cols.push({ x0: x - o.col[0] / 2, x1: x + o.col[0] / 2, y0: 0, y1: o.col[1], z0: z - o.col[2] / 2, z1: z + o.col[2] / 2, k: o.kind || "metal" });
      } else {
        const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, hx = (bb.max.x - bb.min.x) / 2 * sh, hz = (bb.max.z - bb.min.z) / 2 * sh;
        cols.push({ x0: cx - hx, x1: cx + hx, y0: bb.min.y, y1: bb.max.y, z0: cz - hz, z1: cz + hz, k: o.kind || "metal" });
      }
    }
    return bb;
  }

  /* ----- roads ----- */
  const roadMats = {}; const road = (x0, z0, x1, z1, w, type = "asphalt") => {
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (!roadMats[type]) roadMats[type] = new THREE.MeshStandardMaterial({ map: type === "asphalt" ? asphaltTex() : dirtTex(), roughness: 0.95 });
    const g = new THREE.PlaneGeometry(horiz ? len : w, horiz ? w : len); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (horiz) { uv.setXY(i, v, u * len / 8); } else { uv.setXY(i, u, v * len / 8); } }
    // for horizontal roads the long axis is X; texture's long axis is V, so swapped uv above makes stripes run along x
    const m = new THREE.Mesh(g, roadMats[type]); m.position.set(cx, type === "asphalt" ? 0.035 : 0.03, cz); m.receiveShadow = true; scene.add(m);
    W.roads.push({ x0: Math.min(x0, x1) - (horiz ? 0 : w / 2), x1: Math.max(x0, x1) + (horiz ? 0 : w / 2), z0: Math.min(z0, z1) - (horiz ? w / 2 : 0), z1: Math.max(z0, z1) + (horiz ? w / 2 : 0), type });
    reserve(Math.min(x0, x1) - (horiz ? 0 : w / 2), Math.max(x0, x1) + (horiz ? 0 : w / 2), Math.min(z0, z1) - (horiz ? w / 2 : 0), Math.max(z0, z1) + (horiz ? w / 2 : 0), "r");
  };

  /* ----- walls with openings (two-tone layers) ----- */
  function wall(M, ax, fixed, a0, a1, th, h, ops, outer, inner, outDir = 0, kind = "concrete") {
    ops = (ops || []).slice().sort((p, q) => p.c - q.c);
    const segs = []; let cur = a0;
    for (const o of ops) { segs.push([cur, o.c - o.w / 2, null]); segs.push([o.c - o.w / 2, o.c + o.w / 2, o]); cur = o.c + o.w / 2; }
    segs.push([cur, a1, null]);
    const emit = (s0, s1, y0, y1) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const m = (s0 + s1) / 2, l = s1 - s0, ym = (y0 + y1) / 2, hy = y1 - y0;
      const bx = (off, t, col) => ax === "x" ? M.box(m, ym, fixed + off, l, hy, t, col, { vary: 0.03 }) : M.box(fixed + off, ym, m, t, hy, l, col, { vary: 0.03 });
      if (outDir === 0) bx(0, th, outer); else { bx(outDir * th / 4, th / 2, outer); bx(-outDir * th / 4, th / 2, inner); }
      // collider
      const [wx, wz] = ax === "x" ? M.xf(m, fixed) : M.xf(fixed, m); let sx = ax === "x" ? l : th, sz = ax === "x" ? th : l; if (M.turns & 1) [sx, sz] = [sz, sx];
      cols.push({ x0: wx - sx / 2, x1: wx + sx / 2, y0, y1, z0: wz - sz / 2, z1: wz + sz / 2, k: kind });
    };
    for (const [s0, s1, o] of segs) { if (!o) emit(s0, s1, 0, h); else { emit(s0, s1, 0, o.y0); emit(s0, s1, o.y1, h); } }
  }

  /* ----- building generator ----- */
  const HOUSE_WALLS = [0xd9c7a3, 0xcdb89a, 0xb9644a, 0x8fa7b8, 0xe2d9c6, 0x9fae90, 0xd8b48a, 0xc7c1b4];
  const ROOFS = [0x8a3a2b, 0x5a4a44, 0x3e4d5c, 0x7a4a2a, 0x4f5a45];
  const FAB = [0x7d5a8a, 0x3f6e8c, 0x8a3f3f, 0x4f7a52, 0x8c7a3f, 0x5a5a66];
  let bId = 0;
  function building(spec) {
    const { kind, x, z, turns = 0, W: BW, D: BD } = spec;
    const tier = spec.tier || 1, H = spec.H || 3, id = bId++;
    const M = new Merger(cols).at(x, z, turns), RM = new Merger(null).at(x, z, turns);
    const outer = spec.wall ?? pick(HOUSE_WALLS), inner = spec.inner ?? 0xece5d6, roof = spec.roof ?? pick(ROOFS), floorC = spec.floor ?? 0x8f6d48, trim = spec.trim ?? 0x5a4636;
    const hw = BW / 2, hd = BD / 2, th = 0.3, zp = spec.partition === false ? null : -BD * 0.1;
    const doorW = spec.doorW || 1.5, dh = 2.3;
    const wk = spec.kind === "factory" || spec.kind === "warehouse" ? "metal" : kind === "house" || kind === "barn" || kind === "church" ? "wood" : "concrete";
    // floor
    M.box(0, 0.01, 0, BW, 0.02, BD, floorC, { vary: 0.02 });
    if (kind === "house" || kind === "church") { // plank lines
      for (let i = -hw + 0.6; i < hw; i += 0.6) M.box(i, 0.022, 0, 0.02, 0.004, BD - 0.2, 0x6b4f33, { vary: 0 });
    }
    // windows on each side
    const winH0 = spec.winY0 ?? 0.9, winH1 = spec.winY1 ?? 2.1, ww = spec.winW || 1.3;
    const nWin = (len, step) => { const n = Math.max(1, Math.floor(len / step)); const a = []; for (let i = 0; i < n; i++) a.push(-len / 2 + (i + 0.5) * len / n); return a; };
    const frontOps = [{ c: 0, w: doorW, y0: 0, y1: dh }]; const step = spec.winStep || 4;
    for (const c of nWin(BW, step)) if (Math.abs(c) > doorW / 2 + ww / 2 + 0.5) frontOps.push({ c, w: ww, y0: winH0, y1: winH1 });
    const backOps = spec.backDoor ? [{ c: 0, w: spec.backDoor, y0: 0, y1: dh }] : []; for (const c of nWin(BW, step * 1.2)) if (!(spec.backDoor && Math.abs(c) < spec.backDoor)) backOps.push({ c, w: ww, y0: winH0, y1: winH1 });
    const sideOps = []; for (const c of nWin(BD, step * 1.1)) sideOps.push({ c, w: ww, y0: winH0, y1: winH1 });
    wall(M, "x", hd, -hw, hw, th, H, frontOps, outer, inner, 1, wk);
    wall(M, "x", -hd, -hw, hw, th, H, backOps, outer, inner, -1, wk);
    wall(M, "z", hw, -hd, hd, th, H, sideOps, outer, inner, 1, wk);
    wall(M, "z", -hw, -hd, hd, th, H, sideOps, outer, inner, -1, wk);
    // corner posts + base strip
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.box(sx * hw, H / 2, sz * hd, 0.4, H + 0.05, 0.4, trim, { vary: 0.03 });
    for (const [ax, fx] of [["x", hd], ["x", -hd]]) M.box(0, 0.25, fx + (fx > 0 ? 0.17 : -0.17), BW + 0.3, 0.5, 0.06, trim, { vary: 0.02 });
    // frames
    const frame = (axis, fixed, o, dirOut) => {
      if (o.y0 < 0.2) { // door frame
        for (const s of [-1, 1]) axis === "x" ? M.box(o.c + s * (o.w / 2 + 0.05), dh / 2, fixed, 0.1, dh, th + 0.12, trim, { vary: 0 }) : M.box(fixed, dh / 2, o.c + s * (o.w / 2 + 0.05), th + 0.12, dh, 0.1, trim, { vary: 0 });
        axis === "x" ? M.box(o.c, dh + 0.05, fixed, o.w + 0.2, 0.1, th + 0.12, trim, { vary: 0 }) : M.box(fixed, dh + 0.05, o.c, th + 0.12, 0.1, o.w + 0.2, trim, { vary: 0 });
      } else {
        const t = 0xe8e2d4;
        axis === "x" ? M.box(o.c, o.y0 - 0.05, fixed + dirOut * 0.1, o.w + 0.3, 0.1, 0.18, t, { vary: 0 }) : M.box(fixed + dirOut * 0.1, o.y0 - 0.05, o.c, 0.18, 0.1, o.w + 0.3, t, { vary: 0 });
        for (const s of [-1, 1]) axis === "x" ? M.box(o.c + s * (o.w / 2 + 0.04), (o.y0 + o.y1) / 2, fixed + dirOut * 0.02, 0.08, o.y1 - o.y0, th + 0.04, t, { vary: 0 }) : M.box(fixed + dirOut * 0.02, (o.y0 + o.y1) / 2, o.c + s * (o.w / 2 + 0.04), th + 0.04, o.y1 - o.y0, 0.08, t, { vary: 0 });
        axis === "x" ? M.box(o.c, o.y1 + 0.04, fixed + dirOut * 0.02, o.w + 0.2, 0.08, th + 0.04, t, { vary: 0 }) : M.box(fixed + dirOut * 0.02, o.y1 + 0.04, o.c, th + 0.04, 0.08, o.w + 0.2, t, { vary: 0 });
        // window mullion cross
        axis === "x" ? M.box(o.c, (o.y0 + o.y1) / 2, fixed + dirOut * 0.1, 0.05, o.y1 - o.y0, 0.05, t, { vary: 0 }) : M.box(fixed + dirOut * 0.1, (o.y0 + o.y1) / 2, o.c, 0.05, o.y1 - o.y0, 0.05, t, { vary: 0 });
      }
    };
    if (kind !== "factory" && kind !== "warehouse") {
      frontOps.forEach((o) => frame("x", hd, o, 1)); backOps.forEach((o) => frame("x", -hd, o, -1));
      sideOps.forEach((o) => { frame("z", hw, o, 1); frame("z", -hw, o, -1); });
    }
    // partition with doorway
    if (zp !== null) wall(M, "x", zp, -hw + th / 2, hw - th / 2, 0.2, H, [{ c: 0, w: 1.7, y0: 0, y1: dh }], inner, inner, 0, wk);

    /* ---- furnishing ---- */
    const fl = rnd() < 0.5 ? -1 : 1, F = (x) => x * fl; // mirror
    const wood = pick([0x7a5a3a, 0x6b4b30, 0x8a6a44, 0x9a7a54]), fab = pick([0x5b6b8c, 0x8c5b5b, 0x5b8c6a, 0x8c7a5b, 0x6a5b8c]), white = 0xe6e3dc, dark = 0x2c2c30;
    const spots = [];
    const lane = 1.25;
    if (kind === "house") {
      const zf = (zp + hd) / 2 + 0.15; // front-room centre z
      // sofa + coffee table + shelf (left)
      M.box(F(-hw + 0.9), 0.25, zf, 1.0, 0.5, 2.2, fab, { col: true }); M.box(F(-hw + 0.42), 0.7, zf, 0.25, 0.95, 2.2, fab, { col: true });
      for (const s of [-1, 1]) M.box(F(-hw + 0.9), 0.4, zf + s * 1.2, 1.0, 0.7, 0.2, fab, { col: true });
      M.box(F(-hw + 2.4), 0.2, zf, 0.8, 0.4, 1.3, wood, { col: true }); M.box(F(-hw + 2.4), 0.42, zf, 0.9, 0.04, 1.4, 0xd9d2c0);
      // rug
      M.box(F(-hw + 2.4), 0.03, zf, 2.4, 0.02, 2.8, pick([0x8c3b3b, 0x3b5c8c, 0x7a6a3b]), { vary: 0 });
      // kitchen (right)
      M.box(F(hw - 0.55), 0.45, hd - 2.4, 0.8, 0.9, 3.2, white, { col: true }); M.box(F(hw - 0.55), 0.92, hd - 2.4, 0.86, 0.06, 3.3, 0x3c3c40);
      M.box(F(hw - 0.5), 0.95, hd - 4.6, 0.8, 1.9, 0.85, 0xd8d8d8, { col: true }); // fridge
      M.box(F(hw - 0.25), 1.7, hd - 2.4, 0.4, 0.6, 2.4, wood); // upper cabinets
      // dining table with chairs
      const tz = zp + 1.9; M.box(F(hw - 2.3), 0.72, tz, 1.3, 0.06, 1.0, wood, { col: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) M.box(F(hw - 2.3 + a * 0.55), 0.35, tz + b * 0.4, 0.07, 0.7, 0.07, wood);
      for (const s of [-1, 1]) M.box(F(hw - 2.3 + s * 0.2), 0.25, tz - 0.8 * (s), 0.4, 0.5, 0.4, wood, { col: true });
      // bedroom
      const bz = -hd + 1.5; M.box(F(-hw + 1.25), 0.22, bz, 2.1, 0.44, 2.5, wood, { col: true }); M.box(F(-hw + 1.25), 0.5, bz + 0.1, 1.95, 0.22, 2.3, white); M.box(F(-hw + 1.25), 0.66, bz + 0.45, 1.95, 0.1, 1.5, pick([0x3b5c8c, 0x8c3b3b, 0x3b8c5c]));
      M.box(F(-hw + 1.25), 0.6, -hd + 0.42, 1.3, 0.14, 0.4, 0xf4f2ea); M.box(F(-hw + 1.25), 0.9, -hd + 0.1, 2.2, 1.1, 0.12, wood);
      M.box(F(-hw + 2.65), 0.25, -hd + 0.6, 0.5, 0.5, 0.5, wood, { col: true });
      M.box(F(hw - 0.9), 1.05, -hd + 0.5, 1.5, 2.1, 0.6, wood, { col: true });
      M.box(F(hw - 0.45), 0.75, zp - 1.7, 0.7, 0.05, 1.5, wood, { col: true }); M.box(F(hw - 0.45), 0.37, zp - 1.7, 0.6, 0.7, 0.06, wood); M.box(F(hw - 1.4), 0.25, zp - 1.7, 0.45, 0.5, 0.45, fab, { col: true });
      M.box(F(hw - 0.4), 1.1, zp - 1.0, 0.1, 0.5, 0.7, dark); // monitor
      // loot spots
      spots.push([F(-hw + 1.9), hd - 1.3], [F(hw - 1.6), zp + 0.9], [F(-hw + 2.4), -hd + 1.4], [F(hw - 2.0), -hd + 1.8], [F(0.0), -hd + 1.0]);
    } else if (kind === "office") {
      const zf = (zp + hd) / 2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.box(sx * (hw * 0.55), H / 2, sz * hd * 0.55 + (sz < 0 ? zp * 0.4 : 0), 0.55, H, 0.55, 0xb9b6ae, { col: true, kind: "concrete" });
      M.box(F(-hw * 0.5), 0.55, hd - 3.4, 4.6, 1.1, 1.1, 0x6b4b30, { col: true }); M.box(F(-hw * 0.5), 1.12, hd - 3.4, 4.8, 0.06, 1.25, 0x2c2c30); // reception
      for (const s of [0, 1, 2]) M.box(F(hw * 0.55), 0.22, hd - 3 - s * 2.2, 1.0, 0.44, 1.8, pick([0x3a4a6a, 0x6a3a3a]), { col: true });
      M.box(F(hw * 0.55 + 0.35), 0.5, hd - 4.2, 0.15, 0.85, 4.8, 0x3a4a6a, { col: true });
      M.box(F(-hw + 0.5), 1.0, zf, 0.7, 2.0, 5, 0x8a8a90, { col: true, kind: "metal" }); // lockers
      // back office desks
      const nr = Math.max(2, Math.floor((hw * 2 - 4) / 5));
      for (let r = 0; r < nr; r++) { const dx = F((r - (nr - 1) / 2) * 5), dz = zp - 3.2; if (Math.abs(dx) < lane + 1.6) continue; M.box(dx, 0.75, dz, 2.0, 0.06, 1.0, 0xc8b89a, { col: true }); M.box(dx, 0.38, dz + 0.45, 1.9, 0.7, 0.05, 0x9a8a6a); M.box(dx, 1.05, dz - 0.2, 0.5, 0.3, 0.06, dark); M.box(dx, 0.3, dz + 0.9, 0.45, 0.6, 0.45, 0x2c2c30, { col: true }); }
      M.box(F(hw - 0.4), 1.05, -hd + 3, 0.7, 2.1, 4, 0xb9b9bf, { col: true, kind: "metal" });
      M.box(F(-hw + 0.5), 1.0, -hd + 2.5, 0.7, 2.0, 3.6, 0x2a3a4a, { col: true, kind: "metal" }); // server racks
      spots.push([F(-hw * 0.5), hd - 1.6], [F(hw * 0.55 + 2), hd - 2.4], [F(hw - 1.5), zp + 1.3], [F(-hw + 2.0), zp + 1.2], [F(-hw * 0.6), -hd + 1.6], [F(hw * 0.6), -hd + 1.6]);
    } else if (kind === "warehouse" || kind === "factory" || kind === "barn") {
      const sx = kind === "factory" ? 1.0 : 1;
      // shelving rows / machines on both sides, aisle x in [-lane-1, lane+1]
      const aisle = kind === "factory" ? 2.6 : 2.2, rows = Math.floor((BD - 5) / 4.5);
      for (const s of [-1, 1]) for (let r = 0; r < rows; r++) {
        const z0 = -hd + 3 + r * 4.5 + (kind === "barn" ? 0 : 0), x0 = s * (hw - 2.0);
        if (kind === "warehouse") { M.box(x0, 1.2, z0, 1.1, 2.4, 3.2, 0x4a6a8a, { col: true, kind: "metal" }); for (let l = 0; l < 3; l++) { M.box(x0, 0.4 + l * 0.8, z0, 1.2, 0.06, 3.3, 0xc07a2a); M.box(x0 - 0.1, 0.62 + l * 0.8, z0 - 0.7, 0.6, 0.45, 0.7, 0xb8935a); M.box(x0 + 0.05, 0.62 + l * 0.8, z0 + 0.7, 0.7, 0.45, 0.8, 0xa8834a); } }
        else if (kind === "factory") { const mc = pick([0xe0a21a, 0x2f6fa8, 0xb83a3a, 0x6a7a8a]); M.box(x0, 1.1, z0, 2.4, 2.2, 3.0, mc, { col: true, kind: "metal" }); M.box(x0, 2.4, z0, 1.6, 0.5, 2.0, 0x4a4a52); M.cyl(x0 + s * 0.2, 2.2, z0, 0.35, 2.4, 0x777c85, 8); M.box(x0 - s * 1.35, 0.6, z0, 0.3, 1.2, 1.2, 0x2c2c30); }
        else { M.box(x0, 0.6, z0, 2.2, 1.2, 3, 0xc9a54a, { col: true, kind: "wood" }); M.box(x0, 1.5, z0, 1.6, 0.6, 2.2, 0xd6b65a); }
      }
      // overhead beams/pipes
      if (kind !== "barn") for (let z = -hd + 2; z < hd; z += 5) M.box(0, H - 0.25, z, BW - 0.4, 0.3, 0.3, 0x5a5f68, { vary: 0 });
      if (kind === "factory") { for (const s of [-1, 1]) M.box(s * (hw - 0.6), H - 1.2, 0, 0.35, 0.35, BD - 1, 0x8a6a2a, { vary: 0 }); M.cyl(hw - 4, 0, -hd + 3, 1.6, 6.5, 0x8a9098, 12, { col: true }); M.cyl(-hw + 4, 0, -hd + 3, 1.6, 6.5, 0x8a9098, 12, { col: true }); }
      for (let i = 0; i < 3; i++) M.box(F(-4.2), 0.3, hd - 2 - i * 5.5, 1.0, 0.6, 1.0, 0xb8935a, { col: true, kind: "wood" });
      spots.push([F(hw - 3.4), hd - 3], [F(-hw + 3.4), hd - 6], [F(hw - 3.4), 0], [F(-hw + 3.4), -2], [F(0.0), -hd + 2], [F(hw - 3.4), -hd + 3], [F(-hw + 3.4), -hd + 5], [0, 0]);
    } else if (kind === "church") {
      // pews either side, altar at back
      for (let r = 0; r < 5; r++) for (const s of [-1, 1]) { const pz = hd - 4 - r * 2.0; M.box(s * 2.9, 0.25, pz, 3.0, 0.5, 0.7, 0x6b4b30, { col: true }); M.box(s * 2.9, 0.7, pz - 0.35, 3.0, 0.9, 0.1, 0x6b4b30); }
      M.box(0, 0.3, -hd + 1.4, 3.4, 0.6, 1.4, 0xd8d2c0, { col: true, kind: "concrete" }); M.box(0, 0.85, -hd + 1.4, 1.2, 0.9, 0.8, 0x6b4b30, { col: true });
      M.box(0, 3.2, -hd + 0.3, 0.12, 1.2, 0.04, 0xd4a82a); M.box(0, 3.45, -hd + 0.3, 0.7, 0.12, 0.04, 0xd4a82a);
      spots.push([-hw + 1.2, 0], [hw - 1.2, 2], [0, -hd + 3.4], [-3.6, hd - 2], [3.6, -2]);
    }

    /* ---- roof / ceiling (separate mesh, hidden while the player is inside) ---- */
    const ridgeZ = !!spec.ridgeZ;
    if (spec.flatRoof) {
      RM.box(0, H + 0.2, 0, BW + 0.6, 0.4, BD + 0.6, spec.roofColor ?? 0x6c6c70, { vary: 0.03 });
      if (!spec.floors) for (const [sx, sz, w, d] of [[0, hd + 0.2, BW + 0.6, 0.15], [0, -hd - 0.2, BW + 0.6, 0.15], [hw + 0.2, 0, 0.15, BD + 0.6], [-hw - 0.2, 0, 0.15, BD + 0.6]]) RM.box(sx, H + 0.55, sz, w, 0.5, d, 0x8a8a8e, { vary: 0 });
    } else {
      RM.box(0, H + 0.04, 0, BW + 0.1, 0.12, BD + 0.1, 0xcfc6b2, { vary: 0 }); // attic floor
      const rh = ridgeZ ? BW * 0.34 : BD * 0.36;
      RM.gable(0, H, 0, BW, BD, rh, 0.55, roof, ridgeZ);
      if (kind === "house") { RM.box(F(hw * 0.5), H + rh * 0.55, -hd * 0.25, 0.7, rh * 1.1 + 0.4, 0.7, 0x8a5a4a); RM.box(F(hw * 0.5), H + rh * 1.1 + 0.4, -hd * 0.25, 0.85, 0.12, 0.85, 0x4a4a4a); }
    }
    // porch for houses
    if (kind === "house") {
      M.box(0, 0.1, hd + 0.9, 3.4, 0.2, 1.8, 0x9a9a94, { vary: 0.02 }); M.box(0, 0.05, hd + 2.0, 2.2, 0.1, 0.5, 0x9a9a94, { vary: 0.02 });
      for (const s of [-1, 1]) M.box(s * 1.6, 1.4, hd + 1.6, 0.14, 2.8, 0.14, trim, { vary: 0 });
      RM.box(0, 2.85, hd + 0.95, 3.7, 0.12, 2.0, roof, { vary: 0.02 });
    }
    /* ---- tall facade for multi-storey buildings ---- */
    if (spec.floors) {
      const fh = spec.floors * 3.4, tex = spec.facade;
      const fg = new THREE.BoxGeometry(BW, fh, BD); fg.translate(0, H + fh / 2, 0);
      const uv = fg.attributes.uv, nrm = fg.attributes.normal;
      for (let i = 0; i < uv.count; i++) { const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)); const u = uv.getX(i), v = uv.getY(i); if (ny > 0.5) { uv.setXY(i, 0, 0); } else { const L = nx > 0.5 ? BD : BW; uv.setXY(i, u * L / 4, v * spec.floors / 1); } }
      const fm = new THREE.Mesh(fg, tex); fm.position.set(x, 0, z); fm.rotation.y = turns * Math.PI / 2; fm.castShadow = true; fm.receiveShadow = true; scene.add(fm); W.facades.push(fm);
      cols.push({ x0: x - (turns & 1 ? BD : BW) / 2, x1: x + (turns & 1 ? BD : BW) / 2, y0: H, y1: H + fh, z0: z - (turns & 1 ? BW : BD) / 2, z1: z + (turns & 1 ? BW : BD) / 2, k: "concrete" });
      // rooftop stuff
      const topM = new Merger(null).at(x, z, turns);
      topM.box(0, H + fh + 0.4, 0, BW + 0.3, 0.8, BD + 0.3, 0x77777c); topM.box(BW * 0.2, H + fh + 1.4, BD * 0.1, 3, 1.2, 2.4, 0xa8a8ac); topM.box(-BW * 0.25, H + fh + 1.1, -BD * 0.2, 2, 0.8, 2, 0x9a9aa0);
      const tm = new THREE.Mesh(topM.geometry(), matV); tm.castShadow = true; scene.add(tm);
    }

    // build meshes
    const mesh = new THREE.Mesh(M.geometry(), matV); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    let roofMesh = null; if (!RM.empty) { roofMesh = new THREE.Mesh(RM.geometry(), matV); roofMesh.castShadow = true; roofMesh.receiveShadow = true; scene.add(roofMesh); }

    // world-space records for gameplay
    const corners = [M.xf(-hw, -hd), M.xf(hw, hd)];
    const b = { id, kind, tier, mesh, roof: roofMesh, x0: Math.min(corners[0][0], corners[1][0]), x1: Math.max(corners[0][0], corners[1][0]), z0: Math.min(corners[0][1], corners[1][1]), z1: Math.max(corners[0][1], corners[1][1]) };
    b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2;
    const T = (lx, lz) => M.xf(lx, lz);
    b.doorOut = T(0, hd + 2.6); b.doorIn = T(0, hd - 1.3);
    const route = []; if (zp !== null) route.push(T(0, zp + 1.1), T(0, zp - 1.1), T(0, -hd + 1.5)); else route.push(T(0, 0), T(0, kind === "church" ? -hd + 4.6 : -hd + 2));
    b.route = route;
    b.spots = spots.map((s) => T(s[0], s[1]));
    b.surface = kind === "house" || kind === "church" ? "wood" : kind === "factory" || kind === "warehouse" ? "metal" : "concrete";
    W.buildings.push(b);
    reserve(b.x0 - 1, b.x1 + 1, b.z0 - 1, b.z1 + 1, "b");
    return b;
  }

  /* ───────────── ground, sea, sky ───────────── */
  {
    const N = 140, G = new THREE.PlaneGeometry(820, 820, N, N); G.rotateX(-Math.PI / 2);
    const pos = G.attributes.position, col = new Float32Array(pos.count * 3);
    const n2 = (x, z) => Math.sin(x * 0.05) * Math.cos(z * 0.043) + Math.sin(x * 0.13 + z * 0.09) * 0.5 + Math.sin(z * 0.21 - x * 0.17) * 0.25;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z); let y = 0;
      if (r > ISLAND_R - 14) { const k = (r - (ISLAND_R - 14)) / 40; y = -k * k * 6 - Math.max(0, k) * 1.2; }
      pos.setY(i, y);
      const n = n2(x, z), g = C(0x5f8f3c).clone().lerp(C(0x4a7a30), (n + 1.5) / 3).lerp(C(0x7a9a45), Math.max(0, Math.sin(x * 0.02) * Math.cos(z * 0.025)) * 0.5);
      const sand = Math.min(1, Math.max(0, (r - (ISLAND_R - 26)) / 14)); g.lerp(C(0xd8c58f), sand);
      const deep = Math.min(1, Math.max(0, (r - (ISLAND_R - 4)) / 16)); g.lerp(C(0x6b6a55), deep);
      col[i * 3] = g.r; col[i * 3 + 1] = g.g; col[i * 3 + 2] = g.b;
    }
    G.setAttribute("color", new THREE.BufferAttribute(col, 3)); G.computeVertexNormals();
    const uv = G.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 200, uv.getY(i) * 200);
    const gt = grassTex(); gt.repeat.set(1, 1);
    const ground = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, map: gt, roughness: 1 })); ground.receiveShadow = true; scene.add(ground); W.ground = ground;
    const sea = new THREE.Mesh(new THREE.CircleGeometry(1600, 48), new THREE.MeshStandardMaterial({ color: 0x2b86ad, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.92 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -1.0; scene.add(sea); W.sea = sea;
    // sky dome
    const sg = new THREE.SphereGeometry(700, 24, 16), sc = new Float32Array(sg.attributes.position.count * 3);
    for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 700, t = Math.max(0, y); const c = C(0xcfe4f4).clone().lerp(C(0x3f7fc4), Math.pow(t, 0.6)); if (y < 0) c.copy(C(0xcfe4f4)); sc[i * 3] = c.r; sc[i * 3 + 1] = c.g; sc[i * 3 + 2] = c.b; }
    sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
    const sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; scene.add(sky); W.sky = sky;
    const ct = cloudTex(), cm = new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
    for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(cm); const a = rnd() * TAU, d = 250 + rnd() * 300; s.position.set(Math.cos(a) * d, 110 + rnd() * 90, Math.sin(a) * d); s.scale.set(180 + rnd() * 140, 80 + rnd() * 40, 1); scene.add(s); W.clouds.push(s); }
  }

  /* ───────────── road network ───────────── */
  const CITY = { x: -95, z: 60 }, VIL = { x: 100, z: -85 }, FAC = { x: -100, z: -110 };
  const PITCH = 39;
  // city streets
  for (const o of [-58.5, -19.5, 19.5, 58.5]) { road(CITY.x - 62, CITY.z + o, CITY.x + 62, CITY.z + o, 9); road(CITY.x + o, CITY.z - 62, CITY.x + o, CITY.z + 62, 9); }
  road(CITY.x + 62, CITY.z - 19.5, 100, CITY.z - 19.5, 8); // east highway
  road(100, CITY.z - 19.5, 100, -28, 7);
  road(100, -28, 100, -145, 6, "dirt");
  road(CITY.x - 19.5, CITY.z - 62, CITY.x - 19.5, -76, 8); // north to factory
  road(CITY.x + 19.5, CITY.z + 62, CITY.x + 19.5, 150, 7); // south spur
  road(-35, -20, 30, -20, 5, "dirt"); road(0, -20, 0, 40.5, 5, "dirt");

  /* ───────────── city ───────────── */
  const facTex = FAB.map((c, i) => new THREE.MeshStandardMaterial({ map: facadeTex("#" + c.toString(16).padStart(6, "0"), "#8fb3d6", "#e8e8ea"), roughness: 0.85 }));
  const city = [
    [-1, -1, "office", 24, 20, 3.6, 6, 0, 0], [0, -1, "warehouse", 26, 18, 5, 0, 0, 0xb0b4b8], [1, -1, "office", 22, 22, 3.6, 8, 1, 0],
    [-1, 0, "office", 22, 24, 3.6, 4, 3, 0], [1, 0, "office", 20, 20, 3.6, 10, 1, 0],
    [-1, 1, "warehouse", 24, 18, 5, 0, 3, 0xa8a49a], [0, 1, "office", 24, 18, 3.6, 3, 2, 0], [1, 1, "office", 22, 22, 3.6, 7, 2, 0]
  ];
  city.forEach((c, i) => {
    const bx = CITY.x + c[0] * PITCH, bz = CITY.z + c[1] * PITCH, tex = facTex[(i * 2 + 1) % facTex.length], base = FAB[(i * 2 + 1) % FAB.length];
    const isW = c[2] === "warehouse";
    building({ kind: c[2], x: bx, z: bz, turns: c[7], W: c[3], D: c[4], H: c[5], floors: c[6], facade: tex, tier: 2, wall: isW ? c[8] : 0xc9c6bd, inner: 0xe8e4da, floor: isW ? 0x777b80 : 0xa9a49a, flatRoof: true, roofColor: 0x6a6a70, doorW: isW ? 3.4 : 2.4, backDoor: isW ? 3.4 : 0, winW: isW ? 1.4 : 1.8, winY0: isW ? 3 : 0.5, winY1: isW ? 4.1 : 2.7, winStep: isW ? 5 : 5.5, trim: 0x55565c });
    // sidewalk slab
    S.box(bx, 0.02, bz, 30, 0.05, 30, 0x9b9a94, { vary: 0.02 });
  });
  // plaza with fountain + park
  S.box(CITY.x, 0.02, CITY.z, 30, 0.05, 30, 0x6f9a52, { vary: 0.05 });
  S.cyl(CITY.x, 0.0, CITY.z, 4.2, 0.6, 0xa9a9a2, 16, { col: true, kind: "concrete" }); S.cyl(CITY.x, 0.6, CITY.z, 3.6, 0.05, 0x3a8ab8, 16); S.cyl(CITY.x, 0.0, CITY.z, 0.6, 2.2, 0xbfbfb8, 8);
  reserve(CITY.x - 15, CITY.x + 15, CITY.z - 15, CITY.z + 15, "p");
  for (const [dx, dz, ry] of [[-9, 0, 0], [9, 0, 0], [0, -9, 1], [0, 9, 1]]) { S.box(CITY.x + dx, 0.45, CITY.z + dz, ry ? 0.5 : 2.0, 0.08, ry ? 2.0 : 0.5, 0x7a5a3a, { col: true }); S.box(CITY.x + dx, 0.22, CITY.z + dz, ry ? 0.4 : 1.8, 0.44, ry ? 1.8 : 0.4, 0x4a4a4a); }
  // street dressing
  const lamp = (x, z, ry) => prop("StreetLights", x, z, ry, 1, { col: [0.5, 6.6, 0.5] });
  for (const o of [-58.5, -19.5, 19.5, 58.5]) for (const t of [-39, 0, 39]) {
    lamp(CITY.x + t + 6, CITY.z + o + 5.3, Math.PI); lamp(CITY.x + o + 5.3, CITY.z + t - 6, -Math.PI / 2);
  }
  for (const [ox, oz] of [[-19.5, -19.5], [19.5, 19.5], [-19.5, 19.5], [19.5, -19.5]]) prop("TrafficLight_1", CITY.x + ox + 5.5, CITY.z + oz + 5.5, rnd() * TAU, 1, { col: [0.5, 4.6, 0.5] });
  // cars
  const carSpots = [[-39 + 8, -19.5 + 2.6, 0], [20, -58.5 - 2.5, 1.5], [-19.5 - 2.6, 20, 1.57], [39 - 8, 19.5 + 2.6, 3.14], [58.5 + 2.6, -12, 1.57], [-58.5 + 2.4, 28, -1.57], [10, 58.5 - 2.5, 3.14], [-30, -19.5 - 2.5, 0.05]];
  const carNames = ["Vehicle_Pickup", "Vehicle_Sports", "Vehicle_Truck", "Vehicle_Pickup_Armored"];
  carSpots.forEach((c, i) => { const bx = CITY.x + c[0], bz = CITY.z + c[1]; prop(carNames[i % 4], bx, bz, c[2] + (rnd() - 0.5) * 0.1, 1, { src: "veh", kind: "metal", shrink: 0.85 }); });
  prop("Barrel", CITY.x + 24, CITY.z - 36, 0, 1, { kind: "metal" }); prop("PlasticBarrier", CITY.x + 12, CITY.z + 19.5 - 1, 0, 1, {}); prop("TrafficCone_1", CITY.x + 14, CITY.z + 21, 0, 1, { col: false });
  for (let i = 0; i < 14; i++) { const o = pick([-58.5, -19.5, 19.5, 58.5]), t = R(-55, 55); const horiz = rnd() < 0.5; const x = horiz ? CITY.x + t : CITY.x + o + 4.8, z = horiz ? CITY.z + o + 4.8 : CITY.z + t; prop(pick(["TrashBag_1", "TrashBag_2", "Barrel", "FireHydrant", "Wheels_Stack"]), x, z, rnd() * TAU, 1, { col: false }); }
  W.zones.push({ name: "DOWNTOWN", x: CITY.x, z: CITY.z, r: 78 });

  /* ───────────── village ───────────── */
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) {
    const z = VIL.z - 58 + i * 20 + R(-2, 2), wd = R(8.6, 10.6), dp = R(6.8, 8);
    if (rnd() < 0.12 && i > 0) continue;
    building({ kind: "house", x: VIL.x + side * (14 + dp / 2 + R(0, 2)), z, turns: side < 0 ? 1 : 3, W: wd, D: dp, H: 3, tier: 1 });
  }
  building({ kind: "church", x: VIL.x, z: VIL.z - 78, turns: 0, W: 11, D: 17, H: 6, ridgeZ: true, wall: 0xe3dccb, roof: 0x5a3f36, floor: 0x7a6a58, partition: false, winY0: 1.2, winY1: 3.8, winW: 1.2, winStep: 4.5, tier: 2, doorW: 2.2 });
  { const cb = W.buildings[W.buildings.length - 1]; const tm = new Merger(cols).at(VIL.x, VIL.z - 78, 0); tm.box(-7.5, 5, 6.5, 4, 10, 4, 0xe3dccb, { col: true, kind: "concrete" }); tm.pyramid(-7.5, 10, 6.5, 4.6, 4.6, 5, 0x5a3f36); const m2 = new THREE.Mesh(tm.geometry(), matV); m2.castShadow = true; scene.add(m2); }
  building({ kind: "barn", x: VIL.x + 48, z: VIL.z - 10, turns: 3, W: 16, D: 11, H: 4.2, wall: 0xa83c32, roof: 0x4a4a4e, floor: 0x9a8a5a, partition: false, doorW: 3.6, winY0: 2.2, winY1: 3.4, winW: 1, winStep: 6, tier: 1, trim: 0xe8e2d4 });
  for (let i = 0; i < 7; i++) prop("Pallet", VIL.x + 36 + R(-4, 4), VIL.z - 12 + R(-6, 6), R(0, 3), 1, {});
  // fields
  const fieldCols = [0xc8a83a, 0x6a9a3a, 0x9ab048];
  for (const [fx, fz, fw, fd, ci] of [[55, -55, 26, 24, 0], [62, -20, 22, 18, 1], [140, -125, 24, 22, 2]]) {
    S.box(fx, 0.02, fz, fw, 0.04, fd, 0x6b5a3a, { vary: 0.02 }); for (let x = -fw / 2 + 1; x < fw / 2; x += 1.6) S.box(fx + x, 0.18, fz, 0.9, 0.34, fd - 1.2, fieldCols[ci], { vary: 0.1 });
    reserve(fx - fw / 2, fx + fw / 2, fz - fd / 2, fz + fd / 2, "f");
  }
  // fences in village
  for (let z = VIL.z - 56; z < VIL.z + 6; z += 3) { for (const side of [-1, 1]) if (rnd() < 0.5) { S.box(VIL.x + side * 4.3, 0.55, z, 0.12, 1.1, 0.12, 0x8a6a44, { vary: 0.05 }); S.box(VIL.x + side * 4.3, 0.8, z + 1.5, 0.06, 0.1, 3, 0x8a6a44, { vary: 0.05 }); } }
  for (let i = 0; i < 6; i++) { const hx = VIL.x + R(-12, 12) + 70 * (i > 3 ? 0 : 0), hz = VIL.z - 20 + R(0, 18); prop(pick(["Barrel", "Pallet", "TrashBag_1"]), VIL.x + R(-20, 20), VIL.z + R(-52, -2), R(0, TAU), 1, { col: false }); }
  // windmill (static)
  { const wm = new Merger(cols).at(140, -52, 0); wm.cyl(0, 0, 0, 2.6, 9, 0xe8e0cf, 10, { col: true, kind: "concrete" }); wm.cyl(0, 9, 0, 3.1, 0.6, 0x6a4a36, 10); wm.pyramid(0, 9.6, 0, 6.4, 6.4, 2.6, 0x6a4a36); const mm = new THREE.Mesh(wm.geometry(), matV); mm.castShadow = true; scene.add(mm); reserve(136, 144, -56, -48, "b");
    const bl = new Merger(null).at(0, 0, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; bl.box(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0, a % Math.PI ? 0.35 : 6.4, a % Math.PI ? 6.4 : 0.35, 0.12, 0xece4d2, { vary: 0 }); }
    const bm = new THREE.Mesh(bl.geometry(), matV); bm.position.set(140, 9.4, -48.9); bm.castShadow = true; scene.add(bm); W.windmill = bm; }
  W.zones.push({ name: "OAKWOOD VILLAGE", x: VIL.x, z: VIL.z - 40, r: 60 });

  /* ───────────── factory ───────────── */
  {
    const fx0 = FAC.x - 46, fx1 = FAC.x + 46, fz0 = FAC.z - 38, fz1 = FAC.z + 36;
    // concrete yard
    S.box(FAC.x, 0.02, FAC.z, 92, 0.05, 76, 0x8a8a84, { vary: 0.03 });
    building({ kind: "factory", x: FAC.x - 18, z: FAC.z - 8, turns: 0, W: 40, D: 24, H: 9, wall: 0x7d8a96, inner: 0xb8bcc0, floor: 0x66686c, partition: false, doorW: 4.4, backDoor: 4.4, winY0: 5.5, winY1: 7.6, winW: 2.4, winStep: 7, flatRoof: false, roof: 0x58606a, tier: 3, trim: 0x3e4249 });
    building({ kind: "factory", x: FAC.x + 26, z: FAC.z - 14, turns: 2, W: 26, D: 17, H: 7, wall: 0xa86a3a, inner: 0xc0b8a8, floor: 0x66686c, partition: false, doorW: 4, backDoor: 0, winY0: 4, winY1: 5.8, winW: 2, winStep: 7, roof: 0x4a4e56, tier: 3, trim: 0x3e4249 });
    building({ kind: "office", x: FAC.x + 20, z: FAC.z + 18, turns: 0, W: 16, D: 10, H: 3.2, wall: 0xb9b5a8, inner: 0xe8e4da, floor: 0x8a8a84, flatRoof: true, roofColor: 0x6a6a6e, floors: 0, tier: 3, winW: 1.5, winStep: 4.5, trim: 0x55565c });
    // fence ring with gates (south gate at x=-114.5 -> FAC.x-14.5 and east gate)
    const fenceBox = (a, b, c, d) => S.box((a + b) / 2, 1.2, (c + d) / 2, Math.max(0.15, b - a), 2.4, Math.max(0.15, d - c), 0x9ca3ab, { col: true, kind: "metal", vary: 0.02 });
    fenceBox(fx0, fx1, fz0 - 0.1, fz0 + 0.1); fenceBox(fx0, fx0 + 0.2, fz0, fz1); fenceBox(fx1 - 0.2, fx1, fz0, fz1 - 20);
    fenceBox(fx1 - 0.2, fx1, fz1 - 12, fz1);
    fenceBox(fx0, -114.5 - 5, fz1 - 0.1, fz1 + 0.1); fenceBox(-114.5 + 5, fx1, fz1 - 0.1, fz1 + 0.1);
    // containers (kit), stacked
    const cp = [[-64, -100, 0, 0], [-64, -100, 0, 2.6], [-64, -95, 0, 0], [-70, -138, 0, 0], [-76, -138, 0, 0], [-73, -138, 0, 2.6], [-62, -82, 0.15, 0], [-90, -82, 0, 0], [-136, -84, 1.57, 0], [-136, -90, 1.57, 0], [-136, -90, 1.57, 2.6], [-130, -140, 0, 0]];
    cp.forEach((c, i) => prop(i % 2 ? "Container_Green" : "Container_Red", c[0], c[1], c[2], 1, { y: c[3], kind: "metal", shrink: 0.95 }));
    prop("WaterTower", FAC.x + 40, FAC.z + 30, 0, 1.4, { col: [3, 13, 3] });
    // chimney
    S.cyl(FAC.x - 40, 0, FAC.z - 30, 2.2, 32, 0x9a5a48, 12, { col: true, kind: "concrete" }); S.cyl(FAC.x - 40, 28, FAC.z - 30, 2.5, 1.2, 0x333338, 12);
    // storage tanks
    for (const [tx, tz] of [[FAC.x - 36, FAC.z + 22], [FAC.x - 28, FAC.z + 25]]) S.cyl(tx, 0, tz, 3.2, 6, 0xb8b8b0, 14, { col: true, kind: "metal" });
    for (let i = 0; i < 8; i++) prop(pick(["Barrel", "Pallet", "Pipes", "Wheels_Stack", "CinderBlock"]), FAC.x + R(-42, 42), FAC.z + R(-34, 32), R(0, TAU), 1, {});
    reserve(fx0, fx1, fz0, fz1, "f");
    W.zones.push({ name: "IRON WORKS", x: FAC.x, z: FAC.z, r: 55 });
  }


  /* ───────────── expansion: harbor, fort, suburb, farm, camp, extra cabins ───────────── */
  const fenceB = (a, b, c, d, col = 0x9ca3ab) => S.box((a + b) / 2, 1.2, (c + d) / 2, Math.max(0.15, b - a), 2.4, Math.max(0.15, d - c), col, { col: true, kind: "metal", vary: 0.02 });
  const fenceRing = (x0, x1, z0, z1, gaps = {}) => { // gaps: {s:[a,b], n:[a,b], e:[a,b], w:[a,b]} openings (in x for s/n, z for e/w)
    const side = (axis, fixed, lo, hi, g) => { const seg = (a, b) => { if (b - a > 0.2) axis === "x" ? fenceB(a, b, fixed - 0.1, fixed + 0.1) : fenceB(fixed - 0.1, fixed + 0.1, a, b); }; if (g) { seg(lo, g[0]); seg(g[1], hi); } else seg(lo, hi); };
    side("x", z1, x0, x1, gaps.s); side("x", z0, x0, x1, gaps.n); side("z", x1, z0, z1, gaps.e); side("z", x0, z0, z1, gaps.w);
  };
  const tower = (x, z) => { const m = new Merger(cols).at(x, z, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 1.3, 4, b * 1.3, 0.35, 8, 0.35, 0x4a5546, { col: true, kind: "metal" }); m.box(0, 8.2, 0, 3.6, 0.3, 3.6, 0x3a4236); m.box(0, 9.4, 0, 3.2, 2.2, 3.2, 0x55604f, { vary: 0.03 }); m.box(0, 10.7, 0, 4.0, 0.3, 4.0, 0x3a4236); m.box(0, 3.5, 0, 0.3, 7, 0.3, 0x333a30); const mm = new THREE.Mesh(m.geometry(), matV); mm.castShadow = true; scene.add(mm); };
  const campfire = (x, z) => { S.cyl(x, 0, z, 1.0, 0.3, 0x6a6a66, 8); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; S.box(x + Math.cos(a) * 0.35, 0.35, z + Math.sin(a) * 0.35, 0.9, 0.16, 0.16, 0x5a3f2a, { vary: 0 }); } S.box(x, 0.55, z, 0.45, 0.55, 0.45, 0xff8a1a, { vary: 0.2 }); S.box(x, 0.8, z, 0.25, 0.4, 0.25, 0xffd24a, { vary: 0.1 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; S.box(x + Math.cos(a) * 2.6, 0.22, z + Math.sin(a) * 2.6, 1.8, 0.44, 0.5, 0x6b4b30, { col: true }); } cols.push({ x0: x - 0.9, x1: x + 0.9, y0: 0, y1: 0.6, z0: z - 0.9, z1: z + 0.9, k: "dirt" }); };
  const faceTurns = (dx, dz) => Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : (dx > 0 ? 1 : 3);

  // --- HARBOR (east coast) ---
  {
    road(100, 40.5, 300, 40.5, 8); road(300, 40.5, 300, 100, 7);
    S.box(262, 0.02, 70, 110, 0.05, 86, 0x8d8d86, { vary: 0.03 }); reserve(207, 317, 27, 113, "f");
    building({ kind: "warehouse", x: 238, z: 14, turns: 0, W: 26, D: 18, H: 5.5, tier: 3, wall: 0x8a9aa8, inner: 0xb8bcc0, floor: 0x70747a, partition: false, doorW: 3.6, backDoor: 3.6, winY0: 3.2, winY1: 4.4, winW: 1.4, winStep: 5, roof: 0x59626c, trim: 0x3e4249 });
    building({ kind: "warehouse", x: 276, z: 14, turns: 0, W: 22, D: 16, H: 5.5, tier: 3, wall: 0xb06a3a, inner: 0xb8bcc0, floor: 0x70747a, partition: false, doorW: 3.6, backDoor: 3.6, winY0: 3.2, winY1: 4.4, winW: 1.4, winStep: 5, roof: 0x4a4e56, trim: 0x3e4249 });
    building({ kind: "office", x: 215, z: 60, turns: 0, W: 14, D: 10, H: 3.2, tier: 2, wall: 0xc9c3b2, inner: 0xe8e4da, floor: 0x8a8a84, flatRoof: true, roofColor: 0x6a6a6e, winW: 1.5, winStep: 4.5, trim: 0x55565c });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { if ((r + c) % 5 === 4) continue; const x = 232 + c * 6.3, z = 62 + r * 7.5; if (Math.hypot(x, z) > ISLAND_R - 12) continue; prop((r + c) % 2 ? "Container_Green" : "Container_Red", x, z, r % 2 ? 0 : 0, 1, { kind: "metal", shrink: 0.95 }); if ((r * 3 + c) % 3 === 0) prop((r + c) % 2 ? "Container_Red" : "Container_Green", x, z, 0, 1, { y: 2.6, kind: "metal", shrink: 0.95 }); }
    for (const pz of [4, 40]) { S.box(318, 0.28, pz, 40, 0.2, 4.5, 0x7a5a3a, { vary: 0.06 }); for (let x = 300; x < 336; x += 5) S.box(x, 0.1, pz - 2, 0.5, 0.6, 0.5, 0x4a3a2a, { vary: 0 }); }
    for (const [tx, tz] of [[258, -12], [268, -14]]) S.cyl(tx, 0, tz, 3.4, 7, 0xd8d8d0, 14, { col: true, kind: "metal" });
    prop("WaterTower", 214, -4, 0, 1.4, { col: [3, 13, 3] });
    for (let i = 0; i < 16; i++) prop(pick(["Barrel", "Pallet", "Wheels_Stack", "TrashBag_2", "PlasticBarrier"]), 215 + R(0, 95), R(28, 112), R(0, TAU), 1, {});
    W.zones.push({ name: "HARBOR", x: 268, z: 45, r: 62 });
  }
  // --- FORT KESTREL (north) ---
  {
    const F0 = { x: 0, z: -275 };
    road(0, -20, 0, -252, 7); S.box(F0.x, 0.02, F0.z, 100, 0.05, 64, 0x8a8a7a, { vary: 0.03 }); reserve(-50, 50, -307, -243, "f");
    fenceRing(-50, 50, -307, -243, { s: [-6, 6] });
    building({ kind: "factory", x: -26, z: -285, turns: 0, W: 28, D: 18, H: 7.5, tier: 3, wall: 0x6f7a5c, inner: 0xb8bcb0, floor: 0x66686c, partition: false, doorW: 5, backDoor: 0, winY0: 4.6, winY1: 6.2, winW: 2, winStep: 7, roof: 0x4a5340, trim: 0x33382c });
    building({ kind: "office", x: 28, z: -293, turns: 0, W: 20, D: 10, H: 3.2, tier: 3, wall: 0x7a8466, inner: 0xe0dccf, floor: 0x7a7a70, flatRoof: true, roofColor: 0x4a5340, winW: 1.4, winStep: 4.5, trim: 0x33382c });
    building({ kind: "office", x: 28, z: -267, turns: 0, W: 20, D: 10, H: 3.2, tier: 3, wall: 0x7a8466, inner: 0xe0dccf, floor: 0x7a7a70, flatRoof: true, roofColor: 0x4a5340, winW: 1.4, winStep: 4.5, trim: 0x33382c });
    for (const [tx, tz] of [[-47, -304], [47, -304], [-47, -246], [47, -246]]) tower(tx, tz);
    for (let i = 0; i < 10; i++) prop(pick(["PlasticBarrier", "TrafficBarrier_1", "CinderBlock", "Barrel", "Pallet"]), R(-40, 40), R(-262, -246), R(0, TAU), 1, {});
    prop("Vehicle_Pickup_Armored", -8, -262, 0.3, 1, { src: "veh", kind: "metal", shrink: 0.85 });
    W.zones.push({ name: "FORT KESTREL", x: 0, z: -275, r: 60 });
  }
  // --- MAPLE HEIGHTS (north-west suburb) ---
  {
    road(-310, -110, -205, -110, 7); road(-255, -170, -255, -50, 7);
    for (const x of [-290, -272, -238, -220]) { building({ kind: "house", x, z: -123, turns: 0, W: R(9, 10.4), D: R(6.8, 7.6), H: 3, tier: 1 }); building({ kind: "house", x, z: -97, turns: 2, W: R(9, 10.4), D: R(6.8, 7.6), H: 3, tier: 1 }); }
    for (const [x, z, t] of [[-267, -150, 1], [-243, -150, 3], [-267, -72, 1], [-243, -72, 3]]) building({ kind: "house", x, z, turns: t, W: R(9, 10), D: R(6.8, 7.4), H: 3, tier: 1 });
    for (let i = 0; i < 10; i++) prop(pick(["TrashBag_1", "Barrel", "FireHydrant", "TrafficCone_1"]), R(-305, -205), R(-115, -105), R(0, TAU), 1, { col: false });
    W.zones.push({ name: "MAPLE HEIGHTS", x: -255, z: -110, r: 60 });
  }
  // --- SUNNY FARMS (south) ---
  {
    road(CITY.x + 19.5, 150, CITY.x + 19.5, 235, 6, "dirt"); road(CITY.x + 19.5, 235, 100, 235, 6, "dirt");
    building({ kind: "barn", x: 62, z: 254, turns: 2, W: 16, D: 11, H: 4.2, wall: 0xa83c32, roof: 0x4a4a4e, floor: 0x9a8a5a, partition: false, doorW: 3.6, winY0: 2.2, winY1: 3.4, winW: 1, winStep: 6, tier: 2, trim: 0xe8e2d4 });
    building({ kind: "house", x: 24, z: 258, turns: 2, W: 9.4, D: 7.2, H: 3, tier: 1 }); building({ kind: "house", x: 102, z: 256, turns: 2, W: 9.4, D: 7.2, H: 3, tier: 1 });
    S.cyl(42, 0, 252, 2.4, 11, 0xc9c9c0, 12, { col: true, kind: "metal" }); S.cyl(42, 11, 252, 2.6, 0.4, 0x555a60, 12);
    for (const [fx, fz, fw, fd, ci] of [[30, 292, 42, 26, 0], [88, 290, 34, 24, 1], [-10, 262, 24, 30, 2]]) { S.box(fx, 0.02, fz, fw, 0.04, fd, 0x6b5a3a, { vary: 0.02 }); for (let x = -fw / 2 + 1; x < fw / 2; x += 1.6) S.box(fx + x, 0.18, fz, 0.9, 0.34, fd - 1.2, fieldCols[ci], { vary: 0.1 }); reserve(fx - fw / 2, fx + fw / 2, fz - fd / 2, fz + fd / 2, "f"); }
    for (let i = 0; i < 8; i++) { const hx = 70 + R(-8, 8), hz = 275 + R(-4, 6); S.cyl(hx + i * 0.01, 0.0, hz, 0.8, 1.2, 0xd8c050, 8, { col: true, kind: "wood" }); }
    W.zones.push({ name: "SUNNY FARMS", x: 55, z: 262, r: 50 });
  }
  // --- LAKESIDE CAMP (north-east) ---
  {
    road(100, -145, 100, -200, 6, "dirt"); road(100, -200, 222, -200, 6, "dirt"); road(222, -200, 222, -210, 5, "dirt");
    const C0 = { x: 224, z: -224 }; campfire(C0.x, C0.z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, px = C0.x + Math.cos(a) * 17, pz = C0.z + Math.sin(a) * 17; building({ kind: "house", x: px, z: pz, turns: faceTurns(C0.x - px, C0.z - pz), W: R(8.2, 9), D: R(6.6, 7), H: 3, tier: 1 }); }
    W.zones.push({ name: "LAKESIDE CAMP", x: 224, z: -224, r: 45 });
  }
  // --- scattered cabins across the outer ring ---
  for (let i = 0, n = 0; i < 400 && n < 16; i++) { const a = rnd() * TAU, r = R(150, 295), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z, 16)) continue; building({ kind: "house", x, z, turns: (rnd() * 4) | 0, W: R(8.2, 9.8), D: R(6.6, 7.4), H: 3, tier: 1 }); prop(pick(["Barrel", "Pallet", "TrashBag_2"]), x + R(-9, 9), z + R(-9, 9), 0, 1, { col: false }); n++; }
  // drivable-vehicle yards (positions + heading) – the game picks random ones each match
  W.carYards = [[250, 48, 0], [262, 46, 0], [-20, -250, 0.1], [10, -250, 3], [-240, -111, 0], [-270, -108, 3.14], [90, -60, 1.57], [105, -90, 1.57], [-95, 99, 0], [60, 238, 0], [240, -203, 0], [160, -200, 0]];

  /* ───────────── lone cabins ───────────── */
  [[10, -22, 0], [30, 70, 2], [-30, -50, 1], [152, 40, 3], [-172, -34, 0], [62, 128, 1], [12, 150, 2], [-40, 168, 0], [-150, 150, 3], [150, 120, 2]].forEach(([x, z, t], i) => {
    if (Math.hypot(x, z) > ISLAND_R - 25) return;
    building({ kind: "house", x, z, turns: t, W: R(8.2, 9.6), D: R(6.6, 7.4), H: 3, tier: 1 }); prop(pick(["Barrel", "Pallet", "TrashBag_2"]), x + R(-9, 9), z + R(-9, 9), 0, 1, { col: false });
  });
  W.zones.push({ name: "PINE RIDGE", x: 20, z: 140, r: 45 }, { name: "FARMLAND", x: 40, z: 10, r: 45 }, { name: "OLD MILL", x: 140, z: -55, r: 30 });

  reserve(40, 56, 8, 24, "p"); W.menuSpot = { x: 48, z: 16 };
  /* ───────────── vegetation (instanced) ───────────── */
  {
    const pineM = new Merger(null); // trunk + 3 cone layers
    pineM.cyl(0, 0, 0, 0.28, 2.2, 0x5a3f2a, 6);
    const cone = (r, y, h, col) => { for (let i = 0; i < 8; i++) { const a0 = i / 8 * TAU, a1 = (i + 1) / 8 * TAU, am = (a0 + a1) / 2; const p0 = [Math.cos(a0) * r, y, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, y, Math.sin(a1) * r]; pineM.tri(p0, [0, y + h, 0], p1, col, 0.8 + 0.3 * (Math.cos(am) * 0.5 + 0.5)); } };
    cone(2.1, 1.6, 3.2, 0x2f6a3a); cone(1.7, 3.3, 2.8, 0x2a6234); cone(1.2, 4.9, 2.4, 0x255a30);
    const broadM = new Merger(null); broadM.cyl(0, 0, 0, 0.3, 2.6, 0x6b4a30, 6);
    const blob = (x, y, z, r, col) => { const g = new THREE.IcosahedronGeometry(r, 0), pa = g.attributes.position; const nI = g.toNonIndexed(); const p = nI.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z], b = [p.getX(i + 1) + x, p.getY(i + 1) + y, p.getZ(i + 1) + z], c = [p.getX(i + 2) + x, p.getY(i + 2) + y, p.getZ(i + 2) + z]; broadM.tri(a, c, b, col, 0.85 + ((i / 3) % 3) * 0.1); } };
    blob(0, 4.0, 0, 2.2, 0x4f8f3a); blob(1.2, 3.4, 0.6, 1.5, 0x5a9a42); blob(-1.1, 3.6, -0.7, 1.6, 0x468534);
    const bushM = new Merger(null); { const g = new THREE.IcosahedronGeometry(0.7, 0).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) bushM.tri([p.getX(i), p.getY(i) + 0.45, p.getZ(i)], [p.getX(i + 2), p.getY(i + 2) + 0.45, p.getZ(i + 2)], [p.getX(i + 1), p.getY(i + 1) + 0.45, p.getZ(i + 1)], 0x4a8a38, 0.85 + (i / 3 % 3) * 0.1); }
    const rockM = new Merger(null); { const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) rockM.tri([p.getX(i), p.getY(i) * 0.75, p.getZ(i)], [p.getX(i + 2), p.getY(i + 2) * 0.75, p.getZ(i + 2)], [p.getX(i + 1), p.getY(i + 1) * 0.75, p.getZ(i + 1)], 0x8a8a84, 0.8 + (i / 3 % 4) * 0.08); }
    const treeSets = [{ g: pineM.geometry(), list: [] }, { g: broadM.geometry(), list: [] }, { g: bushM.geometry(), list: [] }, { g: rockM.geometry(), list: [] }];
    const fbm = (x, z) => (Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.018) + Math.sin(x * 0.047 - z * 0.039) * 0.6 + Math.sin(z * 0.09 + x * 0.05) * 0.25);
    let want = Math.round(3200 * Q.veg), tries = 0;
    while (want > 0 && tries++ < 60000) {
      const x = R(-ISLAND_R, ISLAND_R), z = R(-ISLAND_R, ISLAND_R), r = Math.hypot(x, z); if (r > ISLAND_R - 12) continue;
      const f = fbm(x, z), dense = f > 0.55; if (!dense && rnd() > 0.04) continue; if (dense && rnd() > 0.55) continue;
      if (!free(x, z, 3.2)) continue; const s = R(0.8, 1.5), t = rnd() < 0.62 ? 0 : 1;
      treeSets[t].list.push([x, z, s, rnd() * TAU]); cols.push({ x0: x - 0.38 * s, x1: x + 0.38 * s, y0: 0, y1: 5, z0: z - 0.38 * s, z1: z + 0.38 * s, k: "wood" }); want--;
    }
    for (let i = 0; i < 160 * Q.veg; i++) { const x = R(-ISLAND_R, ISLAND_R), z = R(-ISLAND_R, ISLAND_R); if (Math.hypot(x, z) < ISLAND_R - 14 && free(x, z, 2)) { treeSets[2].list.push([x, z, R(0.7, 1.6), rnd() * TAU]); } }
    for (let i = 0; i < 1600 * Q.veg; i++) { const x = R(-ISLAND_R, ISLAND_R), z = R(-ISLAND_R, ISLAND_R); if (Math.hypot(x, z) < ISLAND_R - 14 && free(x, z, 1.5)) treeSets[2].list.push([x, z, R(0.5, 1.1), rnd() * TAU]); }
    for (let i = 0; i < 110; i++) { const x = R(-ISLAND_R, ISLAND_R), z = R(-ISLAND_R, ISLAND_R); if (Math.hypot(x, z) < ISLAND_R - 12 && free(x, z, 3)) { const s = R(0.9, 2.2); treeSets[3].list.push([x, z, s, rnd() * TAU]); cols.push({ x0: x - 0.85 * s, x1: x + 0.85 * s, y0: 0, y1: 1.3 * s, z0: z - 0.85 * s, z1: z + 0.85 * s, k: "concrete" }); } }
    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    treeSets.forEach((set, ti) => {
      // split into 3x3 chunks for frustum culling
      const chunks = {}; for (const e of set.list) { const k = Math.floor((e[0] + 340) / 170) + "," + Math.floor((e[1] + 340) / 170); (chunks[k] || (chunks[k] = [])).push(e); }
      for (const k of Object.keys(chunks)) {
        const L = chunks[k], im = new THREE.InstancedMesh(set.g, treeMat, L.length);
        L.forEach((e, i) => { dummy.position.set(e[0], 0, e[1]); dummy.rotation.set(0, e[3], 0); const sc = e[2]; dummy.scale.set(sc, sc * (ti === 3 ? 1 : 0.9 + rnd() * 0.25), sc); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); tint.setScalar(0.85 + rnd() * 0.3); if (ti === 2) tint.setHSL(0.27 + rnd() * 0.06, 0.45, 0.28 + rnd() * 0.1); im.setColorAt(i, tint); });
        im.castShadow = ti < 2 && Q.shadow > 0; im.receiveShadow = false; im.frustumCulled = true; im.computeBoundingSphere(); scene.add(im);
      }
    });
    W.treeCount = treeSets[0].list.length + treeSets[1].list.length;
    W.zones.push({ name: "WHISPERING WOODS", x: 130, z: 110, r: 55 });
  }

  /* ───────────── flush props into merged meshes ───────────── */
  for (const b of batches.values()) {
    const g = mergeGeometries(b.geos, false); if (!g) continue;
    const m = new THREE.Mesh(g, b.mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); b.geos.forEach((x) => x.dispose());
  }
  // static (global merged) mesh
  { const sm = new THREE.Mesh(S.geometry(), matV); sm.castShadow = true; sm.receiveShadow = true; scene.add(sm); }

  /* ───────────── collision grid ───────────── */
  function addToGrid(c) { const cx0 = Math.floor(c.x0 / CELL), cx1 = Math.floor(c.x1 / CELL), cz0 = Math.floor(c.z0 / CELL), cz1 = Math.floor(c.z1 / CELL); for (let x = cx0; x <= cx1; x++) for (let z = cz0; z <= cz1; z++) { const k = (x + GOFF) * 256 + (z + GOFF); let a = W.grid.get(k); if (!a) W.grid.set(k, a = []); a.push(c); } c.stamp = 0; }
  cols.forEach(addToGrid);
  let stamp = 1;
  W.near = (x, z, r, cb) => { const cx0 = Math.floor((x - r) / CELL), cx1 = Math.floor((x + r) / CELL), cz0 = Math.floor((z - r) / CELL), cz1 = Math.floor((z + r) / CELL); stamp++; for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) { const a = W.grid.get((cx + GOFF) * 256 + (cz + GOFF)); if (!a) continue; for (const c of a) { if (c.stamp === stamp) continue; c.stamp = stamp; cb(c); } } };

  const blockedAt = (x, z, r) => { let hit = false; W.near(x, z, r + 0.3, (c) => { if (c.y1 <= 0.35 || c.y0 >= 1.3) return; const nx = Math.max(c.x0, Math.min(x, c.x1)), nz = Math.max(c.z0, Math.min(z, c.z1)); if (Math.hypot(x - nx, z - nz) < r) hit = true; }); return hit; };
  W.blockedAt = blockedAt;
  for (const b of W.buildings) {
    b.spots = b.spots.map((s) => {
      if (!blockedAt(s[0], s[1], 0.42)) return s;
      for (let rad = 0.5; rad <= 2.6; rad += 0.4) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = s[0] + Math.cos(a) * rad, z = s[1] + Math.sin(a) * rad; if (x > b.x0 + 0.9 && x < b.x1 - 0.9 && z > b.z0 + 0.9 && z < b.z1 - 0.9 && !blockedAt(x, z, 0.42)) return [x, z]; }
      return null;
    }).filter(Boolean);
    for (const s of b.spots) W.spots.push({ x: s[0], z: s[1], tier: b.tier, b: b.id });
  }
  /* move a vertical capsule (circle r) out of colliders; feet height y, height h. returns true if pushed */
  W.resolve = (p, r, y, h) => {
    let pushed = false;
    for (let it = 0; it < 2; it++) W.near(p.x, p.z, r + 0.5, (c) => {
      if (c.y1 <= y + 0.35 || c.y0 >= y + h) return;
      const nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1)); let dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; }
      pushed = true;
    });
    const d = Math.hypot(p.x, p.z), lim = ISLAND_R - 6; if (d > lim) { p.x *= lim / d; p.z *= lim / d; }
    return pushed;
  };
  /* ray vs world: returns {t, kind, nx,ny,nz} or null */
  const hitBox = (ox, oy, oz, dx, dy, dz, c, maxT) => {
    let t0 = 0, t1 = maxT, nx = 0, ny = 0, nz = 0;
    const slab = (o, d, a, b, ax) => { if (Math.abs(d) < 1e-9) return o >= a && o <= b; let ta = (a - o) / d, tb = (b - o) / d, sgn = -1; if (ta > tb) { const q = ta; ta = tb; tb = q; sgn = 1; } if (ta > t0) { t0 = ta; nx = ny = nz = 0; if (ax === 0) nx = sgn; else if (ax === 1) ny = sgn; else nz = sgn; } if (tb < t1) t1 = tb; return t0 <= t1; };
    if (!slab(ox, dx, c.x0, c.x1, 0) || !slab(oy, dy, c.y0, c.y1, 1) || !slab(oz, dz, c.z0, c.z1, 2)) return null;
    return t0 < maxT && t0 >= 0 ? { t: t0, nx, ny, nz } : null;
  };
  W.ray = (ox, oy, oz, dx, dy, dz, maxT) => {
    let best = null; stamp++;
    const step = CELL * 0.5, n = Math.ceil(maxT / step);
    for (let i = 0; i <= n; i++) {
      const t = Math.min(maxT, i * step), x = ox + dx * t, z = oz + dz * t; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let ax = cx - 0; ax <= cx; ax++) { const a = W.grid.get((ax + GOFF) * 256 + (cz + GOFF)); if (!a) continue; for (const c of a) { if (c.stamp === stamp) continue; c.stamp = stamp; const h = hitBox(ox, oy, oz, dx, dy, dz, c, best ? best.t : maxT); if (h && (!best || h.t < best.t)) { best = h; h.kind = c.k; } } }
      if (best && best.t < t - CELL) break;
    }
    if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < (best ? best.t : maxT)) best = { t, kind: Math.hypot(ox + dx * t, oz + dz * t) > ISLAND_R - 30 ? "sand" : "dirt", nx: 0, ny: 1, nz: 0 }; }
    return best;
  };
  W.buildingAt = (x, z) => { for (const b of W.buildings) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b; return null; };
  W.surfaceAt = (x, z) => {
    const b = W.buildingAt(x, z); if (b) return b.surface;
    for (const r of W.roads) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.type === "dirt" ? "dirt" : "concrete";
    if (Math.hypot(x, z) > ISLAND_R - 26) return "sand";
    for (const r of W.rects) if (r.kind === "f" && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return "concrete";
    return "grass";
  };
  return W;
}
