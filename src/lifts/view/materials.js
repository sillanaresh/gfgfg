// What everything is made of. One name, one material, shared by all three lifts and all eight floors.
import * as T from '../../../vendor/three.js';
const DIR = 'assets/lifts/tex/';

/** A small dark landing with a window on the sea side: something for brass and chrome to be shiny about. */
function surroundings(renderer) {
  const s = new T.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(9, 4, 7, 0, 1, 0, 0x4a4438, 0.55); box(8.8, 0.1, 6.8, 0, -0.9, 0, 0x5a2c20, 0.5); box(8.8, 0.1, 6.8, 0, 2.9, 0, 0xcfc4a8, 0.7);
  for (const x of [-2.6, 0, 2.6]) box(1.5, 1.7, 0.1, x, 1.1, 3.3, 0xcfe0e4, 5); box(0.5, 0.2, 0.5, -1.2, 2.6, 0.6, 0xffd9a0, 14); box(0.8, 2.2, 0.1, 3.6, 0.6, -3.3, 0x6b3f22, 0.8); box(1.6, 2.2, 0.1, -1.5, 0.4, -3.2, 0x0d1010, 1);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.03); g.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return rt.texture;
}

export async function materials(ctx) {
  const { assets, look, stage } = ctx, tex = (n, o) => assets.tex(DIR + n + '.webp', o), tile = { repeat: true }, data = { srgb: false, repeat: true };
  const [signs, teak, teakN, handled, iron, ironN, concrete, numbers] = await Promise.all([tex('signs'), tex('teak', tile), tex('teak_n', data), tex('handled', data), tex('iron', tile), tex('iron_n', data), tex('concrete', tile), tex('numbers', { srgb: false, flipY: true })]);
  const env = surroundings(stage.renderer), std = (o) => new T.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.55, ...o }), n = (k) => new T.Vector2(k, k);
  const m = {
    iron: std({ map: iron, normalMap: ironN, normalScale: n(0.22), roughnessMap: handled, roughness: 0.95, metalness: 0.25 }),
    brass: std({ color: 0xb8904c, roughnessMap: handled, roughness: 0.85, metalness: 1, envMapIntensity: 1 }),
    steel: std({ color: 0x8d8e8b, roughnessMap: handled, roughness: 0.95, metalness: 0.9, envMapIntensity: 0.8 }),
    chrome: std({ color: 0xc9cccb, roughnessMap: handled, roughness: 0.42, metalness: 1, envMapIntensity: 1 }),
    alu: std({ color: 0xa3a6a5, roughnessMap: handled, roughness: 1.0, metalness: 0.85, envMapIntensity: 0.8 }),
    teak: std({ map: teak, normalMap: teakN, normalScale: n(0.6), roughnessMap: handled, roughness: 0.8 }),
    concrete: std({ map: concrete, roughness: 0.95, envMapIntensity: 0.2 }),
    sign: std({ map: signs, roughnessMap: handled, roughness: 0.75 }),
    signbrass: std({ map: signs, roughnessMap: handled, roughness: 0.85, metalness: 0.85, envMapIntensity: 1 }),
    black: std({ color: 0x17181a, roughnessMap: handled, roughness: 0.8 }),
    ivory: std({ color: 0xd9cda8, roughness: 0.35 }),
  };
  for (const [k, v] of Object.entries(m)) { v.name = k; look.dynamic(v); }
  return { m, env, std, tex, handled, numbers, signs, dynamic: (mat, o) => { look.dynamic(mat, o); return mat; } };
}
