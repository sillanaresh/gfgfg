// A small construction kit. Rooms are described with boxes, cylinders and
// curves; everything with the same material is welded into one mesh.
import * as T from '../../vendor/three.js';

const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();

function worldUV(geo, scale) {
  // Box projection, so a plank is the same width on a table and on a wall.
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay > ax && ay > az) { u = p.getX(i); v = p.getZ(i); } else if (ax > az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
}

const shared = new Map();
const memo = (k, f) => { if (!shared.has(k)) shared.set(k, f()); return shared.get(k); };

export class Kit {
  constructor() { this.batches = new Map(); this.extras = []; this.blockers = []; this.stack = [new T.Matrix4()]; }

  // Everything placed inside `fn` is moved together.
  at(x, y, z, ry, fn) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this);
    this.stack.pop();
  }

  add(mat, geo, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uv = 2, keepUV = false, shadow = true } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    if (!keepUV && sx === 1 && sy === 1 && sz === 1) { worldUV(g, uv); g.applyMatrix4(_m); }
    else { g.applyMatrix4(_m); if (!keepUV) worldUV(g, uv); }
    g.applyMatrix4(this.stack[this.stack.length - 1]);
    const key = `${mat.uuid}|${shadow}`;
    if (!this.batches.has(key)) this.batches.set(key, { mat, shadow, list: [] });
    this.batches.get(key).list.push(g);
    return this;
  }

  box(mat, w, h, d, x, y, z, o = {}) {
    // y is the underside, which is how you think about furniture.
    const r = o.r ?? 0;
    const g = r > 0 ? memo(`rb${w}|${h}|${d}|${r}`, () => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))) : memo(`b${w}|${h}|${d}`, () => new T.BoxGeometry(w, h, d));
    return this.add(mat, g, x, y + h / 2, z, o);
  }
  cyl(mat, r0, r1, h, x, y, z, o = {}) { return this.add(mat, memo(`c${r0}|${r1}|${h}|${o.seg ?? 24}|${!!o.open}`, () => new T.CylinderGeometry(r1, r0, h, o.seg ?? 24, 1, !!o.open)), x, y + h / 2, z, o); }
  rod(mat, r, a, b, o = {}) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length();
    const g = new T.CylinderGeometry(r, r, l, o.seg ?? 8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    const c = A.add(B).multiplyScalar(0.5);
    return this.add(mat, g, c.x, c.y, c.z, o);
  }
  ball(mat, r, x, y, z, o = {}) { return this.add(mat, memo(`s${r}|${o.seg ?? 20}`, () => new T.SphereGeometry(r, o.seg ?? 20, Math.round((o.seg ?? 20) * 0.7))), x, y, z, o); }
  plane(mat, w, h, x, y, z, o = {}) { return this.add(mat, memo(`pl${w}|${h}`, () => new T.PlaneGeometry(w, h)), x, y, z, o); }
  lathe(mat, pts, x, y, z, o = {}) { return this.add(mat, new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), o.seg ?? 32), x, y, z, o); }
  torus(mat, r, t, x, y, z, o = {}) { return this.add(mat, memo(`t${r}|${t}|${o.arc ?? 7}`, () => new T.TorusGeometry(r, t, o.ts ?? 10, o.seg ?? 32, o.arc ?? Math.PI * 2)), x, y, z, o); }
  tube(mat, pts, r, o = {}) { return this.add(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), o.n ?? 24, r, o.seg ?? 8), 0, 0, 0, o); }
  extrude(mat, shape, depth, x, y, z, o = {}) {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel ?? 0, bevelThickness: o.bevel ?? 0, bevelSegments: 3, curveSegments: o.curve ?? 16 });
    return this.add(mat, g, x, y, z, o);
  }

  block(x0, z0, x1, z1) {
    const m = this.stack[this.stack.length - 1], v = new T.Vector3();
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { v.set(x, 0, z).applyMatrix4(m); a = Math.min(a, v.x); c = Math.max(c, v.x); b = Math.min(b, v.z); d = Math.max(d, v.z); }
    this.blockers.push([a, b, c, d]);
  }

  // Something that moves or has its own mesh.
  put(obj) { obj.applyMatrix4(this.stack[this.stack.length - 1]); this.extras.push(obj); return obj; }

  build(group = new T.Group()) {
    for (const { mat, shadow, list } of this.batches.values()) {
      const hasColor = !!mat.vertexColors;
      for (const g of list) {
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(hasColor ? ['color', 'aSway'] : [])].includes(k)) g.deleteAttribute(k);
      }
      const mesh = new T.Mesh(T.mergeGeometries(list), mat);
      mesh.castShadow = shadow && !mat.userData.noShadow;
      mesh.receiveShadow = !mat.userData.noShadow;
      if (mat.transparent) mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    for (const e of this.extras) group.add(e);
    this.batches.clear();
    return group;
  }
}

// ---- plants -----------------------------------------------------------------
const col = new T.Color();
export function leafGeo(list) {
  // list: { pts: [[x,y,z] x n spine], width, color }
  const pos = [], nor = [], colr = [], sway = [];
  const up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3(), s = new T.Vector3(), n = new T.Vector3();
  for (const { pts, width, color, fold = 0.25 } of list) {
    const c0 = new T.Color(color);
    const ring = pts.map((p, i) => {
      a.set(...p); b.set(...(pts[i + 1] ?? pts[i])); t.set(...(pts[i + 1] ? pts[i] : pts[i - 1])); t.subVectors(b, t).normalize();
      s.crossVectors(t, up).normalize(); if (s.lengthSq() < 0.1) s.set(1, 0, 0);
      n.crossVectors(s, t).normalize(); if (n.y < 0) n.negate();
      const u = i / (pts.length - 1), w = width * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) * (1 - u * 0.15);
      return { c: [a.x, a.y, a.z], l: [a.x - s.x * w - n.x * -w * fold, a.y - s.y * w + n.y * w * fold, a.z - s.z * w], r: [a.x + s.x * w, a.y + s.y * w + n.y * w * fold, a.z + s.z * w], n: [n.x, n.y, n.z], u };
    });
    const tri = (A, B, C, N, u) => { for (const v of [A, B, C]) pos.push(...v); for (let i = 0; i < 3; i++) { nor.push(...N); col.copy(c0).offsetHSL(0, 0, (u - 0.5) * 0.12); colr.push(col.r, col.g, col.b); sway.push(u * 1.5); } };
    for (let i = 0; i < ring.length - 1; i++) {
      const p = ring[i], q = ring[i + 1];
      tri(p.l, p.c, q.c, p.n, p.u); tri(p.l, q.c, q.l, q.n, q.u); tri(p.c, p.r, q.r, p.n, p.u); tri(p.c, q.r, q.c, q.n, q.u);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
  g.setAttribute('aSway', new T.Float32BufferAttribute(sway, 1));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}

export function plant(kind, rnd, scale = 1) {
  const L = [], TAU = Math.PI * 2;
  const frond = (ang, len, lift, droop, width, color, base = [0, 0, 0], n = 6) => {
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([base[0] + Math.cos(ang) * len * u, base[1] + lift * u - droop * u * u, base[2] + Math.sin(ang) * len * u]); }
    L.push({ pts, width, color });
  };
  const greens = [0x4f7a3a, 0x3e6b35, 0x6b9148, 0x2f5a34, 0x86a659];
  const g = () => greens[Math.floor(rnd() * greens.length)];
  if (kind === 'palm') for (let i = 0; i < 15; i++) frond(i / 15 * TAU + rnd() * 0.3, 0.62 + rnd() * 0.35, 0.95 + rnd() * 0.55, 0.55 + rnd() * 0.5, 0.055, g());
  else if (kind === 'fern') for (let i = 0; i < 20; i++) frond(rnd() * TAU, 0.35 + rnd() * 0.3, 0.3 + rnd() * 0.35, 0.35 + rnd() * 0.2, 0.04, g());
  else if (kind === 'fig') {
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.42, y = 0.75 + rnd() * 0.95; frond(a + (rnd() - 0.5), 0.26 + rnd() * 0.08, 0.1 + rnd() * 0.1, 0.13, 0.085, g(), [Math.cos(a) * r * 0.7, y, Math.sin(a) * r * 0.7], 4); }
  } else if (kind === 'snake') for (let i = 0; i < 13; i++) { const a = rnd() * TAU; frond(a, 0.08 + rnd() * 0.1, 0.55 + rnd() * 0.45, 0, 0.045, i % 3 ? 0x4b6b3a : 0x9aa650, [Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07], 4); }
  else if (kind === 'monstera') for (let i = 0; i < 16; i++) { const a = i / 16 * TAU * 2.4; frond(a, 0.45 + rnd() * 0.3, 0.5 + rnd() * 0.8, 0.25, 0.15, g(), [0, 0.05, 0], 5); }
  else if (kind === 'flowers') {
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rnd() * 0.24, y = 0.28 + rnd() * 0.32; frond(a, 0.1, 0.05, 0.02, 0.05, [0xf2d3d9, 0xe58c9c, 0xffffff, 0xf0b25a][i % 4], [Math.cos(a) * r, y, Math.sin(a) * r], 3); if (i % 2) frond(a, 0.24, 0.2, 0.1, 0.03, g(), [0, 0.05, 0], 4); }
  } else if (kind === 'bamboo') for (let i = 0; i < 70; i++) { const a = rnd() * TAU, y = 1.0 + rnd() * 2.1; frond(a, 0.32, 0.06, 0.16, 0.022, g(), [(rnd() - 0.5) * 0.7, y, (rnd() - 0.5) * 0.4], 4); }
  const geo = leafGeo(L);
  geo.scale(scale, scale, scale);
  return geo;
}
