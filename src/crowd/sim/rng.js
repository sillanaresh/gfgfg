// Chance that can be replayed. The same seed gives the same day.
export class Rng {
  constructor(seed = 1) { this.s = (typeof seed === 'string' ? hash(seed) : seed) >>> 0 || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  /** Bell-shaped, about -1 to 1. */
  bell() { return (this.next() + this.next() + this.next()) * 2 / 3 - 1; }
  weighted(list, weight) { let sum = 0; for (const x of list) sum += weight(x); let k = this.next() * sum; for (const x of list) { k -= weight(x); if (k <= 0) return x; } return list[list.length - 1]; }
}
export function hash(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }
