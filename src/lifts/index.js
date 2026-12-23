// The three lifts: the simulation in `sim/`, the machines you can see in `view/`, and the wires between them and everybody else.
//
// For the people who use this:
//   call = lifts.ring(floor, dir, { who: body, to, at })   `at` is which bell plate was pressed (0..2), `to` is needed by the tiffin code.
//   call.here turns true when a lift you may get into has opened; call.car says which. Then:
//     const free = lifts.hold(i, body)      keep the gates back while you walk (free.ok is false if you are too late)
//     const slot = lifts.enter(i, body)     when your foot crosses the sill; {x, z, ry, k} from the cabin's middle, or null: no room, stay out, the bell rings itself again
//     free()                                when you are clear of the gate
//     lifts.press(i, floor)                 when a finger is on the panel
//   getting out: hold, walk, lifts.leave(i, body) at the sill, free().
//   If you wander off instead: lifts.cancel(call).
//   lifts.world(i, [x, y, z]) turns a cabin place into a world one, shake and all. cars[i].a is what makes you lean.
import { Bank } from './sim/bank.js';
import { SPEC, STEP } from './sim/spec.js';
import { RULES, ORDER, BANDS } from './sim/rules.js';
import { PATTERNS, makeTrips } from './sim/trips.js';
import { forecast, sum } from './sim/predict.js';
import { SLOTS, SOLIDS, landingPoints, cabinPoints, cabCentreZ } from './sim/places.js';
import { Rattle } from './rattle.js';
import { race } from './race.js';
import { GATE_Z, LIFTS, FLOOR_Y } from '../layout.js';

export async function create(ctx) {
  const { bus } = ctx, idOf = (w) => (w && typeof w === 'object' ? w.id : w);
  const person = (b) => { if (!b || typeof b !== 'object' || b.kg) return b; const c = ctx.people?.cast?.[b.who]; return Object.assign(Object.create(b), { kg: c?.kg ?? 62, cross: c?.speed ? Math.max(0.8, 1.35 / c.speed) : 1.1, takes: b.takes ?? 1, id: b.id }); };
  const SAY = new Set(['bell', 'ring', 'decide', 'press', 'here', 'missed', 'gate', 'gate:shut', 'car:start', 'car:stop', 'car:pass']);
  const bank = new Bank({ seed: 7, rule: 'nearest', start: [0, 2, 5], emit: (type, data) => { if (SAY.has(type)) bus.emit(type, data); } });
  const rattles = bank.cars.map((c) => new Rattle(c, SPEC[c.i], bus));
  // Whatever the other teams forget, a gate still never closes on a body.
  bank.blocked = (i, floor) => {
    const L = LIFTS[i];
    for (const b of ctx.crowd?.people ?? []) if (Math.abs(b.pos[2] - GATE_Z + 0.06) < 0.3 && Math.abs(b.pos[0] - L.x) < L.gateW / 2 + 0.1 && Math.abs(b.pos[1] - FLOOR_Y[floor]) < 0.6) return true;
    return false;
  };
  const api = {
    cars: bank.cars, calls: bank.calls, bank, spec: SPEC, rules: RULES, ruleOrder: ORDER, bands: BANDS, patterns: PATTERNS, solids: SOLIDS, makeTrips,
    get rule() { return bank.rule.key; },
    setRule(key) { bank.setRule(key); },
    ring: (floor, dir, o = {}) => bank.ring(floor, dir, { ...o, who: person(o.who) }),
    cancel: (call) => bank.cancel(call), press: (i, floor) => bank.press(i, floor), send: (i, floor) => bank.send(i, floor),
    enter: (i, b) => bank.enter(i, person(b)), leave: (i, b) => bank.leave(i, b), room: (i, b) => bank.room(i, person(b)), welcome: (i, call) => bank.welcome(i, call),
    hold: (i, who) => bank.hold(i, idOf(who)),
    landingGate: (floor, i) => bank.landingGate(floor, i),
    slots: (i) => SLOTS[i], points: (floor, i) => landingPoints(floor, i, bank.landingGate(floor, i)), cabPoints: (i) => cabinPoints(i, bank.cars[i].gate),
    world(i, [x, y, z], out = []) { const c = bank.cars[i]; out[0] = c.x + c.shake[0] + x; out[1] = c.y + c.shake[1] + y; out[2] = cabCentreZ(i) + z; return out; },
    /** Seconds until lift i could be open at a floor, and the sum it came from. */
    eta(i, floor, dir = 0) { const f = forecast(bank, bank.cars[i], { floor, dir, person: null }); return { t: f.t, ...sum(f.parts) }; },
    /** 1 is healthy. Thursday's piano wants about 0.45. */
    limp(i, k) { bank.cars[i].m.limp = k; },
    /** Put a lift somewhere at once, for the start of a scene. Nobody may be inside. */
    place(i, floor) { bank.place(i, floor); },
    race,
    step() { bank.step(); for (const r of rattles) r.step(STEP); },
  };
  try { const view = await (await import('./view/index.js')).create(ctx, api); api.view = view; api.update = (dt) => view.update(dt); api.slabs = view.slabs; api.group = view.group; }
  catch (e) { console.error('lifts: no pictures', e); }
  return api;
}
