// Things in hands. Small, plain, worn.
import * as T from '../../vendor/three.js';
const mats = new Map(), M = (look, c, rough = 0.7, metal = 0) => { const k = `${c}|${rough}|${metal}`; if (!mats.has(k)) mats.set(k, look.dynamic(new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }), { interior: true })); return mats.get(k); };
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cyl = (r, R, h, n = 14) => new T.CylinderGeometry(r, R, h, n), box = (w, h, d, r = 0.008) => new T.RoundedBoxGeometry(w, h, d, 2, r);
const handle = (w, h, r = 0.008) => new T.TubeGeometry(new T.CatmullRomCurve3([[-w, 0, 0], [-w * 0.9, h * 0.75, 0], [0, h, 0], [w * 0.9, h * 0.75, 0], [w, 0, 0]].map((p) => new T.Vector3(...p))), 14, r, 7);
// Each entry: list of [geometry, colour, roughness, metal]. Origin is the grip; y is up, z is the way the person faces.
const KIT = {
  stick: () => [[at(cyl(0.011, 0.009, 0.84), 0, -0.44, 0), 0x4a2c18, 0.55], [at(handle(0.05, 0.055, 0.012), 0.05, -0.03, 0, 0, Math.PI / 2, 0), 0x4a2c18, 0.5], [at(cyl(0.013, 0.013, 0.03), 0, -0.85, 0), 0x222222, 0.9]],
  doctorbag: () => [[at(box(0.16, 0.22, 0.34, 0.035), 0, -0.24, 0), 0x3a2115, 0.5], [at(box(0.05, 0.04, 0.32, 0.012), 0, -0.13, 0), 0x2a180f, 0.45], [at(handle(0.07, 0.1), 0, -0.11, 0, 0, Math.PI / 2, 0), 0x2a180f, 0.5], [at(box(0.022, 0.03, 0.03, 0.004), 0.03, -0.13, 0), 0xb08a45, 0.35, 0.8]],
  briefcase: () => [[at(box(0.1, 0.32, 0.43, 0.018), 0, -0.22, 0), 0x2b2a2c, 0.5], [at(handle(0.06, 0.05), 0, -0.06, 0, 0, Math.PI / 2, 0), 0x18181a, 0.5], [at(box(0.012, 0.02, 0.035, 0.003), 0.052, -0.09, 0.12), 0xc0b48c, 0.3, 0.9], [at(box(0.012, 0.02, 0.035, 0.003), 0.052, -0.09, -0.12), 0xc0b48c, 0.3, 0.9]],
  trunk: () => [[at(box(0.24, 0.32, 0.56, 0.012), 0, -0.25, 0), 0x47605a, 0.55, 0.25], [at(box(0.246, 0.02, 0.566, 0.004), 0, -0.155, 0), 0x2f403c, 0.5, 0.3], [at(handle(0.055, 0.06), 0, -0.09, 0, 0, Math.PI / 2, 0), 0x25201b, 0.6], [at(box(0.012, 0.06, 0.04, 0.003), 0.122, -0.17, 0), 0x9a8a5c, 0.4, 0.8]],
  umbrella: () => [[at(cyl(0.006, 0.004, 0.86), 0, -0.4, 0), 0x202022, 0.4, 0.6], [at(cyl(0.012, 0.034, 0.56, 9), 0, -0.4, 0), 0x17171b, 0.85], [at(handle(0.035, 0.05, 0.009), 0.035, 0.02, 0, 0, Math.PI / 2, 0), 0x5c3a1e, 0.5]],
  satchel: () => [[at(box(0.09, 0.23, 0.27, 0.02), 0, 0, 0), 0x7a4a2a, 0.7], [at(box(0.012, 0.15, 0.272, 0.005), 0.048, 0.04, 0), 0x68391f, 0.65]],
  stopwatch: () => [[at(cyl(0.026, 0.026, 0.012, 20), 0, -0.05, 0.03, Math.PI / 2), 0xc9c6bb, 0.25, 0.9], [at(cyl(0.022, 0.022, 0.002, 20), 0, -0.05, 0.037, Math.PI / 2), 0xf2ecd9, 0.5]],
  notebook: () => [[at(box(0.13, 0.19, 0.02, 0.004), 0, -0.05, 0.05), 0x7a2f28, 0.8], [at(box(0.122, 0.182, 0.014, 0.002), 0.004, -0.05, 0.05), 0xe4d8b8, 0.95]],
  parcels: () => [[at(box(0.3, 0.16, 0.24, 0.006), 0, 0.06, 0.02), 0xb08a5c, 0.95], [at(box(0.24, 0.1, 0.2, 0.006), 0.02, 0.19, 0.01, 0, 0.15), 0xc7a878, 0.95], [at(box(0.304, 0.008, 0.02, 0.002), 0, 0.143, 0.02), 0xd9d0b8, 0.9]],
  lunchbag: () => [[at(cyl(0.062, 0.062, 0.2, 18), 0, -0.2, 0), 0xb9bcc0, 0.32, 0.9], [at(cyl(0.064, 0.064, 0.008, 18), 0, -0.17, 0), 0x8e9196, 0.3, 0.9], [at(cyl(0.064, 0.064, 0.008, 18), 0, -0.235, 0), 0x8e9196, 0.3, 0.9], [at(handle(0.065, 0.1, 0.004), 0, -0.1, 0), 0xa0a3a8, 0.3, 0.9]],
  tiffins: () => { const o = [[at(box(0.46, 0.05, 1.5, 0.008), 0, 0, 0), 0x7b5a38, 0.85], [at(box(0.03, 0.09, 1.5, 0.006), 0.23, 0.04, 0), 0x6a4b2e, 0.85], [at(box(0.03, 0.09, 1.5, 0.006), -0.23, 0.04, 0), 0x6a4b2e, 0.85]]; for (let i = 0; i < 16; i++) o.push([at(cyl(0.066, 0.066, 0.2 + (i * 7 % 3) * 0.02, 14), i % 2 ? 0.1 : -0.1, 0.13, -0.62 + (i >> 1) * 0.177), [0xb9bcc0, 0xa9acae, 0xc4bfae][i % 3], 0.34, 0.85]); return o; },
  frame: () => { const o = []; for (const x of [-0.24, 0.24]) { o.push([at(cyl(0.012, 0.012, 0.78), x, -0.38, 0.2), 0xb4b7ba, 0.35, 0.9], [at(cyl(0.012, 0.012, 0.78), x, -0.38, -0.14), 0xb4b7ba, 0.35, 0.9], [at(cyl(0.017, 0.017, 0.36), x, 0.01, 0.03, Math.PI / 2), 0x35322e, 0.8]); } o.push([at(cyl(0.011, 0.011, 0.48), 0, -0.05, 0.2, 0, 0, Math.PI / 2), 0xb4b7ba, 0.35, 0.9], [at(cyl(0.011, 0.011, 0.48), 0, -0.4, 0.2, 0, 0, Math.PI / 2), 0xb4b7ba, 0.35, 0.9]); return o; },
};
// Half as wide, where it starts and ends below the grip, half as long: what has to stay clear of the leg.
const BULK = { doctorbag: [0.08, 0.1, 0.36, 0.17], briefcase: [0.055, 0.05, 0.39, 0.22], trunk: [0.125, 0.08, 0.42, 0.29], umbrella: [0.036, 0, 0.82, 0.04], lunchbag: [0.066, 0.02, 0.31, 0.07] };
const built = new Map();
export function hold(name, actor, look, scene) {
  if (!KIT[name]) return { name, side: null, follow() {}, dispose() {} };
  if (!built.has(name)) { const by = new Map(); for (const [g, c, r, m] of KIT[name]()) { const k = `${c}|${r}|${m ?? 0}`; (by.get(k) ?? by.set(k, []).get(k)).push(g.toNonIndexed()); } built.set(name, [...by].map(([k, g]) => { const [c, r, m] = k.split('|').map(Number); for (const x of g) for (const a of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(a)) x.deleteAttribute(a); return [T.mergeGeometries(g), M(look, c, r, m)]; })); }
  const g = new T.Group(); for (const [geo, mat] of built.get(name)) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); } scene.add(g);
  const b = actor.body, side = b.w?.cast?.side ?? 'R', p = new T.Vector3(), q = new T.Vector3(), centre = ['tiffins', 'frame', 'satchel', 'parcels'].includes(name); let swing = 0, sv = 0;
  return {
    name, side: centre ? null : side, bulk: BULK[name],
    follow(a) {
      if (name === 'tiffins') { a.joint('head', p); g.position.set(p.x, p.y + 0.24 * a.scale, p.z); g.rotation.set(0, b.ry, 0); return; }
      if (name === 'frame') { g.position.set(b.pos[0] + Math.sin(b.ry) * 0.36, a.y + 0.78, b.pos[2] + Math.cos(b.ry) * 0.36); g.rotation.set(0, b.ry, 0); return; }
      if (name === 'satchel') { a.joint('spine1', p); g.position.set(p.x - Math.cos(b.ry) * (0.165 * a.scale + 0.055), p.y - 0.06, p.z + Math.sin(b.ry) * (0.165 * a.scale + 0.055)); g.rotation.set(0, b.ry, 0.05); return; }
      if (name === 'parcels') { a.joint('chest', p); g.position.set(p.x + Math.sin(b.ry) * 0.3, p.y - 0.24, p.z + Math.cos(b.ry) * 0.3); g.rotation.set(0, b.ry, 0); return; }
      a.joint('hand' + side, p); a.joint('middle2' + side, q); p.lerp(q, 0.8); const ax = -(b.speed ?? 0) * 0.05; sv += (-(swing - ax) * 60 - sv * 6) / 60; swing += sv / 60; g.position.copy(p); g.rotation.set(name === 'stick' ? 0 : swing, b.ry, 0, 'YXZ');
    },
    dispose() { g.removeFromParent(); },
  };
}
