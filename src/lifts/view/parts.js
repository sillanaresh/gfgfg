// Turns a packed model into plain geometries, grouped by name: parts['rani_front'].iron
import * as T from '../../../vendor/three.js';

/** Metres laid on from whichever side a face looks at, so one small tile covers everything at the same scale. */
export function boxUv(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    if (x > y && x > z) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); } else if (y > z) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
/** Undoes the packing: plain floats, in metres. */
export function unpack(mesh) {
  const src = mesh.geometry, g = new T.BufferGeometry();
  for (const [from, to] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['uv1', 'uv1']]) {
    const a = src.attributes[from]; if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(to, new T.BufferAttribute(out, a.itemSize));
  }
  g.setIndex(new T.BufferAttribute(Uint32Array.from(src.index.array), 1));
  mesh.updateWorldMatrix(true, false); g.applyMatrix4(mesh.matrixWorld);
  if (!g.attributes.uv) boxUv(g);
  return g;
}
export async function load(assets, path) {
  const glb = await assets.glb(path), parts = {};
  glb.scene.traverse((o) => { if (!o.isMesh) return; const [key, mat = o.material.name] = (o.userData.name ?? o.parent?.userData?.name ?? o.name).replace(/_\d+$/, '').split('.'); (parts[key] ??= {})[mat] = unpack(o); });
  return parts;
}
export const merged = (list) => { const l = list.filter(Boolean); if (!l.length) return null; const keep = Object.keys(l[0].attributes).filter((k) => l.every((g) => g.attributes[k])); for (const g of l) for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k); return l.length === 1 ? l[0] : T.mergeGeometries(l); };
