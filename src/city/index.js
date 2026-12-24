// Marine Drive round Firoza Court: the light, the weather, the neighbours, the road and the sea.
import * as T from '../../vendor/three.js';
import { setLight, PRESETS } from './daylight.js';
import { CityLook } from './look.js';
import { street } from './street.js';
import { Traffic } from './traffic.js';
import { Weather } from './weather.js';

export async function create(ctx) {
  const { env, scene, params, bus } = ctx;
  const extra = { west: new T.Color(), flash: 0, boltDir: new T.Vector3(-0.3, 0.75, 0.6).normalize(), cover: 0, day: 1, brew: 0 };
  const start = PRESETS[params.get('light')] ?? {};
  env.hour = +(params.get('hour') ?? start.hour ?? env.hour); env.rain = +(params.get('rain') ?? start.rain ?? env.rain); env.wet = start.wet ?? env.rain; env.flash = 0;
  env.wind = 0.3 + 0.6 * env.rain;
  setLight(env, extra);
  const look = new CityLook(ctx), traffic = new Traffic(look), sky = new Weather(look, ctx.stage?.tierName ?? params.get('q')); look.update(extra);
  scene.add(street(look), traffic.group, sky.rain, sky.rings, sky.birds);
  return {
    presets: PRESETS, extra,
    get hour() { return env.hour; }, set hour(h) { env.hour = h; }, get rain() { return env.rain; }, set rain(r) { env.rain = r; },
    traffic, lightning() { sky.strike(bus); },
    update(dt) { env.wet += (env.rain - env.wet) * Math.min(1, dt * (env.rain > env.wet ? 0.1 : 0.02)); sky.update(dt, env, extra, bus, params.has('calm')); setLight(env, extra); traffic.update(dt, env); look.update(extra); },
  };
}
