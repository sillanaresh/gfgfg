// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/sim/engine.js';
import { ALGORITHMS, ALGO_ORDER } from '../src/sim/algorithms.js';
import { PATTERNS, makeTrips, runTrial } from '../src/sim/traffic.js';
import { FLOORS, H, CAPACITY } from '../src/config.js';

test('every algorithm is listed once', () => {
  assert.deepEqual([...ALGO_ORDER].sort(), Object.keys(ALGORITHMS).sort());
});

for (const algo of ALGO_ORDER) {
  for (const pattern of Object.keys(PATTERNS)) {
    test(`${algo} delivers everyone during ${pattern}`, () => {
      const trips = makeTrips(pattern, 11, 420);
      const sim = new Sim({ algo, seed: 3 });
      const delivered = [];
      sim.on((type, d) => { if (type === 'done') delivered.push(d); });
      let i = 0, last = sim.cars.map((c) => c.y);
      while (sim.time < 4000 && (i < trips.length || delivered.length < trips.length)) {
        while (i < trips.length && trips[i].t <= sim.time) sim.addPax(trips[i++]);
        sim.step(STEP);
        sim.cars.forEach((c, k) => {
          assert.ok(c.y > -0.05 && c.y < (FLOORS - 1) * H + 0.05, `lift stays in the shaft (${c.y})`);
          assert.ok(Math.abs(c.y - last[k]) < 0.32, 'lift never jumps');
          assert.ok(c.pax.length <= CAPACITY, 'never overloaded');
          if (c.door > 0) assert.ok(Math.abs(c.y / H - Math.round(c.y / H)) < 1e-6 && c.v === 0, 'doors only open level with a floor');
          last[k] = c.y;
        });
      }
      assert.equal(delivered.length, trips.length, `${delivered.length} of ${trips.length} delivered by ${Math.round(sim.time)}s`);
      for (const p of delivered) assert.equal(p.floor, p.to, 'left at the right floor');
    });
  }
}

test('clever beats careless at rush hour', () => {
  const wait = (a) => [1, 2, 3].reduce((s, seed) => s + runTrial(a, 'evening', seed, 900).wait, 0) / 3;
  const eta = wait('eta'), random = wait('random'), furthest = wait('furthest');
  assert.ok(eta < random, `eta ${eta} < random ${random}`);
  assert.ok(random < furthest, `random ${random} < furthest ${furthest}`);
});

test('the same seed gives the same result', () => {
  assert.deepEqual(runTrial('eta', 'lunch', 5, 300), runTrial('eta', 'lunch', 5, 300));
});

for (const algo of ['eta', 'destination', 'scan']) {
  test(`the player can call, ride and leave with ${algo}`, () => {
    const sim = new Sim({ algo, seed: 9 });
    const seen = [];
    sim.on((t) => { if (t.startsWith('player')) seen.push(t); });
    const p = sim.addPax({ from: 10, isPlayer: true, x: -4, z: 5 });
    sim.playerToPanel(p);
    const run = (until, max = 200) => { const t = sim.time + max; while (!until() && sim.time < t) sim.step(); assert.ok(until(), `stuck in ${p.phase}`); };
    run(() => p.phase === 'atPanel');
    sim.playerCall(p, algo === 'destination' ? { dest: 15 } : { dir: 1 });
    run(() => p.phase === 'ride');
    if (algo !== 'destination') sim.playerDest(p, 15);
    run(() => p.phase === 'free');
    assert.equal(p.floor, 15);
    assert.deepEqual(seen, ['playerAtPanel', 'playerIn', 'playerLeaving', 'playerOut']);
  });
}

test('by hand: nothing moves until a lift is sent, then everyone is served', () => {
  const sim = new Sim({ algo: 'manual', seed: 4 });
  const start = sim.cars.map((c) => c.y);
  const p = sim.addPax({ from: 6, to: 12 });
  for (let i = 0; i < 1200; i++) sim.step();
  assert.deepEqual(sim.cars.map((c) => c.y), start);
  assert.equal(p.phase, 'wait');
  assert.ok(sim.send(2, 6));
  for (let i = 0; i < 2400 && p.phase !== 'done'; i++) sim.step();
  assert.equal(p.floor, 12);
  sim.send(0, 19);
  for (let i = 0; i < 1200; i++) sim.step();
  assert.equal(Math.round(sim.cars[0].pos), 19);
});

test('the first person walks to the panel and presses it', () => {
  const sim = new Sim({ seed: 5 });
  let pressed = null;
  sim.on((t, d) => { if (t === 'press') pressed = d; });
  const a = sim.addPax({ from: 3, to: 9 });
  for (let i = 0; i < 400 && !pressed; i++) sim.step();
  assert.equal(pressed, a);
  assert.ok(Math.hypot(a.x, a.z - 0.72) < 0.3);
});
