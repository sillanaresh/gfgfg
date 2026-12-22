// Floor 10. The original painted lobby, rebuilt as a real room.
import * as T from '../../../vendor/three.js';
import { CEIL, FLOORS, FLOOR_INFO } from '../../config.js';
import { shell, textPlane, FONT } from '../shell.js';
import { canvasTexture } from '../../gfx/textures.js';
import { P } from '../props.js';

const GOLD = 0xffdcae;

export function lobby(k, M, c) {
  const rnd = c.rnd;
  shell(k, M, 10, { wall: M.marble, wallUV: 4.6, floor: M.floorTile, floorUV: 4.8, left: 'glass', right: M.walnut, plate: false, ceiling: null });

  // Marble panel joints, as in the painting.
  for (const y of [1.18, 2.36]) for (const [a, b] of [[-6.4, -5.9], [-1.44, 1.44], [5.9, 6.4]]) if (!(y > 1 && y < 2.4 && a === -1.44)) k.box(M.brassDark, b - a, 0.008, 0.004, (a + b) / 2, y, 0.002);
  for (const x of [-1.42, 1.42]) k.box(M.brassDark, 0.01, CEIL, 0.006, x, 0, 0.002);

  // The gold relief from the painting, now with real depth.
  const W = 1.62, Hh = 1.16, ay = 1.56;
  k.box(M.brass, W + 0.2, Hh + 0.2, 0.06, 0, ay - 0.1, 0.03, { r: 0.015 }).box(M.paint(0xd9c9b2, 0.8), W + 0.13, Hh + 0.13, 0.02, 0, ay - 0.065, 0.056);
  const cells = [[0, 0, 0.24, 0.5, 5], [0.24, 0, 0.26, 0.34, 2], [0.5, 0, 0.26, 0.17, 7], [0.76, 0, 0.24, 0.17, 4], [0.5, 0.17, 0.26, 0.1, 3], [0.76, 0.17, 0.24, 0.17, 8], [0.18, 0.26, 0.06, 0.24, 8], [0.24, 0.34, 0.2, 0.16, 5], [0.44, 0.27, 0.06, 0.23, 8], [0.5, 0.27, 0.26, 0.23, 3], [0.62, 0.5, 0.14, 0.26, 6], [0.76, 0.34, 0.24, 0.5, 4], [0.24, 0.62, 0.26, 0.13, 7], [0.36, 0.5, 0.26, 0.12, 4], [0.5, 0.76, 0.26, 0.08, 7], [0.24, 0.75, 0.18, 0.25, 3], [0.42, 0.84, 0.08, 0.16, 8], [0.5, 0.84, 0.5, 0.16, 5], [0, 0.84, 0.24, 0.16, 6]];
  cells.forEach(([x, y, w, h, d], i) => k.box(i % 3 === 1 ? M.brassPolished : M.brass, w * W - 0.012, h * Hh - 0.012, 0.015 + d * 0.011, (x + w / 2 - 0.5) * W, ay + (1 - y - h) * Hh + 0.006, 0.066 + (0.015 + d * 0.011) / 2, { r: 0.006, uv: 0.9 }));
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(0.37, 0); tri.lineTo(0.37, 0.38); tri.closePath();
  k.extrude(M.brassPolished, tri, 0.05, -0.5 * W + 0.008, ay + 0.16 * Hh + 0.006, 0.066, { bevel: 0.006 });
  const quarter = new T.Shape(); quarter.moveTo(0, 0); quarter.lineTo(0.2, 0); quarter.absarc(0, 0, 0.2, 0, -Math.PI / 2, true); quarter.closePath();
  k.extrude(M.brassPolished, quarter, 0.085, -0.26 * W + 0.01, ay + 0.5 * Hh, 0.066, { bevel: 0.006, curve: 24 });
  // Picture light.
  k.rod(M.brassPolished, 0.022, [-0.42, ay + Hh + 0.16, 0.2], [0.42, ay + Hh + 0.16, 0.2]).box(M.glow(GOLD, 5), 0.8, 0.008, 0.02, 0, ay + Hh + 0.13, 0.2);
  for (const x of [-0.25, 0.25]) k.rod(M.brassPolished, 0.008, [x, ay + Hh + 0.14, 0.03], [x, ay + Hh + 0.16, 0.2]);

  // Tray ceiling with a hidden light trough.
  const tx = 4.9, z0 = 1.7, z1 = 8.5, drop = 0.36, sy = CEIL - drop;
  k.box(M.ceiling, 13.3, drop, z0, 0, sy, z0 / 2).box(M.ceiling, 13.3, drop, 10 - z1, 0, sy, (10 + z1) / 2);
  for (const s of [-1, 1]) k.box(M.ceiling, 6.65 - tx, drop, z1 - z0, s * (6.65 + tx) / 2, sy, (z0 + z1) / 2);
  k.box(M.ceiling, 24.2, 0.06, 10.2, 0, CEIL + 0.02, 5);
  const cove = canvasTexture(1024, 720, (g, w, h) => {
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = Math.min(x, w - x) / w * 9.8, dy = Math.min(y, h - y) / h * 6.8, r = 1.5;
      const d = dx < r && dy < r ? r - Math.hypot(r - dx, r - dy) : Math.min(dx, dy);
      const v = Math.exp(-Math.max(0, d) * 1.55) * 0.9 + 0.1, i = (y * w + x) * 4;
      im.data[i] = 255 * v; im.data[i + 1] = 222 * v * (0.94 + 0.06 * v); im.data[i + 2] = 178 * v * (0.86 + 0.14 * v); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  const coveMat = M.image(cove, { glow: 1.25, rough: 1 }); coveMat.color.set(0xd9cbb4); coveMat.userData.noShadow = true;
  k.add(coveMat, new T.PlaneGeometry(tx * 2, z1 - z0).rotateX(Math.PI / 2), 0, CEIL - 0.004, (z0 + z1) / 2, { keepUV: true, shadow: false });
  for (const s of [-1, 1]) { k.box(M.brass, 0.03, 0.05, z1 - z0, s * tx, sy, (z0 + z1) / 2); k.box(M.glow(GOLD, 2.6), 0.02, 0.05, z1 - z0 - 0.1, s * (tx - 0.02), sy + 0.13, (z0 + z1) / 2, { shadow: false }); }
  for (const z of [z0, z1]) { k.box(M.brass, tx * 2, 0.05, 0.03, 0, sy, z); k.box(M.glow(GOLD, 2.6), tx * 2 - 0.1, 0.05, 0.02, 0, sy + 0.13, z + (z === z0 ? 0.02 : -0.02), { shadow: false }); }
  // Air slots and downlights that wash the marble.
  for (let i = 0; i < 4; i++) k.box(M.black, 1.9, 0.004, 0.035, -3.2 + i * 2.13, sy - 0.003, 1.42).box(M.black, 1.9, 0.004, 0.035, -3.2 + i * 2.13, sy - 0.003, 1.5);
  for (const x of [-6, -4.9, -3.675, -2.45, -1.2, 1.2, 2.45, 3.675, 4.9, 6]) k.cyl(M.brassPolished, 0.065, 0.065, 0.01, x, sy - 0.008, 0.62).cyl(M.glow(0xffe0b4, 9), 0.045, 0.045, 0.006, x, sy - 0.011, 0.62, { shadow: false });
  for (const z of [2.6, 5.1, 7.6]) for (const s of [-1, 1]) k.cyl(M.brassPolished, 0.065, 0.065, 0.01, s * 5.75, sy - 0.008, z).cyl(M.glow(0xffe0b4, 9), 0.045, 0.045, 0.006, s * 5.75, sy - 0.011, z, { shadow: false });

  for (const x of [-6, -3.675, -1.2, 1.2, 3.675, 6]) k.plane(M.wash(0xffdcb0, 0.42), 1.5, 3.1, x, sy - 1.56, 0.004, { keepUV: true, shadow: false });

  // Brass pilasters at the ends of the marble.
  for (const s of [-1, 1]) k.box(M.walnut, 0.36, CEIL, 0.16, s * 6.42, 0, 0.06, { uv: 1.4 }).box(M.brass, 0.03, CEIL, 0.18, s * 6.23, 0, 0.07).box(M.brass, 0.03, CEIL, 0.18, s * 6.61, 0, 0.07);

  // Left: bronze and glass partition with double doors standing open.
  const px = -6.62;
  const post = (z, w = 0.1) => k.box(M.walnut, 0.14, CEIL, w, px, 0, z, { uv: 1.2 });
  for (const z of [0.12, 1.6, 3.1, 4.6, 6.6, 8.2, 9.8]) post(z);
  for (const [a, b] of [[0.12, 4.6], [6.6, 9.8]]) {
    for (const [y, h] of [[0, 0.16], [2.5, 0.09], [CEIL - 0.12, 0.12]]) k.box(M.walnut, 0.12, h, b - a, px, y, (a + b) / 2, { uv: 1.2 });
    k.box(M.glass, 0.012, CEIL, b - a, px, 0, (a + b) / 2, { shadow: false });
    k.block(px - 0.15, a, px + 0.15, b);
  }
  k.box(M.walnut, 0.12, 0.09, 2, px, 2.5, 5.6).box(M.glass, 0.012, CEIL - 2.5, 2, px, 2.5, 5.6, { shadow: false });
  for (const [z, s] of [[4.68, 1], [6.52, -1]]) k.at(px - 0.02, 0, z, s * 1.35 + (s < 0 ? Math.PI : 0), (q) => {
    q.box(M.walnut, 0.05, 2.46, 0.06, 0, 0, 0.03).box(M.walnut, 0.05, 2.46, 0.06, 0, 0, 0.9).box(M.walnut, 0.05, 0.16, 0.9, 0, 0, 0.46).box(M.walnut, 0.05, 0.08, 0.9, 0, 2.38, 0.46).box(M.glass, 0.012, 2.4, 0.84, 0, 0.05, 0.46, { shadow: false });
    q.rod(M.brassPolished, 0.014, [0.07, 0.75, 0.8], [0.07, 1.5, 0.8]).rod(M.brassPolished, 0.014, [-0.07, 0.75, 0.8], [-0.07, 1.5, 0.8]);
  });

  // The lounge behind the glass.
  const cream = M.fabric(0xdcc9ad), sand = M.fabric(0xc3a985), rust = M.fabric(0xa85f3c);
  k.at(-9.3, 0, 4.6, 0, (q) => P.rug(q, M, M.carpet(0xb89a78), 4.4, 6.6, M.carpet(0x7d5a3e)));
  k.at(-10.3, 0.014, 3.0, 0.5, (q) => P.armchair(q, M, cream));
  k.at(-8.2, 0.014, 2.8, -0.45, (q) => P.armchair(q, M, cream));
  k.at(-9.25, 0.014, 2.6, 0, (q) => { P.drumTable(q, M, M.marble); P.tableLamp(q, M, 0.49); });
  k.at(-9.3, 0.014, 6.9, Math.PI, (q) => P.sofa(q, M, sand, 2.2));
  k.at(-9.3, 0.014, 5.0, 0, (q) => { P.roundTable(q, M, M.marbleDark, 0.52, 0.4); q.box(rust, 0.3, 0.03, 0.22, 0.1, 0.44, 0.05, { ry: 0.3 }).box(M.paint(0xe9e0d0), 0.26, 0.025, 0.2, 0.09, 0.47, 0.05, { ry: 0.1 }); });
  k.at(-11.2, 0, 8.6, 0, (q) => P.planter(q, M, 'fig', rnd, { scale: 1.25 }));
  k.at(-7.4, 0, 8.9, 0, (q) => P.floorLamp(q, M));
  k.at(-11.35, 0, 0.7, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.3 }));
  for (const z of [0.45, 4.7, 9.4]) k.at(-11.78, 0, z, Math.PI / 2, (q) => P.curtain(q, M, M.fabric(0xe9dcc6), 0.75, 3.5));
  for (const [x, z] of [[-9.3, 3.2], [-9.3, 6.4]]) k.cyl(M.glow(0xffe0b4, 7), 0.09, 0.09, 0.01, x, CEIL - 0.03, z, { shadow: false });

  // Right: wood panelling, the building directory and a clock that tells the time.
  const rx = 6.68;
  k.box(M.oak, 0.12, CEIL, 6.7, rx, 0, 3.35, { uv: 2.2 }).box(M.oak, 0.12, CEIL, 1.6, rx, 0, 9.2, { uv: 2.2 }).box(M.oak, 0.12, CEIL - 2.5, 1.7, rx, 2.5, 7.55, { uv: 2.2 });
  k.block(rx - 0.15, 0, rx + 0.15, 6.7); k.block(rx - 0.15, 8.4, rx + 0.15, 10);
  for (const z of [0.9, 2.55, 4.2, 5.85]) k.box(M.brassDark, 0.012, CEIL, 0.02, rx - 0.062, 0, z);
  k.box(M.brass, 0.016, 0.14, 6.7, rx - 0.066, 0, 3.35);
  for (const z of [6.7, 8.4]) k.box(M.brass, 0.16, 2.5, 0.04, rx, 0, z);
  k.box(M.brass, 0.16, 0.04, 1.74, rx, 2.5, 7.55);
  const dir = canvasTexture(768, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#3a2412'; g.textBaseline = 'middle';
    g.font = `500 46px ${FONT}`; g.fillText('Directory', 40, 60);
    g.fillRect(40, 96, w - 80, 3);
    for (let f = FLOORS; f >= 1; f--) {
      const y = 134 + (FLOORS - f) * 43.5; g.font = `${f === 10 ? 700 : 600} 31px ${FONT}`; g.textAlign = 'right'; g.fillText(f, 88, y); g.textAlign = 'left';
      g.font = `${f === 10 ? 700 : 400} 31px ${FONT}`; g.fillText(FLOOR_INFO[f].name + (f === 10 ? '  (you are here)' : ''), 118, y);
    }
  });
  const dm = M.image(dir, { rough: 0.5 }); dm.transparent = true; dm.depthWrite = false; dm.userData.noShadow = true;
  const dp = new T.Mesh(new T.PlaneGeometry(1.5, 2.0), dm); dp.rotation.y = -Math.PI / 2; dp.position.set(rx - 0.066, 1.72, 3.38); k.put(dp);
  const clock = new T.Group(); clock.position.set(rx - 0.07, 2.25, 5.02); clock.rotation.y = -Math.PI / 2;
  const face = canvasTexture(256, 256, (g) => { g.fillStyle = '#f4e8d0'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.translate(128, 128); g.fillStyle = '#2a1a0c'; for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillRect(-(i % 5 ? 1 : 3), -116, i % 5 ? 2 : 6, i % 5 ? 8 : 20); g.restore(); } g.setTransform(1, 0, 0, 1, 0, 0); });
  const cf = new T.Mesh(new T.CircleGeometry(0.29, 40), M.image(face)); cf.position.z = 0.012; clock.add(cf);
  const rim = new T.Mesh(new T.TorusGeometry(0.3, 0.025, 12, 48), M.brassPolished); clock.add(rim);
  const hand = (l, w) => { const m = new T.Mesh(new T.BoxGeometry(w, l, 0.006).translate(0, l * 0.42, 0), M.black); m.position.z = 0.024; clock.add(m); return m; };
  const hh = hand(0.17, 0.018), mh = hand(0.25, 0.012);
  k.put(clock);

  // Things in the room itself.
  k.at(5.75, 0, 1.1, 0, (q) => P.planter(q, M, 'palm', rnd, { scale: 1.25, pot: M.brass, r: 0.26, h: 0.46 }));
  k.at(-5.85, 0, 1.1, 0, (q) => P.planter(q, M, 'fig', rnd, { scale: 1.2, pot: M.brass, r: 0.26, h: 0.46 }));
  k.at(6.15, 0, 3.4, -Math.PI / 2, (q) => P.bench(q, M, M.fabric(0x8c4a30), 1.7));
  k.at(6.1, 0, 5.4, -Math.PI / 2, (q) => { q.box(M.walnut, 1.0, 0.04, 0.36, 0, 0.78, 0, { r: 0.01 }); for (const s of [-1, 1]) q.box(M.brass, 0.03, 0.78, 0.3, s * 0.44, 0, 0); q.lathe(M.paint(0x2f5a4c, 0.25), [[0, 0], [0.07, 0], [0.12, 0.12], [0.1, 0.22], [0.045, 0.3], [0.06, 0.34]], -0.15, 0.82, 0); q.add(M.leaf, c.plant('flowers', 0.9), -0.15, 1.08, 0, { keepUV: true }); q.block(-0.5, -0.2, 0.5, 0.2); });
  // A bellhop's trolley.
  k.at(-5.75, 0, 3.5, Math.PI / 2, (q) => {
    q.box(M.carpet(0x7a2a22), 1.05, 0.05, 0.58, 0, 0.17, 0, { r: 0.02 }).box(M.brassPolished, 1.1, 0.035, 0.62, 0, 0.14, 0, { r: 0.012 });
    for (const x of [-0.5, 0.5]) { for (const z of [-0.27, 0.27]) q.ball(M.black, 0.065, x * 0.9, 0.07, z, { seg: 14 }); q.tube(M.brassPolished, [[x, 0.17, -0.28], [x, 1.2, -0.28], [x, 1.62, -0.12], [x, 1.62, 0.12], [x, 1.2, 0.28], [x, 0.17, 0.28]], 0.017, { n: 40 }); }
    q.rod(M.brassPolished, 0.017, [-0.5, 1.64, 0], [0.5, 1.64, 0]);
    q.at(-0.2, 0.2, 0, 0.1, (s) => P.suitcase(s, M, M.paint(0x8c4a30, 0.5), 0.46, 0.52, 0.26)); q.at(0.27, 0.2, 0.02, -0.15, (s) => P.suitcase(s, M, M.paint(0x2c4a5a, 0.5), 0.36, 0.42, 0.24)); q.box(M.paint(0xcaa063, 0.6), 0.42, 0.2, 0.28, -0.18, 0.78, 0, { r: 0.04 });
    q.block(-0.6, -0.35, 0.6, 0.35);
  });

  // Coffee counter through the opening on the right.
  k.box(M.carpet(0x4a3a30), 5.2, 0.01, 10, 9.4, 0, 5);
  k.at(9.8, 0, 3.6, Math.PI / 2 * 0, (q) => { q.box(M.walnut, 3.4, 1.0, 0.6, 0, 0, 0, { uv: 1.4 }).box(M.marble, 3.6, 0.05, 0.76, 0, 1.0, 0, { r: 0.012 }).box(M.brass, 3.4, 0.04, 0.02, 0, 0.12, 0.31); q.block(-1.8, -0.4, 1.8, 0.4); q.box(M.steel, 0.7, 0.42, 0.44, -0.9, 1.05, -0.05, { r: 0.04 }).box(M.brass, 0.72, 0.04, 0.46, -0.9, 1.47, -0.05); for (let i = 0; i < 5; i++) q.cyl(M.white, 0.03, 0.042, 0.07, 0.1 + i * 0.12, 1.05, 0.1); q.lathe(M.glass, [[0.2, 0], [0.2, 0.1], [0.14, 0.2], [0, 0.24]], 1.2, 1.06, 0); });
  k.box(M.walnut, 3.4, 2.4, 0.32, 9.8, 0, 1.4, { uv: 1.4 });
  for (let s = 0; s < 3; s++) { k.box(M.oak, 3.1, 0.03, 0.26, 9.8, 1.0 + s * 0.42, 1.62); for (let i = 0; i < 14; i++) k.cyl(M.paint([0xc8763a, 0x3a5a4c, 0xe8dcc6, 0x7a2a22][Math.floor(rnd() * 4)], 0.4), 0.05, 0.05, 0.16 + rnd() * 0.12, 8.42 + i * 0.212, 1.03 + s * 0.42, 1.64, { seg: 12 }); }
  for (const x of [8.8, 9.8, 10.8]) k.at(x, 0, 4.5, 0, (q) => P.stool(q, M, M.fabric(0x8c4a30)));
  for (const x of [8.9, 10.7]) k.at(x, 0, 3.7, 0, (q) => P.pendant(q, M, 1.3));
  k.at(10.6, 0, 7.6, 0, (q) => P.roundTable(q, M, M.marble, 0.4, 0.72)); k.at(10.0, 0, 7.6, Math.PI / 2, (q) => P.chair(q, M, M.walnut)); k.at(11.2, 0, 7.6, -Math.PI / 2, (q) => P.chair(q, M, M.walnut));

  return {
    lamps: [
      { pos: [-3.7, 3.1, 1.25], color: 0xffdcb4, power: 4.4 }, { pos: [3.7, 3.1, 1.25], color: 0xffdcb4, power: 4.4 },
      { pos: [0, 3.3, 5.4], color: 0xffe0bc, power: 6.5 }, { pos: [-9.4, 2.6, 4.4], color: 0xffd9ae, power: 6 },
    ],
    sun: 1,
    spots: [[-10.05, 3.35, 0.5, 'sit'], [-8.4, 3.2, -0.45, 'sit'], [-9.9, 6.55, Math.PI, 'sit'], [-8.7, 6.55, Math.PI, 'sit'], [5.85, 3.0, -Math.PI / 2, 'sit'], [5.85, 3.9, -Math.PI / 2, 'sit'], [-3.4, 6.2, 0.6, 'phone'], [3.6, 7.0, -2.6, 'stand'], [2.9, 6.6, 0.9, 'talk'], [9.0, 5.0, Math.PI, 'stand'], [10.8, 5.0, Math.PI, 'stand'], [9.6, 2.5, 0, 'work'], [-2.0, 8.6, 2.6, 'look'], [5.6, 4.6, Math.PI / 2, 'look']],
    ambience: 'lobby',
    update: (t, dt, env) => { const h = env.hour; hh.rotation.z = -(h % 12) / 12 * Math.PI * 2; mh.rotation.z = -(h % 1) * Math.PI * 2; },
  };
}
