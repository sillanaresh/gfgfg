// Kittu. The same body as everybody else, with somebody else deciding where to go.
import { go, script, seconds } from './sim/tasks.js';
import { lift } from './sim/lift.js';
import { clearLine } from './sim/tasks.js';
import { onStairs } from './sim/space.js';

export function makePlayer(ctx, sim, b) {
  const w = b.w, held = { x: 0, z: 0 }; let driving = false, keys = new Set(), rideTo = null;
  const typing = () => /input|textarea|select/i.test(document.activeElement?.tagName ?? '');
  if (typeof addEventListener === 'function') {
    const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const tell = () => { let x = 0, z = 0; for (const k of keys) { x += DIR[k][0]; z += DIR[k][1]; } steer(x, z); };
    addEventListener('keydown', (e) => { if (DIR[e.key] && !typing() && !e.metaKey && !e.ctrlKey && api.keys) { e.preventDefault(); if (!keys.has(e.key)) { keys.add(e.key); tell(); } } });
    addEventListener('keyup', (e) => { if (keys.delete(e.key)) tell(); });
    addEventListener('blur', () => { if (keys.size) { keys.clear(); steer(0, 0); } });
  }
  /** A held direction, screen-wise: x to the right, z towards the sea. Zero lets go. */
  function steer(x, z) {
    const L = Math.hypot(x, z); held.x = L ? x / L : 0; held.z = L ? z / L : 0;
    if (L && !driving && !w.busy && w.space.kind === 'floor' && !w.ride) { driving = true; script(sim, b, drive()); }
  }
  /** Walks as long as a key is down. Corners are cut for you: if the way is blocked the nearest open direction is taken. */
  function* drive() {
    w.driven = true; w.top = w.pace.hurry; let vx = 0, vz = 0;
    try {
      for (let idle = 0; idle < 0.25; ) {
        if (!held.x && !held.z) { idle += 1 / 60; w.wish = { x: 0, z: 0 }; yield; continue; } idle = 0;
        const a0 = Math.atan2(held.x, held.z), v = onStairs(b.floor, w.x, w.z) ? w.pace.walk * 0.7 : w.pace.hurry; let best = null;
        for (const d of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15]) { const a = a0 + d, x = Math.sin(a), z = Math.cos(a); if (clearLine(w, w.x + x * 0.3, w.z + z * 0.3)) { best = { x, z, k: Math.cos(d) }; break; } }
        vx = best ? best.x * v * (0.4 + 0.6 * best.k) : 0; vz = best ? best.z * v * (0.4 + 0.6 * best.k) : 0; w.wish = { x: vx, z: vz };
        yield;
      }
    } finally { driving = false; w.driven = false; w.wish = null; w.anchor = { x: w.x, z: w.z }; }
  }
  const run = (gen) => new Promise((done) => script(sim, b, (function* () { let ok = false; try { ok = (yield* gen()) !== false; } finally { done(ok); } })()));
  const api = {
    keys: true, steer,
    /** Kittu goes to (x, z) on a floor. One floor away is a flight of stairs; further is a lift, rung for like anybody else. */
    walkTo(floor, x, z, { by = null } = {}) {
      floor = floor ?? b.floor; const spot = sim.freeSpot(floor, x, z, w.r, { but: b, within: 3 }) ?? { x, z };
      return run(function* () {
        const far = Math.abs(floor - b.floor);
        if (floor !== b.floor && (by === 'lift' || (by !== 'stairs' && far > 1))) if (!(yield* lift(sim, b, floor))) if (b.floor !== floor && w.ride) return false;
        return yield* go(sim, b, { floor, ...spot });
      });
    },
    /** Kittu presses the nearest bell and waits. With a floor, gets in when it comes and rides there. */
    ringHere(dir = b.floor === 7 ? -1 : 1, to = null) { return run(function* () { return yield* lift(sim, b, to ?? Math.max(0, Math.min(7, b.floor + dir)), { ringOnly: to === null }); }); },
    /** Kittu gets into lift i if it is standing open, or calls it by riding: choose a floor with `choose`. */
    ride(floor) { return run(function* () { return yield* lift(sim, b, floor); }); },
    choose(floor) { return w.ride ? run(function* () { return yield* lift(sim, b, floor); }) : api.ride(floor); },
    getOut() { return run(function* () { yield* lift(sim, b, null, { out: true }); yield* seconds(sim, 0.1); return true; }); },
  };
  return { api, step() {} };
}
