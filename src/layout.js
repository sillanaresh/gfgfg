// The building in numbers. Metres, Y up. The cut face of the section is z = 0,
// rooms run back to negative z, the road and the sea are at positive z.
export const FLOORS = 8;
export const LABELS = ['G', '1', '2', '3', '4', '5', '6', 'T'];
export const FLOOR_Y = [0, 4.2, 7.6, 11.0, 14.4, 17.8, 21.2, 24.6];
export const HEAD_Y = 28.6;          // floor of the machine room above the lifts
export const SLAB = 0.3;             // floor thickness; a ceiling is FLOOR_Y[f+1] - SLAB
export const PIT_Y = -1.5;
export const heightOf = (f) => (FLOOR_Y[f + 1] ?? HEAD_Y) - FLOOR_Y[f];

// Bays, left to right.
export const BAY = {
  west: { x0: -11.6, x1: -4.6, z0: -6.2, z1: 0 },
  landing: { x0: -4.6, x1: 4.0, z0: -4.2, z1: 0 },
  shafts: { x0: -4.6, x1: 4.0, z0: -6.2, z1: -4.2 },
  stair: { x0: 4.0, x1: 6.8, z0: -6.2, z1: 0 },
  east: { x0: 6.8, x1: 13.8, z0: -6.2, z1: 0 },
};
export const CENTRE_X = 1.1;

// Lift cages stand against the back wall of the landing. Gates are in the plane z = GATE_Z.
export const GATE_Z = -4.2;
export const LIFTS = [
  { id: 'rani', name: 'Rani', x: -2.9, shaftW: 2.2, gateW: 1.3, cab: { w: 1.9, d: 1.5, h: 2.35 }, holds: 8, colour: '#a8382f' },
  { id: 'moti', name: 'Moti', x: -0.4, shaftW: 1.9, gateW: 1.1, cab: { w: 1.6, d: 1.4, h: 2.3 }, holds: 6, colour: '#efe3c4' },
  { id: 'bijli', name: 'Bijli', x: 1.9, shaftW: 1.6, gateW: 0.9, cab: { w: 1.3, d: 1.3, h: 2.25 }, holds: 4, colour: '#e8912d' },
];
export const SHAFT_Z0 = -5.95;       // back of the cages
export const CAB_FRONT_Z = -4.32;    // front edge of every car floor (the sill gap is real: 12 cm less the landing sill)
export const GATE_H = 2.1;

// Flat doors open off the landing (west) and off the level strip in front of the stairs (east).
export const DOORS = {
  west: { x: -4.6, z0: -2.35, z1: -1.4, h: 2.1 },
  east: { x: 6.8, z0: -1.4, z1: -0.45, h: 2.1 },
};
// Dog-leg stairs: up the left flight away from us, turn, back on the right flight.
// The strip from z = 0 to zFront is level floor on every storey.
export const STAIR = { left: [4.1, 5.3], right: [5.5, 6.7], zFront: -1.6, zTurn: -4.95 };
// Street door into the lobby: three steps down to the pavement, in front of the cut face.
export const ENTRANCE = { x: -0.3, w: 2.2, h: 2.6, z0: 0, z1: 0.9, steps: 3 };

export const STREET = { pavementY: -0.45, kerbZ: 5.0, roadZ: [5.0, 17.0], seaWallZ: 22.0 };
export const floorAt = (y) => { let f = 0; while (f < FLOORS - 1 && y >= FLOOR_Y[f + 1] - 0.6) f++; return f; };
