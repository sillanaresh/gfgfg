// The parts every floor shares: slab, lift wall, ceiling, windows, number plate.
import * as T from '../../vendor/three.js';
import { H, CEIL, CAR_X, DOOR_W, DOOR_H, FLOOR_INFO } from '../config.js';
import { canvasTexture } from '../gfx/textures.js';

const FONT = 'Jost, Futura, sans-serif';

export function textPlane(M, text, { w = 1, h = 0.3, size = 90, color = '#2a1a0a', bg = null, glow = 0, weight = 600, align = 'center', px = 512, spacing = 0 } = {}) {
  const lines = Array.isArray(text) ? text : [text];
  const tex = canvasTexture(px, Math.round((px * h) / w), (g, W, Hh) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); } else g.clearRect(0, 0, W, Hh);
    g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = align; g.font = `${weight} ${size}px ${FONT}`;
    if (spacing && 'letterSpacing' in g) g.letterSpacing = `${spacing}px`;
    lines.forEach((l, i) => g.fillText(l, align === 'center' ? W / 2 : 8, (Hh * (i + 0.5)) / lines.length + size * 0.04));
  });
  const mat = M.image(tex, { glow, rough: 0.5 });
  if (!bg) { mat.transparent = true; mat.depthWrite = false; }
  if (glow && !bg) { mat.alphaMap = null; mat.map = tex; mat.color.set(0x000000); }
  mat.userData.noShadow = true;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
  m.userData.tex = tex;
  return m;
}

export function shell(k, M, floor, o = {}) {
  const wall = o.wall ?? M.plaster, T0 = 0.12;
  // Lift wall with four openings.
  const edges = [];
  // The opening ends inside the door lining. Ending flush with it made the two faces flicker.
  const tuck = 0.03, top = DOOR_H + tuck;
  for (const x of CAR_X) edges.push([x - DOOR_W / 2 - tuck, x + DOOR_W / 2 + tuck]);
  let x0 = -12;
  for (const [a, b] of edges) { k.box(wall, a - x0, CEIL, T0, (a + x0) / 2, 0, -T0 / 2, { uv: o.wallUV ?? 4 }); k.box(wall, b - a, CEIL - top, T0, (a + b) / 2, top, -T0 / 2, { uv: o.wallUV ?? 4 }); x0 = b; }
  k.box(wall, 12 - x0, CEIL, T0, (12 + x0) / 2, 0, -T0 / 2, { uv: o.wallUV ?? 4 });
  if (o.skirting !== null) {
    let s = -12;
    for (const x of CAR_X) { k.box(o.skirting ?? M.brassDark, x - 1.02 - s, 0.12, 0.02, (x - 1.02 + s) / 2, 0, 0.01); s = x + 1.02; }
    k.box(o.skirting ?? M.brassDark, 12 - s, 0.12, 0.02, (12 + s) / 2, 0, 0.01);
  }
  // Floor. Polished floors are a separate mesh because they hold the mirror.
  const fm = o.floor ?? M.oak;
  const fg = new T.PlaneGeometry(24.2, 10.2).rotateX(-Math.PI / 2);
  const uv = fg.attributes.uv, s = o.floorUV ?? 4;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 24.2) / s, (uv.getY(i) * 10.2) / s);
  const fmesh = new T.Mesh(fg, fm);
  fmesh.position.set(0, 0, 5); fmesh.receiveShadow = true; fmesh.userData.mirror = true;
  k.put(fmesh);
  k.box(M.concrete, 24.2, 0.36, 10.3, 0, -0.38, 5);
  k.box(M.brassDark, 24.24, 0.05, 0.03, 0, -0.07, 10.16);
  if (o.ceiling !== null) k.box(o.ceiling ?? M.ceiling, 24.2, 0.06, 10.2, 0, CEIL, 5);
  // Side walls.
  for (const [side, x] of [['left', -12], ['right', 12]]) {
    const m = o[side];
    if (m === null) continue;
    if (m && m !== 'glass') k.box(m, 0.14, CEIL, 10.1, x, 0, 5, { uv: o.sideUV ?? 4 });
    else {
      for (let i = 0; i <= 5; i++) k.box(M.bronze, 0.1, CEIL, 0.07, x, 0, 0.05 + i * 2);
      k.box(M.bronze, 0.1, 0.09, 10, x, 0, 5).box(M.bronze, 0.1, 0.07, 10, x, 2.72, 5).box(M.bronze, 0.1, 0.09, 10, x, CEIL - 0.09, 5);
      k.box(M.glass, 0.015, CEIL, 10, x, 0, 5, { shadow: false });
    }
  }
  // Floor number, high in the middle of the lift wall.
  if (o.plate !== false) {
    const y = o.plateY ?? 2.98;
    k.box(M.brass, 0.56, 0.56, 0.03, 0, y - 0.28, 0.015, { r: 0.02 }).box(M.black, 0.49, 0.49, 0.008, 0, y - 0.245, 0.032, { r: 0.012 });
    const t = textPlane(M, String(floor), { w: 0.42, h: 0.42, size: 330, color: '#ffd98c', glow: 0.7 });
    t.position.set(0, y, 0.04); k.put(t);
  }
}

// Window wall at the front of the building.
export function frontWall(k, M) {
  for (let i = 0; i <= 10; i++) k.box(M.bronze, 0.07, CEIL, 0.12, -12 + i * 2.4, 0, 10.05);
  k.box(M.bronze, 24.1, 0.1, 0.12, 0, 0, 10.05).box(M.bronze, 24.1, 0.07, 0.12, 0, 2.72, 10.05).box(M.bronze, 24.1, 0.1, 0.12, 0, CEIL - 0.1, 10.05);
}

export { FONT };
