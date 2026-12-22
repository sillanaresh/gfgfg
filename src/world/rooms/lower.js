// Floors 1 to 7.
import * as T from '../../../vendor/three.js';
import { CEIL } from '../../config.js';
import { shell, textPlane, FONT } from '../shell.js';
import { P } from '../props.js';

const TAU = Math.PI * 2;

export function street(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 1, { wall: M.marbleGreen, wallUV: 4, floor: M.floorCheck, floorUV: 6, left: 'glass', right: M.walnut, sideUV: 2 });
  // Chandelier.
  for (const [r, y, n] of [[0.95, 2.75, 14], [0.6, 3.05, 9], [0.28, 3.3, 5]]) { k.torus(M.brassPolished, r, 0.022, 0, y, 5.4, { rx: Math.PI / 2, seg: 48 }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.cyl(M.white, 0.016, 0.016, 0.1, Math.cos(a) * r, y, 5.4 + Math.sin(a) * r).ball(M.glow(0xffd9a0, 6), 0.034, Math.cos(a) * r, y + 0.135, 5.4 + Math.sin(a) * r, { seg: 10 }); if (n > 5) k.ball(M.chrome, 0.028, Math.cos(a + 0.2) * r, y - 0.07, 5.4 + Math.sin(a + 0.2) * r, { seg: 8 }); } }
  k.rod(M.brassPolished, 0.02, [0, 2.7, 5.4], [0, CEIL, 5.4]);
  // Reception.
  k.at(8.7, 0, 3.4, 0, (q) => {
    q.box(M.walnut, 4.2, 1.06, 0.62, 0, 0, 0, { uv: 1.5 }).box(M.marbleDark, 4.4, 0.06, 0.82, 0, 1.06, 0, { r: 0.012 }).box(M.brass, 4.2, 0.05, 0.03, 0, 0.14, 0.32).box(M.brass, 4.2, 0.05, 0.03, 0, 0.92, 0.32);
    for (let i = 0; i < 9; i++) q.box(M.brassDark, 0.05, 0.72, 0.03, -1.9 + i * 0.475, 0.2, 0.32);
    q.lathe(M.brassPolished, [[0.07, 0], [0.065, 0.02], [0.05, 0.05], [0.012, 0.065], [0.012, 0.08]], 0.7, 1.12, 0.15); q.block(-2.2, -0.5, 2.2, 0.5);
    q.at(-1.5, 1.12, 0, 0, (s) => P.tableLamp(s, M, 0, 0xbfffd0)); q.box(M.black, 0.5, 0.32, 0.03, 1.5, 1.2, -0.05, { rx: -0.2 });
  });
  k.box(M.walnut, 4.4, 2.7, 0.12, 8.7, 0, 0.5, { uv: 1.5 });
  for (let i = 0; i < 40; i++) { const x = 7.0 + (i % 10) * 0.38, y = 1.25 + Math.floor(i / 10) * 0.33; k.box(M.oak, 0.33, 0.28, 0.06, x, y, 0.58).cyl(M.brassPolished, 0.02, 0.02, 0.05, x, y + 0.14, 0.64, { rx: Math.PI / 2, seg: 8 }); if (rnd() < 0.55) k.box(M.brass, 0.03, 0.12, 0.012, x, y + 0.03, 0.66); }
  const sign = textPlane(M, 'RECEPTION', { w: 2.2, h: 0.32, size: 84, color: '#ffd998', glow: 1.8, spacing: 14 }); sign.position.set(8.7, 2.95, 0.03); k.put(sign);
  // Seating and flowers.
  k.at(-4.6, 0, 6.4, 0, (q) => { P.roundTable(q, M, M.marble, 0.6, 0.72); q.lathe(M.paint(0x204a40, 0.2), [[0, 0], [0.1, 0], [0.2, 0.18], [0.17, 0.36], [0.09, 0.46], [0.12, 0.52]], 0, 0.76, 0); });
  k.add(M.leaf, c.plant('flowers', 1.7), -4.6, 1.1, 6.4, { keepUV: true });
  k.at(5.4, 0, 6.8, -Math.PI / 2 - 0.2, (q) => P.sofa(q, M, M.fabric(0x9c3a30), 1.9)); k.at(-8.2, 0, 2.2, 0.4, (q) => P.armchair(q, M, M.fabric(0x9c3a30)));
  k.at(-6.4, 0, 1.0, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.4, pot: M.brass })); k.at(6.15, 0, 1.0, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.4, pot: M.brass }));
  P.rug(k, M, M.carpet(0x8a2a28), 0, 0); k.at(-7.4, 0, 5.6, 0, (q) => P.rug(q, M, M.carpet(0x8a2a28), 5.6, 1.9, M.carpet(0xd0a050)));
  // Revolving door, always turning.
  k.at(-10.4, 0, 5.6, 0, (q) => { q.cyl(M.brass, 1.28, 1.28, 0.3, 0, 2.5, 0, { seg: 48 }).cyl(M.brassDark, 1.3, 1.3, 0.02, 0, 0, 0, { seg: 48 }); for (const s of [-1, 1]) { q.add(M.glass, new T.CylinderGeometry(1.24, 1.24, 2.5, 20, 1, true, s > 0 ? -0.7 : Math.PI - 0.7, 1.4), 0, 1.25, 0, { shadow: false }); for (const a of [-0.7, 0.7]) q.cyl(M.brass, 0.035, 0.035, 2.5, Math.sin(a) * 1.24 * s, 0, Math.cos(a) * 1.24 * s); } });
  const leaf = new T.Group();
  for (let i = 0; i < 4; i++) { const w = new T.Group(); w.rotation.y = (i * Math.PI) / 2; const g1 = new T.Mesh(new T.BoxGeometry(1.14, 2.36, 0.02), M.glass); g1.position.set(0.6, 1.22, 0); w.add(g1); for (const [a, b, x, y] of [[1.16, 0.09, 0.6, 0.06], [1.16, 0.07, 0.6, 2.42], [1.0, 0.05, 0.6, 1.05]]) { const m = new T.Mesh(new T.BoxGeometry(a, b, 0.05), M.brass); m.position.set(x, y, 0); m.castShadow = true; w.add(m); } leaf.add(w); }
  leaf.position.set(-10.4, 0, 5.6); k.put(leaf); k.block(-11.7, 4.3, -9.4, 6.9);
  // A taxi waiting at the kerb.
  k.at(-15.6, -0.1, 5.2, 0.05, (q) => { const y = M.paint(0xf2b21c, 0.25, 0.1); q.box(y, 1.8, 0.55, 4.4, 0, 0.38, 0, { r: 0.14 }).box(y, 1.58, 0.52, 2.2, 0, 0.88, -0.15, { r: 0.18 }).box(M.glassDark, 1.62, 0.34, 1.9, 0, 0.98, -0.15, { r: 0.1, shadow: false }).box(M.glow(0xffe9b0, 2.5), 0.5, 0.15, 0.2, 0, 1.4, -0.15); for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) q.cyl(M.black, 0.34, 0.34, 0.2, x, 0.25, z, { rz: Math.PI / 2 }).cyl(M.chrome, 0.18, 0.18, 0.22, x, 0.24, z, { rz: Math.PI / 2 }); for (const x of [-0.6, 0.6]) q.ball(M.glow(0xffe9b0, 3), 0.12, x, 0.66, 2.16, { seg: 12 }); });
  return {
    lamps: [{ pos: [0, 2.8, 5.4], color: 0xffd9a4, power: 12 }, { pos: [8.6, 2.9, 2.2], color: 0xffd29a, power: 6 }, { pos: [-8.4, 3.1, 5], color: 0xffdcb0, power: 6 }, { pos: [0, 3.2, 1.2], color: 0xffd9a4, power: 5 }],
    spots: [[8.4, 2.3, 0, 'work'], [9.4, 4.6, Math.PI, 'talk'], [7.4, 4.7, Math.PI, 'phone'], [5.35, 6.4, -1.77, 'sit'], [5.35, 7.3, -1.77, 'read'], [-8.1, 2.35, 0.4, 'sit'], [-3.2, 7.4, 2.6, 'phone'], [2.4, 7.6, -2.4, 'look'], [-6.6, 8.2, 1.2, 'stand'], [-8.6, 7.8, 0.5, 'talk']],
    ambience: 'street', update: (t, dt) => { leaf.rotation.y += dt * 0.5; },
  };
}

export function post(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 2, { wall: M.brick, wallUV: 2.6, floor: M.concrete, floorUV: 4, left: M.brick, right: M.brick, sideUV: 2.6, ceiling: M.concrete });
  const kraft = M.paint(0xb98a56, 0.85), kraft2 = M.paint(0xa5763f, 0.85), tape = M.paint(0xe3cfa2, 0.5), red = M.paint(0xc23b2c, 0.45);
  const parcel = (q, w, h, d, x, y, z, ry = 0) => q.at(x, y, z, ry, (s) => { s.box(rnd() < 0.5 ? kraft : kraft2, w, h, d, 0, 0, 0, { r: 0.008 }).box(tape, 0.05, h + 0.004, d + 0.004, 0, 0, 0); if (rnd() < 0.4) s.box(red, w + 0.004, h + 0.004, 0.03, 0, 0, 0); s.box(M.white, w * 0.3, 0.002, d * 0.25, w * 0.22, h, d * 0.2); });
  // Racks of parcels.
  for (const [x, z, ry, n] of [[-9, 0.6, 0, 3], [9, 0.6, 0, 3], [11.4, 5.2, -Math.PI / 2, 3]]) k.at(x, 0, z, ry, (q) => {
    for (let i = 0; i <= n; i++) for (const d of [-0.28, 0.28]) q.box(M.paint(0x2e5f7a, 0.5, 0.3), 0.05, 3.0, 0.05, -n * 0.8 + i * 1.6, 0, d);
    for (const y of [0.15, 1.0, 1.85, 2.7]) { q.box(M.oak, n * 1.6, 0.04, 0.6, 0, y, 0); for (let a = -n * 0.8 + 0.3; a < n * 0.8 - 0.2;) { const w = 0.25 + rnd() * 0.4; if (rnd() < 0.86) parcel(q, w, 0.18 + rnd() * 0.42, 0.3 + rnd() * 0.2, a + w / 2, y + 0.04, 0, (rnd() - 0.5) * 0.15); a += w + 0.05; } }
    q.block(-n * 0.8 - 0.1, -0.4, n * 0.8 + 0.1, 0.4);
  });
  // Pigeonholes.
  k.at(-11.55, 0, 5.6, Math.PI / 2, (q) => { q.box(M.walnut, 4.6, 2.5, 0.36, 0, 0.3, 0, { uv: 1.4 }); for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { q.box(M.black, 0.32, 0.26, 0.02, -2.06 + i * 0.375, 0.5 + j * 0.32, 0.18); const m = Math.floor(rnd() * 4); for (let e = 0; e < m; e++) q.box([M.white, M.paint(0xf0dfb8), M.paint(0xc9dbe6)][e % 3], 0.24, 0.012, 0.2, -2.06 + i * 0.375, 0.51 + j * 0.32 + e * 0.02, 0.15, { rx: 0.1 }); } q.block(-2.4, -0.3, 2.4, 0.4); });
  // Conveyor with parcels that never stop.
  k.at(0, 0, 7.1, 0, (q) => { q.box(M.steel, 13.6, 0.1, 0.9, 0, 0.62, 0).box(M.black, 13.6, 0.03, 0.72, 0, 0.72, 0); for (let i = 0; i < 8; i++) q.box(M.iron, 0.08, 0.62, 0.7, -6.3 + i * 1.8, 0, 0); for (const s of [-1, 1]) q.box(M.paint(0xe0a52c, 0.4), 13.6, 0.12, 0.04, 0, 0.68, s * 0.43).box(M.paint(0x2e5f7a, 0.5, 0.3), 0.7, 1.35, 1.1, s * 6.6, 0, 0, { r: 0.03 }); q.block(-7, -0.55, 7, 0.55); });
  const sizes = Array.from({ length: 13 }, () => [0.3 + rnd() * 0.4, 0.2 + rnd() * 0.32, 0.3 + rnd() * 0.25, rnd() * 0.4]);
  const belt = fx.inst(new T.BoxGeometry(1, 1, 1), M.paint(0xb98a56, 0.86), 13, (o, i) => { o.scale.set(...sizes[i].slice(0, 3)); return [0xb98a56, 0xa5763f, 0xd2a56c, 0xc23b2c, 0xe8dcc0][i % 5]; }); k.put(belt);
  // Sorting tables and cart.
  k.at(-3.7, 0, 4.7, 0, (q) => { P.desk(q, M, M.oak, M.iron, 1.9, 0.8, 0.86); for (let i = 0; i < 5; i++) parcel(q, 0.24, 0.12 + rnd() * 0.12, 0.2, -0.7 + i * 0.34, 0.9, (rnd() - 0.5) * 0.3, rnd()); });
  k.at(4.4, 0, 4.6, 0.1, (q) => { q.box(M.fabric(0xd9c9a5), 1.3, 0.62, 0.75, 0, 0.3, 0, { r: 0.05 }); for (const x of [-0.55, 0.55]) for (const z of [-0.3, 0.3]) q.ball(M.black, 0.08, x, 0.08, z, { seg: 10 }).rod(M.iron, 0.018, [x, 0.1, z], [x, 0.95, z]); for (let i = 0; i < 6; i++) parcel(q, 0.3, 0.2, 0.26, -0.4 + (i % 3) * 0.4, 0.78 + Math.floor(i / 3) * 0.14, (rnd() - 0.5) * 0.3, rnd() * 3); q.block(-0.75, -0.45, 0.75, 0.45); });
  // Pneumatic tubes with capsules flying through.
  const path = new T.CatmullRomCurve3([[-11.8, 3.1, 8.6], [-8, 3.1, 8.4], [-5, 3.35, 4.5], [0, 3.35, 3.9], [5, 3.35, 4.4], [8, 3.0, 7.5], [11.8, 3.0, 8.4]].map((p) => new T.Vector3(...p)));
  k.add(M.glass, new T.TubeGeometry(path, 90, 0.1, 12), 0, 0, 0, { shadow: false }); for (let i = 0; i <= 14; i++) { const p = path.getPoint(i / 14), d = path.getTangent(i / 14); k.torus(M.brass, 0.105, 0.014, p.x, p.y, p.z, { ry: Math.atan2(d.x, d.z), seg: 18 }); if (i % 2) k.rod(M.iron, 0.01, [p.x, p.y + 0.1, p.z], [p.x, CEIL, p.z]); }
  const caps = fx.inst(new T.CapsuleGeometry(0.065, 0.2, 4, 10).rotateX(Math.PI / 2), M.brassPolished, 3, () => {}); k.put(caps);
  for (const x of [-6, -2, 2, 6]) k.at(x, 0, 5.6, 0, (q) => P.pendant(q, M, 0.8, 0.3, M.paint(0x2e5f7a, 0.4, 0.3), 0xffe0b0));
  const v = new T.Vector3(), d = new T.Vector3();
  return {
    lamps: [{ pos: [-5, 2.6, 5.4], color: 0xffdcae, power: 9 }, { pos: [5, 2.6, 5.4], color: 0xffdcae, power: 9 }, { pos: [0, 3.0, 1.6], color: 0xffd6a0, power: 7 }, { pos: [0, 2.7, 7], color: 0xffe6c4, power: 5 }],
    view: { y: 2.5, tilt: 0.13 },
    spots: [[-3.7, 4.0, 0, 'work'], [-4.4, 5.5, Math.PI, 'work'], [4.4, 5.5, Math.PI, 'work'], [-10.6, 4.6, -Math.PI / 2, 'work'], [-10.6, 6.6, -Math.PI / 2, 'look'], [9.0, 1.5, Math.PI, 'look'], [-8.6, 1.5, Math.PI, 'work'], [7.4, 4.6, 0.3, 'phone'], [1.0, 6.1, 0, 'work']],
    ambience: 'machine',
    update: (t) => {
      belt.userData.move((o, i) => { const x = ((t * 0.55 + i * 1.02) % 13.2) - 6.6; o.position.set(x, 0.75 + sizes[i][1] / 2, 0 + 7.1); o.rotation.y = sizes[i][3]; o.scale.set(...sizes[i].slice(0, 3)); });
      caps.userData.move((o, i) => { const u = (t * 0.13 + i * 0.37) % 1; path.getPoint(u, v); path.getTangent(u, d); o.position.copy(v); o.rotation.y = Math.atan2(d.x, d.z); });
    },
  };
}

export function library(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 3, { wall: M.paint(0x2c4a3e, 0.85), floor: M.floorParquet, floorUV: 4, left: M.walnut, right: M.walnut, sideUV: 2, ceiling: M.paint(0xe6d8bd, 0.9) });
  const cols = [0x7a2a22, 0x2c4a5a, 0x3a5a3c, 0xb58a3a, 0x5a3a5a, 0xd9c9a5, 0x8c4a30, 0x24303f, 0xa03a2c, 0x4f6a70], slots = [];
  const cased = (x, z, ry, w) => k.at(x, 0, z, ry, (q) => {
    q.box(M.walnut, w, 3.5, 0.04, 0, 0, -0.17, { uv: 1.4 }).box(M.walnut, w + 0.12, 0.14, 0.46, 0, 3.4, 0, { uv: 1.4 }).box(M.walnut, w + 0.08, 0.12, 0.42, 0, 0, 0, { uv: 1.4 });
    const n = Math.round(w / 1.1); for (let i = 0; i <= n; i++) q.box(M.walnut, 0.05, 3.4, 0.36, -w / 2 + (i * w) / n, 0, 0, { uv: 1.4 });
    const m = q.stack[q.stack.length - 1].clone();
    for (let s = 0; s < 8; s++) { const y = 0.12 + s * 0.41; q.box(M.walnut, w, 0.03, 0.34, 0, y, 0, { uv: 1.4 }); for (let i = 0; i < n; i++) { let a = -w / 2 + (i * w) / n + 0.05; const end = a + w / n - 0.12; while (a < end) { const t = 0.025 + rnd() * 0.035; if (rnd() < 0.93) slots.push([m, a + t / 2, y + 0.03, t, 0.24 + rnd() * 0.1, 0.2 + rnd() * 0.06]); else a += 0.05; a += t + 0.002; } } }
    q.block(-w / 2 - 0.06, -0.3, w / 2 + 0.06, 0.32);
  });
  cased(-9.1, 0.28, 0, 5.4); cased(9.1, 0.28, 0, 5.4); cased(-11.7, 5.2, Math.PI / 2, 8.6); cased(11.7, 3.4, -Math.PI / 2, 5.4);
  const v = new T.Vector3(), rot = new T.Quaternion(), sc = new T.Vector3();
  k.put(fx.inst(new T.BoxGeometry(1, 1, 1), M.paint(0xffffff, 0.7), slots.length, (o, i) => { const [m, x, y, w, h, d] = slots[i]; o.position.set(x, y + h / 2, 0.02).applyMatrix4(m); m.decompose(v, rot, sc); o.quaternion.copy(rot); if (i % 11 === 0) o.rotateZ(0.12); o.scale.set(w, h, d); return cols[Math.floor(rnd() * cols.length)]; }));
  // Ladder on a rail.
  k.rod(M.brassPolished, 0.02, [-11.3, 3.1, 1.0], [-11.3, 3.1, 9.4]); k.at(-11.0, 0, 3.6, Math.PI / 2, (q) => { for (const x of [-0.24, 0.24]) q.rod(M.oak, 0.028, [x, 0, 0.5], [x, 3.2, -0.25]); for (let i = 1; i < 11; i++) q.rod(M.oak, 0.018, [-0.24, i * 0.29, 0.5 - i * 0.068], [0.24, i * 0.29, 0.5 - i * 0.068]); q.block(-0.35, -0.3, 0.35, 0.6); });
  // Reading tables with green lamps.
  for (const x of [-4.6, 4.6]) k.at(x, 0, 6.3, 0, (q) => {
    q.box(M.walnut, 3.2, 0.07, 1.2, 0, 0.74, 0, { r: 0.015, uv: 1.4 }).box(M.fabric(0x2a5a44), 2.9, 0.006, 0.9, 0, 0.81, 0); for (const s of [-1, 1]) q.box(M.walnut, 0.12, 0.74, 0.9, s * 1.35, 0, 0); q.block(-1.65, -0.65, 1.65, 0.65);
    for (const a of [-0.8, 0.8]) { q.cyl(M.brass, 0.09, 0.08, 0.02, a, 0.81, 0).cyl(M.brass, 0.012, 0.012, 0.34, a, 0.82, 0).add(M.glow(0x4fd08a, 1.1), new T.CylinderGeometry(0.075, 0.075, 0.34, 20, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), a, 1.15, 0, { shadow: false }).cyl(M.glow(0xffe2ae, 5), 0.022, 0.022, 0.26, a - 0.13, 1.14, 0, { rz: -Math.PI / 2, seg: 8 }); q.at(a + 0.3, 0.82, 0.25, rnd(), (s) => s.box(M.white, 0.34, 0.014, 0.24, 0, 0, 0).box(M.paint(0x7a2a22), 0.37, 0.006, 0.27, 0, -0.004, 0)); }
    for (let i = 0; i < 3; i++) q.box(M.paint(cols[i]), 0.26, 0.045, 0.19, 0, 0.82 + i * 0.046, -0.2, { ry: i * 0.2 });
    for (const a of [-0.8, 0.8]) for (const s of [-1, 1]) q.at(a, 0, s * 0.86, s > 0 ? Math.PI : 0, (e) => P.chair(e, M, M.walnut, M.fabric(0x7a2a22)));
  });
  // Fireplace corner.
  k.at(11.6, 0, 8.1, -Math.PI / 2, (q) => { q.box(M.marble, 0.3, 1.25, 0.4, -0.8, 0, 0).box(M.marble, 0.3, 1.25, 0.4, 0.8, 0, 0).box(M.marble, 2.2, 0.22, 0.5, 0, 1.2, 0.02, { r: 0.02 }).box(M.brick, 1.4, 1.2, 0.1, 0, 0, -0.18, { uv: 1.6 }).box(M.iron, 1.0, 0.06, 0.24, 0, 0.12, 0.02); for (let i = 0; i < 4; i++) q.cyl(M.bark, 0.05, 0.05, 0.7, -0.35, 0.22 + (i % 2) * 0.09, -0.04 + i * 0.03, { rz: -Math.PI / 2, ry: i * 0.12 }); q.block(-1.2, -0.3, 1.2, 0.7); const f = fx.fire(0.95, 0.85); f.position.set(0, 0.2, 0.02); q.put(f); });
  k.at(9.5, 0, 7.4, 1.5, (q) => P.armchair(q, M, M.fabric(0x7a3a26))); k.at(9.3, 0, 9.0, 1.9, (q) => P.armchair(q, M, M.fabric(0x7a3a26))); k.at(9.2, 0, 8.2, 0, (q) => P.rug(q, M, M.carpet(0x6b2a2c), 3.4, 2.8, M.carpet(0xc89a50)));
  // Globe.
  const globe = new T.Mesh(new T.SphereGeometry(0.32, 32, 24), M.image(c.canvas(512, 256, (g) => { g.fillStyle = '#6f97a0'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#d9c08a'; for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse(rnd() * 512, 50 + rnd() * 160, 14 + rnd() * 36, 8 + rnd() * 22, rnd() * 3, 0, 7); g.fill(); } g.strokeStyle = 'rgba(60,40,20,.25)'; for (let i = 0; i < 12; i++) { g.strokeRect(i * 43, -2, 43, 260); } }), { rough: 0.35 }));
  globe.position.set(-7.4, 1.0, 3.3); globe.rotation.z = 0.4; globe.castShadow = true; k.put(globe); k.torus(M.brassPolished, 0.36, 0.014, -7.4, 1.0, 3.3, { seg: 40 }).cyl(M.walnut, 0.05, 0.03, 0.66, -7.4, 0, 3.3).cyl(M.walnut, 0.24, 0.2, 0.04, -7.4, 0, 3.3); k.block(-7.8, 2.9, -7.0, 3.7);
  for (const x of [-4.6, 0, 4.6]) k.at(x, 0, 5.4, 0, (q) => P.pendant(q, M, 0.55, 0.26, M.brass));
  return {
    lamps: [{ pos: [-4.6, 2.7, 5.6], color: 0xffcf94, power: 7 }, { pos: [4.6, 2.7, 5.6], color: 0xffcf94, power: 7 }, { pos: [10.4, 0.8, 8.1], color: 0xff8a3c, power: 7 }, { pos: [0, 3.1, 1.6], color: 0xffd6a0, power: 7 }],
    sun: 0.8, spots: [[-5.4, 7.1, Math.PI, 'read'], [-3.8, 7.1, Math.PI, 'read'], [-5.4, 5.5, 0, 'read'], [5.4, 5.5, 0, 'read'], [3.8, 7.1, Math.PI, 'read'], [9.6, 7.4, 1.5, 'read'], [9.4, 9.0, 1.9, 'sit'], [-9.4, 1.2, Math.PI, 'look'], [8.6, 1.2, Math.PI, 'look'], [-6.6, 3.7, -0.9, 'look']],
    ambience: 'library', flicker: 2, update: (t, dt) => { globe.rotation.y += dt * 0.15; },
  };
}

export function trattoria(k, M, c) {
  const { fx, rnd } = c;
  shell(k, M, 4, { wall: M.plaster, floor: M.floorTerrazzo, floorUV: 3, left: M.brick, right: M.brick, sideUV: 2.6, ceiling: M.oak });
  for (let i = 0; i < 7; i++) k.box(M.walnut, 0.2, 0.22, 10, -10.5 + i * 3.5, CEIL - 0.24, 5, { uv: 1.6 });
  k.box(M.whiteTile, 5.6, 2.4, 0.08, 9.1, 0, 0.04, { uv: 1.6 }).box(M.whiteTile, 5.6, 2.4, 0.08, -9.1, 0, 0.04, { uv: 1.6 });
  // The oven.
  k.at(9.7, 0, 1.9, -0.35, (q) => { q.cyl(M.brick, 1.25, 1.25, 0.95, 0, 0, 0, { seg: 36, uv: 1.8 }).add(M.whiteTile, new T.SphereGeometry(1.25, 36, 16, 0, TAU, 0, Math.PI / 2), 0, 0.95, 0, { uv: 1.2, sy: 0.92 }).cyl(M.iron, 0.16, 0.16, 1.7, 0, 1.95, -0.3).box(M.marbleDark, 1.5, 0.08, 0.5, 0, 0.93, 1.2, { r: 0.015 }); q.add(M.black, new T.CylinderGeometry(0.46, 0.46, 0.3, 28, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), 0, 1.0, 1.13).torus(M.brass, 0.48, 0.05, 0, 1.0, 1.27, { arc: Math.PI }); const f = fx.fire(0.62, 0.42); f.position.set(0, 1.02, 1.17); f.scale.z = 0.12; q.put(f); q.block(-1.35, -1.35, 1.35, 1.5); });
  // Counter with pizzas.
  k.at(8.3, 0, 5.0, 0, (q) => { q.box(M.walnut, 3.6, 0.98, 0.7, 0, 0, 0, { uv: 1.4 }).box(M.marble, 3.8, 0.06, 0.86, 0, 0.98, 0, { r: 0.015 }); for (let i = 0; i < 3; i++) { const x = -1.2 + i * 0.85; q.cyl(M.oak, 0.27, 0.27, 0.02, x, 1.04, 0.05).cyl(M.paint(0xe0a860, 0.8), 0.24, 0.24, 0.022, x, 1.06, 0.05).cyl(M.paint(0xc8442a, 0.6), 0.2, 0.2, 0.008, x, 1.082, 0.05); for (let j = 0; j < 7; j++) { const a = rnd() * 6, r = rnd() * 0.16; q.cyl(j % 3 ? M.paint(0xf6eccf, 0.5) : M.paint(0x3a7a34, 0.7), 0.028, 0.028, 0.006, x + Math.cos(a) * r, 1.09, 0.05 + Math.sin(a) * r, { seg: 8 }); } } q.block(-1.9, -0.45, 1.9, 0.45); });
  // Tables with gingham cloths.
  const cloth = M.image(c.canvas(256, 256, (g) => { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(196,48,36,.62)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 32, 256); g.fillRect(0, i * 64, 256, 32); } }, { repeat: true }), { rough: 0.9 });
  const table = (x, z, ry = 0) => k.at(x, 0, z, ry, (q) => { q.box(cloth, 0.92, 0.28, 0.92, 0, 0.5, 0, { r: 0.02, uv: 0.5 }).cyl(M.iron, 0.04, 0.04, 0.5, 0, 0, 0).cyl(M.iron, 0.26, 0.2, 0.03, 0, 0, 0); q.lathe(M.paint(0x2a5a34, 0.15), [[0.045, 0], [0.05, 0.02], [0.05, 0.16], [0.018, 0.24], [0.016, 0.3]], 0.0, 0.78, 0).cyl(M.white, 0.012, 0.012, 0.09, 0, 1.08, 0).ball(M.glow(0xffc060, 9), 0.018, 0, 1.19, 0, { seg: 8 }); for (const s of [-1, 1]) { q.cyl(M.white, 0.12, 0.13, 0.014, s * 0.27, 0.78, 0).cyl(M.paint(0xe6b24a, 0.7), 0.05, 0.075, 0.05, s * 0.27, 0.79, 0); q.at(s * 0.72, 0, 0, -s * Math.PI / 2, (e) => P.chair(e, M, M.walnut, M.oak)); } q.block(-0.5, -0.5, 0.5, 0.5); });
  table(-3.9, 5.2); table(-6.9, 6.8, 0.2); table(-9.6, 4.4, -0.2); table(-4.3, 8.2, 0.1); table(4.2, 7.9, -0.1); table(-9.7, 8.4);
  // Bottles, garlic, string lights.
  for (let s = 0; s < 3; s++) { k.box(M.walnut, 5.0, 0.04, 0.3, -9.1, 1.3 + s * 0.52, 0.24); for (let i = 0; i < 20; i++) if (rnd() < 0.85) k.lathe([M.paint(0x24482c, 0.12), M.paint(0x5a1c20, 0.12), M.paint(0xc9a24a, 0.15)][Math.floor(rnd() * 3)], [[0.04, 0], [0.042, 0.02], [0.042, 0.2], [0.014, 0.29], [0.014, 0.36]], -11.4 + i * 0.245, 1.34 + s * 0.52, 0.24, { seg: 12 }); }
  for (let j = 0; j < 4; j++) for (let i = 0; i <= 24; i++) { const u = i / 24, x = -11.5 + u * 23, z = 2.6 + j * 2, y = CEIL - 0.34 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.26; k.ball(M.glow(0xffc878, 6), 0.028, x, y, z, { seg: 8 }); }
  for (let i = 0; i < 9; i++) k.ball(M.paint(0xf1e8d8, 0.7), 0.045, 7.2 + (i % 3) * 0.05, 2.4 - i * 0.075, 0.2, { seg: 8 });
  k.at(-6.2, 0, 1.0, 0, (q) => P.planter(q, M, 'fig', rnd, { pot: M.paint(0xb5623c, 0.8), scale: 1.2 })); k.at(6.2, 0, 1.0, 0, (q) => P.planter(q, M, 'fern', rnd, { pot: M.paint(0xb5623c, 0.8), scale: 1.4 }));
  const sign = textPlane(M, 'Trattoria', { w: 2.2, h: 0.5, size: 128, color: '#ffb48a', glow: 2.2, weight: 500 }); sign.position.set(9.0, 2.95, 0.05); k.put(sign);
  return {
    lamps: [{ pos: [-5.4, 2.9, 5.6], color: 0xffc888, power: 9 }, { pos: [5.0, 2.9, 5.6], color: 0xffc888, power: 8 }, { pos: [9.2, 1.3, 3.6], color: 0xff8434, power: 5 }, { pos: [0, 3.0, 1.6], color: 0xffd6a0, power: 6 }],
    spots: [[9.2, 4.2, 0, 'work'], [-3.2, 5.2, -Math.PI / 2, 'sit'], [-4.6, 5.2, Math.PI / 2, 'sit'], [-7.55, 6.9, Math.PI / 2 + 0.2, 'sit'], [-6.2, 6.7, -Math.PI / 2 + 0.2, 'sit'], [-5.0, 8.2, Math.PI / 2, 'sit'], [3.5, 7.9, Math.PI / 2, 'sit'], [4.9, 7.9, -Math.PI / 2, 'sit'], [7.6, 5.9, Math.PI, 'talk'], [-9.9, 3.5, 0.2, 'drink']],
    ambience: 'restaurant', flicker: 2,
  };
}

export function arcade(k, M, c) {
  const { fx, rnd } = c, dark = M.paint(0x1c1430, 0.7);
  shell(k, M, 5, { wall: dark, floor: M.floorBlack, left: dark, right: dark, ceiling: M.paint(0x120d1e, 0.9), skirting: M.glow(0xff3fa4, 2.4) });
  const neon = [0xff3fa4, 0x34e0ff, 0xffd23a, 0x8a5cff, 0x4dff9a];
  for (const [x, col] of [[-6.3, 1], [-1.3, 0], [1.3, 0], [6.3, 1]]) k.box(M.glow(neon[col], 3.2), 0.03, 3.4, 0.03, x, 0.15, 0.03, { shadow: false });
  for (let i = 0; i < 5; i++) k.box(M.glow(neon[i], 2.6), 22, 0.03, 0.03, 0, CEIL - 0.05, 1.6 + i * 1.8, { shadow: false });
  // Cabinets, each playing its own game.
  const screens = [];
  const games = [
    (g, w, h, t, s) => { g.fillStyle = '#06021a'; g.fillRect(0, 0, w, h); const x = Math.sin(t * 1.4 + s) * 0.35 + 0.5; for (let i = 0; i < 24; i++) { const a = i % 6, b = Math.floor(i / 6); g.fillStyle = ['#ff4fa8', '#3ce0ff', '#ffd23a', '#5dff9c'][b]; if (Math.sin(i * 7 + Math.floor(t * 0.3 + s)) > -0.55) { const o = (Math.floor(t * 3) % 2) * 3; g.fillRect(14 + a * 18 + Math.sin(t) * 6, 16 + b * 15 + o, 11, 8); } } g.fillStyle = '#fff'; g.fillRect(x * w - 8, h - 16, 16, 6); g.fillRect(x * w - 1, h - 20 - ((t * 90) % 90), 2, 7); },
    (g, w, h, t, s) => { g.fillStyle = '#020a14'; g.fillRect(0, 0, w, h); const cols = ['#ff4fa8', '#3ce0ff', '#ffd23a', '#5dff9c', '#9a6cff']; for (let y = 0; y < 14; y++) for (let x = 0; x < 9; x++) { const f = Math.sin(x * 3.1 + y * 1.7 + s) + y * 0.22; if (f > 1.7) { g.fillStyle = cols[(x * 3 + y) % 5]; g.fillRect(10 + x * 12, 6 + y * 10, 11, 9); } } const d = Math.floor((t * 4) % 9); g.fillStyle = cols[Math.floor(t / 2.2) % 5]; for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, 1]]) g.fillRect(34 + a * 12, 6 + (d + b) * 10, 11, 9); },
    (g, w, h, t, s) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2a0a5a'); q.addColorStop(0.5, '#ff5a8a'); q.addColorStop(0.52, '#0a0420'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#3ce0ff'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const y = h * 0.52 + ((i + (t * 2) % 1) / 9) ** 2 * h * 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(w / 2 + i * 4, h * 0.52); g.lineTo(w / 2 + i * 46, h); g.stroke(); } g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(w / 2, h * 0.42, 16, 0, 7); g.fill(); g.fillStyle = '#ff2f4f'; g.fillRect(w / 2 - 12 + Math.sin(t * 1.7 + s) * 30, h - 22, 24, 11); },
    (g, w, h, t, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b5cff'; g.lineWidth = 3; for (let i = 0; i < 4; i++) g.strokeRect(12 + i * 13, 12 + i * 15, w - 24 - i * 26, h - 24 - i * 30); const a = t * 1.6 + s, x = w / 2 + Math.cos(a) * 44, y = h / 2 + Math.sin(a) * 52, m = Math.abs(Math.sin(t * 9)) * 0.7; g.fillStyle = '#ffe23a'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, a + 1.57 + m, a + 1.57 - m + 6.28); g.fill(); ['#ff3a3a', '#ff9ad0', '#3ce0ff'].forEach((q, i) => { const b = a - 0.6 - i * 0.4; g.fillStyle = q; g.fillRect(w / 2 + Math.cos(b) * 44 - 6, h / 2 + Math.sin(b) * 52 - 6, 12, 12); }); },
  ];
  const cab = (x, z, ry, i) => k.at(x, 0, z, ry, (q) => {
    const body = M.paint([0xd6286e, 0x2456c8, 0xe89a1c, 0x5a2fb0, 0x14907a][i % 5], 0.35), s = new T.Shape(); s.moveTo(-0.38, 0); s.lineTo(0.3, 0); s.lineTo(0.3, 0.86); s.lineTo(0.42, 0.96); s.lineTo(0.38, 1.02); s.lineTo(0.08, 1.12); s.lineTo(-0.02, 1.62); s.lineTo(0.2, 1.72); s.lineTo(0.2, 1.95); s.lineTo(-0.38, 1.95); s.closePath();
    for (const d of [-1, 1]) q.extrude(body, s, 0.03, d * 0.36 - 0.015, 0, 0, { ry: -Math.PI / 2, bevel: 0.004 });
    q.box(M.black, 0.7, 0.88, 0.62, 0, 0, -0.03).box(M.black, 0.7, 0.05, 0.42, 0, 0.98, 0.18, { rx: 0.2 }).box(M.black, 0.7, 0.98, 0.3, 0, 0.97, -0.23).box(M.glow(neon[i % 5], 2.4), 0.66, 0.17, 0.02, 0, 1.745, 0.2, { shadow: false }).box(M.black, 0.7, 0.03, 0.5, 0, 1.93, -0.06);
    q.rod(M.chrome, 0.009, [-0.18, 1.02, 0.2], [-0.18, 1.12, 0.21]).ball(M.paint(0xff2f3f, 0.2), 0.028, -0.18, 1.14, 0.21, { seg: 10 }); for (let b = 0; b < 4; b++) q.cyl(M.glow(neon[(b + i) % 5], 1.6), 0.02, 0.02, 0.012, 0.05 + b * 0.065, 1.03 - (b % 2) * 0.01, 0.2 + (b % 2) * 0.05, { seg: 10 });
    const sc = fx.screen(0.62, 0.5, 128, (g, w, h, t) => games[i % 4](g, w, h, t, i * 1.7), { glow: 1.9, fps: 10 }); sc.position.set(0, 1.37, 0.035); sc.rotation.x = -0.2; screens.push(sc); q.put(sc);
    q.block(-0.4, -0.42, 0.4, 0.45);
  });
  for (let i = 0; i < 5; i++) { cab(-11.45, 1.6 + i * 1.05, Math.PI / 2, i); cab(11.45, 1.6 + i * 1.05, -Math.PI / 2, i + 2); }
  for (let i = 0; i < 4; i++) { cab(-10.3 + i * 0.95, 0.55, 0, i + 1); cab(7.4 + i * 0.95, 0.55, 0, i + 3); }
  for (let i = 0; i < 3; i++) cab(-8.2 + i * 0.95, 8.9, Math.PI, i + 2);
  // Dance floor.
  const tiles = fx.inst(new T.BoxGeometry(0.72, 0.05, 0.72), new T.MeshBasicMaterial({ toneMapped: false }), 16, (o, i) => { o.position.set(4.1 + (i % 4) * 0.78, 0.05, 5.6 + Math.floor(i / 4) * 0.78); return 0xffffff; }); tiles.castShadow = false; k.put(tiles); k.box(M.black, 3.4, 0.05, 3.4, 5.27, 0, 6.77);
  const col = new T.Color();
  // Air hockey and a claw machine.
  k.at(-4.6, 0, 5.8, 0.1, (q) => { q.box(M.paint(0x2456c8, 0.3), 1.2, 0.7, 2.2, 0, 0.12, 0, { r: 0.12 }).box(M.glow(0xbfeaff, 1.1), 1.0, 0.02, 1.95, 0, 0.82, 0, { shadow: false }).box(M.paint(0xff2f5f, 0.3), 1.0, 0.004, 0.03, 0, 0.84, 0).torus(M.paint(0xff2f5f, 0.3), 0.2, 0.012, 0, 0.845, 0, { rx: Math.PI / 2 }); q.block(-0.65, -1.15, 0.65, 1.15); });
  const puck = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.02, 20), M.paint(0xff2f5f, 0.2)); k.put(puck);
  k.at(8.6, 0, 8.6, Math.PI + 0.4, (q) => { q.box(M.paint(0xff3f8f, 0.3), 1.0, 0.8, 1.0, 0, 0, 0, { r: 0.03 }).box(M.glass, 0.96, 1.1, 0.96, 0, 0.8, 0, { shadow: false }).box(M.paint(0xff3f8f, 0.3), 1.0, 0.28, 1.0, 0, 1.9, 0, { r: 0.03 }).box(M.glow(0xffe23a, 2.4), 0.8, 0.14, 0.02, 0, 1.97, 0.5, { shadow: false }); for (let i = 0; i < 26; i++) q.ball(M.fabric([0xffb0d0, 0x8ad8ff, 0xffe28a, 0xb8f0b0, 0xd0b0ff][i % 5]), 0.1 + rnd() * 0.05, (rnd() - 0.5) * 0.72, 0.87 + rnd() * 0.16, (rnd() - 0.5) * 0.72, { seg: 12 }); q.rod(M.chrome, 0.012, [0.1, 1.5, 0], [0.1, 1.9, 0]).torus(M.chrome, 0.07, 0.012, 0.1, 1.46, 0); q.block(-0.55, -0.55, 0.55, 0.55); });
  const play = textPlane(M, 'PLAY', { w: 1.9, h: 0.62, size: 176, color: '#ff8fd0', glow: 3.4, weight: 700, spacing: 20 }); play.position.set(0, 2.1, 0.03); k.put(play);
  return {
    lamps: [{ pos: [-7, 2.9, 4.6], color: 0xff3fa4, power: 9 }, { pos: [7, 2.9, 4.6], color: 0x34b0ff, power: 9 }, { pos: [0, 3.2, 1.8], color: 0xc090ff, power: 8 }, { pos: [0, 3.1, 7.4], color: 0x7a5cff, power: 6 }],
    sun: 0.25, lampK: 0.35,
    spots: [[-10.7, 1.6, -Math.PI / 2, 'play'], [-10.7, 3.7, -Math.PI / 2, 'play'], [10.7, 2.65, Math.PI / 2, 'play'], [10.7, 4.75, Math.PI / 2, 'play'], [8.35, 1.25, Math.PI, 'play'], [-9.35, 1.25, Math.PI, 'play'], [4.7, 6.2, 2.4, 'dance'], [5.9, 7.2, -2.4, 'dance'], [4.7, 7.6, 1, 'dance'], [-4.5, 7.35, Math.PI, 'work'], [-4.7, 4.3, 0, 'work'], [-7.2, 8.15, 0, 'play']],
    ambience: 'arcade',
    update: (t) => {
      for (const s of screens) s.userData.tick(t);
      const b = Math.floor(t * 2.4); for (let i = 0; i < 16; i++) { const on = Math.sin(i * 12.9 + b * 4.1) > 0.1; tiles.setColorAt(i, col.set(neon[(i + b) % 5]).multiplyScalar(on ? 1.5 : 0.12)); } tiles.instanceColor.needsUpdate = true;
      puck.position.set(-4.6 + Math.sin(t * 3.1) * 0.38, 0.86, 5.8 + (Math.abs(((t * 0.9) % 2) - 1) * 2 - 1) * 0.8);
    },
  };
}

export function aquarium(k, M, c) {
  const { fx, rnd } = c, deep = M.paint(0x10283c, 0.6);
  shell(k, M, 6, { wall: deep, floor: M.floorDark, floorUV: 5, left: deep, right: deep, ceiling: M.paint(0x0b1a28, 0.9), skirting: M.glow(0x2ab8e0, 1.4) });
  const waterMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, uniforms: { uTime: c.U.uTime, uTex: { value: M.tex.bumpWater } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP; uniform float uTime; uniform sampler2D uTex; void main(){ float y=clamp(vP.y/3.4+.5,0.,1.); float r=texture2D(uTex,vec2((vP.x+vP.z)*.22+vP.y*.05,uTime*.02)).r; float ray=pow(r,3.)*y; vec3 c=mix(vec3(.004,.05,.13),vec3(.05,.42,.60),y*y)+vec3(.25,.7,.8)*ray*.42; gl_FragColor=vec4(c,.74); }' });
  const fishes = [];
  const fishGeo = (() => { const g = new T.SphereGeometry(0.5, 14, 10); g.scale(1, 0.62, 0.28); const tail = new T.ConeGeometry(0.26, 0.4, 4); tail.rotateZ(-Math.PI / 2); tail.scale(1, 1.2, 0.22); tail.translate(-0.62, 0, 0); const fin = new T.ConeGeometry(0.16, 0.3, 4); fin.scale(1, 1, 0.2); fin.translate(0, 0.36, 0); return T.mergeGeometries([g.toNonIndexed(), tail.toNonIndexed(), fin.toNonIndexed()]); })();
  const tank = (x0, x1, z0, z1, n, seedCol) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = 3.3;
    k.box(M.black, w + 0.1, 0.22, d + 0.1, cx, 0, cz).box(M.black, w + 0.1, 0.3, d + 0.1, cx, h + 0.1, cz).box(M.glass, w, h - 0.1, d, cx, 0.2, cz, { shadow: false }); k.block(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1);
    const body = new T.Mesh(new T.BoxGeometry(w - 0.04, h - 0.14, d - 0.04), waterMat); body.position.set(cx, 0.22 + (h - 0.14) / 2, cz); body.renderOrder = 1; k.put(body);
    k.box(M.sand, w - 0.1, 0.12, d - 0.1, cx, 0.22, cz);
    for (let i = 0; i < w * d * 1.5; i++) { const x = x0 + 0.25 + rnd() * (w - 0.5), z = z0 + 0.25 + rnd() * (d - 0.5), q = rnd(); if (q < 0.35) k.ball(M.paint([0xff6f5a, 0xffa552, 0xe85a9a, 0x9a6cff][Math.floor(rnd() * 4)], 0.6), 0.12 + rnd() * 0.16, x, 0.36, z, { seg: 10, sy: 0.8 }); else if (q < 0.65) for (let b = 0; b < 5; b++) k.rod(M.paint([0xff7a8a, 0xffc05a][i % 2], 0.6), 0.028, [x, 0.3, z], [x + (rnd() - 0.5) * 0.5, 0.65 + rnd() * 0.5, z + (rnd() - 0.5) * 0.4]); else k.add(M.leaf, c.plant('snake', 1 + rnd() * 0.9), x, 0.3, z, { keepUV: true }); }
    const f = Array.from({ length: n }, () => ({ a: rnd() * TAU, r: 0.3 + rnd() * 0.65, y: 0.8 + rnd() * 2.2, s: 0.1 + rnd() * 0.16, v: (0.12 + rnd() * 0.22) * (rnd() < 0.5 ? -1 : 1), w: rnd() * 9 }));
    const m = fx.inst(fishGeo, M.paint(0xffffff, 0.35), n, () => seedCol[Math.floor(rnd() * seedCol.length)]); m.castShadow = false; k.put(m);
    fishes.push((t) => m.userData.move((o, i) => { const q = f[i], a = q.a + t * q.v; o.position.set(cx + Math.cos(a) * q.r * (w / 2 - 0.35), q.y + Math.sin(t * 0.7 + q.w) * 0.16, cz + Math.sin(a) * q.r * (d / 2 - 0.3)); o.rotation.y = Math.atan2(-Math.cos(a) * q.v * (d / 2), -Math.sin(a) * q.v * (w / 2)) + Math.sin(t * 9 + q.w) * 0.16; o.scale.setScalar(q.s); }));
  };
  tank(-11.9, -9.0, 0.3, 9.4, 46, [0xffa02e, 0xffd84a, 0x4ab8ff, 0xff5a4a, 0xffffff]); tank(9.0, 11.9, 0.3, 9.4, 46, [0x5ad8ff, 0x9a7aff, 0xffe25a, 0xff7ab0, 0xffffff]);
  // Jellyfish columns.
  const jelly = [];
  for (const [x, z] of [[-5.2, 6.4], [5.2, 6.4]]) {
    k.cyl(M.black, 0.78, 0.78, 0.42, x, 0, z, { seg: 40 }).cyl(M.black, 0.78, 0.78, 0.4, x, 3.32, z, { seg: 40 }).cyl(M.glass, 0.7, 0.7, 2.9, x, 0.42, z, { open: true, seg: 40, shadow: false }).cyl(M.glow(0x3a7aff, 1.6), 0.66, 0.66, 0.01, x, 0.42, z, { seg: 40, shadow: false }); k.block(x - 0.85, z - 0.85, x + 0.85, z + 0.85);
    const m = new T.MeshBasicMaterial({ color: new T.Color(0.5, 0.45, 1.5), transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    for (let i = 0; i < 6; i++) { const g = new T.Group(), b = new T.Mesh(new T.SphereGeometry(0.15, 20, 10, 0, TAU, 0, Math.PI / 1.9), m); g.add(b); for (let q = 0; q < 6; q++) { const l = new T.Mesh(new T.CylinderGeometry(0.004, 0.002, 0.42, 4).translate(0, -0.2, 0), m); l.position.set(Math.cos(q) * 0.08, 0, Math.sin(q) * 0.08); g.add(l); } g.userData = { a: rnd() * 6, y: rnd() * 2.2, x, z, b }; jelly.push(g); k.put(g); }
  }
  for (const [x, z, w, d] of [[0, 4.6, 16, 8.6]]) { const q = fx.caustics(w, d, 0x5ad0ff, 0.42, 2.6); q.rotation.x = -Math.PI / 2; q.position.set(x, 0.012, z); k.put(q); }
  const wall = fx.caustics(17, 3.6, 0x5ad0ff, 0.22, 2.6); wall.position.set(0, 1.86, 0.02); k.put(wall);
  k.at(-2.6, 0, 6.6, Math.PI, (q) => P.bench(q, M, M.fabric(0x24506a), 1.8)); k.at(2.6, 0, 6.6, Math.PI, (q) => P.bench(q, M, M.fabric(0x24506a), 1.8));
  return {
    lamps: [{ pos: [-8.2, 2.2, 5], color: 0x3ab0ff, power: 10 }, { pos: [8.2, 2.2, 5], color: 0x3ab0ff, power: 10 }, { pos: [0, 3.3, 1.5], color: 0x9ad8ff, power: 7 }, { pos: [0, 2.6, 6.6], color: 0x6a7aff, power: 6 }],
    sun: 0.2, lampK: 0.4,
    spots: [[-8.3, 2.8, -Math.PI / 2, 'look'], [-8.3, 5.6, -Math.PI / 2, 'look'], [-8.4, 7.8, -Math.PI / 2, 'phone'], [8.3, 3.6, Math.PI / 2, 'look'], [8.3, 6.8, Math.PI / 2, 'look'], [-3.0, 6.75, Math.PI, 'sit'], [2.4, 6.75, Math.PI, 'sit'], [-5.2, 5.0, 0, 'look'], [5.4, 5.0, 0, 'talk']],
    ambience: 'aquarium',
    update: (t) => { for (const f of fishes) f(t); for (const j of jelly) { const u = j.userData, p = Math.sin(t * 2 + u.a * 3); j.position.set(u.x + Math.cos(t * 0.2 + u.a) * 0.36, 0.95 + ((u.y + t * 0.09) % 2.1), u.z + Math.sin(t * 0.17 + u.a) * 0.36); u.b.scale.set(1 + p * 0.12, 1 - p * 0.18, 1 + p * 0.12); } },
  };
}

export function greenhouse(k, M, c) {
  const { fx, rnd } = c, iron = M.paint(0x3a5a4a, 0.45, 0.4), terra = M.paint(0xb5623c, 0.85);
  shell(k, M, 7, { wall: M.brick, wallUV: 2.8, floor: M.floorTerrazzo, floorUV: 3, left: 'glass', right: 'glass', ceiling: null, skirting: null });
  k.box(M.glass, 24, 0.02, 10, 0, CEIL, 5, { shadow: false }).box(M.concrete, 24.2, 0.04, 10.2, 0, CEIL + 0.06, 5);
  for (let i = 0; i <= 10; i++) k.tube(iron, [[-12 + i * 2.4, CEIL - 0.02, 0.05], [-12 + i * 2.4, CEIL - 0.1, 3], [-12 + i * 2.4, CEIL - 0.1, 7], [-12 + i * 2.4, CEIL - 0.02, 10]], 0.035); for (let i = 0; i < 5; i++) k.rod(iron, 0.02, [-12, CEIL - 0.08, 1 + i * 2], [12, CEIL - 0.08, 1 + i * 2]);
  k.box(M.glow(0xf6ffe2, 1.0), 23.6, 0.01, 9.6, 0, CEIL + 0.045, 5, { shadow: false });
  // Beds overflowing with leaves.
  const bed = (x, z, w, d, n) => { k.box(terra, w, 0.4, d, x, 0, z, { r: 0.03 }).box(M.bark, w - 0.12, 0.03, d - 0.12, x, 0.38, z); k.block(x - w / 2 - 0.15, z - d / 2 - 0.15, x + w / 2 + 0.15, z + d / 2 + 0.15); for (let i = 0; i < n; i++) k.add(M.leaf, c.plant(['monstera', 'palm', 'fern', 'flowers', 'snake', 'fern', 'palm'][Math.floor(rnd() * 7)], 0.9 + rnd() * 0.9), x + (rnd() - 0.5) * (w - 0.3), 0.38, z + (rnd() - 0.5) * (d - 0.3), { keepUV: true, ry: rnd() * 6 }); };
  bed(-10.6, 5, 2.2, 8.6, 30); bed(10.6, 5, 2.2, 8.6, 30); bed(-7.6, 0.75, 2.4, 1.0, 10); bed(7.6, 0.75, 2.4, 1.0, 10);
  k.at(-6.8, 0, 8.6, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.9, pot: terra, r: 0.36, h: 0.55 })); k.at(6.8, 0, 8.7, 0, (q) => P.planter(q, M, 'monstera', rnd, { scale: 1.8, pot: terra, r: 0.36, h: 0.55 }));
  // Pond with lilies and koi.
  k.cyl(M.concrete, 1.75, 1.7, 0.42, -4.6, 0, 6.0, { seg: 44 }).cyl(M.paint(0x0e2a24, 0.4), 1.52, 1.52, 0.02, -4.6, 0.41, 6.0, { seg: 44 }); k.block(-6.4, 4.2, -2.8, 7.8);
  const water = fx.water(3.04, 3.04, { color: 0x2f6a58, opacity: 0.55 }); water.geometry = new T.CircleGeometry(1.52, 44).rotateX(-Math.PI / 2); water.position.set(-4.6, 0.47, 6.0); k.put(water);
  for (let i = 0; i < 9; i++) { const a = rnd() * TAU, r = 0.4 + rnd() * 0.95; k.cyl(M.paint(0x4a8a44, 0.6), 0.16, 0.16, 0.008, -4.6 + Math.cos(a) * r, 0.475, 6 + Math.sin(a) * r, { seg: 18 }); if (i % 3 === 0) k.add(M.leaf, c.plant('flowers', 0.45), -4.6 + Math.cos(a) * r, 0.4, 6 + Math.sin(a) * r, { keepUV: true }); }
  const koi = fx.inst(new T.SphereGeometry(0.5, 12, 8).scale(1, 0.4, 0.34), M.paint(0xffffff, 0.4), 6, (o, i) => [0xff7a2a, 0xffffff, 0xff5a2a, 0xffc23a, 0xff7a2a, 0xf4f0e8][i]); k.put(koi);
  // Hanging baskets, vines, a swing seat.
  for (let i = 0; i < 9; i++) { const x = -9 + i * 2.25, z = 3.7 + (i % 3) * 2.1, y = 2.5 + rnd() * 0.3; k.rod(iron, 0.006, [x, y, z], [x, CEIL, z]).lathe(M.bark, [[0, 0], [0.13, 0.03], [0.2, 0.15], [0.21, 0.18]], x, y - 0.18, z, { seg: 16 }); k.add(M.leaf, c.plant('fern', 1.05), x, y - 0.05, z, { keepUV: true }); }
  k.at(4.9, 0, 6.4, -0.5, (q) => { for (const s of [-1, 1]) q.rod(M.oak, 0.045, [s * 1.0, 0, 0.5], [s * 0.9, 2.2, 0]).rod(M.oak, 0.045, [s * 1.0, 0, -0.5], [s * 0.9, 2.2, 0]).rod(M.brass, 0.008, [s * 0.68, 0.55, 0], [s * 0.68, 2.2, 0]); q.rod(M.oak, 0.05, [-1, 2.2, 0], [1, 2.2, 0]).box(M.oak, 1.5, 0.05, 0.5, 0, 0.42, 0).box(M.fabric(0xe9dcc0), 1.4, 0.09, 0.46, 0, 0.47, 0, { r: 0.04 }).box(M.oak, 1.5, 0.4, 0.04, 0, 0.55, -0.25, { rx: -0.12 }); q.block(-1.1, -0.6, 1.1, 0.6); });
  const flies = [], wing = new T.PlaneGeometry(0.09, 0.12).translate(0.045, 0, 0).rotateX(-Math.PI / 2);
  for (let i = 0; i < 9; i++) { const g = new T.Group(), m = new T.MeshStandardMaterial({ color: [0xff9a2a, 0x4ab0ff, 0xffe25a][i % 3], side: T.DoubleSide, roughness: 0.6, emissive: [0xff9a2a, 0x4ab0ff, 0xffe25a][i % 3], emissiveIntensity: 0.25 }), a = new T.Mesh(wing, m), b = new T.Mesh(wing, m); b.scale.x = -1; g.add(a, b); g.userData = { a, b, s: rnd() * 60, x: (rnd() - 0.5) * 14, z: 3 + rnd() * 5 }; flies.push(g); k.put(g); }
  return {
    lamps: [{ pos: [-6, 3.2, 5], color: 0xf4ffd8, power: 10 }, { pos: [6, 3.2, 5], color: 0xf4ffd8, power: 10 }, { pos: [0, 3.2, 1.8], color: 0xfff2cc, power: 6 }, { pos: [0, 3.3, 7], color: 0xf4ffd8, power: 6 }],
    spots: [[4.6, 6.5, -0.5, 'sit'], [5.3, 6.2, -0.5, 'read'], [-2.3, 6.2, -Math.PI / 2, 'look'], [-4.4, 8.3, Math.PI, 'look'], [-8.9, 3.0, -Math.PI / 2, 'work'], [8.9, 4.4, Math.PI / 2, 'work'], [8.9, 7.0, Math.PI / 2, 'look'], [1.6, 8.0, 2.8, 'stand']],
    ambience: 'jungle',
    update: (t) => {
      koi.userData.move((o, i) => { const a = t * (0.28 + i * 0.03) * (i % 2 ? 1 : -1) + i * 1.1, r = 0.55 + (i % 3) * 0.32; o.position.set(-4.6 + Math.cos(a) * r, 0.445, 6 + Math.sin(a) * r); o.rotation.y = -a - Math.PI / 2 + Math.sin(t * 7 + i) * 0.12; o.scale.setScalar(0.32); });
      for (const f of flies) { const u = f.userData, q = t * 0.4 + u.s; f.position.set(u.x + Math.sin(q * 1.3) * 1.7, 1.5 + Math.sin(q * 2.1) * 0.6 + Math.sin(t * 6 + u.s) * 0.04, u.z + Math.cos(q) * 1.4); f.rotation.y = Math.atan2(Math.cos(q * 1.3) * 1.3 * 1.7, -Math.sin(q) * 1.4); const w = Math.sin(t * 17 + u.s) * 0.95; u.a.rotation.z = w; u.b.rotation.z = -w; }
    },
  };
}
