// The same crowd, run through several pages of the notebook.
import { Day } from './riders.js';
import { makeTrips, PATTERNS } from './trips.js';

/** One rule over a few versions of the same kind of day. */
export function trial(rule, pattern, { seconds = 90, seed = 1, days = 4 } = {}) {
  const runs = Array.from({ length: days }, (_, d) => new Day({ rule, trips: makeTrips(pattern, { seconds, seed: seed + d }), seed: seed + d, habits: PATTERNS[pattern]?.from }).run());
  const waits = runs.flatMap((r) => r.waits).sort((a, b) => a - b), mean = (k) => runs.reduce((n, r) => n + r[k], 0) / days;
  return { rule, pattern, total: runs.reduce((n, r) => n + r.total, 0), served: waits.length, average: waits.reduce((a, b) => a + b, 0) / (waits.length || 1), longest: waits.at(-1) ?? 0, median: waits[waits.length >> 1] ?? 0, ride: mean('ride'), door: mean('door'), metres: mean('metres'), stops: mean('stops'), kwh: mean('kwh'), waits };
}
