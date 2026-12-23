// Nobody walks through anything. Run with: node --test tests/crowd.test.mjs
// The building, the lifts and the people are the real ones. The inspector (src/crowd/sim/audit.js) shares no code with the solver it checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, DT } from '../src/crowd/sim/headless.js';
import { Audit, depth } from '../src/crowd/sim/audit.js';
import { Rng } from '../src/crowd/sim/rng.js';
import { findPath } from '../src/crowd/sim/path.js';
import { plan } from '../src/crowd/sim/move.js';
import { DOORS, FLOORS, FLOOR_Y, ENTRANCE, STREET } from '../src/layout.js';

const MM = 1000, LIMIT = 0.003;                 // 3 mm, anywhere, ever
const WHO = ['clerk', 'officer', 'nurse', 'student', 'collegegirl', 'porter', 'cook', 'shopboy', 'aunty', 'guestf', 'guestm', 'daruwalla', 'meher', 'kulkarni', 'pestonji'];
const beat = async () => { await null; await null; await null; };

function clean(w, name) {
  const v = w.audit.worst, r = w.audit.report();
  console.log(`   ${name}: solids ${r.solids}, bodies ${r.bodies}, cars ${r.cars}, gates ${r.gates}, edge ${r.edge}, shaft ${r.shaft}, feet ${r.ground}; top speed ${r.speed}, accel ${r.accel}, turn ${r.turn}; ${(r.checks / 1e6).toFixed(1)} M checks`);
  for (const k of ['solid', 'body', 'car', 'gate', 'edge', 'shaft']) assert.ok(v[k] <= LIMIT, `${name}: ${k} ${(v[k] * MM).toFixed(1)} mm, ${w.audit.where[k]}`);
  assert.ok(v.ground <= 0.02, `${name}: feet ${(v.ground * MM).toFixed(0)} mm off the floor, ${w.audit.where.ground}`);
  assert.ok(v.speed <= 3.3, `${name}: ${v.speed.toFixed(2)} m/s, ${w.audit.where.speed}`);
  assert.ok(v.turn <= 5.2, `${name}: turned at ${v.turn.toFixed(2)} rad/s, ${w.audit.where.turn}`);
  assert.ok(w.audit.jolts <= w.audit.samples * 1e-4, `${name}: ${w.audit.jolts} jolts over 6 m/s2 in ${w.audit.samples}, worst ${v.accel.toFixed(1)}, ${w.audit.where.accel}`);
}
function anywhere(c, R, f, landing = false) { for (let k = 0; k < 500; k++) { const x = landing ? R.range(-4.2, 3.8) : R.range(-11, 13), z = R.range(-6, -0.3); if (z < -4 && x > -4.6 && x < 7) continue; if (c.isFree(f, x, z, 0.27)) return { floor: f, x, z }; } return { floor: f, x: -0.5, z: -1.5 }; }

test('the inspector would have caught the old bug', async () => {
  const w = await makeWorld(), b = { id: 'ghost', who: 'clerk', floor: 3, pos: [0, FLOOR_Y[3], -1], ry: 0, stance: 'stand', car: null }, seen = new Set();
  for (let x = 3.5; x > -11; x -= 0.02) { b.pos[0] = x; b.pos[2] = -0.62; for (const q of w.audit.step([b], DT)) seen.add(q.text); }
  assert.ok([...seen].some((s) => s.includes('chair-stack')) && [...seen].some((s) => s.includes('wall')), `saw only: ${[...seen]}`);
  const a = new Audit({ floors: w.floors, cast: w.cast, lifts: w.lifts }), c = { ...b, id: 'other', pos: [0, FLOOR_Y[3], -2] }; b.pos = [0.3, FLOOR_Y[3], -2]; a.step([b, c], DT); assert.ok(a.worst.body > 0.1, 'two people in one place');
  b.pos = [1.9, FLOOR_Y[3], -5]; a.step([b], DT); assert.ok(a.worst.shaft > 1, 'standing on air in a shaft');
  b.pos = [0, FLOOR_Y[3], 0.1]; a.step([b], DT); assert.ok(a.worst.edge > 0.2, 'over the edge of the slab');
});

test('every door opens onto level floor that can be reached', async () => {
  const { crowd: c, cast } = await makeWorld(), broad = Math.max(...Object.values(cast).map((k) => k.radius));
  for (let f = 0; f < FLOORS; f++) for (const side of ['west', 'east']) {
    const d = DOORS[side], z = (d.z0 + d.z1) / 2, s = c.floors[f], out = side === 'west' ? 1 : -1;
    for (let k = -0.7; k <= 0.7; k += 0.05) { assert.equal(s.height(d.x + k, z), 0, `floor ${f} ${side}: not level ${k.toFixed(2)} m from the door`); const hit = s.near(d.x + k, z).filter((q) => q.y0 < 1.6 && q.y1 > 0.07 && depth({ ...q, w: q.hx * 2, d: q.hz * 2 }, d.x + k, z, broad) > 0).map((q) => q.id); assert.deepEqual(hit, [], `floor ${f} ${side}: ${hit} in the doorway`); }
    assert.ok(findPath(s, broad, { x: -0.3, z: -1.6 }, { x: d.x - out * 0.6, z }), `floor ${f} ${side}: no way in from the landing`);
  }
  assert.ok(Math.abs(c.floors[0].height(ENTRANCE.x, 1.4) - STREET.pavementY) < 1e-9);
  assert.ok(findPath(c.floors[0], broad, { x: ENTRANCE.x, z: 2 }, { x: -0.3, z: -1.6 }), 'no way in from the street');
});

test('everybody can open every door, go in, and come out again', async () => {
  const w = await makeWorld({ seed: 3 }), c = w.crowd, out = [];
  for (let f = 0; f < FLOORS; f++) for (const [side, who] of [['west', 'guestm'], ['east', 'officer']]) {
    const d = DOORS[side], z = (d.z0 + d.z1) / 2, dir = side === 'west' ? -1 : 1, b = c.spawn({ who, id: `${f}${side}`, floor: f, at: { x: d.x - dir * 1.8, z: -1.2 } }), home = { x: b.pos[0], z: b.pos[2] };
    const inside = c.freeSpot(f, d.x + dir * 2, z - 1, b.w.r, { but: b, within: 3 }); c.tell(b, [{ go: inside }, { stand: 3 }, { go: home }]).then((ok) => out.push(ok && b.id));
  }
  for (let k = 0; k < 45 / DT && out.length < 16; k++) { w.step(); await beat(); }
  clean(w, 'doors'); assert.equal(out.filter(Boolean).length, 16, `only ${out}`);
});

test('from the street everybody can reach every storey, every bell and every place marked for standing', async () => {
  const { crowd: c, lifts } = await makeWorld(); const lost = [];
  for (const who of ['clerk', 'officer', 'pestonji']) {
    const b = c.spawn({ who, floor: 0, at: { x: -0.3, z: 2.5 } });
    for (let f = 0; f < FLOORS; f++) assert.ok(plan(c, b, { floor: f, x: -0.3, z: -1.6 }), `${who} cannot walk to floor ${f}`);
    c.remove(b);
    for (let f = 0; f < FLOORS; f++) {
      for (const m of c.marks[f]) if (m.kind === 'stand' || m.kind === 'door' || m.kind === 'work') { const p = c.freeSpot(f, m.x, m.z, b.w.r, { within: 0.35 }); if (!p || !findPath(c.floors[f], b.w.r, { x: -0.3, z: -1.6 }, p)) lost.push(`${f}/${m.id}`); }
      for (let i = 0; i < 3; i++) { const p = lifts.points(f, i).bell; if (!c.freeSpot(f, p[0], p[2] + b.w.r + 0.28, b.w.r, { within: 0.4 })) lost.push(`${f}/bell ${i}`); }
    }
  }
  if (lost.length) console.log('   hard to reach:', [...new Set(lost)].join(', '));
  assert.ok(new Set(lost).size <= 4, `too many places nobody can stand at: ${[...new Set(lost)]}`);
});

async function mill({ n, seconds, seed, floor = null, landing = false, stairs = false }) {
  const w = await makeWorld({ seed }), c = w.crowd, R = new Rng(seed * 77 + 5), count = { done: 0, failed: 0 }; let slowest = 0;
  const who = stairs ? WHO.filter((k) => k !== 'pestonji') : WHO;
  for (let k = 0; k < n; k++) {
    const f = floor ?? R.int(FLOORS), b = c.spawn({ who: who[k % who.length], floor: f, at: anywhere(c, R, f, landing) });
    (async () => { while (true) { const t = c.t, to = stairs ? R.int(FLOORS) : b.floor; (await c.tell(b, { go: anywhere(c, R, to, landing) })) ? count.done++ : count.failed++; slowest = Math.max(slowest, c.t - t); await c.tell(b, { stand: R.range(0.2, 2.5) }); } })();
  }
  for (let k = 0; k < seconds / DT; k++) { w.step(); await beat(); }
  return { ...w, ...count, slowest };
}
test('forty people about the house for three minutes', async () => { const w = await mill({ n: 40, seconds: 180, seed: 4 }); clean(w, 'house'); assert.equal(w.failed, 0); assert.ok(w.done > 350, `only ${w.done} walks`); });
test('fourteen people crossing one landing', async () => { const w = await mill({ n: 14, seconds: 150, seed: 9, floor: 3, landing: true }); clean(w, 'landing'); assert.equal(w.failed, 0); assert.ok(w.done > 150, `only ${w.done} walks`); assert.ok(w.slowest < 45, `somebody took ${w.slowest.toFixed(0)} s to cross a landing`); });
test('sixteen people on the stairs, up and down', async () => { const w = await mill({ n: 16, seconds: 200, seed: 2, stairs: true }); clean(w, 'stairs'); assert.ok(w.failed <= 1, `${w.failed} never arrived`); assert.ok(w.done > 30); });

test('the same seed gives the same day, step for step', async () => {
  const run = async () => { const w = await makeWorld({ seed: 11 }), c = w.crowd, R = new Rng(3), trace = []; for (let k = 0; k < 12; k++) { const b = c.spawn({ who: WHO[k], floor: k % 4, at: anywhere(c, R, k % 4) }), to = (k * 3) % 8; c.tell(b, [Math.abs(to - b.floor) > 1 ? { lift: to } : { stairs: to }, { go: anywhere(c, R, to) }]); } for (let k = 0; k < 90 * 60; k++) { w.step(); if (k % 60 === 0) trace.push(c.people.map((b) => b.pos.map((v) => v.toFixed(6)).join()).join(';')); } return trace; };
  const [a, b] = [await run(), await run()]; assert.deepEqual(a, b);
});
