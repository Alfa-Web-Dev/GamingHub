/* Metro Sprint world builders — original procedural geometry on top of CC0 models (Kenney city kit, Quaternius props). */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const LW = 2.6, TILE = 48, ROOF = 3.5;
export const BEND = { uBend: { value: 0.0009 }, uCurve: { value: 0 } };
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

/* curved-horizon: every material bends down (and sideways) with view-space depth squared */
export function bendify(mat) {
  if (mat.userData.bent) return mat; mat.userData.bent = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBend = BEND.uBend; sh.uniforms.uCurve = BEND.uCurve;
    sh.vertexShader = sh.vertexShader.replace("void main() {", "uniform float uBend;\nuniform float uCurve;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\n mvPosition.y -= uBend * mvPosition.z * mvPosition.z; mvPosition.x += uCurve * mvPosition.z * mvPosition.z; gl_Position = projectionMatrix * mvPosition;");
  };
  mat.customProgramCacheKey = () => "bend" + mat.type;
  return mat;
}
export const matVC = bendify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 }));
export const matTrain = bendify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }));
export const matWin = bendify(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));   // windows: dark by day, lit by night (colour multiplier)
export const matLamp = bendify(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));  // always-on lights
export const matPoster = [];

/* ───── geometry merger with baked shading ───── */
const _c = new THREE.Color();
export class Merger {
  constructor() { this.list = []; }
  add(g, col, k = 1) {
    g = g.index ? g.toNonIndexed() : g;
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const p = g.attributes.position, n = g.attributes.normal, cnt = p.count, c = new Float32Array(cnt * 3);
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < cnt; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const hh = Math.max(0.01, y1 - y0); _c.set(col);
    for (let i = 0; i < cnt; i++) {
      const ny = n.getY(i), nz = n.getZ(i), nx = n.getX(i);
      let s = ny > 0.5 ? 1 : ny < -0.5 ? 0.5 : 0.84 + 0.06 * nz + 0.04 * nx;
      s *= (0.8 + 0.2 * Math.min(1, (p.getY(i) - y0) / hh)) * k;
      c[i * 3] = _c.r * s; c[i * 3 + 1] = _c.g * s; c[i * 3 + 2] = _c.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3)); this.list.push(g);
  }
  box(x, y, z, w, h, d, col, k = 1) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); this.add(g, col, k); }
  /* rotated box: rx about X (pitch) */
  rbox(x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); this.add(g, col); }
  cyl(axis, x, y, z, r, len, col, seg = 10, r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, len, seg); if (axis === "x") g.rotateZ(Math.PI / 2); else if (axis === "z") g.rotateX(Math.PI / 2); g.translate(x, y, z); this.add(g, col);
  }
  /* wedge rising from y0 at near (z0) to y0+h at far (z1<z0) */
  wedge(x0, x1, z0, z1, y0, h, col) {
    const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0 + h, z1], D = [x0, y0 + h, z1], E = [x0, y0, z1], F = [x1, y0, z1];
    const tri = (a, b, c) => [...a, ...b, ...c], v = [];
    v.push(...tri(A, B, C), ...tri(A, C, D));             // sloped top
    v.push(...tri(A, D, E));                                // left side
    v.push(...tri(B, F, C));                                // right side
    v.push(...tri(E, D, C), ...tri(E, C, F));              // back
    v.push(...tri(A, E, F), ...tri(A, F, B));              // bottom
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.add(g, col);
  }
  build() { if (!this.list.length) return null; const g = mergeGeometries(this.list, false); this.list.length = 0; return g; }
}
function mesh(geo, mat) { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; }
function box(m, x, y, z, w, h, d, c, k) { m.box(x, y, z, w, h, d, c, k); }

/* ───── trains ───── */
export const LIVERIES = [
  { A: 0x1f5fbf, B: 0xe8eef5, S: 0xffc400, name: "blue" }, { A: 0xc0282d, B: 0xf1e8dc, S: 0x1d1f26, name: "red" },
  { A: 0x1c8a5a, B: 0xe9f0e2, S: 0xf2c230, name: "green" }, { A: 0xe07a1f, B: 0xaab3bd, S: 0x1b1f27, name: "orange" },
  { A: 0x6a3fb5, B: 0xdcd6ef, S: 0x2dd4bf, name: "purple" }, { A: 0x2b303b, B: 0x5d6675, S: 0xff3b81, name: "graffiti" },
];
const CAR = 14;
const trainCache = {};
export function trainGeo(cars, li) {
  const key = cars + "_" + li; if (trainCache[key]) return trainCache[key];
  const L = LIVERIES[li], body = new Merger(), win = new Merger(), lamp = new Merger(), len = cars * CAR;
  for (let c = 0; c < cars; c++) {
    const z0 = -c * CAR, zc = z0 - CAR / 2 + 0.02;
    box(body, 0, 0.5, zc, 2.0, 0.36, CAR - 0.5, 0x23262e);                    // underframe
    box(body, 0, 0.98, zc, 2.3, 0.74, CAR - 0.4, L.A);                          // skirt
    box(body, 0, 1.95, zc, 2.3, 1.22, CAR - 0.4, L.B);                          // window band body
    box(body, 0, 2.95, zc, 2.3, 0.9, CAR - 0.4, L.A);                           // upper band
    box(body, 0, 2.55, zc, 2.32, 0.07, CAR - 0.4, L.S);                         // stripe
    box(body, 0, 1.3, zc, 2.32, 0.06, CAR - 0.4, L.S);
    box(body, 0, 3.47, zc, 2.1, 0.12, CAR - 0.3, 0x9aa1ab);                     // roof
    box(body, 0, 3.55, zc, 1.5, 0.04, CAR - 1.2, 0xb4bac4);
    for (let i = 0; i < 4; i++) box(body, 0, 3.535, zc - 5.2 + i * 3.4, 2.0, 0.02, 0.12, 0x6f7681);
    // windows + doors on both sides
    for (const sx of [-1, 1]) {
      const x = sx * 1.16;
      for (const [wz0, ww] of [[-1.3, 1.2], [-5.0, 1.9], [-7.0, 1.9], [-9.0, 1.9], [-12.8, 1.2]]) {
        const wz = z0 + wz0; win.box(x, 2.0, wz, 0.03, 0.82, ww - 0.1, 0xb9dcff, 1); body.box(x - sx * 0.005, 2.0, wz, 0.02, 0.92, ww + 0.05, 0x222a35);
      }
      for (const dz of [3.0, 11.0]) { // doors
        body.box(x, 1.7, z0 - dz, 0.05, 2.15, 1.3, L.A === 0x2b303b ? 0x1b1e26 : 0x2c3140); win.box(x + sx * 0.02, 2.15, z0 - dz, 0.03, 0.9, 0.9, 0xb9dcff, 1);
        body.box(x + sx * 0.03, 1.7, z0 - dz, 0.03, 2.1, 0.04, 0x0e1016);
      }
    }
    // roof equipment on the sides (low, doesn't block running lane centre)
    for (const sx of [-1, 1]) body.box(sx * 0.95, 3.62, zc, 0.22, 0.12, CAR - 2, 0x7e8691);
    // bogies
    for (const bz of [-3.2, -10.8]) for (const ax of [-0.8, 0.8]) for (const sx of [-1, 1]) { body.cyl("x", sx * 0.88, 0.46, z0 + bz + ax, 0.46, 0.14, 0x15171c, 14); body.cyl("x", sx * 0.95, 0.46, z0 + bz + ax, 0.22, 0.05, 0x7b828c, 8); }
    for (const bz of [-3.2, -10.8]) box(body, 0, 0.55, z0 + bz, 1.9, 0.18, 2.6, 0x1b1d23);
    // gangway between cars
    if (c > 0) box(body, 0, 2.0, z0 + 0.0, 2.0, 2.5, 0.3, 0x15171b);
    if (L.name === "graffiti" && Math.random() < 1) for (let i = 0; i < 4; i++) { const gz = z0 - 1.4 - i * 3.4, gc = pick([0xff3b81, 0x22d3ee, 0xfacc15, 0x84cc16, 0xa78bfa]); for (const sx of [-1, 1]) body.box(sx * 1.17, 1.0 + Math.random() * 0.2, gz, 0.02, 0.45, 2.3, gc); }
  }
  // loco-style front (near end, +z) with windshield, lights and chevron bumper
  box(body, 0, 1.95, 0.04, 2.3, 2.9, 0.08, L.A);
  box(body, 0, 2.42, 0.1, 1.85, 0.95, 0.05, 0x1a2230); win.box(0, 2.42, 0.13, 1.7, 0.78, 0.03, 0xcfe6ff, 1);
  box(body, 0, 1.24, 0.12, 2.1, 0.5, 0.06, 0xf2c200);
  for (let i = 0; i < 7; i++) box(body, -0.9 + i * 0.3, 1.24, 0.16, 0.14, 0.5, 0.04, 0x15171b);
  box(body, 0, 0.72, 0.2, 2.2, 0.24, 0.3, 0x1c1e24);
  lamp.box(-0.8, 1.9, 0.12, 0.34, 0.2, 0.05, 0xfff2c0); lamp.box(0.8, 1.9, 0.12, 0.34, 0.2, 0.05, 0xfff2c0); lamp.box(0, 3.1, 0.12, 0.5, 0.12, 0.05, 0xfff2c0);
  lamp.box(-0.6, 0.72, 0.36, 0.2, 0.1, 0.04, 0xff8a3c); lamp.box(0.6, 0.72, 0.36, 0.2, 0.1, 0.04, 0xff8a3c);
  box(body, 0, 3.0, 0.1, 0.9, 0.25, 0.05, 0xe9edf2);
  // tail
  box(body, 0, 1.95, -len - 0.04, 2.3, 2.9, 0.08, L.A); lamp.box(-0.8, 1.3, -len - 0.1, 0.3, 0.16, 0.04, 0xff2a2a); lamp.box(0.8, 1.3, -len - 0.1, 0.3, 0.16, 0.04, 0xff2a2a);
  const g = { body: body.build(), win: win.build(), lamp: lamp.build(), len };
  return (trainCache[key] = g);
}
export function makeTrainObject(cars, li) {
  const g = trainGeo(cars, li), grp = new THREE.Group();
  grp.add(mesh(g.body, matTrain), mesh(g.win, matWin), mesh(g.lamp, matLamp)); return grp;
}

/* ramp onto a train roof: near end at z=0 (ground) rising to ROOF at z=-len */
const rampCache = {};
export function makeRamp(len = 9) {
  if (!rampCache[len]) {
    const m = new Merger(), l = new Merger(), w = 1.1;
    m.wedge(-w, w, 0, -len, 0, ROOF - 0.12, 0x5d6570);
    const ang = Math.atan2(ROOF - 0.12, len);
    for (let i = 1; i < len / 0.7; i++) { const t = (i * 0.7) / len; m.rbox(0, (ROOF - 0.12) * t + 0.05, -i * 0.7, 2.1, 0.06, 0.22, 0x2a2e36, ang * -1 + 0); }
    for (const sx of [-1, 1]) { m.wedge(sx * w - 0.06 + (sx > 0 ? 0 : 0), sx * w + 0.06, 0.02, -len - 0.02, 0.0, ROOF - 0.04, 0xe9b81a); }
    for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) { const t = (i + 0.5) / 8; m.rbox(sx * (w + 0.065), (ROOF - 0.12) * t * 0.5 + 0.02, -len * t, 0.03, 0.35, 0.5, 0x15171b, 0, 0, 0); }
    l.box(-w, 0.12, 0.05, 0.14, 0.1, 0.05, 0xffa03c); l.box(w, 0.12, 0.05, 0.14, 0.1, 0.05, 0xffa03c);
    rampCache[len] = { body: m.build(), lamp: l.build() };
  }
  const g = new THREE.Group(); g.add(mesh(rampCache[len].body, matVC), mesh(rampCache[len].lamp, matLamp)); return g;
}

let lowGeo, gantryGeo;
export function makeLow() {
  if (!lowGeo) {
    const m = new Merger(), l = new Merger();
    for (const sx of [-1, 1]) { box(m, sx * 1.0, 0.5, 0, 0.12, 1.0, 0.16, 0x3a3f49); box(m, sx * 1.0, 0.04, 0, 0.5, 0.08, 0.5, 0x2a2e36); }
    for (let i = 0; i < 8; i++) { box(m, -0.9 + i * 0.257, 0.78, 0, 0.26, 0.3, 0.14, i % 2 ? 0xf5f5f5 : 0xe53935); box(m, -0.9 + i * 0.257, 0.4, 0, 0.26, 0.3, 0.14, i % 2 ? 0xe53935 : 0xf5f5f5); }
    l.box(-1.0, 1.06, 0, 0.16, 0.12, 0.16, 0xffb020); l.box(1.0, 1.06, 0, 0.16, 0.12, 0.16, 0xffb020);
    lowGeo = { b: m.build(), l: l.build() };
  }
  const g = new THREE.Group(); g.add(mesh(lowGeo.b, matVC), mesh(lowGeo.l, matLamp)); return g;
}
export function makeGantry() {
  if (!gantryGeo) {
    const m = new Merger(), l = new Merger();
    for (const sx of [-1, 1]) { box(m, sx * 1.24, 1.5, 0, 0.18, 3.0, 0.22, 0x3a3f49); box(m, sx * 1.24, 0.05, 0, 0.55, 0.1, 0.55, 0x23262e); }
    box(m, 0, 2.5, 0, 2.7, 0.2, 0.3, 0x2f343d);
    for (let i = 0; i < 9; i++) box(m, -1.0 + i * 0.25, 1.72, 0, 0.25, 0.42, 0.18, i % 2 ? 0xf5f5f5 : 0xe53935);
    box(m, 0, 2.05, 0, 2.3, 0.07, 0.2, 0x1b1d23);
    l.box(-1.0, 2.64, 0.0, 0.2, 0.1, 0.2, 0xff4040); l.box(1.0, 2.64, 0, 0.2, 0.1, 0.2, 0xff4040);
    gantryGeo = { b: m.build(), l: l.build() };
  }
  const g = new THREE.Group(); g.add(mesh(gantryGeo.b, matVC), mesh(gantryGeo.l, matLamp)); return g;
}

/* ───── track bed + platform edges + catenary (shared by every tile) ───── */
let baseGeo;
export function makeBase() {
  if (!baseGeo) {
    const m = new Merger(), l = new Merger();
    box(m, 0, -0.3, -TILE / 2, 9.4, 0.3, TILE, 0x6f6a62);
    for (let i = -1; i <= 1; i++) { box(m, i * LW, -0.12, -TILE / 2, 2.1, 0.06, TILE, 0x58544d); for (const sx of [-1, 1]) { box(m, i * LW + sx * 0.72, 0.07, -TILE / 2, 0.11, 0.14, TILE, 0xc4c9d1); box(m, i * LW + sx * 0.72, -0.02, -TILE / 2, 0.22, 0.04, TILE, 0x3c3f46); } }
    for (let z = 0.5; z < TILE; z += 1.0) for (let i = -1; i <= 1; i++) box(m, i * LW, -0.04, -z, 2.1, 0.1, 0.3, 0x8a8478);
    for (const sx of [-1, 1]) {
      box(m, sx * 5.6, 0.1, -TILE / 2, 2.2, 0.5, TILE, 0xa9a69f); box(m, sx * 4.62, 0.37, -TILE / 2, 0.22, 0.04, TILE, 0xf2c200);
      for (const z of [6, 30]) { box(m, sx * 6.5, 4.2, -z, 0.35, 8.2, 0.35, 0x59606b); box(m, sx * 6.5, 0.2, -z, 0.8, 0.4, 0.8, 0x8a8f98); }
    }
    for (const z of [6, 30]) { box(m, 0, 9.0, -z, 13.6, 0.22, 0.22, 0x59606b);  }
    baseGeo = { b: m.build(), l: l.build() };
  }
  const g = new THREE.Group(); g.add(mesh(baseGeo.b, matVC)); return g;
}

/* ───── posters / billboards ───── */
function posterTex(title, sub, c1, c2) {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256; const x = cv.getContext("2d");
  const g = x.createLinearGradient(0, 0, 512, 256); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.fillStyle = "rgba(255,255,255,.14)"; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(60 + i * 90, 210 - (i % 3) * 30, 70, 0, 7); x.fill(); }
  x.fillStyle = "#fff"; x.font = "900 76px Impact,Arial Black,sans-serif"; x.textAlign = "center"; x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 8; x.fillText(title, 256, 130);
  x.font = "700 32px Arial,sans-serif"; x.fillText(sub, 256, 190); x.strokeStyle = "rgba(255,255,255,.8)"; x.lineWidth = 8; x.strokeRect(8, 8, 496, 240);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function initPosters() {
  const defs = [["METRO", "SPRINT · RUN THE CITY", "#7c3aed", "#ec4899"], ["FRESH", "COLD BREW COFFEE", "#0ea5e9", "#22d3ee"], ["SKY AIR", "FLY FOR LESS", "#2563eb", "#1e3a8a"], ["NEO", "PHONE 12 PRO", "#f97316", "#facc15"], ["GREEN", "GO ELECTRIC", "#16a34a", "#84cc16"], ["PIZZA", "HOT & FAST", "#dc2626", "#fb923c"], ["CITY BANK", "SAVE SMART", "#0f766e", "#14b8a6"], ["ARCADE", "PLAY MORE", "#9333ea", "#06b6d4"]];
  for (const d of defs) matPoster.push(bendify(new THREE.MeshBasicMaterial({ map: posterTex(...d), toneMapped: false })));
}
export const posterColor = new THREE.Color(1, 1, 1);
export function billboard(w, h) { // returns mesh with random poster, facing +z
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pick(matPoster)); m.frustumCulled = false; return m;
}

/* ───── scenery variants ───── */
const GRAFF = [0xff3b81, 0x22d3ee, 0xfacc15, 0x84cc16, 0xa78bfa, 0xfb923c];
function windows(vc, win, x, y0, z0, w, h, floors, cols, face, lit = 0.65) {
  // face: +1/-1 => faces +x / -x (toward the track when placed on left/right side); face 'z' => faces +z
  const fh = h / floors, cw = w / cols;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const on = Math.random() < lit, col = on ? pick([0xffe2a0, 0xffd27a, 0xcfe8ff, 0xffe9c0]) : 0x1c2230, tgt = on ? win : vc;
    if (face === "z") tgt.box(x - w / 2 + cw * (c + 0.5), y0 + fh * (f + 0.55), z0 + 0.03, cw * 0.55, fh * 0.5, 0.05, col);
    else tgt.box(x + face * 0.03, y0 + fh * (f + 0.55), z0 - w / 2 + cw * (c + 0.5), 0.05, fh * 0.5, cw * 0.55, col);
  }
}
function tower(vc, win, x, z, w, d, h, col, faceX) {
  box(vc, x, h / 2, z, w, h, d, col); box(vc, x, h + 0.3, z, w * 0.96, 0.6, d * 0.96, 0x4a4f5a);
  if (Math.random() < 0.5) box(vc, x + rnd(-w / 4, w / 4), h + 1.6, z + rnd(-d / 4, d / 4), w * 0.3, 2.2, d * 0.3, 0x59606b);
  const fl = Math.floor(h / 3.2), cols = Math.max(2, Math.floor(d / 2.6));
  windows(vc, win, x + faceX * (w / 2 + 0.02), 1.4, z, d, h - 1.8, fl, cols, faceX > 0 ? 1 : -1, 0.62); // inner face
  windows(vc, win, x, 1.4, z + d / 2 + 0.02, w, h - 1.8, fl, Math.max(2, Math.floor(w / 2.6)), "z", 0.62);
}
function lamppost(vc, lamp, x, z, side) {
  box(vc, x, 2.6, z, 0.14, 5.2, 0.14, 0x30343b); box(vc, x - side * 0.6, 5.15, z, 1.3, 0.1, 0.1, 0x30343b); lamp.box(x - side * 1.15, 5.05, z, 0.5, 0.1, 0.3, 0xfff0c8);
}
function wallWithGraffiti(vc, x, z0, len, h, side) {
  box(vc, x, h / 2, z0 - len / 2, 0.5, h, len, 0x8c8f96); box(vc, x, h + 0.1, z0 - len / 2, 0.8, 0.2, len, 0x6c7079);
  for (let i = 0; i < len / 6; i++) if (Math.random() < 0.7) { const gz = z0 - 1.5 - i * 6 - rnd(0, 1.5), gc = pick(GRAFF), gh = rnd(1, 2.2); box(vc, x - side * 0.27, 1 + gh / 2, gz, 0.03, gh, rnd(2, 4), gc); if (Math.random() < 0.6) box(vc, x - side * 0.28, 1.2 + gh / 2, gz + 0.2, 0.03, gh * 0.4, 2, pick(GRAFF)); }
}

export function buildVariant(kind, A) {
  const vc = new Merger(), win = new Merger(), lamp = new Merger(), grp = new THREE.Group(), extras = [];
  const model = (set, name, x, z, sc, ry, y = 0) => { const s = A[set][name].scene.clone(true); s.scale.setScalar(sc); s.position.set(x, y, z); s.rotation.y = ry; grp.add(s); return s; };
  const kb = ["building-small-a", "building-small-b", "building-small-c", "building-small-d", "building-garage"];
  if (kind === "yard") {
    for (const sx of [-1, 1]) {
      wallWithGraffiti(vc, sx * 7.0, 0, TILE, 3.2, sx);
      box(vc, sx * 14, -0.1, -TILE / 2, 13, 0.1, TILE, 0x5d7f3d);
      for (let i = 0; i < 4; i++) { const z = -6 - i * 12 + rnd(-1.5, 1.5), n = pick(kb), sc = rnd(7, 10); model("city", n, sx * rnd(13, 16), z, sc, sx > 0 ? -Math.PI / 2 : Math.PI / 2); }
      for (let i = 0; i < 7; i++) { const z = -3 - i * 7 + rnd(-1, 1), sc = rnd(2.2, 3.4); model("city", pick(["grass-trees", "grass-trees-tall"]), sx * rnd(9, 11.5), z, sc, Math.random() * 6.3, 0.0); }
      for (let z = 4; z < TILE; z += 16) lamppost(vc, lamp, sx * 5.2, -z, sx);
      for (let i = 0; i < 3; i++) { const z = -rnd(4, 44); model("env", pick(["Barrel", "TrashBag_1", "CinderBlock", "Pallet"]), sx * rnd(5.0, 6.0), z, 1.0, Math.random() * 6.3, 0.5); }
      box(vc, sx * 24, 6, -TILE / 2, 6, 12, TILE, 0x7a8896);
    }
    if (Math.random() < 0.6) model("env", "WaterTower", pick([-1, 1]) * 20, -rnd(8, 40), 1.4, 0);
  } else if (kind === "station") {
    const s = pick([-1, 1]);
    for (const sx of [-1, 1]) {
      if (sx === s) {   // platform with canopy
        box(vc, sx * 8.2, 0.55, -TILE / 2, 4.2, 1.1, TILE, 0xb9b5ac); box(vc, sx * 6.62, 0.75, -TILE / 2, 0.3, 0.1, TILE, 0xf2c200);
        for (let z = 6; z < TILE; z += 12) { box(vc, sx * 6.9, 3, -z, 0.25, 4, 0.25, 0x3f4650); box(vc, sx * 9.8, 3, -z, 0.25, 4, 0.25, 0x3f4650); }
        box(vc, sx * 8.4, 5.1, -TILE / 2, 5.4, 0.25, TILE, 0x2f6fb0); box(vc, sx * 8.4, 5.3, -TILE / 2, 5.5, 0.08, TILE, 0xe9eef5);
        for (let z = 8; z < TILE; z += 12) { lamp.box(sx * 8.4, 4.9, -z, 3.2, 0.06, 0.4, 0xfff4d0); box(vc, sx * 9.4, 1.4, -z + 2.5, 0.5, 0.9, 2.0, 0x5b4636); box(vc, sx * 9.65, 1.75, -z + 2.5, 0.08, 0.5, 2.0, 0x5b4636); }
        box(vc, sx * 11.4, 2.8, -TILE / 2, 0.4, 5.6, TILE, 0xd8d4cb);
        for (let z = 12; z < TILE; z += 24) { box(vc, sx * 11.1, 1.2, -z, 0.8, 2.2, 1.2, 0x1e293b); lamp.box(sx * 10.68, 1.3, -z, 0.04, 1.6, 0.9, 0x7dd3fc); }
        // station sign
        box(vc, sx * 8.4, 4.35, -24, 0.12, 0.9, 5.2, 0x1d4ed8); lamp.box(sx * 8.33, 4.35, -24, 0.04, 0.6, 4.7, 0xe0f2fe);
      } else { wallWithGraffiti(vc, sx * 7, 0, TILE, 3.6, sx); }
      for (let i = 0; i < 3; i++) tower(vc, win, sx * rnd(20, 26), -8 - i * 16, rnd(9, 13), rnd(9, 13), rnd(18, 40), pick([0x7e8794, 0x9a8f86, 0x6d7a8c, 0xa4a8b2]), -sx);
    }
  } else if (kind === "downtown") {
    for (const sx of [-1, 1]) {
      wallWithGraffiti(vc, sx * 7, 0, TILE, 3.0, sx); box(vc, sx * 12, -0.1, -TILE / 2, 9, 0.1, TILE, 0x7d8087);
      for (let i = 0; i < 3; i++) tower(vc, win, sx * rnd(14, 18), -6 - i * 16, rnd(8, 12), rnd(11, 14), rnd(28, 62), pick([0x7b8796, 0x6b7280, 0xa8aeb8, 0x8c7f77, 0x4d5b6c]), -sx);
      for (let i = 0; i < 2; i++) tower(vc, win, sx * rnd(30, 38), -12 - i * 24, rnd(10, 14), rnd(12, 16), rnd(35, 80), pick([0x60728a, 0x7d8896, 0x574f5c]), -sx);
      for (let z = 4; z < TILE; z += 16) lamppost(vc, lamp, sx * 5.2, -z, sx);
      if (Math.random() < 0.5) { const b = billboard(8, 4); b.position.set(sx * 8.5, 7, -rnd(10, 36)); b.rotation.y = sx * -Math.PI / 2 + (sx > 0 ? 0 : 0); b.rotation.y = -sx * Math.PI / 2; grp.add(b); box(vc, sx * 8.6, 3, b.position.z, 0.3, 6, 0.3, 0x3a3f49); }
    }
  } else if (kind === "overpass") {
    const zc = -24;
    box(vc, 0, 8.3, zc, 54, 1.0, 9, 0x8e9198); box(vc, 0, 8.85, zc, 54, 0.15, 8.6, 0x2b2e34);
    for (const sx of [-1, 1]) for (const dz of [-4.2, 4.2]) { box(vc, sx * 14, 9.5, zc + dz, 28, 1.0, 0.3, 0xb9bcc3); }
    for (let i = -2; i <= 2; i++) lamp.box(i * 10, 8.95, zc, 3.5, 0.02, 0.22, 0xf5f5f5);
    for (const sx of [-1, 1]) { for (const dz of [-3, 3]) box(vc, sx * 7.4, 4.2, zc + dz, 1.1, 8.4, 1.1, 0x9a9da4); box(vc, sx * 7.4, 8.0, zc, 1.8, 0.4, 8.6, 0x7e8189); box(vc, sx * 7.6, 0.8, zc, 2.2, 1.6, 6.8, 0x8f9299); }
    for (const sx of [-1, 1]) { wallWithGraffiti(vc, sx * 7, 0, TILE, 3.2, sx); for (let i = 0; i < 2; i++) tower(vc, win, sx * rnd(16, 24), -10 - i * 24, rnd(9, 12), rnd(10, 13), rnd(20, 45), pick([0x7e8794, 0x6d7a8c, 0xa4a8b2]), -sx); }
    // tail lights of cars on the bridge
    for (let i = 0; i < 5; i++) { const cx = -22 + i * 11 + rnd(-2, 2), lane = pick([-1.4, 1.4]); box(vc, cx, 9.35, zc + lane, 3.6, 0.7, 1.6, pick([0xc0392b, 0x2c3e50, 0xe5e7eb, 0x1e8449, 0xf1c40f])); lamp.box(cx - 1.81, 9.4, zc + lane, 0.05, 0.2, 1.2, 0xff2a2a); lamp.box(cx + 1.81, 9.4, zc + lane, 0.05, 0.2, 1.2, 0xfff0c0); }
  } else if (kind === "industrial") {
    for (const sx of [-1, 1]) {
      wallWithGraffiti(vc, sx * 7, 0, TILE, 2.6, sx); box(vc, sx * 15, -0.1, -TILE / 2, 15, 0.1, TILE, 0x5b5f66);
      box(vc, sx * 18, 4.5, -14, 10, 9, 24, pick([0x8a95a3, 0xa8845c, 0x7a8f7a])); box(vc, sx * 18, 9.3, -14, 10.4, 0.6, 24.4, 0x4c525c);
      for (let i = 0; i < 3; i++) box(vc, sx * 12.9, 2.3, -6 - i * 8, 0.2, 4, 5, 0x3d4550);
      lamp.box(sx * 12.8, 4.7, -14, 0.08, 0.2, 18, 0xffe6a0);
      for (const z of [-36, -41]) { box(vc, sx * 14, 3.5, z, 3.6, 7, 3.6, 0xb0b5bd); box(vc, sx * 14, 7.1, z, 3.7, 0.3, 3.7, 0x8b9099); }
      model("env", sx > 0 ? "Container_Red" : "Container_Green", sx * 11, -34, 1, Math.PI / 2, 0); model("env", sx > 0 ? "Container_Green" : "Container_Red", sx * 11, -34, 1, Math.PI / 2, 2.62);
      box(vc, sx * 28, 12, -20, 3, 24, 3, 0x808890); lamp.box(sx * 28, 24.5, -20, 0.6, 0.6, 0.6, 0xff3030);
      for (let z = 4; z < TILE; z += 16) lamppost(vc, lamp, sx * 5.2, -z, sx);
    }
  } else if (kind === "tunnel" || kind === "tunnelIn") {
    for (const sx of [-1, 1]) { box(vc, sx * 6.2, 4, -TILE / 2, 0.8, 8, TILE, 0x70747c); box(vc, sx * 6.2, 4, -TILE / 2, 0.82, 0.4, TILE, 0x3a3d44); }
    box(vc, 0, 8.4, -TILE / 2, 13.6, 0.8, TILE, 0x5f636b);
    for (let z = 2; z < TILE; z += 6) { box(vc, 0, 8.0, -z, 13.4, 0.5, 0.6, 0x4a4e56); for (const sx of [-1, 1]) box(vc, sx * 5.7, 4, -z, 0.5, 8, 0.6, 0x555961); lamp.box(-2.6, 7.7, -z - 3, 0.5, 0.08, 2.4, 0xfff0c8); lamp.box(2.6, 7.7, -z - 3, 0.5, 0.08, 2.4, 0xfff0c8); }
    for (const sx of [-1, 1]) { for (let z = 3; z < TILE; z += 12) lamp.box(sx * 5.4, 3.2, -z, 0.06, 0.12, 1.6, 0xffb347); box(vc, sx * 6.9, 9.5, -TILE / 2, 1, 5, TILE, 0x30333a); }
    box(vc, 0, 12.2, -TILE / 2, 16, 4.6, TILE, 0x30333a);
    if (kind === "tunnelIn") { // portal at the near end
      box(vc, -7.6, 5, -0.5, 3.4, 10.4, 2.2, 0x7d818a); box(vc, 7.6, 5, -0.5, 3.4, 10.4, 2.2, 0x7d818a); box(vc, 0, 9.6, -0.5, 18, 2.4, 2.2, 0x6d717a);
      for (let i = 0; i < 6; i++) { box(vc, -5.5 + i * 2.2, 8.1, 0.65, 1.1, 0.3, 0.1, i % 2 ? 0xf2c200 : 0x15171b); }
      lamp.box(0, 8.5, 0.62, 3.0, 0.5, 0.06, 0xfff0c8);
      for (const sx of [-1, 1]) { tower(vc, win, sx * 20, -3, 11, 12, 30, 0x6d7a8c, -sx); }
    }
  }
  const out = [mesh(vc.build(), matVC), mesh(win.build(), matWin), mesh(lamp.build(), matLamp)].filter(Boolean);
  out.forEach((m) => grp.add(m));
  // make sure every material from loaded models is bent
  grp.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(bendify); } });
  return grp;
}

/* ───── sky dome, skyline, stars, clouds ───── */
export function makeSky() {
  const g = new THREE.SphereGeometry(520, 24, 16);
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 top,mid,hor;varying vec3 vP;void main(){float h=clamp(vP.y,-0.1,1.);vec3 c=mix(hor,mid,smoothstep(0.0,0.28,h));c=mix(c,top,smoothstep(0.22,0.9,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}" });
  const m = new THREE.Mesh(g, mat); m.renderOrder = -10; m.frustumCulled = false; return { mesh: m, u };
}
export function makeSkyline() {
  const gr = new THREE.Group(), mk = new Merger();
  for (let ring = 0; ring < 3; ring++) {
    const R = 300 + ring * 55, n = 46 + ring * 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.05, w = rnd(14, 30), h = rnd(30, 120) * (1 + ring * 0.15), x = Math.cos(a) * R, z = Math.sin(a) * R;
      const g = new THREE.BoxGeometry(w, h, rnd(14, 28)); g.rotateY(-a); g.translate(x, h / 2 - 8, z); mk.add(g, 0xffffff, 0.62 + ring * 0.14);
    }
  }
  const geo = mk.build(); const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; gr.add(m); return { group: gr, mat };
}
export function makeStars() {
  const n = 380, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.3 + 0.15, r = 480; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  m.frustumCulled = false; return m;
}
