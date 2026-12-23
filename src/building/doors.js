// Parts of the building that move: flat doors, the lobby fan, the needles on the brass board.
import * as T from '../../vendor/three.js';
import { movingMaterial } from './material.js';

// Teak where the owner polishes it, paint where the landlord did.
const PAINT = { '0west': '#8fae9c', '1west': '#5f7f78', '1east': '#e4dfd0', '2east': '#7d8c94', '3west': '#4f8f88', '3east': '#8c8a7c', '4east': '#2e2a28', '7west': '#5b8a86', '7east': '#4f7f86', '5east': '#d9cfb4' };

export function doors({ layout: L, look, lifts, clock, ...rest }, model, layers, pics) {
  const door = Array.from({ length: L.FLOORS }, () => ({ west: { open: 0 }, east: { open: 0 } })), mat = look.dynamic(movingMaterial(rest, layers, pics)), objects = [];
  const find = (k) => model.children.find((o) => (o.userData.name ?? o.name) === 'doors/' + k)?.geometry;
  const items = []; for (let f = 0; f < L.FLOORS; f++) for (const side of ['west', 'east']) items.push({ s: door[f][side], side, paint: PAINT[f + side], x: L.DOORS[side].x, y: L.FLOOR_Y[f] + 0.014, z: L.DOORS[side].z0 + 0.037, was: -1 });
  const sets = [['teak', items.filter((d) => !d.paint)], ['paint', items.filter((d) => d.paint)]].map(([k, list]) => {
    const m = new T.InstancedMesh(find(k), mat, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((d, i) => m.setColorAt(i, new T.Color(d.paint ?? '#ffffff'))); objects.push(m); return { m, list };
  });
  const one = (k) => { const m = new T.Mesh(find(k), mat); m.castShadow = m.receiveShadow = true; objects.push(m); return m; };
  const fanY = L.FLOOR_Y[1] - L.SLAB - 0.95, fan = one('fan'), rod = one('rod'); rod.position.set(-0.4, fanY, -1.55); fan.position.copy(rod.position);
  const needles = [0, 1, 2].map((i) => { const m = one('needle'); m.position.set((L.LIFTS[2].x + L.LIFTS[2].shaftW / 2 + 4.0) / 2 + 0.02 + (i - 1) * 0.3933, 2.98 - 0.0885, L.GATE_Z + 0.066); m.castShadow = false; return m; });
  const M = new T.Matrix4(), R = new T.Matrix4(); let spin = 0;
  return {
    objects, door: (f, side) => door[f][side], fan: { speed: 1 },
    update(cars, t, dt) {
      for (const { m, list } of sets) {
        let dirty = false;
        list.forEach((d, i) => {
          if (d.s.open === d.was) return; d.was = d.s.open; dirty = true;
          // Shut: runs along +z from the hinge, brass outside. Open: folds back into the flat.
          const way = d.side === 'west' ? -1 : 1; M.makeTranslation(d.x + way * 0.025, d.y, d.z).multiply(R.makeRotationY(-Math.PI / 2 + way * d.s.open * 1.6)); if (d.side === 'east') M.multiply(R.makeScale(1, 1, 1)); m.setMatrixAt(i, M);
        });
        if (dirty) m.instanceMatrix.needsUpdate = true;
      }
      spin += dt * 9 * this.fan.speed; const w = 0.022 * this.fan.speed; rod.rotation.set(w * Math.sin(spin * 0.97), 0, w * Math.cos(spin * 1.03)); fan.rotation.set(rod.rotation.x * 1.6, spin, rod.rotation.z * 1.6);
      cars?.forEach((c, i) => { let f = 0; while (f < L.FLOORS - 2 && c.y >= L.FLOOR_Y[f + 1]) f++; const k = f + (c.y - L.FLOOR_Y[f]) / (L.FLOOR_Y[f + 1] - L.FLOOR_Y[f]), a = Math.PI / 2 - (k + 0.5) / 8 * Math.PI; needles[i].rotation.z += (a - needles[i].rotation.z) * Math.min(1, dt * 6); });
    },
  };
}
