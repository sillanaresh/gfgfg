// Crude stand-ins, so the game runs while a real module is missing or broken.
import * as T from '../../vendor/three.js';
import { FLOORS, FLOOR_Y, BAY, LIFTS, SLAB, HEAD_Y, floorAt, CAB_FRONT_Z } from '../layout.js';
const mat = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9 });
const box = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };

export const stubs = {
  building({ scene, look }) {
    const g = new T.Group(), wall = mat(0xd8cdb4), slab = mat(0x9a8f80), teal = mat(0x6aa39c);
    for (let f = 0; f <= FLOORS; f++) {
      const y = f < FLOORS ? FLOOR_Y[f] : HEAD_Y;
      if (f < FLOORS) { g.add(box(25.4, SLAB, 4.2, 1.1, y - SLAB / 2, -2.1, slab), box(7, SLAB, 2, -8.1, y - SLAB / 2, -5.2, slab), box(9.8, SLAB, 2, 8.9, y - SLAB / 2, -5.2, slab)); }
      if (f < FLOORS - 1) { const h = (FLOOR_Y[f + 1]) - y - SLAB, c = y + h / 2; for (const x of [-11.6, 13.8]) g.add(box(0.2, h, 6.2, x, c, -3.1, wall)); g.add(box(25.4, h, 0.2, 1.1, c, -6.3, f % 2 ? wall : teal), box(0.12, h, 1.4, -4.6, c, -0.7, wall), box(0.12, h, 3.85, -4.6, c, -4.28, wall), box(0.12, h, 1.4, 6.8, c, -0.7, wall), box(0.12, h, 3.85, 6.8, c, -4.28, wall)); }
    }
    scene.add(g, look.crude);
    const door = Array.from({ length: FLOORS }, () => ({ west: { open: 0 }, east: { open: 0 } }));
    const solids = Array.from({ length: FLOORS }, () => ({ solids: [{ id: 'w1', shape: 'box', x: -4.6, z: -0.7, w: 0.12, d: 1.4, ry: 0, y0: 0, y1: 3 }], marks: [], loose: [] }));
    return { layout: { floors: solids }, door: (f, s) => door[f][s], show() {}, bell() {}, group: g };
  },
  lifts({ scene, bus }) {
    const cars = LIFTS.map((L, i) => ({ i, id: L.id, x: L.x, y: FLOOR_Y[i * 2], v: 0, a: 0, floor: i * 2, dir: 0, state: 'idle', gate: 0, load: 0, stops: new Set(), riders: [], lamp: 1, shake: [0, 0], wait: 0 }));
    const gates = cars.map((c, i) => { const L = LIFTS[i], m = box(L.cab.w, L.cab.h, L.cab.d, 0, L.cab.h / 2, 0, mat(L.colour)); const g = new T.Group(); g.add(m); g.position.set(c.x, c.y, CAB_FRONT_Z - L.cab.d / 2); scene.add(g); return g; });
    const calls = []; let id = 0;
    const api = {
      cars, calls, rule: 'nearest', rules: {}, landingGate: (f, i) => (cars[i].floor === f ? cars[i].gate : 0),
      ring(floor, dir, o = {}) { const c = { id: ++id, floor, dir, ...o, at: 0, car: [...cars].sort((a, b) => Math.abs(a.floor - floor) - Math.abs(b.floor - floor))[0].i, costs: [] }; calls.push(c); api.send(c.car, floor); bus.emit('ring', { call: c }); bus.emit('decide', { call: c, costs: cars.map((k) => ({ i: k.i, value: Math.abs(k.floor - floor), note: '', parts: [] })), car: c.car }); return c; },
      cancel(c) { const k = calls.indexOf(c); if (k >= 0) calls.splice(k, 1); }, press: (i, f) => api.send(i, f), send(i, f) { cars[i].stops.add(f); }, setRule(k) { api.rule = k; },
      enter(i, p) { cars[i].riders.push(p.id); return { x: 0, z: 0 }; }, leave(i, p) { cars[i].riders = cars[i].riders.filter((r) => r !== p.id); }, hold: () => () => {}, slots: () => [{ x: 0, z: 0 }],
      points: (f, i) => ({ bell: [LIFTS[i].x - 1, FLOOR_Y[f] + 1.2, -4.15], gate: [LIFTS[i].x, FLOOR_Y[f] + 1.1, -4.15], queue: [[LIFTS[i].x, FLOOR_Y[f], -3.3]] }), cabPoints: () => ({ panel: [0.5, 1.2, 0], handle: [0, 1.1, 0.7], mirror: [0, 1.5, -0.7] }), race: async () => ({}),
      step(dt) {
        for (const c of cars) {
          if (c.wait > 0) { c.wait -= dt; c.gate = Math.min(1, c.wait * 2, (3 - c.wait) * 2); if (c.wait <= 0) c.gate = 0; continue; }
          const to = [...c.stops].sort((a, b) => Math.abs(FLOOR_Y[a] - c.y) - Math.abs(FLOOR_Y[b] - c.y))[0];
          if (to === undefined) { c.dir = 0; c.state = 'idle'; continue; }
          const d = FLOOR_Y[to] - c.y; c.dir = Math.sign(d); c.state = 'moving'; c.v = c.dir * Math.min(2, Math.sqrt(2 * Math.abs(d)) + 0.02); c.y += Math.abs(c.v * dt) > Math.abs(d) ? d : c.v * dt; c.floor = floorAt(c.y);
          if (Math.abs(FLOOR_Y[to] - c.y) < 1e-3) { c.stops.delete(to); c.v = 0; c.wait = 3; c.state = 'open'; for (const k of calls.filter((k) => k.floor === to)) api.cancel(k); bus.emit('car:stop', { i: c.i, floor: to }); }
        }
      },
      update() { cars.forEach((c, i) => { gates[i].position.y = c.y; }); },
    };
    return api;
  },
  people({ scene, ...ctx }) {
    const seen = new Map(), geo = new T.CapsuleGeometry(0.2, 1.2, 4, 12);
    return {
      cast: new Proxy({}, { get: () => ({ height: 1.65, radius: 0.22, kg: 62, speed: 1.25, hip: 0.45 }) }), gestures: [], ready: async () => {}, head: (b) => [b.pos[0], b.pos[1] + 1.55, b.pos[2]],
      update() {
        const live = new Set(ctx.crowd?.people ?? []);
        for (const b of live) { let m = seen.get(b); if (!m) { m = new T.Mesh(geo, mat(new T.Color().setHSL((b.seed ?? 0.3) % 1, 0.4, 0.5))); m.castShadow = true; scene.add(m); seen.set(b, m); } m.position.set(b.pos[0], b.pos[1] + 0.8, b.pos[2]); m.rotation.y = b.ry; }
        for (const [b, m] of seen) if (!live.has(b)) { scene.remove(m); seen.delete(b); }
      },
    };
  },
  crowd() {
    const people = []; let id = 0;
    const spawn = (o) => { const f = o.floor ?? 0, b = { id: o.id ?? ++id, who: o.who ?? 'kittu', seed: Math.random(), floor: f, pos: [o.at?.x ?? 0, FLOOR_Y[f], o.at?.z ?? -2], ry: 0, vel: [0, 0], speed: 0, stance: 'stand', gait: 'walk', carry: null, gesture: null, look: null, reach: null, mood: 0, impatience: 0, car: null, acc: [0, 0, 0], waiting: null }; people.push(b); return b; };
    return { people, player: spawn({ who: 'kittu', floor: 0, at: { x: -1.4, z: -2.2 } }), spawn, remove(b) { people.splice(people.indexOf(b), 1); }, tell: async () => {}, stop() {}, find: (i) => people.find((p) => p.id === i), rush() {}, life() {}, walkTo() {}, pick: () => null };
  },
  city({ scene, env, stage }) {
    scene.background = new T.Color(0x9fb3b4); env.sunDir.set(0.45, 0.62, 0.64).normalize();
    const g = new T.Mesh(new T.PlaneGeometry(400, 200), mat(0x59605f)); g.rotation.x = -Math.PI / 2; g.position.set(0, -0.5, 60); g.receiveShadow = true; scene.add(g);
    return { lightning() {} };
  },
  ui: () => ({ subtitle() {}, notebook() {}, lines: { show() {} } }),
  story: () => ({ start() {}, free() {}, skip() {}, day: null }),
  sound: () => ({}),
};
