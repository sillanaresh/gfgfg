// What everything is made of. One name, one material, shared by all three lifts and all eight floors.
import * as T from '../../../vendor/three.js';
import { FLOOR_Y } from '../../layout.js';
const DIR = 'assets/lifts/tex/';

/** A small dark landing with a window on the sea side: something for brass and chrome to be shiny about. */
function surroundings(renderer) {
  const s = new T.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(9, 4, 7, 0, 1, 0, 0x4a4438, 0.55); box(8.8, 0.1, 6.8, 0, -0.9, 0, 0x5a2c20, 0.5); box(8.8, 0.1, 6.8, 0, 2.9, 0, 0xcfc4a8, 0.7);
  for (const x of [-2.6, 0, 2.6]) box(1.5, 1.7, 0.1, x, 1.1, 3.3, 0xcfe0e4, 5); box(0.5, 0.2, 0.5, -1.2, 2.6, 0.6, 0xffd9a0, 14); box(0.8, 2.2, 0.1, 3.6, 0.6, -3.3, 0x6b3f22, 0.8); box(1.6, 2.2, 0.1, -1.5, 0.4, -3.2, 0x0d1010, 1);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.03); g.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return rt.texture;
}

/** Adds a few lines to a material without treading on whoever got there first. swaps: [[chunk, replacement], …] */
export function patch(m, key, uniforms, vert, frag) {
  const before = m.onBeforeCompile, was = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => { before?.call(m, s, r); Object.assign(s.uniforms, uniforms); for (const [a, b] of vert) s.vertexShader = s.vertexShader.replace(a, b); for (const [a, b] of frag) s.fragmentShader = s.fragmentShader.replace(a, b); };
  m.customProgramCacheKey = () => key + (was?.() ?? ''); return m;
}
/** The stock light-map lines, with the soft light from the reflections picture turned down by hand. */
export const envScaled = (k) => T.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', `irradiance += getIBLIrradiance( geometryNormal )*${k};`);
// How bright the room is that brass has to be shiny about, and where hands have been: paint goes first at the height of a hand.
export const ROOM = { uRoom: { value: new T.Color(1, 1, 1) }, uFloors: { value: new Float32Array(FLOOR_Y) }, uHands: { value: null } };
const HAND_V = [['#include <common>', '#include <common>\nvarying vec3 vHand; uniform float uFloors[8];'], ['#include <project_vertex>', `#include <project_vertex>
  { vec4 hw=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    hw=instanceMatrix*hw;
  #endif
    hw=modelMatrix*hw; float hy=hw.y; for(int k=7;k>=0;k--) if(hw.y>=uFloors[k]-.3){ hy=hw.y-uFloors[k]; break; } vHand=vec3(hw.x,hy,hw.z); }`]];
/** Dirt settles in the low places of metal and dulls it. */
export const TARNISH = '#ifdef USE_ROUGHNESSMAP\n { float tn=texture2D(roughnessMap,vRoughnessMapUv*1.7).b; if(metalness>.5){ diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.46,.40),tn); roughnessFactor=min(1.,roughnessFactor+.22*tn); } else diffuseColor.rgb*=1.-.16*tn; }\n#endif\n';
const HAND_F = (wear) => [['#include <common>', '#include <common>\nvarying vec3 vHand; uniform sampler2D uHands; uniform vec3 uRoom;'], ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + TARNISH + (wear ? 'float hand=exp(-pow((vHand.y-1.1)/.24,2.))+.8*exp(-pow((vHand.y-.12)/.13,2.)); vec3 hn=texture2D(uHands,vHand.xy*vec2(1.7,.9)+vHand.zz).rgb; float bare=smoothstep(.62,.86,hand*.62+hn.g*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.165,.13),bare*.85); roughnessFactor=mix(roughnessFactor,.36,bare);' : '')],
  ['#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (wear ? 'metalnessFactor=mix(metalnessFactor,.85,bare);' : '')], ['#include <lights_fragment_maps>', envScaled('uRoom*.3') + '\n#if defined(USE_ENVMAP) && defined(STANDARD)\n radiance*=uRoom;\n#endif\n']];

export async function materials(ctx) {
  const { assets, look, stage } = ctx, tex = (n, o) => assets.tex(DIR + n + '.webp', o), tile = { repeat: true }, data = { srgb: false, repeat: true };
  const [signs, teak, teakN, handled, iron, concrete, numbers] = await Promise.all([tex('signs'), tex('teak', tile), tex('teak_n', data), tex('handled', data), tex('iron', tile), tex('concrete', tile), tex('numbers', { srgb: false, flipY: true })]);
  const env = surroundings(stage.renderer), std = (o) => new T.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.55, ...o }), n = (k) => new T.Vector2(k, k);
  const m = {
    iron: std({ map: iron, roughnessMap: handled, roughness: 0.72, metalness: 0.3 }),
    brass: std({ color: 0x9a7642, roughnessMap: handled, roughness: 0.9, metalness: 0.95, envMapIntensity: 0.9 }),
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
  ROOM.uHands.value = handled;
  for (const [k, v] of Object.entries(m)) { v.name = k; look.dynamic(v); patch(v, k === 'iron' ? 'iron-worn' : 'roomy', ROOM, HAND_V, HAND_F(k === 'iron')); }
  return { m, env, std, tex, handled, teak, teakN, numbers, signs, dynamic: (mat, o) => { look.dynamic(mat, o); return mat; } };
}
