// Loads one person's file and turns it into arrays the solver likes. Everybody with the same `who` shares this.
import * as T from '../../vendor/three.js';

/** Bones without three.js objects: the solver writes matrices straight into the texture the graphics card reads. */
export class FlatSkeleton extends T.Skeleton {
  constructor(n) { super([], []); this.count = n; const s = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4); this.boneMatrices = new Float32Array(s * s * 4); this.boneTexture = new T.DataTexture(this.boneMatrices, s, s, T.RGBAFormat, T.FloatType); this.boneTexture.needsUpdate = true; }
  update() {} computeBoneTexture() { return this; }
}

function plain(attr, size) { const o = new Float32Array(attr.count * size); for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) o[i * size + k] = attr.getComponent(i, k); return o; }

export async function loadModel(assets, who, weave) {
  const g = await assets.glb(`assets/people/${who}.glb`), mesh = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh[o.name.startsWith('lod') ? o.name : o.parent.name] = o; });
  const sk = mesh.lod0.skeleton, bones = sk.bones, n = bones.length, J = new Float32Array(n * 3), parent = new Int16Array(n), id = {}, m = new T.Matrix4(), v = new T.Vector3();
  bones.forEach((b, i) => { id[b.name] = i; v.setFromMatrixPosition(b.matrixWorld); J[i * 3] = v.x; J[i * 3 + 1] = v.y; J[i * 3 + 2] = v.z; }); bones.forEach((b, i) => { parent[i] = bones.indexOf(b.parent); });
  // The file stores positions as small integers; put them back into metres once, here.
  m.makeTranslation(J[0], J[1], J[2]).multiply(sk.boneInverses[0]); const scale = new T.Vector3().setFromMatrixScale(m), geo = {};
  for (const k of ['lod0', 'lod1']) {
    const s = mesh[k]?.geometry; if (!s) continue; const q = new T.BufferGeometry(), P = plain(s.attributes.position, 3); for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; }
    q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('normal', s.attributes.normal); q.setAttribute('uv', s.attributes.uv); q.setAttribute('skinIndex', s.attributes.skinIndex); q.setAttribute('skinWeight', s.attributes.skinWeight); q.setAttribute('info', s.attributes.color); q.setIndex(s.index);
    if (k === 'lod0' && s.morphAttributes.position) { q.morphTargetsRelative = true; q.morphAttributes.position = s.morphAttributes.position.map((a) => { const d = plain(a, 3); for (let i = 0; i < d.length; i += 3) { d[i] *= scale.x; d[i + 1] *= scale.y; d[i + 2] *= scale.z; } return new T.BufferAttribute(d, 3); }); }
    geo[k] = q;
  }
  const mat = mesh.lod0.material, x = g.parser?.json?.extras ?? {}; for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) t.anisotropy = assets.maxAniso ?? 4;
  return { who, n, J, parent, id, geo, morphs: mesh.lod0.morphTargetDictionary ?? {}, maps: { map: mat.map, normalMap: mat.normalMap, orm: mat.roughnessMap, weave }, extras: x, bones: bones.map((b) => b.name) };
}
