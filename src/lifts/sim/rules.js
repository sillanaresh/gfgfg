// The notebook. Each page looks at the three lifts in its own way and writes one small note beside each.
// look(bank, call) → [{ i, value, note, parts, … }], and the lift is always the one with the least `value`
// (the most, for the pages marked `most`). There is no second, hidden reason.
import { FLOORS, LABELS, FLOOR_Y } from '../../layout.js';
import { SPEC } from './spec.js';
import { sweep, closest } from './order.js';
import { forecast, sum } from './predict.js';

const TOP = FLOORS - 1;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const full = (car) => car.load >= SPEC[car.i].holds;
const seconds = (bank, call, extra = () => ({})) => bank.cars.map((car) => {
  const f = forecast(bank, car, call), s = sum(f.parts);
  return { i: car.i, value: s.total, exact: f.t, note: s.note, parts: s.parts, path: f.path, ...extra(car, f, s) };
});
const bus = (car, opts) => { const { bank } = car; return sweep(bank.jobs(car), car.floor, car.dir, { can: bank.reach(car), ...opts }); };
const busLook = (ends) => (bank, call) => bank.cars.map((car) => {
  const f = forecast(bank, car, call, { ends }), idle = car.dir === 0 && !car.stops.size, parts = [{ what: 'floors', value: f.floors }];
  if (idle && f.floors) parts.push({ what: 'has to start', value: 0.5 });
  if (f.parts.full) parts.push({ what: 'full', value: 20 });
  const end = f.path.length > 1 && f.turns ? f.path[0] : null;
  const note = f.parts.full ? 'full' : f.floors === 0 && !f.turns ? 'here' : idle ? 'free' : f.turns === 0 ? 'on the way' : ends && end !== null ? `by way of ${LABELS[end]}` : 'after she turns';
  return { i: car.i, value: parts.reduce((n, p) => n + p.value, 0), note, parts, arrow: car.dir || Math.sign(call.floor - car.floor), turns: f.turns, path: f.path };
});

export const BANDS = [[1, 2], [3, 4], [5, 7]];
/** In a house where each lift has her own floors, the board in the lobby sends you to the right gate. */
const bandOf = (call) => { const f = call.floor === 0 ? call.to ?? 1 : call.floor; return BANDS.findIndex(([a, b]) => f >= a && f <= b); };
export const STOP_COST = 7;          // what one more stop costs everybody already inside, in seconds

const R = {
  hand: {
    name: 'By hand', day: 'Monday',
    page: 'You, a bell, and your own two eyes. Best rule there is, until ten past nine.',
    explain: 'No numbers. Whoever is standing there decides, one bell at a time.',
    hand: true, look: (bank) => bank.cars.map((c) => ({ i: c.i, value: null, note: '', parts: [] })), anyone: true,
  },
  nearest: {
    name: 'Nearest', day: 'Tuesday',
    page: 'Send whichever is closest. Everybody\'s first idea. It was mine.',
    explain: 'Counts the floors between the lift and the bell. Does not look which way she is going, or who is inside.',
    look: (bank, call) => bank.cars.map((c) => { const n = Math.abs(c.floor - call.floor); return { i: c.i, value: n, note: n ? plural(n, 'floor') : 'here', parts: [{ what: 'floors', value: n }] }; }),
    next: (bank, car) => { const old = bank.oldest(car), can = bank.reach(car); if (old && (!can || can(old.floor)) && old.floor !== car.floor) return { floor: old.floor, dir: Math.sign(old.floor - car.floor) }; return closest(bank.jobs(car), car.floor, car.dir, { can, y: car.y, yOf: (f) => FLOOR_Y[f] }); },
    anyone: true,
  },
  bus: {
    name: 'The bus', day: 'Wednesday', again: 1, margin: 2,
    page: 'The 123 does not turn round because you waved. It finishes the road, then it comes back, and it picks up everybody on the way.',
    explain: 'Counts the floors she still has to travel before she passes you going your way.',
    look: busLook(false),
  },
  zones: {
    name: 'Her own floors', day: 'Thursday', strict: true, bands: BANDS,
    page: 'Give each lift her floors and there is peace in the house. Until one of them falls sick.',
    explain: 'Looks at the floor and nothing else. Each lift answers for her own.',
    look: (bank, call) => { const z = bandOf(call); return bank.cars.map((c) => ({ i: c.i, value: c.i === z ? 0 : 1, note: c.i === z ? 'her floor' : 'not her floor', parts: [{ what: 'not her floor', value: c.i === z ? 0 : 1 }], band: BANDS[c.i] })); },
    park: (bank, car) => [0, 3, 6][car.i], parkAfter: 5,
  },
  tiffin: {
    name: 'The tiffin code', day: 'Friday', asks: 2.6, strict: true,
    page: 'Ask before, not after. People don\'t like being asked. They like being late even less.',
    explain: 'Asks where you are going first, then puts people for the same floor in the same lift. Adds up your wait and the stops you cause for everybody else.',
    look: (bank, call) => bank.cars.map((car) => {
      const f = forecast(bank, car, call), wait = Math.round(f.t), c = bank.shares(car, call);
      const parts = [{ what: 'wait', value: wait }, { what: 'new stops', value: Math.round(c.fresh * STOP_COST * (1 + 0.25 * Math.min(6, c.aboard))) }];
      if (c.over) parts.push({ what: 'no room', value: 40 });
      const note = c.over ? 'no room' : c.with ? `with ${plural(c.with, 'other')} for ${LABELS[call.to] ?? '?'}` : c.fresh === 0 ? 'no extra stop' : plural(c.fresh, 'extra stop');
      return { i: car.i, value: parts.reduce((n, p) => n + p.value, 0), exact: f.t, note, parts, shares: c.with };
    }),
  },
  soonest: {
    name: 'Soonest', day: 'Saturday', again: 0.75, margin: 2.5,
    page: 'Not the nearest. The soonest. Count the road, count the stops, count the gates, count who is slow. Mrs. Pestonji is eight seconds by herself.',
    explain: 'Runs each lift forward in the head: the road, the stops, the gates, the slow people. Takes the smallest sum, and thinks again when things change.',
    look: (bank, call) => seconds(bank, call),
  },

  // Crossed out.
  sweep: {
    name: 'Sweep', crossed: true, again: 1, margin: 2,
    page: 'To the very top and the very bottom, even with nobody there. I did this in 1938. I was young.',
    explain: 'Like the bus, but she never turns early.',
    look: busLook(true), next: (bank, car) => bus(car, { ends: true }),
  },
  turns: {
    name: 'Turn by turn', crossed: true,
    page: 'Fair to the lifts. The lifts do not care.',
    explain: 'The next lift in line goes, wherever she happens to be.',
    look: (bank) => bank.cars.map((c) => { const n = (c.i - bank.turn + 6) % 3; return { i: c.i, value: n, note: ['her turn', 'next', 'after that'][n], parts: [{ what: 'places in line', value: n }] }; }),
    took: (bank, i) => { bank.turn = (i + 1) % 3; },
  },
  save: {
    name: 'Save current', crossed: true,
    page: 'The society likes this one.',
    explain: 'Counts the extra metres, and the cost of waking a lift that is asleep. Waiting is free, for the society.',
    look: (bank, call) => bank.cars.map((car) => {
      const j = bank.jobs(car, { but: call, evenFull: true }), stops = [...j.inside, ...j.any, ...j.up, ...j.down], y = FLOOR_Y[call.floor];
      const ys = [car.y, ...stops.map((f) => FLOOR_Y[f])], lo = Math.min(...ys), hi = Math.max(...ys), asleep = !stops.length && car.state === 'idle';
      const extra = Math.round(Math.max(0, lo - y, y - hi) * (asleep ? 1 : 2)), parts = [{ what: 'metres', value: extra }];
      if (asleep) parts.push({ what: 'waking her', value: Math.round(4 + SPEC[car.i].car / 100) });
      if (full(car)) parts.push({ what: 'full', value: 40 });
      return { i: car.i, value: parts.reduce((n, p) => n + p.value, 0), note: asleep ? `asleep, ${extra} m` : extra ? `${extra} m more` : 'already passing', parts };
    }),
  },
  guess: {
    name: 'Guess ahead', crossed: true, again: 0.75, margin: 2.5,
    page: 'Twenty to seven, the doctor. Quarter past, school. Two minutes past eight, Daruwalla, to complain. After some years you don\'t need the bell.',
    explain: 'Counts like Soonest, and while nobody is ringing she goes to stand where somebody usually does.',
    look: (bank, call) => seconds(bank, call, (car) => (car.guessed === call.floor && car.floor === call.floor && car.state !== 'moving' ? { note: 'already there' } : {})),
    park: (bank, car) => bank.likely(car), parkAfter: 3,
  },
  important: {
    name: 'Important people', crossed: true, again: 1, margin: 2.5,
    page: 'In 1961 a film star lived on six and we held Rani for her for two months. Nobody has forgiven us.',
    explain: 'Rani is kept for important people. Everybody else counts seconds on the other two.',
    look: (bank, call) => seconds(bank, call, (car, f, s) => {
      const kept = car.i === 0 && !call.person?.important, held = [...s.parts, { what: 'kept for somebody', value: 600 }];
      return kept ? { value: s.total + 600, parts: held, note: 'kept for somebody' } : call.person?.important && car.i !== 0 ? { value: s.total + 60, parts: [...s.parts, { what: 'not good enough', value: 60 }], note: 'not good enough' } : {};
    }),
    strict: true, park: (bank, car) => (car.i === 0 ? 6 : null), parkAfter: 6,
  },
  dice: {
    name: 'Dice', crossed: true, most: true,
    page: 'The night of the pipe leak I let the cat decide.',
    explain: 'Rolls for each lift. Highest goes.',
    look: (bank) => { const r = bank.cars.map(() => 1 + Math.floor(bank.rand() * 6)); while (r.filter((v) => v === Math.max(...r)).length > 1) { const m = Math.max(...r); r.forEach((v, i) => { if (v === m) r[i] = 1 + Math.floor(bank.rand() * 6); }); } return bank.cars.map((c) => ({ i: c.i, value: r[c.i], note: ['one', 'two', 'three', 'four', 'five', 'six'][r[c.i] - 1], parts: [{ what: 'spots', value: r[c.i] }] })); },
  },
  furthest: {
    name: 'Furthest', crossed: true, most: true,
    page: 'For people who are rude.',
    explain: 'Counts the floors and sends the one with the most.',
    look: (bank, call) => bank.cars.map((c) => { const n = Math.abs(c.floor - call.floor); return { i: c.i, value: n, note: plural(n, 'floor'), parts: [{ what: 'floors', value: n }] }; }),
  },
};

export const RULES = Object.fromEntries(Object.entries(R).map(([key, r]) => [key, { key, crossed: false, most: false, again: 0, margin: 0, next: (bank, car) => bus(car), ...r }]));
export const ORDER = Object.keys(R);

/** The one the page points at. `not`: lifts that just left somebody behind. */
export function choose(rule, costs, not = null) {
  let best = null;
  for (const c of costs) {
    if (not?.has(c.i) && costs.length > not.size) continue;
    const better = best && (rule.most ? c.value > best.value : c.value < best.value || (c.value === best.value && (c.exact ?? 0) < (best.exact ?? 0) - 1e-9));
    if (!best || better) best = c;
  }
  return best.i;
}
export { TOP };
