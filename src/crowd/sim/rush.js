// A shift: a list of people who each want the lift at a certain moment, played out by real bodies.
import { Rng, hash } from './rng.js';
import { findPath } from './path.js';
import { lift } from './lift.js';
import { go, seconds, gesture } from './tasks.js';
import { spotIn, streetEnd, inside, length, before } from './places.js';

const WHO = {
  man: ['clerk', 'officer', 'guestm', 'clerk', 'student'], woman: ['aunty', 'nurse', 'guestf', 'collegegirl', 'aunty'], child: ['meher', 'shopboy', 'shopboy'],
  student: ['student', 'collegegirl'], loaded: ['porter', 'shopboy', 'porter2', 'cook'], old: ['officer', 'aunty', 'officer'],
};
const DRESSED = { man: ['guestm', 'guestm', 'officer'], woman: ['guestf', 'guestf', 'aunty'], child: ['meher', 'shopboy'], student: ['collegegirl', 'student', 'guestf'], loaded: ['porter', 'cook', 'shopboy'], old: ['guestm', 'guestf'] };
const WITH = { loaded: 'parcels', student: 'books' };

/** Plays `trips` (as made by the lifts' `makeTrips`: t, from, to, kind). Everybody is put in place at once, so call it on a cut. */
export function rush(sim, trips, { name = 'rush', seed = 1 } = {}) {
  const rng = new Rng(hash(`${name}/${seed}/${sim.seed}`)), t0 = sim.t, one = new Set(sim.people.map((b) => b.who)), wed = name === 'wedding';
  const list = trips.map((q, n) => ({ ...q, n, body: null, state: 'later', rung: null, wait: null, ride: null })), live = new Set(); let stopped = false, resolve; const over = new Promise((r) => { resolve = r; });
  const pick = (kind) => { const from = (wed ? DRESSED : WHO)[kind] ?? WHO.man; let who = rng.pick(from); if (who === 'meher') { if (one.has('meher')) who = 'shopboy'; one.add('meher'); } return who; };

  for (const q of list) {
    const who = pick(q.kind), id = `${name}-${q.n}`, r = sim.cast[who].radius, pace = sim.cast[who].speed, bell = { x: rng.range(-1.6, 1.8), z: -2.6 };
    const code = q.from === 0 ? (rng.chance(0.72) ? 'out' : rng.pick(['0w', '0e'])) : `${q.from}${q.from === 7 ? (wed || rng.chance(0.5) ? 'e' : 'w') : rng.pick(['w', 'e'])}`;
    const stub = { w: { r } }, from = code === 'out' ? streetEnd(rng) : spotIn(sim, stub, code, rng) ?? inside(code), path = findPath(sim.floors[q.from], r, from, bell), L = path ? length(path) : 4;
    const lead = L / pace + (code === 'out' ? 0.6 : 2.2);
    q.who = who; q.go = q.t - lead; q.at = q.go >= 0 || !path ? from : before(path, Math.max(0.2, (q.t - 0.6) * pace)); q.id = id;
    // Whoever starts in a flat is there from the beginning. Whoever comes along the pavement turns up at the end of it.
    if (code !== 'out' || q.go < 0) appear(q);
  }
  function appear(q) {
    const b = q.body = sim.spawn({ who: q.who, id: q.id, floor: q.from, at: { x: q.at.x, z: q.at.z, ry: q.at.ry ?? rng.range(-2.5, 2.5) }, carry: q.who === 'meher' ? undefined : WITH[q.kind] ?? (rng.chance(0.35) ? sim.cast[q.who].prefers ?? null : null) });
    b.rush = q; q.state = 'coming'; live.add(q);
    sim.tell(b, [function* () {
      while (sim.t - t0 < q.go) { if (rng.chance(0.002)) gesture(sim, b, rng.pick(['think', 'watch', 'wipe'])); yield; }
      const ok = (yield* lift(sim, b, q.to)) !== false && b.floor === q.to; if (q.state !== 'served') q.state = ok ? 'walked' : 'lost'; live.delete(q); check();
      yield* away(b, q);
    }]);
  }
  /** Out of the lift: into a flat, or off down the road. */
  function* away(b, q) {
    if (q.to === 0 && rng.chance(0.75)) { if (yield* go(sim, b, streetEnd(rng), { within: 0.4, turn: false })) { yield* seconds(sim, 0.1); queueMicrotask(() => sim.remove(b)); } return; }
    const code = q.to === 0 ? rng.pick(['0w', '0e']) : `${q.to}${q.to === 7 && wed ? 'e' : rng.pick(['w', 'e'])}`;
    for (let n = 0; n < 3; n++) { const p = spotIn(sim, b, code, rng); if (p && (yield* go(sim, b, p))) break; yield* seconds(sim, 1); }
    while (true) { yield* seconds(sim, rng.range(5, 16)); gesture(sim, b, rng.pick(['think', 'wipe', 'watch', 'nod'])); yield* seconds(sim, 3); }
  }
  const off = [sim.bus.on?.('ring', ({ call }) => { const q = call.who?.rush ?? sim.byId.get(call.who?.id ?? call.who)?.rush; if (q && q.rung === null) { q.rung = sim.t; if (q.state === 'coming') q.state = 'waiting'; } }),
    sim.bus.on?.('board', ({ body }) => { const q = body.rush; if (q && live.has(q)) { q.state = 'riding'; q.wait = sim.t - (q.rung ?? sim.t); } }),
    sim.bus.on?.('served', ({ body, ride }) => { const q = body.rush; if (q && live.has(q)) { q.state = 'served'; q.ride = ride; } })];
  function run() { if (stopped) return; const t = sim.t - t0; for (const q of list) if (q.state === 'later' && t >= q.go) appear(q); }
  function check() { if (!api.done && list.every((q) => q.state === 'served' || q.state === 'walked' || q.state === 'lost')) { api.done = true; resolve(api.result()); } }
  const api = {
    name, list, over, done: false,
    get t() { return sim.t - t0; },
    /** Who got where, and how long they stood there. Waiting is counted from the ring, up to now for those who still wait. */
    result() {
      const w = list.map((q) => q.wait ?? (q.state === 'waiting' ? sim.t - q.rung : null)).filter((v) => v !== null);
      return { people: list.length, served: list.filter((q) => q.state === 'served').length, walked: list.filter((q) => q.state === 'walked').length, lost: list.filter((q) => q.state === 'lost').length, average: w.reduce((a, b) => a + b, 0) / (w.length || 1), longest: Math.max(0, ...w) };
    },
    /** Ends it at once and takes everybody away. Do it on a cut. */
    stop({ clear = true } = {}) { if (stopped) return; stopped = true; off.forEach((f) => f?.()); const k = sim.system.indexOf(run); if (k >= 0) sim.system.splice(k, 1); if (clear) for (const q of list) if (q.body && !q.body.gone) sim.remove(q.body); if (!api.done) { api.done = true; resolve(api.result()); } },
  };
  sim.system.push(run); if (!list.length) check(); return api;
}
