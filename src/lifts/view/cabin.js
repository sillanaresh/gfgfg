// One cabin: the room you stand in, lit by its own lamp and by whatever floor is going past the gate, and the steel round it.
import * as T from '../../../vendor/three.js';
import { FLOORS, FLOOR_Y, CAB_FRONT_Z, LIFTS, heightOf } from '../../layout.js';
import { load, merged } from './parts.js';
import { patch, envScaled, TARNISH } from './materials.js';
import { Gates } from './gates.js';
import { capGeometry, lensMaterial, LIT, DARK } from './signals.js';

const CABIN = 6;                      // layer drawn into the mirrors
const LAMP = [{ c: [1, 0.76, 0.48], power: 0.72, glass: [1.9, 1.42, 0.86] }, { c: [1, 0.9, 0.72], power: 0.72, glass: [2.0, 1.8, 1.4] }, { c: [0.9, 1, 0.94], power: 0.8, glass: [2.6, 3.0, 2.8] }];
// The lamp of the cabin itself is already in the baked picture, so the live point light (there for people) may only add its glint.
const GLINT = T.ShaderChunk.lights_fragment_begin.replace('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', '{ vec3 keep=reflectedLight.directDiffuse; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); reflectedLight.directDiffuse=keep; }');

function inside(m, u) {
  return patch(m, 'cabin', u, [['#include <common>', '#include <common>\nattribute vec2 uv1; varying vec2 vBake;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvBake=uv1;']], [
    ['#include <common>', '#include <common>\nvarying vec2 vBake; uniform sampler2D uLampMap,uDayMap; uniform vec3 uLamp,uHi,uLo; uniform vec2 uMax;'],
    ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + TARNISH],
    ['#include <lights_fragment_begin>', GLINT],
    ['#include <lights_fragment_maps>', `${envScaled('0.')}
      vec3 cl=texture2D(uLampMap,vBake).rgb, cd=texture2D(uDayMap,vBake).rgb; vec3 cab=cl*cl*uMax.x*uLamp+(cd.r*cd.r*uHi+cd.g*cd.g*uLo)*uMax.y;
      irradiance*=.12*cd.b; reflectedLight.indirectDiffuse+=cab*material.diffuseColor;
      #if defined(USE_ENVMAP) && defined(STANDARD)
        radiance*=mix(vec3(dot(cab,vec3(.333))),cab,.45)*1.05+.006;
      #endif`],
  ]);
}

/** An old mirror: the cabin as seen from its own middle, corrected for where the glass hangs, with damp eating the silver from the edges. */
function mirror(ctx, M, L, u) {
  const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cam = new T.CubeCamera(0.05, 8, rt); cam.layers.set(CABIN); for (const c of cam.children) c.layers.set(CABIN);
  const m = new T.ShaderMaterial({
    uniforms: { ...u, uCube: { value: rt.texture }, uHalf: { value: new T.Vector3(L.cab.w / 2, L.cab.h / 2, L.cab.d / 2) }, uDirt: { value: M.handled }, uEye: { value: new T.Vector3() } },
    vertexShader: 'attribute vec2 uv1; varying vec3 vP,vN; varying vec2 vBake; uniform vec3 uHalf; void main(){ vBake=uv1; vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP,vN; varying vec2 vBake; uniform samplerCube uCube; uniform sampler2D uDirt,uLampMap; uniform vec3 uEye,uHalf,uLamp; uniform vec2 uMax;
      void main(){ vec3 c=vec3(0.,uHalf.y,0.), d=reflect(normalize(vP-uEye),normalize(vN)), p=vP-c; vec3 a=(uHalf-p)/d, b=(-uHalf-p)/d, f=max(a,b); vec3 h=p+d*min(min(f.x,f.y),f.z); h.y+=uHalf.y-1.35;
        vec3 q=texture2D(uDirt,vP.xy*1.3).rgb; float edge=smoothstep(.30,.0,min(1.,q.b*.5+.12)); vec3 col=textureLod(uCube,vec3(h.x,h.y,h.z),.6+q.g*1.2).rgb*vec3(.80,.84,.80); vec3 lit=texture2D(uLampMap,vBake).rgb; lit*=lit*uMax.x*uLamp;
        float fox=smoothstep(.42,.75,q.b)*.55+q.r*.12; col=mix(col,lit*vec3(.30,.25,.18),fox); gl_FragColor=vec4(col+lit*.03,1.); }`,
  });
  return { material: m, cam, rt };
}

export async function cabin(ctx, lifts, M, i) {
  const L = LIFTS[i], id = L.id, { assets } = ctx, map = (n) => assets.tex(`assets/lifts/tex/${n}.webp`, { srgb: false }), pic = (n, o) => assets.tex(`assets/lifts/tex/${n}.webp`, o);
  const cap = id[0].toUpperCase() + id.slice(1), floorName = `floor${cap}`;
  const [parts, info, lampMap, dayMap, floorMap, floorN] = await Promise.all([load(assets, `assets/lifts/${id}.glb`), assets.json(`assets/lifts/${id}.json`), map(`${id}_lamp`), map(`${id}_day`), pic(floorName), i === 2 ? pic('floorBijli_n', { srgb: false }) : null]);
  const u = { uLampMap: { value: lampMap }, uDayMap: { value: dayMap }, uLamp: { value: new T.Color() }, uHi: { value: new T.Color() }, uLo: { value: new T.Color() }, uMax: { value: new T.Vector2(info.lampMax, info.dayMax) } };
  const group = new T.Group(); group.name = L.name; const zc = CAB_FRONT_Z - L.cab.d / 2;
  const std = M.std, hr = { roughnessMap: M.handled }, make = {
    teak: () => std({ map: M.teak, normalMap: M.teakN, normalScale: new T.Vector2(0.5, 0.5), ...hr, roughness: 0.62, envMapIntensity: 0.9 }),
    brass: () => std({ color: 0x9c7844, ...hr, roughness: 0.78, metalness: 0.95, envMapIntensity: 1.1 }), chrome: () => std({ color: 0xd0d3d2, ...hr, roughness: 0.4, metalness: 1, envMapIntensity: 1.3 }), alu: () => std({ color: 0xb4b7b5, ...hr, roughness: 0.95, metalness: 0.75, envMapIntensity: 1.2 }), steel: () => std({ color: 0x8d8e8b, ...hr, roughness: 0.9, metalness: 0.9 }),
    cream: () => std({ color: 0xe6dabb, ...hr, roughness: 0.62 }), green: () => std({ color: 0x3f7f76, ...hr, roughness: 0.6 }), orange: () => std({ color: 0xd9681f, ...hr, roughness: 0.85 }), white: () => std({ color: 0xd8d2c0, ...hr, roughness: 0.9 }), ceiling: () => std({ color: 0xd9cfb4, ...hr, roughness: 1 }),
    black: () => std({ color: 0x1b1a18, ...hr, roughness: 0.9 }), leather: () => std({ color: 0x4a2415, ...hr, roughness: 1 }), paper: () => std({ color: 0xa39a83, roughness: 1 }), marigold: () => std({ color: 0xa8601c, roughness: 1 }), sign: () => std({ map: M.signs, ...hr, roughness: 0.7 }), signbrass: () => std({ map: M.signs, ...hr, roughness: 0.75, metalness: 0.7, envMapIntensity: 1 }),
    [floorName]: () => std({ map: floorMap, normalMap: floorN, ...hr, roughness: i === 2 ? 0.8 : 0.9, metalness: i === 2 ? 0.55 : 0 }),
  };
  make.teakh = make.teak;
  const own = {}; let glass = null;
  for (const [mat, g] of Object.entries(parts.in)) {
    let m; if (mat === 'mirror') { glass = mirror(ctx, M, L, u); m = glass.material; } else m = own[mat === 'teakh' ? 'teak' : mat] ??= inside((make[mat] ?? make.black)(), u);
    const o = new T.Mesh(g, m); o.name = `${id} ${mat}`; o.receiveShadow = true; o.layers.enable(CABIN); if (mat === 'mirror') o.layers.disable(CABIN); group.add(o);
  }
  // The outside is lit like any other thing that moves about the building.
  const skin = { rani: 'teak', moti: 'green', bijli: 'alu' }[id], green = M.m.green ??= M.dynamic(std({ color: 0x33655e, ...hr, roughness: 0.8 }));
  for (const [mat, g] of Object.entries(parts.out)) { const o = new T.Mesh(g, mat === 'green' ? green : M.m[mat] ?? M.m.black); o.name = `${id} outside ${mat}`; o.castShadow = o.receiveShadow = true; group.add(o); }

  // The lamp.
  const lampGlass = new T.ShaderMaterial({ uniforms: { color: { value: new T.Color() } }, side: T.DoubleSide, vertexShader: 'varying vec3 vN,vV; varying float vY; void main(){ vN=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); vV=normalize(-q.xyz); vY=position.y; gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec3 vN,vV; varying float vY; uniform vec3 color; void main(){ float f=abs(dot(normalize(vN),vV)); gl_FragColor=vec4(color*mix(vec3(.46,.38,.30),vec3(1.),smoothstep(.0,.85,f)),1.); }' }), at = info.lamp.at, turned = (p) => new T.LatheGeometry(p.map(([r, y]) => new T.Vector2(r, y)), 28);
  const shape = { tower: () => merged([turned([[0, -0.150], [0.045, -0.150], [0.052, -0.142], [0.052, -0.105]]), turned([[0.052, -0.105], [0.092, -0.105], [0.100, -0.096], [0.100, -0.055]]), turned([[0.100, -0.055], [0.142, -0.055], [0.150, -0.046], [0.150, 0]])].map((g) => g.toNonIndexed())), dish: () => turned([[0, -0.085], [0.07, -0.080], [0.13, -0.064], [0.18, -0.036], [0.205, 0]]), tube: () => new T.CylinderGeometry(0.014, 0.014, 0.606, 14).rotateZ(Math.PI / 2) }[info.lamp.kind]();
  const bulb = new T.Mesh(shape, lampGlass); bulb.position.set(...at); bulb.layers.enable(CABIN); bulb.name = `${id} lamp`; group.add(bulb);
  const light = new T.PointLight(0xffffff, 1, 3.6, 1.7); light.position.set(at[0], at[1] - 0.2, at[2] + 0.05); group.add(light);

  // Pushes on the panel. They face the back of the cabin.
  const keys = info.buttons, square = i === 2, capG = square ? new T.BoxGeometry(0.0175, 0.0175, 0.010).translate(0, 0, 0.003) : capGeometry(i ? 0.0125 : 0.0112, 0.008), face = new T.Matrix4().makeRotationY(Math.PI), P = new T.Matrix4(), zf = L.cab.d / 2 - 0.085;
  const caps = new T.InstancedMesh(capG, inside(std({ color: 0xffffff, roughness: 0.4, emissive: 0x000000 }), { ...u, uLampMap: u.uLampMap }), keys.length), capU = capG.attributes; if (!capU.uv1) capG.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(capU.position.count * 2).fill(0.5), 2));
  const lens = new T.InstancedMesh(square ? new T.TorusGeometry(0.0135, 0.0016, 4, 4).rotateZ(Math.PI / 4) : new T.TorusGeometry(i ? 0.0150 : 0.0135, 0.0015, 6, 20), lensMaterial(), keys.length); lens.layers.enable(CABIN); caps.layers.enable(CABIN);
  const tone = { rani: 0xddd0a8, moti: 0x1c1c1e, bijli: 0xd9d6cc }[id], z0 = zf - (i === 0 ? 0.0245 : i === 1 ? 0.0100 : 0.0110), pushed = new Float32Array(keys.length), lit = new Int8Array(keys.length).fill(-1), sunk = new Float32Array(keys.length).fill(-1), code = { G: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, T: 7 };
  keys.forEach(([c, lx, y], k) => { lens.setMatrixAt(k, P.copy(face).setPosition(-lx, y, z0 - 0.001)); lens.setColorAt(k, DARK); caps.setColorAt(k, new T.Color(c === '!' ? 0xb02a1c : id === 'bijli' && c === '3' ? 0x6b4a2a : tone)); }); group.add(caps, lens);
  const byFloor = keys.map(([c]) => code[c] ?? -1);
  ctx.bus.on('press', (e) => { if (e.i === i) pushed[byFloor.indexOf(e.floor)] = 1; });

  const gm = [{ bar: M.m.iron, pin: M.m.brass, upright: M.m.brass, handle: M.m.brass }, { bar: M.m.steel, pin: M.m.chrome, upright: M.m.chrome, handle: M.m.chrome }, { bar: M.m.steel, pin: M.m.steel, upright: M.m.alu, handle: M.m.alu }][i];
  const gate = new Gates([{ i, at: [-L.gateW / 2, 0, L.cab.d / 2 - 0.0365] }], gm, group);

  // Rani's extras: the handle that drove her for thirty years, and a fan that has never been quiet.
  let crank = null, blades = null;
  if (info.crank) { crank = new T.Group(); const arm = merged([new T.BoxGeometry(0.011, 0.075, 0.007).translate(0, 0.036, 0.018), new T.CylinderGeometry(0.0085, 0.010, 0.034, 12).rotateX(Math.PI / 2).translate(0, 0.070, 0.036), new T.SphereGeometry(0.0095, 12, 8).translate(0, 0.070, 0.053)].map((g) => g.toNonIndexed())); arm.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(arm.attributes.position.count * 2).fill(0.5), 2)); crank.add(new T.Mesh(arm, own.brass)); crank.rotation.order = 'YXZ'; crank.rotation.y = Math.PI; crank.position.set(-info.crank[0], info.crank[1], zf - info.crank[2]); group.add(crank); }
  if (info.fan) {
    const f = new T.Group(), r = info.fan.r, wires = []; for (const [q, z] of [[1, 0], [0.82, 0.034], [0.5, 0.048], [0.16, 0.052], [0.82, -0.034], [0.5, -0.048]]) wires.push(new T.TorusGeometry(r * q, 0.0016, 5, 26).translate(0, 0, z)); for (let k = 0; k < 14; k++) wires.push(new T.TorusGeometry(r * 0.97, 0.0012, 4, 12, Math.PI).scale(1, 1, 1).rotateY(Math.PI / 2).scale(1, 1, 0.5).rotateX(0).rotateZ((k * Math.PI) / 7).rotateZ(0));
    const cage = new T.Mesh(merged(wires.map((g) => g.toNonIndexed())), M.m.brass); blades = new T.Mesh(merged([0, 1, 2].map((k) => new T.BoxGeometry(0.036, r * 0.72, 0.002).rotateY(0.5).translate(0, r * 0.42, 0).rotateZ((k * Math.PI * 2) / 3).toNonIndexed()).concat(new T.CylinderGeometry(0.016, 0.016, 0.03, 12).rotateX(Math.PI / 2).toNonIndexed())), M.m.brass);
    f.add(cage, blades); f.position.set(...info.fan.at); f.lookAt(new T.Vector3(...info.fan.at).add(new T.Vector3(...info.fan.aim))); group.add(f);
  }

  const floorLight = Array.from({ length: FLOORS }, () => new T.Color()), C = new T.Color(), lamp = LAMP[i], eye = new T.Vector3(); const seen = new T.Color(); let turn = 0, mirrored = -1;
  /** How much of the gate, between two heights in the cabin, looks at each landing rather than at concrete. */
  const passing = (out, y0, y1) => { out.setRGB(0, 0, 0); for (let f = 0; f < FLOORS; f++) { const a = Math.max(y0, FLOOR_Y[f]), b = Math.min(y1, FLOOR_Y[f] + Math.min(heightOf(f) - 0.74, 3)); if (b > a) { C.copy(floorLight[f]).multiplyScalar((b - a) / (y1 - y0)); out.add(C); } } };
  return {
    group, info, lampAt: light, uniforms: u, floorLight,
    update(dt) {
      const c = lifts.cars[i], s = Math.max(0.05, c.lamp); group.position.set(c.x + c.shake[0], c.y + c.shake[1], zc);
      gate.set(0, c.gate);
      u.uLamp.value.setRGB(...lamp.c).multiplyScalar(lamp.power * s * s); lampGlass.uniforms.color.value.setRGB(...lamp.glass).multiplyScalar(s * s); light.color.setRGB(...lamp.c); light.intensity = 1.5 * s * s;
      passing(u.uHi.value, c.y + 1.05, c.y + 2.08); passing(u.uLo.value, c.y + 0.02, c.y + 1.05);
      let moved = false, relit = false;
      keys.forEach(([, lx, y], k) => { pushed[k] = Math.max(0, pushed[k] - dt * 3); const p = Math.min(1, pushed[k] * 2), on = c.inside.has(byFloor[k]) ? 1 : 0; if (p !== sunk[k]) { sunk[k] = p; caps.setMatrixAt(k, P.copy(face).setPosition(-lx, y, z0 + p * 0.005)); moved = true; } if (on !== lit[k]) { lit[k] = on; lens.setColorAt(k, on ? LIT : DARK); relit = true; } });
      if (moved) caps.instanceMatrix.needsUpdate = true; if (relit) lens.instanceColor.needsUpdate = true;
      if (crank) crank.rotation.z += ((c.state === 'moving' || c.state === 'starting' ? c.dir * -0.9 : 0) - crank.rotation.z) * Math.min(1, dt * 6);
      if (blades) blades.rotation.z = turn += dt * 21;
      if (glass) glass.material.uniforms.uEye.value.copy(group.worldToLocal(eye.copy(ctx.camera.position)));
    },
    /** Redraws what the mirror sees. Only the empty cabin, so it is cheap; done when the light has changed. */
    reflect(renderer, scene, stamp) {
      if (!glass || stamp === mirrored) return; mirrored = stamp;
      const { cam } = glass, bg = scene.background, env = scene.environment; scene.background = seen.copy(u.uHi.value).multiplyScalar(0.55); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      cam.position.set(group.position.x, group.position.y + 1.35, group.position.z); cam.update(renderer, scene); scene.background = bg; scene.environment = env; renderer.shadowMap.autoUpdate = auto;
    },
  };
}
