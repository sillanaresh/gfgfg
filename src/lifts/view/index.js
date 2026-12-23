// The machines you can see. Everything here only reads the simulation.
import * as T from '../../../vendor/three.js';
import { LIFTS, FLOORS } from '../../layout.js';
import { load } from './parts.js';
import { materials, ROOM } from './materials.js';
import { cages } from './cages.js';
import { landingGates } from './gates.js';
import { Signals } from './signals.js';
import { cabin } from './cabin.js';
import { hoist } from './hoist.js';

export async function create(ctx, lifts) {
  const { assets, scene, stage, env } = ctx, group = new T.Group(); group.name = 'lifts';
  // Each piece stands on its own: a missing file costs that piece, never the other two lifts.
  const miss = (what) => (e) => { console.error(`lifts: no ${what}`, e); return null; };
  const M = await materials(ctx), [cage, machine, ...cabs] = await Promise.all([load(assets, 'assets/lifts/cage.glb').catch(miss('cages')), load(assets, 'assets/lifts/machine.glb').catch(miss('machine room')), ...LIFTS.map((l, i) => cabin(ctx, lifts, M, i).catch(miss(`cabin for ${l.name}`)))]);
  const part = (what, make) => { try { return make(); } catch (e) { return miss(what)(e); } }, rooms = cabs.filter(Boolean);
  const slabs = part('cages', () => cages(cage, M, group)) ?? [], gates = part('gates', () => landingGates(M, group)), signals = part('signals', () => new Signals(ctx, lifts, M, group));
  for (const c of rooms) group.add(c.group);
  const ropes = part('ropes', () => hoist(ctx, lifts, M, machine, group, cabs.map((c) => c?.info.hitch ?? 2.7)));
  scene.add(group);
  const day = new T.Color(), warm = new T.Color(1, 0.72, 0.42), c = new T.Color(); let stamp = 0, next = 0;
  /** What a landing looks like to somebody standing in a lift: grey daylight from the sea side, or a yellow bulb. */
  const landing = (f) => { const lamps = env.lamps; day.copy(env.sky).lerp(env.horizon, 0.45).multiplyScalar((0.35 + 0.16 * env.sunPower) * (1 - 0.93 * lamps) * (f === 7 ? 1.7 : f === 0 ? 1.25 : 1)); return c.copy(warm).multiplyScalar(0.75 * lamps + 0.12).add(day); };
  stage.before.add(() => { for (const r of rooms) r.reflect(stage.renderer, scene, stamp); });
  return {
    group, slabs, materials: M, cabins: cabs, signals,
    update(dt) {
      signals?.update(dt);
      for (let f = 0; f < FLOORS; f++) { for (let i = 0; i < 3; i++) gates?.set(f * 3 + i, lifts.landingGate(f, i)); landing(f); for (const r of rooms) r.floorLight[f].copy(c); }
      landing(3); ROOM.uRoom.value.copy(c).multiplyScalar(1.15);
      for (const r of rooms) r.update(dt);
      ropes?.update(dt);
      if ((next -= dt) < 0) { next = 4; stamp++; }
    },
  };
}
