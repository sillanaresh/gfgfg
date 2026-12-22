// Floors 8, 9 and 11 to 14.
import * as T from '../../../vendor/three.js';
import { CEIL } from '../../config.js';
import { shell, textPlane, FONT } from '../shell.js';
import { P } from '../props.js';

const TAU = Math.PI * 2;

export function pool(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 8, { wall: M.whiteTile, wallUV: 1.8, floor: M.floorPool, floorUV: 2.4, left: 'glass', right: M.whiteTile, sideUV: 1.8, ceiling: M.paint(0xeaf6f4, 0.9), skirting: M.paint(0x2a7f92, 0.3) });
  k.box(M.paint(0x2a7f92, 0.25), 24, 0.14, 0.01, 0, 1.1, 0.005);
  // Raised pool with a tiled rim.
  const x0 = -6.4, x1 = 6.4, z0 = 4.7, z1 = 9.1, h = 0.46, cx = 0, cz = (z0 + z1) / 2;
  for (const [w, d, x, z] of [[x1 - x0, 0.34, cx, z0], [x1 - x0, 0.34, cx, z1], [0.34, z1 - z0 + 0.34, x0, cz], [0.34, z1 - z0 + 0.34, x1, cz]]) k.box(M.poolTile, w, h, d, x, 0, z, { uv: 1.6 }).box(M.marble, w + 0.06, 0.05, d + 0.08, x, h, z, { r: 0.015 });
  k.box(M.poolTile, x1 - x0, 0.03, z1 - z0, cx, 0.01, cz, { uv: 1.6 }); k.block(x0 - 0.25, z0 - 0.3, x1 + 0.25, z1 + 0.3);
  const water = fx.water(x1 - x0 - 0.3, z1 - z0 - 0.3, { color: 0x3fc4d6, opacity: 0.62 }); water.position.set(cx, h - 0.06, cz); k.put(water);
  const under = fx.caustics(x1 - x0, z1 - z0, 0xbff6ff, 0.75, 1.7); under.rotation.x = -Math.PI / 2; under.position.set(cx, 0.06, cz); k.put(under);
  const cw = fx.caustics(23, 3.6, 0x9fefff, 0.2, 2.2); cw.position.set(0, 1.86, 0.02); k.put(cw); const cc = fx.caustics(20, 9, 0x9fefff, 0.24, 2.4); cc.rotation.x = Math.PI / 2; cc.position.set(0, CEIL - 0.01, 5); k.put(cc);
  for (const x of [-4.4, 4.4]) for (const s of [-0.28, 0.28]) k.tube(M.chrome, [[x + s, 0.05, z0 + 0.4], [x + s, 0.7, z0 + 0.35], [x + s, 1.15, z0 + 0.1], [x + s, 1.0, z0 - 0.2], [x + s, 0.5, z0 - 0.24]], 0.022, { n: 24 });
  // A flamingo and a beach ball.
  const fl = new T.Group(), pink = M.paint(0xff86b0, 0.3), add = (g, m, x, y, z) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; fl.add(q); };
  add(new T.TorusGeometry(0.42, 0.17, 16, 36).rotateX(Math.PI / 2), pink, 0, 0.06, 0); add(new T.TubeGeometry(new T.CatmullRomCurve3([[0.42, 0.1, 0], [0.62, 0.45, 0], [0.42, 0.75, 0], [0.5, 1.0, 0], [0.68, 0.95, 0]].map((p) => new T.Vector3(...p))), 30, 0.075, 12), pink, 0, 0, 0); add(new T.ConeGeometry(0.06, 0.18, 12).rotateZ(-2.2), M.black, 0.77, 0.86, 0); for (const s of [-1, 1]) add(new T.SphereGeometry(0.018, 8, 8), M.black, 0.66, 1.0, s * 0.07); k.put(fl);
  const ball = new T.Mesh(new T.SphereGeometry(0.24, 28, 18), M.image(c.canvas(256, 128, (g) => { ['#ff4f4f', '#ffffff', '#ffd23a', '#ffffff', '#3aa0ff', '#ffffff'].forEach((q, i) => { g.fillStyle = q; g.fillRect((i * 256) / 6, 0, 43, 128); }); }), { rough: 0.3 })); ball.castShadow = true; k.put(ball);
  // Loungers, parasols, towels.
  const lounger = (x, z, ry, col) => k.at(x, 0, z, ry, (q) => { q.box(M.oak, 0.62, 0.05, 1.7, 0, 0.3, 0).box(M.fabric(col), 0.58, 0.07, 1.16, 0, 0.35, 0.26, { r: 0.03 }).box(M.fabric(col), 0.58, 0.07, 0.72, 0, 0.5, -0.55, { r: 0.03, rx: 0.55 }); for (const a of [-0.26, 0.26]) for (const b of [-0.6, 0.7]) q.box(M.oak, 0.05, 0.3, 0.05, a, 0, b); q.block(-0.4, -0.95, 0.4, 0.95); });
  [[-9.6, 6.0, 0xffffff], [-8.2, 6.0, 0xffe0a0], [8.2, 6.2, 0xffffff], [9.6, 6.2, 0xbfe6ea], [11, 6.2, 0xffe0a0]].forEach(([x, z, q]) => lounger(x, z, 0, q));
  for (const x of [-8.9, 8.9]) { k.cyl(M.chrome, 0.025, 0.025, 2.3, x, 0, 5.4).add(M.fabric(x < 0 ? 0xf0604a : 0x2a9fb0), new T.ConeGeometry(1.25, 0.42, 8, 1, true), x, 2.36, 5.4); k.block(x - 0.15, 5.25, x + 0.15, 5.55); }
  k.at(-10.9, 0, 1.0, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.7, pot: M.paint(0xffffff, 0.5), r: 0.32, h: 0.5 })); k.at(6.35, 0, 1.0, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.5, pot: M.paint(0xffffff, 0.5) }));
  k.torus(M.paint(0xff5a3a, 0.4), 0.3, 0.075, 8.6, 1.9, 0.09, { seg: 40 }); for (let i = 0; i < 4; i++) k.torus(M.white, 0.3, 0.079, 8.6, 1.9, 0.09, { arc: 0.35, rz: i * Math.PI / 2 + 0.6, seg: 10 });
  k.box(M.oak, 2.6, 2.3, 0.1, 10.4, 0, 0.1, { uv: 1.2 }).box(M.glow(0xffc070, 0.8), 0.7, 0.7, 0.02, 10.4, 1.2, 0.16, { shadow: false }); const s = textPlane(M, 'SAUNA', { w: 1.1, h: 0.26, size: 100, color: '#4a2a12', spacing: 12 }); s.position.set(10.4, 2.15, 0.17); k.put(s);
  for (let i = 0; i < 6; i++) k.cyl(M.glow(0xf4ffff, 5), 0.11, 0.11, 0.01, -7.5 + i * 3, CEIL - 0.012, 2.4, { shadow: false }).cyl(M.glow(0xf4ffff, 5), 0.11, 0.11, 0.01, -7.5 + i * 3, CEIL - 0.012, 7, { shadow: false });
  return {
    lamps: [{ pos: [-5.5, 3.3, 3.2], color: 0xe4fbff, power: 5 }, { pos: [5.5, 3.3, 3.2], color: 0xe4fbff, power: 5 }, { pos: [0, 1.2, 6.9], color: 0x5fe0f0, power: 5 }, { pos: [0, 3.3, 7.4], color: 0xeafcff, power: 4 }],
    spots: [[-3.2, 6.4, 1.2, 'swim', -0.04], [2.6, 7.6, -1.4, 'swim', -0.04], [-9.6, 6.1, 0, 'lie', 0.05], [9.6, 6.3, 0, 'lie', 0.05], [-7.0, 3.9, 0.6, 'talk'], [3.4, 4.0, 0.2, 'look'], [8.0, 1.3, Math.PI, 'look'], [-3.4, 3.9, 0, 'phone'], [10.9, 4.2, 0, 'stand']],
    ambience: 'pool', update: (t) => { fl.position.set(1.8 + Math.sin(t * 0.13) * 1.4, 0.4 + Math.sin(t * 1.3) * 0.018, 6.7 + Math.cos(t * 0.17) * 0.8); fl.rotation.y = t * 0.12; fl.rotation.z = Math.sin(t * 1.1) * 0.03; ball.position.set(-2.4 + Math.sin(t * 0.21) * 1.6, 0.56 + Math.sin(t * 1.9) * 0.02, 7.2 + Math.cos(t * 0.19) * 0.9); ball.rotation.set(t * 0.2, t * 0.3, 0); },
  };
}

export function music(k, M, c) {
  const { fx, rnd } = c, wine = M.fabric(0x7c1f2a);
  shell(k, M, 9, { wall: M.walnut, wallUV: 2, floor: M.floorParquet, floorUV: 4, left: M.walnut, right: M.walnut, sideUV: 2, ceiling: M.paint(0x2a1c18, 0.9) });
  // Acoustic waves overhead.
  for (let i = 0; i < 9; i++) {
    const w = new T.CylinderGeometry(1.5, 1.5, 22, 24, 1, true, -0.36, 0.72).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), id = w.index.array, nn = w.attributes.normal.array;
    for (let q = 0; q < id.length; q += 3) [id[q], id[q + 1]] = [id[q + 1], id[q]]; for (let q = 0; q < nn.length; q++) nn[q] *= -1; // seen from below
    k.add(M.oak, w, 0, CEIL - 1.68 + (i % 2) * 0.1, 0.95 + i * 1.04, { shadow: false, uv: 2 });
  }
  // Stage on the left with curtains.
  k.cyl(M.walnut, 2.7, 2.7, 0.24, -7.6, 0, 5.4, { seg: 64, uv: 1.6 }).cyl(M.brass, 2.73, 2.73, 0.04, -7.6, 0.21, 5.4, { seg: 64 }); k.block(-10.2, 2.9, -5.0, 7.9);
  for (let i = 0; i < 5; i++) k.at(-11.7, 0, 2.2 + i * 1.7, Math.PI / 2, (q) => P.curtain(q, M, wine, 1.6, 3.5));
  // Grand piano.
  const lac = M.paint(0x0b0a0c, 0.09);
  k.at(-7.7, 0.24, 5.3, 0.5, (q) => {
    const s = new T.Shape(); s.moveTo(-0.76, 0); s.lineTo(0.76, 0); s.lineTo(0.76, 0.85); s.bezierCurveTo(0.76, 1.5, 0.2, 1.3, 0.05, 1.75); s.bezierCurveTo(-0.08, 2.1, -0.76, 2.1, -0.76, 1.6); s.closePath();
    q.extrude(lac, s, 0.3, 0, 0.98, 0, { rx: Math.PI / 2, bevel: 0.01, curve: 24 }); q.extrude(lac, s, 0.025, -0.76, 1.0, 0, { rx: Math.PI / 2 }).box(lac, 1.52, 0.1, 0.34, 0, 0.72, -0.17).box(lac, 1.52, 0.3, 0.04, 0, 0.95, 0.02);
    q.at(-0.76, 1.0, 0, 0, () => {}); for (const [x, z] of [[-0.62, 0.1], [0.62, 0.1], [-0.4, 1.65]]) q.cyl(lac, 0.045, 0.06, 0.68, x, 0, z);
    q.box(M.paint(0xe9c56a, 0.3, 0.8), 1.3, 0.012, 1.2, 0, 0.985, 0.7); for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) q.box(lac, 0.016, 0.018, 0.09, -0.69 + i * 0.0388 + 0.02, 0.842, -0.19);
    q.box(lac, 0.6, 0.06, 0.34, 0, 0.44, -0.72, { r: 0.02 }); for (const x of [-0.25, 0.25]) for (const z of [-0.84, -0.6]) q.box(lac, 0.03, 0.44, 0.03, x, 0, z);
  });
  const keys = fx.inst(new T.BoxGeometry(0.035, 0.02, 0.14), M.paint(0xfaf6ea, 0.25), 36, (o, i) => { o.position.set(-0.69 + i * 0.0388, 0.83, -0.215); }); k.at(-7.7, 0.24, 5.3, 0.5, (q) => q.put(keys));
  // Double bass and drums.
  k.at(-9.4, 0.24, 6.7, 1.9, (q) => { const w = M.paint(0x8a4a20, 0.25); q.ball(w, 0.34, 0, 0.5, 0, { sz: 0.42 }).ball(w, 0.27, 0, 0.98, 0, { sz: 0.42 }).box(M.black, 0.05, 1.0, 0.03, 0, 1.05, 0.08, { rx: 0.03 }).ball(w, 0.05, 0, 2.1, 0.1); for (let i = 0; i < 4; i++) q.rod(M.brassPolished, 0.003, [-0.02 + i * 0.013, 0.42, 0.18], [-0.02 + i * 0.013, 2.0, 0.12]); });
  k.at(-8.9, 0.24, 3.9, 0.9, (q) => { const r = M.paint(0xb8262e, 0.2); q.add(r, new T.CylinderGeometry(0.3, 0.3, 0.4, 32).rotateX(Math.PI / 2), 0, 0.32, 0).add(M.white, new T.CylinderGeometry(0.285, 0.285, 0.41, 32).rotateX(Math.PI / 2), 0, 0.32, 0).cyl(r, 0.18, 0.18, 0.22, -0.28, 0.62, 0).cyl(r, 0.2, 0.2, 0.24, 0.3, 0.6, 0).cyl(M.white, 0.2, 0.2, 0.01, 0.3, 0.84, 0).cyl(M.brassPolished, 0.28, 0.02, 0.03, -0.55, 1.05, -0.1).cyl(M.brassPolished, 0.3, 0.02, 0.03, 0.6, 1.15, -0.1).rod(M.chrome, 0.01, [-0.55, 0, -0.1], [-0.55, 1.06, -0.1]).rod(M.chrome, 0.01, [0.6, 0, -0.1], [0.6, 1.16, -0.1]); });
  // Seats facing the stage.
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) k.at(1.2 + r * 1.35 + (r > 2 ? 0.3 : 0), 0, 4.4 + i * 1.12, -Math.PI / 2, (q) => { q.box(wine, 0.5, 0.12, 0.5, 0, 0.4, 0, { r: 0.05 }).box(wine, 0.5, 0.56, 0.1, 0, 0.48, -0.24, { r: 0.045, rx: -0.12 }).box(M.brass, 0.42, 0.4, 0.04, 0, 0, -0.1); q.block(-0.27, -0.32, 0.27, 0.27); });
  // Organ pipes on the right wall.
  for (let i = 0; i < 23; i++) { const h = 1.3 + Math.abs(Math.sin(i * 0.41)) * 1.7; k.cyl(M.brassPolished, 0.085, 0.1, h, 11.6, 0.6, 1.4 + i * 0.32, { seg: 18 }).cyl(M.brassPolished, 0.02, 0.085, 0.26, 11.6, 0.34, 1.4 + i * 0.32, { seg: 14 }); } k.box(M.walnut, 0.6, 0.5, 7.6, 11.6, 0, 5, { uv: 1.4 }); k.block(11.2, 1.2, 12, 8.9);
  const beams = [[-7.6, 5.4, 0xffd9a0], [-9.0, 4.0, 0xff9a70], [-9.3, 6.6, 0xffb890]].map(([x, z, q]) => { const b = fx.beam(0.1, 1.25, 3.4, q, 0.3); b.position.set(x + 1.2, 3.62, z); b.rotation.z = -0.3; k.put(b); k.cyl(M.black, 0.1, 0.13, 0.26, x + 1.25, 3.44, z, { rz: -0.3 }); return b; });
  for (const x of [-6.4, -1.2, 1.2, 6.4]) k.cyl(M.brass, 0.05, 0.05, 0.05, x, 1.9, 0.06, { rx: Math.PI / 2 }).add(M.glow(0xffc884, 1.8), new T.CylinderGeometry(0.1, 0.07, 0.24, 20, 1, true), x, 2.1, 0.14, { shadow: false });
  const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31, 34];
  return {
    lamps: [{ pos: [-7.4, 3.0, 5.2], color: 0xffcf94, power: 11 }, { pos: [3, 3.2, 5.6], color: 0xffa870, power: 5 }, { pos: [0, 3.0, 1.4], color: 0xffd2a0, power: 6 }, { pos: [10.2, 2.4, 5], color: 0xffb878, power: 5 }],
    sun: 0.3, lampK: 0.6,
    spots: [[1.25, 4.4, -Math.PI / 2, 'sit'], [1.25, 6.64, -Math.PI / 2, 'sit'], [2.6, 5.52, -Math.PI / 2, 'sit'], [2.6, 7.76, -Math.PI / 2, 'sit'], [3.95, 4.4, -Math.PI / 2, 'sit'], [5.6, 6.64, -Math.PI / 2, 'sit'], [-3.6, 7.6, -1.2, 'dance'], [-3.8, 4.0, -1.5, 'look'], [-2.8, 6.8, -1.4, 'dance']],
    ambience: 'music', update: (t) => { const b = Math.floor(t * 4); keys.userData.move((o, i) => { let on = 0; for (let v = 0; v < 3; v++) if (scale[Math.abs(Math.floor(Math.sin((b >> v) * 12.9 + v * 7) * 8)) % 15] + (v ? 0 : 1) === i) on = 1; o.position.set(-0.69 + i * 0.0388, 0.83 - on * 0.012, -0.215); o.rotation.x = on * 0.05; }); beams.forEach((q, i) => { q.rotation.z = -0.3 + Math.sin(t * 0.5 + i * 2) * 0.05; }); },
  };
}

export function office(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 11, { wall: M.paint(0xe9e4d8, 0.9), floor: M.carpet(0x5f7f86), floorUV: 3, left: 'glass', right: 'glass', ceiling: M.concrete });
  const col = M.paint(0xf08a4a, 0.6); k.box(col, 5.6, CEIL, 0.02, -9.1, 0, 0.012).box(M.paint(0x2f7a72, 0.6), 5.6, CEIL, 0.02, 9.1, 0, 0.012);
  const screens = [];
  const kinds = [
    (g, w, h, t) => { g.fillStyle = '#101722'; g.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { g.fillStyle = ['#7ad0ff', '#ffb86a', '#9df09a', '#c0a0ff'][(i + Math.floor(t * 0.7)) % 4]; g.fillRect(8 + (i % 3) * 8, 8 + i * 8, 20 + ((i * 37 + Math.floor(t * 0.7) * 13) % 70), 3); } },
    (g, w, h, t) => { g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const v = 0.35 + 0.5 * Math.abs(Math.sin(i * 1.3 + t * 0.3)); g.fillStyle = i % 2 ? '#2f7a72' : '#f08a4a'; g.fillRect(12 + i * 14, h - 10 - v * 60, 9, v * 60); } },
    (g, w, h, t) => { g.fillStyle = '#e6eef4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i * 3 + j * 5) % 4 === 0 ? '#ffd27a' : '#ffffff'; g.fillRect(6 + i * 24, 8 + j * 21, 21, 17); } },
  ];
  const station = (x, z, ry) => k.at(x, 0, z, ry, (q) => {
    P.desk(q, M, M.oak, M.white, 1.5, 0.74); q.box(M.black, 0.62, 0.38, 0.02, 0, 0.93, -0.16, { r: 0.008 }).box(M.steel, 0.06, 0.2, 0.03, 0, 0.77, -0.18).box(M.steel, 0.22, 0.012, 0.16, 0, 0.765, -0.17).box(M.white, 0.42, 0.014, 0.13, 0, 0.765, 0.12, { r: 0.004 }).cyl(M.paint([0xf08a4a, 0x2f7a72, 0xffd27a][Math.floor(rnd() * 3)], 0.4), 0.035, 0.04, 0.09, 0.5, 0.765, 0.1);
    const i = Math.floor(rnd() * 3), s = fx.screen(0.58, 0.34, 128, kinds[i], { glow: 1.1, fps: 1 }); s.position.set(0, 1.12, -0.147); screens.push(s); q.put(s);
    if (rnd() < 0.5) q.box(M.white, 0.22, 0.05, 0.3, -0.5, 0.765, 0);
    q.at(0, 0, 0.62, Math.PI, (e) => { e.box(M.fabric(0x33454a), 0.46, 0.08, 0.46, 0, 0.42, 0, { r: 0.03 }).box(M.fabric(0x33454a), 0.44, 0.5, 0.06, 0, 0.55, -0.24, { r: 0.03, rx: -0.1 }).cyl(M.iron, 0.025, 0.025, 0.3, 0, 0.12, 0); for (let a = 0; a < 5; a++) e.rod(M.iron, 0.016, [0, 0.12, 0], [Math.cos(a * 1.257) * 0.26, 0.04, Math.sin(a * 1.257) * 0.26]); e.block(-0.25, -0.28, 0.25, 0.25); });
  });
  for (const x of [-10.2, -8.4, -6.6]) { station(x, 4.6, 0); station(x, 7.6, 0); }
  for (const x of [6.6, 8.4]) station(x, 4.6, 0);
  // Glass meeting room.
  k.box(M.glass, 0.02, 2.8, 3.6, 6.0, 0, 8.1, { shadow: false }).box(M.glass, 5.8, 2.8, 0.02, 8.9, 0, 6.3, { shadow: false }).box(M.iron, 5.9, 0.05, 0.05, 8.95, 2.8, 6.3).box(M.iron, 0.05, 0.05, 3.6, 6.0, 2.8, 8.1); k.block(5.9, 6.2, 6.1, 8.6); k.block(6, 6.2, 11.8, 6.4);
  k.at(9.0, 0, 8.1, 0, (q) => { q.box(M.oak, 2.8, 0.06, 1.0, 0, 0.72, 0, { r: 0.03 }).box(M.iron, 0.9, 0.72, 0.1, 0, 0, 0); q.block(-1.4, -0.5, 1.4, 0.5); for (const x of [-0.8, 0.8]) for (const s of [-1, 1]) q.at(x, 0, s * 0.82, s > 0 ? Math.PI : 0, (e) => P.chair(e, M, M.white, M.fabric(0xf08a4a))); });
  const wb = new T.Mesh(new T.PlaneGeometry(2.6, 1.4), M.image(c.canvas(640, 345, (g) => { g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, 640, 345); g.strokeStyle = '#2a5a9a'; g.lineWidth = 5; g.font = `500 34px ${FONT}`; g.fillStyle = '#c8402a'; g.fillText('why is lift C always late?', 30, 50); g.strokeRect(40, 90, 110, 200); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40, 90 + i * 40); g.lineTo(150, 90 + i * 40); g.stroke(); } g.strokeStyle = '#2f7a4a'; g.beginPath(); g.moveTo(200, 270); g.bezierCurveTo(300, 260, 330, 120, 420, 180); g.bezierCurveTo(480, 220, 520, 90, 600, 80); g.stroke(); g.fillStyle = '#ffe27a'; for (let i = 0; i < 4; i++) g.fillRect(230 + i * 90, 240 + (i % 2) * 30, 62, 58); }), { rough: 0.3 })); wb.position.set(9.1, 1.75, 0.05); k.put(wb); k.box(M.steel, 2.68, 1.48, 0.03, 9.1, 1.01, 0.02);
  // Table tennis, because it is that sort of office.
  k.at(-0.2, 0, 6.6, Math.PI / 2, (q) => { q.box(M.paint(0x1f6a5a, 0.5), 1.35, 0.04, 2.4, 0, 0.72, 0).box(M.white, 1.35, 0.002, 0.03, 0, 0.761, 0).box(M.white, 0.02, 0.002, 2.4, 0, 0.761, 0).box(M.white, 1.5, 0.14, 0.01, 0, 0.76, 0); for (const x of [-0.55, 0.55]) for (const z of [-1, 1]) q.box(M.iron, 0.05, 0.72, 0.05, x, 0, z); q.block(-0.75, -1.25, 0.75, 1.25); });
  const pp = new T.Mesh(new T.SphereGeometry(0.024, 12, 10), M.paint(0xffa53a, 0.4)); pp.castShadow = true; k.put(pp);
  k.at(6.35, 0, 0.8, 0, (q) => { q.box(M.white, 0.36, 1.0, 0.36, 0, 0, 0, { r: 0.03 }).cyl(M.paint(0x8ad0f0, 0.1), 0.14, 0.14, 0.36, 0, 1.02, 0); q.block(-0.25, -0.25, 0.25, 0.25); }); k.at(-6.35, 0, 0.8, 0, (q) => P.planter(q, M, 'monstera', rnd, { scale: 1.3, pot: M.white }));
  k.at(-11.3, 0, 9.0, 0, (q) => P.planter(q, M, 'fig', rnd, { scale: 1.4, pot: M.white }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) k.box(M.glow(0xf6faff, 3.2), 3.2, 0.03, 0.1, -8.4 + i * 5.6, CEIL - 0.42, 2.2 + r * 2.7, { shadow: false }).rod(M.black, 0.005, [-8.4 + i * 5.6 - 1.2, CEIL - 0.4, 2.2 + r * 2.7], [-8.4 + i * 5.6 - 1.2, CEIL, 2.2 + r * 2.7]).rod(M.black, 0.005, [-8.4 + i * 5.6 + 1.2, CEIL - 0.4, 2.2 + r * 2.7], [-8.4 + i * 5.6 + 1.2, CEIL, 2.2 + r * 2.7]);
  return {
    lamps: [{ pos: [-7, 3.1, 5.2], color: 0xf4f6ff, power: 11 }, { pos: [7, 3.1, 5.2], color: 0xf4f6ff, power: 11 }, { pos: [0, 3.1, 1.6], color: 0xfff0dc, power: 7 }, { pos: [0, 3.1, 7], color: 0xf4f6ff, power: 6 }],
    spots: [[-10.2, 5.2, Math.PI, 'type'], [-8.4, 5.2, Math.PI, 'type'], [-6.6, 8.2, Math.PI, 'type'], [-10.2, 8.2, Math.PI, 'type'], [6.6, 5.2, Math.PI, 'type'], [8.4, 5.2, Math.PI, 'type'], [-1.75, 6.6, Math.PI / 2, 'play'], [1.35, 6.6, -Math.PI / 2, 'play'], [8.4, 1.3, Math.PI, 'talk'], [5.6, 1.4, 1.2, 'drink'], [3.6, 3.9, 0.6, 'phone']],
    ambience: 'office', update: (t) => { for (const s of screens) s.userData.tick(t); const u = (t * 1.25) % 2, q = u < 1 ? u : 2 - u; pp.position.set(-0.2 + (q - 0.5) * 2.6, 0.79 + Math.abs(Math.sin(u * Math.PI + (u < 1 ? 0.6 : 0.6))) * 0.34, 6.6 + Math.sin(t * 0.9) * 0.3); },
  };
}

export function gallery(k, M, c) {
  const { fx, rnd } = c, white = M.paint(0xf4f1ea, 0.92);
  shell(k, M, 12, { wall: white, floor: M.floorWhite, left: white, right: white, ceiling: M.paint(0xf7f5f0, 0.95), skirting: M.paint(0xd8d2c6, 0.8) });
  const pal = [['#d64f3a', '#f2b33d', '#2d4a5a', '#f4e9d6'], ['#2a6f62', '#f08a4a', '#f7d9c0', '#23283a'], ['#e0567a', '#3a5fc0', '#ffd24a', '#fbf5ea'], ['#8a5cd6', '#4ab8a8', '#f4b8c8', '#1f1a2e']];
  const art = (seed, w, h) => c.canvas(512, Math.round((512 * h) / w), (g, W, H) => {
    const p = pal[seed % 4], style = seed % 5; g.fillStyle = p[3]; g.fillRect(0, 0, W, H);
    const R = (() => { let a = seed * 99 + 5; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    if (style === 0) for (let i = 0; i < 9; i++) { g.fillStyle = p[i % 3]; g.beginPath(); g.arc(R() * W, R() * H, 30 + R() * 120, 0, 7); g.fill(); }
    else if (style === 1) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.fillStyle = p[Math.floor(R() * 4)]; const s = W / 6, u = H / 6; g.fillRect(x * s, y * u, s, u); g.fillStyle = p[Math.floor(R() * 4)]; g.beginPath(); g.moveTo(x * s, y * u); g.arc(x * s, y * u, s, 0, Math.PI / 2); g.fill(); }
    else if (style === 2) { for (let i = 0; i < 26; i++) { g.strokeStyle = p[i % 3]; g.lineWidth = 6 + R() * 12; g.beginPath(); const o = H * (i / 26); g.moveTo(0, o); g.bezierCurveTo(W * 0.3, o - 90 * R(), W * 0.6, o + 110 * R(), W, o - 30); g.stroke(); } }
    else if (style === 3) { let x = 0; while (x < W) { const s = 14 + R() * 70; g.fillStyle = p[Math.floor(R() * 4)]; g.fillRect(x, 0, s, H); x += s; } g.fillStyle = p[0]; g.beginPath(); g.arc(W * 0.6, H * 0.4, W * 0.2, 0, 7); g.fill(); }
    else { g.fillStyle = p[2]; g.fillRect(W * 0.12, H * 0.1, W * 0.76, H * 0.34); g.fillStyle = p[0]; g.fillRect(W * 0.12, H * 0.5, W * 0.76, H * 0.4); }
  });
  const hang = (x, z, ry, w, h, seed) => k.at(x, 0, z, ry, (q) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), M.image(art(seed, w, h), { rough: 0.75 })); m.position.set(0, 1.85, 0.075); q.put(m); q.box(seed % 2 ? M.black : M.oak, w + 0.1, h + 0.1, 0.06, 0, 1.8 - h / 2, 0.035).box(M.white, 0.16, 0.11, 0.008, w / 2 + 0.24, 1.3, 0.004).plane(M.wash(0xfff0dc, 0.5), w + 1.1, 3.2, 0, CEIL - 1.62, 0.008, { keepUV: true, shadow: false }); });
  hang(-10.2, 0, 0, 1.5, 1.8, 3); hang(-7.6, 0, 0, 1.9, 1.5, 6); hang(0, 0, 0, 1.6, 1.25, 11); hang(7.6, 0, 0, 1.9, 1.5, 7); hang(10.2, 0, 0, 1.5, 1.8, 10);
  for (let i = 0; i < 3; i++) { hang(-11.92, 2.4 + i * 2.7, Math.PI / 2, 1.9, i === 1 ? 2.1 : 1.6, 12 + i * 3); hang(11.92, 2.4 + i * 2.7, -Math.PI / 2, 1.9, i === 1 ? 2.1 : 1.6, 14 + i * 4); }
  const plinth = (x, z, h, fn) => { k.box(white, 0.62, h, 0.62, x, 0, z, { r: 0.006 }); k.block(x - 0.42, z - 0.42, x + 0.42, z + 0.42); k.at(x, h, z, 0, fn); };
  plinth(-5.0, 5.4, 0.95, () => {}); const knot = new T.Mesh(new T.TorusKnotGeometry(0.24, 0.075, 160, 24), M.chrome); knot.position.set(-5, 1.42, 5.4); knot.castShadow = true; k.put(knot);
  plinth(5.0, 5.4, 0.75, (q) => { const r = M.paint(0xff3f6a, 0.05, 0.6), b = (x, y, z, l, rx, ry, rz) => q.add(r, new T.CapsuleGeometry(0.085, l, 8, 18), x, y, z, { rx, ry, rz }); b(0, 0.42, 0, 0.3, 0, 0, Math.PI / 2); for (const x of [-0.2, 0.2]) for (const z of [-0.08, 0.08]) b(x, 0.18, z, 0.16, 0, 0, 0); b(0.26, 0.6, 0, 0.14, 0, 0, 0); b(0.38, 0.76, 0, 0.16, 0, 0, Math.PI / 2); for (const z of [-0.08, 0.08]) b(0.24, 0.9, z, 0.12, 0, 0, 0.15); b(-0.28, 0.6, 0, 0.16, 0, 0, 0.3); });
  plinth(-2.8, 8.0, 0.62, (q) => { q.lathe(M.marble, [[0, 0], [0.18, 0], [0.13, 0.06], [0.24, 0.3], [0.3, 0.5], [0.12, 0.78], [0.09, 0.9], [0.17, 0.96]], 0, 0, 0); });
  plinth(8.2, 6.8, 0.85, (q) => { for (let i = 0; i < 9; i++) q.box([M.brass, M.paint(0x2a6f62, 0.4), M.paint(0xf08a4a, 0.4)][i % 3], 0.42 - i * 0.03, 0.07, 0.42 - i * 0.03, 0, i * 0.074, 0, { ry: i * 0.22, r: 0.006 }); });
  // A lift button, displayed as fine art.
  plinth(-8.4, 6.8, 1.0, (q) => { q.box(M.brass, 0.26, 0.4, 0.05, 0, 0.04, 0, { r: 0.02 }).cyl(M.glow(0xffb040, 2.6), 0.045, 0.045, 0.02, 0, 0.23, 0.03, { rx: Math.PI / 2 }).cyl(M.black, 0.045, 0.045, 0.02, 0, 0.1, 0.03, { rx: Math.PI / 2 }).box(M.glass, 0.5, 0.56, 0.5, 0, 0, 0, { shadow: false }); });
  k.at(0.8, 0, 6.6, Math.PI, (q) => P.bench(q, M, M.fabric(0x2f2c2a), 2.0));
  for (const [a, b] of [[-5.9, 4.6], [-4.1, 4.6]]) k.cyl(M.brassPolished, 0.022, 0.022, 0.9, a, 0, b).ball(M.brassPolished, 0.04, a, 0.92, b).cyl(M.brassPolished, 0.12, 0.12, 0.02, a, 0, b); k.tube(M.fabric(0x9a2030), [[-5.9, 0.84, 4.6], [-5.0, 0.6, 4.6], [-4.1, 0.84, 4.6]], 0.02);
  for (const z of [1.5, 5, 8.2]) { k.box(M.black, 22, 0.03, 0.04, 0, CEIL - 0.1, z); for (let i = 0; i < 9; i++) k.cyl(M.black, 0.045, 0.045, 0.16, -10 + i * 2.5, CEIL - 0.3, z, { rx: 0.5 }).cyl(M.glow(0xfff0da, 9), 0.036, 0.036, 0.006, -10 + i * 2.5, CEIL - 0.305, z - 0.04, { rx: 0.5, shadow: false, seg: 14 }); }
  return {
    lamps: [{ pos: [-6, 3.2, 4.6], color: 0xfff0dc, power: 11 }, { pos: [6, 3.2, 4.6], color: 0xfff0dc, power: 11 }, { pos: [0, 3.3, 1.8], color: 0xfff0dc, power: 6 }, { pos: [0, 3.3, 7.6], color: 0xfff0dc, power: 5 }],
    spots: [[-10.2, 1.7, Math.PI, 'look'], [7.6, 1.8, Math.PI, 'look'], [-10.3, 5.1, -Math.PI / 2, 'look'], [10.3, 5.1, Math.PI / 2, 'look'], [10.3, 7.8, Math.PI / 2, 'talk'], [-5.0, 6.5, Math.PI, 'look'], [5.0, 4.3, 0, 'look'], [0.4, 6.75, Math.PI, 'sit'], [1.2, 6.75, Math.PI, 'sit'], [-8.4, 5.7, 0, 'look']],
    ambience: 'gallery', update: (t, dt) => { knot.rotation.y += dt * 0.25; },
  };
}

export function thirteen(k, M, c) {
  const { fx, rnd } = c, sick = M.paint(0x6f7a5c, 0.9);
  shell(k, M, 13, { wall: sick, floor: M.floorDark, floorUV: 5, left: sick, right: sick, ceiling: null, skirting: M.paint(0x2a2c22, 0.8) });
  // The whole room is furnished on the ceiling.
  const flip = new T.Matrix4().makeRotationX(Math.PI).setPosition(0, CEIL, 10), old = k.stack[k.stack.length - 1].clone();
  k.box(M.parquet, 24.2, 0.06, 10.2, 0, CEIL, 5);
  k.stack.push(old.clone().multiply(flip)); const nb = k.blockers.length;
  k.at(-4.2, 0, 4.4, 0, (q) => P.rug(q, M, M.carpet(0x6a2a30), 5, 3.4, M.carpet(0xa88a50))); k.at(-5.4, 0, 4.0, 0.7, (q) => P.armchair(q, M, M.fabric(0x4a5a3c))); k.at(-3.0, 0, 4.0, -0.7, (q) => P.armchair(q, M, M.fabric(0x4a5a3c))); k.at(-4.2, 0, 5.2, 0, (q) => { P.roundTable(q, M, M.walnut, 0.5, 0.45); q.box(M.white, 0.3, 0.02, 0.2, 0.05, 0.49, 0); }); k.at(-6.8, 0, 3.6, 0, (q) => P.floorLamp(q, M, 0xb8ff9a));
  k.at(4.6, 0, 4.6, Math.PI, (q) => P.sofa(q, M, M.fabric(0x5a3a30), 2.1)); k.at(4.6, 0, 3.0, 0, (q) => { q.box(M.walnut, 1.5, 0.46, 0.45, 0, 0, 0, { uv: 1.3 }).box(M.black, 0.8, 0.58, 0.45, 0, 0.46, 0, { r: 0.05 }); }); k.at(8.6, 0, 4.4, 0, (q) => { P.desk(q, M, M.walnut, M.walnut, 1.4, 0.8); P.tableLamp(q, M, 0.77, 0xb8ff9a); q.at(0, 0, 0.8, Math.PI, (e) => P.chair(e, M, M.walnut)); }); k.at(0.4, 0, 6.6, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.2 }));
  k.stack.pop(); k.blockers.length = nb;
  const snow = fx.screen(0.62, 0.42, 64, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 230; im.data[i] = v * 0.85; im.data[i + 1] = v; im.data[i + 2] = v * 0.9; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, { glow: 1.6, fps: 14 }); snow.rotation.set(0, 0, Math.PI); snow.position.set(4.6, CEIL - 0.75, 6.77); snow.rotation.y = Math.PI; k.put(snow);
  // The chandelier stands on the floor.
  k.at(-0.2, 0, 6.2, 0, (q) => { q.rod(M.brassDark, 0.02, [0, 0, 0], [0, 0.9, 0]).torus(M.brassDark, 0.6, 0.02, 0, 0.9, 0, { rx: Math.PI / 2, seg: 40 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; q.rod(M.brassDark, 0.01, [0, 0.55, 0], [Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6]).ball(M.glow(0xc8ffa0, 3), 0.035, Math.cos(a) * 0.6, 0.83, Math.sin(a) * 0.6, { seg: 10 }); } q.block(-0.7, -0.7, 0.7, 0.7); });
  // Doors that lead nowhere; one is ajar, and something is looking out.
  for (const x of [-10.6, -8.2, 8.2]) { k.box(M.paint(0x3a2a20, 0.7), 1.1, 2.3, 0.06, x, 0, 0.02).box(M.walnut, 0.92, 2.16, 0.05, x, 0, 0.06, { uv: 1.2 }).ball(M.brassDark, 0.035, x + 0.36, 1.05, 0.11); const t = textPlane(M, ['1313', '1331', '3113'][[-10.6, -8.2, 8.2].indexOf(x)], { w: 0.3, h: 0.12, size: 160, color: '#d9b25c' }); t.position.set(x, 1.8, 0.09); k.put(t); }
  k.box(M.black, 1.1, 2.3, 0.02, 10.6, 0, 0.01).box(M.paint(0x3a2a20, 0.7), 0.08, 2.35, 0.1, 10.02, 0, 0.05).box(M.paint(0x3a2a20, 0.7), 0.08, 2.35, 0.1, 11.18, 0, 0.05).box(M.paint(0x3a2a20, 0.7), 1.24, 0.08, 0.1, 10.6, 2.3, 0.05).at(11.12, 0, 0.06, 0.9, (q) => q.box(M.walnut, 0.05, 2.16, 0.92, 0, 0, 0.46, { uv: 1.2 }));
  const eyes = new T.Group(), em = new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.1, 0.5), toneMapped: false }); for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), em); e.scale.set(1, 1.3, 0.4); e.position.x = s * 0.075; eyes.add(e); } eyes.position.set(10.5, 1.42, 0.05); k.put(eyes);
  const exit = textPlane(M, 'TIXE', { w: 0.8, h: 0.28, size: 200, color: '#ff4a3a', glow: 3, weight: 700, spacing: 14 }); exit.position.set(-6.45, 2.75, 0.03); exit.rotation.z = Math.PI; k.put(exit);
  // Things that have come loose.
  const float = []; for (let i = 0; i < 5; i++) { const q = new c.Kit(); if (i % 2) P.chair(q, M, M.walnut); else P.suitcase(q, M, M.paint(0x5a3a30, 0.6), 0.5, 0.38, 0.2); const g = q.build(); g.userData = { x: [-8.6, -2.4, 2.6, 7.2, 9.6][i], z: [6.6, 8.2, 7.6, 7.2, 4.4][i], s: rnd() * 9 }; float.push(g); k.put(g); }
  k.put(fx.particles({ n: 160, box: [-11, 0.2, 1, 11, 3.5, 9], fall: -0.04, drift: 0.5, size: 0.012, color: 0xd8ffb8, glow: 0.8 }));
  return {
    lamps: [{ pos: [-5.4, 2.1, 5.6], color: 0xb8ff8a, power: 6 }, { pos: [4.6, 2.5, 5.8], color: 0xa8d8b0, power: 4.5 }, { pos: [0, 0.9, 6.2], color: 0xc8ff9a, power: 3.6 }, { pos: [0, 3.0, 1.3], color: 0xd8e8a0, power: 4 }],
    sun: 0.15, lampK: 0.18, flicker: 'spooky',
    spots: [[-8.2, 1.2, Math.PI, 'look'], [2.2, 4.4, 0.4, 'look'], [-3.4, 8.2, 2.2, 'shiver'], [6.8, 5.2, -2.0, 'shiver']],
    ambience: 'spooky',
    update: (t) => { snow.userData.tick(t); for (const g of float) { const u = g.userData; g.position.set(u.x + Math.sin(t * 0.17 + u.s) * 0.5, 1.15 + Math.sin(t * 0.3 + u.s) * 0.4, u.z + Math.cos(t * 0.13 + u.s) * 0.4); g.rotation.set(t * 0.09 + u.s, t * 0.07, u.s); } const b = t % 5.3; eyes.visible = b > 0.16 && t % 23 > 6; eyes.position.x = 10.5 + Math.sin(t * 0.5) * 0.06; },
  };
}

export function suite(k, M, c) {
  const { fx, rnd } = c;
  const paper = M.image(c.canvas(256, 256, (g) => { g.fillStyle = '#35585a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(224,190,120,.55)'; g.lineWidth = 3; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) for (let r = 1; r < 4; r++) { g.beginPath(); g.arc(x * 64 - (y % 2) * 32 + 32, y * 64, r * 10, Math.PI, 0); g.stroke(); } }, { repeat: true }), { rough: 0.85 });
  shell(k, M, 14, { wall: paper, wallUV: 1.3, floor: M.carpet(0xb7a07e), floorUV: 3, left: paper, right: 'glass', sideUV: 1.3 });
  // The bed.
  k.at(-8.6, 0, 1.7, 0, (q) => { q.box(M.walnut, 2.3, 0.3, 2.3, 0, 0, 0.1, { r: 0.03 }).box(M.paint(0xfbf8f1, 0.9), 2.16, 0.28, 2.16, 0, 0.3, 0.1, { r: 0.09 }).box(M.fabric(0xc8743a), 2.2, 0.08, 1.2, 0, 0.55, 0.66, { r: 0.035 }).box(M.paint(0xfbf8f1, 0.9), 2.2, 0.07, 0.36, 0, 0.56, -0.08, { r: 0.03 }); for (const s of [-1, 1]) q.box(M.paint(0xffffff, 0.9), 0.82, 0.2, 0.5, s * 0.52, 0.6, -0.66, { r: 0.09, rx: 0.42 }).box(M.fabric(0x35585a), 0.46, 0.16, 0.4, s * 0.44, 0.66, -0.38, { r: 0.07, rx: 0.5 }); for (let i = 0; i < 9; i++) q.box(M.fabric(0xe0c08a), 0.3, 1.25, 0.12, -1.28 + i * 0.32, 0.3, -1.14, { r: 0.055 }); q.block(-1.25, -1.3, 1.25, 1.4); });
  for (const x of [-10.5, -6.7]) k.at(x, 0, 0.75, 0, (q) => { q.box(M.walnut, 0.55, 0.5, 0.45, 0, 0, 0, { r: 0.015, uv: 1.2 }).box(M.brass, 0.16, 0.02, 0.02, 0, 0.34, 0.24); P.tableLamp(q, M, 0.5); q.block(-0.35, -0.3, 0.35, 0.3); });
  k.at(-8.6, 0, 4.2, 0, (q) => P.bench(q, M, M.fabric(0x35585a), 1.8)); k.at(-8.6, 0, 3.6, 0, (q) => P.rug(q, M, M.carpet(0xe6d9c0), 4.8, 3.2));
  // Sitting area, writing desk, breakfast tray.
  k.at(-9.0, 0, 7.8, Math.PI / 2 + 0.3, (q) => P.armchair(q, M, M.fabric(0xc8743a))); k.at(-7.6, 0, 8.4, 0, (q) => { P.roundTable(q, M, M.marble, 0.4, 0.5); q.cyl(M.steel, 0.22, 0.24, 0.02, 0, 0.54, 0).lathe(M.chrome, [[0.15, 0], [0.14, 0.05], [0.08, 0.1], [0, 0.11]], -0.02, 0.56, 0); }); k.at(-6.2, 0, 7.8, -Math.PI / 2 - 0.3, (q) => P.armchair(q, M, M.fabric(0xc8743a)));
  // Bathroom behind glass on the right.
  k.box(M.marble, 5.4, 0.012, 8, 9.2, 0, 5.4).box(M.glassDark, 0.02, 2.6, 4.6, 6.5, 0, 5.4, { shadow: false }).box(M.brass, 0.05, 0.05, 4.6, 6.5, 2.6, 5.4).box(M.brass, 0.05, 2.6, 0.05, 6.5, 0, 3.1).box(M.brass, 0.05, 2.6, 0.05, 6.5, 0, 7.7); k.block(6.35, 3.0, 6.65, 7.8);
  k.at(9.4, 0, 5.8, 0, (q) => { q.lathe(M.paint(0xffffff, 0.12), [[0, 0.12], [0.6, 0.12], [0.8, 0.3], [0.9, 0.66], [0.94, 0.68], [0.9, 0.64], [0.78, 0.3], [0, 0.22]], 0, 0, 0, { sx: 1.05, sz: 0.62, seg: 48 }); for (let i = 0; i < 40; i++) q.ball(M.paint(0xffffff, 0.35), 0.05 + rnd() * 0.07, (rnd() - 0.5) * 1.3, 0.6 + rnd() * 0.1, (rnd() - 0.5) * 0.7, { seg: 10 }); for (const x of [-0.55, 0.55]) for (const z of [-0.26, 0.26]) q.ball(M.brassPolished, 0.07, x, 0.08, z, { seg: 12 }); q.tube(M.brassPolished, [[0.85, 0, -0.6], [0.85, 0.95, -0.6], [0.75, 1.05, -0.5], [0.62, 0.98, -0.36]], 0.018); q.ball(M.paint(0xffd23a, 0.3), 0.07, 0.3, 0.76, 0.05).ball(M.paint(0xffd23a, 0.3), 0.045, 0.34, 0.85, 0.05); q.block(-1, -0.7, 1, 0.7); });
  k.at(9.0, 0, 0.42, 0, (q) => { q.box(M.walnut, 2.4, 0.5, 0.56, 0, 0.35, 0, { uv: 1.3 }).box(M.marble, 2.5, 0.05, 0.6, 0, 0.85, 0, { r: 0.01 }); for (const s of [-1, 1]) q.lathe(M.paint(0xffffff, 0.1), [[0.05, 0], [0.18, 0.05], [0.22, 0.13], [0.2, 0.13], [0.15, 0.05]], s * 0.6, 0.9, 0.02).cyl(M.brass, 0.42, 0.42, 0.03, s * 0.6, 1.9, -0.36, { rx: Math.PI / 2, seg: 48 }).cyl(M.chrome, 0.39, 0.39, 0.035, s * 0.6, 1.9, -0.355, { rx: Math.PI / 2, seg: 48 }); q.block(-1.3, -0.4, 1.3, 0.35); });
  for (const z of [0.6, 9.4]) k.at(11.8, 0, z, Math.PI / 2, (q) => P.curtain(q, M, M.fabric(0xe9dcc6), 1.0, 3.6)); k.at(6.2, 0, 1.0, 0, (q) => P.planter(q, M, 'fig', rnd, { scale: 1.25, pot: M.brass })); k.at(4.9, 0, 8.4, 0, (q) => { q.at(0, 0, 0, 0.4, (s) => P.suitcase(s, M, M.paint(0x2c4a5a, 0.4), 0.52, 0.7, 0.28)); q.at(0.5, 0, 0.2, -0.2, (s) => P.suitcase(s, M, M.paint(0xc8743a, 0.4), 0.42, 0.5, 0.22)); q.block(-0.4, -0.3, 0.8, 0.45); });
  const dnd = textPlane(M, ['DO NOT', 'DISTURB'], { w: 0.34, h: 0.3, size: 90, color: '#fff3d8', bg: '#a8242b', weight: 700, px: 384 }); dnd.position.set(6.9, 1.5, 0.02); k.put(dnd);
  for (const [x, z] of [[-8.6, 2.6], [-8.6, 6.6], [0, 5], [9.2, 3.6]]) k.at(x, 0, z, 0, (q) => q.cyl(M.fabric(0xf1e2c4), 0.42, 0.42, 0.26, 0, CEIL - 0.5, 0, { open: true, seg: 40 }).cyl(M.glow(0xffe0b0, 1.9), 0.4, 0.4, 0.01, 0, CEIL - 0.48, 0, { shadow: false, seg: 40 }).rod(M.brass, 0.008, [0, CEIL - 0.3, 0], [0, CEIL, 0]));
  return {
    lamps: [{ pos: [-8.6, 2.9, 3.6], color: 0xffd09a, power: 9 }, { pos: [9.0, 3.0, 4.4], color: 0xffe6c8, power: 9 }, { pos: [0, 3.0, 4.6], color: 0xffd6a4, power: 8 }, { pos: [0, 3.0, 1.2], color: 0xffd6a4, power: 4 }],
    spots: [[-8.6, 4.35, 0, 'sit'], [-8.9, 7.8, 1.87, 'read'], [-6.3, 7.8, -1.87, 'sit'], [8.4, 1.2, Math.PI, 'look'], [-10.9, 5.6, 0.8, 'phone'], [11.0, 7.6, Math.PI / 2, 'look'], [3.8, 7.4, -0.6, 'talk']],
    ambience: 'suite',
  };
}
