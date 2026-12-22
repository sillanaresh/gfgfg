// Shared measurements. One unit is one metre.
export const FLOORS = 20;
export const LOBBY = 10;
export const H = 4.2; // floor to floor height
export const CEIL = 3.72; // clear ceiling height
export const CAR_X = [-4.9, -2.45, 2.45, 4.9];
export const CAR_NAMES = ['A', 'B', 'C', 'D'];
export const CAPACITY = 8;
export const CAB = { w: 1.86, d: 1.8, h: 2.55, z: -1.42 };
export const DOOR_W = 1.24;
export const DOOR_H = 2.28;
export const ROOM = { x0: -12, x1: 12, z0: 0, z1: 10 };
export const PANEL = { x: 0, z: 0.62 };

export const floorY = (f) => (f - 1) * H;

// Where people stand inside a cab, relative to the cab centre.
export const SLOTS = [
  [-0.58, -0.5], [0.58, -0.5], [0, -0.55], [-0.6, 0.08],
  [0.6, 0.08], [0, 0.05], [-0.56, 0.58], [0.56, 0.58],
];

export const FLOOR_INFO = [
  null,
  { name: 'Street Entrance', line: 'Taxis, luggage and the smell of fresh flowers' },
  { name: 'Post Room', line: 'Every parcel in the building passes through here' },
  { name: 'Library', line: 'Nine thousand books. Please whisper' },
  { name: 'Trattoria', line: 'The oven has been burning since 1962' },
  { name: 'Arcade', line: 'Insert coin to continue' },
  { name: 'Aquarium', line: 'Eighty tonnes of water, one floor above the arcade' },
  { name: 'Greenhouse', line: 'It is always the rainy season in here' },
  { name: 'Swimming Pool', line: 'No running. No diving. Some diving' },
  { name: 'Music Hall', line: 'The piano plays itself after dark' },
  { name: 'Sky Lobby', line: 'Halfway up, and the best place to wait' },
  { name: 'The Office', line: 'This meeting could have been a lift ride' },
  { name: 'Gallery', line: 'Please do not touch. Yes, that one too' },
  { name: 'Thirteen', line: 'Most buildings skip this floor. Now you know why' },
  { name: 'Guest Suite', line: 'Fresh sheets and a do not disturb sign' },
  { name: 'Planetarium', line: 'The whole solar system in one room' },
  { name: 'Winter Floor', line: 'The heating has not worked since 1987' },
  { name: 'Zen Garden', line: 'Someone rakes the sand every morning' },
  { name: 'Cinema', line: 'Tonight: a film about a lift' },
  { name: 'Control Room', line: 'Where the lifts are watched, live' },
  { name: 'Rooftop Bar', line: 'Last stop. Look up' },
];
