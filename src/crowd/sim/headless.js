// The whole building with nobody watching: real layout, real lifts, real cast. For tests.
import { readFileSync, existsSync } from 'node:fs';
import { Bus } from '../../core/bus.js';
import { cast, gestures } from '../../people/cast.js';
import { create as createLifts } from '../../lifts/index.js';
import { mergeFloors } from './merge.js';
import { Crowd } from './crowd.js';
import { Audit } from './audit.js';

const root = new URL('../../../', import.meta.url), read = (p) => (existsSync(new URL(p, root)) ? JSON.parse(readFileSync(new URL(p, root))) : null);
export const DT = 1 / 60;
export async function makeWorld({ seed = 1978, rule = 'soonest' } = {}) {
  const bus = new Bus(), ctx = { bus, people: { cast }, crowd: null }, floors = mergeFloors(read('assets/building/layout.json'), read('assets/rooms/solids.json'));
  const err = console.error; console.error = () => {}; const lifts = await createLifts(ctx); console.error = err;       // it says that it has no pictures
  lifts.setRule(rule);
  const crowd = ctx.crowd = new Crowd({ floors, extra: lifts.solids, cast, lifts, bus, seed }); crowd.gestures = gestures; 
  const open = {}, audit = new Audit({ floors, extra: lifts.solids, cast, lifts, door: (f, side) => open[f + side] }), served = [];
  crowd.onDoor = (d) => { open[d.f + d.side] = d.open; }; crowd.doorways.forEach(crowd.onDoor);
  bus.on('served', (e) => served.push(e));
  return { crowd, lifts, bus, audit, served, floors, cast, step() { crowd.step(DT); audit.step(crowd.people, DT, crowd.t); lifts.step(DT); }, run(seconds, each) { for (let n = Math.round(seconds / DT); n > 0; n--) { this.step(); if (each?.() === false) return; } } };
}
