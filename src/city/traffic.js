// Black and yellow Fiats, an Ambassador, sometimes the red double-decker. They keep to the left and keep their distance.
import * as T from '../../vendor/three.js';
import { Build, KIND as K, slab } from './build.js';
const wheel = (b, x, z, r, s) => { b.disc(x, r, z, r, 0.17 * s, '#141312', K.matte, 18); b.disc(x, r, z + 0.172 * s, r * 0.56, 0.02 * s, '#b9b6ac', K.paint, 14); };
function car({ body, roof, L = 3.95, W = 1.48, deck = 0.88, top = 1.45, cab = [-1.12, 0.72], in_ = [0.42, 0.44], r = 0.29, round = 0.16, plump = 0 }) {
  const b = new Build(), h = L / 2, w = W / 2, R = (y, i, o = 0) => slab(y, -h + i, h - i - o, -w + i * 0.5, w - i * 0.5, round + i * 0.3, 4);
  b.loft([R(0.2, 0.16), R(0.28, 0.05), R(0.5, 0 - plump), R(deck - 0.14, 0.01 - plump * 0.6), R(deck - 0.03, 0.05), R(deck, 0.14)], [body, K.paint]); const c = (y, k, i) => slab(y, cab[0] + in_[0] * k, cab[1] - in_[1] * k, -w + 0.06 + 0.13 * k + i, w - 0.06 - 0.13 * k - i, 0.16, 4);
  b.rnd = 0.95; b.loft([c(deck - 0.02, 0, 0), c(deck + 0.05, 0.08, 0), c(top - 0.12, 0.92, 0), c(top - 0.03, 1.06, 0.01), c(top, 1.35, 0.1)], [[body, K.paint], ['#2a3436', K.glass], [roof, K.paint], [roof, K.paint]]);
  for (const s of [-1, 1]) for (const t of [0, 0.47, 1]) { const x = (k) => (cab[0] + in_[0] * k) * (1 - t) + (cab[1] - in_[1] * k) * t; b.tube([[x(0.05), deck, s * (w - 0.075)], [x(0.95), top - 0.1, s * (w - 0.195)]], 0.03, body, K.paint, 5); }
  for (const s of [-1, 1]) { for (const x of [-h + 0.78, h - 0.8]) { b.disc(x, r + 0.05, s * (w - 0.012), r + 0.055, 0.02 * s, '#0c0b0b', K.matte, 18); wheel(b, x, s * (w - 0.14), r, s); } b.box(-h + 0.3, h - 0.3, 0.6, 0.62, s * (w + plump * 0.4) - 0.005, s * (w + plump * 0.4) + 0.012, '#c9c5b8', K.paint); }
  const eye = (x, y, z, rr, col, kind, s) => b.loft([0, 1].map((e) => Array.from({ length: 12 }, (_, j) => { const a = -s * j / 12 * Math.PI * 2; return [x + s * e * 0.03, y + rr * (1 - e * 0.25) * Math.sin(a), z + rr * (1 - e * 0.25) * Math.cos(a)]; })), [col, kind]);
  for (const s of [-1, 1]) { eye(h - 0.005, 0.62, s * (w - 0.2), 0.095, '#ffe9bd', K.head, 1); eye(-h + 0.01, 0.6, s * (w - 0.17), 0.06, '#d8261a', K.tail, -1); } b.box(h - 0.02, h + 0.02, 0.5, 0.7, -w + 0.36, w - 0.36, '#8d8a80', K.paint); for (const s of [-1, 1]) b.box(s > 0 ? h : -h - 0.07, s > 0 ? h + 0.07 : -h, 0.34, 0.43, -w + 0.05, w - 0.05, '#d5d2c6', K.paint); return b;
}
function taxi() { const b = car({ body: '#15120f', roof: '#e2a81c' }); b.box(-0.35, 0.05, 1.45, 1.6, -0.14, 0.14, '#ffd45a', K.lamp); b.box(-1.2, 0.8, 0.505, 0.56, -0.752, 0.752, '#e2a81c', K.paint, 'zZ'); return b.geometry(); }
function bus() {
  const b = new Build(), L = 8.6, W = 2.4, h = L / 2, w = W / 2, red = '#b3201a', R = (y, i = 0) => slab(y, -h + i, h - i, -w + i, w - i, 0.28, 4); b.loft([R(0.35, 0.05), R(0.5), R(1.35), R(2.1), R(2.35), R(3.0), R(3.75), R(4.15), R(4.32, 0.12), R(4.36, 0.4)], [[red, K.paint], [red, K.paint], [red, K.paint], [red, K.paint], ['#e8dcc0', K.paint], [red, K.paint], [red, K.paint], [red, K.paint], ['#c9c0a8', K.paint]]);
  for (const s of [-1, 1]) for (const [y, n] of [[1.4, 7], [3.05, 7]]) for (let i = 0; i < n; i++) { b.rnd = i % 3 ? 0.05 : 0.9; const x = -h + 0.45 + i * (L - 0.9) / n; b.box(x, x + (L - 0.9) / n - 0.12, y, y + 0.68, s * (w + 0.004) - 0.004, s * (w + 0.004) + 0.004, '#e8d6b0', K.glass, s > 0 ? 'Z' : 'z'); } b.rnd = 0.05; for (const y of [1.4, 3.05]) b.box(h - 0.01, h + 0.012, y, y + 0.75, -w + 0.25, w - 0.25, '#e8d6b0', K.glass, 'X'); b.box(-2.2, 2.4, 2.42, 2.92, w, w + 0.012, '#f1ead2', K.matte, 'Z'); b.box(-1.9, 2.1, 2.55, 2.8, w + 0.012, w + 0.02, '#23564c', K.matte, 'Z'); b.box(h, h + 0.02, 2.45, 2.85, -0.6, 0.6, '#f1ead2', K.lamp, 'X');
  for (const s of [-1, 1]) { for (const x of [-2.6, 2.7]) wheel(b, x, s * (w - 0.17), 0.48, s); b.box(h, h + 0.03, 0.75, 0.95, s * 0.8 - 0.1, s * 0.8 + 0.1, '#ffe9bd', K.head, 'X'); b.box(-h - 0.03, -h, 0.75, 0.9, s * 0.95 - 0.07, s * 0.95 + 0.07, '#d8261a', K.tail, 'x'); } return b.geometry();
}
export class Traffic {
  constructor(look) {
    this.look = look; this.group = new T.Group(); this.group.name = 'traffic'; const G = { taxi: taxi(), amby: car({ body: '#e6dfcc', roof: '#e6dfcc', L: 4.3, W: 1.64, deck: 0.96, top: 1.6, cab: [-1.35, 0.72], in_: [0.62, 0.46], round: 0.34, plump: 0.05, r: 0.32 }).geometry(), fiat: car({ body: '#5f7f86', roof: '#5f7f86' }).geometry(), maroon: car({ body: '#5a1f22', roof: '#5a1f22', L: 4.3, W: 1.64, deck: 0.96, top: 1.6, cab: [-1.35, 0.72], in_: [0.62, 0.46], round: 0.34, plump: 0.05, r: 0.32 }).geometry(), bus: bus() };
    this.cars = ['taxi', 'taxi', 'amby', 'taxi', 'fiat', 'taxi', 'maroon', 'bus'].map((kind, i) => { const m = new T.Mesh(G[kind], look.material); m.visible = false; m.frustumCulled = false; this.group.add(m); return { kind, m, x: 0, z: 0, v: 0, dir: 1, on: false, len: kind === 'bus' ? 8.6 : 4.2, wait: 2 + i * 5.1, top: kind === 'bus' ? 7 : 9 + (i * 2.7) % 4, stop: 0 }; }); this.n = 0; this.buses = true; this.taxi = null;
  }
  spawn(c) { c.dir = this.n++ % 2 ? -1 : 1; c.lane = c.dir > 0 ? (c.kind === 'bus' ? 7.2 : 6.7 + (this.n % 4 === 1 ? 1.9 : 0)) : 13.2 + (this.n % 3) * 0.9; c.x = -72 * c.dir; if (this.cars.some((o) => o.on && o.dir === c.dir && Math.abs(o.x - c.x) < 14)) { c.wait = 1.5; return; } c.z = c.lane; c.v = c.top; c.on = c.m.visible = true; c.fare = c.kind === 'taxi' && c.dir > 0 && this.n % 5 === 0 ? 1.6 + (this.n % 3) : null; }
  update(dt, env) {
    const u = this.look.u.uCar.value, night = env.hour < 5 || env.hour > 23.5; let k = 0; if (dt > 0.1) dt = 0.1;
    for (const c of this.cars) {
      if (!c.on) { c.wait -= dt * (night ? 0.18 : 1); if (c.wait < 0 && (c.kind !== 'bus' || (this.buses && !night))) this.spawn(c); continue; }
      let gap = 1e3; for (const o of this.cars) if (o !== c && o.on && o.dir === c.dir && Math.abs(o.z - c.z) < 1.7) { const d = (o.x - c.x) * c.dir; if (d > 0) gap = Math.min(gap, d - (o.len + c.len) / 2); } if (c.fare !== null) { const d = (c.fare - c.x) * c.dir; if (d > -1) { gap = Math.min(gap, d + 1.6); if (d < 14) c.z += (6.1 - c.z) * Math.min(1, dt * 0.9); } if (d < 0.6 && c.v < 0.15) { c.stop += dt; if (c.stop > (this.taxi ?? 7)) { c.fare = null; c.stop = 0; } } }
      const T0 = 1.3, s = 1.6 + Math.max(0, c.v * T0), a = 1.5 * (1 - (c.v / c.top) ** 4 - (s / Math.max(gap, 0.2)) ** 2); c.v = Math.max(0, c.v + Math.max(-7, a) * dt); c.x += c.v * c.dir * dt; if (c.fare === null) c.z += (c.lane - c.z) * Math.min(1, dt * 0.5);
      c.m.position.set(c.x, -0.6 + 0.006 * Math.sin(c.x * 3.1), c.z); c.m.rotation.set(0, (c.dir > 0 ? 0 : Math.PI), -Math.max(-3, Math.min(1.5, a)) * 0.006); if (k < 6) u[k++].set(c.x + c.dir * 1.9, c.z, c.dir); if (Math.abs(c.x) > 73) { c.on = c.m.visible = false; c.wait = c.kind === 'bus' ? 48 + 40 * ((this.n * 0.37) % 1) : 2 + 9 * ((this.n * 0.61) % 1); }
    }
    while (k < 6) u[k++].set(0, 0, 0);
  }
}
