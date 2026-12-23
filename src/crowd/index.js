// People: where they are, where they want to be, and never both in the same place.
// The rules live in sim/ and know nothing about pictures. This file joins them to the rest of the game.
//
//   crowd.tell(body, [{ go: 'wait-1' }, { lift: 6 }, { sit: 'bed' }, { gesture: 'wave' }])  → promise of true (all done) or false
//   Marks are named as in the layouts. The same name is on every landing: { go: '3/wait-1' }, or the floor the body is on.
//   crowd.walkTo(floor, x, z) moves Kittu. crowd.steer(x, z) is a held arrow key. crowd.ringHere(dir) crowd.choose(floor) crowd.pick(ray)
import { mergeFloors } from './sim/merge.js';
import { Crowd } from './sim/crowd.js';
import { gesture, reach, letGo } from './sim/tasks.js';
import { treadHeight } from './sim/space.js';
import { rush } from './sim/rush.js';
import { Days } from './sim/days.js';
import { makePlayer } from './player.js';
import { makePick } from './pick.js';

const soft = (p) => p.catch(() => null);
export async function create(ctx) {
  const { assets, bus, params, clock } = ctx;
  const [shell, rooms] = await Promise.all([ctx.building?.layout?.version ? ctx.building.layout : soft(assets.json('assets/building/layout.json')), soft(assets.json('assets/rooms/solids.json'))]);
  const { cast, gestures } = await import('../people/cast.js');
  const floors = mergeFloors(shell, rooms), lifts = complete(ctx.lifts);
  const sim = new Crowd({ floors, extra: ctx.lifts?.solids, cast, lifts, bus, seed: +(params.get('seed') ?? 1978) }); sim.gestures = gestures;
  sim.onDoor = (d) => { const D = ctx.building?.door?.(d.f, d.side); if (D) D.open = d.open; }; for (const d of sim.doorways) sim.onDoor(d);
  const days = new Days(sim, { hour: () => ctx.env?.hour ?? 11 }); let shift = null;
  const player = sim.spawn({ who: 'kittu', id: 'kittu', floor: 0, at: { x: -1.4, z: -2.2, ry: 0.4 } });
  const api = {
    sim, people: sim.people, player, floors,
    spawn: (o) => sim.spawn(o), remove: (b) => sim.remove(b), tell: (b, tasks) => sim.tell(b, tasks), stop: (b) => { sim.tell(b, []); }, find: (id) => sim.find(id), mark: (id, floor) => sim.mark(id, floor),
    gesture: (b, name) => gesture(sim, b, name), reach, letGo, treadHeight,
    /** Puts somebody somewhere at once, for the start of a scene. */
    place(b, floor, x, z, ry = null) { sim.drop(b); b.w.fixed = false; b.w.skip = null; b.w.seat = null; b.w.path = null; const p = sim.freeSpot(floor, x, z, b.w.r, { but: b }) ?? { x, z }; sim.put(b, floor, p.x, p.z); if (ry !== null) b.ry = b.w.face = ry; },
    /** The next person to leave a lift walks off without shutting the gate. A body, an id, or true for anybody. */
    forgetGate(who = true) { sim.forget = who?.id ?? who; },
    step(dt) { player_.step(dt); sim.step(dt); },
    /** Ordinary days: residents, visitors, the dabbawala at half past twelve. On and off at a cut: people are put in place and taken away at once. */
    life(on = true, { people = +(params.get('people') ?? 30) } = {}) { if (!on) return days.stop(); shift?.stop(); shift = null; days.most = people; days.start(); },
    /** A shift. `pattern` is a name from `lifts.patterns` or a list of { t, from, to, kind }. → { list, over: promise, result(), stop() }. For a cut as well. */
    rush(pattern = 'school', { seconds = 90, seed = 1 } = {}) { days.stop(); shift?.stop(); const trips = Array.isArray(pattern) ? pattern : lifts.makeTrips(pattern, { seconds, seed }); return shift = rush(sim, trips, { name: Array.isArray(pattern) ? 'rush' : pattern, seed }); },
    get shift() { return shift; },
    /** Someone the story wants to itself, even when it is not telling them anything. */
    hold(b, on = true) { b.held = on; },
  };
  const player_ = makePlayer(ctx, sim, player);
  Object.assign(api, player_.api);
  api.pick = makePick(ctx, sim);
  if (params.get('debug')?.split(',').includes('space')) { const { overlay } = await import('./debug.js'); const o = overlay(ctx, sim, floors); api.late = () => o.update(clock); api.audit = o.audit; }
  if (params.has('life')) api.life(true); if (params.has('rush')) setTimeout(() => api.rush(params.get('rush') || 'school'));
  if (params.has('mill')) mill(sim, +params.get('mill') || 20);
  return api;
}

/** The stand-in for the lifts has fewer words than the real ones. */
function complete(L) {
  if (!L || L.room) return L;
  const f = Object.create(L); f.room = () => true; const pts = L.points; f.points = (a, i) => { const p = pts(a, i); return { up: p.bell, down: p.bell, ...p }; }; return f;
}

/** ?mill=30: people going about for no reason, to look at how they walk. */
function mill(sim, n) {
  const who = Object.keys(sim.cast).filter((k) => !['kittu', 'bride', 'apparao'].includes(k)), R = sim.rng;
  const spot = (f) => { for (let k = 0; k < 300; k++) { const x = R.range(-11, 13), z = R.range(-6, -0.3); if (z < -4 && x > -4.6 && x < 7) continue; if (sim.isFree(f, x, z, 0.27)) return { floor: f, x, z }; } return { floor: f, x: -1, z: -1.5 }; };
  for (let k = 0; k < n; k++) {
    const f = R.int(8), b = sim.spawn({ who: who[k % who.length], floor: f, at: spot(f) });
    (async () => { while (!b.gone) { const to = R.chance(0.5) ? b.floor : R.int(8); await sim.tell(b, Math.abs(to - b.floor) > 1 || b.who === 'pestonji' ? [{ lift: to }, { go: spot(to) }, { stand: R.range(1, 6) }] : [{ go: spot(to) }, { stand: R.range(1, 6) }]); } })();
  }
}
