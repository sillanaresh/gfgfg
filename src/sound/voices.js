// Nobody speaks. Each person has an instrument and a way of using it; the phrase is as long as the line under it.
const S = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];          // kafi on D: tender, not sad
const hz = (n) => 293.66 * 2 ** (n / 12), odd = [1, 0, 0.75, 0, 0.5, 0, 0.14, 0, 0.09], saw = [1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.14, 0.12, 0.11, 0.1];
const PEOPLE = {
  //          low note (steps of the scale), pace in seconds, playing
  apparao: { o: -12, pace: 0.34, lo: 0, hi: 5, play: (k, d, t, f, l) => k.blow(d, t, f, l * 1.05, { g: 0.17, wave: [0.7, 1, 0.9, 0.55, 0.6, 0.3, 0.22, 0.12], cut: 1500, q: 1.3, a: 0.04, vib: 4.6, depth: 0.010, from: f * 0.94 }) },
  daruwalla: { o: -12, pace: 0.17, lo: 2, hi: 8, play: (k, d, t, f, l) => k.blow(d, t, f, l * 0.72, { g: 0.2, wave: odd, cut: 1900, a: 0.018, depth: 0.002 }) },
  meher: { o: 12, pace: 0.15, lo: 0, hi: 8, play: (k, d, t, f, l) => k.blow(d, t, f, l * 0.9, { g: 0.13, wave: [1, 0.18, 0.06], a: 0.03, from: f * (Math.random() < 0.4 ? 0.89 : 1), breath: 0.35, depth: 0.007 }) },
  philomena: { o: 0, pace: 0.2, lo: 0, hi: 8, play: (k, d, t, f) => { k.pluck(d, t, f, 0.32, { d: 1.5, bright: 0.25 }); k.pluck(d, t, f * 1.003, 0.22, { d: 1.5, bright: 0.2 }); } },
  kulkarni: { o: 0, pace: 0.16, lo: 0, hi: 7, play: (k, d, t, f) => k.pluck(d, t, f, 0.34, { d: 1.9, bright: 0.85, buzz: 0.5 }) },
  pandurang: { o: -12, pace: 0.14, lo: 0, hi: 4, play: (k, d, t, f, l, i) => (i % 3 === 1 ? k.puff(d, t, { f: 1700, q: 2, d: 0.05, g: 0.4 }) : k.thump(d, t, i % 3 ? 210 : 118, 0.42, 0.17, i % 3 ? 1.35 : 0.72)) },
  fonseca: { o: 0, pace: 0.19, lo: 0, hi: 6, play: (k, d, t, f, l) => k.blow(d, t, f, l * 0.8, { g: 0.4, wave: saw, cut: 1500, type: 'bandpass', q: 3.2, a: 0.03, depth: 0.004 }) },
  revathi: { o: 0, pace: 0.24, lo: 1, hi: 8, play: (k, d, t, f, l) => k.blow(d, t, f, l * 1.05, { g: 0.12, wave: saw, cut: 2600, a: 0.07, vib: 6, depth: 0.011, from: f * 0.96 }) },
  pestonji: { o: 0, pace: 0.25, lo: 0, hi: 5, play: (k, d, t, f, l) => { for (const c of [0.997, 1.004, 0.5]) k.blow(d, t, f * c, l * 0.95, { g: 0.07, wave: saw, cut: 1700, a: 0.05, depth: 0 }); k.puff(d, t, { f: 700, d: l, g: 0.05, a: 0.05 }); } },
  kittu: { o: 12, pace: 0.19, lo: 0, hi: 5, play: (k, d, t, f, l) => k.blow(d, t, f, l * 0.75, { g: 0.12, wave: [1, 0.04], a: 0.03, breath: 0.16, depth: 0.008, from: f * 0.97 }) },
  porter: { o: -24, pace: 0.28, lo: 0, hi: 4, play: (k, d, t, f, l) => k.blow(d, t, f, l * 0.8, { g: 0.32, wave: [1, 0.7, 0.4, 0.2], cut: 700, a: 0.04 }) },
};
export function speak(k, dest, { who, text, dur }) {
  const p = PEOPLE[who] ?? PEOPLE.kittu; let h = 7; for (const c of who + text) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  const words = text.replace(/<[^>]+>/g, '').split(/\s+/), ask = /\?/.test(text); let t = k.ac.currentTime + 0.06, at = p.lo + Math.floor(r() * (p.hi - p.lo)), i = 0; const end = t + dur * 0.82;
  for (const w of words) { const n = Math.max(1, Math.min(3, Math.round(w.length / 3.4))); for (let j = 0; j < n && t < end; j++) { at += Math.floor(r() * 5) - 2; if (at < p.lo) at = p.lo + 1; if (at > p.hi) at = p.hi - 1; const l = p.pace * (j === n - 1 ? 1.25 : 0.85) * (0.9 + 0.2 * r()); p.play(k, dest, t, hz(S[at] + p.o), l, i++); t += l; } if (/[.,?!]$/.test(w)) t += p.pace * 0.9; else t += p.pace * 0.12; }
  const last = ask ? Math.min(p.hi + 2, S.length - 1) : p.lo; p.play(k, dest, t, hz(S[last] + p.o), p.pace * 2.1, 0);
}
/** The radio in the cafe, the piano on two, the wedding upstairs: one bar at a time, made up as it goes, in the manner of 1978. */
export class Tune {
  constructor(k, kind, dest) { Object.assign(this, { k, kind, dest, next: 0, bar: 0, at: 4, h: kind.length * 977 }); }
  r() { this.h = (this.h * 1664525 + 1013904223) >>> 0; return this.h / 4294967296; }
  run(on) {
    const { k, kind } = this, now = k.ac.currentTime; if (!on) { this.next = 0; return; } if (this.next < now) this.next = now + 0.1; if (this.next > now + 0.8) return; const t0 = this.next, b = this.bar++; const step = (lo, hi) => { this.at += Math.floor(this.r() * 5) - 2; this.at = Math.max(lo, Math.min(hi, this.at)); return S[this.at]; };
    if (kind === 'radio') { const q = 0.52, root = [0, 0, 5, 7, 0, 3, 7, 0][b % 8]; for (let i = 0; i < 3; i++) { if (i === 0) k.blow(this.dest, t0, hz(root - 24), q * 0.8, { g: 0.3, wave: [1, 0.4, 0.2], a: 0.02, depth: 0 }); else for (const c of [0, 4 - (root === 0 || root === 7 ? 1 : 0), 7]) k.pluck(this.dest, t0 + i * q, hz(root + c - 12), 0.12, { d: 1.2, bright: 0.4 }); } if (b % 8 < 6) { let t = t0; while (t < t0 + 3 * q - 0.05) { const l = q * [0.5, 0.5, 1, 1.5][Math.floor(this.r() * 4)]; k.blow(this.dest, t, hz(step(2, 9)), l * 0.95, { g: 0.2, wave: saw, cut: 2300, a: 0.06, vib: 6, depth: 0.012 }); t += l; } } this.next = t0 + 3 * q; }
    if (kind === 'piano') { const q = 0.30; for (let i = 0; i < 8; i++) if (i % 4 === 0 || this.r() < 0.72) { const f = hz(i % 4 === 0 ? [0, 5, 7, 3][b % 4] - 12 : step(0, 9)); k.pluck(this.dest, t0 + i * q, f, 0.34, { d: 1.5, bright: 0.25 }); k.pluck(this.dest, t0 + i * q, f * 1.0025, 0.2, { d: 1.5, bright: 0.2 }); } this.next = t0 + 8 * q + (b % 4 === 3 ? 1.6 : 0); }
    if (kind === 'wedding') { const q = 0.17; for (let i = 0; i < 8; i++) { if ([0, 3, 6].includes(i)) k.thump(this.dest, t0 + i * q, 96, 0.8, 0.22); if ([2, 5, 7].includes(i)) k.puff(this.dest, t0 + i * q, { f: 1900, q: 1.6, d: 0.06, g: 0.4 }); } let t = t0; while (t < t0 + 8 * q - 0.04) { const l = q * [1, 1, 2, 3][Math.floor(this.r() * 4)], n = step(3, 11); k.blow(this.dest, t, hz(n), l, { g: 0.2, wave: [0.6, 1, 0.95, 0.7, 0.6, 0.4, 0.3, 0.2], cut: 2400, q: 1.4, a: 0.025, vib: 6.2, depth: 0.012, from: hz(n) * 0.93 }); t += l; } for (const d of [-12, -5]) k.blow(this.dest, t0, hz(d), 8 * q, { g: 0.05, wave: saw, cut: 1200, a: 0.05, depth: 0 }); this.next = t0 + 8 * q; }
  }
}
