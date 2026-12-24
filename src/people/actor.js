// One person's body, solved every frame: recorded motion first, then feet that stay where they were put,
// then a hand on the thing it is reaching for, then the head and eyes.
import * as T from '../../vendor/three.js';
import { B, BODY, newPose, clamp, ease, lerp, wrap, damp, qmul, qrot, qnlerp, qaxis, qeuler, qfrom, qconj, qset, sin, cos, hypot, atan2, sqrt, PI, max, min, abs } from './pose.js';
import { FlatSkeleton } from './model.js';
import { styleOf } from './style.js';

const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 0, 10, 11, 12, 3, 14, 15, 16, 0, 18, 19, 20];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'], RAD = PI / 180;
const q1 = new Float32Array(4), q2 = new Float32Array(4), q3 = new Float32Array(4), v1 = new Float32Array(3), v2 = new Float32Array(3);
const UP = [[1, 10], [14, 18]];                                // spine, neck, head and both arms: what a gesture may move
// Which recording each gesture borrows, and how much of it.
const GEST = { talk: ['talk_a', 'talk_b', 'talk_c'], wave: ['wave'], laugh: ['laugh_a', 'laugh_b'], point: ['talk_b'], shrug: ['talk_c'], offer: ['talk_a'], count: ['talk_c'], conduct: ['talk_a'], crossarms: ['idle_folded'], lean: ['idle_strut'], think: ['idle_folded'], lookup: ['idle_lookup'], dance: ['walk_raised'] };

export class Actor {
  constructor(body, model, clips, material, scale, seed) {
    Object.assign(this, { body, model, clips, scale, style: styleOf(body.who), pose: newPose(), n: model.n });
    this.R = new Float32Array(model.n * 4); this.P = new Float32Array(model.n * 3); this.map = BODY.map((k) => model.id[k]);
    this.len = (k) => hypot(model.J[model.id[k] * 3] - model.J[model.parent[model.id[k]] * 3], model.J[model.id[k] * 3 + 1] - model.J[model.parent[model.id[k]] * 3 + 1], model.J[model.id[k] * 3 + 2] - model.J[model.parent[model.id[k]] * 3 + 2]);
    this.shinL = this.len('shinL'); this.footL = this.len('footL'); this.leg = this.shinL + this.footL;            // clips are in leg lengths, measured between the two hip joints
    this.mid = [0, 1, 2].map((i) => (model.J[model.id.thighL * 3 + i] + model.J[model.id.thighR * 3 + i]) / 2 - model.J[model.id.hips * 3 + i]); this.midY = model.J[model.id.thighL * 3 + 1]; this.farm = this.len('farmL'); this.hand = this.len('handL');
    this.skel = new FlatSkeleton(model.n); this.group = new T.Group(); this.mesh = {};
    for (const k of ['lod0', 'lod1']) {
      if (!model.geo[k]) continue; const m = new T.SkinnedMesh(model.geo[k], material); m.bindMode = 'detached'; m.bind(this.skel, new T.Matrix4());
      m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.35); m.castShadow = m.receiveShadow = true; m.visible = false; this.mesh[k] = m; this.group.add(m);
    }
    this.group.scale.setScalar(scale); this.material = material;
    const r = (k) => { const s = Math.sin((seed + k) * 91.7) * 43758.5; return s - Math.floor(s); }; this.rnd = r; this.roll = seed * 100;
    this.phase = r(1); this.t = r(2) * 40; { const calm = this.style.idle.filter((n) => !n.startsWith('wait')); this.idle = calm[Math.floor(r(3) * calm.length)] ?? 'idle_neutral'; } this.idle2 = null; this.idleK = 0; this.nextIdle = 5 + r(4) * 14;
    this.walkW = 0; this.runW = 0; this.gest = null; this.gestW = 0; this.gestT = 0; this.sitK = 0; this.floorK = 0; this.lieK = 0; this.y = body.pos[1]; this.bob = 0; this.bobV = 0; this.lean = 0; this.leanA = 0; this.drop = 0;
    this.feet = ['L', 'R'].map((s) => ({ s, on: false, x: 0, z: 0, ry: 0, ox: 0, oz: 0, or: 0, step: 1, x0: 0, z0: 0, r0: 0, fresh: true, g: 0 }));
    this.yaw = 0; this.pitch = 0; this.eyeX = 0; this.eyeY = 0; this.blink = 1 + r(5) * 4; this.talk = 0; this.sayUntil = 0; this.mouth = 0; this.saccade = 0; this.restless = r(6) * 10;
    this.reach = { L: 0, R: 0 }; this.held = null;
  }
  random() { return this.rnd(++this.roll); }

  update(dt, t, near, ground, inCar) {
    const { body: b, clips: C, pose, style: S, scale: k } = this, V = hypot(b.vel[0], b.vel[1]) / k, L = this.leg; this.t += dt;
    if (dt <= 0) { this.place(); return; }
    /* --- whole-body motion ------------------------------------------------ */
    const walk = C.all[S.walk], Vc = max(0.25, walk.speed * L), seated = b.stance === 'sit' || b.stance === 'floor' || b.stance === 'lie';
    this.walkW = damp(this.walkW, seated ? 0 : clamp(V / (0.6 * Vc)), V > 0.05 ? 0.22 : 0.3, dt); if (this.walkW < 0.004) this.walkW = 0;
    const run = C.all[S.run], Vr = max(0.8, run.speed * L); this.runW = damp(this.runW, S.run !== S.walk ? ease((V - max(1.75, Vc * 1.35)) / 0.7) : 0, 0.35, dt); if (this.runW < 0.004) this.runW = 0;
    const cyc = lerp(V / (Vc * max(0.6, min(1, V / (0.6 * Vc) || 1)) * walk.dur), V / (max(Vr, V * 0.72) * run.dur), this.runW); this.phase = (this.phase + dt * (V > 0.03 ? max(cyc, 0.32 / walk.dur) : 0)) % 1;
    /* Calm poses hold; a "wait" recording is a fidget: craning to look, shifting about, played once and softened, then calm again. */
    if (this.t > this.nextIdle && S.idle.length > 1 && !this.idle2) { this.idle2 = S.idle[(S.idle.indexOf(this.idle) + 1 + Math.floor(this.random() * (S.idle.length - 1))) % S.idle.length]; this.idleK = 0; this.idleT = 0; }
    C.mix(pose, this.idle, this.t, 1);
    if (this.idle2) {
      const fid = this.idle2.startsWith('wait'), d = C.all[this.idle2].dur; this.idleT += dt; if (fid) this.idleK = clamp(min(this.idleT, d * 0.96 - this.idleT) / 1.2); else this.idleK = clamp(this.idleT / 1.1); C.mix(pose, this.idle2, fid ? this.idleT : this.t, ease(this.idleK) * (fid ? 0.6 : 1));
      if (fid ? this.idleT > d * 0.95 : this.idleK >= 1) { if (!fid) this.idle = this.idle2; this.idle2 = null; this.nextIdle = this.t + 6 + this.random() * 14; }
    }
    if (this.walkW) C.mix(pose, S.walk, this.phase * walk.dur, this.walkW);
    if (this.runW) C.mix(pose, S.run, this.phase * run.dur, this.runW * this.walkW);
    /* sitting: the recording of someone lowering themselves, then their usual seat */
    const sit = b.stance === 'sit', down = C.all[S.down]; this.sitK = clamp(this.sitK + (sit ? dt / down.dur : -dt / 0.95));
    if (this.sitK > 0) { const e = this.sitK; C.mix(pose, S.down, e * down.dur, ease(e * 5)); if (e > 0.75) C.mix(pose, S.sit, this.t, ease((e - 0.75) * 4)); const h = ease(e * 1.05), seat = ((b.seat ?? 0.43) + 0.075) / k / L; pose.hip[1] = lerp(pose.hip[1], seat, h); pose.hip[2] = lerp(pose.hip[2], -(b.w?.cast?.seatBack ?? 0.42) / k / L, h); pose.hip[0] *= 1 - h; }
    this.floorK = clamp(this.floorK + (b.stance === 'floor' ? dt / 1.3 : -dt / 1.1)); if (this.floorK > 0) { C.mix(pose, 'floor_a', this.t, ease(this.floorK)); }
    this.lieK = clamp(this.lieK + (b.stance === 'lie' ? dt / 1.6 : -dt / 1.4));
    /* gestures and talk sit on top, on the upper half only */
    const saying = t < this.sayUntil, g = b.gesture?.name && GEST[b.gesture.name] ? b.gesture.name : saying ? 'talk' : null;
    if (g && g !== this.gest && this.gestW < 0.05) { this.gest = g; const l = GEST[g]; this.gclip = l[Math.floor(this.random() * l.length)]; this.gestT = g === 'talk' ? this.random() * 2 : 0; this.glong = g === 'talk' ? 0.34 : ['offer', 'point', 'shrug', 'count'].includes(g) ? 0.6 : 0.85; }
    this.gestW = damp(this.gestW, g && g === this.gest ? this.glong : 0, 0.45, dt); if (this.gestW < 0.01) this.gestW = 0;
    if (this.gestW) { const c = C.all[this.gclip]; this.gestT += dt; let q = this.gestT; if (!c.loop) { const m = c.dur * 2; q %= m; if (q > c.dur) q = m - q; } for (const [a, z] of UP) C.mix(pose, this.gclip, q, this.gestW * (1 - this.walkW * 0.5), a, z); }

    /* --- how they hold themselves ----------------------------------------- */
    const p = S.posture, st = p.stoop * RAD, breath = sin(this.t * 1.55) * 0.012 * (1 + V * 0.4); this.add(B.spine1, st * 0.35, 0, 0); this.add(B.spine2, st * 0.35 + breath, 0, 0); this.add(B.chest, st * 0.3 - breath * 0.6, 0, 0);
    this.add(B.neck, p.neck * RAD, 0, 0); this.add(B.head, -(p.neck + p.stoop * 0.8) * RAD - p.head * RAD * 0.5, 0, 0); if (p.arms) { this.add(B.uarmL, 0, 0, p.arms * RAD); this.add(B.uarmR, 0, 0, -p.arms * RAD); }
    this.bobV += (-this.bob * 90 - this.bobV * 13 - (b.acc[1] ?? 0) * 0.62) * dt; this.bob += this.bobV * dt;                // knees give when a lift moves off
    /* reaching past arm's length leans the whole body */
    const re = b.reach, side = re?.hand; this.leanA = damp(this.leanA, re ? this.wantLean ?? 0 : 0, 0.25, dt); if (this.leanA > 0.003) { const a = this.leanDir ?? 0; for (const j of [B.spine1, B.spine2, B.chest]) this.add(j, cos(a) * this.leanA / 3, 0, -sin(a) * this.leanA / 3); }

    /* --- the head follows the eyes ---------------------------------------- */
    let yw = 0, pt = 0; const eyeH = this.model.J[this.model.id.eyeL * 3 + 1];
    if (b.look) { const dx = (b.look[0] - b.pos[0]) / k, dz = (b.look[2] - b.pos[2]) / k, c = cos(b.ry), s = sin(b.ry), lx = dx * c - dz * s, lz = dx * s + dz * c, dy = (b.look[1] - b.pos[1]) / k - (pose.hip[1] * L - this.midY) - eyeH; yw = atan2(lx, lz); pt = atan2(dy, hypot(lx, lz)); if (abs(yw) > 1.9) { yw = 0; pt = 0; } } else { this.saccade -= dt; if (this.saccade < 0) { this.saccade = 1.5 + this.random() * 5; this.gx = (this.random() - 0.5) * 0.9 * S.sway; this.gy = (this.random() - 0.6) * 0.28; } yw = (this.gx ?? 0) * (1 - this.walkW * 0.7); pt = (this.gy ?? 0); }
    yw = clamp(yw, -1.35, 1.35); pt = clamp(pt, -0.7, 0.7); this.yaw = damp(this.yaw, clamp(yw * 0.82, -1.05, 1.05), 0.42, dt); this.pitch = damp(this.pitch, clamp(pt * 0.75, -0.5, 0.5), 0.42, dt); this.eyeX = damp(this.eyeX, clamp(yw - this.yaw, -0.42, 0.42), 0.06, dt); this.eyeY = damp(this.eyeY, clamp(pt - this.pitch, -0.25, 0.25), 0.06, dt);
    this.add(B.chest, 0, this.yaw * 0.12, 0); this.add(B.neck, -this.pitch * 0.35, this.yaw * 0.36, 0); this.add(B.head, -this.pitch * 0.65, this.yaw * 0.52, this.yaw * -0.05);

    /* --- where the body is ------------------------------------------------- */
    this.y = b.stance === 'stairs' || abs(this.y - b.pos[1]) > 0.004 && !inCar && abs(this.y - b.pos[1]) < 0.6 ? damp(this.y, b.pos[1], 0.28, dt) : b.pos[1];
    this.fk(); this.legs(dt, ground, V, inCar); if (re) this.arm(side, re, dt); else this.reachOff(dt); this.carry(re ? side : null, dt);
    this.rest(near, t, saying, dt); this.write(); this.place();
  }

  add(j, x, y, z) { qeuler(q1, 0, x, y, z); qmul(q2, 0, q1, 0, this.pose.q, j * 4); qset(this.pose.q, j * 4, q2, 0); }
  /** Joint positions and turns in the person's own space, from the 22 body joints. */
  fk(from = 0) {
    const { J, id } = this.model, { q, hip } = this.pose, L = this.leg;
    for (let j = from; j < 22; j++) {
      const n = this.map[j], par = PARENT[j];
      if (par < 0) { qset(this.R, n * 4, q, 0); qrot(v1, 0, q, 0, ...this.mid); this.P[n * 3] = hip[0] * L - v1[0]; this.P[n * 3 + 1] = hip[1] * L + this.bob - this.drop - v1[1]; this.P[n * 3 + 2] = hip[2] * L - v1[2]; if (this.lieK > 0) { const e = ease(this.lieK); qaxis(q1, 0, 1, 0, 0, -e * PI / 2); qmul(q2, 0, q1, 0, this.R, n * 4); qset(this.R, n * 4, q2, 0); this.P[n * 3 + 1] = lerp(this.P[n * 3 + 1], ((this.body.seat ?? 0.45) + 0.12) / this.scale, e); } continue; }
      const m = this.map[par]; qmul(this.R, n * 4, this.R, m * 4, q, j * 4); qrot(v1, 0, this.R, m * 4, J[n * 3] - J[m * 3], J[n * 3 + 1] - J[m * 3 + 1], J[n * 3 + 2] - J[m * 3 + 2]); for (let i = 0; i < 3; i++) this.P[n * 3 + i] = this.P[m * 3 + i] + v1[i];
    }
  }
  child(n) { const { J, parent } = this.model, m = parent[n]; qrot(v1, 0, this.R, m * 4, J[n * 3] - J[m * 3], J[n * 3 + 1] - J[m * 3 + 1], J[n * 3 + 2] - J[m * 3 + 2]); for (let i = 0; i < 3; i++) this.P[n * 3 + i] = this.P[m * 3 + i] + v1[i]; }

  legs(dt, ground, V, inCar) {
    const b = this.body, k = this.scale, { id } = this.model, c = cos(b.ry), s = sin(b.ry), clip = this.runW > 0.5 ? this.clips.all[this.style.run] : this.clips.all[this.style.walk], moving = this.walkW > 0.12 && V > 0.04, free = this.floorK > 0.3 || this.lieK > 0.05;
    let need = -9; const tg = [];
    this.feet.forEach((f, i) => {
      const n = id['foot' + f.s], th = id['thigh' + f.s], x = this.P[n * 3], y = this.P[n * 3 + 1], z = this.P[n * 3 + 2], other = this.feet[1 - i];
      const wx = b.pos[0] + k * (c * x + s * z), wz = b.pos[2] + k * (-s * x + c * z), yaw = b.ry; let lift = 0;
      if (f.fresh || hypot(f.x - wx, f.z - wz) > 1) { f.x = wx; f.z = wz; f.ry = yaw; f.fresh = false; f.on = true; f.step = 1; f.ox = f.oz = f.or = 0; }
      if (moving || f.walking && f.step >= 1 && moving) {
        const on = clip.foot[i].some(([a, z1]) => (this.phase >= a && this.phase < z1) || (this.phase + 1 >= a && this.phase + 1 < z1)), err = hypot(f.x - wx, f.z - wz); f.step = 1;
        if (on && !f.on) { this.onStep?.(wx, this.y, 1); f.on = true; f.x = wx + f.ox; f.z = wz + f.oz; f.ry = yaw + f.or; } else if (!on || err > 0.34 * k) f.on = false;
        if (f.on) { f.ox = f.x - wx; f.oz = f.z - wz; f.or = wrap(f.ry - yaw); } else { const e = Math.exp(-dt * 11); f.ox *= e; f.oz *= e; f.or *= e; f.x = wx + f.ox; f.z = wz + f.oz; f.ry = yaw + f.or; }
      } else {
        const err = hypot(f.x - wx, f.z - wz), turn = abs(wrap(f.ry - yaw)); f.on = true;
        if (f.step >= 1 && other.step >= 1 && (err > 0.085 * k || turn > 0.42) && this.sitK < 0.6) { f.step = 0; f.x0 = f.x; f.z0 = f.z; f.r0 = f.ry; }
        if (f.step < 1) { f.step = min(1, f.step + dt / (0.30 + 0.1 * (this.style.sway < 0.7))); const e = ease(f.step); f.x = lerp(f.x0, wx, e); f.z = lerp(f.z0, wz, e); f.ry = f.r0 + wrap(yaw - f.r0) * e; lift = sin(f.step * PI) * 0.055; if (f.step >= 1) this.onStep?.(f.x, this.y, 0.45); }
        f.ox = f.x - wx; f.oz = f.z - wz; f.or = wrap(f.ry - yaw);
      }
      const G = free ? 0 : (ground(b, f.x, f.z, inCar) - this.y) / k; f.g = damp(f.g, G, 0.12, dt);
      const ax = x + (c * f.ox - s * f.oz) / k * (free ? 0 : 1), az = z + (s * f.ox + c * f.oz) / k * (free ? 0 : 1), sole = this.model.J[n * 3 + 1], ay = free ? y : max(moving && !f.on ? y - this.bob + this.drop : sole + max(0, y - this.bob + this.drop - sole) * (moving ? 1 : 0.25), sole) + f.g + lift;
      const dx = ax - this.P[th * 3], dz = az - this.P[th * 3 + 2], reach = (this.shinL + this.footL) * 0.9985, flat = dx * dx + dz * dz, top = ay + sqrt(max(0.01, reach * reach - flat)); need = max(need, this.P[th * 3 + 1] - top); tg.push([ax, ay, az, f]);
    });
    // Bend enough for both feet to touch the ground they are on.
    const want = clamp(this.drop + need, 0, 0.35), d0 = this.drop; this.drop = want > this.drop ? lerp(this.drop, want, min(1, dt * 30)) : damp(this.drop, max(0, want), 0.3, dt); const dd = this.drop - d0; if (dd) for (const j of this.map) this.P[j * 3 + 1] -= dd;
    if (free) return;
    for (const [ax, ay, az, f] of tg) this.two('thigh' + f.s, 'shin' + f.s, 'foot' + f.s, 'toe' + f.s, ax, ay, az, 0, 0, 1, 1, f.or);
  }

  /** Bends a limb of two bones so its end lands on (x, y, z), keeping the elbow or knee on the side it was already. */
  two(a, m, e, tip, x, y, z, px, py, pz, w, yaw = 0) {
    const { id } = this.model, P = this.P, R = this.R, A = id[a], M = id[m], E = id[e], l1 = this.len(m), l2 = this.len(e); const tx = lerp(P[E * 3], x, w), ty = lerp(P[E * 3 + 1], y, w), tz = lerp(P[E * 3 + 2], z, w);
    let dx = tx - P[A * 3], dy = ty - P[A * 3 + 1], dz = tz - P[A * 3 + 2]; const D = hypot(dx, dy, dz) || 1e-4, d = clamp(D, abs(l1 - l2) + 0.01, (l1 + l2) * 0.9992); dx /= D; dy /= D; dz /= D;
    let kx = P[M * 3] - P[A * 3], ky = P[M * 3 + 1] - P[A * 3 + 1], kz = P[M * 3 + 2] - P[A * 3 + 2]; const old = [kx, ky, kz]; kx += px * 0.06; ky += py * 0.06; kz += pz * 0.06; const o = kx * dx + ky * dy + kz * dz; kx -= o * dx; ky -= o * dy; kz -= o * dz; const kl = hypot(kx, ky, kz) || 1; kx /= kl; ky /= kl; kz /= kl;
    const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - u * u)), mx = dx * u + kx * h, my = dy * u + ky * h, mz = dz * u + kz * h;
    qfrom(q1, 0, old[0], old[1], old[2], mx, my, mz); qmul(q2, 0, q1, 0, R, A * 4); qset(R, A * 4, q2, 0); const ex = P[E * 3] - P[M * 3], ey = P[E * 3 + 1] - P[M * 3 + 1], ez = P[E * 3 + 2] - P[M * 3 + 2];
    P[M * 3] = P[A * 3] + mx; P[M * 3 + 1] = P[A * 3 + 1] + my; P[M * 3 + 2] = P[A * 3 + 2] + mz; const nx = P[A * 3] + dx * d - P[M * 3], ny = P[A * 3 + 1] + dy * d - P[M * 3 + 1], nz = P[A * 3 + 2] + dz * d - P[M * 3 + 2];
    qfrom(q1, 0, ex, ey, ez, nx, ny, nz); qmul(q2, 0, q1, 0, R, M * 4); qset(R, M * 4, q2, 0); P[E * 3] = P[M * 3] + nx; P[E * 3 + 1] = P[M * 3 + 1] + ny; P[E * 3 + 2] = P[M * 3 + 2] + nz;
    if (yaw) { qaxis(q1, 0, 0, 1, 0, yaw); qmul(q2, 0, q1, 0, R, E * 4); qset(R, E * 4, q2, 0); } if (tip) this.child(id[tip]);
  }

  arm(side, re, dt) {
    const b = this.body, k = this.scale, { id } = this.model, c = cos(b.ry), s = sin(b.ry), sh = id['uarm' + side], w = ease(re.w); this.reach[side] = w; this.reach[side === 'L' ? 'R' : 'L'] = damp(this.reach[side === 'L' ? 'R' : 'L'], 0, 0.2, dt);
    const dx = re.pos[0] - b.pos[0], dz = re.pos[2] - b.pos[2], x = (dx * c - dz * s) / k, z = (dx * s + dz * c) / k, y = (re.pos[1] - this.y) / k; let ux = x - this.P[sh * 3], uy = y - this.P[sh * 3 + 1], uz = z - this.P[sh * 3 + 2]; const D = hypot(ux, uy, uz) || 1; ux /= D; uy /= D; uz /= D;
    const { J } = this.model, H = id['hand' + side], o = side === 'L' ? 1 : -1, F = id['index3' + side], G = id['index2' + side], M = id['middle1' + side], reach = this.farm + this.hand + 0.165; this.wantLean = clamp((D - reach * 0.97) * 1.6, 0, 0.42); this.leanDir = atan2(x, z);
    // The hand comes in flatter than the arm, palm down, and it is the tip of the first finger that arrives.
    let hx = ux, hy = uy * 0.45, hz = uz; const hl = hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
    qfrom(q1, 0, J[M * 3] - J[H * 3], J[M * 3 + 1] - J[H * 3 + 1], J[M * 3 + 2] - J[H * 3 + 2], hx, hy, hz); qrot(v1, 0, q1, 0, -o, -0.15, -0.1);
    const px = -o * 0.35 * hz, pz = o * 0.35 * hx, cx = v1[1] * pz - v1[2] * -1, cy = v1[2] * px - v1[0] * pz, cz = v1[0] * -1 - v1[1] * px, along = v1[0] * hx + v1[1] * hy + v1[2] * hz, al2 = px * hx - hy + pz * hz, turn = atan2(cx * hx + cy * hy + cz * hz, v1[0] * px - v1[1] + v1[2] * pz - along * al2);
    qaxis(q2, 0, hx, hy, hz, turn); qmul(q3, 0, q2, 0, q1, 0); const e = 0.9; qrot(v2, 0, q3, 0, J[F * 3] - J[H * 3] + (J[F * 3] - J[G * 3]) * e, J[F * 3 + 1] - J[H * 3 + 1] + (J[F * 3 + 1] - J[G * 3 + 1]) * e, J[F * 3 + 2] - J[H * 3 + 2] + (J[F * 3 + 2] - J[G * 3 + 2]) * e);
    this.two('uarm' + side, 'farm' + side, 'hand' + side, null, x - v2[0], y - v2[1], z - v2[2], o * 3.2, -1.6, -0.6, w); qnlerp(this.R, H * 4, q3, 0, w);
  }
  /** A bag hangs straight down from a straight arm, held far enough out that it passes the leg and does not go through it. */
  carry(busy, dt) {
    const bag = this.held?.bulk, s = this.held?.side; if (!bag || s === busy || ['sit', 'floor', 'lie'].includes(this.body.stance)) { this.out = 0; return; }
    const { id, J } = this.model, P = this.P, k = this.scale, o = s === 'L' ? 1 : -1, A = id['uarm' + s] * 3, E = id['farm' + s] * 3, H = id['hand' + s] * 3, M = id['middle2' + s] * 3, len = (a, b) => hypot(J[a] - J[b], J[a + 1] - J[b + 1], J[a + 2] - J[b + 2]);
    const arm = (len(A, E) + len(E, H)) * 0.985, grip = len(H, M) * 0.8, [half, top, low, deep] = bag.map((v) => v / k), z = P[A + 2] + 0.02 + clamp((P[H + 2] - P[A + 2]) * 0.45, -0.14, 0.14), y = P[A + 1] - arm - grip; let need = o * P[A] + 0.03;
    // The leg on this side, sampled from hip to ankle, with its flesh and its trouser.
    for (const [a, b, r0, r1] of [['thigh' + s, 'shin' + s, 0.1, 0.068], ['shin' + s, 'foot' + s, 0.068, 0.05]]) for (let i = 0; i <= 6; i++) {
      const t = i / 6, a3 = id[a] * 3, b3 = id[b] * 3, py = lerp(P[a3 + 1], P[b3 + 1], t), r = lerp(r0, r1, t) + 0.03; if (py > y - top + 0.06 || py < y - low - 0.06 || abs(lerp(P[a3 + 2], P[b3 + 2], t) - z) > deep + r) continue; need = max(need, o * lerp(P[a3], P[b3], t) + r + half);
    }
    this.out = this.out ? damp(this.out, need, need > this.out ? 0.05 : 0.3, dt) : need; const side = min(this.out - o * P[A], arm * 0.6), drop = sqrt(arm * arm - side * side);
    this.two('uarm' + s, 'farm' + s, 'hand' + s, null, P[A] + o * side, P[A + 1] - drop, z, o * 0.5, 0, -1, 1);
    qfrom(q1, 0, J[M] - J[H], J[M + 1] - J[H + 1], J[M + 2] - J[H + 2], 0, -1, 0.04); qnlerp(this.R, H / 3 * 4, q1, 0, 1);
  }
  reachOff(dt) { this.wantLean = 0; for (const s of 'LR') this.reach[s] = damp(this.reach[s], 0, 0.25, dt); }

  /** Fingers, twist, jaw, eyes and the face. */
  rest(near, t, saying, dt) {
    const { id, J, parent } = this.model, R = this.R, P = this.P;
    for (const [s, o] of [['L', 1], ['R', -1]]) {
      for (const [tw, host, amount] of [['uarmT' + s, 'uarm' + s, -0.6], ['farmT' + s, 'hand' + s, 0.5]]) {
        const n = id[tw], m = parent[n], h = id[host], up = parent[h]; qconj(q1, 0, R, up * 4); qmul(q2, 0, q1, 0, R, h * 4); // host's own turn
        const a = host[0] === 'u' ? id['farm' + s] : h, ref = host[0] === 'u' ? h : up; let ax = J[a * 3] - J[ref * 3], ay = J[a * 3 + 1] - J[ref * 3 + 1], az = J[a * 3 + 2] - J[ref * 3 + 2]; const l = hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
        const ang = wrap(2 * atan2(q2[0] * ax + q2[1] * ay + q2[2] * az, q2[3])); qaxis(q1, 0, ax, ay, az, clamp(ang, -2, 2) * amount); qmul(R, n * 4, R, m * 4, q1, 0); this.child(n);
      }
      const H = id['hand' + s], grip = this.held?.side === s ? 1.45 : 0, point = this.reach[s];
      for (const f of FINGERS) for (let j = 1; j < 4; j++) {
        const n = id[`${f}${j}${s}`]; if (n === undefined) continue; const m = parent[n], q = f === 'thumb'; let curl = q ? 0.12 : [0, 0.28, 0.42, 0.3][j] + (f === 'pinky' ? 0.12 : f === 'index' ? -0.08 : 0); curl = max(curl, q ? grip * 0.35 : grip * 0.8); curl = lerp(curl, f === 'index' ? 0.05 : q ? 0.3 : [0, 0.75, 1.1, 0.6][j], point);
        const e = id[`${f}${min(3, j + 1)}${s}`], a = j < 3 ? n : id[`${f}2${s}`]; let dx = J[e * 3] - J[a * 3], dy = J[e * 3 + 1] - J[a * 3 + 1], dz = J[e * 3 + 2] - J[a * 3 + 2]; const nx = q ? -o * 0.3 : -o, ny = q ? -0.5 : -0.15, nz = q ? -0.8 : -0.1;
        qaxis(q1, 0, dy * nz - dz * ny, dz * nx - dx * nz, dx * ny - dy * nx, curl); qmul(R, n * 4, R, m * 4, q1, 0); this.child(n);
      }
    }
    const h = id.head * 4; this.talk = damp(this.talk, saying ? 1 : 0, 0.2, dt); const syl = this.talk * max(0, sin(t * 17.3 + this.phase) * 0.6 + sin(t * 10.1) * 0.55 + sin(t * 4.7) * 0.3); this.mouth = damp(this.mouth, syl, 0.05, dt);
    qeuler(q1, 0, 0.17 * this.mouth, 0, 0); qmul(R, id.jaw * 4, R, h, q1, 0); this.child(id.jaw); for (const e of ['eyeL', 'eyeR']) { qeuler(q1, 0, -this.eyeY, this.eyeX, 0); qmul(R, id[e] * 4, R, h, q1, 0); this.child(id[e]); }
    const inf = this.mesh.lod0?.morphTargetInfluences; if (!inf || !near) return; const M = this.model.morphs, b = this.body, set = (k, v) => { if (M[k] !== undefined) inf[M[k]] = v; };
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.6 + this.random() * 4.2; const lid = b.gesture?.name === 'sleep' ? 1 : this.blink < 0 ? sin(-this.blink / 0.16 * PI) : 0, lower = clamp(-this.eyeY * 1.6 - this.pitch * 0.35, 0, 0.45); const rest = max(lid, lower, 0.13); set('blinkL', rest); set('blinkR', rest);
    const mood = clamp(b.mood ?? 0, -1, 1), laugh = b.gesture?.name === 'laugh' ? 1 : 0; set('smile', max(laugh, clamp(mood) * 0.55)); set('sad', clamp(-mood) * 0.5); set('frown', clamp((b.impatience ?? 0) * 0.8 - 0.1)); set('brow', clamp(this.talk * (0.2 + 0.3 * sin(t * 1.9)))); set('oo', this.mouth * clamp(sin(t * 6.1)) * 0.5);
  }

  write() {
    const { J } = this.model, D = this.skel.boneMatrices, R = this.R, P = this.P;
    for (let n = 0; n < this.n; n++) {
      const x = R[n * 4], y = R[n * 4 + 1], z = R[n * 4 + 2], w = R[n * 4 + 3], a = 1 - 2 * (y * y + z * z), b = 2 * (x * y + w * z), c = 2 * (x * z - w * y), d = 2 * (x * y - w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z + w * x), g = 2 * (x * z + w * y), h = 2 * (y * z - w * x), i = 1 - 2 * (x * x + y * y), o = n * 16, jx = J[n * 3], jy = J[n * 3 + 1], jz = J[n * 3 + 2];
      D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = 0; D[o + 4] = d; D[o + 5] = e; D[o + 6] = f; D[o + 7] = 0; D[o + 8] = g; D[o + 9] = h; D[o + 10] = i; D[o + 11] = 0;
      D[o + 12] = P[n * 3] - a * jx - d * jy - g * jz; D[o + 13] = P[n * 3 + 1] - b * jx - e * jy - h * jz; D[o + 14] = P[n * 3 + 2] - c * jx - f * jy - i * jz; D[o + 15] = 1;
    }
    this.skel.boneTexture.needsUpdate = true;
  }
  place() { const b = this.body; this.group.position.set(b.pos[0], this.y, b.pos[2]); this.group.rotation.y = b.ry; if (this.held) this.held.follow(this); }
  /** A joint in world space. */
  joint(name, out = new T.Vector3()) { const n = this.model.id[name] * 3; return out.set(this.P[n], this.P[n + 1], this.P[n + 2]).multiplyScalar(this.scale).applyAxisAngle(Y, this.body.ry).add(this.group.position); }
  dispose() { this.skel.boneTexture.dispose(); this.group.removeFromParent(); this.material.dispose(); this.held?.dispose?.(); }
}
const Y = new T.Vector3(0, 1, 0);
