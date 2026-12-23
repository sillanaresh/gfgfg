// The flat doors. Hinged at the back jamb, they swing into the flat.
import * as T from '../../vendor/three.js';

export function doors({ layout: L }, material) {
  const door = Array.from({ length: L.FLOORS }, () => ({ west: { open: 0 }, east: { open: 0 } })), items = [];
  const geo = new T.BoxGeometry(0.88, 2.08, 0.042).translate(0.44, 1.05, 0); 
  const mat = new T.MeshStandardMaterial({ color: 0x5a3420, roughness: 0.5 });
  const mesh = new T.InstancedMesh(geo, mat, L.FLOORS * 2); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  for (let f = 0; f < L.FLOORS; f++) for (const side of ['west', 'east']) items.push({ s: door[f][side], side, x: L.DOORS[side].x, y: L.FLOOR_Y[f] + 0.012, z: L.DOORS[side].z0 + 0.036, was: -1 });
  const M = new T.Matrix4(), R = new T.Matrix4();
  return {
    objects: [mesh], door: (f, side) => door[f][side],
    update() {
      let dirty = false;
      items.forEach((d, i) => {
        if (d.s.open === d.was) return; d.was = d.s.open; dirty = true;
        // Shut: runs along +z from the hinge. Open: folds back into the room.
        const way = d.side === 'west' ? -1 : 1; M.makeTranslation(d.x + way * 0.02, d.y, d.z).multiply(R.makeRotationY(-Math.PI / 2 + way * d.s.open * 1.62)); mesh.setMatrixAt(i, M);
      });
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
