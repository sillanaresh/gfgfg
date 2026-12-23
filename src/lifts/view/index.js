// Placeholder while the real machines are being built.
import * as T from '../../../vendor/three.js';
import { LIFTS, CAB_FRONT_Z } from '../../layout.js';
export async function create(ctx, lifts) {
  const group = new T.Group(); ctx.scene.add(group);
  const cabs = LIFTS.map((L) => { const m = new T.Mesh(new T.BoxGeometry(L.cab.w, L.cab.h, L.cab.d), new T.MeshStandardMaterial({ color: L.colour, side: T.BackSide })); group.add(m); return m; });
  return { group, slabs: [], update() { lifts.cars.forEach((c, i) => cabs[i].position.set(c.x + c.shake[0], c.y + LIFTS[i].cab.h / 2, CAB_FRONT_Z - LIFTS[i].cab.d / 2)); } };
}
