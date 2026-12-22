// Who wants to go where, depending on the time of day.
import { FLOORS, LOBBY } from '../config.js';
import { rng, Sim, STEP } from './engine.js';

const base = () => new Array(FLOORS + 1).fill(1).map((v, i) => (i === 0 ? 0 : v));
const boost = (pairs, b = base()) => { for (const [f, w] of pairs) b[f] = w; return b; };

export const PATTERNS = {
  calm: { name: 'Quiet', rate: 0.075, from: base(), to: base() },
  morning: { name: 'Morning rush', rate: 0.19, from: boost([[1, 26], [LOBBY, 16], [14, 6]]), to: boost([[11, 7], [2, 3], [19, 3], [1, 0.4], [LOBBY, 0.6]]) },
  lunch: { name: 'Lunch', rate: 0.17, from: boost([[11, 6], [4, 6], [12, 2], [LOBBY, 4]]), to: boost([[4, 16], [LOBBY, 6], [20, 5], [7, 3], [11, 4]]) },
  evening: { name: 'Home time', rate: 0.19, from: boost([[11, 9], [12, 3], [18, 3], [1, 2]]), to: boost([[1, 22], [LOBBY, 12], [14, 6], [20, 4]]) },
  party: { name: 'Rooftop party', rate: 0.21, from: boost([[1, 10], [LOBBY, 10], [14, 5], [9, 4]]), to: boost([[20, 40], [9, 4], [5, 4]]) },
};

export const patternForHour = (h) => (h < 6.5 ? 'calm' : h < 10 ? 'morning' : h < 11.75 ? 'calm' : h < 14 ? 'lunch' : h < 16.5 ? 'calm' : h < 19.5 ? 'evening' : h < 23.5 ? 'party' : 'calm');

export function pick(weights, r) {
  let sum = 0;
  for (const w of weights) sum += w;
  let t = r * sum;
  for (let i = 0; i < weights.length; i++) { t -= weights[i]; if (t < 0 && weights[i] > 0) return i; }
  return LOBBY;
}

export function makeTrips(patternKey, seed, seconds) {
  const p = PATTERNS[patternKey], r = rng(seed), trips = [];
  let t = 1;
  while (t < seconds) {
    t += -Math.log(1 - r()) / p.rate;
    const from = pick(p.from, r());
    let to = pick(p.to, r());
    for (let i = 0; to === from && i < 20; i++) to = pick(p.to, r());
    if (to === from) to = from === FLOORS ? 1 : from + 1;
    trips.push({ t, from, to, vip: r() < 0.08 });
  }
  return trips;
}

// Runs one algorithm over a fixed list of trips and reports how it did.
export function runTrial(algo, patternKey, seed, seconds) {
  const trips = makeTrips(patternKey, seed, seconds);
  const sim = new Sim({ algo, seed: seed + 1 });
  let i = 0;
  while (sim.time < seconds + 1800) {
    while (i < trips.length && trips[i].t <= sim.time) sim.addPax(trips[i++]);
    sim.step(STEP);
    if (i >= trips.length && sim.stats.served >= trips.length) break;
  }
  return { algo, total: trips.length, ...sim.summary(), finished: sim.time };
}
