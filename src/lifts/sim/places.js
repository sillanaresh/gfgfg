// Where bodies stand in each cabin. Measured from the middle of the cabin floor: x to the right, z towards the gate.
// ry 0 faces the gate. The first to get in go to the back and the corners, the last stand at the gate.
const at = (x, z, ry = 0) => ({ x, z, ry });
export const SLOTS = [
  [at(-0.62, -0.38, 0.12), at(0.6, -0.4, -0.18), at(-0.2, -0.44, 0.05), at(0.22, -0.42, -0.06), at(-0.66, 0.12, 0.35), at(-0.22, 0.08, -0.08), at(0.24, 0.1, 0.1), at(0.64, 0.02, -0.5)],
  [at(-0.48, -0.36, 0.15), at(0.48, -0.36, -0.2), at(0, -0.42, 0.04), at(-0.5, 0.14, 0.4), at(0.02, 0.1, -0.1), at(0.5, 0.08, -0.45)],
  [at(-0.34, -0.32, 0.12), at(0.34, -0.34, -0.15), at(-0.32, 0.2, 0.3), at(0.3, 0.16, -0.35)],
].map((l) => l.map((s, k) => ({ ...s, k })));

import { LIFTS, FLOOR_Y, FLOORS, CAB_FRONT_Z, GATE_Z } from '../../layout.js';
// Every gate folds to the left and latches on the right; the bell plate and the panel inside are on the latch side.
export const LATCH = 1;
export const HANDLE_Y = 1.06;
const MID = LIFTS.map((L) => CAB_FRONT_Z - L.cab.d / 2);
export const cabCentreZ = (i) => MID[i];
export const PLATE = LIFTS.map((L) => ({ x: L.x + (L.gateW + L.shaftW) / 4 + 0.012, y: 1.24, z: GATE_Z + 0.047 }));   // middle of each bell plate, above the floor
export const PUSH = [0.052, -0.006, -0.07];   // up, down, alarm: heights on the plate
const QUEUE = [[0.32, 0.62], [-0.38, 0.74], [0.78, 0.95], [-0.86, 1.02], [0.06, 1.28], [0.62, 1.55], [-0.5, 1.62], [1.05, 1.72]];

/** World positions on a landing. `open` is how far that gate is folded, so a hand can stay on the handle while it moves. */
export function landingPoints(floor, i, open = 0) {
  const L = LIFTS[i], y = FLOOR_Y[floor], P = PLATE[i], z = GATE_Z + 0.075, up = [P.x, y + P.y + PUSH[0], z], down = [P.x, y + P.y + PUSH[1], z];
  return {
    bell: floor === FLOORS - 1 ? down : up, up, down, alarm: [P.x, y + P.y + PUSH[2], z],
    gate: [L.x + LATCH * (L.gateW / 2 - 0.05 - open * L.gateW * 0.86), y + HANDLE_Y, GATE_Z + 0.04],
    queue: QUEUE.map(([x, d]) => [L.x + x * (L.gateW / 1.1), y, GATE_Z + d]), door: { x0: L.x - L.gateW / 2, x1: L.x + L.gateW / 2 },
  };
}
/** Positions inside the cabin, from the middle of its floor. */
export function cabinPoints(i, open = 0) {
  const L = LIFTS[i], { w, d } = L.cab, side = (w / 2 - 0.04 + L.gateW / 2) / 2;
  return {
    panel: [side, 1.28, d / 2 - 0.115], handle: [L.gateW / 2 - 0.05 - open * L.gateW * 0.86, HANDLE_Y, d / 2 - 0.09], mirror: [[0, 1.5, -d / 2 + 0.05], [0.0, 1.5, -d / 2 + 0.05], [-0.3, 1.45, -d / 2 + 0.04]][i],
    driver: { x: side - 0.24, z: d / 2 - 0.48, ry: 0.45 }, seat: i === 0 ? { x: -0.62, z: -0.2, ry: Math.PI / 2, y: 0.46 } : null,
  };
}
/** The cages, as things nobody can walk through. Same shape as the building's `solids`. */
export const SOLIDS = Array.from({ length: FLOORS }, (_, f) => {
  const edges = [-4.6, ...LIFTS.flatMap((L) => [L.x - L.gateW / 2, L.x + L.gateW / 2]), 4.0], list = [];
  for (let k = 0; k < edges.length; k += 2) list.push({ id: `cage${f}${'abcd'[k / 2]}`, shape: 'box', x: (edges[k] + edges[k + 1]) / 2, z: GATE_Z, w: edges[k + 1] - edges[k], d: 0.1, ry: 0, y0: 0, y1: 2.6, mat: 'iron' });
  return list;
});
