// The light on Marine Drive: what the sky is doing at any hour, dry or in rain.
// We look east at the building, so mornings light the city behind it and evenings come straight in through the front.
import * as T from '../../vendor/three.js';

const { clamp, lerp, smoothstep } = T.MathUtils;

// hour | sun colour, power | sky overhead, strength | horizon over the city (east) | horizon over the sea (west) | exposure
const DRY = [
  [0.0, '#a9c2e6', 0.16, '#24344c', 0.10, '#3a4152', 0.13, '#2c3a4e', 0.12, 1.30],
  [4.3, '#a9c2e6', 0.14, '#24344c', 0.11, '#3d4658', 0.14, '#2c3a4e', 0.13, 1.30],
  [5.1, '#a9c2e6', 0.00, '#35517c', 0.22, '#7c8aa6', 0.34, '#4a5f80', 0.25, 1.25],
  [5.7, '#ffb489', 0.00, '#4f74a4', 0.38, '#d3b1a4', 0.62, '#7d8daa', 0.46, 1.15],
  [6.3, '#ffbe8c', 0.90, '#6f93b8', 0.55, '#f2cdae', 0.95, '#a7b1c2', 0.66, 1.05],
  [7.5, '#ffe0bd', 2.30, '#7ba0c0', 0.68, '#e9e0d2', 1.05, '#b9c7d0', 0.84, 0.95],
  [10.0, '#fff1de', 3.30, '#7fa6c6', 0.76, '#dfe5e4', 1.05, '#c8d6da', 0.98, 0.86],
  [12.9, '#fff6ea', 4.10, '#7ba4c8', 0.80, '#cfdbe0', 0.98, '#d6e0e0', 1.08, 0.80],
  [15.5, '#fff0da', 3.60, '#7f9fb9', 0.74, '#b9c5cb', 0.86, '#dfe2d8', 1.08, 0.84],
  [17.3, '#ffe3b8', 3.30, '#7391ab', 0.62, '#9ba8b6', 0.70, '#ecdcb8', 1.10, 0.92],
  [18.5, '#ffd093', 3.10, '#66819f', 0.48, '#7f8698', 0.50, '#f6d39a', 1.15, 1.00],
  [19.05, '#ffb273', 1.70, '#546f95', 0.36, '#77748c', 0.38, '#f3ae86', 0.95, 1.10],
  [19.4, '#ff9b70', 0.00, '#40598a', 0.26, '#5b6080', 0.28, '#d58d86', 0.60, 1.18],
  [20.1, '#a9c2e6', 0.02, '#2b4068', 0.17, '#434c66', 0.19, '#5b5f7c', 0.26, 1.25],
  [21.0, '#a9c2e6', 0.14, '#24344c', 0.11, '#3c4354', 0.14, '#303d52', 0.14, 1.30],
];
const WET = [
  [0.0, '#b4c4d8', 0.05, '#27303a', 0.08, '#3c3f44', 0.12, '#262f3a', 0.08, 1.32],
  [4.6, '#b4c4d8', 0.05, '#27303a', 0.08, '#3c4148', 0.13, '#28323d', 0.09, 1.32],
  [5.6, '#c8d2da', 0.00, '#4a5d70', 0.24, '#667682', 0.32, '#4b5c6b', 0.24, 1.25],
  [6.6, '#dfe6e6', 0.15, '#7f8e97', 0.48, '#99a5a8', 0.62, '#83929a', 0.52, 1.10],
  [8.6, '#f1f4f0', 0.32, '#aab3b3', 0.80, '#c4cac6', 1.02, '#aab4b5', 0.88, 0.96],
  [12.5, '#f3f4ee', 0.34, '#a3adad', 0.76, '#b9c0bb', 0.94, '#a4afaf', 0.84, 0.96],
  [16.0, '#e9ede2', 0.24, '#76837f', 0.50, '#929d94', 0.66, '#76847f', 0.56, 1.06],
  [18.3, '#e3dfd2', 0.16, '#64737a', 0.36, '#7c8583', 0.44, '#7b8583', 0.44, 1.14],
  [19.5, '#c8ccd2', 0.02, '#3c4a5a', 0.18, '#50585f', 0.21, '#48535f', 0.20, 1.24],
  [20.6, '#b4c4d8', 0.04, '#27303a', 0.09, '#3e4146', 0.12, '#2a333e', 0.09, 1.32],
];
const FIELDS = ['sun', 'sky', 'east', 'west'];
const compile = (rows) => rows.map(([h, sun, sp, sky, sk, east, ek, west, wk, ex]) => ({
  h, power: sp, exposure: ex, sun: new T.Color(sun), sky: new T.Color(sky).multiplyScalar(sk * 1.6), east: new T.Color(east).multiplyScalar(ek * 1.25), west: new T.Color(west).multiplyScalar(wk * 1.25),
}));
const blank = () => ({ power: 0, exposure: 1, sun: new T.Color(), sky: new T.Color(), east: new T.Color(), west: new T.Color() });

function sample(keys, hour, out) {
  let i = keys.findIndex((k) => k.h > hour); if (i < 0) i = keys.length;
  const a = keys[i - 1] ?? keys[keys.length - 1], b = keys[i % keys.length];
  const span = (b.h - a.h + 24) % 24 || 24, raw = ((hour - a.h + 24) % 24) / span, k = raw * raw * (3 - 2 * raw) * 0.5 + raw * 0.5;
  for (const f of FIELDS) out[f].copy(a[f]).lerp(b[f], k);
  out.power = lerp(a.power, b.power, k); out.exposure = lerp(a.exposure, b.exposure, k);
  return out;
}

const RISE = 6.0, SET = 19.28;
const dry = blank(), wet = blank(), dryKeys = compile(DRY), wetKeys = compile(WET);
const GREEN = new T.Color(0.90, 1.05, 0.93), BOLT = new T.Color('#cfdcff');

/** Where the light comes from. After dark it is the moon behind cloud, high over the sea. */
export function sunAt(hour, out) {
  if (hour > RISE - 0.15 && hour < SET + 0.12) {
    const t = clamp((hour - RISE) / (SET - RISE), 0, 1), a = Math.PI * t + 0.27 * Math.sin(Math.PI * t);
    return out.set(-0.40 + 0.16 * Math.sin(Math.PI * t), Math.max(Math.sin(a), 0.045), -Math.cos(a)).normalize();
  }
  return out.set(-0.42, 0.78, 0.46).normalize();
}

/** Fills `env` for an hour and an amount of rain. `extra.flash` is lightning, 0..1. Returns the parts only the city needs. */
export function setLight(env, extra) {
  const hour = ((env.hour % 24) + 24) % 24, rain = clamp(env.rain, 0, 1);
  sample(dryKeys, hour, dry); sample(wetKeys, hour, wet);
  const cover = smoothstep(rain, 0.0, 0.55), day = smoothstep(hour, 6, 7.5) * (1 - smoothstep(hour, 17.8, 19));
  sunAt(hour, env.sunDir);
  env.sunColor.copy(dry.sun).lerp(wet.sun, cover);
  env.sunPower = lerp(dry.power, wet.power, 1 - (1 - cover) ** 2.2);
  env.sky.copy(dry.sky).lerp(wet.sky, cover);
  env.horizon.copy(dry.east).lerp(wet.east, cover);
  extra.west.copy(dry.west).lerp(wet.west, cover);
  // Just before it breaks the light goes dark and green.
  const brew = day * smoothstep(rain, 0.08, 0.3) * (1 - smoothstep(rain, 0.38, 0.75));
  for (const c of [env.sky, env.horizon, extra.west]) { const l = 1 - 0.30 * brew; c.r *= l * lerp(1, GREEN.r, brew); c.g *= l * lerp(1, GREEN.g, brew); c.b *= l * lerp(1, GREEN.b, brew); }
  env.exposure = lerp(dry.exposure, wet.exposure, cover);
  // Lamps come on by the clock, and earlier under heavy cloud.
  const early = 0.5 * cover;
  env.lamps = clamp(Math.max(smoothstep(hour, 18.95 - early, 19.25 - early), 1 - smoothstep(hour, 5.95 + early * 0.6, 6.25 + early * 0.6)), 0, 1);
  env.fog = clamp(0.14 + 0.62 * rain + 0.10 * (1 - day) + 0.10 * brew, 0, 1);
  extra.cover = cover; extra.day = day; extra.brew = brew;
  if (extra.flash > 0.003) {
    const f = extra.flash;
    if (f > 0.04) env.sunDir.copy(extra.boltDir);
    env.sunColor.lerp(BOLT, clamp(f * 3, 0, 1)); env.sunPower = env.sunPower * (1 - Math.min(1, f * 3)) + f * 5.5;
    for (const c of [env.sky, env.horizon, extra.west]) { c.r += f * 0.42; c.g += f * 0.48; c.b += f * 0.62; }
  }
  return env;
}

/** Six photographs of the same place. */
export const PRESETS = {
  bluehour: { hour: 5.35, rain: 0.12, wet: 0.9 },
  white: { hour: 8.6, rain: 0.8, wet: 1 },
  noon: { hour: 12.9, rain: 0, wet: 0.35 },
  slate: { hour: 16.1, rain: 0.3, wet: 0.45 },
  evening: { hour: 18.55, rain: 0, wet: 0.7 },
  night: { hour: 2.8, rain: 0.9, wet: 1 },
};
