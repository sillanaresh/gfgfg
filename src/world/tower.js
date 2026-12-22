// Puts the building together: twenty rooms, facades, roof and the daylight rig.
import * as T from '../../vendor/three.js';
import { FLOORS, H, CEIL, floorY, FLOOR_INFO, LOBBY } from '../config.js';
import { Kit, plant } from '../gfx/kit.js';
import { setLamp, scaleLamp, U, LAMPS } from '../gfx/materials.js';
import { rng } from '../sim/engine.js';
import { frontWall } from './shell.js';
import { TOP } from './lifts.js';
import { makeFx } from './fx.js';
import { canvasTexture } from '../gfx/textures.js';
import { ROOMS } from './rooms/index.js';

// Walking routes. Each floor has a coarse grid of free squares.
class Nav {
  constructor(blocks) {
    this.s = 0.4; this.nx = 60; this.nz = 25; this.free = new Uint8Array(this.nx * this.nz).fill(1);
    const pad = 0.2;
    for (const [a, b, c, d] of blocks) for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) {
      const x = -12 + (i + 0.5) * this.s, z = (j + 0.5) * this.s;
      if (x > a - pad && x < c + pad && z > b - pad && z < d + pad) this.free[j * this.nx + i] = 0;
    }
    for (let i = 0; i < this.nx; i++) this.free[(this.nz - 1) * this.nx + i] = 0;
    for (let j = 0; j < this.nz; j++) { this.free[j * this.nx] = 0; this.free[j * this.nx + this.nx - 1] = 0; }
  }
  cell(x, z) { return [Math.max(0, Math.min(this.nx - 1, Math.floor((x + 12) / this.s))), Math.max(0, Math.min(this.nz - 1, Math.floor(z / this.s)))]; }
  nearest(i, j) {
    if (this.free[j * this.nx + i]) return [i, j];
    for (let r = 1; r < 14; r++) for (let a = -r; a <= r; a++) for (const [p, q] of [[a, -r], [a, r], [-r, a], [r, a]]) { const x = i + p, y = j + q; if (x >= 0 && y >= 0 && x < this.nx && y < this.nz && this.free[y * this.nx + x]) return [x, y]; }
    return [i, j];
  }
  clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.15);
    for (let k = 0; k <= n; k++) { const [i, j] = this.cell(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n); if (!this.free[j * this.nx + i]) return false; }
    return true;
  }
  route(ax, az, bx, bz) {
    if (this.clear(ax, az, bx, bz)) return [[bx, bz]];
    const { nx, nz } = this, [si, sj] = this.nearest(...this.cell(ax, az)), [ti, tj] = this.nearest(...this.cell(bx, bz));
    const S = sj * nx + si, G = tj * nx + ti, g = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), open = [[0, S]];
    g[S] = 0;
    const hx = (c) => Math.hypot((c % nx) - ti, Math.floor(c / nx) - tj);
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const cur = open.splice(bi, 1)[0][1];
      if (cur === G) break;
      const ci = cur % nx, cj = Math.floor(cur / nx);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const i = ci + dx, j = cj + dz; if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const c = j * nx + i; if (!this.free[c] || !this.free[cj * nx + i] || !this.free[j * nx + ci]) continue;
        const ng = g[cur] + (dx && dz ? 1.414 : 1);
        if (ng < g[c] - 1e-4) { g[c] = ng; from[c] = cur; open.push([ng + hx(c), c]); }
      }
    }
    const pts = [[bx, bz]];
    let c = G; if (from[c] < 0) return pts;
    while (c >= 0 && c !== S) { pts.unshift([-12 + ((c % nx) + 0.5) * this.s, (Math.floor(c / nx) + 0.5) * this.s]); c = from[c]; }
    // Pull the string tight.
    const out = []; let px = ax, pz = az, i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !this.clear(px, pz, ...pts[j])) j--; out.push(pts[j]); [px, pz] = pts[j]; i = j + 1; }
    return out;
  }
}

export function buildTower(M, scene, sky) {
  const floors = [null];
  for (let f = 1; f <= FLOORS; f++) {
    const k = new Kit(), rnd = rng(900 + f * 17), g = new T.Group();
    const extra = { rnd, floor: f, U, Kit, tint: new T.Color(), fx: makeFx(M, rnd), plant: (kind, s = 1) => plant(kind, rnd, s), canvas: (w, h, draw, o) => canvasTexture(w, h, draw, o) };
    const room = ROOMS[f](k, M, extra) ?? {};
    k.build(g);
    g.position.y = floorY(f);
    scene.add(g);
    const mir = []; g.traverse((o) => { if (o.userData.mirror && o.material.type === 'MeshPhysicalMaterial') mir.push(o); });
    (room.lamps ?? []).slice(0, LAMPS).forEach((l, i) => setLamp(f, i, l));
    floors.push({ f, group: g, nav: new Nav(k.blockers), mirrors: mir, spots: room.spots ?? [], update: room.update, ambience: room.ambience, sun: room.sun ?? 1, view: room.view, lampK: room.lampK, flicker: room.flicker, open: !!room.open, ...FLOOR_INFO[f] });
    floors[f].group.updateMatrixWorld(true);
  }

  // Window wall: a single one that moves to whichever floor is on show.
  const fk = new Kit(); frontWall(fk, M);
  const front = fk.build(); scene.add(front);
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  front.children.forEach((m) => { m.userData.real = m.material; m.userData.cast = m.castShadow; });

  // Outside: stone wings and a lit central spine on the street side, and the roof.
  const X = new Kit(), stone = M.paint(0xc9b79c, 0.85), stone2 = M.paint(0xa8947a, 0.85), top = floorY(FLOORS);
  for (const s of [-1, 1]) {
    X.box(stone, 5.9, top + 4.1, 2.3, s * 9.15, -0.4, -1.42, { uv: 4 });
    for (let i = 0; i < 5; i++) X.box(stone2, 0.34, top + 4.6, 0.3, s * (6.5 + i * 1.33), -0.4, -2.66);
    for (let f = 1; f <= FLOORS; f++) for (let i = 0; i < 4; i++) {
      const lit = (f * 7 + i * 3 + (s > 0 ? 1 : 0)) % 5 < 3;
      X.box(lit ? M.window : M.glassDark, 0.7, 2.0, 0.05, s * (7.16 + i * 1.33), floorY(f) + 0.9, -2.58, { shadow: false }).box(M.bronze, 0.03, 2.0, 0.07, s * (7.16 + i * 1.33), floorY(f) + 0.9, -2.6);
    }
    for (let f = 2; f <= FLOORS; f++) X.box(stone2, 5.9, 0.2, 0.12, s * 9.15, floorY(f) - 0.3, -2.62);
  }
  X.box(stone, 2.3, top + 6.8, 2.3, 0, -0.4, -1.42, { uv: 4 });
  for (const x of [-0.72, 0, 0.72]) X.box(M.brass, 0.18, top + 7.6, 0.34, x, -0.4, -2.7);
  for (const x of [-0.36, 0.36]) X.box(M.glow(0xffc27a, 1.8), 0.05, top + 6.6, 0.03, x, 0, -2.6, { shadow: false });
  // Winding house over the shafts.
  X.box(stone, 12.5, 0.4, 2.8, 0, top + CEIL + 0.02, -1.45, { uv: 4 }).box(stone2, 12.9, 0.3, 3.2, 0, TOP + 1.2, -1.45);
  for (const x of [-6.15, -1.3, 1.3, 6.15]) X.box(M.bronze, 0.14, TOP + 1.2 - top - CEIL, 0.14, x, top + CEIL + 0.4, -0.1);
  X.box(M.glass, 12.3, TOP + 0.8 - top - CEIL, 0.02, 0, top + CEIL + 0.4, -0.06, { shadow: false });
  X.cyl(M.iron, 0.09, 0.03, 9, 0, TOP + 1.5, -1.45).ball(M.glow(0xff3a20, 7), 0.12, 0, TOP + 10.5, -1.45, { seg: 12 });
  X.box(stone2, 25, 0.5, 13.4, 0, -0.9, 3.7);
  const outside = X.build(); scene.add(outside);

  const setFront = (floor, solid, glassOnly = false) => {
    front.visible = floor !== null;
    if (floor === null) return;
    front.position.y = floorY(floor);
    front.children.forEach((m) => { m.material = solid ? m.userData.real : ghost; m.castShadow = m.userData.cast; if (m.userData.real.transparent) m.visible = solid; });
  };
  const flick = (f, i, k) => scaleLamp(f, i, k);
  return { floors, front, setFront, outside, flick };
}
