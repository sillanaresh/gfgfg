// Marine Drive round Firoza Court: the light, the weather, the neighbours, the road and the sea.
import * as T from '../../vendor/three.js';
import { setLight, PRESETS } from './daylight.js';

export async function create(ctx) {
  const { env, scene, params, bus } = ctx;
  const extra = { west: new T.Color(), flash: 0, boltDir: new T.Vector3(-0.3, 0.75, 0.6).normalize(), cover: 0, day: 1, brew: 0 };
  const start = PRESETS[params.get('light')] ?? {};
  env.hour = +(params.get('hour') ?? start.hour ?? env.hour); env.rain = +(params.get('rain') ?? start.rain ?? env.rain); env.wet = start.wet ?? env.rain; env.flash = 0;
  env.wind = 0.3 + 0.6 * env.rain;
  setLight(env, extra);
  scene.background = env.horizon;
  const ground = new T.Mesh(new T.PlaneGeometry(400, 200), new T.MeshStandardMaterial({ color: 0x59605f, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.5, 100); ground.receiveShadow = true; scene.add(ground);
  return {
    presets: PRESETS, extra,
    get hour() { return env.hour; }, set hour(h) { env.hour = h; }, get rain() { return env.rain; }, set rain(r) { env.rain = r; },
    lightning() {},
    update(dt) { env.wet += (env.rain - env.wet) * Math.min(1, dt * (env.rain > env.wet ? 0.1 : 0.02)); setLight(env, extra); },
  };
}
