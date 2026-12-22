// Furniture and fittings shared by the rooms. Every function draws at the
// origin, facing +z, so rooms place things with k.at(x, y, z, turn, ...).
import * as T from '../../vendor/three.js';
import { plant } from '../gfx/kit.js';

export const P = {
  armchair(k, M, fab, leg = M.walnut) {
    k.box(fab, 0.82, 0.2, 0.78, 0, 0.18, 0, { r: 0.05 }).box(fab, 0.62, 0.16, 0.62, 0, 0.36, 0.06, { r: 0.07 });
    k.box(fab, 0.84, 0.52, 0.2, 0, 0.34, -0.31, { r: 0.08, rx: -0.12 });
    for (const s of [-1, 1]) { k.box(fab, 0.15, 0.4, 0.74, s * 0.37, 0.2, 0.02, { r: 0.06 }); for (const z of [-0.3, 0.3]) k.cyl(leg, 0.016, 0.025, 0.18, s * 0.33, 0, z); }
    k.block(-0.5, -0.5, 0.5, 0.45);
  },
  sofa(k, M, fab, w = 1.9, leg = M.walnut) {
    k.box(fab, w, 0.22, 0.84, 0, 0.16, 0, { r: 0.05 });
    const n = Math.round(w / 0.75);
    for (let i = 0; i < n; i++) k.box(fab, (w - 0.32) / n - 0.015, 0.17, 0.64, -w / 2 + 0.16 + ((i + 0.5) * (w - 0.32)) / n, 0.36, 0.06, { r: 0.06 }).box(fab, (w - 0.32) / n - 0.015, 0.4, 0.17, -w / 2 + 0.16 + ((i + 0.5) * (w - 0.32)) / n, 0.48, -0.26, { r: 0.07, rx: -0.16 });
    k.box(fab, w, 0.6, 0.16, 0, 0.18, -0.36, { r: 0.06 });
    for (const s of [-1, 1]) { k.box(fab, 0.17, 0.42, 0.82, s * (w / 2 - 0.08), 0.18, 0.01, { r: 0.07 }); for (const z of [-0.33, 0.33]) k.cyl(leg, 0.018, 0.025, 0.16, s * (w / 2 - 0.12), 0, z); }
    k.block(-w / 2 - 0.1, -0.55, w / 2 + 0.1, 0.5);
  },
  roundTable(k, M, top, r = 0.45, h = 0.45, leg = M.brass) {
    k.cyl(top, r, r, 0.035, 0, h, 0, { seg: 40 }).cyl(leg, 0.03, 0.03, h, 0, 0, 0).cyl(leg, r * 0.6, r * 0.55, 0.02, 0, 0, 0, { seg: 32 });
    k.block(-r, -r, r, r);
  },
  drumTable(k, M, top, r = 0.32, h = 0.46) {
    k.cyl(M.brass, r * 0.72, r * 0.72, h, 0, 0, 0, { seg: 32 }).cyl(top, r, r, 0.03, 0, h, 0, { seg: 40 });
    k.block(-r, -r, r, r);
  },
  tableLamp(k, M, y = 0.5, color = 0xffd9a0) {
    k.cyl(M.brass, 0.08, 0.07, 0.02, 0, y, 0).lathe(M.paint(0xe9dcc4, 0.35), [[0.03, 0], [0.075, 0.05], [0.085, 0.12], [0.05, 0.22], [0.018, 0.27], [0.012, 0.34]], 0, y + 0.02, 0);
    k.cyl(M.glow(color, 1.7), 0.17, 0.12, 0.22, 0, y + 0.32, 0, { open: true, seg: 28 });
  },
  floorLamp(k, M, color = 0xffd9a0, h = 1.6) {
    k.cyl(M.brass, 0.15, 0.15, 0.025, 0, 0, 0).cyl(M.brass, 0.012, 0.012, h, 0, 0, 0).cyl(M.glow(color, 1.8), 0.2, 0.15, 0.26, 0, h - 0.06, 0, { open: true, seg: 28 });
    k.block(-0.18, -0.18, 0.18, 0.18);
  },
  planter(k, M, kind, rnd, { pot = M.paint(0xd8cbb5, 0.7), r = 0.24, h = 0.42, scale = 1 } = {}) {
    k.lathe(pot, [[0, 0], [r * 0.72, 0], [r * 0.78, 0.02], [r, h], [r * 0.93, h], [r * 0.9, h - 0.05], [0, h - 0.05]], 0, 0, 0);
    if (kind === 'fig') k.cyl(M.bark, 0.025, 0.018, 1.0 * scale, 0, h - 0.05, 0, { rz: 0.03 });
    k.add(M.leaf, plant(kind, rnd, scale), 0, h - 0.05, 0, { keepUV: true });
    k.block(-r - 0.12, -r - 0.12, r + 0.12, r + 0.12);
  },
  rug(k, M, mat, w, d, border = null) {
    k.box(mat, w, 0.014, d, 0, 0, 0);
    if (border) { for (const s of [-1, 1]) k.box(border, w, 0.004, 0.06, 0, 0.014, s * (d / 2 - 0.12)).box(border, 0.06, 0.004, d - 0.18, s * (w / 2 - 0.12), 0.014, 0); }
  },
  bench(k, M, fab, w = 1.5) {
    k.box(fab, w, 0.12, 0.46, 0, 0.36, 0, { r: 0.05 }).box(M.brass, w - 0.06, 0.03, 0.42, 0, 0.33, 0);
    for (const s of [-1, 1]) k.box(M.brass, 0.03, 0.33, 0.42, s * (w / 2 - 0.12), 0, 0);
    k.block(-w / 2, -0.25, w / 2, 0.25);
  },
  chair(k, M, wood, seat = wood) {
    k.box(seat, 0.42, 0.05, 0.42, 0, 0.43, 0, { r: 0.02 });
    for (const x of [-0.18, 0.18]) { k.rod(wood, 0.016, [x, 0, 0.18], [x, 0.44, 0.17]).rod(wood, 0.016, [x, 0, -0.2], [x, 0.9, -0.24]); }
    k.box(wood, 0.4, 0.14, 0.022, 0, 0.74, -0.235, { rx: -0.06 }).box(wood, 0.38, 0.05, 0.02, 0, 0.6, -0.225);
    k.block(-0.25, -0.28, 0.25, 0.25);
  },
  stool(k, M, seat, h = 0.72) {
    k.cyl(seat, 0.18, 0.18, 0.07, 0, h, 0).cyl(M.brass, 0.022, 0.022, h, 0, 0, 0).cyl(M.brass, 0.19, 0.16, 0.02, 0, 0, 0).torus(M.brass, 0.15, 0.01, 0, 0.26, 0, { rx: Math.PI / 2 });
    k.block(-0.2, -0.2, 0.2, 0.2);
  },
  curtain(k, M, mat, w, h) {
    const s = new T.Shape(), n = Math.max(4, Math.round(w / 0.12));
    s.moveTo(-w / 2, 0);
    for (let i = 0; i <= n * 6; i++) s.lineTo(-w / 2 + (w * i) / (n * 6), Math.sin((i / 6) * Math.PI * 2) * 0.05);
    for (let i = n * 6; i >= 0; i--) s.lineTo(-w / 2 + (w * i) / (n * 6), Math.sin((i / 6) * Math.PI * 2) * 0.05 - 0.02);
    k.extrude(mat, s, h, 0, h, 0, { rx: Math.PI / 2, curve: 4 });
  },
  pendant(k, M, len, r = 0.22, shade = M.brass, color = 0xffd9a0, top = 3.72) {
    k.cyl(M.black, 0.006, 0.006, len, 0, top - len, 0, { seg: 6 }).lathe(shade, [[0.02, 0.2], [0.06, 0.18], [r * 0.8, 0.07], [r, 0], [r * 0.96, 0.0], [r * 0.76, 0.06], [0.03, 0.17]], 0, top - len - 0.16, 0).ball(M.glow(color, 5), 0.05, 0, top - len - 0.12, 0, { seg: 12 });
  },
  frame(k, M, w, h, art, depth = 0.05, wood = M.brass) {
    k.box(wood, w + 0.1, h + 0.1, depth, 0, -0.05, depth / 2, { r: 0.008 }).box(art, w, h, 0.012, 0, 0, depth + 0.004);
  },
  suitcase(k, M, mat, w = 0.5, h = 0.62, d = 0.24) {
    k.box(mat, w, h, d, 0, 0.05, 0, { r: 0.05 }).torus(M.black, 0.07, 0.012, 0, h + 0.05, 0, { arc: Math.PI });
    for (const x of [-0.15, 0.15]) k.box(M.brassDark, 0.03, h + 0.01, d + 0.012, x, 0.045, 0, { r: 0.006 });
  },
  desk(k, M, top, leg, w = 1.5, d = 0.75, h = 0.73) {
    k.box(top, w, 0.035, d, 0, h, 0, { r: 0.008 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(leg, 0.04, h, 0.04, x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05));
    k.block(-w / 2, -d / 2, w / 2, d / 2);
  },
  // A person-shaped gap in the furniture where someone may sit or stand.
  column(k, M, mat, r, h) { k.cyl(mat, r, r * 0.94, h, 0, 0, 0, { seg: 28 }).cyl(M.brass, r * 1.18, r * 1.18, 0.12, 0, 0, 0, { seg: 28 }).cyl(M.brass, r * 1.12, r * 1.25, 0.14, 0, h - 0.14, 0, { seg: 28 }); k.block(-r, -r, r, r); },
};
