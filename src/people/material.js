// One material per person. Skin lets light bleed round the edge, cloth has a weave when you get close, eyes catch the window.
import * as T from '../../vendor/three.js';

/** Four small repeating patterns in one picture: plain weave, knit, twill, skin. Heights only; the shader turns them into slopes. */
export function weaveTexture(size = 256) {
  const d = new Uint8Array(size * size * 4), TAU = Math.PI * 2, rnd = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  const cell = []; for (let i = 0; i < 700; i++) cell.push([rnd(i), rnd(i + 911), 0.6 + rnd(i + 77) * 0.8]);
  const grid = Array.from({ length: 24 * 24 }, () => []); for (const c of cell) grid[Math.floor(c[1] * 24) * 24 + Math.floor(c[0] * 24)].push(c);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    const a = u * 16, b = v * 16, over = (Math.floor(a) + Math.floor(b)) % 2, sa = Math.sin((a % 1) * Math.PI), sb = Math.sin((b % 1) * Math.PI), slub = 0.82 + 0.18 * rnd(Math.floor(a) + 40) * 1;
    d[i] = 255 * Math.min(1, (over ? sa * (0.62 + 0.38 * sb) : sb * (0.62 + 0.38 * sa)) * slub);
    const ku = u * 12, row = v * 16, k = Math.abs((ku % 1) - 0.5) * 2; d[i + 1] = 255 * (0.25 + 0.75 * Math.pow(Math.abs(Math.sin((row + k * 0.55) * Math.PI)), 0.7) * Math.sqrt(Math.max(0, 1 - Math.pow(k * 2 - 1, 2) * 0.85)));
    const tw = (u * 14 + v * 14) % 1; d[i + 2] = 255 * (0.2 + 0.8 * Math.sin(tw * Math.PI) * (0.8 + 0.2 * Math.sin((u - v) * 14 * TAU)));
    let m = 1; const gx = Math.floor(u * 24), gy = Math.floor(v * 24);
    for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) for (const c of grid[((gy + j + 24) % 24) * 24 + ((gx + q + 24) % 24)]) { let dx = Math.abs(u - c[0]), dy = Math.abs(v - c[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); m = Math.min(m, Math.hypot(dx, dy) * 24 / c[2]); }
    d[i + 3] = 255 * Math.min(1, Math.pow(m * 1.5, 0.8));
  }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const VERT_DECL = /* glsl */`
attribute vec4 info; varying vec3 vInfo; varying float vMetres;`;
const FRAG_DECL = /* glsl */`
varying vec3 vInfo; varying float vMetres; uniform sampler2D uWeave; uniform vec3 uTint[6]; uniform vec3 uGlint; uniform float uDetail; float pSkin, pCloth, pEye, pHair; vec4 pMask; vec2 pUv;
float weave(vec2 o){ return dot(texture2D(uWeave, pUv + o), pMask); }`;

/** `chain` is look.dynamic: it adds the building's own light on top. */
export function personMaterial({ map, normalMap, orm, weave, chain = (m) => m }) {
  const m = new T.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, roughness: 1, metalness: 0, alphaTest: 0.42 });
  m.alphaToCoverage = true;
  const u = m.userData.uniforms = { uWeave: { value: weave }, uTint: { value: Array.from({ length: 6 }, () => new T.Color(1, 1, 1)) }, uGlint: { value: new T.Vector3(-0.45, 0.62, 0.64).normalize() }, uDetail: { value: 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DECL).replace('#include <uv_vertex>', '#include <uv_vertex>\n vInfo = floor(info.rgb * 255. / vec3(16., 16., 1.) + .01); vMetres = info.b * 255. / 32.;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_DECL);
    f = f.replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
      { float k = floor(vInfo.y + .5), part = floor(vInfo.x + .5);
        pSkin = k == 1. ? 1. : 0.; pEye = k == 7. ? 1. : 0.; pHair = k == 4. ? 1. : 0.; pCloth = (k == 2. || k == 3. || k == 5. || k == 6.) ? 1. : 0.;
        pMask = k == 1. ? vec4(0,0,0,1) : k == 2. ? vec4(0,1,0,0) : k == 3. ? vec4(0,0,1,0) : k == 6. ? vec4(1,0,0,0) : vec4(0.);
        pUv = vMapUv * vMetres * (k == 1. ? 26. : k == 2. ? 62. : 52.);
        vec3 tint = part < .5 ? uTint[0] : part < 1.5 ? uTint[1] : part < 2.5 ? uTint[2] : part < 3.5 ? uTint[3] : part < 4.5 ? uTint[4] : uTint[5]; if (pEye < .5) diffuseColor.rgb *= tint; }
      float wv = dot(pMask, vec4(1.)) * uDetail; float wh = wv > 0. ? weave(vec2(0.)) : .5; diffuseColor.rgb *= 1. + (wh - .62) * wv * (pSkin > .5 ? .10 : .26);`);
    f = f.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      if (wv > 0.) { float e = 1. / 256.; vec2 g = vec2(weave(vec2(e, 0.)) - wh, weave(vec2(0., e)) - wh) * (pSkin > .5 ? .55 : 1.0) * wv; normal = normalize(normal - tbn[0] * g.x - tbn[1] * g.y); }`);
    f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = texelRoughness.b;');
    f = f.replace('#include <aomap_fragment>', /* glsl */`
      { float ao = pCloth > .5 ? max(texelRoughness.r, .5) : texelRoughness.r; vec3 aoc = pSkin > .5 ? pow(vec3(ao), vec3(.72, 1.05, 1.15)) : vec3(ao);
        vec3 amb = reflectedLight.indirectDiffuse / max(material.diffuseColor, vec3(.02)); reflectedLight.indirectDiffuse *= aoc;
        vec3 V = normalize(vViewPosition), R = inverseTransformDirection(reflect(-V, normal), viewMatrix); float nv = saturate(dot(normal, V)), rr = material.roughness;
        vec3 F = material.specularColor + (max(vec3(1. - rr), material.specularColor) - material.specularColor) * pow(1. - nv, 5.);
        reflectedLight.indirectSpecular += amb * F * mix(.35, 1.5, smoothstep(-.35, .85, R.y)) * ao * (1. - .55 * rr) * (pEye > .5 ? 1.3 : 1.);
        if (pCloth > .5) reflectedLight.indirectDiffuse += material.diffuseColor * amb * pow(1. - nv, 3.) * .55 * ao;
        if (pSkin > .5) reflectedLight.indirectDiffuse += amb * material.diffuseColor * vec3(.9, .35, .22) * pow(1. - nv, 2.5) * .35 * ao;
        if (pEye > .5) { vec3 L = normalize((viewMatrix * vec4(uGlint, 0.)).xyz); vec3 q = reflect(-V, normalize(mix(normal, V, .12))); float d = dot(q, L); vec3 sx = normalize(cross(vec3(0., 1., 0.), L)), sy = cross(L, sx); vec2 w = abs(vec2(dot(q, sx), dot(q, sy)) / vec2(.20, .26)); float win = d > 0. ? smoothstep(1., .72, max(w.x, w.y)) * (w.x < .09 ? .35 : 1.) : 0.; reflectedLight.indirectSpecular += (amb * 1.6 + directLightSum() * .10) * win * ao; } }`);
    f = f.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', /* glsl */`
      vec3 soft = irradiance; if (pSkin > .5) { vec3 k = vec3(.42, .16, .10); soft = directLight.color * mix(vec3(dotNL), pow(saturate((dot(geometryNormal, directLight.direction) + k) / (1. + k)), vec3(1.35)), .85); }
      reflectedLight.directDiffuse += soft * BRDF_Lambert( material.diffuseColor );`) + /* glsl */`
      vec3 directLightSum() { vec3 c = vec3(0.);
      #if NUM_DIR_LIGHTS > 0
        c += directionalLights[0].color;
      #endif
      return c; }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'person';
  return chain(m, { interior: true }) ?? m;
}
