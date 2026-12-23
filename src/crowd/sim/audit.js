// The inspector. Shares no code with the solver on purpose: it takes the published shapes and the published bodies and looks for lies.
// Used by the tests and by ?debug=space, so what is red on the screen is what would fail.
import { FLOORS, FLOOR_Y, LIFTS, GATE_Z, CAB_FRONT_Z, STAIR, DOORS, ENTRANCE, STREET, BAY, heightOf } from '../../layout.js';

const HEAD = 1.5, FOOT = 0.09, mid = (STAIR.left[1] + STAIR.right[0]) / 2;
const wall = (id, x0, x1, z0, z1, y0, y1) => ({ id, shape: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, ry: 0, y0, y1 });

/** How far a circle of radius r at (x, z) reaches into a shape, metres. */
export function depth(s, x, z, r) {
  if (s.shape === 'cyl') return s.r + r - Math.hypot(x - s.x, z - s.z);
  const c = Math.cos(s.ry || 0), n = Math.sin(s.ry || 0), dx = x - s.x, dz = z - s.z, u = Math.abs(c * dx - n * dz) - s.w / 2, v = Math.abs(n * dx + c * dz) - s.d / 2;
  if (u > 0 && v > 0) return r - Math.sqrt(u * u + v * v);
  return r - Math.max(u, v);
}
/** The door itself, wherever it has swung to. */
function leaf(side, open) { const way = side === 'west' ? -1 : 1, a = -Math.PI / 2 + way * open * 1.62; return { id: `the ${side} door`, shape: 'box', x: DOORS[side].x + way * 0.02 + Math.cos(a) * 0.44, z: DOORS[side].z0 + 0.036 - Math.sin(a) * 0.44, w: 0.88, d: 0.042, ry: a, y0: 0, y1: 2.08 }; }
/** What is under a pair of feet, above the floor they belong to: the range a body may be drawn at. */
function ground(f, x, z) {
  if (f === 0 && z > -0.12) { const g = (ENTRANCE.z1 - ENTRANCE.z0) / ENTRANCE.steps, h = STREET.pavementY / ENTRANCE.steps, k = Math.max(0, Math.min(ENTRANCE.steps, Math.floor(z / g) + 1)); return [h * k - 0.16, h * (k - 1) + 0.16]; }
  if (x < BAY.stair.x0 || x > BAY.stair.x1 || z > STAIR.zFront + 0.15) return [0, 0];
  const up = x < mid, g = up ? f : f - 1; if (g < 0 || g > FLOORS - 2) return [0, 0];
  const half = heightOf(g) / 2, run = STAIR.zFront - STAIR.zTurn, k = Math.max(0, Math.min(1, (up ? STAIR.zFront - z : z - STAIR.zTurn) / run)), y = half * k - (up ? 0 : half);
  return [Math.max(up ? 0 : -half, y - 0.1), Math.min(up ? half : 0, y + 0.24)];
}

export class Audit {
  constructor({ floors, extra = [], cast, lifts, door = null }) {
    this.door = door;
    this.cast = cast; this.lifts = lifts; this.radius = (b) => cast[b.who]?.radius ?? 0.23;
    this.solids = Array.from({ length: FLOORS }, (_, f) => [
      ...(floors?.[f]?.solids ?? []).filter((s) => !s.flight), ...(extra[f] ?? []),
      ...['west', 'east'].flatMap((k) => [wall(`${k} wall`, DOORS[k].x - 0.06, DOORS[k].x + 0.06, -6.2, DOORS[k].z0, 0, 3), wall(`${k} wall`, DOORS[k].x - 0.06, DOORS[k].x + 0.06, DOORS[k].z1, 0, 0, 3)]),
      wall('behind the building', -13, 15, -7.5, -6.2, -3, 3), wall('left end', -13, -11.5, -6.2, 0, 0, 3), wall('right end', 13.7, 15, -6.2, 0, 0, 3),
      wall('stair well', STAIR.left[1], STAIR.right[0], STAIR.zTurn, STAIR.zFront, -3, 3),
    ]);
    this.reset();
  }
  reset() { this.worst = { solid: 0, body: 0, car: 0, gate: 0, edge: 0, shaft: 0, ground: 0, speed: 0, accel: 0, turn: 0 }; this.where = {}; this.last = new Map(); this.bad = []; this.checks = 0; this.jolts = 0; this.samples = 0; }
  #note(kind, v, b, text) { if (v > 0.003) this.bad.push({ kind, v, b, text }); if (v > this.worst[kind]) { this.worst[kind] = v; this.where[kind] = `${text} ${b.id} floor ${b.floor} (${b.pos.map((n) => n.toFixed(2)).join(', ')}) ${b.stance}${b.car != null ? ` car ${b.car}` : ''} t=${this.t?.toFixed(2)}`; } }

  step(people, dt, t = 0) {
    this.t = t; this.bad.length = 0;
    for (const b of people) this.#one(b, dt);
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j]; this.checks++;
      if (Math.abs(a.pos[1] - b.pos[1]) > HEAD) continue;
      const lap = this.radius(a) + this.radius(b) - Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]); if (lap > 0) this.#note('body', lap, a, `into ${b.id},`);
    }
    return this.bad;
  }
  #one(b, dt) {
    const r = this.radius(b), [x, y, z] = b.pos, f = b.floor;
    if (![x, y, z, b.ry].every(Number.isFinite)) throw new Error(`${b.id} is nowhere`);
    const inShaft = z < GATE_Z + r - 0.004 && x > BAY.shafts.x0 && x < BAY.shafts.x1;
    if (inShaft) this.#lift(b, r, x, y, z);
    else {
      const h = y - FLOOR_Y[f];
      const leaves = this.door && Math.abs(x) > 3 ? ['west', 'east'].map((side) => leaf(side, this.door(f, side))) : [];
      for (const s of [...this.solids[f], ...leaves]) { this.checks++; if (s.y1 <= h + FOOT || s.y0 >= h + HEAD || b.w?.skip?.includes(s.id)) continue; const v = depth(s, x, z, r); if (v > 0) this.#note('solid', v, b, `into ${s.id},`); }
      if (f > 0 && z + r > 0) this.#note('edge', z + r, b, 'over the edge,');
      const [lo, hi] = ground(f, x, z); if (h < lo - 0.02 || h > hi + 0.02) this.#note('ground', Math.max(lo - h, h - hi), b, 'feet off the floor,');
    }
    const p = this.last.get(b);
    if (p) {
      // A person in a car is carried by it: motion is measured against whatever they stand on.
      const base = b.car != null ? this.lifts.cars[b.car].x + (this.lifts.cars[b.car].shake?.[0] ?? 0) : 0, vx = (x - base - p.x) / dt, vz = (z - p.z) / dt, v = Math.hypot(vx, vz), turn = Math.abs(Math.atan2(Math.sin(b.ry - p.ry), Math.cos(b.ry - p.ry))) / dt;
      if (p.base === (b.car ?? -1)) {
        if (v > this.worst.speed) { this.worst.speed = v; this.where.speed = `${b.id} t=${t2(this.t)}`; }
        if (p.v) { const a = Math.hypot(vx - p.v[0], vz - p.v[1]) / dt; this.samples++; if (a > 6) this.jolts++; if (a > this.worst.accel) { this.worst.accel = a; this.where.accel = `${b.id} floor ${f} (${x.toFixed(2)}, ${z.toFixed(2)}) t=${t2(this.t)}`; } }
        if (turn > this.worst.turn) { this.worst.turn = turn; this.where.turn = `${b.id} t=${t2(this.t)}`; }
        p.v = [vx, vz];
      } else p.v = null;
      p.x = x - base; p.z = z; p.ry = b.ry; p.base = b.car ?? -1; if (p.id !== b.id) p.v = null;
    } else this.last.set(b, { x: x - (b.car != null ? this.lifts.cars[b.car].x : 0), z, ry: b.ry, v: null, base: b.car ?? -1, id: b.id });
  }
  /** Anywhere behind the line of the gates there has to be a car under you and an open gate round you. */
  #lift(b, r, x, y, z) {
    const i = LIFTS.reduce((k, L, n) => (Math.abs(L.x - x) < Math.abs(LIFTS[k].x - x) ? n : k), 0), L = LIFTS[i], c = this.lifts.cars[i], cx = c.x + (c.shake?.[0] ?? 0), front = CAB_FRONT_Z, back = front - L.cab.d;
    if (z - r < front && z < front + 0.02 && Math.abs(y - c.y) > 0.03) this.#note('shaft', Math.abs(y - c.y), b, `in the shaft of ${L.id},`);
    if (z < front) {
      const v = Math.max(Math.abs(x - cx) + r - L.cab.w / 2, back + r - z); if (v > 0) this.#note('car', v, b, `into the wall of ${L.id},`);
    }
    if (z + r > front) {
      // Some of the body is in the doorway: between car and landing the gates have to be back and the body between the posts.
      const inside = z + r < GATE_Z - 0.05 ? c.gate : Math.min(c.gate, this.lifts.landingGate(b.floor, i));
      if (z + r > front + 0.004) {
        if (inside < 0.9) this.#note('gate', Math.min(z + r - front, 0.5), b, `through a gate ${inside.toFixed(2)} open of ${L.id},`);
        const half = Math.sqrt(Math.max(0, r * r - Math.max(0, front - z, z - GATE_Z) ** 2)), left = L.x - L.gateW / 2 + L.gateW * (1 - 0.86 * Math.min(1, inside)), v = Math.max(left - (x - half), x + half - (L.x + L.gateW / 2)); if (v > 0) this.#note('gate', v, b, `into the gatepost of ${L.id},`);
      }
      if (Math.abs(c.y - FLOOR_Y[b.floor]) > 0.03 && z + r > front + 0.004) this.#note('shaft', Math.abs(c.y - FLOOR_Y[b.floor]), b, 'on the sill of a lift that is not there,');
    }
  }
  report() { const w = this.worst, mm = (v) => `${(v * 1000).toFixed(2)} mm`; return { solids: mm(w.solid), bodies: mm(w.body), cars: mm(w.car), gates: mm(w.gate), edge: mm(w.edge), shaft: mm(w.shaft), ground: mm(w.ground), speed: `${w.speed.toFixed(2)} m/s`, accel: `${w.accel.toFixed(1)} m/s2`, jolts: `${this.jolts} of ${this.samples}`, turn: `${w.turn.toFixed(2)} rad/s`, checks: this.checks, where: this.where }; }
}
const t2 = (t) => t.toFixed(2);
