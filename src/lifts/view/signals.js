// Bell pushes that go in and light up, and the needles that follow the lifts round the dials.
import * as T from '../../../vendor/three.js';
import { FLOORS, FLOOR_Y, GATE_Z, LIFTS } from '../../layout.js';
import { PLATE, PUSH } from '../sim/places.js';
import { merged } from './parts.js';

const DIAL = { y: 2.235, z: GATE_Z + 0.0195 };
export const dialAngle = (y) => { let f = 0; while (f < FLOORS - 2 && y > FLOOR_Y[f + 1]) f++; const k = f + (y - FLOOR_Y[f]) / (FLOOR_Y[f + 1] - FLOOR_Y[f]); return Math.PI * (1 - (0.055 + 0.89 * Math.min(1.02, Math.max(-0.02, k / 7)))); };
const plain = (g) => (g.index ? g.toNonIndexed() : g);
export const capGeometry = (r = 0.0135, h = 0.008) => plain(new T.LatheGeometry([[0, h], [r * 0.7, h * 0.95], [r * 0.95, h * 0.7], [r, h * 0.3], [r, -0.004]].map(([x, y]) => new T.Vector2(x, y)).reverse(), 18).rotateX(Math.PI / 2));
/** A ring of light round a push. Dark amber glass when off. */
export const lensMaterial = () => new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
export const LIT = new T.Color(2.6, 1.25, 0.28), DARK = new T.Color(0.05, 0.022, 0.008);

export class Signals {
  constructor(ctx, lifts, M, group) {
    this.lifts = lifts; this.M = new T.Matrix4(); this.n = FLOORS * 9; this.press = new Float32Array(this.n); this.lit = new Float32Array(this.n).fill(-1); this.shown = new Float32Array(this.n).fill(-1);
    const add = (g, m, n, name) => { const o = new T.InstancedMesh(g, m, n); o.receiveShadow = true; o.frustumCulled = false; o.name = name; group.add(o); return o; };
    this.caps = add(capGeometry(), M.m.ivory, this.n, 'bell pushes'); this.ring = add(plain(new T.TorusGeometry(0.0158, 0.0017, 6, 24)), lensMaterial(), this.n, 'bell lights');
    const red = new T.Color(0xb02a1c), white = new T.Color(0xffffff);
    for (let k = 0; k < this.n; k++) { const [x, y, z] = this.#at(k); this.ring.setMatrixAt(k, this.M.makeTranslation(x, y, z + 0.0015)); this.ring.setColorAt(k, DARK); this.caps.setColorAt(k, k % 3 === 2 ? red : white); }
    const r = 0.185, needle = merged([new T.BoxGeometry(r, 0.0052, 0.0022).translate(r / 2 - 0.02, 0, 0), new T.ConeGeometry(0.009, 0.03, 3).rotateZ(-Math.PI / 2).translate(r - 0.018, 0, 0), new T.CylinderGeometry(0.017, 0.019, 0.010, 20).rotateX(Math.PI / 2), new T.SphereGeometry(0.007, 10, 6).translate(0, 0, 0.005)].map(plain));
    this.needles = add(needle, M.m.black, FLOORS * 3, 'needles'); this.needles.castShadow = true;
    this.angle = lifts.cars.map((c) => dialAngle(c.y)); this.spin = [0, 0, 0]; this.drawn = [NaN, NaN, NaN];
    ctx.bus.on('bell', ({ floor, i = 1, dir }) => { this.press[(floor * 3 + i) * 3 + (dir < 0 ? 1 : 0)] = 1; });
  }
  #at(k) { const push = k % 3, i = ((k / 3) | 0) % 3, f = (k / 9) | 0; return [PLATE[i].x, FLOOR_Y[f] + PLATE[i].y + PUSH[push], PLATE[i].z - 0.0085]; }
  update(dt) {
    const { M, lifts } = this; let caps = false, rings = false;
    const want = new Uint8Array(FLOORS * 2); for (const c of lifts.calls) if (!c.done) want[c.floor * 2 + (c.dir < 0 ? 1 : 0)] = 1;
    for (let k = 0; k < this.n; k++) {
      const push = k % 3, f = (k / 9) | 0, on = push < 2 && want[f * 2 + push] ? 1 : 0;
      if (this.press[k] > 0) this.press[k] = Math.max(0, this.press[k] - dt * 3.2);
      const p = Math.min(1, this.press[k] * 2.2);
      if (p !== this.shown[k]) { this.shown[k] = p; const [x, y, z] = this.#at(k); this.caps.setMatrixAt(k, M.makeTranslation(x, y, z - p * 0.0055)); caps = true; }
      if (on !== this.lit[k]) { this.lit[k] = on; this.ring.setColorAt(k, on ? LIT : DARK); rings = true; }
    }
    if (caps) this.caps.instanceMatrix.needsUpdate = true;
    if (rings) this.ring.instanceColor.needsUpdate = true;
    // The needle hangs on a cord, so it follows a little late and shivers when the lift stops.
    let turned = false;
    lifts.cars.forEach((c, i) => {
      const h = Math.min(dt, 0.05) / 4; for (let n = 0; n < 4; n++) { this.spin[i] += ((dialAngle(c.y) - this.angle[i]) * 420 - this.spin[i] * 13) * h; this.angle[i] += this.spin[i] * h; }
      if (Math.abs(this.angle[i] - this.drawn[i]) < 1e-5) return; this.drawn[i] = this.angle[i]; turned = true;
      for (let f = 0; f < FLOORS; f++) this.needles.setMatrixAt(f * 3 + i, M.makeRotationZ(this.angle[i]).setPosition(LIFTS[i].x, FLOOR_Y[f] + DIAL.y, DIAL.z));
    });
    if (turned) this.needles.instanceMatrix.needsUpdate = true;
  }
}
