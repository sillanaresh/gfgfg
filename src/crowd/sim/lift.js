// Taking the lift, from the bell to the other landing, the way it is done here:
// find a bell, press it, stand about, look at the dial, stand clear, let them out, get in one at a time, face the gate, press, sway, get out, shut it.
import { LIFTS, FLOOR_Y, GATE_Z, STAIR, FLOORS } from '../../layout.js';
import { findPath } from './path.js';
import { setPath, wrap } from './move.js';
import { SILL, onStairs } from './space.js';
import { findPlace, shuffle, wayOut, doorOut, inCar, PLACES } from './cabin.js';
import { go, face, reach, letGo, seconds, until, rise, gesture, bearing, stairs } from './tasks.js';

const ARM = 0.5;                     // how far from a push or a handle people like to stand
export const newGates = () => LIFTS.map((_, i) => ({ i, token: null, since: 0, in: new Set(), out: new Set(), back: new Set(), hand: null, ask: new Set(), asked: -99 }));
const FROM = -4.0;
/** In front of a gate, where nobody waits: people are about to come out. */
export function inTheWay(x, z, r = 0.25, deep = 1.15) { if (z > GATE_Z + deep) return false; for (const L of LIFTS) if (Math.abs(x - L.x) < L.gateW / 2 + r * 0.7) return true; return false; }

/** Somewhere to wait: near the bell or near the lift that is coming, not in anybody's road, not too close to strangers. Never a line. */
export function waitingSpot(sim, b, floor, i, { beside = false } = {}) {
  const w = b.w, r = w.r, fx = i != null ? LIFTS[i].x + (beside ? 0 : 0.25) : -0.3, want = beside ? 1.0 : i != null ? 1.55 : 1.9; let best = null;
  for (let n = 0; n < 46; n++) {
    const x = n === 0 ? w.x : fx + w.rng.bell() * (beside ? 1.6 : 2.4), z = n === 0 ? w.z : w.rng.range(GATE_Z + r + 0.12, beside ? -2.2 : -0.75);
    if (x < FROM - 0.1 || x > 3.7 || inTheWay(x, z, r) || (x < -3.4 && z > -2.6 && z < -1.1)) continue;
    if (!sim.isFree(floor, x, z, r, { but: b, room: 0.1 })) continue;
    let crowd = 0; for (const o of sim.people) if (o !== b && o.floor === floor) { const a = o.w.goal ?? o.w; const d = Math.hypot(a.x - x, a.z - z) - r - o.w.r; if (d < 0.5) crowd += (0.5 - d) * 1.6; }
    const d = Math.hypot(x - fx, z - GATE_Z), s = Math.abs(d - want) * 0.8 + crowd + Math.hypot(x - w.x, z - w.z) * 0.32 + (z < GATE_Z + 0.75 ? 0.25 : 0) + w.rng.next() * 0.3;
    if (!best || s < best.s) best = { x, z, s, floor };
  }
  const here = w.x > FROM - 0.2 && w.x < 3.8; return best ?? { ...(sim.freeSpot(floor, here ? w.x : fx, here ? w.z : -1.8, r, { but: b, within: 4, ok: (x, z) => x > FROM && x < 6.4 && !inTheWay(x, z, r) && !onStairs(floor, x, z) }) ?? { x: w.x, z: w.z }), floor };
}

const dial = (floor, i) => [LIFTS[i].x, FLOOR_Y[floor] + 2.45, GATE_Z + 0.05];
const steady = (sim, i, f) => { const c = sim.lifts.cars[i]; return c.floor === f && (c.state === 'open' || c.state === 'opening') && c.gate > 0.93 && sim.lifts.landingGate(f, i) > 0.93; };

/** Presses a bell plate by hand. Only one hand at a plate. */
function* pressBell(sim, b, floor, dir) {
  const w = b.w, L = sim.lifts, plates = [0, 1, 2].map((i) => ({ i, p: L.points(floor, i) })).filter(({ i }) => sim.bells[floor][i] === null);
  const d = (q) => Math.hypot(q.p.bell[0] - w.x, q.p.bell[2] - w.z); plates.sort((p, q) => d(p) - d(q));
  const pick = plates[0]; if (!pick) return null; const { i, p } = pick; sim.bells[floor][i] = b;
  try {
    const x = p.bell[0], z = GATE_Z + w.r + 0.24, at = sim.freeSpot(floor, x + (w.x < x ? -0.16 : 0.16), z, w.r, { but: b, within: 0.42, ok: (px, pz) => Math.hypot(px - x, pz - p.bell[2]) < 0.72 });
    if (!at) return null;
    if (!(yield* go(sim, b, { floor, ...at }, { turn: false, within: 0.08, patience: 9 }))) return null;
    if (Math.hypot(w.x - x, w.z - p.bell[2]) > 0.85) return null;
    yield* face(sim, b, bearing(b, { x, z: p.bell[2] }));
    const push = dir > 0 ? p.up ?? p.bell : p.down ?? p.bell;
    reach(b, push); w.eyes = push; yield* until(sim, () => b.reach?.w > 0.96, 1);
    return i;
  } finally { sim.bells[floor][i] = null; }
}

/** out: just get out of the car we are in. ringOnly: ring and wait there, no more. */
export function* lift(sim, b, floor, { out = false, ringOnly = false, patience = null } = {}) {
  const w = b.w, L = sim.lifts; if (!L) return false;
  yield* rise(sim, b);
  if (w.ride) {
    if (out) { const c = L.cars[w.ride.i], open = steady(sim, w.ride.i, c.floor); yield* ride(sim, b, open ? c.floor : c.target ?? c.floor); return { getOut: !w.ride }; }
    return yield* ride(sim, b, floor);
  }
  if (out) return { getOut: true };
  if (floor === b.floor) return true;
  const from = b.floor, dir = Math.sign(floor - from), start = sim.t, limit = patience ?? w.rng.range(26, 60) * (b.mood < -0.3 ? 0.7 : 1), able = w.cast.speed > 0.7 && b.carry !== 'tiffins' && b.carry !== 'trunk';
  b.to = floor; let tries = 0, rung = null, got = 0;
  // Nobody rings from inside a flat.
  const near = () => w.x > FROM - 0.35 && w.x < 4.6 && w.z < -0.2 && Math.abs(w.z - GATE_Z) < 4;
  while (!near()) { yield* go(sim, b, waitingSpot(sim, b, from, null), { turn: false, within: 0.4 }); if (!near()) { if (++tries > 5) return false; yield* seconds(sim, 1); } }
  while (true) {
    // Somebody has already rung for this way, and there are people round the bells: a nod is enough.
    const crowd = sim.people.filter((o) => o !== b && o.floor === from && o.waiting && o.waiting.dir === dir && !o.waiting.done).length;
    let i = null, hand = !(crowd >= 2 && w.rng.chance(0.75));
    if (hand) { i = yield* pressBell(sim, b, from, dir); if (i === null && tries++ < 3) { yield* seconds(sim, 0.5); if (!crowd) continue; } if (i === null) hand = false; }
    const call = L.ring(from, dir, { who: b, to: floor, at: i ?? 1, quiet: !hand }); b.waiting = call; rung ??= sim.t;
    if (hand) { yield* seconds(sim, 0.22); } letGo(b); w.eyes = null;
    if (ringOnly) return call;
    let taken;
    try { taken = yield* wait(sim, b, call, start, able && Math.abs(floor - from) <= 2 ? limit : Infinity); }
    finally { if (b.waiting === call) b.waiting = null; if (!w.ride) L.cancel(call); }
    if (taken === 'stairs') { sim.stats.gaveup++; sim.bus.emit('gaveup', { body: b, call }); if (w.rng.chance(0.6)) { gesture(sim, b, 'no'); yield* seconds(sim, 0.8); } b.impatience *= 0.5; return yield* stairs(sim, b, floor); }
    if (taken === 'in') { got = sim.t; break; }
    if (++tries > 12) { w.why = 'never got in'; return false; }
  }
  const waited = got - rung;
  if (!(yield* ride(sim, b, floor))) { w.why = 'left on the way'; return false; }
  sim.stats.trips++; b.impatience = 0; sim.bus.emit('served', { body: b, wait: waited, ride: sim.t - got });
  return true;
}

/** Stands about until a lift that will have us opens, and gets in. Returns 'in', 'stairs' or 'again'. */
function* wait(sim, b, call, start, limit) {
  const w = b.w, L = sim.lifts, f = call.floor; let near = null, moved = -9, fidget = sim.t + w.rng.range(2, 6), full = -9;
  w.anchor = { x: w.x, z: w.z };
  // Always lets a moment pass: in a packed lobby there may be nowhere better to stand, and asking again at once would never end.
  const settle = function* (i, beside) { moved = sim.t; near = i; const s = waitingSpot(sim, b, f, i, { beside }); if (Math.hypot(s.x - w.x, s.z - w.z) > 0.25) yield* go(sim, b, s, { turn: false, within: 0.12, patience: 6, gait: 'walk' }); yield; };
  yield* settle(call.car ?? null, false);
  while (true) {
    const waited = sim.t - start; b.impatience = Math.min(1, Math.max(0, waited - 8) / 45);
    if (call.done) return w.ride ? 'in' : 'again';
    const i = call.car;
    if (call.here && i !== null) {
      const g = sim.gates[i];
      if (L.room(i, b) && sim.t - full > 4) {
        const got = yield* board(sim, b, i, call); if (got) return 'in'; full = sim.t;
        yield* settle(i, true); continue;
      }
      if (!g.out.has(b) && ((inTheWay(w.x, w.z, w.r) && sim.t - moved > 0.8) || sim.t - moved > 9)) { yield* settle(i, true); continue; }
    } else if (waited > limit && !L.cars.some((c) => c.stops.has(f) && c.floor === f)) return 'stairs';
    // The lift that is coming stops at another gate than the one we are standing at.
    if (!call.here && i !== null && i !== near && sim.t - moved > 2.5) { const c = L.cars[i]; if (Math.abs(c.y - FLOOR_Y[f]) < 5) { yield* settle(i, true); continue; } }
    if (i !== null) { const c = L.cars[i]; w.eyes = Math.abs(c.y - FLOOR_Y[f]) < 1.2 ? [LIFTS[i].x, FLOOR_Y[f] + 1.4, GATE_Z] : (sim.t * 0.23 + w.phase) % 1 < 0.45 ? dial(f, i) : null; w.face = bearing(b, { x: LIFTS[i].x * 0.7 + w.x * 0.3, z: GATE_Z }); }
    else w.face = bearing(b, { x: w.x * 0.8 - 0.05, z: GATE_Z });
    if (sim.t > fidget) { fidget = sim.t + w.rng.range(4, 9) * (1.2 - b.impatience * 0.6); fret(sim, b); }
    yield;
  }
}
function fret(sim, b) {
  const w = b.w, k = w.rng.next(), tired = b.impatience;
  if (k < 0.2 + tired * 0.3) gesture(sim, b, 'watch'); else if (k < 0.45) gesture(sim, b, w.rng.pick(['crossarms', 'think', 'lookup'])), b.gesture.end = 3.4;
  else if (k < 0.6 && b.carry !== 'frame') { const a = w.rng.range(0, 6.28), x = w.x + Math.sin(a) * 0.32, z = w.z + Math.cos(a) * 0.32; if (!inTheWay(x, z, w.r) && sim.isFree(b.floor, x, z, w.r, { but: b, room: 0.12 })) w.anchor = { x, z }; }
}

/** Order of getting in: the old first, then whoever is nearest. */
function myTurn(sim, b, g) {
  if (g.token || g.out.size) return false; const c = LIFTS[g.i], far = (o) => Math.hypot(o.w.wx - c.x, o.w.wz - GATE_Z) > 1.4, off = far(b), key = (o) => (g.back.has(o) ? -20 : 0) - (o.w.rank > 1 ? 4 : 0) - (o.w.cast.age > 60 ? 1 : 0) + Math.hypot(o.w.wx - c.x, o.w.wz - GATE_Z); let mine = key(b);
  // Whoever is at the gate goes before anybody still crossing the room.
  for (const o of g.in) if (o !== b) { const f = far(o); if (off && !f) return false; if (off === f && key(o) < mine - 1e-6) return false; }
  for (const o of g.back) if (o !== b && !g.in.has(o)) return false;
  return true;
}

function* board(sim, b, i, call) {
  const w = b.w, L = sim.lifts, g = sim.gates[i], space = sim.cars[i], f = b.floor, seat = PLACES[i].length;
  if (L.cars[i].packed) return false;
  if ([...g.in].filter((o) => !o.w.ride).length + inCar(sim, i).length - g.out.size >= seat) return false;
  const hold = L.hold(i, b); if (hold.ok === false) return false;
  g.in.add(b); let done = false;
  try {
    const quick = w.cast.speed > 0.6 ? 1 : 3, late = () => L.cars[i].packed && !g.back.size, gone = () => L.cars[i].floor !== f || !['open', 'opening'].includes(L.cars[i].state);
    // Whoever is at the gate gives it a hand.
    if (!g.hand && L.cars[i].state === 'opening' && Math.hypot(w.x - LIFTS[i].x, w.z - GATE_Z) < 1.1) handOnGate(sim, b, i);
    if (inTheWay(w.x, w.z, w.r, 0.95) && g.out.size) { const s = waitingSpot(sim, b, f, i, { beside: true }); yield* go(sim, b, s, { turn: false, within: 0.15, patience: 5 }); }
    const now = () => gone() || late() || (steady(sim, i, f) && myTurn(sim, b, g) && (sim.t - t0 > 5 || Math.hypot(w.x - c.x, w.z - GATE_Z) < 1.4)), c = LIFTS[i], t0 = sim.t; let near = -9, turn = false;
    // While one gets in, the next few come up to the gate behind them, unless somebody is still getting out.
    for (const end = sim.t + 45; sim.t < end && !(turn = now()); ) {
      if (sim.t - near > 1.5 && !g.out.size && steady(sim, i, f) && Math.hypot(w.x - c.x, w.z - GATE_Z) > 1.15) { const s = sim.freeSpot(f, c.x + (w.x < c.x ? -0.2 : 0.2), GATE_Z + 0.98, w.r, { but: b, within: 0.9, ok: (x, z) => z > GATE_Z + 0.9 }); if (s && Math.hypot(s.x - w.x, s.z - w.z) > 0.3) yield* go(sim, b, { floor: f, ...s }, { turn: false, within: 0.15, patience: 2.5, done: now, ask: true }); near = sim.t; }
      yield;
    }
    if (!turn || gone() || late()) return false;
    g.token = b; g.since = sim.t;
    const E = { x: LIFTS[i].x + doorOut(space).x, z: GATE_Z + 0.44, floor: f };
    const lined = () => w.z < GATE_Z + 0.62 && Math.abs(w.x - E.x) < 0.3 && space.exact(w.x - space.ox, w.z - space.oz) > w.r + 0.004;
    if (!lined()) yield* go(sim, b, E, { turn: false, within: 0.07, patience: 2.6 * quick, done: lined, ask: true, there: true });
    if (!lined()) return false;
    if (space.exact(w.x - space.ox, w.z - space.oz) < w.r + 0.002 || gone()) return false;
    let at = null;
    for (const end = sim.t + 2.5; sim.t < end && !at?.path; ) { at = findPlace(sim, i, b, Math.abs(call.to - f)); if (!at) break; if (at.shift) { shuffle(sim, i, at.shift, b); yield* seconds(sim, 0.35); } }
    if (!at?.path || !L.room(i, b)) { if (inCar(sim, i).length) L.cars[i].packed = true; return false; }   // one who cannot fit is the sign for everybody
    // Over the sill. From here on b belongs to the car.
    if (w.space !== sim.floors[f]) throw new Error(`${b.id} boards from ${w.space.id} floor ${b.floor}`);
    w.busy = true; w.space = space; w.x -= space.ox; w.z -= space.oz; w.anchor = { x: w.x, z: w.z };
    w.ride = { i, place: at.place, from: f, to: call.to, since: sim.t, leaving: false };
    const slot = L.enter(i, b);
    if (!slot) { yield* stepOut(sim, b, i); return false; }
    sim.bus.emit('board', { i, body: b });
    if (!(yield* inside(sim, b, at.place, 7 * quick))) { yield* stepOut(sim, b, i); return false; }
    done = true; return true;
  } finally { w.busy = false; g.in.delete(b); if (g.token === b) g.token = null; hold(); if (!done && w.ride && w.space !== space) w.ride = null; }
}
/** Walks to a place in the car. The gate is free for the next as soon as we are past it. */
function* inside(sim, b, p, most) {
  const w = b.w, i = w.ride.i, g = sim.gates[i], space = sim.cars[i], end = sim.t + most; let try_ = 0;
  const way = () => findPath(space, w.r, w, p, { blocks: inCar(sim, i).filter((o) => o !== b).map((o) => ({ x: o.w.x, z: o.w.z, r: o.w.r, cost: Infinity })), pad: 0.004 }) ?? findPath(space, w.r, w, p);
  w.top = w.pace.walk * 0.8; setPath(b, way()); w.fresh = true;
  while (true) {
    const within = w.z < space.half - w.r + 0.001; if (sim.t > end) { if (within) break; setPath(b, null); return false; }
    if (!w.path) { if (within) break; yield* seconds(sim, 0.2); setPath(b, way()); continue; }
    if (g.token === b && w.z < space.half - 0.02) { g.token = null; g.in.delete(b); }
    if (w.left < 0.04) break;
    if (w.lag > 0.8) { try_++; w.lag = 0; if (w.z < space.half - w.r && try_ > 2) { const s = findPlace(sim, i, b, 2, w); if (s?.path) { w.ride.place = p = s.place; } } setPath(b, way()); }
    yield;
  }
  setPath(b, null); w.anchor = { x: p.x, z: p.z };
  w.face = ((w.phase * 7 % 5) - 2) * 0.09 - p.x * 0.25; return true;
}

/** Inside: turn round, press, ride, get out where we wanted. */
function* ride(sim, b, floor) {
  const w = b.w, L = sim.lifts, i = w.ride.i, car = L.cars[i], g = sim.gates[i], space = sim.cars[i];
  w.ride.to = floor; b.to = floor;
  yield* pressPanel(sim, b, floor); if (!w.ride) return false;
  let asked = sim.t, stare = sim.t + w.rng.range(1, 4);
  while (true) {
    if (car.floor === floor && steady(sim, i, floor)) break;
    // At somebody else's floor, in somebody's way.
    if (g.ask.has(b)) { if ((yield* makeRoom(sim, b, i)) !== 'in') return b.floor === floor && !w.ride; continue; }
    if (car.state === 'idle' && car.floor !== floor && sim.t - asked > 3 && !car.stops.has(floor)) { yield* pressPanel(sim, b, floor); asked = sim.t; }
    if (car.state === 'idle' && car.floor === floor && sim.t - asked > 1) { L.press(i, floor); asked = sim.t; }
    if (sim.t > stare) { stare = sim.t + w.rng.range(2.5, 6); const k = w.rng.next(); w.eyes = k < 0.45 ? [space.ox + 0.1, car.y + 2.2, GATE_Z] : null; }
    else if (w.eyes && !w.eyes.pos) w.eyes[1] = car.y + 2.2;
    if (car.state === 'moving' && car.target === floor && Math.abs(car.y - FLOOR_Y[floor]) < 1.6) w.eyes = null;
    yield;
  }
  w.eyes = null;
  const hold = L.hold(i, b); g.out.add(b); w.ride.leaving = true;
  try {
    if (!g.hand && w.z > 0) handOnGate(sim, b, i);
    // Whoever has a clear way goes. If nobody has, the ones in front who are staying step out for a moment.
    for (const end = sim.t + 60; sim.t < end; yield* seconds(sim, 0.08)) {
      if (g.token) continue;
      const { path, blockers } = wayOut(sim, i, b); if (path && !blockers.length) break;
      if (g.ask.size && sim.t - g.asked < 14) continue;
      if ([...g.out].some((o) => o !== b && o.w.ride?.i === i && o.w.z > w.z + 1e-4)) continue;
      const stay = blockers.filter((o) => !g.out.has(o) && !g.back.has(o)); g.ask.clear(); if (stay.length) { stay.forEach((o) => g.ask.add(o)); g.asked = sim.t; }
    }
    g.token = b; g.since = sim.t;
    yield* stepOut(sim, b, i);
    if (w.ride) return false;
    sim.bus.emit('alight', { i, body: b, floor });
  } finally { g.out.delete(b); g.ask.delete(b); if (g.token === b) g.token = null; hold(); }
  yield* shutBehind(sim, b, i, floor);
  return true;
}

/** From where we stand in the car to the landing. */
function* stepOut(sim, b, i) {
  const w = b.w, L = sim.lifts, space = sim.cars[i], g = sim.gates[i], w0 = w.busy; w.busy = true; let left = false;
  const way = () => wayOut(sim, i, b).path ?? findPath(space, w.r, w, doorOut(space));
  try {
    w.top = w.pace.walk * 0.85; setPath(b, way(), { stop: false }); w.fresh = true;
    while (true) {
      if (!left && w.z > space.half - 0.02) { left = true; L.leave(i, b); }
      if (g.token === b && w.z > space.half + SILL + 0.12) g.token = null;
      const x = w.x + space.ox, z = w.z + space.oz, F = sim.floors[b.floor];
      if (z > GATE_Z + w.r + 0.03 && F.exact(x, z) > w.r + 0.004) { w.space = F; w.x = x; w.z = z; w.ride = null; w.anchor = { x, z }; b.w.wx = x; b.w.wz = z; if (!left) L.leave(i, b); break; }
      if (w.lag > 0.8 || !w.path) { w.lag = 0; setPath(b, way(), { stop: false }); if (w.lag === 0) sim.excuse(b); }
      yield;
    }
  } finally { setPath(b, null); w.busy = w0; }
}

/** Steps out on to the landing so that others can get by, and back in again. */
function* makeRoom(sim, b, i) {
  const w = b.w, g = sim.gates[i], L = sim.lifts, f = b.floor, to = w.ride.to, hold = L.hold(i, b); g.back.add(b);
  try {
    for (const end = sim.t + 12; sim.t < end && (g.token || wayOut(sim, i, b).blockers.length); ) yield* seconds(sim, 0.08);      // those nearer the gate first
    g.token = b; g.since = sim.t;
    yield* stepOut(sim, b, i); if (g.token === b) g.token = null;
    const c = LIFTS[i], side = w.x < c.x + 0.05 ? -1 : 1, s = sim.freeSpot(f, c.x + side * (c.gateW / 2 + w.r + 0.22), GATE_Z + w.r + 0.2, w.r, { but: b, within: 1.4, ok: (x, z) => !inTheWay(x, z, w.r, 1) });
    if (s) yield* go(sim, b, { floor: f, ...s }, { turn: false, within: 0.1, patience: 5 });
    g.ask.delete(b);
    yield* until(sim, () => !g.out.size, 30);
    // And in again, ahead of everybody.
    const got = yield* board(sim, b, i, { floor: f, to, car: i });
    if (!got) { g.back.delete(b); hold(); yield* lift(sim, b, to); return 'other'; }
    L.press(i, to); return 'in';
  } finally { g.ask.delete(b); if (g.token === b) g.token = null; g.back.delete(b); hold(); }
}

/** One finger at a time on the panel. Those who cannot reach ask, and somebody does it for them. */
function* pressPanel(sim, b, floor) {
  const w = b.w, L = sim.lifts, i = w.ride.i, car = L.cars[i], space = sim.cars[i], P = L.cabPoints(i).panel; if (car.inside.has(floor)) return;
  yield* seconds(sim, w.rng.range(0.1, 0.4)); if (!w.ride) return;
  const far = (o) => Math.hypot(o.w.x - P[0], o.w.z - P[2]), list = inCar(sim, i).filter((o) => !o.w.path && !o.w.ride.leaving), who = far(b) < 0.95 ? b : list.sort((p, q) => far(p) - far(q))[0] ?? b, g = sim.gates[i];
  yield* until(sim, () => !g.finger || g.finger.w.ride?.i !== i, 4); g.finger = who;
  try {
    const at = [0, 0, 0], aim = () => { at[0] = space.ox + P[0]; at[1] = car.y + P[1] + 0.09 - floor * 0.028; at[2] = space.oz + P[2]; }; aim();
    if (who !== b) { w.eyes = who; gesture(sim, b, 'nod'); }
    if (far(who) < 1.15) { reach(who, at); const t = sim.t + 0.55; while (sim.t < t) { aim(); yield; } }
    L.press(i, floor);
    const t = sim.t + 0.18; while (sim.t < t) { aim(); yield; }
  } finally { letGo(who); if (g.finger === who) g.finger = null; w.eyes = null; }
}

/** A hand on the lattice while it folds or closes. The gate does its own work, the hand goes with it. */
export function handOnGate(sim, b, i) { const g = sim.gates[i]; if (g.hand || b.w.reaching?.on) return; g.hand = { b, inside: b.w.space.kind === 'car', f: b.floor, t: sim.t }; }
export function hands(sim) {
  for (const g of sim.gates) {
    const c = sim.lifts.cars[g.i];
    if (!g.hand) {
      if (c.state !== 'closing' || g.offered === c.opened) continue; g.offered = c.opened;
      let best = null, bd = 0.95; const p = sim.lifts.points(c.floor, g.i).gate;
      for (const b of sim.people) if (b.floor === c.floor && !b.w.fixed && !b.w.reaching && (b.w.space.kind === 'floor' || b.w.ride?.i === g.i)) { const d = Math.hypot(b.w.wx - p[0], b.w.wz - p[2]); if (d < bd) { bd = d; best = b; } }
      if (best) handOnGate(sim, best, g.i); continue;
    }
    const h = g.hand, w = h.b.w, inside = w.space.kind === 'car', p = inside ? null : sim.lifts.points(h.f, g.i).gate, q = inside ? sim.lifts.cabPoints(g.i).handle : null;
    const at = inside ? [sim.cars[g.i].ox + q[0], c.y + q[1], sim.cars[g.i].oz + q[2]] : p, far = Math.hypot(at[0] - w.wx, at[2] - w.wz);
    if (h.b.gone || far > 1.05 || c.state === 'open' || c.state === 'idle' || c.state === 'moving' || c.state === 'starting' || h.b.floor !== h.f || sim.t - h.t > 6) { if (w.reaching) w.reaching.on = false; g.hand = null; continue; }
    if (!w.reaching) reach(h.b, at); else { w.reaching.pos = at; w.reaching.on = true; }
  }
}

/** The last one out turns round and shuts it. Now and then somebody forgets. */
function* shutBehind(sim, b, i, floor) {
  const w = b.w, L = sim.lifts, g = sim.gates[i], car = L.cars[i], c = LIFTS[i];
  const last = !g.out.size && !g.in.size && !g.back.size && !inCar(sim, i).length && !L.calls.some((k) => k.here && k.car === i);
  const E = { x: c.x + (w.rng.chance(0.75) ? 1 : -1) * (c.gateW / 2 + 0.3), z: GATE_Z + 0.95, floor };
  if (!last) { const s = sim.freeSpot(floor, E.x, E.z + 0.2, w.r, { but: b, within: 1.2, ok: (x, z) => !inTheWay(x, z, w.r, 0.9) }); if (s) yield* go(sim, b, { floor, ...s }, { turn: false, within: 0.35, patience: 4 }); return; }
  const forget = sim.forget === b.id || sim.forget === true || w.rng.chance(0.03);
  const hold = L.hold(i, b); if (sim.forget === b.id || sim.forget === true) sim.forget = false;
  if (forget) { sim.leftOpen(i, floor, hold); return; }
  try {
    const s = sim.freeSpot(floor, c.x + c.gateW / 2 + 0.2, GATE_Z + w.r + 0.22, w.r, { but: b, within: 0.5 });
    if (s) { yield* go(sim, b, { floor, ...s }, { turn: false, within: 0.12, patience: 3 }); yield* face(sim, b, bearing(b, { x: c.x, z: GATE_Z })); }
    handOnGate(sim, b, i); yield* until(sim, () => b.reach?.w > 0.8, 0.7);
  } finally { hold(); }
  yield* until(sim, () => car.state !== 'open' && car.state !== 'opening' || g.in.size, 1.6);
  if (car.state === 'closing') yield* until(sim, () => L.landingGate(floor, i) < 0.05 || car.state !== 'closing', 2.5);
}
