// All surfaces share one lighting recipe, added to the engine's own shader:
//  - every floor has its own lamps, looked up by height, so 20 rooms can be lit
//    at once for the price of one
//  - every cab carries its own light, which spills out when the doors open
//  - polished floors mirror the room
import * as T from '../../vendor/three.js';
import { FLOORS, H, CAR_X, CAB, DOOR_W, DOOR_H } from '../config.js';
import { canvasTexture } from './textures.js';

export const LAMPS = 4; // lamps per floor
const lampData = new Float32Array(LAMPS * 2 * FLOORS * 4);
const lampTex = new T.DataTexture(lampData, LAMPS * 2, FLOORS, T.RGBAFormat, T.FloatType);
lampTex.needsUpdate = true;

export const U = {
  uLamps: { value: lampTex },
  uLampGain: { value: 1 },
  uCab: { value: CAR_X.map(() => new T.Vector4(0, 0, 0, 0)) }, // height, light, door opening, floor height
  uCabCol: { value: new T.Color(1, 0.86, 0.66) },
  uTime: { value: 0 },
  uNight: { value: 0 },
  uEnvRoom: { value: 1 },
  uRefl: { value: null },
  uReflMat: { value: new T.Matrix4() },
  uReflOn: { value: 0 },
  uReflSize: { value: new T.Vector2(1, 1) },
  uXray: { value: 0 },
  uWet: { value: 0 },
};

export function setLamp(floor, i, { pos, color, power }) {
  const o = ((floor - 1) * LAMPS * 2 + i * 2) * 4;
  const c = color instanceof T.Color ? color : new T.Color(color);
  lampData.set([pos[0], pos[1], pos[2], 1], o);
  lampData.set([c.r * power, c.g * power, c.b * power, 1], o + 4);
  lampTex.needsUpdate = true;
}
export function scaleLamp(floor, i, k) {
  const o = ((floor - 1) * LAMPS * 2 + i * 2) * 4 + 7;
  if (lampData[o] !== k) { lampData[o] = k; lampTex.needsUpdate = true; }
}

const PARS = /* glsl */`
varying vec3 vWP;
uniform highp sampler2D uLamps;
uniform float uLampGain, uEnvRoom, uTime, uNight, uReflOn, uXray;
uniform vec4 uCab[4];
uniform vec3 uCabCol;
uniform sampler2D uRefl;
uniform mat4 uReflMat;
uniform vec2 uReflSize;
const float CARX[4] = float[4](${CAR_X.map((x) => x.toFixed(3)).join(',')});
float inRoom(vec3 p){ return step(-12.4,p.x)*step(p.x,12.4)*step(-0.36,p.z)*step(p.z,10.4)*step(-.3,p.y); }
`;

const LIGHTS = /* glsl */`
float cabShade = 1.;
{
  vec3 wN = inverseTransformDirection(normal, viewMatrix);
  vec3 P = vWP + wN*.01;
  float room = inRoom(P);
  #ifndef NO_LAMPS
  if (room > .5) {
    int fl = clamp(int(floor(P.y/${H.toFixed(2)}+.0005)),0,${FLOORS - 1});
    vec3 base = vec3(0., float(fl)*${H.toFixed(2)}, 0.);
    float keepR = material.roughness; material.roughness = max(keepR, .46); // lamps are broad, not pinpoints
    for (int i=0;i<${LAMPS};i++){
      vec4 a = texelFetch(uLamps, ivec2(i*2,fl), 0), b = texelFetch(uLamps, ivec2(i*2+1,fl), 0);
      vec3 L = base + a.xyz - P; float d2 = dot(L,L);
      float w = 1. - d2*d2/(150.*150.); if (w<=0.) continue;
      directLight.color = b.rgb*b.a*uLampGain*w*w/(d2+1.1);
      directLight.direction = normalize((viewMatrix*vec4(L,0.)).xyz);
      directLight.visible = true;
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
    material.roughness = keepR;
    // Light falling out of open lift doors: a soft-edged doorway shape.
    if (P.z < 5.5 && P.z > -.2) for (int i=0;i<4;i++){
      vec4 c = uCab[i]; if (c.z < .02 || abs(c.w-base.y) > .5) continue;
      vec3 S = vec3(CARX[i], c.x+2.15, ${(CAB.z + 0.35).toFixed(2)}); vec3 L = S-P; float d2=dot(L,L);
      float t = (-.15-P.z)/(L.z-.0001); vec2 q = P.xy+L.xy*t - vec2(CARX[i], base.y);
      float hw = ${(DOOR_W / 2).toFixed(3)}*c.z; float soft = .03+.09*P.z;
      float m = smoothstep(hw+soft,hw-soft,abs(q.x))*smoothstep(${DOOR_H.toFixed(2)}+soft,${DOOR_H.toFixed(2)}-soft,q.y);
      if (m<=0.) continue;
      directLight.color = uCabCol*c.y*m*3.2/(d2+.8);
      directLight.direction = normalize((viewMatrix*vec4(L,0.)).xyz);
      directLight.visible = true;
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
  if (P.z < -.12 && P.z > -3.2) {
    int k = P.x < -3.7 ? 0 : P.x < 0. ? 1 : P.x < 3.7 ? 2 : 3;
    vec4 c = uCab[k]; float y = P.y-c.x;
    float inside = smoothstep(-.12,-.02,y)*smoothstep(2.75,2.55,y)*step(abs(P.x-CARX[k]),1.12);
    if (inside > 0.) {
      vec3 S = vec3(CARX[k], c.x+2.42, ${CAB.z.toFixed(2)}); vec3 L = S-P; float d2 = dot(L,L);
      cabShade = mix(1., .3, inside);
      directLight.color = uCabCol*c.y*inside*2.3/(d2+.55);
      directLight.direction = normalize((viewMatrix*vec4(L,0.)).xyz);
      directLight.visible = true;
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      irradiance = irradiance*cabShade + uCabCol*c.y*inside*.5;
    }
  }
  #endif
}
`;

const REFLECT = /* glsl */`
radiance *= mix(1., cabShade, .75);
#ifdef MIRROR
if (uReflOn > .5) {
  vec4 rc = uReflMat*vec4(vWP,1.); vec2 ruv = rc.xy/rc.w;
  vec3 wn = inverseTransformDirection(normal, viewMatrix); ruv += wn.xz*.05;
  float lod = clamp(material.roughness*MIRROR,0.,6.);
  vec2 o = exp2(lod)*.6/uReflSize;
  vec3 r = textureLod(uRefl,ruv,lod).rgb*.4 + (textureLod(uRefl,ruv+vec2(o.x,o.y),lod).rgb+textureLod(uRefl,ruv+vec2(-o.x,o.y),lod).rgb+textureLod(uRefl,ruv+vec2(o.x,-o.y),lod).rgb+textureLod(uRefl,ruv-o,lod).rgb)*.15;
  radiance = r;
  #ifdef USE_CLEARCOAT
  clearcoatRadiance = r;
  #endif
}
#endif
`;

let cache = 0;
export function patch(mat, o = {}) {
  const id = JSON.stringify({ ...o, uniforms: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nuniform float uTime;\n${o.vPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vBegin || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix*wq;
        #endif
          vWP = (modelMatrix*wq).xyz; }\n${o.vEnd || ''}`);
    let f = s.fragmentShader;
    const defs = `${o.lamps === false ? '#define NO_LAMPS\n' : ''}${o.mirror ? `#define MIRROR ${o.mirror.toFixed(2)}\n` : ''}`;
    f = f.replace('#include <common>', `${defs}#include <common>\n${PARS}\n${o.fPars || ''}`);
    if (o.polish) f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
      #ifdef USE_MAP
        roughnessFactor = mix(${o.polish[0].toFixed(3)}, ${o.polish[1].toFixed(3)}, sampledDiffuseColor.a);
      #endif`);
    if (o.fColor) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor}`);
    if (o.fRough) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fRough}`);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal}`);
    if (o.fEmit) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fEmit}`);
    f = f.replace('#include <lights_fragment_begin>', `${T.ShaderChunk.lights_fragment_begin}\n${LIGHTS}`);
    f = f.replace('#include <lights_fragment_maps>', `${T.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', 'irradiance += getIBLIrradiance( geometryNormal ) * mix(1., uEnvRoom, inRoom(vWP)) * cabShade;')}\n${REFLECT}`);
    if (o.fEnd) f = f.replace('#include <opaque_fragment>', `${o.fEnd}\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `lobby:${id}`;
  mat.userData.patched = ++cache;
  return mat;
}

const std = (p, o) => patch(new T.MeshStandardMaterial(p), o);
const phys = (p, o) => patch(new T.MeshPhysicalMaterial(p), o);

export function makeMaterials(tex) {
  const bump = (scale, t = tex.bumpFine) => ({ bumpMap: t, bumpScale: scale });
  const M = {
    marble: std({ map: tex.marble, envMapIntensity: 1 }, { polish: [0.5, 0.16] }),
    marbleDark: std({ map: tex.marbleDark }, { polish: [0.5, 0.12] }),
    marbleGreen: std({ map: tex.marbleGreen }, { polish: [0.5, 0.12] }),
    floorTile: phys({ map: tex.floorTile, ior: 1.95 }, { polish: [0.6, 0.1], mirror: 13 }),
    floorDark: phys({ map: tex.marbleDark, ior: 1.95 }, { polish: [0.5, 0.08], mirror: 13 }),
    floorGreen: phys({ map: tex.marbleGreen, ior: 1.9 }, { polish: [0.5, 0.1], mirror: 13 }),
    floorCheck: phys({ map: tex.checker, ior: 1.9 }, { polish: [0.5, 0.1], mirror: 13 }),
    floorTerrazzo: phys({ map: tex.terrazzo, ior: 1.8 }, { polish: [0.6, 0.16], mirror: 12 }),
    floorParquet: phys({ map: tex.parquet, ior: 1.75 }, { polish: [0.75, 0.24], mirror: 10 }),
    floorPool: phys({ map: tex.poolTile, ior: 1.8 }, { polish: [0.6, 0.12], mirror: 12 }),
    floorIce: phys({ color: 0xcfe6f5, roughness: 0.14, ior: 1.8 }, { mirror: 12 }),
    floorBlack: phys({ color: 0x0b0a10, roughness: 0.16, ior: 2.0 }, { mirror: 13 }),
    floorWhite: phys({ color: 0xe9e6df, roughness: 0.22, ior: 1.7 }, { mirror: 12 }),
    terrazzo: std({ map: tex.terrazzo }, { polish: [0.7, 0.3] }),
    walnut: std({ map: tex.walnut, ...bump(0.4) }, { polish: [0.72, 0.36] }),
    oak: std({ map: tex.oak }, { polish: [0.75, 0.42] }),
    parquet: std({ map: tex.parquet }, { polish: [0.75, 0.3] }),
    brass: std({ map: tex.brushed, color: 0xd99f58, metalness: 0.86 }, { polish: [0.54, 0.34] }),
    brassPolished: std({ color: 0xdcb272, metalness: 1, roughness: 0.17 }),
    brassDark: std({ map: tex.brushed, color: 0x8d6236, metalness: 0.86 }, { polish: [0.56, 0.38] }),
    bronze: std({ color: 0x5a3f26, metalness: 0.9, roughness: 0.42 }),
    steel: std({ map: tex.brushed, color: 0xb9bcc0, metalness: 1 }, { polish: [0.46, 0.28] }),
    chrome: std({ color: 0xe8eaee, metalness: 1, roughness: 0.08 }),
    iron: std({ color: 0x25262a, metalness: 0.7, roughness: 0.5 }),
    plaster: std({ color: 0xf0e4d1, roughness: 0.92 }),
    ceiling: std({ color: 0xf3eadc, roughness: 0.95 }),
    concrete: std({ map: tex.concrete, color: 0xb9b2a8 }, { polish: [0.95, 0.7] }),
    brick: std({ map: tex.brick, ...bump(1.2) }, { polish: [0.95, 0.8] }),
    whiteTile: std({ map: tex.whiteTile }, { polish: [0.5, 0.14] }),
    poolTile: std({ map: tex.poolTile }, { polish: [0.4, 0.12] }),
    sand: std({ map: tex.sand, bumpMap: tex.sand, bumpScale: 2 }, { polish: [0.98, 0.9] }),
    snow: std({ map: tex.snow, ...bump(1.5) }, { polish: [0.9, 0.5] }),
    grass: std({ map: tex.grass, ...bump(2) }, { polish: [1, 0.9] }),
    bark: std({ map: tex.bark, bumpMap: tex.bark, bumpScale: 3 }, { polish: [1, 0.8] }),
    glass: std({ color: 0xcfdedb, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.13, envMapIntensity: 1.5, depthWrite: false }, { fEnd: 'diffuseColor.a = mix(.045, .55, pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.2));' }),
    glassDark: std({ color: 0x22333a, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.45, depthWrite: false }),
    window: std({ color: 0x1c2932, roughness: 0.08, metalness: 0.6 }, { fEmit: 'totalEmissiveRadiance += vec3(1., .64, .32)*(.05 + uNight*1.1);' }),
    screen: std({ color: 0x0a0b0e, roughness: 0.18, metalness: 0.2 }),
    black: std({ color: 0x121114, roughness: 0.55 }),
    white: std({ color: 0xf4f1ea, roughness: 0.6 }),
  };
  M.glass.userData.noShadow = M.glassDark.userData.noShadow = true;
  const cached = new Map();
  const keyed = (k, make) => { if (!cached.has(k)) cached.set(k, make()); return cached.get(k); };
  M.paint = (color, roughness = 0.55, metalness = 0) => keyed(`p${color}|${roughness}|${metalness}`, () => std({ color, roughness, metalness }));
  M.fabric = (color) => keyed(`f${color}`, () => std({ map: tex.fabric, color, bumpMap: tex.fabric, bumpScale: 1.2 }, { polish: [0.98, 0.85] }));
  M.carpet = (color) => keyed(`c${color}`, () => std({ map: tex.carpet, color, bumpMap: tex.carpet, bumpScale: 2 }, { polish: [1, 1] }));
  M.glow = (color, power = 3) => keyed(`g${color}|${power}`, () => {
    const m = std({ color: 0x000000, emissive: color, emissiveIntensity: power, roughness: 1 }, { lamps: false });
    m.userData.noShadow = true; m.userData.glow = power;
    return m;
  });
  M.image = (map, { glow = 0, rough = 0.6 } = {}) => {
    const m = std(glow ? { color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, roughness: rough } : { map, roughness: rough });
    return m;
  };
  // Soft pools of light on walls, as thrown by a downlight.
  const washTex = canvasTexture(128, 256, (g, w, h) => {
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = y / h, u = (x / w - 0.5) * 2, half = 0.16 + 0.8 * Math.sqrt(v), e = Math.max(0, 1 - Math.pow(Math.abs(u) / half, 3));
      const a = e * e * Math.pow(1 - v, 1.5) * Math.min(1, v * 14), i = (y * w + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * a; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, { srgb: false });
  M.wash = (color, power = 0.5) => keyed(`w${color}|${power}`, () => {
    const m = new T.MeshBasicMaterial({ map: washTex, color: new T.Color(color).multiplyScalar(power), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    m.userData.noShadow = true;
    return m;
  });
  M.leaf = keyed('leaf', () => std({ vertexColors: true, roughness: 0.62, side: T.DoubleSide }, {
    vPars: 'attribute float aSway;',
    vBegin: 'transformed.xz += vec2(sin(uTime*1.3+position.x*2.+position.y),cos(uTime*1.1+position.z*2.))*.02*aSway;',
  }));
  M.tex = tex;
  return M;
}
