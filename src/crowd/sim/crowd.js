// Everybody in the building, sixty times a second.
import { FLOORS, FLOOR_Y, DOORS, floorAt, CAB_FRONT_Z, STAIR } from '../../layout.js';
import { makeStoreys, makeCar, TURN_X, onStairs, TALL } from './space.js';
import { Rng, hash } from './rng.js';
import { steer } from './steer.js';
import { solve, touching } from './solve.js';
import { follow, drive, wrap } from './move.js';
import { runTasks } from './tasks.js';

const THINK = 4;                      // steps between two decisions of the same person
const plainCast = { name: 'Somebody', height: 1.65, radius: 0.23, kg: 62, speed: 1.25, hurry: 1.7, run: 2.9, hip: 0.43, seatBack: 0.42 };

export class Crowd {
  constructor({ floors = null, cast = {}, lifts = null, bus = { emit() {}, on: () => () => {} }, seed = 1978, carGates = [] } = {}) {
    this.cast = cast; this.lifts = lifts; this.bus = bus; this.rng = new Rng(seed); this.seed = seed;
    this.floors = makeStoreys(floors, FLOOR_Y); this.layout = floors ?? [];
    this.cars = [0, 1, 2].map((i) => makeCar(i, carGates[i] ?? {}));
    this.people = []; this.byId = new Map(); this.t = 0; this.tick = 0; this.last = 0;
    this.stats = { undone: 0, replans: 0, stuck: 0, gaveup: 0, trips: 0 };
    this.claims = [];                 // places somebody has their eye on: {x, z, r, floor, b}
    this.doorways = []; for (let f = 0; f < FLOORS; f++) for (const side of ['west', 'east']) this.doorways.push({ f, side, x: DOORS[side].x, z: (DOORS[side].z0 + DOORS[side].z1) / 2, half: (DOORS[side].z1 - DOORS[side].z0) / 2, dir: 0, users: new Set() });
    this.system = [];                 // things that run every step: life, rush, gates
  }

  /* people come and go */
  spawn({ who = 'kittu', id, floor = 0, at = null, ry = 0, carry, seed, gait = 'walk' } = {}) {
    const c = this.cast[who] ?? plainCast; id ??= this.byId.has(who) ? `${who}-${++this.last}` : who;
    const s = seed ?? new Rng(hash(`${id}/${this.seed}`)).next(), quirk = new Rng(hash(`${id}:${s}`));
    const b = {
      id, who, seed: s, floor, pos: [0, 0, 0], ry, vel: [0, 0], speed: 0, stance: 'stand', gait, carry: carry === undefined ? c.carry ?? null : carry, gesture: null,
      look: null, reach: null, mood: quirk.range(-0.1, 0.4), impatience: 0, car: null, acc: [0, 0, 0], waiting: null,
    };
    const own = quirk.range(0.93, 1.07), old = c.speed < 0.7;
    b.w = {
      cast: c, r: c.radius, kg: c.kg, im: 60 / c.kg, space: this.floors[floor], x: 0, z: 0, wx: 0, wz: 0, bx: 0, bz: 0, vx: 0, vz: 0, px: 0, pz: 0, ux: 0, uz: 0, spin: 0,
      pace: { walk: c.speed * own, hurry: c.hurry * own, run: c.run, slow: c.speed * 0.6 }, top: c.speed * own, push: old ? 1.1 : 2.1, brake: old ? 2 : 2.9, twist: old ? 1.7 : 4.6, sidle: old ? 0.25 : 0.42,
      rank: old || who === 'pandurang' ? 2 : 1, idle: true, fixed: false, sideways: false, face: null, anchor: null, home: null, path: null, at: 0, off: 0, lag: 0, mark: 0, goal: null, skip: null, seat: null,
      job: null, next: null, busy: false, rng: quirk, phase: this.last++ % THINK, stuck: 0, own,
    };
    const p = this.freeSpot(floor, at?.x ?? 0, at?.z ?? -2.2, b.w.r, { within: 6 }) ?? { x: at?.x ?? 0, z: at?.z ?? -2.2 };
    this.put(b, floor, p.x, p.z); if (at?.ry != null) b.ry = at.ry; b.w.face = b.ry;
    this.people.push(b); this.byId.set(id, b); return b;
  }
  put(b, floor, x, z) { const w = b.w; b.floor = floor; w.space = this.floors[floor]; w.x = w.wx = x; w.z = w.wz = z; w.vx = w.vz = 0; w.anchor = { x, z }; this.show(b); }
  remove(b) {
    const k = this.people.indexOf(b); if (k < 0) return;
    this.drop(b); this.people.splice(k, 1); this.byId.delete(b.id); b.gone = true;
  }
  /** Lets go of everything b holds: its task, its claims, its place in a doorway. */
  drop(b) { const w = b.w; for (const j of [w.job, w.next]) if (j) { j.gen?.return?.(); j.done?.(false); } w.job = w.next = null; this.unclaim(b); for (const d of this.doorways) d.users.delete(b); }
  find(id) { return this.byId.get(id) ?? this.people.find((b) => b.who === id) ?? null; }

  /* who can touch whom */
  together(a, b) {
    const A = a.w.space, B = b.w.space; if (A === B) return true;
    if (A.kind === 'car' && B.kind === 'car') return false;
    if (A.kind === 'car' || B.kind === 'car') { const i = A.kind === 'car' ? A.car : B.car, f = A.kind === 'car' ? b.floor : a.floor, c = this.lifts?.cars[i]; return !!c && c.floor === f && this.lifts.landingGate(f, i) > 0.05; }
    return Math.abs(a.floor - b.floor) === 1;
  }
  /** Things to plan round: people who cannot move, */
  seated(b) { const out = []; for (const o of this.people) if (o !== b && o.w.fixed) out.push({ x: o.w.wx - b.w.space.ox, z: o.w.wz - b.w.space.oz, r: o.w.r, cost: 40, floor: o.floor }); return this.#strays(b, out); }
  /** and people who are just standing there. */
  standing(b) { const out = []; for (const o of this.people) if (o !== b && (o.w.fixed || o.speed < 0.12) && (o.w.space.kind === b.w.space.kind)) out.push({ x: o.w.wx - b.w.space.ox, z: o.w.wz - b.w.space.oz, r: o.w.r + (o.w.fixed ? 0 : 0.03), cost: o.w.fixed ? 40 : 9, floor: o.floor }); return this.#strays(b, out); }
  #strays(b, out) { for (const s of b.w.space.moving) out.push({ x: s.x, z: s.z, r: Math.hypot(s.hx, s.hz) * 0.8 + s.r, cost: 30, floor: b.floor }); return out; }

  /* places */
  claim(b, floor, x, z, r = b.w.r) { this.unclaim(b); const c = { b, floor, x, z, r }; this.claims.push(c); return c; }
  unclaim(b) { for (let k = this.claims.length - 1; k >= 0; k--) if (this.claims[k].b === b) this.claims.splice(k, 1); }
  /** Is there room at (x, z)? `room` is extra air. */
  isFree(floor, x, z, r, { but = null, room = 0.02, claims = true } = {}) {
    if (this.floors[floor].clear(x, z) < r + 0.004 || this.floors[floor].exact(x, z) < r + 0.008) return false;
    for (const o of this.people) if (o !== but && o.floor === floor && Math.hypot(o.w.wx - x, o.w.wz - z) < r + o.w.r + room) return false;
    if (claims) for (const c of this.claims) if (c.b !== but && c.floor === floor && Math.hypot(c.x - x, c.z - z) < r + c.r + room) return false;
    return true;
  }
  /** The nearest free place to (x, z), spiralling out. */
  freeSpot(floor, x, z, r, { but = null, within = 2, room = 0.02, ok = null } = {}) {
    if (this.isFree(floor, x, z, r, { but, room }) && (!ok || ok(x, z))) return { x, z };
    for (let R = 0.08; R <= within; R += 0.08) { const n = Math.ceil(R * 26); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + R * 7, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; if (this.isFree(floor, px, pz, r, { but, room }) && (!ok || ok(px, pz))) return { x: px, z: pz }; } }
    return null;
  }

  step(dt) {
    this.t += dt; this.tick++;
    for (let i = 0; i < 3; i++) { const c = this.lifts?.cars[i], s = this.cars[i]; if (c) { s.ox = c.x + (c.shake?.[0] ?? 0); s.floor = c.floor; } }
    for (const b of this.people) if (b.w.space.kind === 'car') { b.w.wx = b.w.x + b.w.space.ox; b.w.wz = b.w.z + b.w.space.oz; }
    for (const run of this.system) run(dt);
    for (const b of [...this.people]) if (!b.gone) runTasks(this, b, dt);
    for (const b of this.people) this.#wish(b, dt);
    for (const b of this.people) { const w = b.w; if (w.fixed) { w.ux = w.uz = 0; } else if ((this.tick + w.phase) % THINK === 0 || w.fresh) { w.fresh = false; steer(this, b); } }
    for (const b of this.people) drive(this, b, dt);
    solve(this, dt);
    for (const b of this.people) this.#settle(b, dt);
  }

  /** What b would do if there were nobody else. */
  #wish(b, dt) {
    const w = b.w; if (w.fixed) return;
    if (w.path) {
      w.idle = false;
      if (w.pause > 0) { w.pause -= dt; w.px = w.pz = 0; return; }
      const hold = this.#doorway(b), left = follow(this, b, dt);
      if (hold) { const dx = hold.x - w.x, dz = hold.z - w.z, d = Math.hypot(dx, dz), v = d < 0.04 ? 0 : Math.min(w.top * 0.7, d * 2.2); w.px = d ? dx / d * v : 0; w.pz = d ? dz / d * v : 0; w.lag = 0; return; }
      if (w.at > w.mark + 0.1) { w.mark = w.at; w.lag = 0; } else w.lag += dt;
      w.left = left; return;
    }
    w.idle = true;
    const a = w.anchor; w.px = w.pz = 0;
    if (a) { const dx = a.x - w.x, dz = a.z - w.z, d = Math.hypot(dx, dz); if (d > (w.drift ? 0.03 : 0.14)) { w.drift = true; const v = Math.min(w.top * 0.6, 0.42, d * 1.6 + 0.03); w.px = dx / d * v; w.pz = dz / d * v; } else w.drift = false; }
  }

  /** One direction at a time through a flat's door. Returns a place to stand aside, or null to go on. */
  #doorway(b) {
    const w = b.w; if (w.space.kind !== 'floor') return null;
    for (const d of this.doorways) {
      if (d.f !== b.floor) { d.users.delete(b); continue; }
      const far = Math.hypot(w.x - d.x, w.z - d.z); if (far > 1.5) { d.users.delete(b); if (w.aside?.d === d) w.aside = null; continue; }
      const side = Math.sign(w.x - d.x) || 1, P = w.path; let crosses = 0;
      for (let i = P.i ?? 0; i < P.path.length - 1 && P.s[i] < w.at + 1.7; i++) if ((P.path[i].x - d.x) * (P.path[i + 1].x - d.x) <= 0 && Math.abs(P.path[i].z - d.z) < d.half + 0.2) { crosses = Math.sign(P.path[i + 1].x - P.path[i].x) || -side; break; }
      if (!crosses) { if (Math.abs(w.x - d.x) > w.r + 0.12) d.users.delete(b); if (w.aside?.d === d) w.aside = null; continue; }
      if (d.users.has(b)) return null;
      if (!d.users.size || d.dir === crosses) { d.users.add(b); d.dir = crosses; w.aside = null; return null; }
      if (Math.abs(w.x - d.x) < w.r + 0.08) { d.users.add(b); return null; }         // already in it
      if (w.aside?.d !== d) {
        const out = -crosses; let best = null;
        for (const away of [0.62, 0.8, 1]) for (const s of [1, -1]) for (const y of [0.5, 0.75, 1]) { const x = d.x + out * away, z = d.z + s * (d.half + y * 0.55); if (!this.isFree(b.floor, x, z, w.r, { but: b })) continue; const c = Math.hypot(x - w.x, z - w.z); if (!best || c < best.c) best = { d, x, z, c }; }
        w.aside = best ?? { d, x: w.x, z: w.z };
      }
      return w.aside;
    }
    return null;
  }

  #settle(b, dt) {
    const w = b.w;
    if (w.space.kind === 'floor' && w.z < STAIR.zTurn && w.x > STAIR.left[0] - 0.2) {
      const f = w.space.floor, up = w.x > TURN_X && f < FLOORS - 1 && w.space.height(w.bx, w.bz) > 0.5, down = w.x <= TURN_X && f > 0 && w.space.height(w.bx, w.bz) < -0.5;
      if (up || down) { b.floor = f + (up ? 1 : -1); w.space = this.floors[b.floor]; }
    }
    this.show(b, dt);
  }
  /** Writes what the others may read. */
  show(b, dt = 0) {
    const w = b.w, car = w.space.kind === 'car' ? this.lifts.cars[w.space.car] : null;
    if (car) { w.wx = w.x + w.space.ox; w.wz = w.z + w.space.oz; b.floor = car.floor; }
    b.pos[0] = w.wx; b.pos[2] = w.wz; b.pos[1] = car ? car.y + (car.shake?.[1] ?? 0) : FLOOR_Y[b.floor] + w.space.height(w.x, w.z);
    b.vel[0] = w.vx; b.vel[1] = w.vz; b.speed = Math.hypot(w.vx, w.vz);
    b.car = car && w.z < w.space.half + 0.06 ? w.space.car : null;
    b.acc[0] = 0; b.acc[1] = b.car != null ? car.a ?? 0 : 0; b.acc[2] = 0;
    if (!w.fixed) b.stance = !car && onStairs(b.floor, w.x, w.z) ? 'stairs' : 'stand';
    if (b.gesture) { const g = b.gesture; g.t += dt; if (g.end && g.t > g.end) b.gesture = null; }
    const R = w.reaching;
    if (R) { R.w = Math.max(0, Math.min(1, R.w + (R.on ? 3.6 : -3) * dt)); if (!R.on && R.w === 0) { w.reaching = b.reach = null; } else { const k = R.w; b.reach = { hand: R.hand, pos: R.pos, w: k * k * (3 - 2 * k) }; } }
    const L = w.eyes; b.look = !L ? null : L.pos ? (L.pos === b.pos ? null : L.w ? [L.pos[0], L.pos[1] + (L.w.cast.height - 0.12) * (L.stance === 'sit' ? 0.72 : 1), L.pos[2]] : L.pos) : L;
  }
  touching(b) { return touching(b.w); }
}
export { wrap };
