// The machines you can see. Everything here only reads the simulation.
import * as T from '../../../vendor/three.js';
import { LIFTS, FLOORS, CAB_FRONT_Z } from '../../layout.js';
import { load } from './parts.js';
import { materials } from './materials.js';
import { cages } from './cages.js';
import { landingGates } from './gates.js';
import { Signals } from './signals.js';

export async function create(ctx, lifts) {
  const { assets, scene } = ctx, group = new T.Group(); group.name = 'lifts';
  const [M, cage] = await Promise.all([materials(ctx), load(assets, 'assets/lifts/cage.glb')]);
  const slabs = cages(cage, M, group), gates = landingGates(M, group), signals = new Signals(ctx, lifts, M, group);
  const cabs = LIFTS.map((L) => { const m = new T.Mesh(new T.BoxGeometry(L.cab.w, L.cab.h, L.cab.d), new T.MeshStandardMaterial({ color: L.colour, side: T.BackSide })); group.add(m); return m; });
  scene.add(group);
  return {
    group, slabs, materials: M,
    update(dt) {
      signals.update(dt);
      for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 3; i++) gates.set(f * 3 + i, lifts.landingGate(f, i));
      lifts.cars.forEach((c, i) => cabs[i].position.set(c.x + c.shake[0], c.y + LIFTS[i].cab.h / 2, CAB_FRONT_Z - LIFTS[i].cab.d / 2));
    },
  };
}
