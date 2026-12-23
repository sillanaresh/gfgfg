// The iron: fronts, shafts, rails, and the edges of the slabs with their painted numbers.
import * as T from '../../../vendor/three.js';
import { FLOORS, FLOOR_Y, HEAD_Y, PIT_Y, GATE_Z, LIFTS } from '../../layout.js';
import { merged } from './parts.js';

export function cages(parts, M, group) {
  const M4 = new T.Matrix4(), ids = LIFTS.map((L) => L.id);
  const stamp = (mat, geos, ys, sy = null) => { const g = merged(geos); if (!g) return null; const o = new T.InstancedMesh(g, M.m[mat], ys.length); ys.forEach((y, k) => o.setMatrixAt(k, M4.makeScale(1, sy ? sy[k] : 1, 1).setPosition(0, y, 0))); o.castShadow = mat !== 'sign' && mat !== 'signbrass'; o.receiveShadow = true; o.computeBoundingSphere(); o.name = `cage ${mat}`; group.add(o); return o; };
  const each = (suffix, mat) => ids.map((id) => parts[id + suffix]?.[mat]);
  for (const mat of ['iron', 'brass', 'teak', 'steel', 'sign', 'signbrass']) stamp(mat, each('_front', mat), FLOOR_Y);
  // Shaft ironwork: one storey stretched a little for the tall ones.
  stamp('iron', each('_shaft', 'iron'), FLOOR_Y, FLOOR_Y.map((y, f) => ((FLOOR_Y[f + 1] ?? HEAD_Y) - y) / 3.4));
  const rail = []; for (let y = PIT_Y + 0.1; y < HEAD_Y - 0.2; y += 2.4) rail.push(y);
  for (const mat of ['iron', 'steel']) stamp(mat, each('_rail', mat), rail);
  // Everything that is there once or twice goes into a single mesh for each material.
  const once = {}, put = (name, y) => { for (const [mat, g] of Object.entries(parts[name] ?? {})) (once[mat] ??= []).push(g.clone().translate(0, y, 0)); };
  for (const id of ids) { put(`${id}_g`, 2.8); put(`${id}_t`, FLOOR_Y[7] + 2.8); for (let f = 0; f < FLOORS; f++) put(f === 0 ? `${id}_slabg` : f === 7 ? `${id}_slabt` : `${id}_slab`, FLOOR_Y[f]); }
  for (const [mat, l] of Object.entries(once)) { const o = new T.Mesh(merged(l), M.m[mat]); o.castShadow = o.receiveShadow = true; o.name = `slabs ${mat}`; group.add(o); }

  // Numbers: the floor you are coming to, painted low on the slab under it, where a liftman looks. Left of the middle, so the middle stays free.
  const pos = [], uv = [], idx = [], z = GATE_Z - 0.0675, slabs = [];
  for (let f = 0; f < FLOORS - 1; f++) LIFTS.forEach((L, i) => {
    const top = FLOOR_Y[f + 1] - 0.05, tall = f === 0, h = tall ? 0.46 : 0.38, w = h * 0.8, cx = L.x + L.gateW / 2 - w * 0.62 + ((f * 7 + i * 3) % 5) * 0.012, cy = top - h / 2 - 0.06 - ((f * 5 + i) % 3) * 0.02, k = pos.length / 3, u = (f + 1) / 8;
    // Seen from inside the shaft, right is left.
    pos.push(cx + w / 2, cy - h / 2, z, cx - w / 2, cy - h / 2, z, cx - w / 2, cy + h / 2, z, cx + w / 2, cy + h / 2, z); uv.push(u, 0, u + 0.125, 0, u + 0.125, 1, u, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    const y0 = tall ? 3.03 : FLOOR_Y[f] + 2.69, y1 = FLOOR_Y[f + 1] - 0.02, x0 = L.x - L.gateW / 2 + 0.02, x1 = cx - w / 2 - 0.02;
    slabs.push({ name: `slab-${f}-${L.id}`, floor: f, lift: i, centre: [(x0 + x1) / 2, (y0 + y1) / 2, GATE_Z - 0.068], w: x1 - x0, h: y1 - y0, normal: [0, 0, -1] });
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? -1 : 0)), 3)); g.setIndex(idx);
  const paint = M.dynamic(new T.MeshStandardMaterial({ color: 0x23453f, alphaMap: M.numbers, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const o = new T.Mesh(g, paint); o.receiveShadow = true; o.renderOrder = 1; o.name = 'floor numbers'; group.add(o);
  return slabs;
}
