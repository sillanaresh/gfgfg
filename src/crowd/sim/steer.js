// Which way to step next, a dozen times a second. Each body tries a fan of velocities round the one it wants and takes the cheapest:
// close to what it wants, close to what it is doing, not about to bump into anybody, not into a wall.
// People share the work of avoiding each other; somebody seated or very slow does none of it. When in doubt, pass on your own left.
import { STAIR } from '../../layout.js';
import { onStairs } from './space.js';
import { laneOffset } from './path.js';

const LOOK = 2.6;                    // seconds ahead
const FAN = [0, 0.2, -0.2, 0.42, -0.42, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2.1, -2.1, 3.14];
const PACE = [1, 0.7, 0.42, 0.18];
const near = Array.from({ length: 24 }, () => ({ dx: 0, dz: 0, R: 0, vx: 0, vz: 0, share: 1, gap: 0 }));
let count = 0, tight = false;

function gather(sim, b) {
  const w = b.w, pad = w.space.kind === 'car' ? 0.01 : onStairs(b.floor, w.x, w.z) ? 0.012 : 0.07; count = 0; tight = pad < 0.05;
  for (const o of sim.people) {
    if (o === b || count >= near.length) continue;
    const dx = o.w.wx - w.wx, dz = o.w.wz - w.wz; if (dx > 2.8 || dx < -2.8 || dz > 2.8 || dz < -2.8) continue;
    if (Math.abs(o.pos[1] - b.pos[1]) > 1.5 || !sim.together(b, o)) continue;
    const q = near[count++], dist = Math.hypot(dx, dz), touch = w.r + o.w.r;
    q.dx = dx; q.dz = dz; q.vx = o.w.vx; q.vz = o.w.vz; q.gap = dist - touch;
    q.R = Math.min(touch + pad, Math.max(touch, dist - 0.01));
    q.share = o.w.fixed ? 1 : w.idle ? (o.w.idle ? 0.5 : 0.45) : o.w.idle ? 0.8 : o.w.rank > w.rank ? 0.8 : o.w.rank < w.rank ? 0.3 : b.speed < 0.25 && o.speed < 0.25 && dist - touch < 0.5 ? (w.own > o.w.own ? 0.3 : 0.85) : 0.5;   // after you. no, after you
  }
}

function price(b, ux, uz, top, turned) {
  const w = b.w, dvx = ux - w.px, dvz = uz - w.pz, kvx = ux - w.ux, kvz = uz - w.uz;
  let c = Math.hypot(dvx, dvz) / top + 0.3 * Math.hypot(kvx, kvz) / top, worst = 0, sum = 0, close = 0;
  for (let n = 0; n < count; n++) {
    const q = near[n], ex = w.vx + (ux - w.vx) / q.share - q.vx, ez = w.vz + (uz - w.vz) / q.share - q.vz;
    const a = ex * ex + ez * ez, toward = ex * q.dx + ez * q.dz; if (toward <= 0 || a < 1e-5) continue;
    const cc = q.dx * q.dx + q.dz * q.dz - q.R * q.R;
    if (cc <= 0) { const p = 2.2 * toward / Math.sqrt(q.dx * q.dx + q.dz * q.dz) / top; if (p > worst) worst = p; sum += p; continue; }
    const disc = toward * toward - a * cc;
    if (disc > 0) { const t = (toward - Math.sqrt(disc)) / a; if (t < LOOK) { const p = (1 - t / LOOK) ** 2 * 3.4; if (p > worst) worst = p; sum += p; } }
    else { const t = toward / a; if (t < 1.6) { const miss = Math.sqrt(Math.max(0, cc + q.R * q.R - toward * t)) - q.R; if (miss < 0.2) close += (1 - miss / 0.2) * (tight ? 0.05 : 0.3) * (1 - t / 1.6); } }
  }
  c += worst + 0.3 * (sum - worst) + Math.min(0.6, close);
  if (worst > 0.05 || close > 0.05) c += turned > 0 ? 0.05 : 0;                 // rather to the left
  if (w.up && !w.idle && w.space.kind === 'floor' && w.z > STAIR.zTurn && w.z + uz * 0.6 > STAIR.zTurn && onStairs(b.floor, w.x, w.z)) {              // no overtaking on the stairs
    const now = Math.abs(laneOffset(w.x, w.z, w.up > 0)), then = Math.abs(laneOffset(w.x + ux * 0.6, w.z + uz * 0.6, w.up > 0)); if (then > 0.1) c += Math.max(0, then - Math.max(0.1, now * 0.8)) * 5;
  }
  const speed = Math.hypot(ux, uz);
  if (speed > 0.05) {
    const s = w.space, ex = w.x, ez = w.z;
    for (const t of [0.22, 0.5, 0.95]) { const air = s.clear(ex + ux * t, ez + uz * t) - w.r; if (air < 0.05) { c += (air < 0.005 ? 2.6 : 0.35) * (1.15 - t); if (air < 0.005) break; } }
    c += 0.1 * (1 - (ux * Math.sin(b.ry) + uz * Math.cos(b.ry)) / speed);
  }
  return c;
}

export function steer(sim, b) {
  const w = b.w, want = Math.hypot(w.px, w.pz);
  if (w.space.kind === 'car' && w.path) { w.ux = w.px; w.uz = w.pz; return; }      // the way through a full lift is already worked out round everybody
  gather(sim, b);
  if (!count && !w.idle) { w.ux = w.px; w.uz = w.pz; return; }
  if (w.idle && !count) { w.ux = w.px; w.uz = w.pz; return; }
  const top = Math.max(want, w.idle ? 0.55 : 0.4), base = want > 0.02 ? Math.atan2(w.px, w.pz) : threat(b);
  let bx = w.px, bz = w.pz, best = price(b, bx, bz, top, 0);
  if (best < 0.32) { w.ux = bx; w.uz = bz; return; }
  const tryOne = (x, z, turned) => { const c = price(b, x, z, top, turned); if (c < best - 1e-6) { best = c; bx = x; bz = z; } };
  tryOne(0, 0, 0); tryOne(w.ux, w.uz, 0);
  for (const a of FAN) for (const k of PACE) tryOne(Math.sin(base + a) * top * k, Math.cos(base + a) * top * k, -a);
  const s0 = Math.hypot(bx, bz);
  if (s0 > 0.02) { const a0 = Math.atan2(bx, bz); for (const a of [-0.1, 0.1]) for (const k of [0.85, 1, 1.15]) { const s = Math.min(top, s0 * k); tryOne(Math.sin(a0 + a) * s, Math.cos(a0 + a) * s, 0); } }
  w.ux = bx; w.uz = bz;
}
/** Standing still, the fan opens at right angles to whoever is coming. */
function threat(b) {
  let k = null, t = 9; for (let n = 0; n < count; n++) { const q = near[n], v = -(q.vx * q.dx + q.vz * q.dz); if (v > 0.05) { const e = q.gap / v; if (e < t) { t = e; k = q; } } }
  return k ? Math.atan2(k.vx, k.vz) + Math.PI / 2 : b.ry;
}
