// What does the lifting: wheels and motors upstairs, ropes that really run, iron going down as the lift goes up, a cable trailing from the floor.
import * as T from '../../../vendor/three.js';
import { LIFTS, FLOOR_Y, HEAD_Y, CAB_FRONT_Z } from '../../layout.js';
import { SHEAVE_Y } from '../sim/spec.js';
import { merged } from './parts.js';
import { patch, ROOM } from './materials.js';

const ROPES = [-0.039, -0.013, 0.013, 0.039], RADIUS = 0.0068;
export const REEVE = LIFTS.map((L) => { const cw = L.x - L.shaftW / 2 + 0.06; return { car: L.x, cw, x: (L.x + cw) / 2, r: (L.x - cw) / 2 + 0.001, z: CAB_FRONT_Z - L.cab.d / 2 }; });

/** One mesh for all the ropes of a lift. Every vertex knows how far along its rope it is; two numbers a frame do the rest. */
function ropeGeometry(R) {
  const pos = [], nor = [], along = [], idx = [], S = 7, ring = (x, z, dx, dz, a, side, ang) => { const k0 = pos.length / 3; for (let s = 0; s <= S; s++) { const t = (s / S) * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t); pos.push(x + dx * c * RADIUS, dz * c * RADIUS, z + q * RADIUS); nor.push(dx * c, dz * c, q); along.push(a, side, ang + s / S); } return k0; };
  const join = (a, b) => { for (let s = 0; s < S; s++) idx.push(a + s, b + s, a + s + 1, a + s + 1, b + s, b + s + 1); };
  for (const o of ROPES) {
    let a = ring(R.car, R.z + o, 1, 0, 0, 0, 0), b = ring(R.car, R.z + o, 1, 0, 1, 0, 0); join(a, b);
    let p = null; for (let k = 0; k <= 20; k++) { const t = (k / 20) * Math.PI, q = ring(R.x + R.r * Math.cos(t), R.z + o, Math.cos(t), Math.sin(t), t, 1, 0); for (let s = 0; s <= S; s++) pos[(q + s) * 3 + 1] += R.r * Math.sin(t); if (p !== null) join(p, q); p = q; }
    a = ring(R.cw, R.z + o, -1, 0, 0, 2, 0); b = ring(R.cw, R.z + o, -1, 0, 1, 2, 0); join(a, b);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('along', new T.Float32BufferAttribute(along, 3)); g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(R.x, 14, R.z), 20); return g;
}
function ropeMaterial(M, u) {
  const m = M.dynamic(new T.MeshStandardMaterial({ color: 0x6a655b, roughness: 0.55, metalness: 0.6, envMap: M.env, envMapIntensity: 0.6, side: T.DoubleSide }));
  // `run` is metres of rope from the car: the twist and the daubs of paint belong to the rope, so they travel with it.
  return patch(m, 'rope', { ...u, uRoom: ROOM.uRoom }, [['#include <common>', '#include <common>\nattribute vec3 along; uniform vec4 uRope; varying vec2 vRun;'], ['#include <begin_vertex>', `vec3 transformed=position; float top=${SHEAVE_Y.toFixed(3)};
    if(along.y<.5){ transformed.y=mix(uRope.x,top,along.x); vRun=vec2(transformed.y-uRope.x,along.z); } else if(along.y<1.5){ transformed.y=top+position.y; vRun=vec2(top-uRope.x+uRope.z*along.x,along.z); } else { transformed.y=mix(top,uRope.y,along.x); vRun=vec2(top-uRope.x+uRope.z*3.14159+top-transformed.y,along.z); }`]],
  [['#include <common>', '#include <common>\nvarying vec2 vRun; uniform vec3 uRoom;'], ['#include <color_fragment>', `#include <color_fragment>
    float lay=vRun.x*46.+vRun.y*3., w=fwidth(lay); float tw=.5+.5*sin(lay*6.2832); diffuseColor.rgb*=mix(.72,.42+.6*tw,clamp(1.-w*1.4,0.,1.));
    float grease=.5+.5*sin(vRun.x*2.1)*sin(vRun.x*5.3+1.); diffuseColor.rgb*=.72+.4*grease; float mark=smoothstep(.075,.06,abs(mod(vRun.x+.6,3.4)-1.7)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.50,.12),mark*.8);`],
  ['#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-mark;'], ['#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(USE_ENVMAP) && defined(STANDARD)\nradiance*=uRoom;\n#endif']]);
}

export function hoist(ctx, lifts, M, parts, group, hitch) {
  const paint = (c, o = {}) => M.dynamic(M.std({ color: c, roughnessMap: M.handled, roughness: 0.75, ...o }));
  const mats = { ...M.m, green: M.m.green ?? paint(0x33655e), cream: paint(0xb9ab87), orange: paint(0xa65324), white: paint(0xcfc7b0), ivoryw: paint(0xd8cfb4), weight: paint(0x4a3b33, { roughness: 1 }) }; for (const [k, v] of Object.entries(mats)) v.name ||= k;
  const add = (g, m, parent = group, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }, fixed = {};
  for (const name of [...LIFTS.flatMap((L) => [`${L.id}_base`, `${L.id}_pit`]), 'board']) for (const [mat, g] of Object.entries(parts[name] ?? {})) (fixed[mat] ??= []).push(g);
  for (const [mat, l] of Object.entries(fixed)) add(merged(l), mats[mat]).name = `machine room ${mat}`;
  const node = (name, parent = group) => { const g = new T.Group(); for (const [mat, q] of Object.entries(parts[name])) add(q, mats[mat], g); g.name = name; parent.add(g); return g; };
  const ball = new T.SphereGeometry(0.030, 14, 10), armG = new T.CylinderGeometry(0.0045, 0.0045, 0.13, 6).translate(0, -0.065, 0);

  const sets = LIFTS.map((L, i) => {
    const R = REEVE[i], u = { uRope: { value: new T.Vector4(0, 0, R.r, 0) } }, rope = add(ropeGeometry(R), ropeMaterial(M, u)); rope.name = `${L.id} ropes`;
    const wheel = node(`${L.id}_wheel`); wheel.position.set(R.x, SHEAVE_Y, R.z);
    const mx = R.x + 0.43, my = HEAD_Y + 0.62, zf = R.z + 0.46, shoes = [1, -1].map((s) => { const g = node(`${L.id}_shoe`); g.position.set(mx, my, zf); g.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; return g; });
    const gov = node(`${L.id}_gov`); gov.position.set(L.x + L.shaftW / 2 - 0.12, HEAD_Y + 0.34, R.z - 0.3); const arms = [0, Math.PI].map((a) => { const h = new T.Group(), k = new T.Group(); h.rotation.y = a; k.position.set(0.012, 0.19, 0); add(armG, M.m.steel, k); const b = add(ball, M.m.brass, k); b.position.y = -0.135; h.add(k); gov.add(h); return k; });
    const cw = node(`${L.id}_cw`); cw.position.set(R.cw, 0, R.z);
    return { R, u, wheel, shoes, gov, arms, cw, spin: 0 };
  });
  // Flat cable from under each car to a box half way up the shaft: two straight falls and the bend between them.
  const flat = paint(0x1d1c1b, { roughness: 0.95 }), fall = new T.InstancedMesh(new T.BoxGeometry(0.010, 1, 0.036).translate(0, 0.5, 0), flat, 6), H = new T.Matrix4(), MID = 13.2, cable = LIFTS.map((L, i) => { const a = L.x + L.cab.w / 2 - 0.06, b = L.x + L.shaftW / 2 - 0.03; return { a, b, r: (b - a) / 2, z: REEVE[i].z - 0.3 }; });
  fall.name = 'cable'; fall.frustumCulled = false; group.add(fall); const bends = cable.map((k) => { const p = []; for (let t = 0; t <= 14; t++) p.push(new T.Vector2(Math.cos(Math.PI + (t / 14) * Math.PI) * k.r, Math.sin(Math.PI + (t / 14) * Math.PI) * k.r)); const g = new T.BufferGeometry(), v = [], ix = []; p.forEach((q, n) => { const l = q.length(), ox = (q.x / l) * 0.005, oy = (q.y / l) * 0.005; for (const [s, z] of [[-1, -0.018], [-1, 0.018], [1, 0.018], [1, -0.018]]) v.push(q.x + s * ox, q.y + s * oy, z); if (n) for (let e = 0; e < 4; e++) { const a = (n - 1) * 4 + e, b = (n - 1) * 4 + ((e + 1) % 4); ix.push(a, a + 4, b, b, a + 4, b + 4); } }); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2)); const o = add(g, flat); o.position.z = k.z; o.position.x = (k.a + k.b) / 2; return o; });
  const seen = [NaN, NaN, NaN];
  return {
    update(dt) {
      let hung = false;
      lifts.cars.forEach((c, i) => {
        const s = sets[i], y = c.y; s.spin += (Math.abs(c.v) - s.spin) * Math.min(1, dt * 2.5);
        for (const [k, g] of s.shoes.entries()) g.position.z = s.R.z + 0.46 + (k ? -1 : 1) * (0.1415 + 0.007 * (1 - c.brake));
        if (c.v || s.spin > 0.001) { s.gov.rotation.y += Math.max(0, s.spin) * dt * 9; const lift = Math.min(1.15, 0.32 + s.spin * 0.42); for (const a of s.arms) a.rotation.z = lift; }
        if (Math.abs(y - seen[i]) < 1e-6) return; seen[i] = y; hung = true;
        // Rope does not slip: the wheel has turned by exactly the rope that has gone over it.
        s.wheel.rotation.z = c.wheel / s.R.r; s.cw.position.y = c.cw; s.u.uRope.value.set(y + hitch[i], c.cw + [2.1, 1.8, 1.5][i] + 0.1, s.R.r, 0);
        const k = cable[i], foot = y - 0.2, yb = (foot - 2.2) / 2;   // the cable is as long as it is: the bend moves half as far as the car
        bends[i].position.y = yb;
        fall.setMatrixAt(i * 2, H.makeScale(1, foot - yb, 1).setPosition(k.a, yb, k.z)); fall.setMatrixAt(i * 2 + 1, H.makeScale(1, MID - yb, 1).setPosition(k.b, yb, k.z));
      });
      if (hung) fall.instanceMatrix.needsUpdate = true;
    },
  };
}
