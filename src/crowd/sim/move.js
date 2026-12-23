// From "I am going there" to a velocity: following a path, speeding up, slowing into turns, turning the shoulders.
import { FLOOR_Y, STAIR } from '../../layout.js';
import { findPath, measure } from './path.js';
import { TURN_X, onStairs } from './space.js';

const UP = 0.62, DOWN = 0.72;        // pace on stairs
const TURN_BACK = -5.86, TURN_NEAR = -5.3;   // where up and down cross the turn
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export { wrap };

/** Points from where b is to (floor, x, z), over the stairs if need be. Null if there is no way. */
export function plan(sim, b, to, { avoid = false } = {}) {
  const w = b.w, blocks = avoid ? sim.standing(b) : sim.seated(b), out = [];
  if (w.space.kind === 'car') { const p = findPath(w.space, w.r, w, to, { blocks }); return p && p.map((q) => ({ ...q, f: b.floor })); }
  const goal = to.floor ?? b.floor, dir = Math.sign(goal - b.floor); let at = { x: w.x, z: w.z };
  for (let f = b.floor; ; f += dir) {
    const last = f === goal, end = last ? to : { x: TURN_X - dir * 0.02, z: dir > 0 ? Math.min(TURN_BACK, -6.2 + w.r + 0.03) + 0 : Math.min(TURN_NEAR, STAIR.zTurn - w.r - 0.06) };
    if (!last) end.z = dir > 0 ? Math.max(TURN_BACK, -6.2 + w.r + 0.05) : Math.min(TURN_NEAR, STAIR.zTurn - w.r - 0.06);
    const p = findPath(sim.floors[f], w.r, at, end, { blocks: f === b.floor || last ? blocks.filter((o) => o.floor === f) : [], lane: dir || lane(b, w, to) });
    if (!p) return null;
    for (const q of out.length ? p.slice(1) : p) out.push({ x: q.x, z: q.z, f });
    if (last) break;
    at = { x: TURN_X + dir * 0.02, z: end.z };
  }
  if (dir) soften(sim, w, out);
  return out;
}
/** Starting or ending half way up a flight. */
function lane(b, w, to) { return onStairs(b.floor, w.x, w.z) ? (w.x < TURN_X ? -1 : 1) : onStairs(b.floor, to.x, to.z) ? (to.x < TURN_X ? 1 : -1) : 0; }
function soften(sim, w, p) {
  for (let i = 1; i < p.length; i++) if (p[i].f !== p[i - 1].f) for (let pass = 0; pass < 10; pass++) for (let k = Math.max(1, i - 6); k < Math.min(p.length - 1, i + 6); k++) {
    const x = p[k].x + ((p[k - 1].x + p[k + 1].x) / 2 - p[k].x) * 0.5, z = p[k].z + ((p[k - 1].z + p[k + 1].z) / 2 - p[k].z) * 0.5;
    if ((x < TURN_X) === (p[k].x < TURN_X) && sim.floors[p[k].f].exact(x, z) > w.r + 0.02) { p[k].x = x; p[k].z = z; }
  }
}

export function setPath(b, points, opts) { const w = b.w; w.path = points ? measure(points, { side: 1.1, brake: 1.3, ...opts }) : null; w.at = 0; w.lag = 0; w.mark = 0; w.goal = points ? points[points.length - 1] : null; }

/** Sets the velocity b would like (px, pz). Returns metres still to go. */
export function follow(sim, b, dt) {
  const w = b.w, P = w.path, { path, s, v } = P;
  // where along the line are we?
  let best = Infinity, at = w.at;
  for (let i = P.i ?? 0, seen = 0; i < path.length - 1 && seen < 14; i++, seen++) {
    if (s[i] > w.at + 1.4) break;
    const a = path[i], c = path[i + 1], ex = c.x - a.x, ez = c.z - a.z, L = ex * ex + ez * ez || 1e-9;
    if (Math.abs(a.f - b.floor) > 1) continue;
    const k = Math.max(0, Math.min(1, ((w.x - a.x) * ex + (w.z - a.z) * ez) / L)), d = Math.hypot(a.x + ex * k - w.x, a.z + ez * k - w.z);
    if (d < best - 1e-4) { best = d; at = s[i] + k * Math.sqrt(L); P.i = Math.max(0, i - 1); }
  }
  w.at = Math.max(w.at - 0.05, at); w.off = best;
  const left = P.length - w.at, sp = w.top * (onStairs(b.floor, w.x, w.z) ? (climbing(b, w) ? UP : DOWN) : 1);
  let look = Math.min(0.24 + b.speed * 0.36, 0.75), q = along(P, w.at + look);
  if (best > 0.12) for (let n = 0; n < 3 && !open(w, q); n++) { look *= 0.55; q = along(P, w.at + look); }
  const dx = q.x - w.x, dz = q.z - w.z, d = Math.hypot(dx, dz);
  if (left < 0.03 || d < 1e-4) { w.px = w.pz = 0; return Math.max(0, left); }
  const cap = Math.min(sp, along(P, w.at + 0.05).v, along(P, w.at + 0.3).v + 0.25), go = Math.max(Math.min(0.06, d * 6), cap);
  w.px = dx / d * go; w.pz = dz / d * go;
  return left;
}
const climbing = (b, w) => (w.x < TURN_X) === (w.vz < 0);
const spot = { x: 0, z: 0, v: 0 };
function along(P, t) {
  const { path, s, v } = P; let i = P.i ?? 0; while (i < s.length - 1 && s[i + 1] < t) i++;
  if (i >= s.length - 1) { const e = path[s.length - 1]; spot.x = e.x; spot.z = e.z; spot.v = v[s.length - 1]; return spot; }
  const k = Math.max(0, Math.min(1, (t - s[i]) / (s[i + 1] - s[i] || 1))); spot.x = path[i].x + (path[i + 1].x - path[i].x) * k; spot.z = path[i].z + (path[i + 1].z - path[i].z) * k; spot.v = v[i] + (v[i + 1] - v[i]) * k; return spot;
}
function open(w, q) { for (let k = 0.33; k <= 1; k += 0.33) if (w.space.clear(w.x + (q.x - w.x) * k, w.z + (q.z - w.z) * k) < w.r) return false; return true; }

/** Legs and shoulders. Speed changes no faster than legs allow, and nobody walks fast in a direction they are not facing. */
export function drive(sim, b, dt) {
  const w = b.w; if (w.fixed) { w.vx = w.vz = 0; } else {
    let ux = w.ux, uz = w.uz; const u = Math.hypot(ux, uz);
    if (u > w.sidle) { const c = (ux * Math.sin(b.ry) + uz * Math.cos(b.ry)) / u, k = Math.max(w.sidle / u, Math.min(1, 0.12 + 1.05 * Math.max(0, c))); ux *= k; uz *= k; }
    const dx = ux - w.vx, dz = uz - w.vz, d = Math.hypot(dx, dz), most = (Math.hypot(ux, uz) < Math.hypot(w.vx, w.vz) - 0.01 ? w.brake : w.push) * dt, k = d > most ? most / d : 1;
    w.vx += dx * k; w.vz += dz * k;
  }
  let to = b.ry; const v = Math.hypot(w.vx, w.vz), u = Math.hypot(w.px, w.pz);
  if (w.path && !w.sideways && u > 0.05) { const m = v > 0.2 ? Math.min(1, v / 0.7) * 0.7 : 0; to = Math.atan2(w.px / u * (1 - m) + (v ? w.vx / v * m : 0), w.pz / u * (1 - m) + (v ? w.vz / v * m : 0)); }
  else if (w.face != null) to = w.face;
  const off = wrap(to - b.ry), rate = w.twist, goal = Math.max(-rate, Math.min(rate, off * 5.5)), dw = Math.max(-22 * dt, Math.min(22 * dt, goal - w.spin));
  w.spin += dw; if (Math.abs(off) < 0.004 && Math.abs(w.spin) < 0.03) w.spin = 0;
  b.ry = wrap(b.ry + w.spin * dt);
}
