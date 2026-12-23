// A hand, holding a pencil. Shapes that look drawn: a little bowed, a little late to close, never the same twice,
// but always the same for the same seed, so nothing on the page trembles.
export function dice(seed) {
  let a = (seed * 2654435761) >>> 0 || 7;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth noise along one line, -1..1. */
export function drift(seed) {
  const r = dice(seed), v = Array.from({ length: 64 }, () => r() * 2 - 1);
  return (t) => { const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f); return v[i & 63] * (1 - k) + v[(i + 1) & 63] * k; };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const mixN = (a, b, k) => a + (b - a) * k;

/** Evenly spaced points along a polyline. */
export function resample(pts, n) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = at[at.length - 1], out = [];
  for (let k = 0, i = 1; k < n; k++) {
    const d = (L * k) / (n - 1);
    while (i < pts.length - 1 && at[i] < d) i++;
    const f = at[i] > at[i - 1] ? (d - at[i - 1]) / (at[i] - at[i - 1]) : 0;
    out.push([mixN(pts[i - 1][0], pts[i][0], f), mixN(pts[i - 1][1], pts[i][1], f)]);
  }
  out.length_ = L;
  return out;
}
/** Points on a soft curve through a few knots. */
export function through(knots, per = 12) {
  const out = [], P = (i) => knots[clamp(i, 0, knots.length - 1)];
  for (let i = 0; i < knots.length - 1; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  out.push(knots[knots.length - 1]);
  return out;
}
/** Moves points sideways the way a wrist does. `amp` in the same units as the points. */
export function wobble(pts, seed, amp, waves = 5) {
  const slow = drift(seed), fast = drift(seed + 77), n = pts.length;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = i / (n - 1);
    const k = (slow(u * waves) + 0.35 * fast(u * waves * 4.3)) * amp * Math.min(1, u * 8, (1 - u) * 8);
    return [p[0] - (dy / l) * k, p[1] + (dx / l) * k];
  });
}
/** A ring drawn in one go that overshoots its own beginning. */
export function ring(cx, cy, rx, ry, seed, turns = 1.12, n = 56) {
  const r = dice(seed), a0 = -2.1 + r() * 0.7, slant = (r() - 0.5) * 0.22, grow = 0.05 + r() * 0.06, w = drift(seed + 5), out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = a0 + u * turns * Math.PI * 2, k = 1 + (u - 0.5) * grow * 2 + w(u * 4) * 0.035;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    out.push([cx + x * Math.cos(slant) - y * Math.sin(slant), cy + x * Math.sin(slant) + y * Math.cos(slant)]);
  }
  return out;
}
export const toPath = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

/** The same hand on paper: SVG path data. */
export const ink = {
  line(x0, y0, x1, y1, seed = 1, amp = 1.1) { const L = Math.hypot(x1 - x0, y1 - y0); return toPath(wobble(resample([[x0, y0], [x1, y1]], Math.max(4, Math.round(L / 7))), seed, amp, 1 + L / 70)); },
  poly(pts, seed = 1, amp = 0.9) { return pts.slice(1).map((p, i) => ink.line(...pts[i], ...p, seed + i * 3, amp)).join(''); },
  curve(knots, seed = 1, amp = 0.8) { const p = through(knots); return toPath(wobble(resample(p, Math.max(8, p.length)), seed, amp, 4)); },
  ring(cx, cy, rx, ry, seed = 1, turns = 1.08) { return toPath(ring(cx, cy, rx, ry ?? rx, seed, turns, 40)); },
  box(x, y, w, h, seed = 1, over = 2) {
    return ink.line(x - over, y, x + w + over, y, seed) + ink.line(x + w, y - over, x + w, y + h + over, seed + 1) + ink.line(x + w + over, y + h, x - over, y + h, seed + 2) + ink.line(x, y + h + over, x, y - over, seed + 3);
  },
  arrow(x, y, ang, s = 7, seed = 1) { const a = (d) => [x - Math.cos(ang + d) * s, y - Math.sin(ang + d) * s]; return ink.line(...a(0.5), x, y, seed, 0.4) + ink.line(x, y, ...a(-0.55), seed + 1, 0.4); },
  hatch(x, y, w, h, gap = 6, seed = 1) {
    const r = dice(seed); let d = '';
    for (let k = -h + gap; k < w; k += gap * (0.8 + r() * 0.4)) {
      const x0 = Math.max(0, k), y0 = k < 0 ? -k : 0, x1 = Math.min(w, k + h), y1 = Math.min(h, w - k);
      if (x1 - x0 > 2) d += ink.line(x + x0 + r() * 2, y + h - y0 - r() * 2, x + x1 - r() * 2, y + h - y1 + r() * 2, seed + k, 0.5);
    }
    return d;
  },
};
