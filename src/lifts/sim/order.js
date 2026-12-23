// In what order a lift visits the floors that want it. Pure: used by the real lift and by the one imagined when predicting.
//
// jobs = { inside:Set, any:Set, up:Set, down:Set }   floors pressed inside, floors to visit whoever is there, landings wanting up or down.
import { FLOORS } from '../../layout.js';
const TOP = FLOORS - 1;

export const noJobs = (j) => !j.inside.size && !j.any.size && !j.up.size && !j.down.size;
const all = (j) => new Set([...j.inside, ...j.any, ...j.up, ...j.down]);

/** Would a lift standing at f and heading d open for somebody? */
export function wanted(j, f, d) {
  if (j.inside.has(f) || j.any.has(f)) return true;
  if (d === 0) return j.up.has(f) || j.down.has(f);
  if ((d > 0 ? j.up : j.down).has(f)) return true;
  return (d > 0 ? j.down : j.up).has(f) && ![...all(j)].some((g) => (g - f) * d > 0);
}

/** Which way a lift standing at f, that came in heading d, will go next. */
export function heading(j, f, d) {
  const floors = [...all(j)];
  if (d === 0) {
    if (j.up.has(f) && !j.down.has(f)) return 1;
    if (j.down.has(f) && !j.up.has(f)) return -1;
    if (!floors.some((g) => g !== f)) return j.up.has(f) ? 1 : 0;
    d = Math.sign(floors.filter((g) => g !== f).sort((a, b) => Math.abs(a - f) - Math.abs(b - f))[0] - f);
    return d;
  }
  if ((d > 0 ? j.up : j.down).has(f)) return d;
  if (floors.some((g) => (g - f) * d > 0)) return d;
  if ((d > 0 ? j.down : j.up).has(f) || floors.some((g) => (g - f) * d < 0)) return -d;
  return 0;
}

/**
 * The bus: carry on the way you are going, stop for everybody on that side, turn round at the last one.
 * `can(f)` says whether a moving lift could still stop there. Returns { floor, dir after it gets there, turns } or null.
 */
export function sweep(j, f, d, { can = null, ends = false } = {}) {
  if (noJobs(j)) return null;
  if (!d) d = heading(j, f, 0) || 1;
  for (let turns = 0; turns < 2; turns++, d = -d) {
    if (turns && can) { for (let g = f + -d; g >= 0 && g <= TOP; g += -d) if (can(g)) return { floor: g, dir: d, blind: true }; return null; }
    const same = d > 0 ? j.up : j.down, back = d > 0 ? j.down : j.up;
    const ahead = (g) => (g - f) * d > 0 || (can && g === f), ok = (g) => ahead(g) && (!can || can(g));
    let best = null;
    for (const g of [...j.inside, ...j.any, ...same]) if (ok(g) && (best === null || (g - best) * d < 0)) best = g;
    if (best !== null) return { floor: best, dir: d };
    if (ends) { const e = d > 0 ? TOP : 0; if (f !== e && (!can || can(e))) return { floor: e, dir: -d, blind: !back.has(e) }; continue; }
    let far = null;
    for (const g of back) if (ok(g) && (far === null || (g - far) * d > 0)) far = g;
    if (far !== null) return { floor: far, dir: -d };
  }
  return null;
}

/** Everybody's first idea: whichever is closest to where you happen to be. */
export function closest(j, f, d, { can = null, y = null, yOf = null } = {}) {
  let best = null, score = Infinity;
  for (const g of all(j)) {
    if (can ? !can(g) : g === f) continue;
    const s = (yOf ? Math.abs(yOf(g) - y) : Math.abs(g - f)) - ((g - f) * d > 0 ? 0.01 : 0);
    if (s < score) { score = s; best = g; }
  }
  return best === null ? null : { floor: best, dir: Math.sign(best - f) || d };
}
