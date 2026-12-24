// What people are told to do, one thing after another. Every task is a generator: it runs until its next `yield`, once per step.
import { FLOOR_Y, STREET } from '../../layout.js';
import { plan, setPath, wrap } from './move.js';
import { lift } from './lift.js';
import { onStairs } from './space.js';

export const seconds = function* (sim, t) { const end = sim.t + t; while (sim.t < end) yield; };
export const until = function* (sim, test, most = 60) { const end = sim.t + most; while (sim.t < end) { const v = test(); if (v) return v; yield; } return null; };

/** Gives b a list of tasks. Whatever it was doing is dropped as soon as it is safe to. */
export function tell(sim, b, tasks, { own = false } = {}) {
  return new Promise((done) => {
    const job = { gen: sequence(sim, b, tasks), done, own };
    if (b.w.next) b.w.next.done(false);
    b.w.next = job;
  });
}
export function script(sim, b, gen) { b.w.next?.done(false); b.w.next = { gen, done() {}, own: true }; }
export function runTasks(sim, b, dt) {
  const w = b.w;
  if (w.next && !w.busy) { if (w.job) { w.job.gen.return(); w.job.done(false); } settleDown(sim, b); w.job = w.next; w.next = null; }
  if (!w.job) return;
  const job = w.job, r = job.gen.next();
  if (r.done && w.job === job) { w.job = null; job.done(r.value !== false); if (!w.next) sim.onFree?.(b, job); }
}
function settleDown(sim, b) { const w = b.w; if (w.path) { setPath(b, null); w.anchor = { x: w.x, z: w.z }; } w.sideways = false; if (w.reaching) w.reaching.on = false; }

function* sequence(sim, b, tasks) { let ok = true; for (const t of [tasks].flat()) ok = (yield* one(sim, b, t)) !== false && ok; return ok; }

export function* one(sim, b, t) {
  const w = b.w;
  if (typeof t === 'function') return yield* t(sim, b);
  if (t.gait) b.gait = t.gait;
  if (t.go !== undefined) return yield* go(sim, b, place(sim, b, t.go), t);
  if (t.lift !== undefined) return yield* lift(sim, b, t.lift, t);
  if (t.stairs !== undefined) return yield* stairs(sim, b, t.stairs);
  if (t.sit !== undefined) return yield* sit(sim, b, t.sit, t);
  if (t.stand !== undefined) { yield* rise(sim, b); return yield* seconds(sim, t.stand); }
  if (t.face !== undefined) return yield* face(sim, b, t.face);
  if (t.gesture !== undefined) { gesture(sim, b, t.gesture); return yield* seconds(sim, t.for ?? 0); }
  if (t.carry !== undefined) { b.carry = t.carry; return; }
  if (t.call !== undefined) return yield* lift(sim, b, t.call, { ...t, ringOnly: true });
  if (t.wait !== undefined) { let over = false; Promise.resolve(t.wait).finally(() => { over = true; }); while (!over) yield; return; }
  if (t.look !== undefined) { w.eyes = t.look; return; }
}

/** A mark id, a mark, or {x, z} becomes {floor, x, z, ry}. */
export function place(sim, b, to) {
  if (typeof to === 'string') { const m = sim.mark(to, b.floor); if (!m) { console.warn(`crowd: no mark "${to}"`); return null; } return m; }
  return to && { ...to, floor: to.floor ?? b.floor };
}

export function gesture(sim, b, name) {
  if (!name) { b.gesture = null; return; }
  const g = sim.gestures?.[name]; b.gesture = { name, t: 0, end: g?.loop ? 0 : g?.dur ?? 2 };
}

/** Walks to a place on any floor, by the stairs if it is on another one. False if it cannot be done. */
export function* go(sim, b, to, { gait = null, within = 0.05, turn = true, patience = 40, sideways = false, done = null, claim = true, ask = false, there = false } = {}) {
  if (!to) return false;
  const w = b.w; yield* rise(sim, b);
  if (b.car != null || w.space.kind === 'car') { const { getOut } = yield* leaving(sim, b); if (!getOut) return false; }
  if (to.floor !== b.floor && to.byLift) { if ((yield* lift(sim, b, to.floor)) === false) return false; }
  const g = gait ?? b.gait; w.top = w.pace[g] ?? w.pace.walk; b.gait = g; w.sideways = sideways;
  // Somebody else may be standing exactly there, or be on their way to it.
  let spot = there || sim.isFree(to.floor, to.x, to.z, w.r, { but: b, room: 0.01 }) ? to : { ...to, ...(sim.freeSpot(to.floor, to.x, to.z, w.r, { but: b, within: 1.6 }) ?? {}) };
  const mine = sim.claim(b, spot.floor, spot.x, spot.z);
  try {
    let path = plan(sim, b, spot, { avoid: false }); if (!path) { path = plan(sim, b, spot, { avoid: true }); if (!path) { w.why = 'no way'; return false; } }
    setPath(b, path, done ? { stop: false } : {}); w.fresh = true; if (ask) sim.excuse(b);
    let tries = 0, end = sim.t + patience + w.path.length / w.top * 1.6;
    w.held = 0;
    while (true) {
      yield;
      if (!w.path) { w.why = 'lost'; return false; }
      if (done?.()) return true;
      if (w.left < within || (w.left < 0.16 && b.speed < 0.05 && w.lag > 0.4)) break;
      if (w.lag > (tries ? 1.1 : 0.9)) {
        // Something is in the way that will not move. Ask, look for another way, then step back and give it a moment.
        tries++; sim.stats.replans++; w.lag = 0;
        sim.excuse(b);
        if (tries % 4 === 3) { sim.stats.stuck++; yield* stepBack(sim, b); }
        if (!there && !sim.isFree(spot.floor, spot.x, spot.z, w.r, { but: b, room: 0, claims: false })) { const s = sim.freeSpot(spot.floor, spot.x, spot.z, w.r, { but: b, within: 1.6 }); if (s) { spot = { ...spot, ...s }; mine.x = s.x; mine.z = s.z; } }
        path = plan(sim, b, spot, { avoid: true }) ?? plan(sim, b, spot);
        if (path) { setPath(b, path, done ? { stop: false } : {}); w.fresh = true; }
      }
      if (sim.t - w.held > end) { w.why = 'too long'; return false; }
    }
  } finally { setPath(b, null); w.anchor = { x: w.x, z: w.z }; w.sideways = false; if (w.path === null) sim.unclaim(b); }
  if (turn && to.ry != null) yield* face(sim, b, to.ry);
  return true;
}
/** Out of a car first, if that is where we are. */
function* leaving(sim, b) { const { getOut } = yield* lift(sim, b, null, { out: true }); return { getOut }; }

function* stepBack(sim, b) {
  const w = b.w, away = w.path ? Math.atan2(-w.px, -w.pz) : b.ry + Math.PI; let best = null;
  for (let k = 0; k < 14; k++) { const a = away + w.rng.range(-1.5, 1.5), d = w.rng.range(0.4, 0.95), x = w.x + Math.sin(a) * d, z = w.z + Math.cos(a) * d; if (w.space.kind === 'floor' && !onStairs(b.floor, w.x, w.z) && sim.isFree(b.floor, x, z, w.r, { but: b, room: 0.08 }) && clearLine(w, x, z)) { best = { x, z }; break; } }
  setPath(b, null); if (best) w.anchor = best;
  yield* seconds(sim, w.rng.range(0.7, 1.7));
}
export function clearLine(w, x, z) { const n = Math.ceil(Math.hypot(x - w.x, z - w.z) / 0.08); for (let i = 1; i <= n; i++) if (w.space.clear(w.x + (x - w.x) * i / n, w.z + (z - w.z) * i / n) < w.r + 0.01) return false; return true; }

export function* stairs(sim, b, floor) {
  if (floor === b.floor) return true;
  const up = floor > b.floor, x = up ? 6.1 : 4.75;   // where the flight arrives
  return yield* go(sim, b, { floor, x: x - 0.15, z: -0.75 }, { turn: false, within: 0.35 });
}

export function* face(sim, b, to) {
  const w = b.w; if (typeof to === 'string') { const o = sim.find(to); to = o ?? sim.mark(to, b.floor) ?? 0; }
  w.face = typeof to === 'number' ? to : bearing(b, to.pos ? { x: to.pos[0], z: to.pos[2] } : to);
  if (to.pos) w.eyes = to;
  yield* until(sim, () => Math.abs(wrap(w.face - b.ry)) < 0.12, 2.5);
}
export const bearing = (b, p) => Math.atan2(p.x - b.pos[0], p.z - b.pos[2]);

/** Where the feet go for a seat, and how to get to them. */
export function seatOf(sim, b, m) {
  const w = b.w, space = sim.floors[m.floor], deep = m.kind === 'lie' ? 0 : m.kind === 'floor' ? 0 : w.cast.seatBack ?? 0.42;
  const at = { floor: m.floor, x: m.x + Math.sin(m.ry) * deep, z: m.z + Math.cos(m.ry) * deep, ry: m.ry };
  if (space.exact(at.x, at.z) > w.r + 0.006) return { at, from: at, skip: null };
  // Under a table, or on a bed: come from the nearest open floor and slide in over whatever the seat belongs to.
  const skip = []; for (const s of space.solids) if (!s.wall && Math.hypot(Math.max(s.bx0 - at.x, 0, at.x - s.bx1), Math.max(s.bz0 - at.z, 0, at.z - s.bz1)) < w.r) skip.push(s.id);
  const from = sim.freeSpot(m.floor, at.x, at.z, w.r, { but: b, within: 1.5, room: 0.03, ok: (x, z) => slideClear(space, x, z, at, w.r, skip) });
  return from && { at, from: { ...from, floor: m.floor }, skip };
}
function slideClear(space, x, z, at, r, skip) { const n = Math.ceil(Math.hypot(at.x - x, at.z - z) / 0.05); for (let i = 0; i <= n; i++) if (space.exact(x + (at.x - x) * i / n, z + (at.z - z) * i / n, skip) < r) return false; return true; }

export function* sit(sim, b, mark, { hold = null } = {}) {
  const m = place(sim, b, mark); if (!m) return false; const w = b.w;
  if (m.takenBy && m.takenBy !== b && !m.takenBy.gone) return false;
  const s = seatOf(sim, b, m); if (!s) return false;
  m.takenBy = b;
  if (!(yield* go(sim, b, s.from, { turn: false, within: 0.03 }))) { m.takenBy = null; return false; }
  if (s.skip) { w.busy = true; w.seat = { m, s }; w.skip = s.skip; w.face = m.kind === 'lie' ? m.ry : bearing(b, s.at); yield* slide(sim, b, s.at); w.busy = false; }
  w.seat = { m, s }; w.fixed = true;
  w.face = m.ry; yield* until(sim, () => Math.abs(wrap(m.ry - b.ry)) < 0.06, 3);
  b.stance = m.kind === 'floor' ? 'floor' : m.kind === 'lie' ? 'lie' : 'sit'; b.seat = m.seat ?? 0.43;
  yield* seconds(sim, 1.2);
  if (hold) yield* seconds(sim, hold);
  return true;
}
/** A short, smooth, straight move that the ordinary rules do not apply to: on to a bed, in behind a table. */
function* slide(sim, b, to) {
  const w = b.w, x0 = w.x, z0 = w.z, L = Math.hypot(to.x - x0, to.z - z0), T = Math.max(0.3, L / 0.45), t0 = sim.t; w.fixed = true;
  while (true) {
    const k = Math.min(1, (sim.t - t0) / T), e = k * k * (3 - 2 * k), x = x0 + (to.x - x0) * e, z = z0 + (to.z - z0) * e;
    if (!sim.people.some((o) => o !== b && o.floor === b.floor && Math.hypot(o.w.wx - x, o.w.wz - z) < o.w.r + w.r && Math.hypot(o.w.wx - x, o.w.wz - z) < Math.hypot(o.w.wx - w.x, o.w.wz - w.z))) { w.x = w.wx = x; w.z = w.wz = z; }
    if (k >= 1) return; yield;
  }
}
/** Gets up from wherever b is sitting. */
export function* rise(sim, b) {
  const w = b.w; if (!w.seat) return; const { m, s } = w.seat, sat = b.stance !== 'stand'; w.busy = true;
  b.stance = 'stand'; if (sat) yield* seconds(sim, 0.9);
  if (s.skip) { const f = sim.freeSpot(m.floor, s.from.x, s.from.z, w.r, { but: b, within: 1.2, ok: (x, z) => slideClear(w.space, x, z, s.at, w.r, s.skip) }) ?? s.from; w.face = bearing(b, f); yield* slide(sim, b, f); }
  w.skip = null; w.fixed = false; w.seat = null; w.busy = false; w.anchor = { x: w.x, z: w.z }; if (m.takenBy === b) m.takenBy = null;
}

/** A hand goes out to a point in the world, and comes back when `letGo` is called. */
export function reach(b, pos, hand = null) {
  const w = b.w, side = hand ?? (Math.sin(b.ry) * (pos[2] - b.pos[2]) - Math.cos(b.ry) * (pos[0] - b.pos[0]) > 0 ? 'R' : 'L');
  const was = w.reaching, same = was?.hand === side;
  // From one thing to the next the hand travels. The other hand starts from the hip.
  w.reaching = { hand: side, pos, at: same && was.w > 0.05 ? was.at : null, w: same ? was.w : 0, on: true };
}
export const letGo = (b) => { if (b.w.reaching) b.w.reaching.on = false; };
