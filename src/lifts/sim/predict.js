// "Count the road, count the stops, count the gates, count who is slow."
// Runs one lift forward in the head, with the same distances, speeds, gates and people as the real one.
import { FLOOR_Y, FLOORS } from '../../layout.js';
import { SPEC } from './spec.js';
import { travelTime, timeLeft } from './ride.js';
import { gateTimes } from './gate.js';
import { sweep, heading, wanted } from './order.js';

export const CROSS = 1.1;            // an ordinary person through a gate
export const PAUSE = 0.7;            // how long a gate waits after the last foot
const AWAY = 30;                     // to go off full, let them out, and come back
const UP = 3;                        // nobody has said where they are going: down usually means the street, up means about three floors
const copy = (j) => ({ inside: new Set(j.inside), any: new Set(j.any), up: new Set(j.up), down: new Set(j.down) });
const isSlow = (p) => (p?.cross ?? CROSS) > 2.4;

/** → { t, parts:{road,stops,gates,slow,full}, turns, floors, path } for `call`, if `car` were asked to take it. */
export function forecast(bank, car, call, { ends = false } = {}) {
  const sp = SPEC[car.i], gt = gateTimes(sp), limp = car.m.limp;
  const parts = { road: 0, stops: 0, gates: 0, slow: 0, full: 0 }, path = [];
  const j = copy(bank.jobs(car, { but: call, evenFull: true }));
  (call.dir > 0 ? j.up : call.dir < 0 ? j.down : j.any).add(call.floor);
  const mine = bank.calls.filter((c) => c !== call && c.car === car.i && !c.here);
  let riders = [...car.riders], dir = car.dir, at = car.floor, floors = 0, turns = 0;
  const load = () => riders.reduce((n, r) => n + (r.takes ?? 1), 0);
  const people = (list) => { for (const p of list) { const c = p.cross ?? CROSS; if (isSlow(p)) { parts.slow += c - CROSS; parts.stops += CROSS; } else parts.stops += c; } };
  const calling = (f, d) => mine.filter((c) => c.floor === f && (!d || !c.dir || c.dir === d));
  const finish = () => {
    // People already promised this lift from the same landing get in first. If that fills her, she has to go away and come back.
    const first = mine.filter((c) => c.floor === call.floor && (!c.dir || !call.dir || c.dir === call.dir) && c.id < (call.id ?? Infinity)).reduce((n, c) => n + (c.person?.takes ?? 1), 0);
    if (load() + first >= sp.holds) parts.full += AWAY;
    const t = parts.road + parts.stops + parts.gates + parts.slow + parts.full;
    return { t, parts, turns, floors, path };
  };
  const mineHere = (f, d) => f === call.floor && (!call.dir || !d || d === call.dir || heading(j, f, d) === call.dir);
  const serve = (f) => {
    const off = riders.filter((r) => r.to === f), on = calling(f, dir);
    riders = riders.filter((r) => r.to !== f);
    people(off); people(on.map((c) => c.person ?? {}));
    for (const c of on) { mine.splice(mine.indexOf(c), 1); riders.push({ ...(c.person ?? {}), to: bank.rule.asks ? c.to : c.dir < 0 ? 0 : undefined, takes: c.person?.takes ?? 1 }); const to = bank.rule.asks && c.to != null ? c.to : c.dir < 0 && f > 0 ? 0 : c.dir > 0 ? Math.min(FLOORS - 1, f + UP) : null; if (to !== null) j.inside.add(to); }
    parts.stops += PAUSE;
    j.inside.delete(f); j.any.delete(f); if (dir >= 0) j.up.delete(f); if (dir <= 0) j.down.delete(f);
  };

  if (car.state === 'moving' || car.state === 'starting') {
    const can = car.state === 'moving' ? (g) => car.m.ride.canStop(FLOOR_Y[g]) : null;
    const n = sweep(j, at, dir, { can, ends }) ?? { floor: car.target, dir };
    if (car.state === 'moving') parts.road += timeLeft(car.m.ride, FLOOR_Y[n.floor]) + sp.brakeSet;
    else parts.road += car.wait + travelTime(sp, FLOOR_Y[at], FLOOR_Y[n.floor], limp) + sp.brakeSet;
    floors += Math.abs(n.floor - at); if (n.dir && dir && n.dir !== dir) turns++;
    at = n.floor; dir = n.dir; path.push(at);
  } else if (car.state !== 'idle') {
    // Standing with a gate open. If somebody is holding it, the longer it has been, the longer it is likely to be.
    const g = car.cg.open;
    if (car.state !== 'closing') {
      if (mineHere(at, dir)) { parts.gates += gt.open * (1 - g); return finish(); }
      if (car.state === 'opening') parts.gates += gt.open * (1 - g);
      const stuck = car.held > 6 ? car.held * 0.8 : 0;
      const still = riders.filter((r) => r.to === at), on = bank.calls.filter((c) => c.car === car.i && c.here);
      riders = riders.filter((r) => r.to !== at); people(still); people(on.map((c) => c.person ?? {}));
      riders.push(...on.map((c) => ({ ...(c.person ?? {}), to: undefined })));
      parts.stops += PAUSE; if (stuck) parts.slow += stuck;
      parts.gates += gt.shut;
    } else { if (mineHere(at, dir) && g > 0.15) { parts.gates += gt.open * (1 - g); return finish(); } parts.gates += gt.shut * g; }
    j.inside.delete(at); j.any.delete(at);
  } else if (mineHere(at, dir)) { parts.gates += gt.open; return finish(); }
  else if (car.wait > 0) parts.road += car.wait;

  for (let n = 0; n < 24; n++) {
    if (path.length) {
      if (mineHere(at, dir)) { parts.gates += gt.open; return finish(); }
      if (wanted(j, at, dir)) { parts.gates += gt.open + gt.shut; serve(at); }
      dir = heading(j, at, dir);
    }
    const s = sweep(j, at, dir, { ends });
    if (!s) break;
    parts.road += sp.brakeLift + travelTime(sp, FLOOR_Y[at], FLOOR_Y[s.floor], limp) + sp.brakeSet;
    floors += Math.abs(s.floor - at);
    if (dir && Math.sign(s.floor - at) !== dir) turns++;
    if (s.dir && s.dir !== Math.sign(s.floor - at) && s.floor !== call.floor) turns++;
    at = s.floor; dir = s.dir || Math.sign(s.floor - at); path.push(at);
  }
  return finish();
}

/** Whole seconds that add up to the whole, so the sum in pencil is a true sum. */
export function sum(parts) {
  const total = Math.round(Object.values(parts).reduce((n, v) => n + v, 0));
  const rows = Object.entries(parts).map(([what, v]) => ({ what, value: Math.floor(v), left: v - Math.floor(v) }));
  let short = total - rows.reduce((n, r) => n + r.value, 0);
  for (const r of [...rows].sort((a, b) => b.left - a.left)) if (short > 0) { r.value++; short--; }
  const list = rows.filter((r) => r.value > 0).map(({ what, value }) => ({ what, value }));
  return { total, parts: list, note: list.length > 1 ? `${list.map((r) => r.value).join(' + ')} = ${total}` : `${total}` };
}
