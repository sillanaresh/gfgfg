// node --test tests/lifts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR_Y, FLOORS } from '../src/layout.js';
import { Bank } from '../src/lifts/sim/bank.js';
import { Day } from '../src/lifts/sim/riders.js';
import { trial } from '../src/lifts/sim/race.js';
import { makeTrips, PATTERNS } from '../src/lifts/sim/trips.js';
import { RULES, ORDER, choose } from '../src/lifts/sim/rules.js';
import { SPEC, STEP } from '../src/lifts/sim/spec.js';
import { rng } from '../src/lifts/sim/rng.js';
import { forecast } from '../src/lifts/sim/predict.js';

const opened = (b, i) => { b.press(i, b.cars[i].floor); assert.ok(run(b, 5, () => b.cars[i].state !== 'open') !== null); };
const PAGES = ['nearest', 'bus', 'zones', 'tiffin', 'soonest'];
const crush = (seed, n = 26, span = 22) => { const r = rng(seed * 31 + 5); return Array.from({ length: n }, () => ({ t: 0.5 + r() * span, from: 0, to: 1 + Math.floor(r() * 7), kg: 50 + Math.round(r() * 30), cross: 0.9 + r() * 0.5, react: 0.3 + r() * 0.5 })).sort((a, b) => a.t - b.t); };
const average = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const run = (bank, seconds, each = () => {}) => { for (let k = 0; k < seconds * 60; k++) { bank.step(); if (each(bank) === false) return bank.t; } return null; };

test('long random days: weight, gates, floors and comfort', () => {
  const worst = SPEC.map(() => ({ a: 0, jerk: [], over: 0, off: 0, step: 0 }));
  for (const rule of ORDER) for (const pattern of ['school', 'wedding']) {
    const day = new Day({ rule, trips: makeTrips(pattern, { seconds: 150, seed: 11 }), seed: 3 }), b = day.bank;
    const was = b.cars.map((c) => ({ y: c.y, v: c.v, f: 0, g: c.gate }));
    while (!day.finished && b.t < 1500) {
      day.step();
      b.cars.forEach((c, i) => {
        const sp = SPEC[i], w = worst[i], p = was[i], shut = c.cg.shut && c.lg.every((g) => g.shut);
        // Interlock: the wheel only turns with every gate home, and no gate leaves its post except at the floor where the car stands.
        if (c.m.brake < 0.5 || c.state === 'moving') assert.ok(shut, `${rule}: ${c.id} moved with a gate open`);
        if (!shut) { assert.ok(c.m.brake === 1 && Math.abs(c.m.vs) < 1e-3, `${rule}: ${c.id} brake off at an open gate`); w.off = Math.max(w.off, Math.abs(c.y - FLOOR_Y[c.floor])); }
        c.lg.forEach((g, f) => { if (g.x > 0.004) assert.equal(f, c.floor, 'a landing gate opened onto an empty shaft'); });
        assert.ok(c.load <= sp.holds && c.kg <= sp.rated * 1.02 + 1e-9, `${rule}: ${c.id} carries ${c.load} people, ${c.kg} kg`);
        assert.equal(c.kg, c.riders.reduce((n, r) => n + r.kg, 0));
        w.step = Math.max(w.step, Math.abs(c.y - p.y));
        const k = 1 - Math.exp(-2 * Math.PI * 10 * STEP), f = p.f + (c.a - p.f) * k;   // what a body feels: a 10 Hz filter, as lift engineers use
        if (c.state === 'moving') { w.a = Math.max(w.a, Math.abs(f)); w.jerk.push(Math.abs(f - p.f) / STEP); const d = Math.sign(FLOOR_Y[c.target ?? c.floor] - c.from); w.over = Math.max(w.over, (c.y - FLOOR_Y[c.target ?? c.floor]) * d); }
        Object.assign(p, { y: c.y, v: c.v, f });
      });
    }
    assert.ok(day.finished, `${rule}/${pattern}: ${day.people.length} people never got there`);
  }
  const limit = [{ a: 0.7, j: 0.9 }, { a: 1.0, j: 1.8 }, { a: 1.4, j: 3.6 }];
  worst.forEach((w, i) => {
    w.jerk.sort((a, b) => a - b); const j95 = w.jerk[Math.floor(w.jerk.length * 0.95)], sp = SPEC[i];
    console.log(`  ${sp.id}: peak ${w.a.toFixed(2)} m/s², jerk (95%) ${j95.toFixed(2)} m/s³, past the floor ${(w.over * 1000).toFixed(1)} mm, off level with gates open ${(w.off * 1000).toFixed(1)} mm, largest step ${(w.step * 1000).toFixed(1)} mm`);
    assert.ok(w.a < limit[i].a && j95 < limit[i].j, `${sp.id} is uncomfortable`);
    assert.ok(w.over < 0.006, `${sp.id} overshoots`);
    assert.ok(w.off < 0.026, `${sp.id} is not level`);
    assert.ok(w.step < sp.speed * STEP * 1.1, `${sp.id} jumped`);
  });
});

test('ropes, balance and energy', () => {
  for (const sp of SPEC) {
    const b = new Bank({ start: [3, 3, 3] }), c = b.cars[sp.i];
    run(b, 1); const rest = c.y;
    opened(b, sp.i); b.hold(sp.i, 'x'); b.enter(sp.i, { id: 'a', kg: 80 }); let low = 0; run(b, 0.6, () => { low = Math.max(low, rest - c.y); }); run(b, 1.5);
    const sag = rest - c.y; assert.ok(sag > 0.0005 && sag < 0.008, `${sp.id} sags ${sag}`); assert.ok(low > sag * 1.02, `${sp.id} should bob`);
    b.leave(sp.i, 'a'); run(b, 2); assert.ok(Math.abs(c.y - rest) < 0.0006, 'comes back up');
    const y = c.cw; b.place(sp.i, 0); b.step(); assert.ok(c.cw > y + 5, 'the counterweight hangs the other way');
  }
});

test('a gate never closes on somebody, and a gate left open holds that lift up', () => {
  const b = new Bank({ rule: 'soonest', start: [2, 2, 2] }), c = b.cars[1];
  opened(b, 1);
  const free = b.hold(1, 'trunk'); assert.ok(free.ok);
  b.press(1, 6); run(b, 40, () => { assert.ok(c.gate > 0.9 && b.landingGate(2, 1) > 0.9); assert.equal(c.floor, 2); });
  const eta = forecast(b, c, { floor: 6, dir: -1 }).t, other = forecast(b, b.cars[2], { floor: 6, dir: -1 }).t; assert.ok(eta > other + 20, 'and the prediction knows it');
  free(); assert.ok(run(b, 4, () => c.state !== 'closing') !== null); run(b, 0.4);
  // Somebody runs up while it is closing: it goes back.
  const again = b.hold(1, 'late'); assert.ok(again.ok); run(b, 2); assert.ok(c.gate > 0.9); again();
  assert.ok(run(b, 60, () => c.floor !== 6 || c.state === 'moving') !== null);
  b.blocked = (i) => i === 1; b.press(1, c.floor); run(b, 20); assert.equal(c.state, 'open', 'a body in the gateway is enough');
});

test('full means full, by bodies and by weight', () => {
  const b = new Bank({ start: [0, 0, 0] });
  for (let i = 0; i < 3; i++) { opened(b, i); b.hold(i, 'x'); let n = 0; while (b.enter(i, { id: `t${i}-${n}`, kg: 40 })) n++; assert.equal(n, SPEC[i].holds); }
  const h = new Bank({ start: [0, 0, 0] }); opened(h, 2); let kg = 0, n = 0; while (h.enter(2, { id: n, kg: 110 })) { kg += 110; n++; } assert.ok(n < SPEC[2].holds && kg <= SPEC[2].rated * 1.02);
});

test('nobody waits for ever, whatever the rule', () => {
  const rows = [];
  for (const rule of ORDER) { let longest = 0; for (const pattern of Object.keys(PATTERNS)) { const r = trial(rule, pattern, { seconds: 180, seed: 40, days: 2 }); assert.equal(r.served, r.total, `${rule}/${pattern}`); longest = Math.max(longest, r.longest); } rows.push(`${rule} ${longest.toFixed(0)}`); assert.ok(longest < 420, `${rule}: ${longest.toFixed(0)} s`); }
  console.log('  longest wait in three busy minutes, seconds:', rows.join(', '));
});

test('the same seed is the same day', () => {
  for (const rule of ['soonest', 'dice', 'tiffin']) { const go = () => { const log = [], d = new Day({ rule, trips: makeTrips('lunch', { seconds: 60, seed: 4 }), seed: 9, emit: (t, x) => log.push(`${d.bank.t.toFixed(3)} ${t} ${x.i ?? ''} ${x.floor ?? ''} ${x.car ?? ''}`) }); d.run(); return log.join('\n') + d.bank.cars.map((c) => c.y).join(); }; assert.equal(go(), go()); }
});

test('the pencil note is the real reason', () => {
  let n = 0;
  for (const rule of ORDER) for (const pattern of ['school', 'wedding']) {
    const day = new Day({ rule, trips: makeTrips(pattern, { seconds: 60, seed: 21 }), seed: 2, emit: (type, d) => {
      if (type !== 'decide') return; n++;
      assert.equal(d.costs.length, 3);
      if (RULES[rule].hand) return;
      assert.equal(d.car, choose(RULES[rule], d.costs, d.call.skip), 'the circled one is the one the numbers point to');
      for (const c of d.costs) {
        assert.ok(typeof c.note === 'string' && c.note.length, `${rule} says nothing`);
        assert.ok(Math.abs(c.parts.reduce((s, p) => s + p.value, 0) - c.value) < 1e-6, `${rule}: ${JSON.stringify(c)}`);
        const eq = c.note.match(/^([\d +]+) = (\d+)$/); if (eq) assert.equal(eq[1].split('+').reduce((s, v) => s + +v, 0), +eq[2]);
        if (rule === 'nearest') assert.equal(c.note, c.value ? `${c.value} floor${c.value > 1 ? 's' : ''}` : 'here');
      }
    } }); day.run();
  }
  assert.ok(n > 300);
});

test('the sum for Soonest comes true', () => {
  // One bell in a quiet house, lifts already busy with one errand each.
  const r = rng(5), miss = [];
  for (let k = 0; k < 120; k++) {
    const b = new Bank({ rule: 'soonest', start: [0, 1, 2].map(() => Math.floor(r() * 8)) });
    for (let i = 0; i < 3; i++) if (r() < 0.7) b.press(i, Math.floor(r() * 8)); run(b, r() * 7);
    const f = Math.floor(r() * 8), call = b.ring(f, f === 0 ? 1 : f === 7 ? -1 : r() < 0.5 ? 1 : -1, { who: 'x' });
    const said = call.costs.find((c) => c.i === call.car).exact, t0 = b.t; assert.ok(run(b, 90, () => !call.here) !== null); miss.push(Math.abs(b.t - t0 - said));
  }
  miss.sort((a, b) => a - b); console.log(`  prediction: half are within ${miss[60].toFixed(2)} s, nine in ten within ${miss[107].toFixed(2)} s`);
  assert.ok(miss[60] < 0.6 && miss[107] < 2);
});

// The week, checked: each rule is good where the story says it is good, and bad where it says it is bad.
test('Tuesday: Nearest is fine when quiet, ignores direction, and crowds together', () => {
  const quiet = (rule) => trial(rule, 'night', { seconds: 240, seed: 5, days: 6 }).average;
  assert.ok(quiet('nearest') < quiet('turns') && quiet('nearest') < 15);
  // Moti is one floor away but on her way down with somebody. Nearest picks her anyway.
  const set = (rule) => { const b = new Bank({ rule, start: [0, 7, 4] }); b.press(1, 0); b.cars[1].riders.push({ id: 'z', kg: 60, takes: 1, places: [0], to: 0 }); run(b, 30, () => b.cars[1].floor !== 5); return b; };
  const n = set('nearest'), cn = n.ring(6, -1, { who: 'dr' }), s = set('soonest'), cs = s.ring(6, -1, { who: 'dr' });
  assert.equal(cn.car, 1); assert.notEqual(cs.car, 1);
  const wn = run(n, 120, () => !cn.here) - cn.at, ws = run(s, 120, () => !cs.here) - cs.at; console.log(`  doctor on six: nearest ${wn.toFixed(0)} s, soonest ${ws.toFixed(0)} s`); assert.ok(wn > ws + 15);
  const spread = (rule) => { let t = 0, k = 0; for (let seed = 1; seed < 7; seed++) { const d = new Day({ rule, seed, trips: makeTrips('school', { seconds: 120, seed }) }); while (d.bank.t < 120) { d.step(); const f = d.bank.cars.map((c) => c.y); t += Math.max(...f) - Math.min(...f); k++; } } return t / k; };
  const a = spread('nearest'), z = spread('zones'); console.log(`  how far apart the lifts keep: nearest ${a.toFixed(1)} m, zones ${z.toFixed(1)} m`); assert.ok(a < z);
});

test('Wednesday: The bus forgets nobody and just misses people', () => {
  const b = new Bank({ rule: 'bus', start: [0, 0, 0] }); let passed = false; b.emit = (t, d) => { if (t === 'car:pass' && d.floor === 3 && d.dir > 0) passed = true; };
  for (let i = 0; i < 3; i++) b.press(i, 7); run(b, 1.5); const c = b.ring(3, -1, { who: 'philomena' });
  const w = run(b, 120, () => !c.here) - c.at; assert.ok(passed, 'it looked at me, and it passed me'); assert.ok(w > 15 && w < 60);
  const long = (r) => average([1, 2, 3, 4].map((k) => trial(r, 'evening', { seconds: 120, seed: k * 10, days: 6 }).longest));
  const bus = long('bus'), near = long('nearest'); console.log(`  longest wait coming home: bus ${bus.toFixed(0)} s, nearest ${near.toFixed(0)} s`); assert.ok(bus < near);
});

test('Thursday: with Rani stuck on two, her floors starve while Bijli stands there', () => {
  const wait = (rule) => { const b = new Bank({ rule, start: [2, 4, 2] }); b.press(0, 2); run(b, 3); b.hold(0, 'piano'); const c = b.ring(2, 1, { who: 'pestonji', to: 6 }); const t = run(b, 90, () => !c.here); if (rule === 'zones') { assert.equal(b.cars[2].floor, 2); assert.equal(c.costs[2].note, 'not her floor'); assert.equal(c.costs[2].value, 1); } return t === null ? 90 : t - c.at; };
  // In her own zone Rani is standing right there, so ask from the floor below.
  const below = (rule) => { const b = new Bank({ rule, start: [2, 4, 1] }); b.press(0, 2); run(b, 3); b.hold(0, 'piano'); const c = b.ring(1, 1, { who: 'pestonji', to: 6 }); const t = run(b, 90, () => !c.here); return [t === null ? 90 : t - c.at, b.cars[2].floor]; };
  assert.ok(wait('soonest') < 10);
  const [z] = below('zones'), [s] = below('soonest'); console.log(`  Mrs. Pestonji on one: zones ${z >= 90 ? 'still waiting at 90' : z.toFixed(0)} s, soonest ${s.toFixed(0)} s`); assert.ok(z >= 90 && s < 10);
});

test('Friday: The tiffin code wins the crush and loses the quiet night', () => {
  const go = (rule, make, days) => average(Array.from({ length: days }, (_, k) => new Day({ rule, seed: k + 1, start: [0, 0, 0], trips: make(k + 1) }).run()).flatMap((r) => r.waits));
  const c = Object.fromEntries(PAGES.map((r) => [r, go(r, crush, 14)])), n = Object.fromEntries(PAGES.map((r) => [r, go(r, (s) => makeTrips('night', { seconds: 200, seed: s }), 14)]));
  const say = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '); console.log(`  one o'clock: ${say(c)}\n  night: ${say(n)}`);
  for (const r of PAGES) if (r !== 'tiffin') assert.ok(c.tiffin < c[r], `crush against ${r}`);
  assert.ok(n.tiffin > n.soonest + 1.5);
});

test('Saturday: Soonest is best, or next to best, on every kind of day', () => {
  const far = Object.fromEntries(PAGES.map((r) => [r, []]));
  for (const pattern of Object.keys(PATTERNS)) {
    const a = PAGES.map((r) => [r, trial(r, pattern, { seconds: 120, seed: 100, days: 40 }).average]), best = Math.min(...a.map((x) => x[1]));
    for (const [r, v] of a) far[r].push(v / best); console.log(`  ${pattern}: ${a.map(([r, v]) => `${r} ${v.toFixed(1)}`).join(', ')}`);
  }
  const mean = PAGES.map((r) => [r, average(far[r]), Math.max(...far[r])]); console.log(`  behind the best rule of the day, on average / at worst: ${mean.map(([r, m, w]) => `${r} ${((m - 1) * 100).toFixed(0)}% / ${((w - 1) * 100).toFixed(0)}%`).join(', ')}`);
  const s = mean.find((x) => x[0] === 'soonest');
  for (const x of mean) if (x !== s) assert.ok(s[1] < x[1] && s[2] < x[2], `${x[0]} is steadier than soonest`);
  assert.ok(s[2] < 1.15);
});

test('it knows its floors', () => { const b = new Bank({ rule: 'bus' }); b.press(0, 7); let seen = []; b.emit = (t, d) => { if (t === 'car:pass') seen.push(d.floor); }; run(b, 60, () => b.cars[0].floor !== 7 || b.cars[0].state === 'moving'); assert.deepEqual(seen, [1, 2, 3, 4, 5, 6]); assert.equal(FLOORS, 8); });
