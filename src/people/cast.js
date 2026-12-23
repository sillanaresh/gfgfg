// Everybody in the building. Metres, kilograms, metres per second. No imports, so tests and workers can read it.
//   height   crown of the head, standing the way they really stand
//   radius   half the shoulder width plus arms: keep this far from walls and each other
//   speed    their own walking pace; `hurry` and `run` are the other gaits, `slow` is 0.6 of speed
//   hip      height of the seat that suits their legs. Any seat within 12 cm of it looks right
//   seatBack how far the hips go behind the point where they stood before sitting
//   carry    what they normally have with them, side says which hand
//   prefers  which item `carry` takes when the crowd does not say
const P = (name, age, height, radius, kg, speed, hurry, run, hip, more = {}) => ({ name, age, height, radius, kg, speed, hurry, run, hip, seatBack: 0.42, extra: false, carry: null, side: 'R', ...more });
const X = (role, age, height, radius, kg, speed, more = {}) => P(role, age, height, radius, kg, speed, speed * 1.35, 2.9, +(height * 0.262).toFixed(3), { extra: true, ...more });

export const cast = {
  // The named ones.
  kittu:      P('Kittu',            19, 1.67, 0.22, 52, 1.35, 1.80, 3.2, 0.44),
  apparao:    P('Appa Rao',         68, 1.66, 0.26, 66, 0.55, 0.70, 0.9, 0.43, { carry: 'stick', side: 'R' }),
  daruwalla:  P('Mr. Daruwalla',    71, 1.71, 0.24, 63, 0.85, 1.10, 1.6, 0.45, { carry: 'stopwatch', side: 'R' }),
  meher:      P('Meher',             8, 1.22, 0.17, 23, 1.25, 1.90, 2.8, 0.32, { seatBack: 0.32, carry: 'satchel' }),
  kulkarni:   P('Dr. Kulkarni',     44, 1.60, 0.23, 58, 1.55, 1.90, 2.9, 0.42, { carry: 'doctorbag', side: 'L' }),
  philomena:  P("Philomena D'Souza", 63, 1.58, 0.25, 67, 0.95, 1.25, 1.9, 0.41),
  pandurang:  P('Pandurang',        38, 1.64, 0.24, 59, 1.50, 1.95, 2.6, 0.43, { carry: 'tiffins' }),
  fonseca:    P('Mr. Fonseca',      35, 1.77, 0.25, 79, 1.15, 1.55, 3.0, 0.46, { carry: 'briefcase', side: 'L' }),
  revathi:    P('Revathi',          24, 1.61, 0.22, 53, 1.15, 1.55, 2.6, 0.42),
  bride:      P('Revathi',          24, 1.61, 0.25, 56, 0.70, 0.95, 1.4, 0.42),            // the same Revathi on Sunday
  pestonji:   P('Mrs. Pestonji',    80, 1.47, 0.26, 47, 0.32, 0.38, 0.5, 0.40, { carry: 'frame' }),

  // Extras. `seed` on the Body chooses clothes colours, skin and hair, so ten clerks are ten people.
  clerk:      X('Office man',       31, 1.68, 0.23, 62, 1.35, { prefers: 'lunchbag' }),      // half-sleeve shirt, terry-cotton trousers
  officer:    X('Senior clerk',     54, 1.66, 0.26, 76, 1.05, { prefers: 'umbrella' }),      // paunch, bush shirt, spectacles
  nurse:      X('Nurse',            27, 1.57, 0.22, 52, 1.40),                               // white sari, cap
  student:    X('College boy',      20, 1.73, 0.23, 60, 1.30, { prefers: 'books' }),         // checked shirt, flared trousers, too much hair
  collegegirl: X('College girl',    19, 1.58, 0.21, 49, 1.25, { prefers: 'books' }),         // kurta and churidar, dupatta, one plait
  porter:     X('Porter',           42, 1.62, 0.25, 63, 1.05, { prefers: 'parcels' }),       // vest, turban cloth, dhoti to the knee
  porter2:    X('Porter',           29, 1.70, 0.25, 68, 1.05, { prefers: 'parcels' }),
  cook:       X('Cook',             47, 1.60, 0.25, 70, 1.00, { prefers: 'bag' }),           // vest, checked lungi, towel on the shoulder
  shopboy:    X('Saree-shop boy',   17, 1.63, 0.21, 50, 1.45, { prefers: 'parcels' }),       // white shirt, narrow trousers
  aunty:      X('Neighbour',        51, 1.54, 0.26, 69, 0.90, { prefers: 'bag' }),           // cotton sari
  guestf:     X('Wedding guest',    38, 1.57, 0.24, 60, 0.90),                               // silk sari
  guestm:     X('Wedding guest',    46, 1.69, 0.26, 77, 0.95),                               // silk kurta, veshti or trousers
};

/** Things a Body can carry. `where` is where it ends up: a hand, both hands, the head, or the back. */
export const items = {
  trunk: { where: 'R', kg: 9 }, tiffins: { where: 'head', kg: 38 }, doctorbag: { where: 'L', kg: 4 }, umbrella: { where: 'R', kg: 0.6 }, parcels: { where: 'both', kg: 5 },
  stick: { where: 'R', kg: 0.4 }, frame: { where: 'both', kg: 3 }, briefcase: { where: 'L', kg: 4 }, notebook: { where: 'L', kg: 0.2 }, stopwatch: { where: 'R', kg: 0.1 },
  satchel: { where: 'back', kg: 2 }, handbag: { where: 'L', kg: 1 }, lunchbag: { where: 'L', kg: 1 }, books: { where: 'L', kg: 1.5 }, bag: { where: 'L', kg: 3 },
};

/** Upper-body gestures, seconds each. Any of them works standing, sitting or walking. `{ loop: true }` ones run until cleared. */
export const gestures = {
  talk: { dur: 3, loop: true }, wave: { dur: 2.2 }, point: { dur: 1.8 }, nod: { dur: 1.2 }, no: { dur: 1.5 }, shrug: { dur: 1.6 }, laugh: { dur: 2.6 }, namaste: { dur: 2.2 },
  watch: { dur: 2.6 }, offer: { dur: 2.4 }, think: { dur: 3.2 }, wipe: { dur: 2.4 }, conduct: { dur: 3.2, loop: true }, write: { dur: 3, loop: true }, count: { dur: 2.8 },
  crossarms: { dur: 4, loop: true }, lean: { dur: 4, loop: true }, press: { dur: 1.1 }, pull: { dur: 1.4 }, clap: { dur: 2.4, loop: true }, dance: { dur: 8, loop: true }, sleep: { dur: 6, loop: true }, tuck: { dur: 2.4 }, lookup: { dur: 2.2 },
};
export const HEROES = Object.keys(cast).filter((k) => !cast[k].extra);
export const EXTRAS = Object.keys(cast).filter((k) => cast[k].extra);
