// The drawing that carries the game: three pencil lines from the lifts to whoever rang, a note on each, one of them circled.
import { Stroke, Note, Ring, Crumbs, CHALK, RED } from './pencil.js';
import { through, clamp, smooth, wobble, resample } from './hand.js';
import { LIFTS, CAB_FRONT_Z, LABELS, FLOOR_Y } from '../layout.js';

const near = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };

/** The three lines for one bell. `stay` keeps them until somebody chooses. */
class Choice {
  constructor(L, call, { costs, car = null, stay = false, most = false }) {
    Object.assign(this, { L, call, stay, car, t: 0, end: null }); const s = call.id * 7;
    this.lines = [0, 1, 2].map((i) => { const c = costs.find((q) => q.i === i) ?? { i, note: '' }; return { i, cost: c, stroke: new Stroke({ seed: s + i, amp: 2.2, w: 2.7, n: 40 }), note: c.note ? new Note(c.note, { px: L.px, seed: s + i, tilt: (i - 1) * 0.02 - 0.01 }) : null }; });
    this.marks = this.lines.flatMap((l) => [l.stroke, l.note].filter(Boolean)); this.ring = new Ring({ seed: s + 5, w: 3 }); this.marks.push(this.ring); for (const m of this.marks) L.pen.add(m);
  }
  choose(i) { if (this.car !== null && !this.stay) return; this.car = i; this.stay = false; this.t = Math.max(this.t, 0.95); this.L.ctx.bus.emit('circle', { call: this.call, i }); }
  /** Where the lines run, given where everything is now. */
  place() {
    const { L } = this, to = L.caller(this.call); this.to = to; const s = L.scale;
    for (const l of this.lines) {
      const c = L.ctx.lifts.cars[l.i], from = L.screen(c.x, c.y + LIFTS[l.i].cab.h * 0.55, CAB_FRONT_Z); if (!from || !to) { l.stroke.set(null); if (l.note) l.note.alpha = 0; continue; }
      const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, bow = (l.i - 1) * Math.min(46, len * 0.13) + (Math.abs(nx) > 0.9 ? 0 : (dx > 0 ? -1 : 1) * Math.min(26, len * 0.08));
      const gap = Math.min(len * 0.3, 13 + 16 * s), end = [to[0] - dx / len * gap, to[1] - dy / len * gap], mid = [(from[0] + to[0]) / 2 + nx * bow, (from[1] + to[1]) / 2 + ny * bow];
      l.pts = through([from, mid, end], 14); l.stroke.set(l.pts); l.u = 0.42 + 0.06 * l.i; const q = l.pts[Math.round((l.pts.length - 1) * l.u)]; if (l.note) { l.note.alpha = 1; l.note.x = clamp(q[0], l.note.width / 2 + 8, L.pen.w - l.note.width / 2 - 8); l.note.y = clamp(q[1] - 4, 40, L.pen.h - 60); }
    }
    const notes = this.lines.map((l) => l.note).filter((n) => n?.alpha).sort((a, b) => a.y - b.y);
    for (let k = 1; k < notes.length; k++) { const a = notes[k - 1], b = notes[k]; if (Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 6 && b.y - a.y < b.height + 3) b.y = a.y + b.height + 3; }
  }
  hit(x, y) { let best = null, d0 = 24; for (const l of this.lines) { if (!l.pts) continue; const n = l.note, inNote = n?.alpha && Math.abs(x - n.x) < n.width / 2 + 10 && Math.abs(y - n.y) < n.height / 2 + 8; let d = inNote ? 0 : 1e9; for (let k = 1; k < l.pts.length; k++) d = Math.min(d, near([x, y], l.pts[k - 1], l.pts[k])); if (d < d0) { d0 = d; best = l.i; } } return best; }
  update(dt) {
    this.t += dt; const t = this.t, over = this.call.done && this.car === null; this.place(); if (over && this.end === null) this.end = t;
    const picked = this.car !== null, rub = this.end ?? (picked ? 1.55 : 1e9), last = this.end ?? (picked ? 2.7 : 1e9);
    for (const l of this.lines) {
      const mine = picked && l.i === this.car; l.stroke.drawn = smooth(0, 1, (t - l.i * 0.13) / 0.42); if (l.note) l.note.drawn = clamp((t - 0.28 - l.i * 0.13) / 0.3, 0, 1);
      const g = clamp((t - (mine ? last : rub)) / 0.5, 0, 1); if (g > 0 && !l.crumbs && l.pts) { l.crumbs = this.L.crumb(l.pts, l.i + this.call.id); } l.stroke.gone = g; if (l.note) l.note.gone = g; l.stroke.colour = mine ? RED : CHALK; l.stroke.w = mine ? 3.4 : 2.7;
    }
    if (picked) { const l = this.lines[this.car], c = this.L.ctx.lifts.cars[this.car], n = l.note, p = n?.alpha ? [n.x, n.y, n.width / 2 + 16, n.height / 2 + 9] : null, q = p ?? (() => { const s = this.L.screen(c.x, c.y + 1.1, CAB_FRONT_Z); return s && [s[0], s[1], 24 * this.L.scale + 14, 30 * this.L.scale + 14]; })(); if (q) this.ring.round(...q); this.ring.drawn = smooth(0, 1, (t - 0.95) / 0.35); this.ring.gone = clamp((t - last) / 0.5, 0, 1); }
    if (t > last + 0.55) { this.drop(); return false; } return true;
  }
  /** Another bell has rung: let go of this one. */
  hurry() { this.end ??= this.t; }
  drop() { for (const m of this.marks) this.L.pen.drop(m); }
}

export class Lines {
  constructor(ctx, pen, screen) {
    Object.assign(this, { ctx, pen, screen, open: new Map(), px: innerWidth < 700 ? 18 : 22, crumbs: new Set(), asks: new Map(), rings: new Map(), manual: null, on: true });
    ctx.bus.on('ring', ({ call }) => { if (this.on && ctx.lifts.rules[ctx.lifts.rule]?.asks && call.to !== null) this.#ask(call); });
    ctx.bus.on('decide', (d) => this.#decide(d));
  }
  get scale() { const a = this.screen(0, 0, -4), b = this.screen(0, 1, -4); return a && b ? clamp(Math.abs(a[1] - b[1]) / 60, 0.3, 3) : 1; }
  crumb(pts, seed) { const c = new Crumbs(pts, seed); this.pen.add(c); this.crumbs.add(c); return c; }
  caller(call) { const b = call.person && this.ctx.crowd.find?.(call.who) || call.person; if (b?.pos) { const h = this.ctx.people.head(b); return this.screen(h[0], h[1] - 0.05, h[2]); } const p = this.ctx.lifts.points(call.floor, call.push ?? 1).bell; return this.screen(...p); }
  shows(floor) { const r = this.ctx.rig; return r.mode === 'section' || (r.mode === 'landing' && r.floor === floor) || r.mode === 'shot'; }
  #decide({ call, costs, car, again, hand }) {
    if (!this.on) return; const now = this.open.get(call.id);
    if (hand) { if (now) now.choose(car); return; }
    if (car === null) return;                                              // by hand: the lines come when somebody is chosen
    if (now?.stay || !this.shows(call.floor) || (again && now)) return;
    for (const c of this.open.values()) if (!c.stay && c.t > 0.5) c.hurry(); else if (!c.stay) return; if (this.manual) return; this.open.set(call.id, new Choice(this, call, { costs, car }));
  }
  /** Lines that wait for you. The notes say what the page in force looks at. */
  offer(call, costs = null) {
    if (!call || call.done) return null; if (this.manual && this.manual.call !== call) this.leave(); const old = this.open.get(call.id); if (old?.stay) return old; old?.drop();
    const L = this.ctx.lifts; costs ??= call.costs?.length ? L.rules[L.rule].look(L.bank, call) : L.rules.hand.look(L.bank); const c = new Choice(this, call, { costs, stay: true }); this.open.set(call.id, c); return this.manual = c;
  }
  leave() { const m = this.manual; if (m?.stay) { m.end = m.t; m.stay = false; } this.manual = null; }
  take(i) { const m = this.manual; if (!m) return false; const { call } = m; m.choose(i); this.manual = null; if (call.car !== null) call.car = null; this.ctx.lifts.send(i, call.floor); return true; }
  #ask(call) { const n = new Note(`${LABELS[call.to]}`, { px: 30, seed: call.id, colour: '#ffd9a0' }); this.pen.add(n); this.asks.set(call, { n, t: 0 }); }
  clear() { for (const c of this.open.values()) c.drop(); this.open.clear(); this.manual = null; for (const a of this.asks.values()) this.pen.drop(a.n); this.asks.clear(); for (const r of this.rings.values()) this.pen.drop(r.ring); this.rings.clear(); }
  update(dt) {
    for (const [id, c] of this.open) if (!c.update(dt)) { this.open.delete(id); if (this.manual === c) this.manual = null; }
    for (const c of this.crumbs) if (!c.step(dt)) { this.pen.drop(c); this.crumbs.delete(c); }
    for (const [call, a] of this.asks) { a.t += dt; const p = this.caller(call), gone = call.here || call.done; a.gone = gone ? (a.gone ?? 0) + dt : 0; if (p) { a.n.x = p[0] + 4; a.n.y = p[1] - 22 - 14 * this.scale; } a.n.alpha = p && this.shows(call.floor) ? 1 : 0; a.n.drawn = clamp(a.t / 0.2, 0, 1); a.n.gone = clamp(a.gone / 0.4, 0, 1); if (a.gone > 0.45) { this.pen.drop(a.n); this.asks.delete(call); } }
    // By hand: whoever has rung and has no lift yet is ringed until you do something about it.
    const wait = this.on && this.ctx.lifts.rule === 'hand' ? this.ctx.lifts.calls.filter((c) => c.car === null && !c.done) : [];
    for (const c of wait) if (!this.rings.has(c.id)) { const r = { ring: new Ring({ seed: c.id * 3, w: 2.8, colour: '#ffcf7d' }), t: 0, call: c }; this.pen.add(r.ring); this.rings.set(c.id, r); }
    for (const [id, r] of this.rings) { r.t += dt; const live = wait.includes(r.call) && this.manual?.call !== r.call, p = this.caller(r.call); if (!live) r.off = (r.off ?? 0) + dt; else r.off = 0; if (p) { const s = this.scale; r.ring.round(p[0], p[1] + 20 * s, 20 * s + 12, 36 * s + 10); } r.ring.seen = !!p && this.shows(r.call.floor); r.ring.drawn = smooth(0, 1, r.t / 0.4); r.ring.gone = clamp(r.off / 0.3, 0, 1); r.ring.alpha = 0.75 + 0.25 * Math.sin(r.t * 4); if (!wait.includes(r.call) && r.off > 0.35) { this.pen.drop(r.ring); this.rings.delete(id); } }
  }
}
