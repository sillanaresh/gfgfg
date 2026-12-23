// ?debug=space  What the crowd believes: solids, bodies, routes, the hand on the bell. Anything the inspector objects to is red.
import { FLOOR_Y, LIFTS, CAB_FRONT_Z } from '../layout.js';
import { Audit } from './sim/audit.js';

export function overlay(ctx, sim, floors) {
  const { T, scene, bus, clock } = ctx, audit = new Audit({ floors, extra: ctx.lifts.solids ?? [], cast: sim.cast, lifts: ctx.lifts, door: (f, side) => sim.doorways[f * 2 + (side === 'east')].open });
  const mat = new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.9 }), still = new T.LineSegments(new T.BufferGeometry(), mat), live = new T.LineSegments(new T.BufferGeometry(), mat);
  for (const l of [still, live]) { l.frustumCulled = false; l.renderOrder = 999; scene.add(l); }
  let P = [], C = []; const line = (a, b, c) => { P.push(...a, ...b); C.push(...c, ...c); };
  const flush = (o) => { o.geometry.dispose(); o.geometry = new T.BufferGeometry(); o.geometry.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.geometry.setAttribute('color', new T.Float32BufferAttribute(C, 3)); P = []; C = []; };
  const ring = (x, y, z, r, c, n = 20) => { for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832; line([x + Math.sin(a) * r, y, z + Math.cos(a) * r], [x + Math.sin(b) * r, y, z + Math.cos(b) * r], c); } };
  for (const s of sim.floors) for (const q of s.solids) {
    if (q.hx > 6) continue; const c = q.wall ? [0.25, 0.4, 0.5] : [0.2, 0.75, 0.8], y = FLOOR_Y[s.floor] + 0.03;
    for (const h of q.wall ? [y] : [y, FLOOR_Y[s.floor] + q.y1]) { if (q.r) { ring(q.x, h, q.z, q.r, c); continue; } const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * q.hx, v = b * q.hz; return [q.x + u * q.c + v * q.s, h, q.z - u * q.s + v * q.c]; }); k.forEach((p, n) => line(p, k[(n + 1) % 4], c)); }
  }
  for (const list of sim.marks) for (const m of list) { const y = FLOOR_Y[m.floor] + 0.04; ring(m.x, y, m.z, 0.06, [0.9, 0.8, 0.3], 6); line([m.x, y, m.z], [m.x + Math.sin(m.ry) * 0.2, y, m.z + Math.cos(m.ry) * 0.2], [0.9, 0.8, 0.3]); }
  flush(still);
  let last = -1, total = 0; const board = document.createElement('pre'); board.style.cssText = 'position:fixed;left:8px;bottom:8px;margin:0;font:11px/1.35 ui-monospace,monospace;color:#cfe;background:#0009;padding:6px 8px;pointer-events:none;z-index:99'; document.body.append(board);
  return {
    audit,
    update() {
      const bad = clock.sim !== last ? new Set(audit.step(sim.people, Math.max(1 / 60, clock.sim - last), clock.sim).map((q) => (total++, q.b))) : new Set(); last = clock.sim;
      for (const b of sim.people) {
        const w = b.w, y = b.pos[1] + 0.05, c = bad.has(b) ? [1, 0, 0] : b === sim.people[0] ? [0.3, 1, 0.4] : w.fixed ? [0.7, 0.5, 1] : w.lag > 0.9 ? [1, 0.6, 0] : [1, 1, 1];
        ring(b.pos[0], y, b.pos[2], w.r, c); if (bad.has(b)) ring(b.pos[0], y + 1.6, b.pos[2], w.r, c); line([b.pos[0], y, b.pos[2]], [b.pos[0] + Math.sin(b.ry) * w.r * 1.5, y, b.pos[2] + Math.cos(b.ry) * w.r * 1.5], c); line([b.pos[0], y, b.pos[2]], [b.pos[0], y + w.cast.height * 0.95, b.pos[2]], c);
        if (w.path) { const car = w.space.kind === 'car', p = w.path.path; for (let k = Math.max(1, w.path.i ?? 1); k < p.length; k++) { const u = p[k - 1], v = p[k], h = (q) => (car ? [q.x + w.space.ox, b.pos[1] + 0.06, q.z + w.space.oz] : [q.x, FLOOR_Y[q.f] + sim.floors[q.f].height(q.x, q.z) + 0.06, q.z]); line(h(u), h(v), [0.5, 0.9, 0.5]); } }
        if (b.reach) line([b.pos[0], b.pos[1] + 1.25, b.pos[2]], b.reach.pos, [1, 0.8, 0.2]);
      }
      LIFTS.forEach((L, i) => { const k = ctx.lifts.cars[i], a = L.x - L.cab.w / 2, b = L.x + L.cab.w / 2, z0 = CAB_FRONT_Z - L.cab.d, y = k.y + 0.02, c = k.state === 'open' ? [0.4, 1, 0.6] : [0.9, 0.5, 0.2], q = [[a, y, z0], [b, y, z0], [b, y, CAB_FRONT_Z], [a, y, CAB_FRONT_Z]]; q.forEach((p, n) => line(p, q[(n + 1) % 4], c)); });
      flush(live); const r = audit.report(); board.textContent = `people ${sim.people.length}  seen wrong ${total}\nsolids ${r.solids}  bodies ${r.bodies}  cars ${r.cars}  gates ${r.gates}\nedge ${r.edge}  shaft ${r.shaft}  feet ${r.ground}`;
    },
  };
}
