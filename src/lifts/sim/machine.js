// The weights and the ropes. A car hangs on one side of a wheel, a counterweight on the other. Both ropes are springs
// that get stiffer as they get shorter, the motor has a limit, and the brake simply holds the wheel.
import { G, STEP, SUB, carRope, cwRope, stiffness, pace } from './spec.js';
import { Ride } from './ride.js';

export class Machine {
  constructor(sp, y) {
    this.sp = sp; this.kg = 0; this.ride = null; this.limp = 1;
    this.y = y; this.v = 0; this.a = 0;                      // the car
    this.w = 0; this.vw = 0;                                 // the counterweight, measured the way the rope runs (down is up)
    this.s = 0; this.vs = 0;                                 // rope over the wheel
    this.brake = 1; this.torque = 0; this.guess = 0; this.fix = 0; this.work = 0;
    this.s = y + this.#sag(); this.w = this.s + sp.cw * G / stiffness(sp, cwRope(sp, y));
    this.level = y;
  }
  get mass() { return this.sp.car + this.kg; }
  #sag(a = 0) { return this.mass * (G + a) / stiffness(this.sp, carRope(this.sp, this.y)); }
  /** How far the ropes have stretched because of who is standing in the car. */
  get stretch() { return this.kg * G / stiffness(this.sp, carRope(this.sp, this.y)); }

  /** Somebody steps in or out. Feet land, so the floor takes a small knock as well as the weight. */
  load(kg, foot = 0.3) {
    const before = this.mass;
    this.kg = Math.max(0, this.kg + kg);
    this.v = kg > 0 ? (this.v * before - kg * foot) / this.mass : this.v - kg * foot * 0.5 / this.mass;
  }

  go(to) {
    const dir = Math.sign(to - this.y);
    this.ride = new Ride(this.y, to,   // from where the ropes have let it sink, not from where it ought to be
      pace(this.sp, this.kg, dir, this.limp));
    // The motor is told the load before the brake lifts, but only roughly.
    this.guess = this.sp.jolt * (this.mass - this.sp.cw) * G; this.fix = 0;
    return this.ride;
  }

  step(dt = STEP) {
    const { sp } = this, h = dt / SUB, M = this.mass, v0 = this.v;
    const r = this.ride, moving = r && this.brake < 0.5;
    if (moving) r.step(dt);
    const kc = stiffness(sp, carRope(sp, this.y)), kw = stiffness(sp, cwRope(sp, this.y));
    const cc = 2 * sp.zeta * Math.sqrt(kc * M), cw = 2 * sp.zeta * Math.sqrt(kw * sp.cw);
    const total = M + sp.cw + sp.sheave, wn = 9, gain = sp.sheave + 0.35 * (M + sp.cw);
    for (let n = 0; n < SUB; n++) {
      const Tc = Math.max(0, kc * (this.s - this.y) + cc * (this.vs - this.v));
      const Tw = Math.max(0, kw * (this.w - this.s) + cw * (this.vw - this.vs));
      if (moving) {
        const k = (n + 1) / SUB, yr = r.y - r.vel * dt * (1 - k), sr = yr + M * (G + r.acc * sp.tame) / kc;
        const err = r.y - this.y;
        if (r.creeping) this.fix = Math.max(-0.012, Math.min(0.012, this.fix + err * h * 2.5));
        this.guess *= Math.exp(-h / 0.16);
        let F = (M - sp.cw) * G + total * r.acc + gain * (wn * wn * (sr + this.fix - this.s) + 2 * wn * (r.vel - this.vs)) + sp.drag * r.vel - this.guess;
        F = Math.max(-sp.force, Math.min(sp.force, F));
        this.torque = F;
        this.vs += (F - Tc + Tw) / sp.sheave * h;
        this.work += Math.max(0, F * this.vs) * h;
      } else { this.vs *= 0.2; this.torque *= 0.9; }
      this.v += ((Tc - sp.drag * this.v) / M - G) * h;
      this.vw += (G - Tw / sp.cw) * h;
      this.s += this.vs * h; this.y += this.v * h; this.w += this.vw * h;
    }
    this.a = (this.v - v0) / dt;
  }

  /** Close enough and slow enough for the brake to take over. */
  get landed() { const r = this.ride; return !!r?.done && Math.abs(this.y - r.y) < 0.003 && Math.abs(this.vs) < 0.012; }
  park() { this.level = this.ride ? this.ride.y : this.level; this.ride = null; this.brake = 1; this.vs = 0; this.fix = 0; }
}
