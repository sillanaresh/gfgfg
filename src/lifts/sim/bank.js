// Three lifts, the bells that call them, and one rule. Nothing in here knows about pictures.
import { FLOOR_Y, FLOORS } from '../../layout.js';
import { SPEC, STEP, cwBottom } from './spec.js';
import { Machine } from './machine.js';
import { Gate } from './gate.js';
import { RULES, choose } from './rules.js';
import { heading, wanted } from './order.js';
import { PAUSE } from './predict.js';
import { SLOTS } from './places.js';
import { rng } from './rng.js';

export const PATIENCE = 80;          // after this long somebody stops being one of many
// At a busy floor somebody is always just arriving. After LONGEST with anybody aboard the liftman lets nobody else in, and the rest ring again.
const LONGEST = 16;
const STAY = 1.1, LINGER = 5;        // a gate stays back at least this long; and this long for someone who rang and is walking over
const idOf = (who) => (who && typeof who === 'object' ? who.id : who);
const quiet = () => {};

export class Bank {
  constructor({ seed = 1, rule = 'nearest', start = [0, 3, 6], emit = quiet } = {}) {
    this.t = 0; this.rand = rng(seed); this.emit = emit; this.calls = []; this.turn = 0; this.lastId = 0;
    this.demand = new Float32Array(FLOORS); this.habits = null; this.blocked = null; this.tick = 0;
    this.cars = SPEC.map((sp, i) => {
      const y = FLOOR_Y[start[i]];
      return {
        i, id: sp.id, x: sp.x, y, v: 0, a: 0, floor: start[i], dir: 0, state: 'idle', gate: 0, load: 0, kg: 0, stops: new Set(), riders: [], lamp: 1, shake: [0, 0],
        inside: new Set(), orders: new Set(), target: null, holds: new Map(), packed: false, stood: 0, held: 0, wait: 0, still: 0, quietFor: 0, brake: 1, wheel: 0, cw: 0, guessed: null, landingFrom: null, metres: 0, starts: 0, opened: 0,
        bank: this, m: new Machine(sp, y), cg: new Gate(sp), lg: Array.from({ length: FLOORS }, () => new Gate(sp)),
      };
    });
    this.setRule(rule); this.#publish();
  }
  setRule(key) {
    if (!RULES[key]) throw new Error(`no such rule: ${key}`);
    this.rule = RULES[key];
    for (const c of this.cars) c.guessed = null;
    for (const c of this.calls) if (!c.here) { c.car = null; if (!this.rule.hand) this.#consider(c); }
  }

  // ---- what each lift has been asked to do --------------------------------------------------
  full(car, kg = 0) { return car.packed || car.load >= SPEC[car.i].holds || car.kg + kg > SPEC[car.i].rated * 1.02; }
  oldest(car) { let o = null; for (const c of this.calls) if (c.car === car.i && !c.here && this.t - c.at > PATIENCE && (!o || c.at < o.at)) o = c; return o; }
  jobs(car, { but = null, evenFull = false } = {}) {
    const j = { inside: new Set(car.inside), any: new Set(car.orders), up: new Set(), down: new Set() };
    if (!evenFull && this.full(car)) return j;                    // a full lift does not open for the landing
    const first = evenFull ? null : this.oldest(car);
    for (const c of this.calls) {
      if (c === but || c.car !== car.i || c.skip?.has(car.i) || (first && c !== first && this.t - c.at <= PATIENCE)) continue;
      (this.rule.anyone || !c.dir ? j.any : c.dir > 0 ? j.up : j.down).add(c.floor);
    }
    return j;
  }
  /** For a moving lift: can she still stop there? For one that stands: null, meaning anywhere. */
  reach(car) { const r = car.m.ride; return r && car.state === 'moving' ? (f) => r.canStop(FLOOR_Y[f]) : null; }
  shares(car, call) {
    const others = this.calls.filter((c) => c !== call && c.car === car.i), sp = SPEC[car.i];
    const stops = new Set([...car.inside, ...car.orders, ...others.map((c) => c.floor), ...others.filter((c) => c.to != null).map((c) => c.to)]);
    const same = others.filter((c) => c.floor === call.floor && c.to === call.to && call.to != null).length;
    return { with: same, fresh: (stops.has(call.floor) || (car.floor === call.floor && car.state !== 'moving') ? 0 : 1) + (call.to == null || stops.has(call.to) ? 0 : 1), aboard: car.load + others.length,
      over: others.filter((c) => c.floor === call.floor).reduce((n, c) => n + (c.person?.takes ?? 1), 0) + (car.floor === call.floor && car.state !== 'moving' ? car.load : 0) + (call.person?.takes ?? 1) > sp.holds };
  }
  /** Where somebody usually rings next, leaving the other lifts their places. */
  likely(car) {
    const w = Array.from(this.demand, (v, f) => v + (this.habits?.[f] ?? 0)), sum = w.reduce((a, b) => a + b, 0);
    if (sum <= 0) return null;
    const taken = this.cars.filter((c) => c !== car).map((c) => c.guessed ?? (c.target ?? c.floor));
    let best = null, top = -1;
    for (let f = 0; f < FLOORS; f++) {
      let s = 0;
      for (let g = 0; g < FLOORS; g++) s += w[g] / (1 + 0.9 * Math.abs(f - g));
      for (const t of taken) s /= 1 + 1.6 / (1 + 1.2 * Math.abs(t - f));
      if (f === car.floor) s *= 1.12;
      if (s > top) { top = s; best = f; }
    }
    return best;
  }

  // ---- bells --------------------------------------------------------------------------------
  /** Somebody presses a push on a landing. `who` may be a Body, anything with an id, or an id. */
  ring(floor, dir = 0, { who = null, to = null, at = 1, quiet: silent = false } = {}) {
    const person = who && typeof who === 'object' ? who : null;
    if (!dir && to !== null) dir = Math.sign(to - floor);
    const call = { id: ++this.lastId, floor, dir, to, who: idOf(who), person, at: this.t, push: at, car: null, costs: [], here: false, missed: 0, ghost: 0, done: false, ask: 0, looked: this.t, skip: null };
    this.calls.push(call);
    this.demand[floor] += 1;
    if (!silent) this.emit('bell', { floor, i: at, dir });
    this.emit('ring', { call });
    if (this.rule.asks) call.ask = this.rule.asks; else this.#consider(call);
    return call;
  }
  cancel(call) { if (!call || call.done) return; call.done = true; call.here = false; const k = this.calls.indexOf(call); if (k >= 0) this.calls.splice(k, 1); }

  #consider(call, again = false) {
    const { rule } = this, costs = rule.look(this, call);
    call.costs = costs; call.looked = this.t;
    if (rule.hand) { this.emit('decide', { call, costs, car: null, again }); return; }
    const i = choose(rule, costs, call.skip);
    if (again && call.car !== null) {
      if (i === call.car) return;
      const now = costs.find((c) => c.i === call.car), then = costs.find((c) => c.i === i);
      if (now.value - then.value < rule.margin) return;
    }
    call.car = i; rule.took?.(this, i);
    this.emit('decide', { call, costs, car: i, again, tied: rule.asks ? this.calls.filter((c) => c !== call && c.car === i && c.floor === call.floor && c.to === call.to).map((c) => c.id) : [] });
  }

  /** By hand: this lift, to that floor. */
  send(i, floor) {
    const car = this.cars[i];
    for (const c of this.calls) if (c.floor === floor && c.car === null) { c.car = i; c.skip = null; this.emit('decide', { call: c, costs: c.costs.length ? c.costs : RULES.hand.look(this, c), car: i, hand: true }); }
    if (car.floor === floor && car.cg.open > 0.5) return;
    car.orders.add(floor);
  }
  /** A finger on the panel inside. */
  press(i, floor) { const car = this.cars[i]; if (floor === car.floor && car.state !== 'moving' && car.state !== 'starting') { if (car.state === 'idle' || car.state === 'closing') this.#open(car); return; } car.inside.add(floor); this.emit('press', { i, floor }); }

  // ---- people at the gate -------------------------------------------------------------------
  /** Keeps the gates back until the returned function is called. `.ok` is false if the lift has already gone. */
  hold(i, who = 'someone') {
    const car = this.cars[i], key = Symbol(String(idOf(who) ?? who)), ok = car.state === 'opening' || car.state === 'open' || (car.state === 'closing' && car.cg.open > 0.02);
    if (ok) { car.holds.set(key, idOf(who)); if (car.state === 'closing') this.#open(car); }
    const release = () => { if (car.holds.delete(key)) car.quietFor = 0; };
    release.ok = ok; return release;
  }
  /** May the person who made this call get into lift i now? */
  welcome(i, call) {
    const car = this.cars[i];
    if (car.floor !== call.floor || !(car.state === 'open' || car.state === 'opening') || call.skip?.has(i)) return false;
    if (call.car === i && (this.rule.anyone || this.rule.asks || this.rule.hand)) return true;
    if (this.rule.strict && call.car !== i) return false;
    return this.rule.anyone || this.rule.hand || !call.dir || car.dir === 0 || car.dir === call.dir;
  }
  room(i, person = {}) { const car = this.cars[i], sp = SPEC[i]; return !car.packed && car.load + (person?.takes ?? 1) <= sp.holds && car.kg + (person?.kg ?? 62) <= sp.rated * (person?.freight ? 1.6 : 1.02); }
  /** Steps in. Returns a place to stand, or null when there is no room or the gate is not open. */
  enter(i, person) {
    const car = this.cars[i], id = idOf(person), P = typeof person === 'object' ? person : { id };
    if (car.riders.some((r) => r.id === id) || car.cg.open < 0.6 || car.state === 'moving' || car.state === 'starting' || !this.room(i, P)) return null;
    const slots = SLOTS[i], used = new Set(car.riders.flatMap((r) => r.places));
    const free = slots.map((_, k) => k).filter((k) => !used.has(k)), takes = P.takes ?? 1;
    const call = this.calls.find((c) => c.who === id && c.floor === car.floor);
    const rider = { id, person: P, kg: P.kg ?? 62, takes, cross: P.cross, to: P.to ?? call?.to ?? null, places: free.slice(0, takes), since: this.t };
    car.riders.push(rider); car.m.load(rider.kg); this.#count(car);
    if (call) { this.cancel(call); if (this.rule.asks && call.to !== null) car.inside.add(call.to); }
    car.quietFor = 0;
    this.emit('enter', { i, id, person: P, floor: car.floor, call });
    return slots[rider.places[0]];
  }
  leave(i, person) {
    const car = this.cars[i], id = idOf(person), k = car.riders.findIndex((r) => r.id === id);
    if (k < 0) return false;
    const [r] = car.riders.splice(k, 1); car.m.load(-r.kg); this.#count(car); car.quietFor = 0;
    this.emit('leave', { i, id, person: r.person, floor: car.floor });
    return true;
  }
  #count(car) { car.load = car.riders.reduce((n, r) => n + r.takes, 0); car.kg = car.riders.reduce((n, r) => n + r.kg, 0); }

  // ---- one lift, one step -------------------------------------------------------------------
  #open(car) { if (car.state === 'opening' || car.state === 'open') return; car.state = 'opening'; car.still = 0; car.quietFor = 0; car.held = 0; car.cg.want = 1; car.lagTo = 1; car.lag = SPEC[car.i].gate.lag; this.emit('gate', { i: car.i, floor: car.floor, car: true, dir: 1 }); }
  #shut(car) { car.state = 'closing'; const g = car.lg[car.floor]; g.want = 0; car.lagTo = 0; car.lag = SPEC[car.i].gate.lag; this.emit('gate', { i: car.i, floor: car.floor, car: false, dir: -1 }); }
  #follow(car) {                      // the second gate goes a moment after the first
    if (car.lag === null || car.lag === undefined || (car.lag -= STEP) > 0) return;
    car.lag = null; const landing = car.lagTo === 1;
    (landing ? car.lg[car.floor] : car.cg).want = car.lagTo;
    this.emit('gate', { i: car.i, floor: car.floor, car: !landing, dir: car.lagTo ? 1 : -1 });
  }
  #plan(car) {
    const rule = this.rule, next = rule.next(this, car);
    return next && next.floor !== car.floor ? next : car.state === 'moving' ? next : null;
  }
  #here(car) { return wanted(this.jobs(car), car.floor, this.rule.anyone ? 0 : car.dir); }
  #greet(car) {
    const f = car.floor;
    car.inside.delete(f); car.orders.delete(f);
    for (const c of [...this.calls]) {
      if (c.floor !== f) continue;
      if (!c.here && this.welcome(car.i, c) && (c.car === car.i || !this.full(car))) { c.here = true; c.car = car.i; this.emit('here', { call: c, i: car.i }); if (c.who === null) this.cancel(c); }
    }
  }
  #left(car) {                        // the gates are shut; whoever is still on the landing was not taken
    for (const c of [...this.calls]) if (c.here && c.car === car.i && c.floor === car.floor) {
      const wasFull = !this.room(car.i, c.person ?? {});
      c.here = false; c.missed++; if (!wasFull) c.ghost++;
      if (c.ghost >= 3) { this.cancel(c); continue; }
      c.skip = new Set([car.i]); c.car = null;
      this.emit('missed', { call: c, i: car.i, full: wasFull });
      if (!this.rule.hand) this.#consider(c);
    }
  }

  #car(car) {
    const sp = SPEC[car.i], { m } = car;
    car.cg.step(); for (const g of car.lg) if (g.x || g.v || g.want) g.step();
    this.#follow(car);
    if (car.wait > 0) car.wait -= STEP;
    const inWay = car.holds.size > 0 || !!this.blocked?.(car.i, car.floor);
    switch (car.state) {
      case 'idle': {
        if (car.wait > 0) break;
        if (this.#here(car)) { car.dir = this.rule.anyone ? car.dir : heading(this.jobs(car), car.floor, car.dir); this.#open(car); break; }
        const n = this.#plan(car);
        if (n) { car.guessed = null; this.#depart(car, n.floor); break; }
        car.dir = 0; car.still += STEP;
        if (this.rule.park && car.still > this.rule.parkAfter && !car.riders.length) { const f = this.rule.park(this, car); if (f !== null && f !== car.floor) { car.guessed = f; this.#depart(car, f); } else car.guessed = f; car.still = 0; }
        break;
      }
      case 'starting':
        if (car.wait > 0) break;
        // The interlock. If either gate is not home the brake does not lift, whatever anybody wants.
        if (!car.cg.shut || !car.lg[car.floor].shut) { car.state = 'idle'; break; }
        m.go(FLOOR_Y[car.target]); m.brake = 0; car.state = 'moving'; car.starts++; car.last = car.floor;
        this.emit('car:start', { i: car.i, floor: car.floor, dir: car.dir });
        break;
      case 'moving': {
        if (this.tick % 4 === car.i) {
          const n = this.#plan(car);
          if (n && n.floor !== car.target && m.ride.aim(FLOOR_Y[n.floor])) { car.target = n.floor; car.guessed = null; }
          else if (!n && car.guessed === null && car.target !== null) { let f = car.floor; for (; f >= 0 && f < FLOORS && f !== car.target; f += car.dir) if (m.ride.canStop(FLOOR_Y[f])) { if (m.ride.aim(FLOOR_Y[f])) car.target = f; break; } }
        }
        for (let f = car.last + car.dir; f >= 0 && f < FLOORS && f !== car.target && (m.y - FLOOR_Y[f]) * car.dir > 0; f += car.dir) { car.last = f; this.emit('car:pass', { i: car.i, floor: f, dir: car.dir }); }
        if (!m.landed) break;
        m.park(); car.state = 'landing'; car.wait = sp.brakeSet; car.floor = car.target; car.metres += Math.abs(FLOOR_Y[car.floor] - car.from); car.target = null;
        for (const c of this.calls) if (c.skip?.has(car.i) && c.floor !== car.floor) { c.skip.delete(car.i); if (!c.skip.size) c.skip = null; }
        this.emit('car:stop', { i: car.i, floor: car.floor });
        break;
      }
      case 'landing': {
        if (car.wait > 0) break;
        const j = this.jobs(car), came = car.dir;
        car.dir = heading(j, car.floor, came);
        if (wanted(j, car.floor, this.rule.anyone ? 0 : came) || wanted(j, car.floor, car.dir)) this.#open(car); else { car.state = 'idle'; car.still = 0; }
        break;
      }
      case 'opening': if (car.cg.open > 0.75 && car.lg[car.floor].open > 0.75) { this.#greet(car); } if (car.cg.wide && car.lg[car.floor].wide) { car.state = 'open'; car.opened++; } break;
      case 'open': {
        this.#greet(car);
        car.stood += STEP; if (car.stood > LONGEST && car.load) car.packed = true;
        car.still += STEP; car.quietFor = inWay ? 0 : car.quietFor + STEP; car.held = inWay ? car.held + STEP : 0;
        const coming = car.still < LINGER && this.calls.some((c) => c.here && c.car === car.i && c.floor === car.floor && this.room(car.i, c.person ?? {}));
        const going = car.still < LINGER && car.riders.some((r) => r.to === car.floor);
        if (!inWay && !coming && !going && car.still > STAY && car.quietFor > PAUSE) this.#shut(car);
        break;
      }
      case 'closing':
        if (inWay) { this.#open(car); break; }
        if (car.cg.shut && car.lg[car.floor].shut && car.cg.want === 0) {
          car.state = 'idle'; car.still = 0; this.emit('gate:shut', { i: car.i, floor: car.floor }); this.#left(car);
          car.dir = heading(this.jobs(car), car.floor, car.dir); if (this.rule.anyone && !car.stops.size) car.dir = 0;
        } else if (car.cg.open > 0.3 && this.calls.some((c) => !c.here && c.car === car.i && c.floor === car.floor && !c.skip && !this.full(car) && (this.rule.anyone || !c.dir || !car.dir || c.dir === car.dir))) this.#open(car);
        break;
    }
    m.step(STEP);
    if (car.state === 'moving') car.floor = nearest(m.y);
  }
  #depart(car, floor) { car.target = floor; car.from = FLOOR_Y[car.floor]; car.dir = Math.sign(floor - car.floor); car.state = 'starting'; car.wait = SPEC[car.i].brakeLift; car.packed = false; car.stood = 0; }

  step() {
    this.t += STEP; this.tick++;
    for (const c of [...this.calls]) {
      if (c.done) continue;
      if (c.ask > 0) { c.ask -= STEP; if (c.ask <= 0) { c.ask = 0; this.#consider(c); } continue; }
      if (c.here || this.rule.hand) continue;
      if (c.car === null) this.#consider(c);
      else if (this.rule.again && this.t - c.looked >= this.rule.again) this.#consider(c, true);
    }
    for (let f = 0; f < FLOORS; f++) this.demand[f] *= 1 - STEP / 240;
    for (const car of this.cars) this.#car(car);
    this.#publish();
  }
  #publish() {
    for (const car of this.cars) {
      const { m } = car;
      car.y = m.y; car.v = m.v; car.a = m.a; car.gate = car.cg.open; car.wheel = m.s; car.cw = cwBottom(SPEC[car.i], m.w - this.#cwRest(car)); car.brake += ((m.brake || 0) - car.brake) * 0.25;
      car.stops.clear(); for (const f of car.inside) car.stops.add(f); for (const f of car.orders) car.stops.add(f);
      for (const c of this.calls) if (c.car === car.i) car.stops.add(c.floor);
    }
  }
  #cwRest(car) { return (car.rest ??= car.m.w - FLOOR_Y[car.floor]); }
  /** Puts an empty lift at a floor at once, gates shut. For the start of a scene. */
  place(i, floor) {
    const car = this.cars[i], sp = SPEC[i];
    car.m = new Machine(sp, FLOOR_Y[floor]); car.cg = new Gate(sp); car.lg = car.lg.map(() => new Gate(sp)); car.rest = undefined;
    Object.assign(car, { floor, state: 'idle', dir: 0, target: null, wait: 0, still: 0, held: 0, guessed: null, lag: null, riders: [], load: 0, kg: 0 });
    car.inside.clear(); car.orders.clear(); car.holds.clear(); car.packed = false; car.stood = 0;
    for (const c of this.calls) if (c.car === i) { c.here = false; c.car = null; }
    this.#publish();
  }
  landingGate(floor, i) { return this.cars[i].lg[floor].open; }
}
const nearest = (y) => { let f = 0; for (let g = 1; g < FLOORS; g++) if (Math.abs(FLOOR_Y[g] - y) < Math.abs(FLOOR_Y[f] - y)) f = g; return f; };
