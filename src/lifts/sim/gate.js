// A folding gate: a heavy thing on a track, pushed by an arm that is only so strong, that knocks softly against its post.
import { STEP } from './spec.js';

export class Gate {
  constructor(sp, open = 0) { this.sp = sp; this.W = sp.travel; this.x = open * this.W; this.v = 0; this.want = open; this.knock = 0; }
  get open() { return this.x / this.W; }
  get shut() { return this.want === 0 && this.x < 0.004 && Math.abs(this.v) < 0.03; }
  get wide() { return this.want === 1 && this.x > this.W * 0.94; }
  step(dt = STEP) {
    const { mass, push, drag } = this.sp.gate, goal = this.want * this.W, d = goal - this.x;
    this.knock = 0;
    if (Math.abs(d) < 1e-5 && Math.abs(this.v) < 1e-4) { this.x = goal; this.v = 0; return; }
    // The hand slows the gate before it arrives: never faster than it could still be stopped.
    const top = Math.sign(d) * Math.min(1.25, Math.sqrt(2 * (push / mass) * 0.75 * Math.abs(d)) + 0.07);
    const F = Math.max(-push, Math.min(push, (top - this.v) * mass / 0.1)) - drag * this.v * 0.35;
    this.v += F / mass * dt; this.x += this.v * dt;
    const lo = this.x <= 0 && this.v < 0, hi = this.x >= this.W && this.v > 0;
    if (lo || hi) { this.knock = Math.abs(this.v); this.v *= -0.18; this.x = lo ? 0 : this.W; if (Math.abs(this.v) < 0.03) this.v = 0; }
  }
}

const time = (sp, from, to) => { const g = new Gate(sp, from); g.want = to; let t = 0; while (!(to ? g.wide : g.shut) && t < 20) { g.step(); t += STEP; } return t; };
const memo = new Map();
/** Seconds to fold back far enough to walk through, and to pull across and latch. Measured from the same gate. */
export function gateTimes(sp) {
  if (!memo.has(sp.id)) memo.set(sp.id, { open: time(sp, 0, 1) + sp.gate.lag, shut: time(sp, 1, 0) + sp.gate.lag });
  return memo.get(sp.id);
}
