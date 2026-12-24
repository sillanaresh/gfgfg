// Solids for the street, built in code: position, normal, colour, and what sort of thing it is.
import * as T from '../../vendor/three.js';
export const KIND = { matte: 0, wall: 1, glass: 2, lamp: 3, paint: 4, road: 5, leaf: 6, head: 7, tail: 8, far: 9, stone: 10, cloth: 11 };
export const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const lin = (c) => { const q = new T.Color(c); return [q.r, q.g, q.b]; };
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.m = null; this.rnd = 0; }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)); return this; }
  vert(x, y, z, nx, ny, nz, c, k) { if (this.m) { const v = new T.Vector3(x, y, z).applyMatrix4(this.m), n = new T.Vector3(nx, ny, nz).transformDirection(this.m); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); } this.c.push(...c); this.k.push(k, this.rnd); return this.p.length / 3 - 1; }
  quad(a, b, c, d, col, kind = 0) { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, C = Array.isArray(col) ? col : lin(col), i = [a, b, c, d].map((q) => this.vert(...q, n[0] / l, n[1] / l, n[2] / l, C, kind)); this.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this; }
  box(x0, x1, y0, y1, z0, z1, col, kind = 0, faces = 'xXyYzZ') {
    const c = lin(col);
    if (faces.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, kind); if (faces.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, kind);
    if (faces.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, kind); if (faces.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, kind);
    if (faces.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, kind); if (faces.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, kind); return this;
  }
  /** Rings of points joined into a skin. `cols`: one colour and kind per gap. Smooth round the ring, sharp or soft up it. */
  loft(rings, cols, { cap = true, soft = true } = {}) {
    const N = rings[0].length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const face = (r, j) => { const a = rings[r][j], b = rings[r][(j + 1) % N], d = rings[r + 1][j], n = cross(sub(b, a), sub(d, a)), l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
    const F = rings.slice(0, -1).map((_, r) => rings[0].map((_, j) => face(r, j)));
    for (let r = 0; r < rings.length - 1; r++) { const [col, kind] = Array.isArray(cols[0]) ? cols[Math.min(r, cols.length - 1)] : cols, c = lin(col), id = [0, 1].map((e) => rings[r + e].map((q, j) => { const s = [0, 0, 0], near = soft ? [r, r + (e ? 1 : -1)] : [r]; for (const w of near) if (F[w] && Math.abs(F[w][j][1] - F[r][j][1]) < 0.55) for (const jj of [j, (j + N - 1) % N]) for (let a = 0; a < 3; a++) s[a] += F[w][jj][a]; const l = Math.hypot(...s) || 1; return this.vert(...q, s[0] / l, s[1] / l, s[2] / l, c, kind); })); for (let j = 0; j < N; j++) { const k = (j + 1) % N; this.i.push(id[0][j], id[0][k], id[1][k], id[0][j], id[1][k], id[1][j]); } }
    if (cap) for (const [r, e] of [[0, 0], [rings.length - 1, 1]]) { const [col, kind] = Array.isArray(cols[0]) ? cols[e ? cols.length - 1 : 0] : cols, a = rings[r], n = cross(sub(a[Math.floor(N / 3)], a[0]), sub(a[Math.floor(2 * N / 3)], a[0])), l = (Math.hypot(...n) || 1) * (e ? 1 : -1), c = lin(col), id = a.map((q) => this.vert(...q, n[0] / l, n[1] / l, n[2] / l, c, kind)); for (let j = 1; j < N - 1; j++) e ? this.i.push(id[0], id[j], id[j + 1]) : this.i.push(id[0], id[j + 1], id[j]); } return this;
  }
  tube(pts, r, col, kind = 0, seg = 7) { const R = Array.isArray(r) ? r : pts.map(() => r), rings = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(t.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), v = u.clone().cross(t).normalize(), w = t.clone().cross(v); return Array.from({ length: seg }, (_, j) => { const q = j / seg * Math.PI * 2, c = Math.cos(q) * R[i], s = Math.sin(q) * R[i]; return [p[0] + v.x * c + w.x * s, p[1] + v.y * c + w.y * s, p[2] + v.z * c + w.z * s]; }); }); return this.loft(rings, [col, kind]); }
  disc(x, y, z, r, d, col, kind = 0, seg = 16) { const ring = (rr, zz) => Array.from({ length: seg }, (_, j) => { const a = j / seg * Math.PI * 2; return [x + rr * Math.cos(a), y + rr * Math.sin(a), zz]; }); return this.loft([ring(r, z), ring(r, z + d * 0.8), ring(r * 0.93, z + d)], [col, kind], { soft: false }); }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('kind', new T.Float32BufferAttribute(this.k, 2)); g.setIndex(this.i); return g; }
}
/** A rectangle with round corners, lying flat: for car bodies, balconies, tanks. */
export const slab = (y, x0, x1, z0, z1, r, n = 4) => { const out = []; for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; out.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); } return out.reverse(); };
