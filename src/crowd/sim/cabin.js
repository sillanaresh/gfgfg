// Standing room inside a lift, and how people make way for each other in it.
import { LIFTS } from '../../layout.js';
import { findPath } from './path.js';

// Places that are far enough apart for the broadest people we have, back row first. Middle of the car floor is zero, the gate is at +z.
export const PLACES = [
  [[-0.69, -0.49], [0.69, -0.49], [0, -0.49], [-0.345, -0.1], [0.345, -0.1], [-0.69, 0.29], [0.69, 0.29], [0, 0.29]],
  [[-0.54, -0.44], [0.54, -0.44], [0, -0.44], [-0.27, 0.005], [0.27, 0.005], [0.54, 0.43]],
  [[-0.39, -0.39], [0.39, -0.39], [-0.39, 0.37], [0.39, 0.37]],
].map((l) => l.map(([x, z], k) => ({ x, z, k })));

export const inCar = (sim, i) => sim.people.filter((b) => b.w.ride?.i === i && b.w.space === sim.cars[i]);
const blocks = (sim, i, but, gone = []) => inCar(sim, i).filter((o) => o !== but && !gone.includes(o)).map((o) => ({ x: o.w.anchor && !o.w.path ? o.w.anchor.x : o.w.goal?.x ?? o.w.x, z: o.w.anchor && !o.w.path ? o.w.anchor.z : o.w.goal?.z ?? o.w.z, r: o.w.r, cost: Infinity }));
export const doorIn = (space) => ({ x: (space.gate[0] + space.gate[1]) / 2, z: space.half + 0.12 });
export const doorOut = (space) => ({ x: (space.gate[0] + space.gate[1]) / 2, z: space.half + 0.12 + 0.48 });
const route = (sim, i, b, from, to, gone) => findPath(sim.cars[i], b.w.r, from, to, { blocks: blocks(sim, i, b, gone), pad: 0.004 });

/** Which place is whose. People keep a place by standing on it. */
function takenPlaces(sim, i, but) { const out = new Set(); for (const o of inCar(sim, i)) if (o !== but && o.w.ride.place) out.add(o.w.ride.place.k); return out; }

/** Somewhere to stand for b, just coming in: { place, path } or { shift } if the others must move up first, or null. */
export function findPlace(sim, i, b, floors, from = doorIn(sim.cars[i])) {
  const taken = takenPlaces(sim, i, b), free = PLACES[i].filter((p) => !taken.has(p.k)); if (!free.length) return null;
  // Going far: to the back. Getting out next: near the gate. A small car is filled from the back whatever happens.
  const depth = Math.min(1, floors / 4), n = taken.size, tight = n >= PLACES[i].length - 3;
  const score = (p) => (tight ? p.z : Math.abs((p.z + 0.5) - (1 - depth) * 0.75)) + (Math.abs(p.x) < 0.1 && p.z > 0 ? 0.6 : 0) - Math.min(...inCar(sim, i).filter((o) => o !== b).map((o) => Math.hypot(o.w.x - p.x, o.w.z - p.z)), 0.9) * 0.25;
  for (const p of [...free].sort((a, c) => score(a) - score(c))) { const path = route(sim, i, b, from, p); if (path) return { place: p, path }; }
  return { shift: free[0] };
}

/** "Move down inside, please": one person nearer the gate goes into the gap. True if somebody could. */
export function shuffle(sim, i, gap, but) {
  const list = inCar(sim, i).filter((o) => o !== but && !o.w.path && o.w.ride.place && o.w.ride.place.z > gap.z - 0.05 && !o.w.ride.leaving).sort((a, b) => Math.hypot(a.w.x - gap.x, a.w.z - gap.z) - Math.hypot(b.w.x - gap.x, b.w.z - gap.z));
  for (const o of list) { const path = route(sim, i, o, o.w, gap); if (path) { o.w.ride.place = gap; sim.sidle(o, path); return true; } }
  return false;
}

/** The way out for b, or the people who have to step out first so that there is one. */
export function wayOut(sim, i, b) {
  const space = sim.cars[i], out = doorOut(space), gone = [];
  let path = route(sim, i, b, b.w, out, gone); if (path) return { path, blockers: gone };
  const others = inCar(sim, i).filter((o) => o !== b).sort((p, q) => q.w.z - Math.abs(q.w.x) * 0.3 - (p.w.z - Math.abs(p.w.x) * 0.3));
  for (const o of others) { gone.push(o); path = route(sim, i, b, b.w, out, gone); if (path) return { path, blockers: gone }; }
  return { path: null, blockers: gone };
}
export const gateX = (i) => LIFTS[i].x;
