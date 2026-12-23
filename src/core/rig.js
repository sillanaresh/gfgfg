// The camera. A pose is: a point looked at, two angles, the height of the picture at that point, and a lens.
// Blending poses that way makes the long flight from "whole building" to "one face" feel like a crane, not a zoom.
import * as T from '../../vendor/three.js';
import { FLOOR_Y, CENTRE_X, FLOORS, HEAD_Y } from '../layout.js';

const V = T.Vector3, rad = T.MathUtils.degToRad, clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
const pose = (x, y, z, yaw, pitch, h, fov) => ({ at: new V(x, y, z), yaw, pitch, h: Math.log(h), fov });
const copy = (p) => ({ ...p, at: p.at.clone() });
function mix(a, b, k) { return { at: a.at.clone().lerp(b.at, k), yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k, pitch: lerp(a.pitch, b.pitch, k), h: lerp(a.h, b.h, k), fov: lerp(a.fov, b.fov, k) }; }
const smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);

export class Rig {
  constructor(camera, clock) {
    this.camera = camera; this.clock = clock;
    this.mode = 'section'; this.floor = 0; this.car = null;
    this.user = { x: 0, y: 0, yaw: 0, pitch: 0, zoom: 1 };  // what the player has dragged and pinched
    this.sway = 1;                                           // how much a hand holds the camera
    this.now = pose(CENTRE_X, 13.6, -3, 0, 0.03, 34, 14);
    this.from = null; this.k = 1; this.dur = 1.6;
    this.follow = null;                                       // () => {x, y, z} the landing view leans towards
    this.onMode = null;
    this.apply(this.now);
  }

  #go(mode, dur, cut) {
    this.from = cut ? null : copy(this.now); this.k = cut ? 1 : 0; this.dur = dur;
    this.user = { x: 0, y: 0, yaw: 0, pitch: 0, zoom: 1 };
    const changed = mode !== this.mode; this.mode = mode;
    if (changed) this.onMode?.(mode);
    return new Promise((res) => { this.done?.(); this.done = res; if (cut) { this.done = null; res(); } });
  }
  /** The cut-open building. Everything, or `h` metres of it round (x, y). */
  section({ x = null, y = null, h = null, dur = 2.2, cut = false } = {}) { this.sec = { x, y, h }; return this.#go('section', dur, cut); }
  landing(floor, { x = null, dur = 1.8, cut = false } = {}) { this.floor = floor; this.lx = x; return this.#go('landing', dur, cut); }
  ride(i, { dur = 1.4, cut = false } = {}) { this.car = i; return this.#go('ride', dur, cut); }
  /** A staged shot: positions in metres, moving from pos/look to `to`/`lookTo` over `dur` seconds. */
  shot({ pos, look, fov = 28, to = null, lookTo = null, fovTo = null, dur = 6, blend = 0, sway = 1 }) {
    this.shotAt = { a: Rig.pose(pos, look, fov), b: Rig.pose(to ?? pos, lookTo ?? look, fovTo ?? fov), t: 0, dur }; this.sway = sway;
    return this.#go('shot', blend || 0.001, !blend);
  }
  static pose(pos, look, fov) {
    const p = new V(...pos), l = new V(...look), d = p.clone().sub(l), r = d.length();
    return { at: l, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y / r, -1, 1)), h: Math.log(2 * r * Math.tan(rad(fov) / 2)), fov };
  }

  drag(dx, dy) {
    const u = this.user, H = Math.exp(this.now.h), px = H / innerHeight;
    if (this.mode === 'section') { u.x -= dx * px; u.y += dy * px; }
    else if (this.mode === 'landing') { u.x = clamp(u.x - dx * px, -7, 7); u.pitch = clamp(u.pitch + dy * 0.0012, -0.1, 0.22); }
    else if (this.mode === 'ride') { u.yaw = clamp(u.yaw - dx * 0.003, -1.1, 1.1); u.pitch = clamp(u.pitch + dy * 0.002, -0.35, 0.35); }
  }
  zoom(k) { this.user.zoom = clamp(this.user.zoom * k, this.mode === 'section' ? 0.16 : 0.6, this.mode === 'section' ? 1.35 : 1.5); }

  #want(dt) {
    const a = this.camera.aspect, u = this.user;
    if (this.mode === 'section') {
      const s = this.sec ?? {}, whole = Math.max(HEAD_Y + 6.5, 27.5 / a), narrow = a < 0.75 ? (HEAD_Y + 6) : whole;
      const h = (s.h ?? narrow) * u.zoom;
      return pose((s.x ?? (a < 0.75 ? 0.4 : CENTRE_X)) + u.x, clamp((s.y ?? 14.2) + u.y, 0, 31), -3, 0, 0.035, h, 14);
    }
    if (this.mode === 'landing') {
      const y = FLOOR_Y[this.floor], f = this.follow?.(), x = (this.lx ?? (f ? clamp(f.x * 0.55 - 0.1, -3.4, 3.4) : -0.3)) + u.x;
      return pose(x, y + 1.42, -2.6, -0.05, 0.045 + u.pitch, (a < 0.8 ? 4.6 : 3.7) * u.zoom, 30);
    }
    if (this.mode === 'ride' && this.car) {
      const c = this.car, x = c.x + (c.shake?.[0] ?? 0), y = c.y + (c.shake?.[1] ?? 0);
      const yaw = Math.PI + 0.16 + u.yaw, eye = new V(x + 0.42, y + 1.56, -5.52);
      const look = eye.clone().add(new V(-Math.sin(yaw), -0.03 - u.pitch, -Math.cos(yaw)).multiplyScalar(2));
      return Rig.pose(eye.toArray(), look.toArray(), a < 0.8 ? 74 : 60);
    }
    if (this.mode === 'shot') { const s = this.shotAt; s.t += dt; return mix(s.a, s.b, smooth(clamp(s.t / s.dur, 0, 1))); }
    return this.now;
  }

  update(dt) {
    const want = this.#want(dt);
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.dur);
      this.now = mix(this.from, want, smooth(this.k));
      if (this.k === 1) { const d = this.done; this.done = null; d?.(); }
    } else if (this.mode === 'ride' || this.mode === 'shot') this.now = want;
    else this.now = mix(this.now, want, 1 - Math.exp(-dt * 7));
    this.apply(this.now);
  }

  apply(p) {
    const c = this.camera, t = this.clock?.t ?? 0, H = Math.exp(p.h), d = H / (2 * Math.tan(rad(p.fov) / 2));
    const w = this.sway * 0.0016, yaw = p.yaw + w * (Math.sin(t * 0.61) + 0.6 * Math.sin(t * 1.37 + 2)), pitch = p.pitch + w * (Math.sin(t * 0.47 + 1) + 0.5 * Math.sin(t * 1.13));
    c.position.set(p.at.x + Math.sin(yaw) * Math.cos(pitch) * d, p.at.y + Math.sin(pitch) * d, p.at.z + Math.cos(yaw) * Math.cos(pitch) * d);
    c.lookAt(p.at); 
    if (Math.abs(c.fov - p.fov) > 1e-4) c.fov = p.fov;
    c.near = clamp(d * 0.02, 0.04, 20); c.far = d + 700; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
