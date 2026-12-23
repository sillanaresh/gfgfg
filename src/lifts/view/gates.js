// Scissor gates. Flat bars crossed on pins, hung between uprights. Nothing is scaled to fake it:
//   uprights stand s apart; a half bar is h long and always spans two gaps, so it leans by cos θ = 2s / h and its ends sit h·sin θ above and below its pin.
//   Push the uprights together and the bars must stand up. The pins in the middle of the bars never change height.
import * as T from '../../../vendor/three.js';
import { FLOORS, FLOOR_Y, GATE_Z, LIFTS } from '../../layout.js';
import { HANDLE_Y } from '../sim/places.js';
import { merged } from './parts.js';

export const FOLD = 0.86;             // how much of the opening is clear when folded: the rest is iron standing shoulder to shoulder
const BANDS = [0.40, 1.06, 1.72], LEAN = Math.cos(46 * Math.PI / 180), GAPS = [12, 10, 8];
export const lattice = (i) => { const n = GAPS[i], W = LIFTS[i].gateW - 0.012, s0 = W / n; return { n, W, s0, h: 2 * s0 / LEAN }; };
/** Exact pose at `open` 0..1: gap between uprights, and how far the bar ends stand above their pin. */
export function pose(i, open) { const { n, W, s0, h } = lattice(i), s = (W * (1 - FOLD * open)) / n; return { n, s, h, rise: Math.sqrt(h * h - 4 * s * s), lean: Math.atan2(Math.sqrt(h * h - 4 * s * s), 2 * s), s0 }; }

// Which bars there are: a pin on every second upright, a pair of crossed bars through it, half bars where the gate ends.
function bars(n) { const out = []; for (let j = 0; j <= n; j += 2) { const l = j - 2 >= 0, r = j + 2 <= n; for (const way of [1, -1]) out.push({ j, way, from: l ? -1 : 0, to: r ? 1 : 0 }); } return out; }

const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
/** A flat bar with round ends and rivets, one unit long on each side of its pin. */
function barGeometry() {
  const w = 0.0075, s = new T.Shape(); s.moveTo(-w, -1); s.absarc(0, -1, w, Math.PI, 2 * Math.PI); s.lineTo(w, 1); s.absarc(0, 1, w, 0, Math.PI); s.lineTo(-w, -1);
  return new T.ExtrudeGeometry(s, { depth: 0.0034, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.0017);
}
const rivet = () => merged([new T.SphereGeometry(0.0058, 8, 3, 0, 7, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.0118), new T.SphereGeometry(0.0058, 8, 3, 0, 7, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0, -0.0118)]);
/** Two thin strips with the bars between them, a wheel on top to hang from and a pin below to keep it in the groove. */
const upright = () => merged([box(0.0112, 2.05, 0.003, 0, 1.06, 0.0108), box(0.0112, 2.05, 0.003, 0, 1.06, -0.0108), box(0.0112, 0.02, 0.0186, 0, 2.072, 0), box(0.0112, 0.02, 0.0186, 0, 0.046, 0), box(0.006, 0.036, 0.006, 0, 0.022, 0), new T.CylinderGeometry(0.0125, 0.0125, 0.007, 10).rotateX(Math.PI / 2).translate(0, 2.098, 0)].map((g) => g.toNonIndexed()));
const post = () => merged([box(0.026, 2.07, 0.034, 0, 1.06, 0), box(0.010, 0.16, 0.05, 0.010, HANDLE_Y, 0)].map((g) => g.toNonIndexed()));
function handle() {
  const c = new T.CatmullRomCurve3([[0, -0.075, 0.016], [0, -0.072, 0.040], [0, -0.045, 0.052], [0, 0, 0.054], [0, 0.045, 0.052], [0, 0.072, 0.040], [0, 0.075, 0.016]].map((p) => new T.Vector3(...p)));
  const g = new T.TubeGeometry(c, 14, 0.0075, 8), plate = (y) => new T.CylinderGeometry(0.014, 0.016, 0.004, 12).rotateX(Math.PI / 2).translate(0, y, 0.0185);
  const one = merged([g, plate(-0.075), plate(0.075)].map((q) => q.toNonIndexed())).translate(-0.004, HANDLE_Y, 0), back = one.clone().rotateY(Math.PI); return merged([one, back]);
}

/** Every gate made of the same iron, drawn together. `list`: [{ i, at:[x, y, z] }] where at is the foot of the hinge side. */
export class Gates {
  constructor(list, mats, group, { shadow = true } = {}) {
    this.list = list; this.was = list.map(() => -1); this.M = new T.Matrix4(); this.R = new T.Matrix4();
    this.bars = list.map((g) => bars(GAPS[g.i])); let b = 0, u = 0; this.b0 = this.bars.map((l) => { const k = b; b += l.length * 3; return k; }); this.u0 = list.map((g) => { const k = u; u += GAPS[g.i]; return k; });
    const inst = (g, m, n, name) => { if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const o = new T.InstancedMesh(g, m, n); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; o.name = name; group.add(o); return o; };
    this.bar = inst(barGeometry(), mats.bar, b, 'gate bars'); this.pin = inst(rivet(), mats.pin, b, 'gate pins'); this.up = inst(upright(), mats.upright, u, 'gate uprights'); this.post = inst(post(), mats.post ?? mats.upright, list.length, 'gate posts'); this.grip = inst(handle(), mats.handle, list.length, 'gate handles');
  }
  /** Poses one gate. Does nothing when it has not moved, so a parked gate is the same picture every frame. */
  set(k, open) {
    if (this.was[k] === open) return; this.was[k] = open;
    const { i, at: [x, y, z] } = this.list[k], p = pose(i, open), { M, R } = this, first = 0.006; let n = this.b0[k];
    for (const b of this.bars[k]) {
      const half = b.from === 0 || b.to === 0, a = b.way * (Math.PI / 2 - p.lean), len = half ? p.h / 2 : p.h, off = half ? (b.to ? 1 : -1) * p.s : 0;
      for (const Y of BANDS) {
        // Bars leaning one way lie in front of the bars leaning the other way, a finger's width apart.
        const cx = x + first + b.j * p.s + off, cy = y + Y + (half ? (b.to ? 1 : -1) * b.way * p.rise / 2 : 0);
        R.makeRotationZ(-a); M.makeScale(1, len, 1); M.premultiply(R).setPosition(cx, cy, z + b.way * 0.0028); this.bar.setMatrixAt(n, M);
        M.identity().setPosition(x + first + b.j * p.s, y + Y, z); this.pin.setMatrixAt(n, M); n++;
      }
    }
    for (let j = 0; j < p.n; j++) this.up.setMatrixAt(this.u0[k] + j, M.identity().setPosition(x + first + j * p.s, y, z));
    M.identity().setPosition(x + first + p.n * p.s - 0.014, y, z); this.post.setMatrixAt(k, M); this.grip.setMatrixAt(k, M);
    for (const o of [this.bar, this.pin, this.up, this.post, this.grip]) o.instanceMatrix.needsUpdate = true;
  }
}
export function landingGates(M, group) {
  const list = []; for (let f = 0; f < FLOORS; f++) for (const L of LIFTS) list.push({ i: LIFTS.indexOf(L), at: [L.x - L.gateW / 2, FLOOR_Y[f], GATE_Z - 0.0385] });
  return new Gates(list, { bar: M.m.iron, pin: M.m.brass, upright: M.m.iron, handle: M.m.brass }, group);
}
