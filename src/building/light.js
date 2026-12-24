// Baked light, mixed live. Four things were baked apart: the sky (with its bounce), the part of it that comes from behind the
// building, the sun's bounce, and each group of lamps. The hour and the weather decide how much of each.
import * as T from '../../vendor/three.js';

export const LAMP = 4;        // brightest lamp value a light map can hold (written as a square root)
export const LIGHT = /* glsl */`
  uniform vec3 uFront,uBack,uFill,uSunF,uSunB; uniform vec3 uLampC[4]; uniform vec2 uGain;
  vec3 baked(vec3 day,vec3 lamp,vec3 aux){
    float dl=dot(day,vec3(.2126,.7152,.0722)), b=clamp(aux.g/max(dl,1e-4),0.,1.), gx=uGain.x/(1.+(uGain.x-1.)*min(dl*1.6,1.));   // dim corners are lifted, open air is left alone
    return PI*(day*mix(uFront,uBack,b)*gx+aux.r*uFill)+(aux.b*uSunF+aux.g*uSunB)*uGain.y+lamp.r*uLampC[0]+lamp.g*uLampC[1]+lamp.b*uLampC[2];
  }`;

// Lamps as eyes used to them see them. No two flats buy the same bulb: [colour, strength]. West, then east.
const LANDING = ['#ffd2a2', '#ffcb94', '#ffd6aa', '#ffcf9c', '#e3f3e2', '#ffd2a0', '#ffc78f', '#ffbf82'];
const ROOMS = [
  [['#ffd9ae', 1.05], ['#f2f4e6', 1.15]], [['#ffc88c', 0.9], ['#e6f2ea', 1.05]], [['#ffdcb6', 0.95], ['#ffc890', 0.22]], [['#ffd3a0', 1.1], ['#ffc288', 0.2]],
  [['#eaf2dc', 0.95], ['#ff2c14', 0.75]], [['#ffddb8', 0.95], ['#ffd2a4', 1.0]], [['#ffc58c', 0.85], ['#fbe6c8', 1.0]], [['#ffc184', 0.85], ['#ffc184', 0]],
];

export class Light {
  constructor(ctx) {
    this.ctx = ctx; const c = () => ({ value: new T.Color() });
    this.shared = { uFront: c(), uBack: c(), uFill: c(), uSunF: c(), uSunB: c(), uOpen: { value: 1 }, uWet: { value: 0 }, uTime: { value: 0 } };
    this.level = 1;                                                   // master for all the lamps
    this.room = Array.from({ length: 8 }, () => ({ landing: { on: 1, flick: 1 }, west: { on: 1, flick: 1 }, east: { on: 1, flick: 1 } }));
this.colour = this.room.map((_, f) => [new T.Color(LANDING[f]), ...ROOMS[f].map(([c, k]) => new T.Color(c).multiplyScalar(k))]);
    this.lamps = this.room.map(() => ({ value: Array.from({ length: 4 }, () => new T.Color()) }));
    // Rooms get a few hundredths of the sky and eyes open up to it. Inside: that adaptation. Outside: none.
    this.inside = { value: new T.Vector2(7, 5) }; this.plain = { value: new T.Vector2(1, 1) };
    this.outside = { value: Array.from({ length: 4 }, () => new T.Color(0)) };
    this.power = 3.0; this.open = 1; this.west = new T.Color();
  }
  update(dt) {
    const { env, city, clock } = this.ctx, u = this.shared, dir = env.sunDir, west = this.west.copy(city?.extra?.west ?? env.sky), night = env.lamps, inner = this.inner = Math.max(night, 0.34 + 0.34 * Math.min(1, env.rain * 1.6));   // on a grey day nobody turns the landing lamps off
    u.uTime.value = clock.t; u.uWet.value = env.wet ?? env.rain;
    u.uFront.value.copy(west).lerp(env.sky, 0.45); u.uBack.value.copy(env.horizon).lerp(env.sky, 0.4);
    u.uSunF.value.copy(env.sunColor).multiplyScalar(env.sunPower * Math.max(0, dir.z) * 1.25); u.uSunB.value.copy(env.sunColor).multiplyScalar(env.sunPower * Math.max(0, -dir.z) * 0.35);
    this.open += ((this.wantOpen ?? 1) - this.open) * Math.min(1, dt * 4); u.uOpen.value = this.open;
    // The light a cut-open model gets that a shut building would not: a little of the sky in front, and after dark almost nothing.
    u.uFill.value.copy(west).lerp(env.sky, 0.5).multiplyScalar(1.25 * this.open); const n = 0.03 * night * this.open; u.uFill.value.r += n; u.uFill.value.g += n * 1.1; u.uFill.value.b += n * 1.25;
    this.inside.value.set(10 - 2.5 * this.open, 5);
    this.outside.value[0].set(0xffb066).multiplyScalar(3 * night * this.level);
    this.room.forEach((r, f) => ['landing', 'west', 'east'].forEach((k, i) => this.lamps[f].value[i].copy(this.colour[f][i]).multiplyScalar(this.power * inner * this.level * r[k].on * r[k].flick)));
  }
}
