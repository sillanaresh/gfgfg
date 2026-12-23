// What is under the finger: a person, a lift, or a piece of floor.
import { FLOORS, FLOOR_Y, HEAD_Y, SLAB, BAY, LIFTS, CAB_FRONT_Z, GATE_Z } from '../layout.js';

/** `ray` is a THREE.Raycaster, a THREE.Ray, or { origin, direction }. → { kind:'person', body } | { kind:'lift', i, floor } | { kind:'floor', floor, x, z, room } | null, nearest first. */
export function makePick(ctx, sim) {
  return (ray, { fat = 0.1 } = {}) => {
    const { origin: o, direction: d } = ray.ray ?? ray, hits = [];
    for (const b of sim.people) { const t = post(o, d, b.pos, b.w.r + fat, b.stance === 'floor' || b.stance === 'lie' ? 0.9 : b.w.cast.height * (b.stance === 'sit' ? 0.8 : 1)); if (t !== null) hits.push({ kind: 'person', body: b, t: t - 0.5 }); }
    for (const [i, L] of LIFTS.entries()) { const c = ctx.lifts.cars[i], t = box(o, d, [L.x - L.cab.w / 2, c.y, CAB_FRONT_Z - L.cab.d], [L.x + L.cab.w / 2, c.y + L.cab.h, CAB_FRONT_Z]); if (t !== null) hits.push({ kind: 'lift', i, floor: c.floor, t }); }
    // The storey whose cut face the ray comes in through, or the pavement in front.
    const t0 = d.z < -1e-6 ? -o.z / d.z : null, y0 = t0 !== null ? o.y + d.y * t0 : null;
    if (t0 !== null && t0 > 0 && y0 > FLOOR_Y[0] - SLAB && y0 < HEAD_Y) {
      let f = 0; while (f < FLOORS - 1 && y0 >= FLOOR_Y[f + 1] - SLAB) f++;
      const x0 = o.x + d.x * t0; let t = d.y < -1e-5 ? (FLOOR_Y[f] - o.y) / d.y : Infinity, z = o.z + d.z * t; const back = x0 > BAY.landing.x0 && x0 < BAY.landing.x1 ? GATE_Z : BAY.west.z0;
      if (!(z > back) || !(z <= 0)) { t = (Math.max(back, -5.9) * 0.5 - o.z) / d.z; z = o.z + d.z * t; }
      const x = o.x + d.x * t; if (x > BAY.west.x0 && x < BAY.east.x1) hits.push({ kind: 'floor', floor: f, x, z, room: x < BAY.west.x1 ? 'west' : x < BAY.landing.x1 ? 'landing' : x < BAY.stair.x1 ? 'stairs' : 'east', t: t + 0.3 });
    }
    hits.sort((a, b) => a.t - b.t); return hits[0] ?? null;
  };
}
function post(o, d, p, r, h) {
  const ox = o.x - p[0], oz = o.z - p[2], a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c; if (q < 0 || a < 1e-9) return null;
  const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t; return t > 0 && y > p[1] - 0.05 && y < p[1] + h + 0.1 ? t : null;
}
function box(o, d, a, b) { let lo = 0, hi = Infinity; for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) { const v = d[k] || 1e-9, p = (a[i] - o[k]) / v, q = (b[i] - o[k]) / v; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } return hi >= lo ? lo : null; }
