// Puts the pieces together and turns the crank.
import * as T from '../vendor/three.js';
import * as layout from './layout.js';
import { Bus } from './core/bus.js';
import { Assets } from './core/assets.js';
import { Stage } from './core/stage.js';
import { Rig } from './core/rig.js';
import { defaultLook } from './core/look.js';
import { stubs } from './core/stubs.js';

const MAKE = ['city', 'building', 'lifts', 'people', 'crowd', 'sound', 'ui', 'story'];
const RUN = ['story', 'crowd', 'lifts', 'people', 'building', 'city', 'ui', 'sound'];
const STEP = 1 / 60;

const params = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches;
const canvas = document.querySelector('#view');
const stage = new Stage(canvas, params.get('q') ?? (phone ? 'low' : 'high'));
const clock = { t: 0, dt: 0, sim: 0, speed: +(params.get('speed') ?? 1), paused: false };
const bus = new Bus();
const ctx = window.app = {
  T, layout, params, stage, scene: stage.scene, camera: stage.camera, bus, clock, assets: new Assets(stage.renderer), look: defaultLook(), quality: stage.tierName,
  rig: new Rig(stage.camera, clock),
  env: { hour: 6, rain: 0, wet: 0, lamps: 0, sunDir: new T.Vector3(0.45, 0.62, 0.64).normalize(), sunColor: new T.Color(0xfff0dd), sunPower: 3, sky: new T.Color(0x9fb3b4), horizon: new T.Color(0xcfd4cc), fog: 0, wind: 0.3, exposure: 1 },
};
stage.onTier = (name) => { ctx.quality = name; bus.emit('quality', { name }); };
ctx.rig.onMode = (mode) => bus.emit('view', { mode });

// The bell waits only for this much. Furniture and the other nineteen people follow once it is here.
let arrived; ctx.arrived = new Promise((r) => { arrived = r; });
if (['dev', 'day', 'free'].some((k) => params.has(k))) document.querySelector('.plate')?.remove();

// Ask for every module at once; they are still built one after another.
for (const name of MAKE) import(`./${name}/index.js`).catch(() => {});
const stubbed = new Set((params.get('stub') ?? '').split(','));
const only = params.get('only')?.split(',');
for (const name of MAKE) {
  const useStub = stubbed.has(name) || (only && !only.includes(name));
  if (!useStub) {
    try { ctx[name] = await (await import(`./${name}/index.js`)).create(ctx); continue; }
    catch (e) { console.error(`module "${name}" failed, using the stand-in.`, e); }
  }
  ctx[name] = stubs[name](ctx);
}

const centre = new T.Vector3();
let eye = 1, left = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last; last = now;
  const dt = Math.min(ms / 1000, 0.1) * clock.speed;
  stage.watch(ms);
  turn(clock.paused ? 0 : dt);
  ctx.rig.update(dt);
  finish();
}
function turn(dt) {
  clock.dt = dt; clock.t += dt;
  left += clock.dt;
  for (let n = 0; left >= STEP && n < 40; n++) { clock.sim += STEP; left -= STEP; for (const k of RUN) ctx[k].step?.(STEP); }
  if (left > STEP) left = 0;
  clock.alpha = left / STEP;
  for (const k of RUN) ctx[k].update?.(clock.dt);
}
/** For filming tests: with the clock paused, move the world on by exactly this many seconds. */
ctx.crank = (seconds) => { for (let n = Math.round(seconds * 60); n > 0; n--) turn(STEP); };
function finish() {
  for (const k of RUN) ctx[k].late?.(clock.dt);
  const p = ctx.rig.now, wide = Math.exp(p.h) * Math.max(1, stage.camera.aspect) * 0.62;
  stage.aimSun(ctx.env.sunDir, centre.copy(p.at), T.MathUtils.clamp(wide, 6, 30));
  stage.sun.color.copy(ctx.env.sunColor); stage.sun.intensity = ctx.env.sunPower;
  // Eyes open up indoors by day, and half shut again when they turn to the sea.
  const e = stage.camera.matrixWorld.elements, indoors = ctx.rig.mode !== 'section' && e[10] > 0.25 && Math.exp(p.h) < 9 ? 1 : 0;
  eye += (1 + 0.55 * indoors * (1 - ctx.env.lamps) - eye) * Math.min(1, clock.dt * 2.6); stage.film.uExposure.value = ctx.env.exposure * eye;
  stage.render(clock.t);
}
if (params.has('dev') && !params.has('day') && !params.has('open')) stage.film.uFade.value = 0;
if (params.get('view') === 'landing') ctx.rig.landing(+(params.get('floor') ?? 0), { cut: true });
if (params.get('view') === 'ride') ctx.rig.ride(ctx.lifts.cars[+(params.get('car') ?? 0)], { cut: true });
document.body.dataset.ready = '';
Promise.all(['kittu', 'apparao'].map((w) => ctx.people.ready?.(w))).catch(() => {}).finally(arrived);
requestAnimationFrame(frame);
