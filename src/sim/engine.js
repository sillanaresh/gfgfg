// The lift simulation. Pure logic: no graphics, no browser. The same code runs
// the live building, the algorithm race and the tests.
import { FLOORS, LOBBY, H, CAR_X, CAPACITY, SLOTS, CAB, PANEL } from '../config.js';
import { ALGORITHMS, MANUAL } from './algorithms.js';

export const STEP = 0.05;
const VMAX = 5.4, ACC = 1.35, JERK = 2.4;
const DOOR_OPEN_T = 1.25, DOOR_CLOSE_T = 1.7;
const STOP_COST = 6.2; // seconds one stop adds to a trip

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const travelTime = (floors) => {
  const d = Math.abs(floors) * H;
  if (d < 1e-3) return 0;
  const ramp = (VMAX * VMAX) / ACC;
  return d > ramp ? d / VMAX + VMAX / ACC : 2 * Math.sqrt(d / ACC);
};

export class Sim {
  constructor({ algo = 'eta', seed = 7, startFloors = [4, 13, 7, 17] } = {}) {
    this.rand = rng(seed);
    this.time = 0;
    this.pax = [];
    this.calls = [];
    this.nextId = 1;
    this.rr = -1;
    this.demand = new Float32Array(FLOORS + 1).fill(0.2);
    this.demand[LOBBY] = 1;
    this.listeners = [];
    this.router = null; // (floor, ax, az, bx, bz) => [[x, z], ...]
    this.stats = { served: 0, waits: [], journeys: [], energy: 0, distance: 0, longest: 0, starts: 0 };
    this.cars = startFloors.map((f, i) => ({
      i, x: CAR_X[i], y: (f - 1) * H, v: 0, a: 0, pos: f, dir: 0, serve: 0,
      state: 'idle', door: 0, timer: 0, idleFor: 0, target: null, parking: false,
      stops: new Set(), pax: [], slots: new Array(CAPACITY).fill(null), lastBoard: 0, energy: 0, trips: 0,
    }));
    this.setAlgorithm(algo);
  }

  on(fn) { this.listeners.push(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data); }

  setAlgorithm(key) {
    const wasDest = this.algo?.destination;
    this.algoKey = ALGORITHMS[key] || key === 'manual' ? key : 'eta';
    this.algo = key === 'manual' ? MANUAL : ALGORITHMS[this.algoKey];
    if (wasDest !== undefined && !!wasDest !== !!this.algo.destination) {
      // Hall calls mean something different in destination mode, so press again.
      this.calls = [];
      for (const p of this.pax) if (p.phase === 'wait' || p.phase === 'gather') { p.car = null; this.registerCall(p); }
    } else for (const c of this.calls) c.car = this.algo.assign(this, c);
  }

  // ---- passengers -------------------------------------------------------
  addPax({ from, to, x = null, z = null, vip = false, person = null, isPlayer = false }) {
    const r = this.rand;
    const p = {
      id: this.nextId++, from, to, floor: from, vip, person, isPlayer,
      x: x ?? (r() < 0.5 ? -1 : 1) * (7 + r() * 2), z: z ?? 3.5 + r() * 3,
      speed: 1.25 + r() * 0.35, phase: 'walk', path: [], car: null, slot: -1,
      tSpawn: this.time, tCall: null, tBoard: null, face: 0, moving: false,
    };
    this.pax.push(p);
    if (!isPlayer) {
      const dir = this.dirOf(p);
      p.presser = !this.calls.some((c) => c.floor === from && c.dir === dir) && !this.pax.some((q) => q !== p && q.presser && q.phase === 'walk' && q.floor === from && this.dirOf(q) === dir);
      const s = p.presser ? [PANEL.x + (p.id % 2 ? 0.16 : -0.16), 0.72] : this.waitSpot(p);
      this.go(p, s[0], s[1]);
    } else p.phase = 'free';
    return p;
  }

  waitSpot(p) {
    const r = this.rand;
    const side = p.id % 2 ? 1 : -1;
    return [side * (0.9 + r() * 2.9), 2.0 + r() * 1.35];
  }

  go(p, x, z) {
    p.path = this.router && p.x !== undefined ? this.router(p.floor, p.x, p.z, x, z) : [[x, z]];
  }

  dirOf(p) { return p.to > p.floor ? 1 : -1; }

  registerCall(p) {
    if (p.tCall === null) p.tCall = this.time;
    const dir = p.wantDir ?? this.dirOf(p);
    const dest = this.algo.destination && p.to ? p.to : null;
    let call = this.calls.find((c) => c.floor === p.floor && c.dir === dir && c.dest === dest && (dest === null || c.riders < 6));
    if (!call) {
      call = { floor: p.floor, dir, dest, t: this.time, car: 0, vip: false, riders: 0 };
      call.vip = p.vip;
      this.calls.push(call);
      call.car = this.algo.assign(this, call);
      this.demand[p.floor] += 1;
      this.emit('call', call);
    } else if (p.vip && !call.vip && dest === null) {
      call.vip = true;
      call.car = this.algo.assign(this, call);
    }
    call.riders++;
    if (dest !== null) p.car = call.car;
    p.phase = 'wait';
    return call;
  }

  waitingAt(floor) { return this.pax.filter((p) => p.floor === floor && (p.phase === 'wait' || p.phase === 'gather')); }
  committed(c) { return c.pax.length + this.calls.reduce((n, k) => n + (k.car === c.i ? Math.min(k.riders, 6) : 0), 0); }
  plannedStops(c) {
    const s = new Set(c.stops);
    for (const k of this.calls) if (k.car === c.i) { s.add(k.floor); if (k.dest) s.add(k.dest); }
    return s;
  }

  // ---- predictions used by the algorithms -------------------------------
  eta(car, call) {
    const floors = new Set(car.stops);
    for (const k of this.calls) if (k !== call && k.car === car.i) floors.add(k.floor);
    let t = 0, pos = car.pos, dir = car.dir;
    if (car.state === 'open' || car.state === 'opening') t += 2.5;
    else if (car.state === 'closing') t += 1.2;
    if (dir === 0) {
      if (floors.size === 0) return t + travelTime(call.floor - pos) + (Math.abs(call.floor - pos) > 0.1 ? 1.5 : 0);
      dir = Math.sign([...floors][0] - pos) || 1;
    }
    for (let turn = 0; turn < 3; turn++) {
      const legs = [...floors].filter((f) => (f - pos) * dir > 0.01).sort((a, b) => (a - b) * dir);
      const last = legs.length ? legs[legs.length - 1] : pos;
      const ahead = (call.floor - pos) * dir >= -0.01;
      const ok = ahead && (call.dir === dir || (call.floor - last) * dir >= 0);
      let p = pos;
      for (const f of legs) {
        if (ok && (f - call.floor) * dir > -0.01) break;
        t += travelTime(f - p) + STOP_COST; p = f; floors.delete(f);
      }
      if (ok) return t + travelTime(call.floor - p);
      if (call.dir !== dir) {
        // Passengers picked up on the way will want to keep going for a bit.
        pos = p;
      } else pos = p;
      dir = -dir;
      t += 1;
    }
    return t + travelTime(call.floor - pos) + 30;
  }

  sweepEnd(car) {
    let end = car.pos;
    for (const f of car.stops) if ((f - end) * car.dir > 0) end = f;
    for (const k of this.calls) if (k.car === car.i && (k.floor - end) * car.dir > 0) end = k.floor;
    return Math.abs(end - car.pos);
  }

  // Distance along the sweep until the lift passes the call in the right direction.
  sweep(car, call, full) {
    const d = car.dir;
    if (d === 0) return Math.abs(car.pos - call.floor) + 0.5;
    const end = full ? (d > 0 ? FLOORS : 1) : car.pos + d * this.sweepEnd(car);
    const other = full ? (d > 0 ? 1 : FLOORS) : call.floor;
    if ((call.floor - car.pos) * d >= 0 && (call.dir === d || (call.floor - end) * d >= 0)) return Math.abs(call.floor - car.pos);
    const back = Math.abs(end - car.pos);
    if (call.dir === -d) return back + Math.abs(end - call.floor);
    return back + Math.abs(end - other) + Math.abs(other - call.floor);
  }

  // ---- lift control ------------------------------------------------------
  candidates(car) {
    const list = [];
    for (const f of car.stops) list.push({ f, dir: 0 });
    if (car.pax.length < CAPACITY) for (const k of this.calls) if (k.car === car.i) list.push({ f: k.floor, dir: k.dir });
    return list;
  }

  plan(car) {
    const cand = this.candidates(car);
    const brake = (car.v * car.v) / (2 * ACC) / H;
    const vd = Math.sign(car.v);
    const reach = (f) => Math.abs(car.v) < 0.02 || (f - car.pos) * vd >= brake * 0.985 - 0.002;
    if (!cand.length) {
      if (this.algo.fullSweep && car.dir !== 0 && this.calls.length) {
        const t = car.dir > 0 ? FLOORS : 1;
        if (Math.abs(t - car.pos) > 0.01) return { f: t, ghost: true };
      }
      if (Math.abs(car.v) > 0.02) {
        if (car.parking && car.target !== null && reach(car.target)) return { f: car.target, ghost: true };
        const next = vd > 0 ? Math.ceil(car.pos + brake - 0.01) : Math.floor(car.pos - brake + 0.01);
        return { f: Math.max(1, Math.min(FLOORS, next)), ghost: true };
      }
      return null;
    }
    let d = car.dir || vd;
    if (d === 0) {
      let best = cand[0];
      for (const c of cand) if (Math.abs(c.f - car.pos) < Math.abs(best.f - car.pos)) best = c;
      d = Math.sign(best.f - car.pos) || best.dir || 1;
    }
    for (let pass = 0; pass < 2; pass++) {
      let near = null, far = null;
      for (const c of cand) {
        if ((c.f - car.pos) * d < -0.001 || !reach(c.f)) continue;
        if (c.dir === 0 || c.dir === d) { if (near === null || (c.f - near) * d < 0) near = c.f; }
        else if (far === null || (c.f - far) * d > 0) far = c.f;
      }
      if (near !== null) { car.dir = d; return { f: near }; }
      if (this.algo.fullSweep && Math.abs(car.pos - (d > 0 ? FLOORS : 1)) > 0.01 && reach(d > 0 ? FLOORS : 1)) {
        const f = d > 0 ? FLOORS : 1;
        car.dir = d;
        return { f, ghost: far !== f };
      }
      if (far !== null) { car.dir = d; return { f: far }; }
      if (Math.abs(car.v) > 0.02) {
        // Everything is behind us: slow down at the next floor, then turn round.
        const next = vd > 0 ? Math.ceil(car.pos + brake - 0.01) : Math.floor(car.pos - brake + 0.01);
        return { f: Math.max(1, Math.min(FLOORS, next)), ghost: true };
      }
      d = -d;
    }
    return null;
  }

  arrive(car, floor, ghost) {
    car.y = (floor - 1) * H; car.pos = floor; car.v = 0; car.a = 0; car.target = null;
    const here = car.stops.has(floor);
    const mine = this.calls.filter((k) => k.car === car.i && k.floor === floor);
    if (!here && (!mine.length || car.pax.length >= CAPACITY)) {
      car.state = 'idle';
      car.parking = false;
      if (ghost && !this.candidates(car).length) car.dir = 0;
      return;
    }
    this.openDoors(car, floor);
  }

  openDoors(car, floor) {
    car.stops.delete(floor);
    const others = this.candidates(car).filter((c) => c.f !== floor);
    const ahead = (d) => others.some((c) => (c.f - floor) * d > 0);
    const hall = (d) => this.calls.some((k) => k.car === car.i && k.floor === floor && k.dir === d);
    const d = car.dir;
    let serve = 0;
    if (d !== 0 && (car.pax.some((p) => p.to && p.to !== floor && (p.to - floor) * d > 0) || hall(d) || ahead(d))) serve = d;
    else if (hall(-d) && d !== 0) serve = -d;
    else if (d !== 0 && ahead(-d)) serve = -d;
    else if (d === 0) serve = hall(1) ? 1 : hall(-1) ? -1 : ahead(1) ? 1 : ahead(-1) ? -1 : 0;
    // A lift with a clear direction but nobody ahead may take either queue.
    if (serve !== 0 && !hall(serve) && hall(-serve) && !ahead(serve)) serve = -serve;
    car.serve = serve; car.dir = serve;
    car.state = 'opening'; car.timer = 0; car.parking = false; car.idleFor = 0; car.lastBoard = this.time;
    car.floor = floor;
    this.clearCalls(car, floor);
    this.emit('arrive', { car, floor, dir: serve });
  }

  clearCalls(car, floor) {
    if (car.serve === 0) return;
    this.calls = this.calls.filter((k) => !(k.floor === floor && k.dir === car.serve && (this.algo.destination ? k.car === car.i : true)));
  }

  eligible(p, car, floor) {
    if (p.floor !== floor || (p.phase !== 'wait' && p.phase !== 'gather')) return false;
    if (this.algo.destination && p.car !== null && p.car !== car.i) return false;
    const dir = p.wantDir ?? this.dirOf(p);
    return car.serve === 0 || dir === car.serve;
  }

  stepDoors(car, dt) {
    const floor = car.floor;
    if (car.state === 'opening') {
      car.door = Math.min(1, car.door + dt / DOOR_OPEN_T);
      if (car.door >= 1) { car.state = 'open'; car.timer = 0; }
      if (car.door < 0.72) return;
    }
    if (car.state === 'closing') {
      const late = car.pax.length < CAPACITY && this.pax.some((p) => this.eligible(p, car, floor) && car.serve !== 0);
      if (late && car.door > 0.15) { car.state = 'opening'; this.clearCalls(car, floor); this.emit('reopen', { car, floor }); return; }
      car.door = Math.max(0, car.door - dt / DOOR_CLOSE_T);
      if (car.door <= 0) {
        car.state = 'idle';
        this.emit('closed', { car, floor });
        // Anybody left behind presses the button again.
        for (const p of this.pax) if (this.eligible(p, car, floor)) { p.phase = 'wait'; p.car = null; this.registerCall(p); }
        if (!car.stops.size && !car.pax.length && !this.calls.some((k) => k.car === car.i)) { car.dir = 0; car.serve = 0; }
      }
      return;
    }
    car.timer += dt;
    // Let people out first.
    const gap = this.time - car.lastBoard;
    let busy = false;
    for (const p of car.pax) {
      if (p.to === floor && p.phase === 'ride') {
        busy = true;
        if (gap > 0.42) { this.alight(p, car); car.lastBoard = this.time; }
        return;
      }
    }
    for (const p of this.pax) if (p.leaving === car.i) { busy = true; if (p.z < 0.5) return; }
    // Then let people in.
    for (const p of this.pax) if (p.phase === 'board' && p.car === car.i) busy = true;
    if (car.slots.includes(null) && (car.serve !== 0 || this.pax.some((p) => this.eligible(p, car, floor)))) {
      let next = null, bd = Infinity;
      for (const p of this.pax) if (this.eligible(p, car, floor)) {
        const d = Math.hypot(p.x - car.x, p.z) - (p.isPlayer ? 50 : 0);
        if (d < bd) { bd = d; next = p; }
      }
      if (next) {
        busy = true;
        if (car.serve === 0) { car.serve = car.dir = next.wantDir ?? this.dirOf(next); this.clearCalls(car, floor); }
        if (this.time - car.lastBoard > 0.5) { this.board(next, car); car.lastBoard = this.time; }
      }
    }
    if (busy) car.timer = Math.min(car.timer, 1.1);
    if (car.state === 'open' && !busy && car.timer > 2.4) { car.state = 'closing'; this.emit('closing', { car, floor }); }
  }

  board(p, car) {
    const order = p.isPlayer ? [5, 2, 3, 4, 0, 1, 6, 7] : [2, 0, 1, 3, 4, 5, 6, 7];
    const slot = order.find((s) => car.slots[s] === null);
    if (slot === undefined) return;
    car.slots[slot] = p;
    p.slot = slot; p.car = car.i; p.phase = 'board';
    const s = SLOTS[slot];
    p.path = [[car.x + (p.id % 3 - 1) * 0.12, 0.85], [car.x, -0.45], [car.x + s[0], CAB.z + s[1]]];
  }

  alight(p, car) {
    p.phase = 'alight'; p.leaving = car.i;
    car.pax.splice(car.pax.indexOf(p), 1);
    car.slots[p.slot] = null; p.slot = -1;
    p.floor = car.floor; p.x = Math.max(car.x - 0.8, Math.min(car.x + 0.8, p.x));
    p.path = [[car.x, -0.35], [car.x + (p.id % 3 - 1) * 0.25, 1.35]];
    if (p.isPlayer) this.emit('playerLeaving', { p, car });
  }

  stepPax(p, dt) {
    if (p.phase === 'ride') { p.moving = false; return; }
    if (p.hold > 0) { p.hold -= dt; p.moving = false; return; }
    p.moving = p.path.length > 0;
    if (p.moving) {
      let left = p.speed * (p.phase === 'board' || p.phase === 'alight' ? 1.12 : 1) * dt;
      while (left > 0 && p.path.length) {
        const [tx, tz] = p.path[0];
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        if (d > 1e-4) p.face = Math.atan2(dx, dz);
        if (d <= left) { p.x = tx; p.z = tz; left -= d; p.path.shift(); }
        else { p.x += (dx / d) * left; p.z += (dz / d) * left; left = 0; }
      }
      // Call the lift just before reaching the spot, like a person with their arm out.
      if (p.phase === 'walk' && !p.isPlayer && !p.presser && p.path.length <= 1) {
        const e = p.path[0];
        if (!e || Math.hypot(e[0] - p.x, e[1] - p.z) < 1.4) this.registerCall(p);
      }
    }
    if (p.path.length) return;
    if (p.phase === 'walk' && p.presser) {
      // Press, pause, then step back to wait.
      this.registerCall(p); p.presser = false; p.hold = 0.75; p.face = Math.PI;
      const s = this.waitSpot(p); this.go(p, s[0], s[1]);
      this.emit('press', p);
    } else if (p.phase === 'board') {
      const car = this.cars[p.car];
      p.phase = 'ride'; p.tBoard = this.time; p.face = 0; p.wantDir = undefined;
      car.pax.push(p); car.trips++;
      if (p.to) car.stops.add(p.to);
      const wait = p.tBoard - (p.tCall ?? p.tBoard);
      if (!p.isPlayer) {
        this.stats.waits.push(wait);
        this.stats.longest = Math.max(this.stats.longest, wait);
        if (this.live && this.stats.waits.length > 240) this.stats.waits.shift();
      } else this.emit('playerIn', { p, car, wait });
    } else if (p.phase === 'alight') {
      p.leaving = null; p.car = null;
      if (p.isPlayer) { p.phase = 'free'; p.to = null; p.tCall = null; this.emit('playerOut', { p, floor: p.floor }); return; }
      p.phase = 'done';
      this.stats.served++;
      this.stats.journeys.push(this.time - p.tCall);
      if (this.live && this.stats.journeys.length > 240) this.stats.journeys.shift();
      this.emit('done', p);
    } else if (p.phase === 'toPanel') {
      p.phase = 'atPanel'; p.face = Math.PI;
      this.emit('playerAtPanel', p);
    } else if (p.phase === 'wait') p.face = Math.PI;
  }

  stepCar(car, dt) {
    if (car.state === 'opening' || car.state === 'open' || car.state === 'closing') { this.stepDoors(car, dt); return; }
    const plan = this.plan(car);
    if (!plan) {
      car.state = 'idle'; car.dir = 0; car.serve = 0; car.idleFor += dt;
      if (this.algo.park && car.idleFor > 5 && !car.pax.length) {
        const f = this.algo.park(this, car);
        if (f && Math.abs(f - car.pos) > 0.5) { car.target = f; car.parking = true; car.idleFor = 0; }
        else car.idleFor = 0;
      }
      if (!car.parking) return;
    } else {
      car.idleFor = 0;
      if (!plan.ghost) car.parking = false;
      car.target = plan.f; car.ghost = !!plan.ghost;
    }
    const goal = (car.target - 1) * H, dist = goal - car.y;
    if (Math.abs(dist) < 0.006 && Math.abs(car.v) < 0.06) {
      const f = car.target, was = car.state === 'moving';
      this.arrive(car, f, car.ghost || car.parking);
      if (was) this.emit('stopped', { car, floor: f });
      return;
    }
    if (car.state !== 'moving') { car.state = 'moving'; this.stats.starts++; this.emit('start', { car }); }
    // Speed we may have here and still stop in time, easing off for the last bit.
    const d = Math.abs(dist), k = 2.3, e = ACC / (k * k);
    let want = d < e ? k * d : Math.sqrt(2 * ACC * (d - e / 2));
    want = Math.pow(Math.pow(VMAX, -8) + Math.pow(Math.max(want, 1e-3), -8), -1 / 8) * Math.sign(dist);
    let acc = (want - car.v) / dt;
    if (car.v * dist >= 0 && Math.abs(want) > Math.abs(car.v)) {
      acc = Math.sign(acc) * Math.min(Math.abs(acc), ACC);
      const da = acc - car.a;
      if (Math.abs(da) > JERK * dt) acc = car.a + Math.sign(da) * JERK * dt;
      if (car.a * acc < 0) acc = 0;
    } else acc = Math.sign(acc) * Math.min(Math.abs(acc), ACC * 1.7);
    car.a = acc;
    car.v += acc * dt;
    if (Math.abs(car.v) > Math.abs(want) && car.v * want > 0) car.v = want;
    const dy = car.v * dt;
    car.y += dy; car.pos = car.y / H + 1;
    this.stats.distance += Math.abs(dy);
    // Counterweight balances a 45% load, so light lifts cost energy going down.
    const load = car.pax.length * 75, total = 2700 + load;
    const watts = (load - 270) * 9.81 * car.v + total * 0.35 * Math.abs(car.v) + total * car.v * acc;
    const joules = (watts > 0 ? watts / 0.82 : watts * 0.5) * dt;
    this.stats.energy += joules; car.energy += joules;
  }

  step(dt = STEP) {
    this.time += dt;
    for (const car of this.cars) this.stepCar(car, dt);
    for (const p of this.pax) this.stepPax(p, dt);
    if (this.tick === undefined) this.tick = 0;
    if (++this.tick % 20 === 0) {
      if (this.algo.reassign) for (const k of this.calls) {
        const now = this.cars[k.car];
        const next = this.algo.assign(this, k);
        if (next !== k.car && this.eta(this.cars[next], k) + 2.5 < this.eta(now, k)) k.car = next;
      }
      for (let f = 1; f <= FLOORS; f++) this.demand[f] *= 0.9985;
      // Step towards the lift that is about to arrive.
      for (const car of this.cars) {
        const f = car.state === 'opening' ? car.floor : null;
        if (f === null) continue;
        let n = 0;
        for (const p of this.pax) if (p.phase === 'wait' && this.eligible(p, car, f) && !p.path.length) {
          p.phase = 'gather'; n++;
          p.path = [[car.x + ((n % 3) - 1) * 0.55, 1.15 + Math.floor(n / 3) * 0.55]];
        }
      }
    }
    if (this.tick % 40 === 0) this.pax = this.pax.filter((p) => p.phase !== 'done');
  }

  // ---- the player ---------------------------------------------------------
  playerToPanel(p) {
    if (p.phase !== 'free') return false;
    p.phase = 'toPanel';
    this.go(p, PANEL.x, PANEL.z);
    if (!p.path.length) p.path = [[PANEL.x, PANEL.z]];
    return true;
  }
  playerCall(p, { dir = null, dest = null }) {
    p.tCall = null; p.to = dest; p.wantDir = dir ?? (dest > p.floor ? 1 : -1);
    const call = this.registerCall(p);
    p.path = [[call.dest ? this.cars[call.car].x * 0.8 : 0.0, 2.1]];
    return call;
  }
  // Send a lift somewhere by hand.
  send(i, floor) {
    const car = this.cars[i];
    let any = false;
    for (const k of this.calls) if (k.floor === floor) { k.car = i; any = true; }
    if (!any && !car.stops.size && !car.pax.length && !this.calls.some((k) => k.car === i)) { car.target = floor; car.parking = true; car.idleFor = 0; }
    return any;
  }
  playerDest(p, floor) {
    const car = this.cars[p.car];
    if (p.phase !== 'ride' || floor === p.to) return;
    if (p.to && !car.pax.some((q) => q !== p && q.to === p.to)) car.stops.delete(p.to);
    p.to = floor;
    const here = Math.round(car.pos);
    if (floor === here && car.state !== 'moving') { if (car.state === 'idle' || car.state === 'closing') this.openDoors(car, floor); return; }
    car.stops.add(floor);
  }

  summary() {
    const s = this.stats, avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const sorted = [...s.waits].sort((a, b) => a - b);
    return {
      served: s.served, wait: avg(s.waits), journey: avg(s.journeys), longest: s.longest,
      p90: sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 0,
      kwh: s.energy / 3.6e6, km: s.distance / 1000, starts: s.starts,
    };
  }
}
