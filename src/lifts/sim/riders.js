// People without bodies: enough to run a day in the head. They ring, wait, get out of the way, get in one at a time, and press.
import { Bank } from './bank.js';
import { STEP, SPEC } from './spec.js';
import { LABELS } from '../../layout.js';
import { forecast } from './predict.js';

export class Day {
  constructor({ rule, trips, seed = 5, habits = null, start, emit, bank } = {}) {
    this.events = emit; this.bank = bank ?? new Bank({ rule, seed, start, emit: (t, d) => this.events?.(t, d) });
    this.bank.habits = habits; this.trips = trips; this.next = 0; this.people = []; this.done = []; this.door = [0, 0, 0]; this.holds = [null, null, null]; this.clerk = 0;
  }
  get finished() { return this.next >= this.trips.length && !this.people.length; }

  #through(p, i) { const b = this.bank; p.busy = b.t + p.cross; this.door[i] = p.busy; this.holds[i]?.(); this.holds[i] = b.hold(i, p); }
  step() {
    const b = this.bank;
    while (this.next < this.trips.length && this.trips[this.next].t <= b.t) {
      const k = this.next++, p = { ...this.trips[k], id: `p${k}`, state: 'wait', since: b.t };
      p.call = b.ring(p.from, Math.sign(p.to - p.from), { who: p, to: p.to, at: k % 3 }); this.people.push(p);
    }
    b.step();
    for (let i = 0; i < 3; i++) if (this.holds[i] && b.t >= this.door[i]) { this.holds[i](); this.holds[i] = null; }
    // Out first, then in. One body in the gateway at a time.
    for (const p of this.people) if (p.state === 'ride' && b.t >= p.busy) {
      const c = b.cars[p.i];
      if (!p.pressed) { p.pressed = true; b.press(p.i, p.to); }
      if (c.floor === p.to && (c.state === 'open' || c.state === 'opening') && c.gate > 0.8 && b.landingGate(p.to, p.i) > 0.8 && b.t >= this.door[p.i]) { this.#through(p, p.i); b.leave(p.i, p); p.state = 'out'; p.end = b.t; this.done.push(p); }
    }
    for (const p of this.people) if (p.state === 'wait') {
      if (p.call.here) { p.seen ??= b.t; const i = p.call.car, c = b.cars[i];
        if (c.gate > 0.85 && b.landingGate(p.from, i) > 0.85 && b.t >= p.seen + p.react && b.t >= this.door[i] && !this.people.some((q) => q.state === 'ride' && q.i === i && q.to === c.floor)) {
          const slot = b.enter(i, p); if (slot) { p.i = i; p.state = 'ride'; p.wait = b.t - p.since; p.in = b.t; this.#through(p, i); }
        } } else p.seen = null;
    }
    this.people = this.people.filter((p) => p.state !== 'out');
    if (b.rule.hand) this.#clerk();
  }
  /** Somebody at the board, by hand: one bell at a time, a couple of seconds' thought each, the likeliest-looking lift. */
  #clerk() {
    const b = this.bank; if ((this.clerk -= STEP) > 0) return;
    const c = b.calls.find((k) => k.car === null && !k.here); if (!c) return;
    const best = b.cars.map((k) => ({ i: k.i, s: Math.abs(k.floor - c.floor) + (k.state === 'idle' ? 0 : 3) + (k.load >= SPEC[k.i].holds ? 9 : 0) + (c.skip?.has(k.i) ? 9 : 0) })).sort((x, y) => x.s - y.s)[0];
    b.send(best.i, c.floor); this.clerk = 2.4;
  }
  run(limit = 1800) { while (!this.finished && this.bank.t < limit) this.step(); return this.summary(); }
  summary() {
    const w = this.done.map((p) => p.wait).sort((a, b) => a - b), n = w.length, mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
    return {
      rule: this.bank.rule.key, total: this.trips.length, served: n, average: mean(w), longest: w.at(-1) ?? 0, median: w[n >> 1] ?? 0, ride: mean(this.done.map((p) => p.end - p.in)),
      door: mean(this.done.map((p) => p.end - p.since)), metres: this.bank.cars.reduce((s, c) => s + c.metres, 0), stops: this.bank.cars.reduce((s, c) => s + c.opened, 0), kwh: this.bank.cars.reduce((s, c) => s + c.m.work, 0) / 3.6e6, waits: w, seconds: this.bank.t,
    };
  }
}
export { forecast, LABELS };
