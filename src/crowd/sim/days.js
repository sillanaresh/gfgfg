// Ordinary days at Firoza Court. Who lives where, when they go out, and what they do when nobody is looking.
import { Rng, hash } from './rng.js';
import { lift } from './lift.js';
import { go, sit, face, seconds, until, gesture, stairs } from './tasks.js';
import { inPlace, inside, marksIn, spotIn, streetEnd, parse } from './places.js';

// who, home, what the day looks like [from, to, where], where they like to go for ten minutes, how restless they are.
const HOUSE = [
  { id: 'apparao', home: '7w', like: [], stir: 0 },
  { id: 'daruwalla', home: '5w', day: [[8, 9, '0w']], like: ['5l', '0l', '3l', '1l', '7e'], stir: 0.5, does: 'watch' },
  { id: 'meher', home: '5e', day: [[7.6, 15.6, 'out'], [16, 18.3, '3l']], like: ['5w', '7e', '3w'], stir: 0.8 },
  { id: 'kulkarni', home: '6e', day: [[8.5, 13, '1e'], [14.5, 19.5, '1e']], like: ['0w', '2w', '6w'], stir: 0.25, does: 'think' },
  { id: 'philomena', home: '2w', day: [[6.5, 7.5, 'out'], [13, 13.7, '0w']], like: ['2l', '0w', '7e'], stir: 0.2, does: 'conduct' },
  { id: 'revathi', home: '3w', day: [], like: ['0e', '7e', '3l', '2w'], stir: 0.55, does: 'laugh' },
  { id: 'pestonji', home: '6w', day: [[10.8, 11.8, '0w']], like: ['6l'], stir: 0.12 },
  { id: 'mrs-rao', who: 'aunty', home: '3w', day: [[7, 8, '0e']], like: ['7e', '7e', '0e', '3l'], stir: 0.4, does: 'wipe' },
  { id: 'cook', home: '0w', like: ['0l'], stir: 0.08, does: 'wipe' },
  { id: 'saree-boy', who: 'shopboy', home: '0e', like: ['3w', '5w', '6w', '2e'], stir: 0.6, takes: 'parcels' },
  { id: 'painter', who: 'porter2', home: '1w', day: [[20, 24, 'out'], [0, 8, 'out']], like: ['0w', '1l'], stir: 0.25, does: 'think' },
  { id: 'clinic-nurse', who: 'nurse', home: '1e', day: [[19.7, 24, 'out'], [0, 8.4, 'out']], like: ['0w', '6e'], stir: 0.2 },
  { id: 'operator', who: 'collegegirl', home: '2e', day: [[20, 24, 'out'], [0, 6.2, 'out']], like: ['2l'], stir: 0.06 },
  { id: 'radio-man', who: 'officer', home: '4w', day: [[13, 13.8, '0w'], [20.5, 24, 'out'], [0, 9.2, 'out']], like: ['4l', '4e', '0w'], stir: 0.2, does: 'think' },
  { id: 'photographer', who: 'student', home: '4e', like: ['7e', '0w', '4w'], stir: 0.35, does: 'watch' },
];
// People from outside: where they go, who they are, when, how many in ten.
const VISITS = [
  { to: '1e', who: ['aunty', 'officer', 'student', 'guestf', 'collegegirl'], from: 9, till: 18.5, often: 3, stay: [40, 110] },
  { to: '0w', who: ['clerk', 'officer', 'student', 'guestm', 'clerk'], from: 6.5, till: 22, often: 3, stay: [40, 120] },
  { to: '0e', who: ['guestf', 'aunty', 'collegegirl'], from: 10, till: 20, often: 1.5, stay: [30, 90] },
  { to: '2w', who: ['collegegirl', 'student'], from: 15.5, till: 19, often: 2, stay: [50, 120] },
  { to: '4w', who: ['clerk', 'officer', 'porter'], from: 10, till: 19, often: 1.2, stay: [25, 70] },
  { to: '4e', who: ['guestm', 'guestf', 'clerk'], from: 10, till: 19, often: 1, stay: [30, 80] },
  { to: '3w', who: ['guestf', 'guestm', 'aunty'], from: 10, till: 21, often: 1.2, stay: [50, 130] },
  { to: null, who: ['clerk', 'nurse', 'student', 'porter', 'guestm', 'aunty'], from: 0, till: 24, often: 3 },
];
const BUSY = [[0, 0.1], [5, 0.15], [7, 0.7], [9, 1], [13, 1], [15, 0.8], [18, 1], [21, 0.5], [23, 0.15], [24, 0.1]];
const busy = (h) => { for (let i = 1; i < BUSY.length; i++) if (h <= BUSY[i][0]) { const [a, p] = BUSY[i - 1], [b, q] = BUSY[i]; return p + (q - p) * (h - a) / (b - a); } return 0.1; };
const night = (h) => h > 22.6 || h < 5.4;

export class Days {
  constructor(sim, { hour = () => 11, people = 30 } = {}) { this.sim = sim; this.hour = hour; this.most = people; this.on = false; this.folk = []; this.rng = new Rng(hash(`days/${sim.seed}`)); this.run = (dt) => this.step(dt); }

  /** Everybody is put where they would be at this hour. Call it on a cut. */
  start() {
    if (this.on) return; this.on = true; const { sim, rng } = this, h = this.hour(); this.sim.system.push(this.run); this.tiffin = h > 12.4; this.last = h; this.come = sim.t + 2;
    for (const p of HOUSE) {
      const old = sim.byId.get(p.id), a = { ...p, who: p.who ?? p.id, b: old ?? null, guest: false, next: sim.t + rng.range(0.5, 14), lent: !!old }; this.folk.push(a);
      if (a.b) continue; const at = this.where(a, h); if (at === 'out') { a.back = sim.t + rng.range(5, 60); continue; }
      this.#put(a, at);
    }
    for (let n = Math.round((this.most - HOUSE.length) * busy(h) * 0.7); n > 0; n--) { const v = this.#visit(h); if (v?.to) { this.#put(v, v.to); v.leave = sim.t + rng.range(5, 80); this.folk.push(v); } }
  }
  /** Everybody the days brought is taken away again. Also for a cut. Whoever the story brought stays. */
  stop() { if (!this.on) return; this.on = false; const k = this.sim.system.indexOf(this.run); if (k >= 0) this.sim.system.splice(k, 1); for (const a of this.folk) if (a.b && !a.b.gone && !a.lent && !a.b.held) this.sim.remove(a.b); this.folk = []; }

  where(a, h = this.hour()) { for (const [from, to, code] of a.day ?? []) if (h >= from && h < to) return code; return a.home; }
  #put(a, code) {
    const { sim, rng } = this, stub = { w: { r: sim.cast[a.who]?.radius ?? 0.25 } }, p = spotIn(sim, stub, code, rng) ?? inside(code);
    a.b = sim.spawn({ who: a.who, id: a.id, floor: p.floor, at: p, carry: a.carry }); a.at = code; return a.b;
  }
  #visit(h) {
    const { rng, sim } = this, open = VISITS.filter((v) => h >= v.from && h < v.till); if (!open.length) return null; const v = rng.weighted(open, (q) => q.often), who = rng.pick(v.who);
    return { ...v, who, id: `${v.to ? 'guest' : 'passer'}-${++sim.last}`, guest: true, home: v.to, next: sim.t, carry: rng.chance(0.4) ? sim.cast[who]?.prefers ?? null : null };
  }

  step(dt) {
    const { sim, rng } = this, h = this.hour(); if (h < this.last - 1) this.tiffin = false; this.last = h;
    if (sim.t > this.come) {
      this.come = sim.t + rng.range(3, 9); const guests = this.folk.filter((a) => a.guest).length;
      if (this.folk.length && guests < (this.most - HOUSE.length) * busy(h)) { const v = this.#visit(h); if (v && this.#arrive(v)) this.folk.push(v); }
      if (!this.tiffin && h >= 12.4 && h < 13.2) { const d = { who: 'pandurang', id: 'pandurang', guest: true, dabba: true, next: sim.t }; if (sim.byId.has('pandurang') || this.#arrive(d, -1)) { this.tiffin = true; if (d.b) this.folk.push(d); } }
    }
    for (const a of [...this.folk]) {
      const b = a.b; if (!b) { if (a.back && sim.t > a.back && this.where(a, h) !== 'out') { a.back = 0; if (!this.#arrive(a)) a.back = sim.t + 2; } continue; }
      if (b.gone) { if (a.guest) this.folk.splice(this.folk.indexOf(a), 1); else { a.b = null; a.back = sim.t + rng.range(20, 60); } continue; }
      if (b.w.job || b.w.next) { if (!b.w.job?.own && !b.w.next?.own) a.next = sim.t + 12; continue; }     // busy, perhaps with something the story wants
      if (b.held || sim.t < a.next) continue;
      a.next = sim.t + rng.range(0.4, 3); this.#give(a, h);
    }
  }
  /** In from the end of the pavement, where the picture stops. */
  #arrive(a, side) {
    const { sim, rng } = this, p = streetEnd(rng, side), r = sim.cast[a.who]?.radius ?? 0.25; if (!sim.isFree(0, p.x, p.z, r, { room: 0.3 }) || sim.byId.has(a.id)) return false;
    a.b = sim.spawn({ who: a.who, id: a.id, floor: 0, at: { ...p, ry: p.x > 0 ? -Math.PI / 2 : Math.PI / 2 }, carry: a.carry }); a.side = Math.sign(p.x); a.at = 'out'; return true;
  }
  #tell(b, gen) { this.sim.tell(b, [gen], { own: true }); }

  #give(a, h) {
    const { sim, rng } = this, b = a.b;
    if (a.dabba) return this.#tell(b, () => this.#tiffins(a));
    if (a.guest) {
      if (!a.to) return this.#tell(b, () => this.#leave(a, -a.side));
      if (!inPlace(b, a.to) && !a.seen) return this.#tell(b, () => this.#travel(a, a.to));
      if (!a.seen) { a.seen = true; a.leave ??= sim.t + rng.range(...a.stay); }
      return this.#tell(b, sim.t > a.leave ? () => this.#leave(a) : () => this.#potter(a, a.to));
    }
    const at = this.where(a, h);
    if (at === 'out') return this.#tell(b, () => this.#leave(a));
    if (a.trip) { const to = a.trip; a.trip = null; return this.#tell(b, () => this.#errand(a, to)); }
    if (!inPlace(b, at)) return this.#tell(b, () => this.#travel(a, at));
    if (!night(h) && a.like?.length && rng.chance(a.stir * 0.45)) {
      const mate = rng.chance(0.45) ? this.#mate(a) : null; if (mate) return this.#chat(a, mate);
      const to = rng.pick(a.like); return this.#tell(b, () => this.#errand(a, to));
    }
    return this.#tell(b, () => this.#potter(a, at));
  }

  /* what they do */
  *#travel(a, code) {
    const { sim, rng } = this, b = a.b, { floor } = parse(code), d = Math.abs(floor - b.floor), slow = b.w.cast.speed < 0.7 || b.carry === 'tiffins';
    if (b.w.space.kind === 'car' || d > 2 || (d && slow) || (d === 2 && !(floor < b.floor && rng.chance(0.4))) || (d === 1 && rng.chance(0.3))) { if ((yield* lift(sim, b, floor)) === false) return false; }
    const p = spotIn(sim, b, code, rng); if (!p) return false;
    b.gait = a.id === 'meher' && rng.chance(0.5) ? 'hurry' : 'walk';
    return yield* go(sim, b, p, { gait: b.gait });
  }
  *#errand(a, code) {
    const { sim, rng } = this, b = a.b, had = b.carry; if (a.takes) b.carry = a.takes;
    try { if (!(yield* this.#travel(a, code))) return false; if (a.takes) { gesture(sim, b, 'offer'); yield* seconds(sim, 2.4); b.carry = null; } for (let n = 1 + rng.int(3); n > 0; n--) yield* this.#potter(a, code, 0.6); } finally { if (a.takes) b.carry = had; }
    return true;
  }
  /** Being somewhere: sit a while, move about, look at a watch. */
  *#potter(a, code, k = 1) {
    const { sim, rng } = this, b = a.b, late = night(this.hour());
    const beds = late || a.id === 'operator' ? marksIn(sim, b, code, ['lie']) : [], seats = marksIn(sim, b, code, ['sit']), work = marksIn(sim, b, code, ['stand', 'work', 'floor']);
    const m = beds[0] ?? (seats.length && rng.chance(0.6) ? rng.pick(seats) : work.length && rng.chance(0.6) ? rng.pick(work) : null);
    if (b.w.seat && rng.chance(0.6)) { yield* seconds(sim, rng.range(8, 30) * k); return true; }
    if (m && m.kind !== 'stand' && m.kind !== 'work') { if (yield* sit(sim, b, m)) { yield* this.#fiddle(a, rng.range(15, 45) * k); return true; } yield* seconds(sim, 2); return true; }
    const p = m ?? (rng.chance(0.55) || !inPlace(b, code) ? spotIn(sim, b, code, rng) : null); if (p) yield* go(sim, b, p, { gait: 'walk' }); else if (rng.chance(0.5)) yield* face(sim, b, b.ry + rng.range(-1.4, 1.4));
    yield* this.#fiddle(a, (late ? 40 : rng.range(5, 18)) * k); return true;
  }
  *#fiddle(a, t) { const { sim, rng } = this, b = a.b, end = sim.t + t; while (sim.t < end) { yield* seconds(sim, rng.range(2, 7)); if (rng.chance(0.4) && sim.t < end) { const g = a.does ?? rng.pick(['think', 'wipe', 'watch']); gesture(sim, b, g); yield* seconds(sim, 3.2); if (b.gesture?.name === g) gesture(sim, b, null); } } }
  *#leave(a, side) {
    const { sim, rng } = this, b = a.b; if (b.floor > 2 || (b.floor && b.w.cast.speed < 0.7) || b.w.space.kind === 'car') if ((yield* lift(sim, b, 0)) === false) return false;
    if (!(yield* go(sim, b, streetEnd(rng, side), { within: 0.5, turn: false }))) return false;
    queueMicrotask(() => sim.remove(b)); return true;
  }
  /** Half past twelve. A tiffin at every other door, then down to the next house. */
  *#tiffins(a) {
    const { sim, rng } = this, b = a.b;
    for (const code of ['5w', '3w', '2w', '1e']) {
      const { floor, side } = parse(code); if (floor !== b.floor && (yield* lift(sim, b, floor)) === false) continue;
      const m = sim.mark(side === 'w' ? 'door-west' : 'door-east', floor); if (m) yield* go(sim, b, { floor, x: m.x, z: m.z, ry: side === 'w' ? -Math.PI / 2 : Math.PI / 2 }); gesture(sim, b, 'offer'); yield* seconds(sim, rng.range(3, 5));
    }
    return yield* this.#leave(a);
  }
  /** Two people with a moment to spare, on the landing between them. */
  #mate(a) { const free = this.folk.filter((o) => o !== a && o.b && !o.guest && !o.b.gone && !o.b.held && (o.stir ?? 0) > 0.1 && o.b.w.space.kind === 'floor' && !o.b.w.seat && Math.abs(o.b.floor - a.b.floor) <= 1 && !o.b.w.busy && !o.b.w.path && this.where(o) !== 'out' && (o.b.w.job?.own ?? true)); return free.length ? this.rng.pick(free) : null; }
  #chat(a, o) {
    const { sim, rng } = this, floor = Math.min(a.b.floor, o.b.floor), A = sim.mark('talk-a', floor), B = sim.mark('talk-b', floor); if (!A || !B) return;
    const c = { here: 0, end: null, turn: rng.int(2) }, part = (me, you, m, n) => function* () {
      const b = me.b; if (b.floor !== floor && !(yield* stairs(sim, b, floor))) return false; if (!(yield* go(sim, b, m))) return false; c.here++;
      if (!(yield* until(sim, () => c.here >= 2, 45))) return true; c.end ??= sim.t + rng.range(9, 26); yield* face(sim, b, you.b);
      while (sim.t < c.end) { if (Math.floor(sim.t / 4 + c.turn) % 2 === n) { if (!b.gesture) gesture(sim, b, rng.pick(['talk', 'talk', 'point', 'laugh', 'shrug'])); } else if (b.gesture?.name === 'talk') gesture(sim, b, rng.chance(0.5) ? 'nod' : null); yield* seconds(sim, 0.5); }
      gesture(sim, b, rng.chance(0.4) ? 'wave' : null); yield* seconds(sim, 0.8); return true; };
    this.#tell(a.b, part(a, o, A, 0)); this.#tell(o.b, part(o, a, B, 1));
  }
}
