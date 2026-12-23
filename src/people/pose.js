// Small rotation maths on flat arrays: quaternions are x, y, z, w at offset i. Nothing here makes garbage.
export const { sin, cos, sqrt, abs, min, max, hypot, atan2, acos, PI, exp } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
/** Moves a towards b, covering most of the gap in `time` seconds, whatever the frame rate. */
export const damp = (a, b, time, dt) => b + (a - b) * exp(-3 * dt / time);

export function qmul(o, oi, a, ai, b, bi) {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qrot(o, oi, q, qi, x, y, z) {
  const a = q[qi], b = q[qi + 1], c = q[qi + 2], w = q[qi + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[oi] = x + w * tx + b * tz - c * ty; o[oi + 1] = y + w * ty + c * tx - a * tz; o[oi + 2] = z + w * tz + a * ty - b * tx;
}
export function qnlerp(o, oi, b, bi, t) {            // o moves towards b
  const s = o[oi] * b[bi] + o[oi + 1] * b[bi + 1] + o[oi + 2] * b[bi + 2] + o[oi + 3] * b[bi + 3] < 0 ? -t : t, u = 1 - t;
  let x = o[oi] * u + b[bi] * s, y = o[oi + 1] * u + b[bi + 1] * s, z = o[oi + 2] * u + b[bi + 2] * s, w = o[oi + 3] * u + b[bi + 3] * s; const l = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1);
  o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l;
}
export function qaxis(o, oi, x, y, z, a) { const l = hypot(x, y, z) || 1, s = sin(a / 2) / l; o[oi] = x * s; o[oi + 1] = y * s; o[oi + 2] = z * s; o[oi + 3] = cos(a / 2); }
export function qeuler(o, oi, x, y, z) {             // turn (y), then nod (x), then tilt (z)
  const a = sin(x / 2), b = cos(x / 2), c = sin(y / 2), d = cos(y / 2), e = sin(z / 2), f = cos(z / 2);
  o[oi] = d * a * f + c * b * e; o[oi + 1] = c * b * f - d * a * e; o[oi + 2] = d * b * e - c * a * f; o[oi + 3] = d * b * f + c * a * e;
}
export function qfrom(o, oi, ax, ay, az, bx, by, bz) {   // shortest turn from a to b
  const la = hypot(ax, ay, az) || 1, lb = hypot(bx, by, bz) || 1; ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb; let w = 1 + ax * bx + ay * by + az * bz, x, y, z;
  if (w < 1e-6) { w = 0; if (abs(ax) > abs(az)) { x = -ay; y = ax; z = 0; } else { x = 0; y = -az; z = ay; } } else { x = ay * bz - az * by; y = az * bx - ax * bz; z = ax * by - ay * bx; }
  const l = 1 / hypot(x, y, z, w); o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l;
}
/** Rotation whose first column is along d and whose second leans towards p. */
export function qbasis(o, oi, dx, dy, dz, px, py, pz) {
  let l = 1 / (hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; const k = px * dx + py * dy + pz * dz; px -= k * dx; py -= k * dy; pz -= k * dz; l = 1 / (hypot(px, py, pz) || 1); px *= l; py *= l; pz *= l;
  const nx = dy * pz - dz * py, ny = dz * px - dx * pz, nz = dx * py - dy * px, t = dx + py + nz; let x, y, z, w;
  if (t > 0) { const s = sqrt(t + 1) * 2; w = s / 4; x = (pz - ny) / s; y = (nx - dz) / s; z = (dy - px) / s; } else if (dx > py && dx > nz) { const s = sqrt(1 + dx - py - nz) * 2; w = (pz - ny) / s; x = s / 4; y = (px + dy) / s; z = (nx + dz) / s; } else if (py > nz) { const s = sqrt(1 + py - dx - nz) * 2; w = (nx - dz) / s; x = (px + dy) / s; y = s / 4; z = (ny + pz) / s; } else { const s = sqrt(1 + nz - dx - py) * 2; w = (dy - px) / s; x = (nx + dz) / s; y = (ny + pz) / s; z = s / 4; }
  o[oi] = x; o[oi + 1] = y; o[oi + 2] = z; o[oi + 3] = w;
}
export const qconj = (o, oi, a, ai) => { o[oi] = -a[ai]; o[oi + 1] = -a[ai + 1]; o[oi + 2] = -a[ai + 2]; o[oi + 3] = a[ai + 3]; };
export const qset = (o, oi, a, ai) => { o[oi] = a[ai]; o[oi + 1] = a[ai + 1]; o[oi + 2] = a[ai + 2]; o[oi + 3] = a[ai + 3]; };

export const BODY = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'head', 'clavL', 'uarmL', 'farmL', 'handL', 'thighL', 'shinL', 'footL', 'toeL', 'clavR', 'uarmR', 'farmR', 'handR', 'thighR', 'shinR', 'footR', 'toeR'];
export const B = Object.fromEntries(BODY.map((n, i) => [n, i]));

/** Motion clips. A pose is 22 local quaternions plus where the middle of the hips is, in leg lengths. */
export class Clips {
  constructor(info, bin) { this.all = info.clips; this.data = new Int16Array(bin); this.stride = info.stride; this.tmp = new Float32Array(22 * 4); for (const k in this.all) { this.all[k].name = k; this.all[k].dur = this.all[k].n / this.all[k].fps; } }
  has(n) { return !!this.all[n]; }
  /** Blends the clip at time t (seconds) into `pose` with weight w. */
  mix(pose, name, t, w = 1, from = 0, to = 22) {
    const c = this.all[name], S = this.stride, d = this.data; if (!c || w <= 0) return c; let f = t * c.fps; if (c.loop) { f %= c.n; if (f < 0) f += c.n; } else f = clamp(f, 0, c.n - 1.001);
    const a = Math.floor(f), k = f - a, i = c.at + a * S, j = c.at + (c.loop ? (a + 1) % c.n : min(a + 1, c.n - 1)) * S, q = this.tmp, u = 1 - k;
    for (let b = from; b < to; b++) {
      const p = i + 3 + b * 3, r = j + 3 + b * 3, ax = d[p] / 32767, ay = d[p + 1] / 32767, az = d[p + 2] / 32767, aw = sqrt(max(0, 1 - ax * ax - ay * ay - az * az)); let bx = d[r] / 32767, by = d[r + 1] / 32767, bz = d[r + 2] / 32767, bw = sqrt(max(0, 1 - bx * bx - by * by - bz * bz)); const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -k : k, o = b * 4;
      q[o] = ax * u + bx * s; q[o + 1] = ay * u + by * s; q[o + 2] = az * u + bz * s; q[o + 3] = aw * u + bw * s; if (w >= 1) { const l = 1 / hypot(q[o], q[o + 1], q[o + 2], q[o + 3]); pose.q[o] = q[o] * l; pose.q[o + 1] = q[o + 1] * l; pose.q[o + 2] = q[o + 2] * l; pose.q[o + 3] = q[o + 3] * l; } else qnlerp(pose.q, o, q, o, w);
    }
    if (from === 0) for (let h = 0; h < 3; h++) pose.hip[h] = lerp(pose.hip[h], (d[i + h] * u + d[j + h] * k) / 8192, w); return c;
  }
}
export const newPose = () => { const q = new Float32Array(88); for (let i = 3; i < 88; i += 4) q[i] = 1; return { q, hip: new Float32Array([0, 1, 0]) }; };
