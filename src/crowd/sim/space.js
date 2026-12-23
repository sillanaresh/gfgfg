// Where a person can stand. One Space per storey, one per lift car.
// Everything that is not floor is a solid: furniture from the layout, walls, the missing half of the stairwell, the edge of the slab.
// Heights inside a Space are measured from its own floor.
//
// The stairs belong to the storeys they join. A storey owns the flight going up from it and the flight coming up to it,
// each as far as the middle of the turn (x = TURN_X). Crossing that line changes storey without moving.
import { FLOORS, BAY, GATE_Z, DOORS, STAIR, STREET, ENTRANCE, LIFTS, CAB_FRONT_Z, heightOf } from '../../layout.js';

export const FAR = 1.2;             // distances to solids are not worked out beyond this
export const TALL = 1.65;           // anything that starts higher than this passes over everybody
export const STEP_OVER = 0.07;      // anything lower than this is walked over
export const TURN_X = (STAIR.left[1] + STAIR.right[0]) / 2;
export const RUN = STAIR.zFront - STAIR.zTurn;
export const WALL = 0.06;           // half the thickness of an inside wall
const BIN = 0.5, REACH = 0.42;

export const stepsOf = (f) => Math.round(heightOf(f) / 2 / 0.17);   // risers in one flight of storey f

export function solid(o) {
  const s = { id: o.id ?? '?', shape: o.shape ?? 'box', x: o.x, z: o.z, y0: o.y0 ?? 0, y1: o.y1 ?? 3, mat: o.mat ?? 'wood', ry: o.ry ?? 0, wall: !!o.wall, hx: 0, hz: 0, r: 0 };
  if (s.shape === 'cyl') s.r = o.r; else { s.hx = o.w / 2; s.hz = o.d / 2; }
  s.c = Math.cos(s.ry); s.s = Math.sin(s.ry);
  const ex = Math.abs(s.hx * s.c) + Math.abs(s.hz * s.s) + s.r, ez = Math.abs(s.hx * s.s) + Math.abs(s.hz * s.c) + s.r;
  s.bx0 = s.x - ex; s.bx1 = s.x + ex; s.bz0 = s.z - ez; s.bz1 = s.z + ez;
  return s;
}
export const slabBox = (id, x0, x1, z0, z1, y0 = 0, y1 = 3, mat = 'plaster') => solid({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0, y1, mat, wall: true });

const hit = { d: 0, nx: 0, nz: 0 };
/** Signed distance from a point to a solid, seen from above, and the way out. The answer is reused, copy it if you keep it. */
export function away(s, x, z) {
  const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
  const qx = Math.abs(lx) - s.hx, qz = Math.abs(lz) - s.hz;
  let nx, nz, d;
  if (qx > 0 || qz > 0) {
    const ox = qx > 0 ? qx : 0, oz = qz > 0 ? qz : 0; d = Math.hypot(ox, oz);
    nx = d ? ox / d * Math.sign(lx) : 0; nz = d ? oz / d * Math.sign(lz) : 0;
  } else if (qx > qz) { d = qx; nx = lx < 0 ? -1 : 1; nz = 0; } else { d = qz; nx = 0; nz = lz < 0 ? -1 : 1; }
  hit.d = d - s.r; hit.nx = nx * s.c + nz * s.s; hit.nz = -nx * s.s + nz * s.c;
  return hit;
}

export class Space {
  constructor({ id, kind, floor = 0, area, cell = 0.1, solids, height = null }) {
    Object.assign(this, { id, kind, floor, cell, solids, x0: area[0], z0: area[2] });
    this.nx = Math.ceil((area[1] - area[0]) / cell - 1e-6) + 1; this.nz = Math.ceil((area[3] - area[2]) / cell - 1e-6) + 1;
    this.height = height ?? (() => 0);
    this.moving = [];                 // door leaves and heavy loose things, looked at every step
    this.ox = 0; this.oz = 0;         // where the space's own zero is in the world (cars)
    this.#measure(); this.#sort();
  }
  #measure() {
    const { nx, nz, cell, x0, z0 } = this, d = this.d = new Float32Array(nx * nz).fill(FAR), h = this.h = new Float32Array(nx * nz);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) h[k] = this.height(x0 + i * cell, z0 + j * cell);
    for (const s of this.solids) {
      const i0 = Math.max(0, Math.floor((s.bx0 - FAR - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((s.bx1 + FAR - x0) / cell));
      const j0 = Math.max(0, Math.floor((s.bz0 - FAR - z0) / cell)), j1 = Math.min(nz - 1, Math.ceil((s.bz1 + FAR - z0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0, k = j * nx + i0; i <= i1; i++, k++) {
        if (s.y1 <= h[k] + STEP_OVER || s.y0 >= h[k] + TALL) continue;
        const v = away(s, x0 + i * cell, z0 + j * cell).d; if (v < d[k]) d[k] = v;
      }
    }
  }
  #sort() {
    this.bx = Math.ceil(this.nx * this.cell / BIN) + 1; this.bz = Math.ceil(this.nz * this.cell / BIN) + 1;
    this.bins = Array.from({ length: this.bx * this.bz }, () => []);
    for (const s of this.solids) {
      if (s.plan) continue;              // only there to be planned round
      const i0 = Math.max(0, Math.floor((s.bx0 - REACH - this.x0) / BIN)), i1 = Math.min(this.bx - 1, Math.floor((s.bx1 + REACH - this.x0) / BIN));
      const j0 = Math.max(0, Math.floor((s.bz0 - REACH - this.z0) / BIN)), j1 = Math.min(this.bz - 1, Math.floor((s.bz1 + REACH - this.z0) / BIN));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.bins[j * this.bx + i].push(s);
    }
  }
  /** Solids a body at (x, z) could be touching. */
  near(x, z) {
    const i = Math.floor((x - this.x0) / BIN), j = Math.floor((z - this.z0) / BIN);
    return this.bins[Math.max(0, Math.min(this.bz - 1, j)) * this.bx + Math.max(0, Math.min(this.bx - 1, i))];
  }
  index(x, z) { const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  /** Distance to the nearest solid, from the grid. Outside the grid counts as inside a wall. */
  clear(x, z) {
    const u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return -1;
    const a = u - i, b = v - j, k = j * this.nx + i, d = this.d;
    return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.nx] * (1 - a) + d[k + this.nx + 1] * a) * b;
  }
  /** The same, worked out from the shapes themselves. */
  exact(x, z, skip = null) {
    const h = this.height(x, z); let best = FAR;
    for (const list of [this.near(x, z), this.moving]) for (const s of list) if (!(s.y1 <= h + STEP_OVER || s.y0 >= h + TALL) && !skip?.includes(s.id)) { const v = away(s, x, z).d; if (v < best) best = v; }
    return best;
  }
}

/* Heights on the stairs */
const smooth = (k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
const SOFT = 0.36;   // how much of a tread, either side of the riser, the body takes to climb it
/** Along a flight: `u` metres in from its foot, on treads `going` long and `rise` high. */
function climb(u, going, rise, n) {
  const k = u / going, near = Math.round(k);
  if (near < 0) return 0;
  if (near >= n) return rise * n;
  return rise * (near + smooth((k - near + SOFT) / (2 * SOFT)));
}
export function stairHeight(f, x, z) {
  if (z > STAIR.zFront + 0.5 || x < BAY.stair.x0 || x > BAY.stair.x1) return 0;
  const inFlight = STAIR.zFront - z;
  if (x <= TURN_X) {
    if (f >= FLOORS - 1) return 0;
    const n = stepsOf(f), rise = heightOf(f) / 2 / n;
    return climb(inFlight, RUN / (n - 1), rise, n);
  }
  if (f < 1) return 0;
  const n = stepsOf(f - 1), rise = heightOf(f - 1) / 2 / n;
  return climb(z - STAIR.zTurn, RUN / (n - 1), rise, n) - rise * n;
}
/** Exact top of the tread under a point, for feet. Same frame as `stairHeight`. */
export function treadHeight(f, x, z) {
  if (z > STAIR.zFront || x < BAY.stair.x0 || x > BAY.stair.x1) return 0;
  const up = x <= TURN_X; if (up ? f >= FLOORS - 1 : f < 1) return 0;
  const g = up ? f : f - 1, n = stepsOf(g), rise = heightOf(g) / 2 / n, going = RUN / (n - 1);
  const u = up ? STAIR.zFront - z : z - STAIR.zTurn;
  return rise * Math.max(0, Math.min(n, Math.floor(u / going) + 1)) - (up ? 0 : rise * n);
}

const STEP_GO = (ENTRANCE.z1 - ENTRANCE.z0) / ENTRANCE.steps;
function streetHeight(z) {
  if (z < -0.2) return 0;
  const rise = STREET.pavementY / ENTRANCE.steps;
  return climb(z - ENTRANCE.z0, STEP_GO, 1, ENTRANCE.steps) * rise;
}
export const onStairs = (f, x, z) => x > BAY.stair.x0 && x < BAY.stair.x1 && z < STAIR.zFront + 0.02 && (x <= TURN_X ? f < FLOORS - 1 : f > 0);

/* Storeys */
export const PAVEMENT = { x0: -27, x1: 29, z1: STREET.kerbZ - 0.15 };
function shell(f) {
  const out = [], [Lw, Le] = [BAY.west.x0, BAY.east.x1], back = BAY.west.z0, S = BAY.stair;
  const wall = (id, x0, x1, z0, z1, y0 = -3, y1 = 3, mat) => out.push(slabBox(id, x0, x1, z0, z1, y0, y1, mat));
  wall('back', Lw - 1, Le + 1, back - 1, back);
  wall('end-west', Lw - 1, Lw + 0.1, back, 0); wall('end-east', Le - 0.1, Le + 1, back, 0);
  for (const side of ['west', 'east']) { const d = DOORS[side]; wall(`wall-${side}-back`, d.x - WALL, d.x + WALL, back, d.z0); wall(`wall-${side}-front`, d.x - WALL, d.x + WALL, d.z1, 0); }
  wall('cages', BAY.shafts.x0, BAY.shafts.x1, back, GATE_Z + 0.05);         // gates included: the way in is a different Space
  wall('stair-side', S.x0, STAIR.left[0], back, STAIR.zFront);
  wall('stair-wall', STAIR.right[1], S.x1, back, STAIR.zFront);
  wall('stair-middle', STAIR.left[1], STAIR.right[0], STAIR.zTurn, STAIR.zFront);
  if (f === FLOORS - 1) wall('stair-hole', S.x0, TURN_X - 0.05, STAIR.zTurn, STAIR.zFront, 0, 1.1, 'iron');
  if (f === 0) wall('under-stairs', TURN_X, S.x1, STAIR.zTurn + 0.05, STAIR.zFront - 0.7, 0, 1.6);
  if (f > 0) { wall('edge', Lw - 1, Le + 1, 0, 1); return out; }
  const a = ENTRANCE.x - ENTRANCE.w / 2, b = ENTRANCE.x + ENTRANCE.w / 2, { x0, x1, z1 } = PAVEMENT;
  wall('front-west', x0 - 1, a, 0, 0.05); wall('front-east', b, x1 + 1, 0, 0.05);
  wall('cheek-west', a - 0.12, a, 0.05, ENTRANCE.z1); wall('cheek-east', b, b + 0.12, 0.05, ENTRANCE.z1);
  wall('kerb', x0 - 1, x1 + 1, z1, z1 + 1); wall('street-west', x0 - 1, x0, 0, z1); wall('street-east', x1, x1 + 1, 0, z1);
  return out;
}

/** `floors[f].solids` in the shape the contract gives. Heights may be from the floor or from the ground, both are understood. */
export function makeStoreys(floors, FLOOR_Y, extra = [], leaves = null) {
  return Array.from({ length: FLOORS }, (_, f) => {
    const list = (floors?.[f]?.solids ?? []).filter((s) => !s.flight), base = f > 0 && list.length && Math.min(...list.map((s) => s.y0 ?? 0)) > FLOOR_Y[f] - 1.5 ? FLOOR_Y[f] : 0;
    const solids = [...shell(f), ...(leaves?.() ?? []), ...list.map((s) => solid({ ...s, y0: (s.y0 ?? 0) - base, y1: (s.y1 ?? 3) - base })), ...(extra?.[f] ?? []).map(solid)];
    const area = f ? [BAY.west.x0, BAY.east.x1, BAY.west.z0, 0] : [PAVEMENT.x0, PAVEMENT.x1, BAY.west.z0, PAVEMENT.z1];
    return new Space({ id: `floor${f}`, kind: 'floor', floor: f, area, solids, height: f ? (x, z) => stairHeight(f, x, z) : (x, z) => (z > -0.2 ? streetHeight(z) : stairHeight(0, x, z)) });
  });
}

/* Cars. Zero is the middle of the car floor, z towards the landing. */
export const SILL = GATE_Z - CAB_FRONT_Z;                // from the car's edge to the landing's
export const APRON = 0.75;                               // how far onto the landing a car's own space reaches
export function makeCar(i, { clearX0, clearX1, solids = [] } = {}) {
  const L = LIFTS[i], w = L.cab.w / 2, d = L.cab.d / 2, a = clearX0 ?? -L.gateW / 2, b = clearX1 ?? L.gateW / 2, out = d + SILL + APRON;
  const wall = (id, x0, x1, z0, z1) => slabBox(id, x0, x1, z0, z1, -1, 3, 'car');
  const list = [wall('car-back', -w - 1, w + 1, -d - 1, -d), wall('car-west', -w - 1, -w, -d, d), wall('car-east', w, w + 1, -d, d),
    wall('jamb-west', -w - 1, a, d, out), wall('jamb-east', b, w + 1, d, out), ...solids.map(solid)];
  const s = new Space({ id: `car${i}`, kind: 'car', floor: 0, area: [-w - 0.1, w + 0.1, -d - 0.1, out], cell: 0.05, solids: list });
  s.car = i; s.ox = L.x; s.oz = CAB_FRONT_Z - d; s.w = w; s.half = d; s.gate = [a, b];
  return s;
}
