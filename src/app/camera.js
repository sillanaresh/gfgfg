// The camera operator: follows you around, films the ride, circles the tower.
import * as T from '../../vendor/three.js';
import { CAB, CAR_X, CEIL, FLOORS, floorY } from '../config.js';

const clamp = T.MathUtils.clamp, rad = T.MathUtils.degToRad;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export class Director {
  constructor(camera, dom) {
    this.camera = camera;
    this.mode = 'floor';
    this.floor = 10;
    this.pos = V(0, 40, 9.6); this.look = V(0, 40, 0); this.fov = 55; this.near = 0.08;
    this.soft = 0.35; // seconds the camera takes to catch up
    this.yaw = 0; this.pitch = 0; this.zoom = 0; this.pan = 0;
    this.gYaw = 0; this.gPitch = 0; this.gZoom = 0; this.gPan = 0;
    this.shift = 0; this.az = 0.5; this.el = 0.06; this.dist = 1; this.gAz = 0.5; this.gEl = 0.06; this.gDist = 1; this.spin = 0;
    this.mx = 0; this.my = 0; this.sx = 0; this.sy = 0;
    this.glide = 0.55; this.arrive = 0; this.car = 0; this.side = 1;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t = 0;
    this.listen(dom);
  }

  listen(dom) {
    const pts = new Map(); let moved = 0, pinch = 0, down = 0;
    dom.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; down = performance.now(); dom.setPointerCapture?.(e.pointerId); });
    dom.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') { this.mx = (e.clientX / innerWidth) * 2 - 1; this.my = (e.clientY / innerHeight) * 2 - 1; }
      const p = pts.get(e.pointerId);
      if (!p) { this.onHover?.(e); return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.wheel((pinch - d) * 2.2);
        pinch = d; moved = 99; return;
      }
      if (moved < 6) return;
      const k = 2.2 / Math.min(innerWidth, 1100);
      if (this.mode === 'tower') { this.gAz -= dx * k * 1.4; this.gEl = clamp(this.gEl + dy * k * 0.7, -0.12, 1.15); this.idle = 0; }
      else { this.gYaw = clamp(this.gYaw + dx * k, -2.6, 2.6); this.gPitch = clamp(this.gPitch + dy * k * 0.6, -0.55, 0.6); }
    });
    const up = (e) => { const had = pts.delete(e.pointerId); pinch = 0; if (had && moved < 7 && performance.now() - down < 600 && e.type === 'pointerup') this.onTap?.(e); };
    dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
    dom.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel(e.deltaY * (e.deltaMode ? 30 : 1)); }, { passive: false });
  }
  wheel(d) {
    if (this.mode === 'tower') this.gDist = clamp(this.gDist * Math.exp(d * 0.0011), 0.36, 1.5);
    else this.gZoom = clamp(this.gZoom - d * 0.0011, 0, 1);
  }

  set(mode, opts = {}) { this.mode = mode; Object.assign(this, opts); }
  level() { this.gYaw = 0; this.gPitch = 0; }
  cut() { this.snap = true; }

  // f: { floor, player:{x,y,z}|null, view, car:{x,y}, moving }
  update(dt, f) {
    const { camera } = this, aspect = camera.aspect, k = 1 - Math.exp(-dt * 7);
    this.t += dt;
    this.sx += (this.mx - this.sx) * k * 0.4; this.sy += (this.my - this.sy) * k * 0.4;
    for (const [a, g] of [['yaw', 'gYaw'], ['pitch', 'gPitch'], ['zoom', 'gZoom'], ['pan', 'gPan'], ['az', 'gAz'], ['el', 'gEl'], ['dist', 'gDist']]) this[a] += (this[g] - this[a]) * k;
    const wide = (h, lo, hi) => clamp(T.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(h) / 2) / aspect)), lo, hi);
    let pos, look, fov, near = 0.08, soft = 0.42;
    const sway = this.calm ? 0 : 1, sx = Math.sin(this.t * 0.31) * sway, sy = Math.sin(this.t * 0.23 + 1) * sway;

    if (this.mode === 'floor') {
      const y = floorY(this.floor), v = f.view ?? {}, tall = aspect < 0.9, p = f.player;
      const follow = tall ? 0.95 : aspect < 1.3 ? 0.75 : 0.6, lim = tall ? 9.5 : 8;
      // Looking in on a floor: glide slowly from one side of the room to the other.
      if (!p) { this.glide += dt * (this.gYaw || this.calm ? 0 : 0.16); this.gPan = Math.sin(this.glide) * (tall ? 7.5 : 5.2); }
      const fx = clamp((p ? p.x * follow : this.pan), -lim, lim);
      const eye = V(fx + this.sx * 0.3 * sway + sx * 0.03, y + (v.y ?? 1.74) - this.sy * 0.12 * sway + sy * 0.015, v.z ?? 9.55);
      const turn = this.yaw - (p ? (tall ? 0 : clamp((p.x - fx) * 0.12, -0.42, 0.42)) : this.pan * (tall ? 0.045 : 0.09));
      const dir = V(-Math.sin(turn) * Math.cos(this.pitch), Math.sin(this.pitch - 0.012 - (v.tilt ?? 0) - (tall ? 0.15 : 0)), -Math.cos(turn) * Math.cos(this.pitch));
      pos = eye.clone(); look = eye.clone().addScaledVector(dir, 8);
      fov = wide(88, 50, 74);
      const z = this.zoom * this.zoom * (3 - 2 * this.zoom);
      if (z > 0.002) {
        // Close-up: circle round whoever we follow.
        const c = p ? V(p.x, y + 1.18, p.z) : V(fx, y + 1.3, 4), d = tall ? 3.4 : 2.9;
        const o = V(c.x + Math.sin(this.yaw) * d, clamp(y + 1.5 - this.pitch * 1.6, y + 0.25, y + CEIL - 0.3), c.z + Math.cos(this.yaw) * d);
        o.x = clamp(o.x, -11.5, 11.5); o.z = clamp(o.z, 0.35, 9.7);
        pos.lerp(o, z); look.lerp(c, z); fov = T.MathUtils.lerp(fov, 46, z);
      }
      if (this.arrive > 0) { soft = 0.42 + this.arrive * 0.75; this.arrive = Math.max(0, this.arrive - dt * 0.42); }
    } else if (this.mode === 'boarding') {
      const y = floorY(this.floor), x = CAR_X[this.car], s = x > 0 ? -1 : 1;
      pos = V(x + s * 1.15, y + 1.62, 5.6); look = V(x, y + 1.3, -1.2); fov = wide(58, 40, 62); soft = 0.85;
    } else if (this.mode === 'inside') {
      // Filmed through the closed doors: everything nearer than the cab is cut away.
      const c = f.car, tall = aspect < 0.9;
      const e = c.y + 1.4 - this.sy * 0.12 + this.pitch * -0.8; // kept level so the cut through the cab is straight
      pos = V(c.x + this.sx * 0.35 * sway + this.yaw * -1.1 + sx * 0.03, e, tall ? 2.7 : 2.05); look = V(c.x - this.sx * 0.08, e, -2.4); fov = tall ? 46 : 42;
      near = pos.z + 0.6; soft = 0;
    } else if (this.mode === 'outside') {
      const c = f.car, a = this.side * 0.38 + this.yaw * -1 + sx * 0.06, d = (aspect < 0.9 ? 9.4 : 7.8) * (1 - this.zoom * 0.45);
      pos = V(c.x + Math.sin(a) * d, c.y + 2.0 + this.pitch * 3 + (f.v ?? 0) * -0.14, CAB.z - Math.cos(a) * d); look = V(c.x, c.y + 1.2 + (f.v ?? 0) * 0.05, CAB.z); fov = 42; soft = 0.12;
    } else {
      // The whole tower.
      this.idle = (this.idle ?? 0) + dt; if (this.idle > 6 && !this.calm) this.gAz += dt * 0.025;
      const fit = Math.max(1, 0.72 / aspect), d = 142 * fit * this.dist, h = floorY(FLOORS) * 0.5 + 5;
      const ty = T.MathUtils.lerp(f.focusY ?? h, h, clamp((this.dist - 0.36) / 0.5, 0, 1));
      pos = V(Math.sin(this.az) * Math.cos(this.el) * d, Math.max(1.2, ty + Math.sin(this.el) * d), 3.6 + Math.cos(this.az) * Math.cos(this.el) * d); look = V(0, ty, 3.6); fov = 42; near = 1; soft = 0.12;
    }
    if (this.snap || soft === 0) { this.pos.copy(pos); this.look.copy(look); this.fov = fov; this.vel = null; this.snap = false; }
    else {
      // Critically damped springs, so moves start and stop gently.
      this.vel ??= { p: V(), l: V(), f: 0 };
      const w = 2 / soft, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const spring = (cur, goal, vel) => { const c = cur - goal, t = (vel + w * c) * dt; return [goal + (c + t) * e, (vel - w * t) * e]; };
      for (const a of ['x', 'y', 'z']) { [this.pos[a], this.vel.p[a]] = spring(this.pos[a], pos[a], this.vel.p[a]); [this.look[a], this.vel.l[a]] = spring(this.look[a], look[a], this.vel.l[a]); }
      [this.fov, this.vel.f] = spring(this.fov, fov, this.vel.f);
    }
    camera.position.copy(this.pos); camera.lookAt(this.look);
    const far = this.mode === 'tower' ? 2400 : 1400;
    // The frame slides aside smoothly when a panel opens.
    this.shiftX = Math.abs((this.shiftX ?? this.shift) - this.shift) < 0.5 ? this.shift : this.shiftX + (this.shift - this.shiftX) * k;
    const lift = this.mode === 'tower' ? 42 : 0, key = `${this.shiftX}|${lift}`;
    if (key !== this.wasShift || this.wasW !== innerWidth || this.wasH !== innerHeight) { this.wasShift = key; this.wasW = innerWidth; this.wasH = innerHeight; if (this.shiftX || lift) camera.setViewOffset(innerWidth, innerHeight, this.shiftX, lift, innerWidth, innerHeight); else camera.clearViewOffset(); }
    if (camera.fov !== this.fov || camera.near !== near || camera.far !== far) { camera.fov = this.fov; camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
}
