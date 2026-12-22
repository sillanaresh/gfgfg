// The residents: where they are, when they travel, and what they do meanwhile.
// The simulation moves them between floors, this file gives them a life there.
import { FLOORS, LOBBY, floorY, CAB } from '../config.js';
import { rng } from '../sim/engine.js';
import { PATTERNS, patternForHour, pick } from '../sim/traffic.js';
import { NPC_TYPES } from '../world/people.js';

const TAU = Math.PI * 2;
// People who work here and stay put: floor -> [spot number, who].
const STAFF = { 1: [[0, 'bellhop']], 2: [[0, 'casual'], [2, 'casual']], 4: [[0, 'chef'], [8, 'waiter']], 10: [[11, 'bellhop']], 11: [[0, 'suit']], 18: [[7, 'waiter']], 19: [[2, 'student'], [5, 'casual']], 20: [[2, 'waiter']] };
const EXIT = [-10.4, 5.6]; // the revolving door on the ground floor
const SEATED = new Set(['sit', 'read', 'type', 'lie', 'swim', 'skate']);

export class Life {
  constructor({ sim, tower, cast, scene, count = 60, seed = 5 }) {
    Object.assign(this, { sim, tower, cast, scene });
    this.r = rng(seed);
    this.people = [];
    this.traffic = 'auto';
    this.rate = 1;
    this.next = 4;
    this.time = 0;
    this.taken = tower.floors.map((f) => (f ? new Array(f.spots.length).fill(null) : null));
    sim.router = (f, ax, az, bx, bz) => tower.floors[f].nav.route(ax, az, bx, bz);
    sim.on((type, d) => { if (type === 'done') this.onArrive(d); });
    this.count = count;
  }

  // Adds people one at a time so the loading bar can keep moving.
  *populate() {
    for (const f of Object.keys(STAFF)) for (const [i, type] of STAFF[f]) { this.add(type, +f, i, true); yield this.people.length; }
    for (let n = this.people.length; n < this.count; n++) {
      const type = n % 21 === 9 ? 'vip' : NPC_TYPES[n % NPC_TYPES.length];
      let f = 1 + Math.floor(this.r() * FLOORS);
      if (n % 6 === 0) f = LOBBY;
      for (let k = 0; k < 30 && this.freeSpot(f) < 0; k++) f = 1 + Math.floor(this.r() * FLOORS);
      this.add(type, f, this.freeSpot(f));
      yield n;
    }
  }

  add(type, floor, spot, staff = false) {
    const person = this.cast.person(type, this.people.length + 11);
    this.scene.add(person.mesh);
    const o = { person, type, vip: type === 'vip', staff, floor, x: 0, z: 0, px: 0, pz: 0, y: 0, ox: 0, oz: 0, rot: 0, pose: 'stand', spot: -1, state: 'stay', until: 0, path: [], speed: 1.15 + this.r() * 0.35, pax: null, k: this.r() * 10, shown: false, moved: 0 };
    this.people.push(o);
    this.settle(o, spot);
    o.until = staff ? Infinity : this.time + 10 + this.r() * 80;
    return o;
  }

  freeSpot(f) {
    const free = [];
    this.taken[f].forEach((t, i) => { if (!t && !(STAFF[f] ?? []).some((s) => s[0] === i)) free.push(i); });
    return free.length ? free[Math.floor(this.r() * free.length)] : -1;
  }

  settle(o, i) {
    const s = this.tower.floors[o.floor].spots[i];
    o.state = 'stay';
    if (s) { this.taken[o.floor][i] = o; o.spot = i; [o.x, o.z, o.rot, o.pose] = s; o.y = s[4] ?? 0; }
    else { o.spot = -1; o.rot = this.r() * TAU; o.pose = ['stand', 'phone', 'look'][Math.floor(this.r() * 3)]; o.y = 0; }
    o.px = o.x; o.pz = o.z;
    o.home = [o.x, o.z];
    o.until = this.time + 25 + this.r() * 90;
  }

  leave(o) { if (o.spot >= 0) { this.taken[o.floor][o.spot] = null; o.spot = -1; } o.y = 0; o.pose = 'stand'; }

  strollTo(o, i) {
    const f = this.tower.floors[o.floor], s = f.spots[i];
    this.leave(o);
    let x, z;
    if (s) { this.taken[o.floor][i] = o; [x, z] = s; } else { for (let k = 0; k < 20; k++) { x = -9 + this.r() * 18; z = 2.6 + this.r() * 5.5; if (f.nav.clear(x, z, x, z)) break; } }
    o.goal = i; o.state = 'stroll'; o.path = f.nav.route(o.x, o.z, x, z);
  }

  onArrive(pax) {
    const o = pax.owner;
    if (!o) return;
    o.pax = null; o.floor = pax.floor; o.x = o.px = pax.x; o.z = o.pz = pax.z; o.state = 'stay';
    if (o.floor === 1 && this.r() < 0.55) { o.state = 'stroll'; o.goal = 'exit'; o.path = this.tower.floors[1].nav.route(o.x, o.z, ...EXIT); return; }
    this.strollTo(o, this.freeSpot(o.floor));
  }

  // Sends somebody on a journey that suits the time of day.
  trip(pattern) {
    const p = PATTERNS[pattern];
    const able = this.people.filter((o) => !o.staff && (o.state === 'stay' || o.state === 'away'));
    if (!able.length) return;
    let from = 0, who = null;
    for (let k = 0; k < 8 && !who; k++) { from = pick(p.from, this.r()); const c = able.filter((o) => (o.state === 'away' ? 1 : o.floor) === from); if (c.length) who = c[Math.floor(this.r() * c.length)]; }
    who ??= able[Math.floor(this.r() * able.length)];
    if (who.state === 'away') { who.floor = 1; [who.x, who.z] = EXIT; who.px = who.x; who.pz = who.z; }
    let to = who.floor;
    for (let k = 0; k < 20 && to === who.floor; k++) to = pick(p.to, this.r());
    if (to === who.floor) to = who.floor === LOBBY ? 1 : LOBBY;
    this.leave(who);
    who.state = 'trip';
    who.pax = this.sim.addPax({ from: who.floor, to, x: who.x, z: who.z, vip: who.vip, person: who.person });
    who.pax.owner = who; who.pax.px = who.x; who.pax.pz = who.z; who.pax.speed = who.speed;
  }

  // One simulation step's worth of living.
  step(dt, hour) {
    this.time += dt;
    this.pattern = this.traffic === 'auto' ? patternForHour(hour) : this.traffic;
    this.next -= dt * this.rate;
    if (this.next <= 0) { this.trip(this.pattern); this.next = -Math.log(1 - this.r() * 0.999) / PATTERNS[this.pattern].rate; }
    for (const o of this.people) {
      o.px = o.x; o.pz = o.z;
      if (o.state === 'stroll') {
        let left = o.speed * dt;
        while (left > 0 && o.path.length) {
          const [tx, tz] = o.path[0], dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
          if (d > 1e-4) o.rot = Math.atan2(dx, dz);
          if (d <= left) { o.x = tx; o.z = tz; left -= d; o.path.shift(); } else { o.x += (dx / d) * left; o.z += (dz / d) * left; left = 0; }
        }
        if (!o.path.length) { if (o.goal === 'exit') { o.state = 'away'; o.until = this.time + 20 + this.r() * 40; } else this.settle(o, o.goal); }
      } else if (o.state === 'stay' && this.time > o.until && !o.staff) {
        // Every so often people simply move to another seat.
        const i = this.freeSpot(o.floor);
        if (i >= 0 && this.r() < 0.5) this.strollTo(o, i); else o.until = this.time + 20 + this.r() * 60;
      } else if (o.state === 'away' && this.time > o.until) {
        o.floor = 1; [o.x, o.z] = EXIT; o.px = o.x; o.pz = o.z; this.strollTo(o, this.freeSpot(1));
      } else if (o.state === 'stay' && o.pose === 'skate') {
        const a = this.time * 0.42 * (0.8 + o.speed * 0.25) + o.k * 2.1, rx = 3.5 - (o.k % 1.1), rz = 1.55 - (o.k % 0.5);
        o.x = Math.cos(a) * rx; o.z = 6.4 + Math.sin(a) * rz; o.rot = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz);
      } else if (o.state === 'stay' && o.pose === 'swim') {
        const a = this.time * 0.2 + o.k; o.x = Math.sin(a) * 4.4; o.z = o.home[1]; o.rot = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  }

  // Moves the figures. `seen(floor)` says whether a floor is on camera, `cabs` whether lifts are.
  render(dt, alpha, { seen, cabs, player, near }) {
    const list = [], sim = this.sim;
    for (const o of this.people) {
      const m = o.person.mesh, p = o.pax;
      const inCab = p && (p.phase === 'ride' || (p.z < -0.3 && (p.phase === 'board' || p.phase === 'alight')));
      const floor = p ? p.floor : o.floor;
      let vis = o.state !== 'away' && (inCab ? cabs(p) : seen(floor));
      if (m.visible !== vis) { m.visible = vis; if (vis) { o.person.fresh = true; o.lx = undefined; } }
      if (!vis) continue;
      let x, z, y, rot, act, walking;
      if (p) {
        x = p.px + (p.x - p.px) * alpha; z = p.pz + (p.z - p.pz) * alpha; rot = p.face; walking = p.moving;
        y = p.phase === 'ride' ? sim.cars[p.car].ry : floorY(p.floor);
        act = p.hold > 0 ? 'press' : p.phase === 'wait' && sim.time - (p.tCall ?? sim.time) > 14 ? (o.k % 2 < 1 ? 'phone' : 'look') : p.phase === 'ride' && o.k % 3 < 1 ? 'phone' : 'stand';
      } else {
        x = o.px + (o.x - o.px) * alpha; z = o.pz + (o.z - o.pz) * alpha; rot = o.rot; walking = o.state === 'stroll'; y = floorY(o.floor) + (o.state === 'stay' ? o.y : 0); act = o.pose;
      }
      list.push({ o, x, z, y, rot, act, walking, floor, fixed: inCab || (!walking && SEATED.has(act)) });
    }
    if (player) list.push(player);
    // Personal space. Nobody walks through anybody.
    if (near) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.floor !== b.floor || (a.fixed && b.fixed)) continue;
      const ax = a.x + a.o.ox, az = a.z + a.o.oz, bx = b.x + b.o.ox, bz = b.z + b.o.oz;
      let dx = bx - ax, dz = bz - az; const d = Math.hypot(dx, dz), want = 0.56;
      if (d >= want) continue;
      if (d < 0.01) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
      const push = (want - d) * Math.min(1, dt * 7), k = a.fixed || b.fixed ? 1 : 0.5;
      if (!a.fixed) { a.o.ox -= dx * push * k; a.o.oz -= dz * push * k; }
      if (!b.fixed) { b.o.ox += dx * push * k; b.o.oz += dz * push * k; }
    }
    for (const q of list) {
      const { o } = q, relax = Math.exp(-dt * (q.fixed ? 8 : 1.1)); o.ox *= relax; o.oz *= relax;
      const x = q.x + o.ox, z = Math.max(q.fixed ? -9 : q.z < 0.4 ? -9 : 0.35, q.z + o.oz), m = o.person.mesh;
      const moved = o.lx === undefined ? 0 : Math.min(0.4, Math.hypot(x - o.lx, z - o.lz));
      o.lx = x; o.lz = z;
      m.position.set(x, q.y, z);
      if (o.person.fresh) { o.person.face = q.rot; m.rotation.y = q.rot; } else o.person.turn(q.rot, dt, q.walking ? 9 : 5);
      // Look at whoever is close by.
      let look = null;
      if (near && player && o !== player.o && !q.walking && q.floor === player.floor && !['read', 'type', 'swim', 'lie', 'skate', 'dance', 'play', 'work', 'phone', 'press'].includes(q.act)) {
        const dx = player.x - x, dz = player.z - z, d = Math.hypot(dx, dz);
        if (d < 2.8) { let a = Math.atan2(dx, dz) - o.person.face; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.5) look = [a, 0]; }
      }
      o.person.update(dt, q.walking || moved > 0.004 ? moved : 0, q.act, { look: q.look ?? look });
      if (q.walking && moved > 0.001 && near) this.onStep?.(q, dt);
    }
    this.shown = list;
  }
}
