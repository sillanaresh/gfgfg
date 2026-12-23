// The journey the controller asks for: speed up, run, slow down, creep the last few centimetres, stop dead level.
// Jerk is limited everywhere, and the whole of the slowing down is worked out in closed form so it ends exactly on the floor.

/** From speed v and acceleration a down to speed `to`, never braking harder than A or jerking more than J. */
export function braking(v, a, to, A, J) {
  const dv = Math.max(0, v - to);
  let peak = Math.sqrt(Math.max(0, J * dv + (a > 0 ? a * a / 2 : -a * a / 2) + (a < 0 ? a * a : 0))), hold = 0;
  if (a < 0) peak = Math.max(-a, Math.sqrt(Math.max(0, J * dv + a * a / 2)));
  if (peak > A) { peak = Math.max(A, a < 0 ? -a : 0); hold = Math.max(0, (dv - (2 * peak * peak - a * a) / (2 * J)) / peak); }
  const parts = [[-J, (a + peak) / J], [0, hold], [J, peak / J]];
  let dist = 0, V = v, C = a;
  for (const [j, t] of parts) { dist += V * t + C * t * t / 2 + j * t * t * t / 6; V += C * t + j * t * t / 2; C += j * t; }
  return { parts, dist, v: V };
}
const settle = (p) => { const t = Math.sqrt(p.creep / p.j); return { t, dist: p.creep * t }; };

export class Ride {
  constructor(from, to, pace) { this.p = pace; this.from = from; this.d = Math.sign(to - from) || 1; this.x = 0; this.v = 0; this.a = 0; this.end = Math.abs(to - from); this.plan = null; this.done = this.end < 1e-6; }
  get y() { return this.from + this.d * this.x; }
  get vel() { return this.d * this.v; }
  get acc() { return this.d * this.a; }
  get braking() { return !!this.plan; }
  get creeping() { return this.done || (!!this.plan && this.plan.k >= 3); }

  /** Closest place ahead we could still stop at, measured along the way from here. */
  need(v = this.v, a = this.a) {
    const p = this.p, f = settle(p);
    return braking(Math.max(v, p.creep), a, p.creep, p.a, p.j).dist + p.creepLen + f.dist;
  }
  // Where she is already going always counts: the moment before braking begins must not look like a missed stop.
  canStop(y) { const r = (y - this.from) * this.d; return Math.abs(r - this.end) < 1e-6 || (!this.plan && r - this.x >= this.need() + 0.02); }
  aim(y) { if (!this.canStop(y)) return false; this.end = (y - this.from) * this.d; return true; }

  ahead(v, a, dt) {          // one more step of speeding up or running on
    const { p } = this;
    let j = 0;
    if (v + Math.max(0, a * a / (2 * p.j)) < p.v - 1e-4) j = a < p.a ? Math.min(p.j, (p.a - a) / dt) : 0;
    else if (a > 0) j = -Math.min(p.j, a / dt);
    const a2 = a + j * dt;
    return { x: v * dt + a * dt * dt / 2 + j * dt * dt * dt / 6, v: Math.min(p.v, Math.max(0, v + a * dt + j * dt * dt / 2)), a: a2 };
  }

  step(dt) {
    if (this.done) return;
    if (!this.plan) {
      const n = this.ahead(this.v, this.a, dt), left = this.end - this.x;
      if (left - n.x > this.need(n.v, n.a)) { this.x += n.x; this.v = n.v; this.a = n.a; return; }
      // Time to slow down. Whatever is left over is spent creeping.
      const p = this.p, b = braking(Math.max(this.v, p.creep), this.a, p.creep, p.a, p.j), f = settle(p);
      if (this.v < p.creep) this.v = p.creep;
      const crawl = Math.max(0, (left - b.dist - f.dist) / p.creep);
      this.plan = { parts: [...b.parts, [0, crawl], [-p.j, f.t], [p.j, f.t]], k: 0, t: 0 };
    }
    let rest = dt;
    const q = this.plan;
    while (rest > 1e-9 && q.k < q.parts.length) {
      const [j, T] = q.parts[q.k], t = Math.min(rest, T - q.t);
      if (t > 0) { this.x += this.v * t + this.a * t * t / 2 + j * t * t * t / 6; this.v += this.a * t + j * t * t / 2; this.a += j * t; q.t += t; rest -= t; }
      if (q.t >= T - 1e-9) { q.k++; q.t = 0; if (q.k === 3 || q.k === 4) { this.a = 0; this.v = this.p.creep; } }
    }
    if (q.k >= q.parts.length) { this.x = this.end; this.v = this.a = 0; this.done = true; }
  }
}

/** Seconds from now until `ride` is standing at height y, without disturbing it. */
export function timeLeft(ride, y, dt = 1 / 30) {
  const r = Object.assign(Object.create(Ride.prototype), ride, { plan: ride.plan && { ...ride.plan } });
  if (!r.plan) r.end = Math.max((y - r.from) * r.d, r.x);
  let t = 0;
  while (!r.done && t < 240) { r.step(dt); t += dt; }
  return t;
}
const book = new Map();
export function travelTime(sp, from, to, limp = 1) {
  if (Math.abs(from - to) < 1e-3) return 0;
  const key = `${sp.id}|${Math.abs(from - to).toFixed(2)}|${limp}`;
  if (!book.has(key)) {
    const r = new Ride(0, Math.abs(from - to), { v: sp.speed * limp, a: sp.accel * (0.4 + 0.6 * limp), j: sp.jerk * (0.4 + 0.6 * limp), creep: sp.creep, creepLen: sp.creepLen });
    let t = 0; while (!r.done && t < 400) { r.step(1 / 60); t += 1 / 60; }
    book.set(key, t);
  }
  return book.get(key);
}
