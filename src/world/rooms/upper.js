// Floors 15 to 20.
import * as T from '../../../vendor/three.js';
import { CEIL, FLOORS, H, CAR_X } from '../../config.js';
import { shell, textPlane, FONT } from '../shell.js';
import { P } from '../props.js';

const TAU = Math.PI * 2;

export function planetarium(k, M, c) {
  const { fx, rnd } = c, night = M.paint(0x101430, 0.9);
  shell(k, M, 15, { wall: night, floor: M.floorBlack, left: night, right: night, ceiling: M.paint(0x05060f, 1), skirting: M.glow(0x5a7aff, 1.2) });
  // Stars everywhere, with a milky band.
  const n = 1500, p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { const w = rnd(); if (w < 0.5) p.set([(rnd() - 0.5) * 23.6, CEIL - 0.03, rnd() * 10], i * 3); else if (w < 0.7) p.set([-11.9, rnd() * CEIL, rnd() * 10], i * 3); else if (w < 0.9) p.set([11.9, rnd() * CEIL, rnd() * 10], i * 3); else { const x = (rnd() - 0.5) * 24; p.set([x, 3.05 + rnd() * 0.6, 0.02], i * 3); } s[i] = rnd() ** 4; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
  const st = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uTime: c.U.uTime, uR: c.U.uReflSize }, vertexShader: 'attribute float aS; uniform float uTime; uniform vec2 uR; varying float v; void main(){ v=(.35+aS*2.2)*(.75+.25*sin(uTime*(1.+aS*4.)+position.x*9.)); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=(.018+aS*.045)*uR.y*1.8/-m.z; }', fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.8,.88,1.)*v*smoothstep(.5,.05,d),1.); }' })); st.castShadow = false; k.put(st);
  // The orrery.
  const cx = 0, cz = 6.0, cy = 2.15, sys = [];
  k.lathe(M.brass, [[0.62, 0], [0.62, 0.05], [0.3, 0.1], [0.07, 0.3], [0.05, 1.5], [0.035, 1.75]], cx, 0, cz, { seg: 40 }); k.block(cx - 0.75, cz - 0.75, cx + 0.75, cz + 0.75);
  const sun = new T.Mesh(new T.SphereGeometry(0.3, 40, 28), new T.ShaderMaterial({ toneMapped: false, uniforms: { uTime: c.U.uTime, uTex: { value: M.tex.clouds } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform sampler2D uTex; void main(){ float n=texture2D(uTex,vUv*vec2(1.,.5)+uTime*.01).r*texture2D(uTex,vUv*vec2(2.,1.)-uTime*.013).r*2.6; gl_FragColor=vec4(mix(vec3(1.7,.42,.06),vec3(3.2,1.8,.62),clamp(n,0.,1.)),1.); }' })); sun.position.set(cx, cy, cz); sun.castShadow = false; k.put(sun);
  const planet = (r, size, cols, speed, opt = {}) => {
    const t = c.canvas(256, 128, (q) => { for (let y = 0; y < 128; y++) { q.fillStyle = cols[Math.floor((Math.sin(y * 0.16 + r * 9) * 0.5 + 0.5 + Math.sin(y * 0.5) * 0.12) * cols.length) % cols.length] ?? cols[0]; q.fillRect(0, y, 256, 1); } if (opt.land) { q.fillStyle = opt.land; for (let i = 0; i < 18; i++) { q.beginPath(); q.ellipse(rnd() * 256, 20 + rnd() * 90, 8 + rnd() * 22, 5 + rnd() * 12, rnd() * 3, 0, 7); q.fill(); } } });
    const o = new T.Group(), m = new T.Mesh(new T.SphereGeometry(size, 32, 22), M.image(t, { rough: 0.55 })); m.castShadow = true; m.position.x = r; o.add(m);
    if (opt.ring) { const q = new T.Mesh(new T.RingGeometry(size * 1.35, size * 2.1, 56), new T.MeshStandardMaterial({ color: 0xe0c898, side: T.DoubleSide, transparent: true, opacity: 0.8, roughness: 0.6, emissive: 0x3a3020 })); q.rotation.x = 1.25; m.add(q); }
    if (opt.moon) { const q = new T.Mesh(new T.SphereGeometry(size * 0.27, 16, 12), M.paint(0xc8c8c8, 0.8)); q.position.x = size * 1.9; m.add(q); }
    const arm = new T.Mesh(new T.CylinderGeometry(0.007, 0.007, r, 6).rotateZ(Math.PI / 2), M.brassPolished); arm.position.set(r / 2, -size - 0.06, 0); o.add(arm); const pin = new T.Mesh(new T.CylinderGeometry(0.007, 0.007, size + 0.1, 6), M.brassPolished); pin.position.set(r, -size / 2 - 0.05, 0); o.add(pin);
    o.position.set(cx, cy, cz); o.rotation.y = rnd() * TAU; k.put(o); sys.push([o, m, speed]);
    const ring = new T.Mesh(new T.TorusGeometry(r, 0.004, 6, 120).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(0.5, 0.45, 0.8), transparent: true, opacity: 0.4 })); ring.position.set(cx, cy, cz); k.put(ring);
  };
  planet(0.55, 0.045, ['#b8a08a', '#8a7a6a'], 0.9); planet(0.82, 0.075, ['#f0cf90', '#e0b060', '#f7e0b0'], 0.66); planet(1.15, 0.085, ['#2f6fd0', '#3a80e0'], 0.5, { land: '#4a9a50', moon: true }); planet(1.48, 0.06, ['#d0603a', '#b0482a'], 0.4); planet(2.0, 0.21, ['#e0b890', '#c08a60', '#f0dcc0', '#a86a44'], 0.24); planet(2.65, 0.17, ['#e8d0a0', '#d8b880'], 0.17, { ring: true }); planet(3.2, 0.11, ['#9adfe8', '#7accd8'], 0.12);
  // Reclining seats round the edges, and a telescope.
  const seat = (x, z, ry) => k.at(x, 0, z, ry, (q) => { q.box(M.fabric(0x2a3270), 0.62, 0.16, 0.66, 0, 0.3, 0.08, { r: 0.06 }).box(M.fabric(0x2a3270), 0.62, 0.74, 0.15, 0, 0.4, -0.36, { r: 0.06, rx: -0.6 }).box(M.brassDark, 0.5, 0.3, 0.4, 0, 0, 0); for (const s of [-1, 1]) q.box(M.walnut, 0.07, 0.06, 0.6, s * 0.36, 0.52, 0, { r: 0.02 }); q.block(-0.42, -0.5, 0.42, 0.45); });
  for (let i = 0; i < 4; i++) { seat(-8.4 + (i % 2) * 0.4, 3.8 + i * 1.35, Math.PI / 2 - 0.15 + i * 0.1); seat(8.4 - (i % 2) * 0.4, 3.8 + i * 1.35, -Math.PI / 2 + 0.15 - i * 0.1); }
  k.at(-10.6, 0, 8.4, 0.8, (q) => { for (let i = 0; i < 3; i++) q.rod(M.walnut, 0.03, [0, 1.15, 0], [Math.cos(i * 2.09) * 0.5, 0, Math.sin(i * 2.09) * 0.5]); q.rod(M.brassPolished, 0.09, [0, 1.05, -0.5], [0, 1.65, 0.75], { seg: 20 }).rod(M.brassPolished, 0.11, [0, 1.56, 0.56], [0, 1.66, 0.77], { seg: 20 }).rod(M.brass, 0.045, [0, 0.98, -0.65], [0, 1.05, -0.5], { seg: 14 }); q.block(-0.5, -0.6, 0.5, 0.6); });
  return {
    lamps: [{ pos: [0, 2.15, 6.0], color: 0xffa050, power: 9 }, { pos: [-9, 3, 5], color: 0x5a70ff, power: 5 }, { pos: [9, 3, 5], color: 0x8a5aff, power: 5 }, { pos: [0, 3.1, 1.4], color: 0x9ab0ff, power: 6 }],
    sun: 0.05, lampK: 0.15,
    spots: [[-8.3, 3.8, Math.PI / 2 - 0.15, 'sit'], [-7.9, 5.15, Math.PI / 2 - 0.05, 'sit'], [8.3, 3.8, -Math.PI / 2 + 0.15, 'sit'], [8.3, 6.5, -Math.PI / 2, 'sit'], [-4.6, 6.4, Math.PI / 2, 'look'], [4.4, 5.2, -Math.PI / 2, 'look'], [-9.9, 7.7, -2.3, 'look'], [2.6, 8.8, -2.6, 'talk']],
    ambience: 'space', update: (t, dt) => { for (const [o, m, v] of sys) { o.rotation.y += dt * v * 0.55; m.rotation.y += dt * 0.6; } },
  };
}

export function winter(k, M, c) {
  const { fx, rnd } = c, ice = M.paint(0xcfe3f2, 0.35);
  shell(k, M, 16, { wall: M.paint(0xbcd4e8, 0.85), floor: M.snow, floorUV: 3, left: 'glass', right: M.paint(0xbcd4e8, 0.85), ceiling: M.paint(0x9ab8d6, 0.9), skirting: M.snow });
  // Ice rink with its own mirror finish.
  const rink = new T.Mesh(new T.CircleGeometry(1, 72).rotateX(-Math.PI / 2), M.floorIce); rink.scale.set(4.6, 1, 2.25); rink.position.set(0, 0.018, 6.4); rink.receiveShadow = true; rink.userData.mirror = true; k.put(rink);
  for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU; k.ball(M.snow, 0.17 + rnd() * 0.09, Math.cos(a) * 4.75, 0.02, 6.4 + Math.sin(a) * 2.38, { seg: 10, sy: 0.7 }); }
  // Snowdrifts and icicles.
  for (let i = 0; i < 26; i++) { const e = rnd() < 0.5 ? -1 : 1; k.ball(M.snow, 0.5 + rnd() * 0.7, e * (9.4 + rnd() * 2.3), -0.12, 0.5 + rnd() * 9, { seg: 18, sy: 0.4 }); }
  for (let i = 0; i < 90; i++) { const l = 0.12 + rnd() * 0.5; k.cyl(ice, 0.001, 0.028, l, -11.6 + rnd() * 23.2, CEIL - l, rnd() < 0.6 ? 0.1 + rnd() * 0.2 : rnd() * 9.6, { seg: 6 }); }
  // Pines with lights.
  const pine = (x, z, s) => k.at(x, 0, z, rnd() * 3, (q) => { q.cyl(M.bark, 0.09 * s, 0.07 * s, 0.4 * s, 0, 0, 0); for (let i = 0; i < 4; i++) { q.cyl(M.paint(0x2f5a44, 0.85), (0.72 - i * 0.16) * s, 0.04 * s, 0.7 * s, 0, (0.3 + i * 0.43) * s, 0, { seg: 9 }).cyl(M.snow, (0.5 - i * 0.12) * s, 0.02 * s, 0.4 * s, 0, (0.62 + i * 0.43) * s, 0, { seg: 9 }); for (let j = 0; j < 6; j++) { const a = j * 1.05 + i; q.ball(M.glow([0xffc060, 0xff6a4a, 0x7ad0ff][(i + j) % 3], 4), 0.026 * s, Math.cos(a) * (0.68 - i * 0.16) * s, (0.34 + i * 0.43) * s, Math.sin(a) * (0.68 - i * 0.16) * s, { seg: 8 }); } } q.block(-0.6 * s, -0.6 * s, 0.6 * s, 0.6 * s); });
  pine(-10.2, 2.2, 1.35); pine(-8.3, 1.2, 1.0); pine(-10.6, 6.0, 1.45); pine(-8.6, 8.9, 1.05); pine(7.0, 1.0, 1.05); pine(7.2, 9.0, 1.0);
  // Log cabin.
  k.at(10.2, 0, 4.6, -Math.PI / 2, (q) => { for (let i = 0; i < 11; i++) { q.rod(M.bark, 0.11, [-1.9, 0.11 + i * 0.2, 0.7], [-0.45, 0.11 + i * 0.2, 0.7]).rod(M.bark, 0.11, [0.45, 0.11 + i * 0.2, 0.7], [1.9, 0.11 + i * 0.2, 0.7]); for (const s of [-1, 1]) q.rod(M.bark, 0.11, [s * 1.8, 0.2 + i * 0.2, -0.9], [s * 1.8, 0.2 + i * 0.2, 0.85]); } q.box(M.walnut, 0.88, 1.9, 0.08, 0, 0, 0.66, { uv: 1 }).box(M.glow(0xffb860, 2.2), 0.5, 0.45, 0.03, -1.2, 1.15, 0.82, { shadow: false }).box(M.glow(0xffb860, 2.2), 0.5, 0.45, 0.03, 1.2, 1.15, 0.82, { shadow: false }); for (const s of [-1, 1]) q.box(M.bark, 1.5, 0.1, 2.3, s * 1.0, 2.45, 0, { rz: -s * 0.55 }).box(M.snow, 1.56, 0.14, 2.36, s * 1.02, 2.53, 0, { rz: -s * 0.55, r: 0.05 }); q.block(-2.1, -1.6, 2.1, 0.95); });
  // Snowman.
  k.at(-6.4, 0, 4.4, 0.7, (q) => { q.ball(M.snow, 0.46, 0, 0.38, 0).ball(M.snow, 0.33, 0, 0.98, 0).ball(M.snow, 0.24, 0, 1.44, 0).cyl(M.paint(0xff7a2a, 0.6), 0.035, 0.004, 0.26, 0, 1.32, 0.33, { rx: Math.PI / 2 }).cyl(M.black, 0.22, 0.22, 0.02, 0, 1.62, 0).cyl(M.black, 0.15, 0.15, 0.24, 0, 1.63, 0).torus(M.fabric(0xc23b2c), 0.22, 0.05, 0, 1.23, 0, { rx: Math.PI / 2 }); for (const s of [-1, 1]) q.ball(M.black, 0.028, s * 0.08, 1.5, 0.215, { seg: 8 }).rod(M.bark, 0.018, [s * 0.28, 1.05, 0], [s * 0.75, 1.35, 0.1]); for (let i = 0; i < 3; i++) q.ball(M.black, 0.028, 0, 0.86 + i * 0.13, 0.31 + (i === 1 ? 0.02 : 0), { seg: 8 }); q.block(-0.5, -0.5, 0.5, 0.5); });
  for (const [x, z] of [[-4.6, 3.9], [4.6, 3.9], [-4.4, 9.0], [4.4, 9.0]]) { k.rod(M.iron, 0.03, [x, 0, z], [x, 1.7, z]).box(M.iron, 0.2, 0.03, 0.2, x, 1.7, z).box(M.glow(0xffb050, 3), 0.15, 0.24, 0.15, x, 1.73, z, { shadow: false }).cyl(M.iron, 0.15, 0.02, 0.1, x, 1.97, z, { seg: 4 }); k.block(x - 0.1, z - 0.1, x + 0.1, z + 0.1); }
  const aur = new T.Mesh(new T.PlaneGeometry(23, 1.8), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uTime: c.U.uTime, uTex: { value: M.tex.clouds } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform sampler2D uTex; void main(){ float x=vUv.x*2.+texture2D(uTex,vec2(vUv.x*.7,uTime*.012)).r*.7; float r=pow(texture2D(uTex,vec2(x*.9,uTime*.02+vUv.y*.03)).r,2.2)*2.4; float y=smoothstep(0.,.25,vUv.y)*smoothstep(1.,.3,vUv.y); vec3 c=mix(vec3(.1,1.,.55),vec3(.55,.3,1.),vUv.y+r*.2); gl_FragColor=vec4(c*r*y*.8,1.); }' })); aur.position.set(0, 2.9, 0.03); k.put(aur);
  k.put(fx.particles({ n: 900, box: [-11.8, 0, 0.3, 11.8, CEIL, 9.8], fall: 0.42, drift: 0.24, size: 0.03, color: 0xffffff, glow: 1.3 }));
  return {
    lamps: [{ pos: [-5.5, 3.1, 5], color: 0xc6e2ff, power: 8 }, { pos: [5.5, 3.1, 5], color: 0xc6e2ff, power: 8 }, { pos: [8.2, 1.4, 4.6], color: 0xffa850, power: 5 }, { pos: [0, 3.0, 1.6], color: 0xe8f0ff, power: 7 }],
    spots: [[-2.0, 6.2, 1.3, 'skate', 0, 'rink'], [1.8, 6.6, -1.3, 'skate', 0, 'rink'], [0.4, 7.4, 0, 'skate', 0, 'rink'], [-5.7, 3.9, -1.0, 'look'], [7.7, 3.6, 1.3, 'shiver'], [7.6, 5.9, 1.6, 'shiver'], [-7.4, 6.9, 0.8, 'shiver'], [5.6, 8.9, -2.3, 'cheer']],
    ambience: 'winter',
  };
}

export function zen(k, M, c) {
  const { fx, rnd } = c;
  const paper = M.paint(0xf7eedb, 0.95), shoji = M.glow(0xffe8c4, 0.72);
  shell(k, M, 17, { wall: paper, floor: M.oak, floorUV: 2.4, left: null, right: null, ceiling: M.oak, skirting: M.walnut });
  // Paper screens on the sides and between the lifts.
  const screen = (x, z, ry, w) => k.at(x, 0, z, ry, (q) => { q.box(shoji, w, 2.9, 0.02, 0, 0.1, 0, { shadow: false }).box(M.walnut, w, 0.1, 0.07, 0, 0, 0).box(M.walnut, w, 0.1, 0.07, 0, 2.95, 0).box(paper, w, CEIL - 3.05, 0.05, 0, 3.05, 0); const n = Math.round(w / 0.42); for (let i = 0; i <= n; i++) q.box(M.walnut, i % 3 ? 0.018 : 0.05, 2.9, 0.05, -w / 2 + (i * w) / n, 0.1, 0); for (let i = 1; i < 6; i++) q.box(M.walnut, w, 0.018, 0.04, 0, 0.1 + i * 0.48, 0); });
  screen(-11.95, 5, Math.PI / 2, 10); screen(11.95, 5, -Math.PI / 2, 10); screen(-9.1, 0.06, 0, 5.4); screen(9.1, 0.06, 0, 5.4);
  for (let i = 0; i < 9; i++) k.box(M.walnut, 0.14, 0.16, 10, -11 + i * 2.75, CEIL - 0.17, 5, { uv: 1.4 });
  // Sand, raked round the stones.
  const stones = [[-3.4, 6.2, 0.62], [-4.5, 5.6, 0.34], [2.2, 7.4, 0.5], [3.1, 5.6, 0.3], [-0.6, 5.2, 0.24]], w = 11.6, d = 4.8;
  const sand = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), M.image(c.canvas(2048, 848, (g, W, Hh) => { const im = g.createImageData(W, Hh); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const X = (x / W - 0.5) * w, Z = (y / Hh - 0.5) * d + 6.7; let m = 9; for (const [a, b, r] of stones) m = Math.min(m, Math.hypot(X - a, (Z - b) * 1.15) - r); const v = m < 0.62 ? m : Z + Math.sin(X * 0.8) * 0.12; const s = Math.sin(v * 62) * 0.5 + 0.5, n = Math.random() * 14, i = (y * W + x) * 4; im.data[i] = 206 + s * 36 + n; im.data[i + 1] = 192 + s * 38 + n; im.data[i + 2] = 164 + s * 42 + n; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }), { rough: 0.97 })); sand.position.set(0, 0.05, 6.7); sand.receiveShadow = true; k.put(sand);
  for (const [a, b, x, z] of [[w + 0.3, 0.15, 0, 4.25], [w + 0.3, 0.15, 0, 9.15], [0.15, d + 0.2, -w / 2 - 0.07, 6.7], [0.15, d + 0.2, w / 2 + 0.07, 6.7]]) k.box(M.walnut, a, 0.12, b, x, 0, z, { uv: 1.2 }); k.block(-w / 2 - 0.1, 4.2, w / 2 + 0.1, 9.2);
  const rock = (x, z, r) => { const g = new T.IcosahedronGeometry(r, 3), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + 0.16 * Math.sin(v.x * 5 / r * 0.6 + x) + 0.13 * Math.sin(v.y * 7 / r * 0.5 + z) + 0.1 * Math.sin(v.z * 6 / r * 0.6); p.setXYZ(i, v.x * q, Math.max(-0.02, v.y * q * 0.82), v.z * q); } g.computeVertexNormals(); k.add(M.concrete, g, x, 0.05, z, { uv: 1.4 }); k.cyl(M.grass, r * 1.12, r * 1.0, 0.03, x, 0.05, z, { seg: 24 }); }; stones.forEach((s) => rock(...s));
  // Cherry tree shedding petals.
  k.at(4.7, 0.05, 6.9, 0, (q) => { const B = [[[0, 0, 0], [0.1, 0.6, 0.05], [-0.12, 1.15, 0], [0.1, 1.7, 0.1]], [[-0.1, 1.1, 0], [-0.7, 1.7, 0.1], [-1.25, 2.1, 0.1]], [[0.08, 1.6, 0.08], [0.65, 2.15, -0.1], [1.0, 2.6, 0.1]], [[0.1, 1.65, 0.1], [-0.2, 2.3, 0.45], [-0.3, 2.75, 0.7]], [[0.05, 1.4, 0], [0.45, 1.9, -0.6], [0.5, 2.4, -0.9]]]; B.forEach((b, i) => q.tube(M.bark, b, i ? 0.045 : 0.11, { n: 14 })); });
  const bl = fx.inst(new T.IcosahedronGeometry(1, 1), M.paint(0xffffff, 0.8), 260, (o, i) => { const e = [[-1.15, 2.15, 0.1], [0.95, 2.6, 0.1], [-0.3, 2.75, 0.65], [0.5, 2.45, -0.85], [0, 2.35, 0.1]][i % 5], r = 0.62 * Math.cbrt(rnd()), a = rnd() * TAU, b = Math.acos(rnd() * 2 - 1); o.position.set(4.7 + e[0] + Math.sin(b) * Math.cos(a) * r, 0.05 + e[1] + Math.cos(b) * r * 0.62, 6.9 + e[2] + Math.sin(b) * Math.sin(a) * r); o.scale.setScalar(0.07 + rnd() * 0.1); o.rotation.set(rnd() * 3, rnd() * 3, 0); return [0xffc2d4, 0xffd9e4, 0xf7a4bf, 0xffe9ef][i % 4]; }); k.put(bl);
  k.put(fx.particles({ n: 110, box: [1.6, 0.05, 4.4, 7.4, 2.7, 9.2], fall: 0.22, drift: 0.55, size: 0.036, color: 0xffb8cf, glow: 0.9 }));
  // Bamboo, lantern, tea corner, water basin.
  for (const [x, z] of [[-10.8, 7.6], [-10.6, 2.6], [10.8, 7.8]]) { for (let i = 0; i < 9; i++) { const a = x + (rnd() - 0.5) * 0.9, b = z + (rnd() - 0.5) * 0.7; for (let s = 0; s < 6; s++) k.cyl(M.paint(0x7a9a4a, 0.4), 0.032, 0.03, 0.56, a, 0.05 + s * 0.58, b, { seg: 10 }).cyl(M.paint(0x5f7d38, 0.5), 0.037, 0.037, 0.02, a, 0.6 + s * 0.58, b, { seg: 10 }); } k.add(M.leaf, c.plant('bamboo', 1.1), x, 0, z, { keepUV: true }); k.box(M.concrete, 1.3, 0.12, 1.1, x, 0, z, { r: 0.03 }); k.block(x - 0.7, z - 0.6, x + 0.7, z + 0.6); }
  k.at(-8.4, 0, 5.4, 0, (q) => { q.box(M.concrete, 0.5, 0.12, 0.5, 0, 0, 0, { r: 0.02 }).cyl(M.concrete, 0.13, 0.11, 0.6, 0, 0.12, 0).box(M.concrete, 0.46, 0.08, 0.46, 0, 0.72, 0, { r: 0.02 }).box(M.glow(0xffb860, 2.6), 0.26, 0.24, 0.26, 0, 0.8, 0, { shadow: false }); for (const x of [-0.15, 0.15]) for (const z of [-0.15, 0.15]) q.box(M.concrete, 0.06, 0.25, 0.06, x, 0.8, z); q.cyl(M.concrete, 0.46, 0.08, 0.26, 0, 1.05, 0, { seg: 6 }).ball(M.concrete, 0.07, 0, 1.36, 0); q.block(-0.35, -0.35, 0.35, 0.35); });
  k.at(8.8, 0, 3.7, 0, (q) => { q.box(M.sand, 3.2, 0.05, 2.4, 0, 0, 0).box(M.walnut, 1.1, 0.06, 0.7, 0, 0.3, 0, { r: 0.015 }); for (const x of [-0.45, 0.45]) q.box(M.walnut, 0.06, 0.28, 0.56, x, 0.04, 0); q.lathe(M.iron, [[0, 0], [0.1, 0], [0.13, 0.08], [0.09, 0.15], [0.02, 0.17]], 0, 0.36, 0); for (const x of [-0.3, 0.3]) q.cyl(M.paint(0x8fb09a, 0.4), 0.035, 0.045, 0.07, x, 0.36, 0.12); for (const [x, z] of [[-0.95, 0], [0.95, 0]]) q.box(M.fabric(0x8a3a34), 0.55, 0.09, 0.55, x, 0.05, z, { r: 0.04 }); q.block(-0.6, -0.4, 0.6, 0.4); });
  return {
    lamps: [{ pos: [-5.6, 2.9, 5.6], color: 0xffe2b8, power: 8 }, { pos: [5.6, 2.9, 5.2], color: 0xffe2b8, power: 8 }, { pos: [0, 3.0, 1.6], color: 0xffe2b8, power: 6 }, { pos: [-8.4, 1.0, 5.4], color: 0xffa850, power: 2.4 }],
    spots: [[-6.8, 3.7, 0.6, 'look'], [-1.6, 3.7, 0, 'look'], [5.4, 3.7, 0.2, 'look'], [7.8, 4.9, -2.2, 'stand'], [-7.6, 8.4, 1.9, 'look'], [7.2, 7.4, -1.6, 'phone'], [-9.2, 3.8, 2.2, 'talk']],
    ambience: 'zen',
  };
}

export function cinema(k, M, c) {
  const { fx, rnd } = c, red = M.fabric(0x9a1f2a), dark = M.paint(0x2a1216, 0.9);
  shell(k, M, 18, { wall: dark, floor: M.carpet(0x6a1a22), floorUV: 3, left: M.black, right: dark, ceiling: M.paint(0x1a0c10, 0.95), skirting: M.brassDark });
  // The film: a lift, in the style of the silent era.
  const film = fx.screen(8.2, 3.0, 768, (g, w, h, t) => {
    const T0 = t % 26; g.fillStyle = '#17130e'; g.fillRect(0, 0, w, h); const cream = '#f1e4c4', mid = '#8d7c5c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (T0 < 4) { g.strokeStyle = cream; g.lineWidth = 4; g.strokeRect(24, 20, w - 48, h - 40); g.fillStyle = cream; g.font = `600 58px ${FONT}`; g.fillText('UP', w / 2, h / 2 - 24); g.font = `400 28px ${FONT}`; g.fillText('a film about a lift', w / 2, h / 2 + 34); }
    else if (T0 < 22) { const u = T0 - 4, y = Math.sin(u * 0.55 - 1.57) * 0.5 + 0.5, x0 = w * 0.36, sw = w * 0.28; g.fillStyle = '#2b241a'; g.fillRect(x0, 0, sw, h); for (let i = -1; i < 8; i++) { const fy = ((i * 80 + y * 900) % 640) - 60; g.fillStyle = mid; g.fillRect(0, fy, x0, 7); g.fillRect(x0 + sw, fy, w, 7); g.fillStyle = '#3d3424'; for (let q = 0; q < 3; q++) { g.fillRect(20 + q * 80, fy + 22, 46, 38); g.fillRect(x0 + sw + 30 + q * 80, fy + 22, 46, 38); } } g.strokeStyle = cream; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h * 0.28); g.stroke(); g.fillStyle = cream; g.fillRect(x0 + 24, h * 0.28, sw - 48, h * 0.5); g.fillStyle = '#17130e'; g.fillRect(x0 + 34, h * 0.28 + 10, sw - 68, h * 0.5 - 20); const b = Math.abs(Math.sin(u * 5)) * 3; g.fillStyle = cream; g.beginPath(); g.arc(w / 2, h * 0.48 - b, 17, 0, 7); g.fill(); g.fillRect(w / 2 - 14, h * 0.55 - b, 28, 38); g.fillRect(w / 2 - 20, h * 0.42 - b, 40, 5); g.fillRect(w / 2 - 12, h * 0.33 - b, 24, 20); }
    else { g.fillStyle = cream; g.font = `600 52px ${FONT}`; g.fillText(T0 < 24.5 ? 'The End' : 'Going down', w / 2, h / 2); }
    g.fillStyle = `rgba(255,240,200,${0.03 + Math.random() * 0.05})`; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,245,220,.35)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 12); } if (Math.random() < 0.3) g.fillRect(Math.random() * w, 0, 1, h);
  }, { glow: 1.7, fps: 14 }); film.rotation.y = Math.PI / 2; film.position.set(-11.85, 1.98, 5.2); k.put(film);
  k.box(M.brassDark, 0.08, 0.08, 8.5, -11.85, 0.4, 5.2).box(M.brassDark, 0.08, 0.08, 8.5, -11.85, 3.5, 5.2); for (const z of [0.75, 9.6]) k.at(-11.6, 0, z, Math.PI / 2, (q) => P.curtain(q, M, red, 0.9, 3.6));
  // Raked seating.
  for (let r = 0; r < 5; r++) { const x = -5.8 + r * 1.55, y = r * 0.0; for (let i = 0; i < 6; i++) if (!(i > 4 && r > 3)) k.at(x, y, 4.1 + i * 0.86, -Math.PI / 2, (q) => { q.box(red, 0.56, 0.16, 0.54, 0, 0.34, 0, { r: 0.06 }).box(red, 0.56, 0.68, 0.15, 0, 0.42, -0.27, { r: 0.065, rx: -0.16 }).box(M.walnut, 0.08, 0.56, 0.52, 0.34, 0, 0, { r: 0.02 }).box(M.walnut, 0.08, 0.56, 0.52, -0.34, 0, 0, { r: 0.02 }); q.block(-0.38, -0.36, 0.38, 0.3); }); }
  // Popcorn stand with a warm glow.
  k.at(8.6, 0, 3.4, 0, (q) => { q.box(M.paint(0xb8202c, 0.35), 2.6, 1.0, 0.7, 0, 0, 0, { r: 0.02 }).box(M.marble, 2.7, 0.05, 0.8, 0, 1.0, 0, { r: 0.012 }).box(M.glass, 0.9, 0.85, 0.6, -0.65, 1.05, 0, { shadow: false }).box(M.paint(0xb8202c, 0.35), 0.96, 0.2, 0.66, -0.65, 1.9, 0, { r: 0.02 }).box(M.glow(0xffd070, 2.2), 0.8, 0.01, 0.5, -0.65, 1.89, 0, { shadow: false }); for (let i = 0; i < 110; i++) q.ball(M.paint(0xfff0c0, 0.8), 0.03 + rnd() * 0.018, -0.65 + (rnd() - 0.5) * 0.78, 1.07 + rnd() * 0.32, (rnd() - 0.5) * 0.48, { seg: 6 }); for (let i = 0; i < 4; i++) q.cyl(M.white, 0.07, 0.1, 0.2, 0.25 + i * 0.26, 1.05, 0.1, { seg: 16 }).cyl(M.paint(0xb8202c), 0.073, 0.093, 0.06, 0.25 + i * 0.26, 1.12, 0.1, { seg: 16 }); q.block(-1.4, -0.45, 1.4, 0.45); });
  // Marquee and posters.
  const mq = textPlane(M, ['NOW SHOWING', 'UP'], { w: 2.3, h: 0.8, size: 58, color: '#3a1410', bg: '#ffe9b8', glow: 0.95, weight: 700 }); mq.position.set(0, 1.98, 0.09); k.put(mq); k.box(M.brass, 2.46, 0.96, 0.07, 0, 1.5, 0.045, { r: 0.01 });
  const bulbs = []; for (let i = 0; i < 26; i++) { const u = i / 26, per = 2 * (2.4 + 0.9), d = u * per; let x, y; if (d < 2.4) { x = -1.2 + d; y = 2.43; } else if (d < 3.3) { x = 1.2; y = 2.43 - (d - 2.4); } else if (d < 5.7) { x = 1.2 - (d - 3.3); y = 1.53; } else { x = -1.2; y = 1.53 + (d - 5.7); } bulbs.push([x, y]); }
  const bm = fx.inst(new T.SphereGeometry(0.028, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), bulbs.length, (o, i) => { o.position.set(bulbs[i][0], bulbs[i][1], 0.1); return 0xffffff; }); bm.castShadow = false; k.put(bm);
  const poster = (x, a, b, f) => { const t = c.canvas(256, 384, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 384); g.fillStyle = b; f(g); g.font = `700 34px ${FONT}`; g.textAlign = 'center'; }); const m = new T.Mesh(new T.PlaneGeometry(1.0, 1.5), M.image(t, { glow: 0.5 })); m.position.set(x, 1.85, 0.06); k.put(m); k.box(M.brass, 1.1, 1.6, 0.04, x, 1.05, 0.02); };
  poster(-7.4, '#e8a53a', '#3a1c14', (g) => { g.fillRect(90, 80, 76, 230); g.fillStyle = '#fff2d0'; g.fillRect(100, 150, 56, 80); g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#3a1c14'; g.fillText('SHAFT', 128, 60); }); poster(-9.2, '#25405a', '#f4d8a0', (g) => { g.beginPath(); g.arc(128, 170, 80, 0, 7); g.fill(); g.font = `700 32px ${FONT}`; g.textAlign = 'center'; g.fillText('FLOOR 13', 128, 330); g.fillStyle = '#25405a'; g.fillRect(100, 140, 14, 26); g.fillRect(142, 140, 14, 26); }); poster(7.4, '#c23b2c', '#ffe9c0', (g) => { for (let i = 0; i < 6; i++) g.fillRect(40, 90 + i * 34, 176 - i * 24, 16); g.font = `700 32px ${FONT}`; g.textAlign = 'center'; g.fillText('GOING UP', 128, 50); });
  const beam = fx.beam(0.05, 1.7, 17.6, 0xfff0d0, 0.1); beam.position.set(6.4, 3.3, 5.2); beam.rotation.z = -Math.PI / 2 + 0.07; k.put(beam); k.box(M.black, 0.6, 0.36, 0.4, 6.7, 3.14, 5.2, { r: 0.03 }).rod(M.iron, 0.03, [6.7, 3.4, 5.2], [6.7, CEIL, 5.2]);
  return {
    lamps: [{ pos: [-9.6, 2.0, 5.2], color: 0xffe9c0, power: 7 }, { pos: [8.4, 2.4, 4.4], color: 0xffb060, power: 7 }, { pos: [0, 3.0, 1.5], color: 0xffc890, power: 7 }, { pos: [2, 3.2, 7], color: 0xff7a50, power: 3 }],
    sun: 0.04, lampK: 0.3, flicker: 0,
    spots: [[-5.75, 4.96, -Math.PI / 2, 'sit'], [-5.75, 6.68, -Math.PI / 2, 'sit'], [-4.2, 5.82, -Math.PI / 2, 'sit'], [-4.2, 7.54, -Math.PI / 2, 'sit'], [-2.65, 4.96, -Math.PI / 2, 'sit'], [-1.1, 6.68, -Math.PI / 2, 'sit'], [0.45, 5.82, -Math.PI / 2, 'sit'], [8.0, 2.6, 0, 'work'], [8.8, 4.4, Math.PI, 'talk'], [7.2, 1.3, Math.PI, 'look']],
    ambience: 'cinema', update: (t) => { film.userData.tick(t); const q = Math.floor(t * 5); for (let i = 0; i < bulbs.length; i++) bm.setColorAt(i, c.tint.setRGB(...((i + q) % 3 ? [3.4, 2.2, 0.9] : [0.7, 0.4, 0.15]))); bm.instanceColor.needsUpdate = true; },
  };
}

export function control(k, M, c) {
  const { fx, rnd } = c, navy = M.paint(0x16202c, 0.75);
  shell(k, M, 19, { wall: navy, floor: M.floorBlack, left: navy, right: navy, ceiling: M.paint(0x0f1620, 0.9), skirting: M.glow(0x4ad8ff, 1.3) });
  // The live wall: every lift, every call, as it happens.
  const live = fx.screen(7.6, 2.7, 1024, (g, w, h, t, sim) => {
    g.fillStyle = '#071019'; g.fillRect(0, 0, w, h); if (!sim) return;
    g.font = `500 17px ${FONT}`; g.textBaseline = 'middle'; const rowH = (h - 34) / FLOORS;
    for (let f = 1; f <= FLOORS; f++) { const y = h - 20 - (f - 0.5) * rowH; g.fillStyle = f === 10 ? '#ffd27a' : '#54758a'; g.textAlign = 'right'; g.fillText(f, 34, y); g.fillStyle = f % 2 ? '#0c1a26' : '#0a1520'; g.fillRect(44, y - rowH / 2, 330, rowH - 1.5); const q = sim.waitingAt(f).length; for (let i = 0; i < Math.min(q, 16); i++) { g.fillStyle = '#ffb14a'; g.beginPath(); g.arc(392 + i * 11, y, 4, 0, 7); g.fill(); } for (const k2 of sim.calls) if (k2.floor === f) { g.fillStyle = k2.dir > 0 ? '#7dffb0' : '#ff8a7a'; g.beginPath(); const X = 580 + (k2.dir > 0 ? 0 : 16), s = k2.dir > 0 ? 1 : -1; g.moveTo(X, y - 6 * s); g.lineTo(X - 6, y + 5 * s); g.lineTo(X + 6, y + 5 * s); g.fill(); } }
    sim.cars.forEach((car, i) => { const x = 60 + i * 80, y = h - 20 - (car.pos - 0.5) * rowH; for (const f of car.stops) { g.strokeStyle = 'rgba(255,177,74,.75)'; g.lineWidth = 1.5; g.strokeRect(x + 2, h - 20 - f * rowH + 2, 52, rowH - 5); } g.fillStyle = car.state === 'open' || car.state === 'opening' ? '#ffd27a' : car.dir ? '#4ad8ff' : '#48677c'; g.fillRect(x + 2, y - rowH / 2 + 1, 52, rowH - 3); g.fillStyle = '#071019'; g.textAlign = 'center'; g.font = `700 15px ${FONT}`; g.fillText('ABCD'[i] + ' ' + car.pax.length, x + 28, y + 1); g.font = `500 17px ${FONT}`; });
    const s = sim.summary(); g.textAlign = 'left'; [['average wait', `${s.wait.toFixed(1)} s`], ['delivered', String(s.served)], ['longest wait', `${s.longest.toFixed(0)} s`], ['energy', `${s.kwh.toFixed(2)} kWh`]].forEach(([a, b], i) => { g.fillStyle = '#54758a'; g.font = `500 20px ${FONT}`; g.fillText(a, 660, 40 + i * 80); g.fillStyle = '#e8f6ff'; g.font = `600 40px ${FONT}`; g.fillText(b, 660, 72 + i * 80); });
  }, { glow: 1.5, fps: 8 }); live.position.set(7.6 + 0.35, 1.95, 0.03); live.scale.set(0.98, 0.98, 1); live.position.x = 11.88; live.rotation.y = -Math.PI / 2; live.position.set(11.88, 1.95, 5.0); k.put(live); k.box(M.iron, 0.06, 2.9, 7.8, 11.93, 0.5, 5);
  // Server racks that blink.
  const leds = []; const rack = (x, z, ry) => k.at(x, 0, z, ry, (q) => { q.box(M.black, 0.8, 2.3, 0.7, 0, 0, 0, { r: 0.02 }); const m = q.stack[q.stack.length - 1]; for (let i = 0; i < 14; i++) { q.box(M.iron, 0.72, 0.11, 0.02, 0, 0.14 + i * 0.15, 0.35); for (let j = 0; j < 7; j++) leds.push(new T.Vector3(-0.28 + j * 0.06, 0.2 + i * 0.15, 0.366).applyMatrix4(m)); } q.block(-0.42, -0.38, 0.42, 0.4); });
  for (let i = 0; i < 6; i++) rack(-11.4, 1.2 + i * 1.0, Math.PI / 2); for (let i = 0; i < 4; i++) { rack(-10.2 + i * 0.95, 0.5, 0); rack(7.3 + i * 0.95, 0.5, 0); }
  const lm = fx.inst(new T.BoxGeometry(0.024, 0.024, 0.024), new T.MeshBasicMaterial({ toneMapped: false }), leds.length, (o, i) => { o.position.copy(leds[i]); return 0xffffff; }); lm.castShadow = false; k.put(lm);
  // Desks.
  const mon = []; for (const [x, z] of [[7.6, 3.6], [7.6, 6.4], [9.2, 5.0]]) k.at(x, 0, z, Math.PI / 2 + Math.PI, (q) => { q.box(M.steel, 1.7, 0.05, 0.8, 0, 0.74, 0, { r: 0.012 }).box(M.black, 1.5, 0.74, 0.06, 0, 0, -0.3); for (const s of [-1, 1]) { q.box(M.black, 0.62, 0.4, 0.025, s * 0.36, 0.93, -0.2, { ry: -s * 0.2, r: 0.008 }); const m = fx.screen(0.57, 0.35, 128, (g, w, h, t) => { g.fillStyle = '#06121c'; g.fillRect(0, 0, w, h); g.strokeStyle = s > 0 ? '#4ad8ff' : '#7dffb0'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < w; i += 3) g.lineTo(i, h * 0.5 + Math.sin(i * 0.09 + t * 2 + x) * 14 + Math.sin(i * 0.31 + t * 5) * 5); g.stroke(); g.fillStyle = '#ffb14a'; for (let i = 0; i < 6; i++) g.fillRect(8 + i * 19, h - 8 - (Math.sin(t + i * 2) * 0.5 + 0.5) * 14, 12, 14); }, { glow: 1.5, fps: 6 }); m.position.set(s * 0.36, 1.13, -0.185); m.rotation.y = -s * 0.2; mon.push(m); q.put(m); } q.at(0, 0, 0.72, Math.PI, (e) => P.chair(e, M, M.black, M.fabric(0x24506a))); q.block(-0.9, -0.45, 0.9, 0.45); });
  // Hologram of this very building, with the real lifts moving inside it.
  const hx = -4.4, hz = 6.0, hs = 0.021; k.cyl(M.steel, 0.95, 0.85, 0.62, hx, 0, hz, { seg: 48 }).cyl(M.glow(0x4ad8ff, 2.6), 0.9, 0.9, 0.015, hx, 0.62, hz, { seg: 48, shadow: false }); k.block(hx - 1.05, hz - 1.05, hx + 1.05, hz + 1.05);
  const holo = new T.Group(); holo.position.set(hx, 0.7, hz); const line = new T.LineBasicMaterial({ color: new T.Color(0.35, 1.3, 1.9), transparent: true, opacity: 0.55, toneMapped: false, blending: T.AdditiveBlending });
  const pts = []; for (let f = 0; f <= FLOORS; f++) { const y = f * H * hs, a = 12 * hs, b = 5 * hs; const q = [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]]; for (let i = 0; i < 4; i++) pts.push(...q[i], ...q[(i + 1) % 4]); } for (const [x, z] of [[-12, -5], [12, -5], [12, 5], [-12, 5]]) pts.push(x * hs, 0, z * hs, x * hs, FLOORS * H * hs, z * hs); const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); holo.add(new T.LineSegments(lg, line));
  const hc = CAR_X.map(() => { const m = new T.Mesh(new T.BoxGeometry(2 * hs, 2.7 * hs, 2 * hs), new T.MeshBasicMaterial({ color: new T.Color(4, 2.2, 0.7), toneMapped: false })); holo.add(m); return m; }); k.put(holo); const cone = fx.beam(0.5, 0.88, 1.9, 0x3ac8ff, 0.16); cone.rotation.x = Math.PI; cone.position.set(hx, 0.63, hz); cone.scale.set(0.8, 1, 0.8); k.put(cone);
  const t1 = textPlane(M, 'LIFT CONTROL', { w: 1.9, h: 0.26, size: 58, color: '#9fe8ff', glow: 2, spacing: 8 }); t1.position.set(0, 2.32, 0.03); k.put(t1);
  return {
    lamps: [{ pos: [-4.4, 1.8, 6.0], color: 0x4ac8ff, power: 7 }, { pos: [9.4, 2.4, 5], color: 0x7ac0ff, power: 8 }, { pos: [0, 3.0, 1.5], color: 0xbfe0ff, power: 8 }, { pos: [-9, 2.6, 4], color: 0x6a90ff, power: 5 }],
    sun: 0.15, lampK: 0.35,
    spots: [[8.35, 3.6, Math.PI / 2, 'type'], [8.35, 6.4, Math.PI / 2, 'type'], [9.95, 5.0, Math.PI / 2, 'type'], [-4.4, 7.5, Math.PI, 'look'], [-2.9, 5.4, -1.2, 'talk'], [-9.9, 3.2, -Math.PI / 2, 'work'], [-8.8, 1.6, Math.PI, 'work'], [10.4, 8.2, 1.2, 'look']],
    ambience: 'machine',
    update: (t, dt, env) => { live.userData.tick(t, env.sim); for (const m of mon) m.userData.tick(t); holo.rotation.y = t * 0.22; env.sim.cars.forEach((q, i) => { hc[i].position.set(CAR_X[i] * hs, ((q.ry ?? q.y) + 1.35) * hs, -6.4 * hs); }); const b = Math.floor(t * 6); if (b !== lm.userData.b) { lm.userData.b = b; for (let i = 0; i < leds.length; i++) { const v = Math.sin(i * 12.9898 + Math.floor((b + i * 3) / (3 + (i % 5))) * 78.2) * 0.5 + 0.5; lm.setColorAt(i, c.tint.setRGB(...(v > 0.55 ? (i % 11 === 0 ? [3, 1.4, 0.3] : [0.3, 2.4, 1.1]) : [0.03, 0.08, 0.06]))); } lm.instanceColor.needsUpdate = true; } },
  };
}

export function rooftop(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 20, { wall: M.brick, wallUV: 2.8, floor: M.parquet, floorUV: 3, left: null, right: null, ceiling: null });
  k.box(M.concrete, 24, 0.2, 0.5, 0, CEIL, -0.1);
  // Glass balustrade round the edge.
  const rail = (x, z, w, d) => k.box(M.glass, Math.max(w, 0.015), 1.05, Math.max(d, 0.015), x, 0.05, z, { shadow: false }).box(M.brass, Math.max(w, 0.06), 0.05, Math.max(d, 0.06), x, 1.1, z).box(M.bronze, Math.max(w, 0.08), 0.07, Math.max(d, 0.08), x, 0, z);
  rail(-11.95, 5, 0, 10); rail(11.95, 5, 0, 10); rail(0, 10.0, 24, 0);
  // The bar.
  k.at(-9.0, 0, 1.9, 0, (q) => { q.box(M.marbleGreen, 4.6, 1.02, 0.55, 0, 0, 0.55, { uv: 2 }).box(M.brass, 4.8, 0.05, 0.8, 0, 1.02, 0.55, { r: 0.012 }).box(M.glow(0xffb860, 2.2), 4.5, 0.03, 0.02, 0, 0.96, 0.84, { shadow: false }); q.box(M.walnut, 4.6, 2.4, 0.3, 0, 0, -1.6, { uv: 1.4 }); for (let s = 0; s < 3; s++) { q.box(M.glow(0xffc070, 1.3), 4.3, 0.02, 0.2, 0, 1.0 + s * 0.46, -1.36, { shadow: false }); for (let i = 0; i < 20; i++) q.lathe(M.paint([0x2a6a4a, 0xc8762a, 0xb8c8d0, 0x8a2a2a, 0xe0c060, 0x3a5a9a][Math.floor(rnd() * 6)], 0.08, 0.1), [[0.035, 0], [0.04, 0.01], [0.04, 0.17 + rnd() * 0.05], [0.014, 0.25], [0.014, 0.31]], -2.05 + i * 0.215, 1.02 + s * 0.46, -1.35, { seg: 12 }); } q.block(-2.4, 0.2, 2.4, 0.95); q.block(-2.4, -1.8, 2.4, -1.2); for (let i = 0; i < 5; i++) q.at(-1.8 + i * 0.9, 0, 1.25, 0, (e) => P.stool(e, M, M.fabric(0x9c3a30))); for (let i = 0; i < 4; i++) q.lathe(M.glass, [[0.03, 0], [0.005, 0.01], [0.005, 0.08], [0.05, 0.17]], -1.6 + i * 1.0, 1.07, 0.6, { shadow: false }).lathe(M.paint(0xff8a3a, 0.1), [[0.006, 0.09], [0.035, 0.15], [0, 0.15]], -1.6 + i * 1.0, 1.07, 0.6); });
  // Fire pit and sofas.
  k.at(5.6, 0, 6.4, 0, (q) => { q.cyl(M.concrete, 0.72, 0.8, 0.42, 0, 0, 0, { seg: 40 }).cyl(M.iron, 0.55, 0.55, 0.02, 0, 0.42, 0, { seg: 40 }); for (let i = 0; i < 26; i++) q.ball(M.black, 0.06, (rnd() - 0.5) * 0.8, 0.44, (rnd() - 0.5) * 0.8, { seg: 7 }); const f = fx.fire(0.95, 0.85); f.position.y = 0.42; q.put(f); q.block(-0.9, -0.9, 0.9, 0.9); });
  k.at(5.6, 0, 8.6, Math.PI, (q) => P.sofa(q, M, M.fabric(0xe6dac4), 2.4)); k.at(8.0, 0, 6.4, -Math.PI / 2, (q) => P.sofa(q, M, M.fabric(0xe6dac4), 2.2)); k.at(5.6, 0, 6.4, 0, (q) => P.rug(q, M, M.carpet(0x2f5a54), 6.2, 5.2));
  // String lights between poles.
  const poles = [[-11.6, 3.4], [-4, 9.6], [3.6, 3.7], [11.6, 9.6], [-11.6, 9.6], [11.6, 2.2]]; for (const [x, z] of poles) { k.cyl(M.iron, 0.04, 0.03, 3.3, x, 0, z); k.block(x - 0.12, z - 0.12, x + 0.12, z + 0.12); }
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 1], [1, 3], [2, 5], [0, 2]]) { const [x0, z0] = poles[a], [x1, z1] = poles[b], n = 17, P0 = []; for (let i = 0; i <= n; i++) { const u = i / n; P0.push([x0 + (x1 - x0) * u, 3.28 - Math.sin(u * Math.PI) * 0.55, z0 + (z1 - z0) * u]); } k.tube(M.black, P0, 0.006, { n: 40, seg: 4 }); P0.forEach((p, i) => { if (i % 1 === 0 && i && i < n) k.ball(M.glow(0xffc470, 6), 0.036, p[0], p[1] - 0.05, p[2], { seg: 8 }); }); }
  // Telescope, planters, a DJ in the corner.
  k.at(10.6, 0, 8.9, 0.7, (q) => { for (let i = 0; i < 3; i++) q.rod(M.walnut, 0.028, [0, 1.1, 0], [Math.cos(i * 2.09) * 0.45, 0, Math.sin(i * 2.09) * 0.45]); q.rod(M.brassPolished, 0.07, [0, 1.0, -0.4], [0, 1.5, 0.6], { seg: 18 }); q.block(-0.4, -0.5, 0.4, 0.5); });
  k.at(9.6, 0, 1.5, 0, (q) => { q.box(M.black, 1.9, 0.95, 0.6, 0, 0, 0, { r: 0.02 }).box(M.glow(0xff5a9a, 2), 1.8, 0.03, 0.02, 0, 0.86, 0.31, { shadow: false }).box(M.glow(0x4ad8ff, 2), 1.8, 0.03, 0.02, 0, 0.1, 0.31, { shadow: false }); for (const x of [-0.5, 0.5]) q.cyl(M.steel, 0.22, 0.22, 0.03, x, 0.95, 0, { seg: 32 }).cyl(M.black, 0.2, 0.2, 0.035, x, 0.95, 0, { seg: 32 }); for (const x of [-1.4, 1.4]) { q.box(M.black, 0.55, 1.5, 0.5, x, 0, -0.3, { r: 0.02 }).cyl(M.iron, 0.2, 0.2, 0.02, x, 0.42, -0.04, { rx: Math.PI / 2 }).cyl(M.iron, 0.12, 0.12, 0.02, x, 1.05, -0.04, { rx: Math.PI / 2 }); } q.block(-1.7, -0.6, 1.7, 0.4); });
  for (const [x, z, kind] of [[-6.35, 1.0, 'fig'], [6.35, 1.0, 'palm'], [-11.3, 7.4, 'palm'], [0, 9.5, 'fern'], [-7.6, 9.5, 'flowers'], [11.3, 4.4, 'palm']]) k.at(x, 0, z, 0, (q) => P.planter(q, M, kind, rnd, { scale: 1.45, pot: M.paint(0x3a3f44, 0.6), r: 0.3, h: 0.5 }));
  for (const [x, z] of [[-6.2, 6.2], [-3.4, 7.0], [-8.4, 8.0]]) { k.at(x, 0, z, 0, (q) => { P.roundTable(q, M, M.marble, 0.34, 1.0); q.cyl(M.glow(0xffa850, 4), 0.03, 0.03, 0.07, 0, 1.04, 0, { shadow: false }); }); }
  return {
    open: true,
    lamps: [{ pos: [-8.4, 2.7, 3.4], color: 0xffbe78, power: 9 }, { pos: [5.6, 1.0, 6.4], color: 0xff7a30, power: 8 }, { pos: [0, 2.9, 2.0], color: 0xffcf94, power: 7 }, { pos: [-4, 2.9, 7.4], color: 0xffc484, power: 6 }],
    lampK: 0.35, flicker: 1,
    spots: [[-10.2, 3.75, Math.PI, 'drink'], [-9.0, 3.9, Math.PI, 'talk'], [-9.0, 1.3, 0, 'work'], [-6.0, 5.4, -0.2, 'drink'], [-5.5, 6.7, -2.2, 'talk'], [-3.0, 7.8, 2.6, 'drink'], [5.0, 8.25, Math.PI, 'sit'], [6.2, 8.25, Math.PI, 'sit'], [7.65, 6.1, -Math.PI / 2, 'sit'], [10.1, 8.2, 0.8, 'look'], [9.5, 0.6, 0, 'dance'], [8.2, 3.2, 2.6, 'dance'], [10.0, 3.3, -2.6, 'dance'], [9.0, 4.1, 3.0, 'dance'], [1.6, 8.9, 0, 'look']],
    ambience: 'roof',
  };
}
