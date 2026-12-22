// People. Bodies are sculpted from blended shapes, turned into smooth meshes,
// and moved by a small skeleton with hand-written poses.
import * as T from '../../vendor/three.js';
import { patch } from '../gfx/materials.js';
import { rng } from '../sim/engine.js';

// ---- sculpting tools -------------------------------------------------------
const len = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = len(a, b, c), k1 = len(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
const cone = (a, b, r1, r2) => { // capsule with two radii
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / l2, 0, 1); return len(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h); };
};
const disc = (cx, cy, cz, r, h, e = 0.008) => (x, y, z) => { const d = len(x - cx, z - cz) - r + e, v = Math.abs(y - cy) - h + e; return Math.min(Math.max(d, v), 0) + len(Math.max(d, 0), Math.max(v, 0)) - e; };
const boxS = (cx, cy, cz, hx, hy, hz, e = 0.01) => (x, y, z) => { const a = Math.abs(x - cx) - hx + e, b = Math.abs(y - cy) - hy + e, c = Math.abs(z - cz) - hz + e; return len(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - e; };
const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const union = (...f) => (x, y, z) => { let d = 1e9; for (const g of f) d = Math.min(d, g(x, y, z)); return d; };
const cut = (f, g, k = 0.012) => (x, y, z) => smax(f(x, y, z), g(x, y, z), k);
const flatZ = (f, s) => (x, y, z) => f(x, y, z * s) / Math.max(1, s * 0.95);

function mesh(f, lo, hi, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => v[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, cnt = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; cnt++; }
    idx[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / cnt) * cell, lo[1] + (j + y / cnt) * cell, lo[2] + (k + z / cnt) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], !s);
  }
  // Settle every vertex exactly on the surface and read its true normal.
  const nor = new Float32Array(pos.length), e = 0.004;
  for (let i = 0; i < pos.length; i += 3) {
    let gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], d = f(x, y, z);
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const s = clamp(d, -cell, cell) * 0.9; pos[i] -= gx * s; pos[i + 1] -= gy * s; pos[i + 2] -= gz * s;
    }
    nor[i] = gx; nor[i + 1] = gy; nor[i + 2] = gz;
  }
  return { pos, nor, tri };
}

// ---- skeleton ---------------------------------------------------------------
const A = 0.70, AX = Math.sin(A), AY = -Math.cos(A); // arms rest 40 degrees out
const J = {
  hips: [0, 0.64, 0], spine: [0, 0.76, 0], chest: [0, 0.9, 0], head: [0, 1.09, 0.005],
  armL: [0.15, 1.0, 0], foreL: [0.15 + AX * 0.19, 1.0 + AY * 0.19, 0], handL: [0.15 + AX * 0.37, 1.0 + AY * 0.37, 0],
  legL: [0.074, 0.62, 0], shinL: [0.08, 0.35, 0.004], footL: [0.082, 0.075, 0],
};
for (const b of ['arm', 'fore', 'hand', 'leg', 'shin', 'foot']) J[`${b}R`] = [-J[`${b}L`][0], J[`${b}L`][1], J[`${b}L`][2]];
J.eyes = [0, 1.33, 0.1];
export const BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'eyes'];
const PARENT = { spine: 'hips', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR', eyes: 'head' };
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const TIP = { hips: J.spine, spine: J.chest, chest: [0, 1.04, 0], head: [0, 1.45, 0], armL: J.foreL, foreL: J.handL, handL: [J.handL[0] + AX * 0.1, J.handL[1] + AY * 0.1, 0], legL: J.shinL, shinL: J.footL, footL: [0.085, 0.03, 0.12], armR: J.foreR, foreR: J.handR, handR: [J.handR[0] - AX * 0.1, J.handR[1] + AY * 0.1, 0], legR: J.shinR, shinR: J.footR, footR: [-0.085, 0.03, 0.12], eyes: [0, 1.33, 0.2] };
const segD = (p, a, b) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(px - bx * h, py - by * h, pz - bz * h); };

// ---- wardrobe -----------------------------------------------------------------
const mir = (p) => [-p[0], p[1], p[2]], lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HEADC = [0, 1.3, 0.005];

function sculpt(o, cell) {
  const parts = [];
  const add = (name, f, lo, hi, bones, c = cell) => parts.push({ name, ...mesh(f, lo, hi, c), bones });
  const chest = o.chest ?? 0.108, belly = o.belly ?? 0.112, aR = o.armR ?? 0.04, lR = o.legR ?? 0.062;
  const both = (f) => (x, y, z) => f(Math.abs(x), y, z);
  // Top, with sleeves.
  const sl = o.sleeve ?? 0.5, armEnd = sl <= 1 ? lerp3(J.armL, J.foreL, sl) : lerp3(J.foreL, J.handL, sl - 1);
  const sleeves = sl <= 0 ? () => 9 : sl <= 1 ? cone(J.armL, armEnd, aR + 0.022, aR + 0.02) : blend(0.02, cone(J.armL, J.foreL, aR + 0.02, aR + 0.012), cone(J.foreL, armEnd, aR + 0.012, aR + 0.008));
  const torso = flatZ(blend(0.06, cone([0, 0.72, 0], [0, 0.95, 0], belly, chest), cone([0.03, 0.985, 0], [0.12, 0.985, 0], 0.075, 0.06)), 1.18);
  const sleeveCut = sl > 0 ? cut(sleeves, (x, y) => (x - armEnd[0]) * AX + (y - armEnd[1]) * AY, 0.006) : sleeves;
  const hem = o.coat ?? 0.63;
  let top = blend(0.045, torso, sleeveCut);
  if (o.coat) top = blend(0.03, top, flatZ(cone([0, 0.7, 0], [0, hem - 0.03, 0], belly + 0.004, belly + 0.022 + (o.flare ?? 0)), 1.12));
  add('top', cut(both(top), (x, y) => hem - y, 0.008), [-0.46, hem - 0.03, -0.24], [0.46, 1.1, 0.24], ['hips', 'spine', 'chest', 'armL', 'foreL', 'armR', 'foreR', ...(o.coat ? ['legL', 'legR'] : [])]);
  // Trousers or skirt.
  const cuff = o.cuff ?? 0.1;
  if (o.skirt) {
    add('bottom', cut(cut(flatZ(cone([0, 0.68, 0], [0, o.skirt - 0.12, 0], belly + 0.006, belly + 0.09), 1.1), (x, y) => o.skirt - y, 0.006), (x, y) => y - 0.74), [-0.26, o.skirt - 0.03, -0.26], [0.26, 0.78, 0.26], ['hips', 'legL', 'legR', 'shinL', 'shinR']);
    add('skin', both(cone(J.legL, J.footL, 0.05, 0.033)), [-0.16, 0.03, -0.08], [0.16, 0.7, 0.08], ['legL', 'shinL', 'legR', 'shinR']);
  } else {
    const legs = both(blend(0.03, flatZ(ell(0, 0.665, 0, belly + 0.004, 0.085, belly + 0.006), 1.12), cone(J.legL, J.shinL, lR + 0.012, lR - 0.006), cone(J.shinL, [J.footL[0], cuff - 0.03, 0], lR - 0.006, lR - 0.012)));
    add('bottom', cut(legs, (x, y) => cuff - y, 0.006), [-0.24, cuff - 0.03, -0.2], [0.24, 0.8, 0.2], ['hips', 'legL', 'shinL', 'legR', 'shinR']);
    if (cuff > 0.12) add(o.socks ? 'socks' : 'skin', both(cone(J.shinL, J.footL, 0.044, 0.034)), [-0.14, 0.03, -0.07], [0.14, 0.42, 0.07], ['shinL', 'shinR', 'footL', 'footR']);
    else if (o.socks) add('socks', both(cone([0.081, 0.16, 0], J.footL, 0.04, 0.036)), [-0.14, 0.03, -0.07], [0.14, 0.22, 0.07], ['shinL', 'shinR', 'footL', 'footR']);
  }
  const sh = o.shoe ?? 1;
  add('shoes', both(cut(blend(0.03, ell(0.088, 0.036, 0.045, 0.05 * sh, 0.05 * sh, 0.1 * sh), ell(0.083, 0.062, -0.01, 0.046 * sh, 0.05 * sh, 0.055 * sh)), (x, y) => -y, 0.004)), [-0.17, -0.02, -0.11], [0.17, 0.14, 0.19], ['footL', 'footR'], cell * 0.8);
  // Arms and hands.
  const hd = J.handL, palm = [hd[0] + AX * 0.045, hd[1] + AY * 0.045, 0.004], hs = o.hand ?? 1;
  const arm = blend(0.02, sl < 1 ? cone(lerp3(J.armL, J.foreL, Math.max(0, sl - 0.2)), J.foreL, aR, aR * 0.92) : () => 9, sl < 1.8 ? cone(J.foreL, J.handL, aR * 0.92, aR * 0.78) : cone(lerp3(J.foreL, J.handL, 0.85), J.handL, aR * 0.8, aR * 0.75));
  const hand = blend(0.012, cone([hd[0] + AX * 0.02, hd[1] + AY * 0.02, 0], [hd[0] + AX * 0.075 * hs, hd[1] + AY * 0.075 * hs, 0.006], 0.032 * hs, 0.029 * hs), cone([palm[0] - 0.01, palm[1], 0.018], [palm[0] - 0.012, palm[1] - 0.028, 0.045 * hs], 0.015 * hs, 0.012 * hs));
  add(o.gloves ? 'accent' : 'skin', both(hand), [-0.52, 0.56, -0.06], [0.52, 0.78, 0.09], ['foreL', 'handL', 'foreR', 'handR'], cell * 0.8);
  if (sl < 1.8) add('skin', both(arm), [-0.45, 0.62, -0.07], [0.45, 1.04, 0.07], ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR']);
  // Head.
  const hw = o.headW ?? 0.168, hh = o.headH ?? 0.19, n = o.nose ?? 0.024;
  const skull = blend(0.05, ell(...HEADC, hw, hh, 0.168), ell(0, 1.225, 0.03, hw * (o.jaw ?? 0.72), 0.1, 0.12));
  const noseF = o.bigNose ? blend(0.02, cone([0, 1.292, 0.15], [0, 1.283, 0.225], 0.03, 0.034)) : ell(0, 1.283, 0.178, n * 0.95, n, n * 1.15);
  const ear = blend(0.012, ell(hw + 0.004, 1.283, -0.005, 0.02, 0.042, 0.03));
  add('skin', blend(0.018, both(blend(0.02, skull, ear)), noseF, cone([0, 1.0, -0.005], [0, 1.16, 0], 0.052, 0.055)), [-0.23, 0.97, -0.2], [0.23, 1.52, 0.29], ['head', 'chest'], cell * 0.85);
  // Hair.
  const shell = (g) => ell(HEADC[0], HEADC[1] + 0.008, HEADC[2] - 0.006, hw + g, hh + g, 0.168 + g);
  const face = (lx, ly, y0) => ell(0, y0, 0.2, lx, ly, 0.17);
  const H = {
    short: () => cut(cut(shell(0.017), (x, y, z) => -face(0.145, 0.15, 1.27)(x, y, z), 0.02), (x, y, z) => 1.235 + z * 0.25 - y + 0.0, 0.02),
    side: () => blend(0.03, cut(cut(shell(0.02), (x, y, z) => -face(0.14, 0.14, 1.265)(x, y, z), 0.02), (x, y, z) => 1.24 + z * 0.3 - y, 0.02), ell(0.05, 1.47, 0.1, 0.1, 0.04, 0.07)),
    bob: () => cut(cut(blend(0.05, shell(0.028), ell(0, 1.23, -0.03, hw + 0.035, 0.13, 0.15)), (x, y, z) => -face(0.13, 0.165, 1.255)(x, y, z), 0.025), (x, y) => 1.14 - y, 0.02),
    long: () => cut(cut(blend(0.06, shell(0.026), ell(0, 1.13, -0.09, 0.15, 0.22, 0.085)), (x, y, z) => -face(0.13, 0.165, 1.26)(x, y, z), 0.025), (x, y) => 0.93 - y, 0.03),
    bun: () => blend(0.02, cut(cut(shell(0.016), (x, y, z) => -face(0.142, 0.15, 1.265)(x, y, z), 0.02), (x, y, z) => 1.21 + z * 0.35 - y, 0.02), ell(0, 1.5, -0.075, 0.072, 0.064, 0.07)),
    pony: () => blend(0.03, cut(cut(shell(0.018), (x, y, z) => -face(0.142, 0.15, 1.265)(x, y, z), 0.02), (x, y, z) => 1.21 + z * 0.35 - y, 0.02), cone([0, 1.4, -0.18], [0, 1.18, -0.25], 0.045, 0.024)),
    afro: () => { const b = cut(ell(0, 1.36, -0.02, 0.235, 0.215, 0.215), (x, y, z) => -face(0.14, 0.16, 1.25)(x, y, z), 0.03); return (x, y, z) => b(x, y, z) + 0.006 * Math.sin(x * 70) * Math.sin(y * 70) * Math.sin(z * 70); },
    bald: () => cut(cut(cut(shell(0.013), (x, y, z) => -face(0.16, 0.2, 1.3)(x, y, z), 0.02), (x, y) => y - 1.345, 0.015), (x, y, z) => 1.22 + z * 0.3 - y, 0.02),
    lick: () => blend(0.02, ell(0.02, 1.415, 0.145, 0.075, 0.032, 0.036), ell(0.068, 1.395, 0.15, 0.036, 0.03, 0.028)),
  };
  if (o.hair && H[o.hair]) add('hair', H[o.hair](), [-0.27, 0.88, -0.31], [0.27, 1.62, 0.24], ['head', ...(o.hair === 'long' ? ['chest'] : [])], cell * 0.95);
  if (o.beard) add('hair', cut(blend(0.02, ell(0, 1.205, 0.045, hw * 0.86, 0.095, 0.135)), (x, y, z) => -blend(0.02, ell(0, 1.262, 0.2, 0.075, 0.03, 0.1), (a, b) => 1.262 - b)(x, y, z), 0.012), [-0.2, 1.07, -0.1], [0.2, 1.3, 0.23], ['head'], cell * 0.9);
  // Hats.
  const dome = (g, y0, tilt = 0) => cut(shell(g), (x, y, z) => y0 + z * tilt - y, 0.006);
  const Q = {
    capBack: () => { add('hat', dome(0.026, 1.375, 0.05), [-0.24, 1.33, -0.24], [0.24, 1.56, 0.24], ['head'], cell * 0.9); add('hat2', (x, y, z) => ell(0, 0, 0, 0.125, 0.014, 0.12)(x, (y - 1.372) - (z + 0.2) * 0.22, z + 0.235), [-0.17, 1.27, -0.38], [0.17, 1.46, -0.1], ['head'], cell * 0.8); },
    cap: () => { add('hat', dome(0.026, 1.38, 0.02), [-0.24, 1.33, -0.24], [0.24, 1.56, 0.24], ['head'], cell * 0.9); add('hat2', (x, y, z) => ell(0, 0, 0, 0.12, 0.013, 0.11)(x, (y - 1.388) + (z - 0.2) * 0.2, z - 0.235), [-0.17, 1.3, 0.1], [0.17, 1.45, 0.38], ['head'], cell * 0.8); },
    beanie: () => { add('hat', blend(0.01, dome(0.03, 1.36), ell(0, 1.55, -0.01, 0.04, 0.04, 0.04)), [-0.24, 1.32, -0.24], [0.24, 1.62, 0.24], ['head']); add('hat2', cut(cut(shell(0.042), (x, y) => 1.345 - y, 0.006), (x, y) => y - 1.4, 0.006), [-0.25, 1.32, -0.25], [0.25, 1.43, 0.25], ['head'], cell * 0.8); },
    toque: () => { add('hat', blend(0.03, disc(0, 1.5, -0.01, 0.155, 0.08), ell(0, 1.62, -0.01, 0.21, 0.09, 0.2)), [-0.25, 1.38, -0.26], [0.25, 1.74, 0.24], ['head']); },
    pillbox: () => { add('hat', disc(0, 1.485, -0.01, 0.138, 0.048), [-0.18, 1.4, -0.19], [0.18, 1.56, 0.17], ['head'], cell * 0.8); add('hat2', disc(0, 1.445, -0.01, 0.143, 0.011, 0.005), [-0.18, 1.41, -0.19], [0.18, 1.48, 0.17], ['head'], cell * 0.7); },
    sun: () => { add('hat', union(dome(0.03, 1.39), (x, y, z) => ell(0, 1.4, 0, 0.34, 0.014, 0.33)(x, y + len(x, z) * 0.12 - 0.02, z)), [-0.38, 1.3, -0.37], [0.38, 1.58, 0.37], ['head'], cell); add('hat2', cut(cut(shell(0.037), (x, y) => 1.41 - y, 0.004), (x, y) => y - 1.44, 0.004), [-0.24, 1.38, -0.24], [0.24, 1.47, 0.24], ['head'], cell * 0.7); },
    bowler: () => { add('hat', union(cut(ell(0, 1.42, -0.005, 0.175, 0.16, 0.175), (x, y) => 1.415 - y, 0.006), disc(0, 1.42, -0.005, 0.24, 0.012)), [-0.28, 1.38, -0.28], [0.28, 1.62, 0.28], ['head'], cell * 0.9); },
    band: () => { add('hat', cut(cut(shell(0.024), (x, y) => 1.385 - y, 0.004), (x, y) => y - 1.43, 0.004), [-0.24, 1.36, -0.24], [0.24, 1.46, 0.24], ['head'], cell * 0.7); },
  };
  Q[o.hat]?.();
  // Extras.
  if (o.pack) add('prop', boxS(0, 0.87, -0.165, 0.11, 0.14, 0.055, 0.04), [-0.16, 0.7, -0.26], [0.16, 1.05, -0.08], ['chest', 'spine']);
  if (o.scarf) add('accent', blend(0.02, flatZ((x, y, z) => { const q = len(x, z) - 0.075; return len(q, (y - 1.06) * 0.9) - 0.036; }, 1), cone([0.05, 1.03, 0.09], [0.06, 0.85, 0.13], 0.03, 0.035)), [-0.16, 0.78, -0.16], [0.16, 1.13, 0.2], ['chest'], cell * 0.8);
  const hx = J.handR[0] - AX * 0.07, hy = J.handR[1] + AY * 0.07;
  if (o.carry === 'case') { add('prop', boxS(hx, hy - 0.16, 0, 0.035, 0.11, 0.16, 0.012), [hx - 0.07, hy - 0.3, -0.2], [hx + 0.07, hy - 0.02, 0.2], ['handR'], cell * 0.8); add('prop2', union(boxS(hx, hy - 0.03, 0, 0.008, 0.008, 0.055, 0.005), boxS(hx, hy - 0.05, 0.05, 0.008, 0.025, 0.008, 0.005), boxS(hx, hy - 0.05, -0.05, 0.008, 0.025, 0.008, 0.005)), [hx - 0.03, hy - 0.1, -0.09], [hx + 0.03, hy, 0.09], ['handR'], 0.009); }
  if (o.carry === 'bag') { add('prop', blend(0.02, boxS(hx, hy - 0.2, 0, 0.045, 0.1, 0.12, 0.03)), [hx - 0.09, hy - 0.34, -0.16], [hx + 0.09, hy - 0.06, 0.16], ['handR'], cell * 0.85); add('prop2', (x, y, z) => { const q = len(y - (hy - 0.1), z) - 0.075; return len(q, x - hx) - 0.008; }, [hx - 0.03, hy - 0.2, -0.1], [hx + 0.03, hy, 0.1], ['handR'], 0.01); }
  return { parts, skullZ: (x, y) => { let z = 0.3; for (let i = 0; i < 60; i++) { const d = skull(Math.abs(x), y, z); if (d < 0.0004) break; z -= d * 0.8; } return z; } };
}

// Eyes, brows and mouth sit exactly on the surface of the face.
function faceParts(o, zAt) {
  const out = [];
  const shape = (name, geo, bone) => { const g = geo.toNonIndexed ? (geo.index ? geo.toNonIndexed() : geo) : geo; out.push({ name, pos: Array.from(g.attributes.position.array), nor: g.attributes.normal.array, tri: Array.from({ length: g.attributes.position.count }, (_, i) => i), bones: [bone] }); };
  const ey = 1.318, ex = o.eyeX ?? 0.056, er = o.eyeR ?? 0.0205;
  for (const s of [-1, 1]) {
    const e = new T.SphereGeometry(1, 14, 10); e.scale(er, er * 1.38, 0.012); e.rotateY(s * 0.3); e.translate(s * ex, ey, zAt(s * ex, ey) - 0.001); shape('eye', e, 'eyes');
    const w = new T.SphereGeometry(1, 8, 6); w.scale(er * 0.3, er * 0.36, 0.005); w.translate(s * ex + er * 0.3, ey + er * 0.55, zAt(s * ex, ey) + 0.0095); shape('white', w, 'eyes');
    if (o.brow !== 0) { const b = new T.CapsuleGeometry(0.0062, 0.034, 3, 6); b.rotateZ(Math.PI / 2 + s * (o.browTilt ?? -0.14)); b.translate(s * ex, ey + 0.052, zAt(s * ex, ey + 0.052) + 0.001); shape('hair', b, 'head'); }
  }
  const strip = (name, top, bot, x0, x1, lift) => {
    const n = 18, P = [], N = [], v = (x, y) => [x, y, zAt(x, y) + lift];
    for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, q = [v(a, bot(a)), v(b, bot(b)), v(b, top(b)), v(a, bot(a)), v(b, top(b)), v(a, top(a))]; for (const p of q) { P.push(...p); const l = len(p[0], p[1] - 1.25, p[2]); N.push(p[0] / l, (p[1] - 1.25) / l, p[2] / l); } }
    out.push({ name, pos: P, nor: new Float32Array(N), tri: Array.from({ length: P.length / 3 }, (_, i) => i), bones: ['head'] });
  };
  if (o.grin) {
    const w = 0.082, c = (x) => 1.218 + (x / w) ** 2 * 0.03;
    strip('white', (x) => c(x) + 0.002, (x) => c(x) - 0.042 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)), -w, w, 0.003);
    strip('mouth', (x) => c(x) + 0.006, (x) => c(x) + 0.001, -w, w, 0.004);
  } else { const w = o.mouthW ?? 0.042, m = o.smile ?? 0.013; const c = (x) => 1.217 + (x / w) ** 2 * m; strip('mouth', (x) => c(x) + 0.0042 * (1.05 - (x / w) ** 2), (x) => c(x) - 0.0042 * (1.05 - (x / w) ** 2), -w, w, 0.0025); }
  if (o.glasses) for (const s of [-1, 1]) {
    const r = new T.TorusGeometry(0.036, 0.0045, 8, 24); r.translate(s * 0.057, ey, 0.187); shape('metal', r, 'head');
    if (o.shades) { const d = new T.CircleGeometry(0.036, 20); d.translate(s * 0.057, ey, 0.188); shape('eye', d, 'head'); }
    const t = new T.CylinderGeometry(0.004, 0.004, 0.19, 6); t.rotateX(Math.PI / 2); t.rotateY(s * 0.14); t.translate(s * 0.108, ey + 0.005, 0.095); shape('metal', t, 'head');
    if (s > 0) { const q = new T.CylinderGeometry(0.004, 0.004, 0.045, 6); q.rotateZ(Math.PI / 2); q.translate(0, ey + 0.008, 0.188); shape('metal', q, 'head'); }
  }
  if (o.wristband) { const r = new T.TorusGeometry(0.039, 0.011, 10, 24), p = lerp3(J.foreR, J.handR, 0.8); r.rotateX(Math.PI / 2); r.rotateZ(-A); r.translate(...p); shape('accent', r, 'foreR'); }
  if (o.headphones) { const r = new T.TorusGeometry(0.2, 0.012, 8, 30, Math.PI); r.translate(0, 1.32, 0); shape('accent', r, 'head'); for (const s of [-1, 1]) { const c = new T.CylinderGeometry(0.05, 0.05, 0.036, 20); c.rotateZ(Math.PI / 2); c.translate(s * 0.196, 1.295, 0); shape('accent', c, 'head'); } }
  if (o.buttons) for (let i = 0; i < 4; i++) { const b = new T.SphereGeometry(0.009, 8, 6); b.translate(0, 0.74 + i * 0.065, (o.belly ?? 0.112) * 0.86 + 0.004 - i * 0.002); shape('metal', b, i < 2 ? 'spine' : 'chest'); }
  return out;
}

const PATTERN = { none: 0, stripes: 1, check: 2, dots: 3, pin: 4, suit: 5, floral: 6, apron: 7, zip: 8, tux: 9 };

function assemble(o, cell) {
  const { parts, skullZ } = sculpt(o, cell);
  parts.push(...faceParts(o, skullZ));
  let nv = 0, nt = 0;
  for (const p of parts) { nv += p.pos.length / 3; nt += p.tri.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(nt) : new Uint16Array(nt), names = [];
  let v = 0, t = 0;
  for (const p of parts) {
    const n = p.pos.length / 3;
    pos.set(p.pos, v * 3); nor.set(p.nor, v * 3);
    for (let i = 0; i < p.tri.length; i++) idx[t + i] = p.tri[i] + v;
    for (let i = 0; i < n; i++) {
      const q = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]];
      const w = p.bones.map((b) => [B[b], p.bones.length === 1 ? 1 : 1 / (segD(q, J[b], TIP[b]) + 0.012) ** 6]).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const s = w.reduce((a, b) => a + b[1], 0);
      w.forEach(([b, k], j) => { si[(v + i) * 4 + j] = b; sw[(v + i) * 4 + j] = k / s; });
    }
    names.push([p.name, v, n]);
    v += n; t += p.tri.length;
  }
  const geo = { position: new T.BufferAttribute(pos, 3), normal: new T.BufferAttribute(nor, 3), skinIndex: new T.Uint8BufferAttribute(si, 4), skinWeight: new T.BufferAttribute(sw, 4), index: new T.BufferAttribute(idx, 1), names, nv };
  return geo;
}

// ---- cast --------------------------------------------------------------------
const TYPES = {
  you: { hat: 'capBack', hair: 'lick', bigNose: true, grin: true, sleeve: 0.62, cuff: 0.13, socks: true, shoe: 1.24, hand: 1.18, wristband: true, belly: 0.116, chest: 0.112, eyeX: 0.05, eyeR: 0.022, pattern: 'stripes' },
  suit: { hair: 'side', sleeve: 1.9, coat: 0.56, pattern: 'suit', carry: 'case', jaw: 0.8 },
  exec: { hair: 'bun', sleeve: 1.9, coat: 0.6, skirt: 0.36, pattern: 'suit', carry: 'bag', legR: 0.05 },
  casual: { hair: 'short', sleeve: 0.55, pattern: 'check', beard: true, belly: 0.118 },
  student: { hair: 'pony', sleeve: 1.75, coat: 0.6, pack: true, pattern: 'zip', headphones: true, headW: 0.164 },
  chef: { hat: 'toque', hair: 'short', sleeve: 1.6, coat: 0.5, buttons: true, belly: 0.142, chest: 0.12, headW: 0.176, smile: 0.018 },
  bellhop: { hat: 'pillbox', hair: 'short', sleeve: 1.95, buttons: true, pattern: 'none', gloves: true },
  granny: { hair: 'bun', glasses: true, sleeve: 1.8, coat: 0.6, skirt: 0.3, pattern: 'dots', belly: 0.13, carry: 'bag', scarf: false },
  kid: { hat: 'beanie', hair: 'bob', sleeve: 0.7, pack: true, pattern: 'stripes', cuff: 0.3, socks: true, headW: 0.182, headH: 0.196 },
  tourist: { hat: 'sun', hair: 'long', sleeve: 0.5, pattern: 'floral', cuff: 0.32, glasses: true, shades: true },
  jogger: { hat: 'band', hair: 'afro', sleeve: 0.35, cuff: 0.38, socks: true, pattern: 'none' },
  artist: { hair: 'long', scarf: true, sleeve: 1.8, coat: 0.5, pattern: 'none', flare: 0.02 },
  gent: { hat: 'bowler', hair: 'bald', beard: true, sleeve: 1.9, coat: 0.44, pattern: 'pin', belly: 0.128, carry: 'case' },
  lady: { hair: 'long', sleeve: 0.45, skirt: 0.26, pattern: 'none', legR: 0.05, belly: 0.102, chest: 0.1, carry: 'bag' },
  vip: { hair: 'side', sleeve: 1.9, coat: 0.56, pattern: 'tux', glasses: true, shades: true },
  waiter: { hair: 'short', sleeve: 1.9, pattern: 'tux', belly: 0.106 },
};
const SKIN = [0xf3c7a5, 0xe8b08a, 0xd69a72, 0xb97a52, 0x8f5a3a, 0x6a4029, 0xf6d3b8], HAIR = [0x2a1a12, 0x17110f, 0x5a3520, 0x8a5a2c, 0xc58a44, 0xa8412a, 0xbdb7ae, 0x3a2418];
const OUT = {
  you: { top: 0x4a96f0, top2: 0x14141a, bottom: 0x17171c, shoes: 0x101014, socks: 0xf4f2ec, hat: 0x35c41c, hat2: 0x8f6de0, hair: 0xe08a24, accent: 0xf4c81e, skin: 0xf0b894 },
  suit: [{ top: 0x2f3b50, top2: 0xb23a2e, bottom: 0x2a3547 }, { top: 0x5b5149, top2: 0x2f6f62, bottom: 0x4a423b }, { top: 0x8a8f96, top2: 0x27406a, bottom: 0x74797f }, { top: 0x6b3f2a, top2: 0xd9a650, bottom: 0x2f2723 }],
  exec: [{ top: 0x8c2f3a, top2: 0x8c2f3a, bottom: 0x31262b }, { top: 0x2e5a55, top2: 0x2e5a55, bottom: 0x1f2f2f }, { top: 0xd9c4a0, top2: 0xd9c4a0, bottom: 0x6a5340 }],
  casual: [{ top: 0xb2432f, top2: 0x2c2422, bottom: 0x35507a }, { top: 0x4e7a4a, top2: 0xe6dcc6, bottom: 0x6a5a48 }, { top: 0xe0a53a, top2: 0x7a4a22, bottom: 0x2d3e58 }],
  student: [{ top: 0xe7ba3c, top2: 0xffffff, bottom: 0x3a4d6b, prop: 0xc9553a, accent: 0x20242a }, { top: 0x6fae9a, top2: 0xffffff, bottom: 0x2a2a30, prop: 0x3b4f86, accent: 0xe8e2d6 }],
  chef: [{ top: 0xf6f3ec, top2: 0xf6f3ec, bottom: 0x3a3d44, hat: 0xfbfaf6, shoes: 0x1c1c20, metal: 0x3a3a3a }],
  bellhop: [{ top: 0xa8242b, top2: 0xa8242b, bottom: 0x1f1d24, hat: 0xa8242b, hat2: 0xe0b050, accent: 0xf6f3ec, metal: 0xe0b050 }],
  granny: [{ top: 0x9a7fb8, top2: 0xefe4f4, bottom: 0x5b5470, hair: 0xd9d6d2, prop: 0x7a3f2c }, { top: 0x7fae98, top2: 0xf4efe0, bottom: 0x5a6a58, hair: 0xe6e2dc, prop: 0x4a3a5a }],
  kid: [{ top: 0xf0503c, top2: 0xfdf3dc, bottom: 0x35609a, hat: 0xffc93a, hat2: 0x2f8a78, prop: 0x2f8a78 }, { top: 0x5ac0d8, top2: 0xfdf3dc, bottom: 0x6a4a86, hat: 0xe85a8a, hat2: 0xfdf3dc, prop: 0xf0a030 }],
  tourist: [{ top: 0x2fa39a, top2: 0xffd25e, bottom: 0xd8c39a, hat: 0xe9d7a8, hat2: 0xb5432f }, { top: 0xe8604c, top2: 0xfff0c8, bottom: 0x4a6a9a, hat: 0xf0e2ba, hat2: 0x2f6f62 }],
  jogger: [{ top: 0x27c0a8, bottom: 0x20242e, hat: 0xffffff, shoes: 0xff6a3a }, { top: 0xff7a4a, bottom: 0x2b2f58, hat: 0xffe14a, shoes: 0xf4f4f4 }],
  artist: [{ top: 0x3a3436, bottom: 0x24262c, accent: 0xd0563a }, { top: 0x7d8a66, bottom: 0x4a3e36, accent: 0xe6c052 }],
  gent: [{ top: 0x3c3a44, top2: 0x8a8896, bottom: 0x302e36, hat: 0x26242a }],
  lady: [{ top: 0xd6493f, bottom: 0xd6493f, prop: 0xe4c07a }, { top: 0x27725f, bottom: 0x27725f, prop: 0xd9b25c }, { top: 0xf0b93f, bottom: 0xf0b93f, prop: 0x6a3a2a }],
  vip: [{ top: 0xe2b34a, top2: 0x17151a, bottom: 0x1c1a20 }],
  waiter: [{ top: 0x1d1b20, top2: 0x1d1b20, bottom: 0x1d1b20 }],
};
const ROUGH = { skin: 0.55, top: 0.82, bottom: 0.86, shoes: 0.32, socks: 0.9, hair: 0.6, hat: 0.75, hat2: 0.7, accent: 0.6, eye: 0.08, white: 0.35, mouth: 0.6, metal: 0.3, prop: 0.5, prop2: 0.4 };

let material = null;
const personMaterial = () => material ??= patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), {
  vPars: 'attribute vec4 aMat; attribute vec3 aCol2; varying vec4 vMat; varying vec3 vCol2, vRest;',
  vBegin: 'vMat=aMat; vCol2=aCol2; vRest=position;',
  fPars: /* glsl */`varying vec4 vMat; varying vec3 vCol2, vRest;
    float aa(float d){ float w=fwidth(d); return smoothstep(-w,w,d); }`,
  fColor: /* glsl */`{ int p=int(vMat.y+.5); vec3 r=vRest; vec3 a=diffuseColor.rgb;
    if(p==1){ float s=abs(fract(r.y*10.5+.12)-.5)-.27; a=mix(vCol2,a,aa(-s)); }
    else if(p==2){ float s=abs(fract(r.x*13.)-.5)-.25,q=abs(fract(r.y*13.)-.5)-.25; a=mix(a,vCol2,(aa(s)*.45+aa(q)*.45)); }
    else if(p==3){ vec2 g=vec2(atan(r.x,r.z)*3.4,r.y*22.); g.x+=mod(floor(g.y),2.)*.5; float d=length(fract(g)-.5)-.2; a=mix(vCol2,a,aa(d)); }
    else if(p==4){ float s=abs(fract(atan(r.x,r.z)*9.)-.5)-.04; a=mix(vCol2,a,aa(s)*.6+.4); }
    else if((p==5||p==9)&&r.z>.0){ float v=abs(r.x)-(r.y-.80)*.30; float sh=aa(-v)*step(.8,r.y)*step(r.y,1.12); a=mix(a,vec3(.93,.91,.87),sh);
      if(p==5){ float t=aa(.0125+(1.-r.y)*.02-abs(r.x)); a=mix(a,vCol2,t*sh); } else { float b=length((r.xy-vec2(0.,1.005))*vec2(.55,1.))-.016; a=mix(vec3(.03),a,aa(b)); }
      float lap=abs(v-.012)-.0014; a=mix(a*.62,a,aa(lap)+step(1.02,r.y)); float bt=aa(.0016-abs(r.x))*step(r.y,.8); a*=1.-.4*bt; }
    else if(p==6){ vec2 g=vec2(atan(r.x,r.z)*2.6,r.y*13.); vec2 id=floor(g); vec2 f=fract(g)-.5; float an=atan(f.y,f.x); float d=length(f)-(.24+.09*cos(an*5.+id.x*2.)); a=mix(mix(vCol2,vec3(1.),step(.5,fract(id.x*.37+id.y*.61))),a,aa(d)); }
    else if(p==8&&r.z>0.){ a=mix(a*.5,a,aa(abs(r.x)-.003)); }
    diffuseColor.rgb=a; }`,
  fRough: 'roughnessFactor=vMat.x; metalnessFactor=vMat.z;',
});

export class Cast {
  constructor({ detail = 1 } = {}) { this.cell = 0.0185 / detail; this.geos = new Map(); }

  geometry(type) {
    if (!this.geos.has(type)) this.geos.set(type, assemble(TYPES[type], this.cell));
    return this.geos.get(type);
  }

  person(type, seed = 1) {
    const r = rng(seed * 7919 + 13), base = this.geometry(type), t = TYPES[type];
    const outfit = Array.isArray(OUT[type]) ? OUT[type][Math.floor(r() * OUT[type].length)] : OUT[type];
    const pal = { skin: SKIN[Math.floor(r() * SKIN.length)], hair: HAIR[Math.floor(r() * HAIR.length)], shoes: [0x2a1a12, 0x17151a, 0x6a3f24][Math.floor(r() * 3)], socks: 0xf0ece2, eye: 0x0c0a0c, white: 0xffffff, mouth: 0x7a2f28, metal: 0xc9a35a, prop: 0x5a3420, prop2: 0x2a2020, accent: 0xd9a650, top2: 0xffffff, hat: 0x444444, hat2: 0x222222, ...outfit };
    const col = new Float32Array(base.nv * 3), col2 = new Float32Array(base.nv * 3), mat = new Float32Array(base.nv * 4), c = new T.Color(), c2 = new T.Color(pal.top2);
    for (const [name, start, n] of base.names) {
      c.set(pal[name] ?? 0xff00ff);
      const pt = name === 'top' ? PATTERN[t.pattern ?? 'none'] : 0;
      for (let i = start; i < start + n; i++) { c.toArray(col, i * 3); c2.toArray(col2, i * 3); mat[i * 4] = ROUGH[name] ?? 0.7; mat[i * 4 + 1] = pt; mat[i * 4 + 2] = name === 'metal' ? 0.9 : 0; }
    }
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, base[k]);
    g.setIndex(base.index);
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aCol2', new T.BufferAttribute(col2, 3)); g.setAttribute('aMat', new T.BufferAttribute(mat, 4));
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.8, 0), 1.3);
    const bones = BONES.map((b) => { const q = new T.Bone(); q.name = b; return q; });
    BONES.forEach((b, i) => { const p = PARENT[b]; const o = p ? J[p] : [0, 0, 0]; bones[i].position.set(J[b][0] - o[0], J[b][1] - o[1], J[b][2] - o[2]); if (p) bones[B[p]].add(bones[i]); });
    const m = new T.SkinnedMesh(g, personMaterial());
    m.add(bones[0]);
    m.updateMatrixWorld(true);
    m.bind(new T.Skeleton(bones), new T.Matrix4());
    m.castShadow = m.receiveShadow = true;
    m.boundingSphere = g.boundingSphere;
    const size = type === 'kid' ? 0.76 : type === 'you' ? 1.12 : 1.02 + r() * 0.14;
    return new Person(m, bones, size, r, type);
  }
}
export const NPC_TYPES = ['suit', 'exec', 'casual', 'student', 'tourist', 'jogger', 'artist', 'gent', 'lady', 'granny', 'kid', 'casual', 'lady', 'suit', 'student', 'bellhop'];

// ---- movement ------------------------------------------------------------------
const N = BONES.length;
class Person {
  constructor(mesh, bones, size, r, type) {
    this.mesh = mesh; this.bones = bones; this.size = size; this.type = type;
    mesh.scale.setScalar(size);
    this.phase = r() * 6; this.seed = r() * 100; this.walk = 0; this.cur = new Float32Array(N * 3); this.goal = new Float32Array(N * 3);
    this.hipY = 0; this.hipG = 0; this.lean = 0; this.face = 0; this.blink = r() * 4; this.action = 'stand'; this.t = r() * 100; this.lookX = 0; this.lookY = 0; this.fresh = true;
  }

  // moved: metres walked since last frame. action: what they are doing.
  update(dt, moved, action, { look = null } = {}) {
    const G = this.goal, s = (b, x, y = 0, z = 0) => { const i = B[b] * 3; G[i] = x; G[i + 1] = y; G[i + 2] = z; };
    this.t += dt;
    const t = this.t, speed = dt > 0 ? moved / dt : 0, w = this.walk += (Math.min(1, speed / 0.9) - this.walk) * Math.min(1, dt * 9);
    this.phase += (moved / (1.12 * this.size)) * Math.PI * 2;
    const p = this.phase, sn = Math.sin(p), cs = Math.cos(p), breathe = Math.sin(t * 1.7 + this.seed);
    this.hipG = 0; let root = 0;
    // Standing, with small shifts of weight.
    const sh = Math.sin(t * 0.42 + this.seed) * 0.5 + Math.sin(t * 0.23 + this.seed * 2) * 0.5;
    const glance = Math.sin(t * 0.31 + this.seed * 3) + Math.sin(t * 0.73 + this.seed) * 0.6;
    s('hips', 0, 0, sh * 0.025); s('spine', 0.02, 0, -sh * 0.02); s('chest', 0.01 + breathe * 0.012, 0, -sh * 0.012);
    s('head', 0.02 + breathe * 0.008, glance * 0.22, 0);
    s('armL', 0.04 + breathe * 0.01, 0, -0.58); s('armR', 0.04 + breathe * 0.01, 0, 0.58); s('foreL', -0.2, 0, -0.04); s('foreR', -0.2, 0, 0.04); s('handL', 0); s('handR', 0);
    s('legL', 0, 0, -sh * 0.03 + 0.03); s('legR', 0, 0, -sh * 0.03 - 0.03); s('shinL', 0.02); s('shinR', 0.02); s('footL', 0); s('footR', 0);
    const act = w > 0.5 ? 'walk' : action;
    let quick = 8;
    if (act === 'sit') { this.hipG = -0.245; s('legL', -1.5, 0, 0.08); s('legR', -1.46, 0, -0.08); s('shinL', 1.42); s('shinR', 1.5); s('spine', -0.05); s('armL', -0.5, 0, -0.5); s('armR', -0.5, 0, 0.5); s('foreL', -0.75, 0, -0.25); s('foreR', -0.75, 0, 0.25); }
    else if (act === 'read') { this.hipG = -0.245; s('legL', -1.5, 0, 0.06); s('legR', -1.5, 0, -0.06); s('shinL', 1.45); s('shinR', 1.45); s('armL', -0.7, 0, -0.42); s('armR', -0.7, 0, 0.42); s('foreL', -1.2, 0.3, -0.2); s('foreR', -1.2, -0.3, 0.2); s('head', 0.32 + Math.sin(t * 0.4) * 0.05, 0, 0); }
    else if (act === 'press') { s('armR', -1.32, 0.1, 0.62); s('foreR', -0.12); s('chest', 0.05, 0.1, 0); s('head', 0.12, 0, 0); quick = 11; }
    else if (act === 'wave') { s('armR', -0.3, 0, -1.55); s('foreR', -0.5, 0, -0.55 + Math.sin(t * 11) * 0.42); s('head', -0.04, 0, 0.1); s('hips', 0, 0, 0.05); quick = 11; }
    else if (act === 'phone') { s('armR', -0.62, 0, 0.42); s('foreR', -1.55, -0.3, 0.1); s('head', 0.34, -0.08, 0); }
    else if (act === 'look') { s('armL', 0.42, 0, -0.42); s('armR', 0.42, 0, 0.42); s('foreL', -0.4, 0, -0.62); s('foreR', -0.4, 0, 0.62); s('head', -0.16, glance * 0.16, 0); }
    else if (act === 'work') { s('armL', -0.72, 0, -0.46); s('armR', -0.72, 0, 0.46); s('foreL', -0.92 + Math.sin(t * 9) * 0.05, 0, -0.1); s('foreR', -0.92 + Math.cos(t * 8.2) * 0.06, 0, 0.1); s('head', 0.22, glance * 0.08, 0); s('spine', 0.06); }
    else if (act === 'type') { this.hipG = -0.245; s('legL', -1.5); s('legR', -1.5); s('shinL', 1.45); s('shinR', 1.45); s('armL', -0.78, 0, -0.48); s('armR', -0.78, 0, 0.48); s('foreL', -0.86 + Math.sin(t * 13) * 0.05, 0, -0.1); s('foreR', -0.86 + Math.cos(t * 12) * 0.05, 0, 0.1); s('head', 0.1, glance * 0.07, 0); }
    else if (act === 'talk') { const g = Math.sin(t * 2.6 + this.seed) * 0.5 + Math.sin(t * 4.1) * 0.3; s('armR', -0.6 - g * 0.3, 0, 0.4); s('foreR', -1.1 + g * 0.3, 0, 0.1); s('armL', -0.2 + g * 0.15, 0, -0.5); s('foreL', -0.6, 0, -0.1); s('head', 0.02 + Math.sin(t * 3.1) * 0.05, glance * 0.12, Math.sin(t * 1.3) * 0.05); }
    else if (act === 'dance') { const b = t * 7.6, k = Math.sin(b), q = Math.sin(b / 2 + this.seed); this.hipG = -0.03 - Math.abs(k) * 0.035; s('hips', 0, q * 0.3, k * 0.1); s('chest', 0, -q * 0.3, -k * 0.12); s('armL', -0.9 - q * 0.8, 0, -0.1 + q * 0.2); s('armR', -0.9 + q * 0.8, 0, 0.1 + q * 0.2); s('foreL', -1.2 + k * 0.4); s('foreR', -1.2 - k * 0.4); s('legL', -0.2 - Math.max(0, k) * 0.35); s('shinL', 0.4 + Math.max(0, k) * 0.5); s('legR', -0.2 - Math.max(0, -k) * 0.35); s('shinR', 0.4 + Math.max(0, -k) * 0.5); s('head', Math.abs(k) * 0.12, q * 0.2, k * 0.08); quick = 16; }
    else if (act === 'swim') { const b = t * 2.6; root = 1.32; this.hipG = -0.42; s('armL', -2.9 + Math.sin(b) * 1.1, 0, -0.5); s('armR', -2.9 - Math.sin(b) * 1.1, 0, 0.5); s('foreL', -0.3); s('foreR', -0.3); s('legL', Math.sin(t * 9) * 0.25); s('legR', -Math.sin(t * 9) * 0.25); s('shinL', 0.2); s('shinR', 0.2); s('head', -0.95, Math.sin(b) * 0.4, 0); quick = 14; }
    else if (act === 'lie') { root = -1.45; this.hipG = -0.55; s('armL', 0.1, 0, -0.3); s('armR', -2.6, 0, 0.3); s('foreR', -1.2); s('head', 0.2, 0, 0); }
    else if (act === 'play') { s('armL', -0.95, 0, -0.42); s('armR', -0.95, 0, 0.42); s('foreL', -0.7 + Math.sin(t * 15) * 0.14, 0, -0.1); s('foreR', -0.7 + Math.cos(t * 11) * 0.18, 0, 0.1); s('spine', 0.1, Math.sin(t * 2.2) * 0.08, 0); s('head', 0.08, 0, Math.sin(t * 1.8) * 0.07); }
    else if (act === 'drink') { const k = T.MathUtils.smoothstep(Math.sin(t * 0.7 + this.seed), 0.55, 0.85); s('armR', -0.55 - k * 0.5, 0, 0.45); s('foreR', -1.3 - k * 0.75, -0.2 * k, 0.1); s('head', -k * 0.2, glance * 0.2 * (1 - k), 0); }
    else if (act === 'shiver') { s('armL', -0.7, 0, -0.35); s('armR', -0.7, 0, 0.35); s('foreL', -1.3, 0.9, 0); s('foreR', -1.3, -0.9, 0); s('chest', 0.12 + Math.sin(t * 38) * 0.012, 0, Math.sin(t * 34) * 0.012); s('head', 0.15, 0, 0); this.hipG = -0.02; }
    else if (act === 'skate') { const b = t * 2.2, k = Math.sin(b); s('spine', 0.22); s('hips', 0, 0, k * 0.1); s('legL', -0.35 + k * 0.3, 0, 0.1 + Math.max(0, k) * 0.3); s('legR', -0.35 - k * 0.3, 0, -0.1 - Math.max(0, -k) * 0.3); s('shinL', 0.55); s('shinR', 0.55); s('armL', 0.4 - k * 0.6, 0, -0.35); s('armR', 0.4 + k * 0.6, 0, 0.35); this.hipG = -0.06; }
    else if (act === 'cheer') { const k = Math.abs(Math.sin(t * 8)); this.hipG = k * 0.09; s('armL', -2.7 + k * 0.2, 0, -0.1); s('armR', -2.7 + k * 0.2, 0, 0.1); s('foreL', -0.3); s('foreR', -0.3); s('head', -0.15); quick = 14; }
    if (w > 0.02) {
      // Walk cycle laid over whatever the body was doing.
      const m = (b, x, y, z, k = 1) => { const i = B[b] * 3, q = w * k; G[i] += (x - G[i]) * q; G[i + 1] += (y - G[i + 1]) * q; G[i + 2] += (z - G[i + 2]) * q; };
      const sw = 0.52, kL = Math.max(0, Math.cos(p - 0.35)), kR = Math.max(0, -Math.cos(p - 0.35));
      m('legL', -sn * sw - 0.05, 0, 0.0); m('legR', sn * sw - 0.05, 0, 0.0); m('shinL', 0.1 + kL * 0.92, 0, 0); m('shinR', 0.1 + kR * 0.92, 0, 0);
      m('footL', sn * 0.22 - 0.04 + (sn < 0 ? -sn * 0.3 : 0) - kL * 0.1, 0, 0); m('footR', -sn * 0.22 - 0.04 + (sn > 0 ? sn * 0.3 : 0) - kR * 0.1, 0, 0);
      m('armL', sn * 0.46, 0, -0.56); m('armR', -sn * 0.46, 0, 0.56); m('foreL', -0.34 - Math.max(0, -sn) * 0.35, 0, -0.04); m('foreR', -0.34 - Math.max(0, sn) * 0.35, 0, 0.04);
      m('hips', 0.03, -sn * 0.09, cs * 0.035); m('spine', 0.035, sn * 0.07, -cs * 0.03); m('chest', 0.01, sn * 0.09, -cs * 0.01); m('head', -0.02, -sn * 0.07, 0, 0.8);
      this.hipG = this.hipG * (1 - w) + w * (-0.018 + Math.abs(cs) * 0.026);
      quick = 8 + w * 26;
    }
    if (look) { const i = B.head * 3; G[i] += look[1]; G[i + 1] = G[i + 1] * 0.3 + clamp(look[0], -1.1, 1.1); }
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * quick), c = this.cur;
    for (let i = 0; i < N * 3; i++) c[i] += (G[i] - c[i]) * k;
    this.hipY += (this.hipG - this.hipY) * k; this.lean += (root - this.lean) * (this.fresh ? 1 : 1 - Math.exp(-dt * 5)); this.fresh = false;
    for (let b = 0; b < N - 1; b++) this.bones[b].rotation.set(c[b * 3], c[b * 3 + 1], c[b * 3 + 2], 'YXZ');
    this.bones[0].position.y = J.hips[1] + this.hipY; this.bones[0].rotation.x += this.lean;
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.8 + Math.abs(Math.sin(t * 13.7)) * 3.6;
    this.bones[B.eyes].scale.y = this.blink < 0 ? 0.1 : 1;
  }

  turn(target, dt, rate = 9) { let d = target - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * (1 - Math.exp(-dt * rate)); this.mesh.rotation.y = this.face; }
}
