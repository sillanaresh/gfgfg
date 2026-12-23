// Who wants to go where, by the time of day. The house has eight stops and about sixty people.
import { rng } from './rng.js';

//                 G  1  2  3  4  5  6  T
export const PATTERNS = {
  early:   { name: 'Early morning', every: 13,  from: [4, 1, 2, 3, 3, 3, 4, 1], to: [9, 2, 1, 1, 1, 1, 1, 1] },
  school:  { name: 'School and market', every: 4.2, from: [3, 3, 4, 5, 4, 4, 3, 0.5], to: [16, 2, 1, 1, 1, 0.5, 0.5, 0.5] },
  lunch:   { name: 'One o\'clock', every: 2.4, waves: 24, from: [15, 3, 2, 2, 3, 2, 2, 1], to: [7, 4, 3, 4, 4, 4, 4, 1] },
  evening: { name: 'Coming home', every: 3.6, from: [18, 2, 2, 1, 1, 1, 1, 1], to: [2, 2, 3, 4, 4, 4, 4, 1] },
  wedding: { name: 'The wedding', every: 2.3, waves: 30, from: [20, 1, 1, 3, 1, 1, 1, 2], to: [2, 0.4, 0.4, 2, 0.4, 0.4, 0.4, 22] },
  night:   { name: 'Quiet night', every: 34, from: [3, 1, 1, 1, 1, 1, 1, 0.5], to: [3, 1, 1, 1, 1, 1, 1, 0.5] },
};
// kg, seconds to get through a gate, how often they turn up.
export const KINDS = [
  { kind: 'man', kg: 66, cross: 1.05, often: 9 }, { kind: 'woman', kg: 57, cross: 1.1, often: 9 }, { kind: 'child', kg: 27, cross: 0.8, often: 3 },
  { kind: 'student', kg: 58, cross: 0.9, often: 4 }, { kind: 'loaded', kg: 88, cross: 1.9, often: 2 }, { kind: 'old', kg: 60, cross: 2.2, often: 2 },
  { kind: 'pestonji', kg: 49, cross: 8, often: 0.6 }, { kind: 'doctor', kg: 60, cross: 0.85, often: 0.8, important: true },
];
const pick = (list, r, w = (v) => v) => { const sum = list.reduce((n, v) => n + w(v), 0); let t = r * sum; for (let i = 0; i < list.length; i++) { t -= w(list[i]); if (t < 0) return i; } return list.length - 1; };

export function makeTrips(pattern, { seconds = 90, seed = 1 } = {}) {
  const p = PATTERNS[pattern] ?? PATTERNS.school, r = rng(seed * 7919 + 13), trips = [];
  let t = 0.5;
  while (true) {
    // Crowds come in waves: a bus, a school bell, a dish running out.
    const swell = p.waves ? 0.45 + 1.1 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI / p.waves - 1.2)) : 1;
    t += -Math.log(1 - r()) * p.every / swell;
    if (t >= seconds) break;
    const from = pick(p.from, r()); let to = pick(p.to, r());
    for (let n = 0; to === from && n < 20; n++) to = pick(p.to, r());
    if (to === from) to = from ? 0 : 3;
    const k = KINDS[pick(KINDS, r(), (v) => v.often)];
    trips.push({ t, from, to, ...k, kg: Math.round(k.kg * (0.88 + r() * 0.26)), react: 0.3 + r() * 0.6 });
  }
  return trips;
}
