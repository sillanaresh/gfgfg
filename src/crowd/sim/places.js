// Where people belong. A place is written "5w": the storey, then w or e for the flats, l for the landing. "out" is off along the pavement.
import { DOORS, BAY } from '../../layout.js';
import { findPath } from './path.js';
import { PAVEMENT, onStairs } from './space.js';

const BOX = {
  w: { x0: BAY.west.x0 + 0.4, x1: DOORS.west.x - 0.75, z0: -5.8, z1: -0.45 },
  e: { x0: DOORS.east.x + 0.75, x1: BAY.east.x1 - 0.4, z0: -5.8, z1: -0.45 },
  l: { x0: -3.9, x1: 3.7, z0: -3.2, z1: -0.5 },
};
export const parse = (code) => ({ floor: +code[0], side: code[1] });
export const inPlace = (b, code) => { if (code === 'out' || b.w.space.kind !== 'floor') return false; const { floor, side } = parse(code), q = BOX[side]; return b.floor === floor && b.w.x > q.x0 - 0.4 && b.w.x < q.x1 + 0.4 && b.w.z > -6.2 && b.w.z < 0; };
export const inside = (code) => { const { floor, side } = parse(code), q = BOX[side]; return { floor, x: side === 'w' ? q.x1 : side === 'e' ? q.x0 : 0, z: side === 'l' ? -1.6 : -1.1 }; };
export const streetEnd = (rng, side = rng.chance(0.5) ? 1 : -1) => ({ floor: 0, x: side > 0 ? PAVEMENT.x1 - 0.7 : PAVEMENT.x0 + 0.7, z: rng.range(1.9, 4.2), out: true });

/** Marks of the room team in a place, that nobody has. */
export function marksIn(sim, b, code, kinds) {
  const { floor, side } = parse(code), q = BOX[side];
  return sim.marks[floor].filter((m) => kinds.includes(m.kind) && m.x > q.x0 - 0.35 && m.x < q.x1 + 0.35 && (!m.takenBy || m.takenBy.gone || m.takenBy === b) && !sim.people.some((o) => o !== b && o.floor === floor && Math.hypot(o.w.wx - m.x, o.w.wz - m.z) < 0.5) && !sim.claims.some((c) => c.b !== b && c.floor === floor && Math.hypot(c.x - m.x, c.z - m.z) < 0.5));
}
/** Somewhere to stand in a place, that can be walked to. Never in the doorway. */
export function spotIn(sim, b, code, rng) {
  const { floor, side } = parse(code), q = BOX[side], door = inside(code), space = sim.floors[floor];
  for (let n = 0; n < 60; n++) {
    const x = rng.range(q.x0, q.x1), z = rng.range(q.z0, q.z1);
    if (Math.hypot(x - door.x, z - door.z) < 0.9 || onStairs(floor, x, z) || !sim.isFree(floor, x, z, b.w.r, { but: b, room: 0.12 })) continue;
    if (findPath(space, b.w.r, door, { x, z })) return { floor, x, z, ry: rng.range(-1.1, 1.1) };
  }
  const p = sim.freeSpot(floor, door.x, door.z, b.w.r, { but: b, within: 3 }); return p && { floor, ...p };
}
export const length = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return L; };
/** The point `back` metres before the end of a path. */
export function before(p, back) { for (let i = p.length - 1; i > 0; i--) { const d = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); if (back <= d && d > 0) return { x: p[i].x + (p[i - 1].x - p[i].x) * back / d, z: p[i].z + (p[i - 1].z - p[i].z) * back / d, ry: Math.atan2(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z) }; back -= d; } return { x: p[0].x, z: p[0].z }; }
