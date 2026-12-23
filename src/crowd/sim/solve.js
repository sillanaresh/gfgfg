// The part that is not allowed to be wrong. After everybody has decided, this makes sure that nobody ends a step inside anything.
//   1. Speeds: nobody may close on a wall or a person faster than they could still stop.
//   2. Places: whatever overlap is left is pushed out, a few rounds.
//   3. Proof: anyone who is still touching something goes back to where they stood before the step, which was a good place.
import { away, STEP_OVER, TALL } from './space.js';

const BRAKE = 3.2;                  // m/s², how hard people stop for each other
const SLOP = 0.0004;                // overlap allowed to remain, metres
const pairs = []; let used = 0;
const pairOf = (a, b) => { const p = pairs[used] ?? (pairs[used] = {}); used++; p.a = a; p.b = b; return p; };
const passes = (s, h) => s.y1 <= h + STEP_OVER || s.y0 >= h + TALL;

export function solve(sim, dt) {
  const { people } = sim; used = 0;
  for (let i = 0; i < people.length; i++) {
    const a = people[i], A = a.w;
    for (let j = i + 1; j < people.length; j++) {
      const b = people[j], B = b.w, dx = B.wx - A.wx; if (dx > 1.3 || dx < -1.3) continue;
      const dz = B.wz - A.wz; if (dz > 1.3 || dz < -1.3) continue;
      if (Math.abs(a.pos[1] - b.pos[1]) > 1.5 || !sim.together(a, b)) continue;
      pairOf(a, b);
    }
  }
  /* speeds */
  for (let round = 0; round < 4; round++) {
    for (let n = 0; n < used; n++) {
      const A = pairs[n].a.w, B = pairs[n].b.w, dx = B.wx - A.wx, dz = B.wz - A.wz, d = Math.hypot(dx, dz) || 1e-6, gap = d - A.r - B.r;
      const nx = dx / d, nz = dz / d, closing = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz, most = Math.sqrt(2 * BRAKE * Math.max(0, gap - 0.004)), over = closing - most;
      if (over <= 0) continue;
      const sum = A.im + B.im; if (!sum) continue;
      const ka = over * A.im / sum, kb = over * B.im / sum;
      A.vx -= nx * ka; A.vz -= nz * ka; B.vx += nx * kb; B.vz += nz * kb;
    }
    for (const b of people) {
      const w = b.w; if (w.fixed || (!w.vx && !w.vz)) continue;
      const h = w.space.height(w.x, w.z);
      for (const list of [w.space.near(w.x, w.z), w.space.moving]) for (const s of list) {
        if (passes(s, h) || w.skip?.includes(s.id)) continue;
        const v = away(s, w.x, w.z), gap = v.d - w.r; if (gap > 0.35) continue;
        const into = -(w.vx * v.nx + w.vz * v.nz), most = Math.sqrt(2 * BRAKE * Math.max(0, gap - 0.003));
        if (into > most) { w.vx += v.nx * (into - most); w.vz += v.nz * (into - most); }
      }
    }
  }
  /* places */
  for (const b of people) { const w = b.w; w.bx = w.x; w.bz = w.z; if (!w.fixed) { w.x += w.vx * dt; w.z += w.vz * dt; w.wx = w.x + w.space.ox; w.wz = w.z + w.space.oz; } }
  for (let round = 0; round < 10; round++) {
    let worst = 0;
    for (let n = 0; n < used; n++) {
      const A = pairs[n].a.w, B = pairs[n].b.w, dx = B.wx - A.wx, dz = B.wz - A.wz, d = Math.hypot(dx, dz) || 1e-6, lap = A.r + B.r - d; if (lap <= 0) continue;
      const sum = A.im + B.im; if (!sum) continue; if (lap > worst) worst = lap;
      const nx = dx / d, nz = dz / d, ka = lap * A.im / sum, kb = lap * B.im / sum;
      shift(A, -nx * ka, -nz * ka); shift(B, nx * kb, nz * kb);
    }
    for (const b of people) if (!b.w.fixed) worst = Math.max(worst, expel(b.w));
    if (worst < 1e-4) break;
  }
  /* proof */
  let undone = 0;
  for (let again = true, round = 0; again && round < 12; round++) {
    again = false;
    for (let n = 0; n < used; n++) {
      const A = pairs[n].a.w, B = pairs[n].b.w; if (A.back && B.back) continue;
      if (A.r + B.r - Math.hypot(B.wx - A.wx, B.wz - A.wz) > SLOP) { undone += revert(A) + revert(B); again = true; }
    }
    for (const b of people) if (!b.w.fixed && !b.w.back && touching(b.w) > SLOP) { undone += revert(b.w); again = true; }
  }
  for (const b of people) {
    const w = b.w; w.back = false; if (w.fixed) { w.vx = w.vz = 0; continue; }
    w.vx = (w.x - w.bx) / dt; w.vz = (w.z - w.bz) / dt;
  }
  sim.stats.undone += undone;
}
function shift(w, x, z) { w.x += x; w.z += z; w.wx += x; w.wz += z; }
function revert(w) { if (w.back || w.fixed) return 0; w.back = true; shift(w, w.bx - w.x, w.bz - w.z); return 1; }
function expel(w) {
  let worst = 0; const h = w.space.height(w.x, w.z);
  if (w.space.kind === 'car' && !w.path && w.ride) { const over = w.z - Math.max(w.space.half - w.r, w.bz - 0.006); if (over > 0) { shift(w, 0, -over); worst = over; } }      // riders do not lean out
  for (const list of [w.space.near(w.x, w.z), w.space.moving]) for (const s of list) {
    if (passes(s, h) || w.skip?.includes(s.id)) continue;
    const v = away(s, w.x, w.z), lap = w.r - v.d; if (lap <= 0) continue;
    if (lap > worst) worst = lap; shift(w, v.nx * lap, v.nz * lap);
  }
  return worst;
}
/** Deepest overlap with any solid, metres. */
export function touching(w) {
  let worst = 0; const h = w.space.height(w.x, w.z);
  for (const list of [w.space.near(w.x, w.z), w.space.moving]) for (const s of list) if (!passes(s, h) && !w.skip?.includes(s.id)) { const lap = w.r - away(s, w.x, w.z).d; if (lap > worst) worst = lap; }
  return worst;
}
