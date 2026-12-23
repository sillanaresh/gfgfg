// The flat doors. A leaf is as solid as a wall: it swings only where nobody is standing, and somebody has to open it.
// Measurements of the leaf are the building's (src/building/doors.js): hinged at the back jamb, opening into the flat.
import { FLOORS, DOORS } from '../../layout.js';
import { solid, away } from './space.js';

const LONG = 0.88, THICK = 0.042, SWING = 1.62, ALWAYS = new Set(['0west', '0east', '1east', '1west']);   // cafe, shop, clinic and studio stand open in the day
export const OPEN = 0.95;
const pose = (d, open) => { const a = -Math.PI / 2 + d.way * open * SWING, hx = d.x + d.way * 0.02, hz = DOORS[d.side].z0 + 0.036; return { x: hx + Math.cos(a) * LONG / 2, z: hz - Math.sin(a) * LONG / 2, ry: a }; };
const leaf = (d, open) => solid({ id: `door-${d.side}`, ...pose(d, open), w: LONG, d: THICK, y0: 0, y1: 2.08, mat: 'wood' });

/** Where a leaf stands when it is open, for the maps people plan with. */
export const leavesOpen = () => ['west', 'east'].map((side) => ({ ...leaf({ side, way: side === 'west' ? -1 : 1, x: DOORS[side].x }, 1), id: `leaf-${side}`, plan: true }));

export function makeDoors(spaces) {
  const out = [];
  for (let f = 0; f < FLOORS; f++) for (const side of ['west', 'east']) {
    const D = DOORS[side], d = { f, side, way: side === 'west' ? -1 : 1, x: D.x, z: (D.z0 + D.z1) / 2, half: (D.z1 - D.z0) / 2, dir: 0, users: new Set(), stays: ALWAYS.has(f + side), open: 0, v: 0, want: 0, idle: 0, by: null };
    d.open = d.want = d.stays ? 1 : 0; d.leaf = leaf(d, d.open); spaces[f].moving.push(d.leaf); out.push(d);
  }
  return out;
}
/** Is (x, z) where the leaf has to swing? */
export function inSwing(d, x, z, r) { return !d.stays && (x - d.x) * d.way > -0.05 && Math.hypot(x - d.x, z - DOORS[d.side].z0) < LONG + r + 0.05; }
/** Where to stand to work the handle: in front of it from outside, clear of the swing from inside. */
export function atHandle(d, w) {
  if ((w.x - d.x) * d.way < 0) return { x: d.x - d.way * (w.r + 0.2), z: d.z + 0.1 };
  const D = DOORS[d.side], z = Math.min(D.z1 + w.r + 0.05, -w.r - 0.03), R = LONG + w.r + 0.07, dz = z - D.z0 - 0.036;
  return { x: d.x + d.way * (0.02 + Math.max(w.r + 0.18, Math.sqrt(Math.max(0, R * R - dz * dz)))), z };
}
export function handle(d, FLOOR_Y, inside) { const p = pose(d, d.open), k = LONG / 2 - 0.07; return [p.x + Math.cos(p.ry) * k + (inside ? d.way : -d.way) * 0.04, FLOOR_Y[d.f] + 1.02, p.z - Math.sin(p.ry) * k]; }

export function stepDoors(sim, dt) {
  for (const d of sim.doorways) {
    if (!d.users.size && !d.stays) { d.idle += dt; if (d.idle > 1.1 && d.want) d.want = 0; } else d.idle = 0;
    const off = d.want - d.open; if (Math.abs(off) < 1e-4 && Math.abs(d.v) < 1e-3) { d.v = 0; continue; }
    d.v += Math.max(-4 * dt, Math.min(4 * dt, Math.sign(off) * Math.min(1.25, Math.sqrt(Math.abs(off) * 4) + 0.02) - d.v));
    let next = Math.max(0, Math.min(1, d.open + d.v * dt)); if ((d.want - next) * off <= 0) next = d.want;
    // Never into anybody. The door waits, and so does the hand.
    const p = pose(d, next), was = { ...d.leaf }; Object.assign(d.leaf, solid({ ...p, id: was.id, w: LONG, d: THICK, y0: 0, y1: 2.08, mat: 'wood' }));
    if (sim.people.some((b) => b.floor === d.f && b.w.space.kind === 'floor' && away(d.leaf, b.w.x, b.w.z).d < b.w.r + 0.006 && !(away(was, b.w.x, b.w.z).d < away(d.leaf, b.w.x, b.w.z).d))) { Object.assign(d.leaf, was); d.v = 0; continue; }
    d.open = next; sim.onDoor?.(d);
  }
}
