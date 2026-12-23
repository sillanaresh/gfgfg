// Finding a way across one Space, and making it look like something a person would walk.
// First the cheapest route over a grid where the floor close to walls costs more, then the corners are pulled tight
// as long as that does not bring the route nearer to things, then the line is relaxed like a loose string.
import { BAY, STAIR } from '../../layout.js';
import { TURN_X, onStairs } from './space.js';

const COMFORT = 0.34;               // free air people like to leave beside a shoulder
const DIAG = Math.SQRT2;
export const TIGHT = 0.012;         // the least air a planned route may leave
const work = new Map();             // scratch arrays by grid size

function scratch(n) {
  let w = work.get(n);
  if (!w) work.set(n, w = { g: new Float32Array(n), from: new Int32Array(n), seen: new Uint32Array(n), shut: new Uint32Array(n), extra: new Float32Array(n), mark: new Uint32Array(n), run: 0, heap: new Heap() });
  w.run++; w.heap.size = 0; return w;
}
class Heap {
  constructor() { this.k = new Float32Array(1 << 12); this.v = new Int32Array(1 << 12); this.size = 0; }
  push(key, val) {
    if (this.size === this.k.length) { const k = new Float32Array(this.size * 2), v = new Int32Array(this.size * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; }
    let i = this.size++; const { k, v } = this;
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const { k, v } = this, top = v[0], key = k[--this.size], val = v[this.size]; let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= this.size) break; if (c + 1 < this.size && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; }
    k[i] = key; v[i] = val; return top;
  }
}

/** What a metre costs with this much room. */
const crowding = (air) => (air >= COMFORT ? 0 : ((COMFORT - air) / COMFORT) ** 2 * 3.2);
/** The same on the stairs, where there is no room for comfort but there are two lanes. */
const inLane = (air, x, z, up) => (air < 0.05 ? 1.5 : 0) + Math.min(2.2, Math.max(0, Math.abs(laneOffset(x, z, up)) - 0.04) * 7);
/** Up keeps to the outside of the stairs and down to the inside, so that everybody is on their own left. */
export function laneOffset(x, z, up) { if (z < STAIR.zTurn) return (z - (up ? -5.86 : -5.28)) * 0.6; const mid = x < TURN_X ? (STAIR.left[0] + STAIR.left[1]) / 2 : (STAIR.right[0] + STAIR.right[1]) / 2; return x - (mid + (x < TURN_X ? -1 : 1) * (up ? 0.27 : -0.27)); }

/**
 * blocks: people standing about, open door leaves and so on: [{x, z, r, cost}], cost Infinity for things that will not move.
 * lane: +1 going up, -1 going down, 0 neither.
 * Returns [{x, z}] from start to goal, or null.
 */
export function findPath(space, r, from, to, { blocks = [], lane = 0, reach = 0, pad = 0.05 } = {}) {
  const { nx, nz, cell, d, x0, z0 } = space, n = nx * nz, w = scratch(n), run = w.run;
  const need = r + TIGHT;
  const a = freeCell(space, from, need, 0.45), b = freeCell(space, to, need, Math.max(0.3, reach)); if (a < 0 || b < 0) return null;
  for (const o of blocks) {
    const R = r + o.r + pad, i0 = Math.max(0, Math.ceil((o.x - R - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((o.x + R - x0) / cell)), j0 = Math.max(0, Math.ceil((o.z - R - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((o.z + R - z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (Math.hypot(x0 + i * cell - o.x, z0 + j * cell - o.z) > R) continue;
      const k = j * nx + i; w.extra[k] = (w.mark[k] === run ? w.extra[k] : 0) + o.cost; w.mark[k] = run;
    }
  }
  const bi = b % nx, bj = (b / nx) | 0, far = (k) => { const dx = Math.abs(k % nx - bi), dz = Math.abs(((k / nx) | 0) - bj); return (dx > dz ? dx + (DIAG - 1) * dz : dz + (DIAG - 1) * dx) * cell; };
  const { g, from: back, seen, shut, heap } = w;
  g[a] = 0; back[a] = -1; seen[a] = run; heap.push(far(a), a);
  let found = false;
  while (heap.size) {
    const k = heap.pop(); if (shut[k] === run) continue; shut[k] = run;
    if (k === b) { found = true; break; }
    const i = k % nx, j = (k / nx) | 0;
    for (let q = 0; q < 8; q++) {
      const di = q < 4 ? (q === 0) - (q === 1) : (q & 1 ? 1 : -1), dj = q < 4 ? (q === 2) - (q === 3) : (q & 2 ? 1 : -1), ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const m = jj * nx + ii; if (shut[m] === run || (d[m] < need && m !== b)) continue;
      if (q >= 4 && (d[j * nx + ii] < need || d[jj * nx + i] < need)) continue;
      if (Math.abs(space.h[m] - space.h[k]) > 0.42) continue;        // the side of a flight, not a tread
      const stair = lane && space.kind === 'floor' && onStairs(space.floor, x0 + ii * cell, z0 + jj * cell);
      let c = 1 + (stair ? inLane(d[m] - r, x0 + ii * cell, z0 + jj * cell, lane > 0) : crowding(d[m] - r)); if (w.mark[m] === run) { c += w.extra[m]; if (c === Infinity) { if (Math.hypot(x0 + ii * cell - from.x, z0 + jj * cell - from.z) > 0.1) continue; c = 8; } }
      if (space.kind === 'floor') { const x = x0 + ii * cell, z = z0 + jj * cell; if (onTurn(space, x, z, k, m)) continue; }
      const t = g[k] + c * cell * (q < 4 ? 1 : DIAG);
      if (seen[m] !== run || t < g[m]) { g[m] = t; back[m] = k; seen[m] = run; heap.push(t + far(m), m); }
    }
  }
  if (!found) return null;
  const raw = []; for (let k = b; k >= 0; k = back[k]) raw.push({ x: x0 + (k % nx) * cell, z: z0 + ((k / nx) | 0) * cell });
  raw.reverse(); raw[0] = { x: from.x, z: from.z };
  if (space.clear(to.x, to.z) >= need - 0.004) raw[raw.length - 1] = { x: to.x, z: to.z };
  const extra = (x, z) => { const k = space.index(x, z); return k >= 0 && w.mark[k] === run ? Math.min(50, w.extra[k]) : 0; };
  const cost = (x, z, air) => (lane && space.kind === 'floor' && onStairs(space.floor, x, z) ? inLane(air, x, z, lane > 0) : crowding(air)) + extra(x, z);
  return relax(space, r, pull(space, r, raw, cost), extra, lane);
}
/** Nobody steps over the line in the middle of the turn while planning: the two halves belong to different storeys. */
function onTurn(space, x, z, k, m) {
  if (z > STAIR.zTurn - 0.02 || x < BAY.stair.x0) return false;
  const a = space.x0 + (k % space.nx) * space.cell <= TURN_X, b = space.x0 + (m % space.nx) * space.cell <= TURN_X;
  return a !== b;
}

/** The nearest grid point to p with enough room, no further than `within`. */
function freeCell(space, p, need, within) {
  const { nx, nz, cell, x0, z0, d } = space, ci = Math.round((p.x - x0) / cell), cj = Math.round((p.z - z0) / cell), R = Math.ceil(within / cell);
  const h = space.height(p.x, p.z); let best = -1, bd = Infinity;
  for (let j = Math.max(0, cj - R); j <= Math.min(nz - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(nx - 1, ci + R); i++) {
    const k = j * nx + i; if (d[k] < need || Math.abs(space.h[k] - h) > 0.5) continue;
    const q = Math.hypot(x0 + i * cell - p.x, z0 + j * cell - p.z); if (q < bd && q <= within + cell) { bd = q; best = k; }
  }
  return best;
}

function lineCost(space, r, a, b, cost) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 0.07)); let sum = 0, h = space.height(a.x, a.z);
  for (let i = 1; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, air = space.clear(x, z) - r;
    if (air < TIGHT) return Infinity;
    const up = space.height(x, z); if (Math.abs(up - h) > 0.42) return Infinity; h = up;      // no jumping between flights
    sum += 1 + cost(x, z, air);
  }
  return sum * len / n;
}
function pull(space, r, p, cost) {
  const sum = [0]; for (let i = 1; i < p.length; i++) { const c = lineCost(space, r, p[i - 1], p[i], cost); sum.push(sum[i - 1] + (c === Infinity ? 1 : c)); }
  const out = [p[0]]; let i = 0;
  while (i < p.length - 1) {
    let j = Math.min(p.length - 1, i + 90);
    for (; j > i + 1; j = j - i > 12 ? j - 4 : j - 1) if (lineCost(space, r, p[i], p[j], cost) <= (sum[j] - sum[i]) * 1.015 + 0.01) break;
    j = Math.max(i + 1, j); out.push(p[j]); i = j;
  }
  return out;
}
const SPACING = 0.16;
function relax(space, r, p, extra, lane) {
  const q = [p[0]];
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(len / SPACING)); for (let k = 1; k <= n; k++) q.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }); }
  const e = 0.06;
  for (let pass = 0; pass < 28; pass++) for (let i = 1; i < q.length - 1; i++) {
    const c = q[i], a = q[i - 1], b = q[i + 1]; let x = c.x + ((a.x + b.x) / 2 - c.x) * 0.55, z = c.z + ((a.z + b.z) / 2 - c.z) * 0.55;
    const air = space.clear(x, z) - r;
    if (lane && space.kind === 'floor' && z > STAIR.zTurn && onStairs(space.floor, x, z)) x -= laneOffset(x, z, lane > 0) * 0.25;
    else if (air < COMFORT * 0.8 && !(space.kind === 'floor' && onStairs(space.floor, x, z))) { const gx = space.clear(x + e, z) - space.clear(x - e, z), gz = space.clear(x, z + e) - space.clear(x, z - e), L = Math.hypot(gx, gz); if (L > 1e-5) { const k = (COMFORT * 0.8 - air) * 0.22 / L; x += gx * k; z += gz * k; } }
    const now = space.clear(x, z) - r;
    if (now >= TIGHT && (now >= space.clear(c.x, c.z) - r || now > 0.05) && extra(x, z) <= extra(c.x, c.z) && !crossesTurn(space, c, x, z)) { c.x = x; c.z = z; }
  }
  return q;
}
const crossesTurn = (space, c, x, z) => space.kind === 'floor' && z < STAIR.zTurn && c.x > BAY.stair.x0 && (c.x < TURN_X) !== (x < TURN_X);

/** Lengths along a path and how fast it can be walked at each point: slower into bends, gentle at the end. */
export function measure(path, { side = 1.15, brake = 1.5, stop = true } = {}) {
  const n = path.length, s = new Float32Array(n), v = new Float32Array(n).fill(9);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  for (let i = 0; i < n; i++) {
    let a = i, b = i; while (a > 0 && s[i] - s[a] < 0.28) a--; while (b < n - 1 && s[b] - s[i] < 0.28) b++;
    if (a === i || b === i) continue;
    const ax = path[i].x - path[a].x, az = path[i].z - path[a].z, bx = path[b].x - path[i].x, bz = path[b].z - path[i].z;
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)), k = turn / Math.max(0.05, (s[b] - s[a]) / 2);
    if (k > 0.05) v[i] = Math.max(0.42, Math.sqrt(side / k));
  }
  if (stop) v[n - 1] = 0.05;
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * (s[i + 1] - s[i])));
  return { path, s, v, length: s[n - 1] };
}
