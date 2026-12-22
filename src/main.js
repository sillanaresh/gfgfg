// Opens the building: builds the world, runs the clock and passes news around.
import * as T from '../vendor/three.js';
import { Stage } from './gfx/renderer.js';
import { bakeTextures } from './gfx/textures.js';
import { makeMaterials, U } from './gfx/materials.js';
import { Sky } from './gfx/sky.js';
import { Warmer } from './gfx/warm.js';
import { Lighting } from './gfx/lighting.js';
import { buildCity } from './world/city.js';
import { buildLifts } from './world/lifts.js';
import { buildTower } from './world/tower.js';
import { Cast } from './world/people.js';
import { Sim, STEP } from './sim/engine.js';
import { Life } from './app/life.js';
import { Director } from './app/camera.js';
import { Sound, SURFACE } from './app/sound.js';
import { UI } from './app/ui.js';
import { LINES } from './app/lines.js';
import { CAB, CAR_NAMES, CAR_X, FLOORS, FLOOR_INFO, H, LOBBY, PANEL, floorY } from './config.js';

const $ = (s) => document.querySelector(s), clamp = T.MathUtils.clamp, q = new URLSearchParams(location.search);
const rest = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 120); });
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lobby.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lobby.' + k, JSON.stringify(v)); } catch { /* private window */ } } };

const app = {
  settings: { flow: true, weather: 'clear', traffic: 'auto', speed: 1, voice: false, quality: store.get('quality', 'auto') },
  sound: new Sound(), hour: 17.1, view: 'me', watch: LOBBY, car: 0, visited: new Set(store.get('visited', [LOBBY])), waiting: new Array(FLOORS + 1).fill(0),
  get manual() { return this.sim.algoKey === 'manual'; },
};

const led = (n) => { $('#ledNo').textContent = n; };
const guessTier = () => { const small = Math.min(innerWidth, innerHeight) < 560, weak = (navigator.hardwareConcurrency ?? 8) <= 4; return small ? (weak ? 'low' : 'medium') : weak ? 'medium' : 'high'; };

async function build() {
  await Promise.all([document.fonts.load('600 40px Jost'), document.fonts.load('700 40px Jost')]).catch(() => {});
  led(2); await rest();
  const want = q.get('q') || app.settings.quality;
  const stage = app.stage = new Stage($('#scene'), want === 'auto' ? guessTier() : want), { scene, camera, renderer } = stage;
  $('#scene').addEventListener('webglcontextlost', (e) => { e.preventDefault(); sorry('The graphics card took a break.', 'Reload'); });
  led(4); await rest();
  const tex = bakeTextures(renderer), M = makeMaterials(tex);
  const sky = app.sky = new Sky(tex); scene.add(sky.mesh);
  led(6); await rest();
  const city = app.city = buildCity(sky, stage.tierName); scene.add(city.group);
  led(8); await rest();
  const tower = app.tower = buildTower(M, scene, sky);
  led(11); await rest();
  const lifts = app.lifts = buildLifts(M, scene);
  const sim = app.sim = new Sim({ algo: store.get('algo', 'eta'), seed: 3 + Math.floor(Math.random() * 900) }); sim.live = true;
  const cast = new Cast({ detail: stage.tierName === 'low' ? 0.72 : 1 });
  const life = app.life = new Life({ sim, tower, cast, scene, count: +(q.get('people') ?? { high: 78, medium: 58, low: 38 }[stage.tierName]), seed: Math.floor(Math.random() * 1e6) });
  let n = 0; for (const _ of life.populate()) if (++n % 6 === 0) { led(Math.min(17, 11 + Math.floor(n / 9))); await rest(); }
  app.light = new Lighting(stage, sky);
  stage.onTier = (t) => app.light.setShadow(t.shadow);

  // You.
  const person = cast.person('you', 1); scene.add(person.mesh);
  const me = app.me = sim.addPax({ from: LOBBY, isPlayer: true, x: 0.9, z: 4.9 });
  Object.assign(me, { person, ox: 0, oz: 0, px: me.x, pz: me.z, speed: 1.65, idle: 0, face: 0.2, emote: null });
  app.hide = [person.mesh, ...life.people.map((o) => o.person.mesh)];

  app.dir = new Director(camera, $('#scene'));
  app.extras = makeExtras(scene);
  app.ui = new UI(app); app.ui.algo(sim.algoKey);
  sim.on(news);
  wire();
  led(18); await rest();
  // Let some life happen before anybody looks.
  for (let i = 0; i < 700; i++) { sim.step(STEP); life.step(STEP, app.hour); }
  app.setHour(+(q.get('h') ?? app.hour));
  await warm();
  enterFloor(LOBBY);
  led(19); await rest();
  stage.fu.uFade.value = 0;
  frame(performance.now()); frame(performance.now() + 16);
  led(20); await rest();
}

// Prepare every material behind the cover. What the lobby needs comes first.
async function warm() {
  const { stage, light, tower, lifts } = app, { renderer, scene, camera } = stage;
  floorsOn(() => true); tower.setFront(LOBBY, true);
  light.bakeSky(); scene.environment = light.skyRT.texture;
  // An empty test exposure first, so the bounce light exists and materials are built to use it.
  const kids = scene.children.map((o) => o.visible); scene.children.forEach((o) => { o.visible = false; });
  light.grid.bake(renderer, scene, { cubemapSize: 8, near: 0.05, far: 600, start: 0, count: 1, pass: 0 });
  scene.children.forEach((o, i) => { o.visible = kids[i]; }); await rest();
  for (const inside of [true, false]) {
    light.aim(inside ? LOBBY : null, tower);
    renderer.setRenderTarget(stage.composer.renderTarget1);
    await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 9000))]);
    renderer.setRenderTarget(null);
  }
  const w = app.warmer = new Warmer(stage, light), shared = scene.children.filter((o) => !tower.floors.some((f) => f && f.group === o));
  for (const o of [tower.floors[LOBBY].group, tower.front, lifts.landings[LOBBY], ...shared.filter((o) => !lifts.landings.includes(o))]) w.add(o, true, false);
  while (w.run(40, tower, LOBBY)) await rest();
  // The rest is done little by little while you read the title and walk about.
  for (const f of tower.floors) if (f) w.add(f.group, true, true);
  for (const o of shared) w.add(o, true, true);
}

// ---- things only the camera sees ---------------------------------------------------
function makeExtras(scene) {
  // Ring on the floor where you clicked.
  const ring = new T.Mesh(new T.RingGeometry(0.2, 0.26, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.5, 0.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.renderOrder = 6; scene.add(ring);
  // Lifts glowing through the walls when you look at the whole building.
  const xray = new T.Group(), box = new T.BoxGeometry(CAB.w, CAB.h, 1), dot = new T.SphereGeometry(0.21, 12, 10), edge = new T.EdgesGeometry(box);
  const cabs = CAR_X.map((x) => {
    const g = new T.Group(); g.position.x = x;
    const fill = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(0.6, 0.27, 0.05), transparent: true, opacity: 0.88, depthTest: false, depthWrite: false, toneMapped: false })); fill.position.y = CAB.h / 2;
    const line = new T.LineSegments(edge, new T.LineBasicMaterial({ color: new T.Color(1.1, 0.75, 0.3), depthTest: false, transparent: true, toneMapped: false })); line.position.y = CAB.h / 2;
    const dots = Array.from({ length: 8 }, (_, i) => { const d = new T.Mesh(dot, new T.MeshBasicMaterial({ color: 0xfff0d0, depthTest: false, transparent: true })); d.position.set(-0.66 + (i % 4) * 0.44, 0.55 + Math.floor(i / 4) * 0.6, 0.6); d.renderOrder = 32; g.add(d); return d; });
    fill.renderOrder = 30; line.renderOrder = 31; g.add(fill, line); g.position.z = 0.3; xray.add(g); return { g, dots, fill };
  });
  xray.visible = false; scene.add(xray);
  return { ring, ringT: 1, xray, cabs };
}

// ---- moving between views -------------------------------------------------------------
let fade = 0, fadeGoal = 0, after = null;
// Quick dip to black, do the heavy work in the dark, then open up again.
function cut(fn, instant) { if (after) { after(); after = null; } if (instant || document.hidden) { fn(); return; } fadeGoal = 1; after = fn; }

function floorsOn(test) { const { tower, lifts } = app; tower.floors.forEach((o, i) => { if (o) o.group.visible = test(i); }); lifts.landings.forEach((o, i) => { if (o) o.visible = test(i); }); }

function enterFloor(f) {
  const { tower, light, stage, dir } = app;
  app.shown = f; app.shot = 'floor'; if (stage.viewK && stage.viewK !== 1) { stage.viewK = 1; stage.resize(); }
  floorsOn((i) => i === f);
  tower.outside.visible = false; app.extras.xray.visible = false; app.lifts.back.visible = false;
  stage.mirrors = tower.floors[f].mirrors; stage.liveShadow = true;
  tower.setFront(f, true);
  light.enter(f, tower, app.hide); app.litHour = app.hour;
  dir.set('floor', { floor: f }); dir.cut();
  app.sound.ambience(f === 19 ? 'server' : tower.floors[f].ambience);
}
function enterOutside(shot) {
  const { tower, light, stage, dir } = app;
  app.shown = null; app.shot = shot;
  const all = shot === 'tower', k = all && stage.tierName !== 'high' ? 0.8 : 1;
  if ((stage.viewK ?? 1) !== k) { stage.viewK = k; stage.resize(); }
  floorsOn(() => all); app.lifts.landings.forEach((o) => { if (o) o.visible = all; });
  tower.outside.visible = true; app.extras.xray.visible = all; app.lifts.back.visible = shot === 'outside';
  stage.mirrors = []; stage.liveShadow = !all; stage.renderer.shadowMap.needsUpdate = true; app.shadowT = 0;
  tower.setFront(null);
  light.aim(null, tower); light.show(null, tower); app.litHour = app.hour;
  dir.set(shot); dir.gYaw = dir.yaw = 0; dir.gPitch = dir.pitch = 0; dir.cut();
}

// Decide what the camera should be showing and go there if it is not.
function direct(instant) {
  const { me, sim, dir } = app;
  const riding = me.phase === 'ride' && sim.cars[me.car].door < 0.12;
  let want = 'floor', f = me.floor;
  if (app.view === 'tower') want = 'tower';
  else if (app.view === 'lift') want = 'outside';
  else if (app.view === 'floor') f = app.watch;
  else if (me.phase === 'ride' && (riding || app.shown === null)) {
    const c = sim.cars[me.car], stop = c.door > 0.02;
    // Inside for the start and the end, outside for the long middle and for stops on the way.
    const mid = me.to && c.target !== null && Math.abs(c.pos - c.target) > 2.2 && Math.abs(c.v) > 4.6 && app.rideT > 3.2;
    want = stop && !(c.floor === me.to) ? 'outside' : mid || (app.shot === 'outside' && Math.abs(c.v) > 2.9) ? 'outside' : 'inside';
    if (app.rideCam) want = app.rideCam;
  }
  const same = want === app.shot && (want !== 'floor' || f === app.shown);
  if (same || after) return;
  const go = () => {
    if (want === 'floor') {
      const from = app.shot; enterFloor(f);
      dir.pan = dir.gPan = Math.sin(dir.glide) * 5.2; dir.zoom = dir.gZoom = 0; dir.yaw = dir.gYaw = 0; dir.pitch = dir.gPitch = 0;
      if (app.view === 'me' && from !== 'floor' && me.phase !== 'free') {
        // Start close to the doors you step out of, then drift back.
        const x = CAR_X[me.car ?? 0], y = floorY(f), s = x > 0 ? -1 : 1; dir.pos.set(x + s * 1.5, y + 1.55, 4.3); dir.look.set(x, y + 1.35, -1); dir.fov = 46; dir.snap = false; dir.vel = null; dir.arrive = 1;
      }
    } else { if (want === 'outside') { dir.side = (app.view === 'lift' ? CAR_X[app.car] : CAR_X[me.car]) > 0 ? 1 : -1; } enterOutside(want); }
  };
  cut(go, instant);
}

// ---- news from the simulation ------------------------------------------------------------
const panOf = (car) => clamp(car.x / 7, -0.8, 0.8);
function news(type, d) {
  const { sound, me, sim, ui } = app;
  const heard = d?.car && ((app.shown !== null && d.floor === app.shown) || (app.shown === null && app.shot !== 'tower' && d.car.i === cameraCar()));
  if (type === 'arrive' && heard) { sound.ding(d.dir, panOf(d.car)); sound.doors(true, panOf(d.car)); }
  if (type === 'closing' && heard) sound.doors(false, panOf(d.car));
  if (type === 'reopen' && heard) sound.doors(true, panOf(d.car), 0.6);
  if (type === 'press' && d.floor === app.shown) sound.press();
  if (type === 'playerAtPanel') { me.face = Math.PI; }
  if (type === 'arrive' && d.car.i === me.car && me.phase === 'ride') sound.say(`Floor ${d.floor}. ${FLOOR_INFO[d.floor].name}.`);
  if (type === 'arrive' && me.phase === 'wait' && d.floor === me.floor && app.view === 'me' && (d.dir === 0 || d.dir === me.wantDir)) sound.say(`Lift ${CAR_NAMES[d.car.i]}, going ${me.wantDir > 0 ? 'up' : 'down'}.`);
  if (type === 'playerIn') { app.rideT = 0; app.rideCam = null; }
  if (type === 'playerLeaving') { app.landed = true; app.repick = false; }
  if (type === 'playerOut') {
    me.idle = 0;
    const f = d.floor, first = !app.visited.has(f);
    if (first) { app.visited.add(f); store.set('visited', [...app.visited]); if (app.visited.size === FLOORS) { setTimeout(() => { me.emote = ['cheer', 9]; sound.chimeUp(); app.toast('All twenty floors. The whole building waves at you.', 9); for (const o of app.life.people) if (o.floor === me.floor && o.state === 'stay') { o.was = o.pose; o.pose = 'cheer'; o.until = app.life.time + 9; } }, 1500); } }
  }
  if (type === 'done' || type === 'playerIn') ui?.stats();
}
const cameraCar = () => (app.view === 'lift' ? app.car : app.me.car);

// ---- what the buttons do --------------------------------------------------------------------
Object.assign(app, {
  toast(text, s = 4) { app.note = text; app.noteT = s; },
  toggleTower() { app.view = app.view === 'tower' ? 'me' : 'tower'; app.sound.click(); app.dir.gDist = 1; app.dir.idle = 0; },
  toggleRide() { if (app.view === 'lift') app.view = 'me'; else { let best = 0; app.sim.cars.forEach((c, i) => { if (c.pax.length + Math.abs(c.v) > app.sim.cars[best].pax.length + Math.abs(app.sim.cars[best].v)) best = i; }); app.watchLift(best); } app.sound.click(); },
  watchLift(i) { if (app.view === 'lift' && app.car === i) { app.view = 'me'; return; } app.view = 'lift'; app.car = i; app.dir.side = CAR_X[i] > 0 ? 1 : -1; },
  watchFloor(f) { app.sound.click(); if (f === app.me.floor && app.me.phase !== 'ride') { app.view = 'me'; return; } app.view = 'floor'; app.watch = f; app.dir.glide = f % 2 ? 0.7 : 3.9; if (innerWidth < 760) app.ui.showMap(false); },
  home() { app.view = 'me'; },
  sendLift(i, f) { if (!app.manual) return; app.sound.press(); app.sim.send(i, f); },
  setAlgo(k) { app.sim.setAlgorithm(k); Object.assign(app.sim.stats, { served: 0, waits: [], journeys: [], energy: 0, distance: 0, longest: 0, starts: 0 }); if (k !== 'manual') store.set('algo', k); app.ui.algo(k); app.sound.click(); if (k === 'manual') { app.toast('The lifts are yours. Tap a glowing square on the map to send one.', 7); if (innerWidth < 760) app.ui.showMap(true); } },
  toggleSound() { app.sound.toggle(); store.set('sound', app.sound.on); return app.sound.on; },
  volume(k, v) { app.sound.vol[k] = v; app.sound.apply(); },
  setHour(h) { app.hour = h; app.sky.set(h); app.stage.fu.uExposure.value = app.sky.state.exposure; },
  set(k, v) {
    app.settings[k] = v;
    if (k === 'traffic') app.life.traffic = v;
    if (k === 'voice') { app.sound.voice = v; if (v) app.sound.say('Sky lobby. Going up.'); }
    if (k === 'quality') { store.set('quality', v); app.stage.setTier(v === 'auto' ? guessTier() : v); }
  },
  callLift() { const { me, sim } = app; if (app.view !== 'me') app.view = 'me'; if (me.phase === 'free') { me.path = []; me.emote = null; sim.playerToPanel(me); } },
  press(how) { const { me, sim, sound } = app; me.pressT = 0.7; sound.press(); setTimeout(() => { if (me.phase === 'atPanel') sim.playerCall(me, how); }, 420); },
  giveUp() { const { me, sim } = app; if (me.phase === 'wait' || me.phase === 'atPanel' || me.phase === 'gather') { const c = sim.calls.find((k) => k.floor === me.floor && k.dir === me.wantDir); if (c && me.phase !== 'atPanel') { c.riders--; if (c.riders <= 0) sim.calls.splice(sim.calls.indexOf(c), 1); } me.phase = 'free'; me.tCall = null; me.to = null; me.car = null; me.wantDir = undefined; me.path = []; } },
  walkTo(x, z) {
    const { me, sim, extras } = app;
    if (!['free', 'wait', 'atPanel', 'toPanel', 'gather'].includes(me.phase)) return;
    if (me.phase === 'toPanel') me.phase = 'free'; else app.giveUp();
    const nav = app.tower.floors[me.floor].nav, [i, j] = nav.nearest(...nav.cell(x, z)); if (!nav.clear(x, z, x, z)) { x = -12 + (i + 0.5) * nav.s; z = (j + 0.5) * nav.s; }
    me.path = nav.route(me.x, me.z, x, z); me.emote = null; me.idle = 0;
    extras.ring.position.set(x, floorY(me.floor) + 0.02, z); extras.ringT = 0;
  },
  pickFloor(f) { const { me, sim, light, tower, sound } = app; sound.press(); me.pressT = 0.5; app.repick = false; sim.playerDest(me, f); if (app.shown === null && f) light.prepare(f, tower, app.hide); else app.prep = f; },
});

// ---- pointer and keyboard ----------------------------------------------------------------------
const ray = new T.Raycaster(), v2 = new T.Vector2(), keys = new Set();
function aimRay(e) { v2.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(v2, app.stage.camera); return ray.ray; }
const hitPlane = (r, axis, at) => { const t = (at - r.origin[axis]) / r.direction[axis]; return t > 0 ? r.origin.clone().addScaledVector(r.direction, t) : null; };
function whoIs(r) { let best = null, bd = 1e9; for (const p of app.life.shown ?? []) { const c = new T.Vector3(p.x, p.y + 0.85, p.z), t = c.clone().sub(r.origin).dot(r.direction); if (t < 0.3) continue; const d = r.origin.clone().addScaledVector(r.direction, t).sub(c); if (Math.hypot(d.x, d.z) < 0.3 && Math.abs(d.y) < 0.9 && t < bd) { bd = t; best = p; } } return best; }
function towerFloor(r) {
  const b = new T.Box3(new T.Vector3(-12.2, 0, -2.9), new T.Vector3(12.2, floorY(FLOORS) + H + 2, 10.2)), p = r.intersectBox(b, new T.Vector3());
  return p ? clamp(Math.floor(p.y / H) + 1, 1, FLOORS) : null;
}
function pickAt(e) {
  const r = aimRay(e);
  if (app.shot === 'tower') { const f = towerFloor(r); return f ? { kind: 'floor', f } : null; }
  if (app.shot !== 'floor') return null;
  const who = whoIs(r), y = floorY(app.shown); if (who) return { kind: 'person', who };
  const w = hitPlane(r, 'z', 0.05), g = hitPlane(r, 'y', y);
  if (w && (!g || g.z < 0.05) && w.y - y < 3.2) {
    if (Math.abs(w.x - PANEL.x) < 0.45 && w.y - y > 0.6 && w.y - y < 1.7) return { kind: 'panel' };
    if (CAR_X.some((x) => Math.abs(w.x - x) < 1)) return { kind: 'panel' };
    return { kind: 'walk', x: clamp(w.x, -11, 11), z: 0.8 };
  }
  if (g && Math.abs(g.x) < 12 && g.z < 10) return { kind: 'walk', x: clamp(g.x, -11.4, 11.4), z: clamp(g.z, 0.5, 9.4) };
  return null;
}
function wire() {
  const { dir, me } = app, canvas = $('#scene');
  dir.onTap = (e) => {
    app.sound.start();
    const p = pickAt(e); if (!p) return;
    if (p.kind === 'floor') { app.watchFloor(p.f); return; }
    if (p.kind === 'person') {
      if (p.who.o === me) { me.emote = ['wave', 2.4]; app.talk = { o: me, y: 0, t: 2.6, text: ['Hello!', 'Where shall we go?', 'I like these doors.'][Math.floor(Math.random() * 3)] }; return; }
      const L = LINES[p.who.o.type] ?? LINES.casual; app.talk = { o: p.who.o, t: 3.8, text: L[(p.who.o.said = (p.who.o.said ?? Math.floor(Math.random() * 3)) + 1) % L.length] }; app.sound.click(); return;
    }
    if (app.view !== 'me') return;
    if (p.kind === 'panel') app.callLift(); else app.walkTo(p.x, p.z);
  };
  dir.onHover = (e) => {
    if (e.pointerType !== 'mouse') return;
    const p = pickAt(e), tip = $('#tip');
    canvas.className = p && (p.kind !== 'walk') ? 'point' : app.shot === 'tower' ? 'drag' : '';
    if (p?.kind === 'floor') { tip.textContent = `${p.f}, ${FLOOR_INFO[p.f].name}`; tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`; tip.classList.add('on'); app.tipOn = true; } else if (app.tipOn) { tip.classList.remove('on'); app.tipOn = false; }
  };
  canvas.addEventListener('pointerleave', () => { if (app.tipOn) { $('#tip').classList.remove('on'); app.tipOn = false; } });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), onBtn = e.target.tagName === 'BUTTON';
    if (k === 'escape') { if (app.ui.open) app.ui.closePanel(); else if (app.view !== 'me') app.home(); else if (me.phase === 'atPanel') app.giveUp(); return; }
    if ((k === 'enter' || k === ' ') && !onBtn && document.body.classList.contains('open')) { e.preventDefault(); $('#act .btn')?.click(); return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (me.phase === 'atPanel' && !app.sim.algo.destination && (k === 'arrowup' || k === 'arrowdown')) { const up = k === 'arrowup'; if (up ? me.floor < FLOORS : me.floor > 1) app.press({ dir: up ? 1 : -1 }); return; }
      if (!e.target.closest?.('#panel, #map, #act')) { keys.add(k); e.preventDefault(); }
    }
    if (k === 'b') app.toggleTower(); if (k === 'm') $('#bSound').click();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  app.stage.onResize = () => { if (document.body.classList.contains('open')) app.ui.resize(); }; app.ui.resize();
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.sound.ctx?.suspend(); else if (app.sound.on) app.sound.ctx?.resume(); });
}

// ---- the bar at the bottom ------------------------------------------------------------------------
function actions() {
  const { ui, me, sim } = app, { btn, line } = { btn: ui.btn.bind(ui), line: ui.line.bind(ui) }, L = (t) => { const p = document.createElement('div'); p.className = 'line'; p.textContent = t; return p; }, row = (...b) => { const d = document.createElement('div'); d.className = 'btns'; d.append(...b.filter(Boolean)); return d; };
  const ph = me.phase, car = me.car !== null && me.car >= 0 ? sim.cars[me.car] : null;
  if (app.view === 'tower') { ui.act('tower', () => [L(matchMedia('(pointer: coarse)').matches ? 'Drag to turn, pinch to move closer, tap a floor to look in' : 'Drag to turn, scroll to move closer, click a floor to look in'), row(btn('Back to you', app.home))]); return; }
  if (app.view === 'floor') { ui.act('floor' + app.watch, () => [row(btn('Back to you', app.home), btn('Floor above', () => app.watchFloor(Math.min(FLOORS, app.watch + 1)), true), btn('Floor below', () => app.watchFloor(Math.max(1, app.watch - 1)), true))]); return; }
  if (app.view === 'lift') {
    const c = sim.cars[app.car], t = `Lift ${CAR_NAMES[app.car]}, ${c.state === 'moving' ? (c.v > 0 ? 'going up past' : 'going down past') : c.door > 0 ? 'doors open on' : 'resting on'} ${Math.round(c.pos)}, ${c.pax.length ? `${c.pax.length} aboard` : 'empty'}`;
    ui.act('lift' + app.car, () => [L(t), row(btn('Back to you', app.home), btn('Next lift', () => app.watchLift((app.car + 1) % 4), true))]); line(t); return;
  }
  if (app.note) { ui.act('note' + app.note, () => [L(app.note)]); return; }
  if (ph === 'free') { ui.act('free' + app.moved, () => [app.moved ? null : L('Tap the floor to walk around'), row(btn('Call a lift', app.callLift))]); return; }
  if (ph === 'toPanel') { ui.act('to', () => []); return; }
  if (ph === 'atPanel') {
    if (sim.algo.destination) ui.act('dest', () => [ui.keypad('Choose your floor and you will be sent to the right lift', me.floor, null, (f) => { app.prep = f; app.press({ dest: f }); })]);
    else ui.act('dirs' + me.floor, () => [row(me.floor < FLOORS && btn('Going up', () => app.press({ dir: 1 })), me.floor > 1 && btn('Going down', () => app.press({ dir: -1 })), btn('Never mind', app.giveUp, true))]);
    return;
  }
  if (ph === 'wait' || ph === 'gather') {
    const call = sim.calls.find((c) => c.floor === me.floor && c.dir === me.wantDir && (!c.dest || c.dest === me.to));
    let t = 'The doors are open, in you go';
    if (call && call.car < 0) t = 'No lift is coming until you send one';
    else if (call) { const c = sim.cars[call.car], s = Math.max(1, Math.round(sim.eta(c, call))), away = Math.abs(Math.round(c.pos) - me.floor); t = `Lift ${CAR_NAMES[call.car]} is coming, ${away ? `${away} floor${away > 1 ? 's' : ''} away` : 'nearly here'}, about ${s} seconds`; }
    ui.act('wait', () => [L(t), row(btn('Never mind', app.giveUp, true))]); line(t); return;
  }
  if (ph === 'ride') {
    if (!me.to || app.repick) { ui.act('ride' + me.floor + me.to, () => [ui.keypad('Where would you like to go?', me.to ? null : Math.round(car.pos), me.to, app.pickFloor)]); return; }
    const c = car, t = c.door > 0.05 && c.floor !== me.to ? `Stopping at ${c.floor}, ${FLOOR_INFO[c.floor].name}` : `Next stop for you: ${me.to}, ${FLOOR_INFO[me.to].name}`;
    ui.act('go' + me.to, () => [L(t), row(btn('Change floor', () => { app.repick = true; app.rideCam = 'inside'; }, true), btn('Switch camera', () => { app.rideCam = app.shot === 'inside' ? 'outside' : 'inside'; }, true))]); line(t); return;
  }
  ui.act('none', () => []);
}

// ---- every frame ---------------------------------------------------------------------------------------
let last = 0, acc = 0, clockT = 0, bolt = 6, wet = 0;
function stepKeys() {
  const { me } = app; if (!keys.size || app.view !== 'me' || !['free', 'wait', 'atPanel', 'toPanel'].includes(me.phase)) return;
  const L = keys.has('a') || keys.has('arrowleft'), R = keys.has('d') || keys.has('arrowright'), Up = keys.has('w') || keys.has('arrowup'), D = keys.has('s') || keys.has('arrowdown');
  let x = (R ? 1 : 0) - (L ? 1 : 0), z = (D ? 1 : 0) - (Up ? 1 : 0); if (!x && !z) return;
  if (me.phase === 'toPanel') me.phase = 'free'; else if (me.phase !== 'free') app.giveUp();
  const a = app.dir.yaw, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(x, z); [x, z] = [(x * c + z * s) / l, (z * c - x * s) / l];
  const nav = app.tower.floors[me.floor].nav, d = 0.32, ok = (u, w) => u > -11.6 && u < 11.6 && w > 0.4 && w < 9.6 && (nav.clear(u, w, u, w) || !nav.clear(me.x, me.z, me.x, me.z));
  if (ok(me.x + x * d, me.z + z * d)) me.path = [[me.x + x * d, me.z + z * d]]; else if (ok(me.x + x * d, me.z)) me.path = [[me.x + x * d, me.z]]; else if (ok(me.x, me.z + z * d)) me.path = [[me.x, me.z + z * d]]; else me.path = [];
  me.emote = null; me.idle = 0; app.moved = true;
}

function frame(ms) {
  const raw = ms - last || 16; last = ms;
  const dt = clamp(raw / 1000, 0.001, 0.06), { sim, life, me, stage, dir, sky, tower, lifts, light, sound, ui, settings: S, extras } = app, t = ms / 1000;
  U.uTime.value = t;
  // The simulation always moves in equal small steps. Drawing fills in between.
  acc += dt * S.speed;
  while (acc >= STEP) {
    for (const p of sim.pax) { p.px = p.x; p.pz = p.z; } for (const c of sim.cars) c.py = c.y;
    stepKeys(); sim.step(STEP); life.step(STEP, app.hour); acc -= STEP;
  }
  const alpha = acc / STEP;
  for (const c of sim.cars) c.ry = (c.py ?? c.y) + (c.y - (c.py ?? c.y)) * alpha;
  app.waiting.fill(0); for (const p of sim.pax) if (!p.isPlayer && (p.phase === 'wait' || p.phase === 'gather')) app.waiting[p.floor]++;

  // Clock and weather.
  if (S.flow && !app.held) app.hour = (app.hour + dt * S.speed / 70) % 24;
  wet += ((S.weather === 'clear' ? 0 : S.weather === 'rain' ? 0.7 : 1) - wet) * Math.min(1, dt * 0.7); if (wet < 0.004) wet = 0;
  clockT += dt;
  if (clockT > 0.25 || Math.abs(sky.rain - wet) > 0.01) { clockT = 0; sky.rain = wet; app.setHour(app.hour); light.aim(light.aimed ?? null, tower); }
  if (S.weather === 'storm') { bolt -= dt; if (bolt < 0) { bolt = 5 + Math.random() * 11; sound.thunder(); app.flash = 1; } }
  app.flash = Math.max(0, (app.flash ?? 0) - dt * 3.2); sky.u.uFlash.value = app.flash * (0.6 + 0.4 * Math.sin(t * 60)) * 1.6;

  // View changes.
  app.rideT = (app.rideT ?? 0) + dt;
  direct();
  fade += (fadeGoal - fade) * (1 - Math.exp(-dt * (fadeGoal ? 24 : 9)));
  if (after && fade > 0.94) { const fn = after; after = null; fade = 1; stage.fu.uFade.value = 1; fn(); fadeGoal = 0; }
  stage.fu.uFade.value = fade < 0.004 ? 0 : fade;
  if (app.landed && app.view === 'me' && app.shown === me.floor && !after) { app.landed = false; ui.card(me.floor); }
  if (app.view !== 'me' || me.phase === 'atPanel') ui.card(null);
  if (me.phase === 'ride' && !me.to) app.prep = null;
  if (app.prep && app.shown === null && me.phase === 'ride' && me.to) { light.prepare(me.to, tower, app.hide); app.prep = null; }

  // Light: finish the job at hand, otherwise follow the sun a little at a time.
  const shotF = app.shown;
  if (light.job) { const left = light.job.quiet ? (sim.cars[me.car ?? 0]?.v ? 3 : 2) : 2; light.work(raw > 30 ? 1 : left); } else if (shotF !== null) { let d = Math.abs(app.hour - app.litHour); d = Math.min(d, 24 - d); if (d > 0.3 || Math.abs(wet - (app.litWet ?? 0)) > 0.25) { app.litHour = app.hour; app.litWet = wet; light.refresh(tower, app.hide); } }
  if (shotF === null && Math.min(Math.abs(app.hour - app.litHour), 24 - Math.abs(app.hour - app.litHour)) > 0.25) { app.litHour = app.hour; if (!light.job) light.show(null, tower); stage.renderer.shadowMap.needsUpdate = true; }

  // Rooms: only what the camera can see moves.
  const camCar = app.shot === 'outside' || app.shot === 'inside' ? sim.cars[cameraCar() ?? 0] : null;
  if (camCar) for (let f = 1; f <= FLOORS; f++) { const on = sim.cars.some((c) => c.door > 0.01 && c.floor === f && Math.abs(c.ry - camCar.ry) < 14); if (tower.floors[f].group.visible !== on) { tower.floors[f].group.visible = on; lifts.landings[f].visible = on; } }
  for (let f = 1; f <= FLOORS; f++) if (tower.floors[f].group.visible && (shotF !== null || (f + frameNo) % 3 === 0)) tower.floors[f].update?.(t, shotF !== null ? dt : dt * 3, { hour: app.hour, sim });
  if (shotF !== null) {
    const fl = tower.floors[shotF].flicker;
    if (fl === 'spooky') { const n = Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1) + Math.sin(t * 13) * 0.35, k = n < -1.25 ? 0.12 + Math.random() * 0.4 : 1; for (let i = 0; i < 4; i++) tower.flick(shotF, i, k); }
    else if (typeof fl === 'number') tower.flick(shotF, fl, 0.84 + 0.1 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23.7));
  }
  app.city.update(dt, t); lifts.update(sim, alpha, dt, t);
  if (shotF !== null) lifts.setCall(shotF, sim.calls.some((c) => c.floor === shotF && c.dir > 0), sim.calls.some((c) => c.floor === shotF && c.dir < 0)); lifts.call.visible = shotF !== null;

  // People, you included.
  if (me.moving) { me.idle = 0; app.moved ||= me.phase === 'free'; } else me.idle += dt;
  me.pressT = Math.max(0, (me.pressT ?? 0) - dt); if (me.emote && (me.emote[1] -= dt) < 0) me.emote = null;
  const inCab = me.phase === 'ride' || (me.z < -0.3 && (me.phase === 'board' || me.phase === 'alight')), meY = me.phase === 'ride' ? sim.cars[me.car].ry : floorY(me.floor);
  const seen = (f) => app.shot === 'tower' || (shotF !== null ? f === shotF : tower.floors[f].group.visible && Math.abs(floorY(f) - (camCar?.ry ?? 0)) < 9);
  const cabs = (p) => { const c = sim.cars[p.car]; return shotF !== null ? c?.door > 0.01 && c.floor === shotF : app.shot === 'tower' || (camCar && Math.abs(c.ry - camCar.ry) < 16); };
  const meSeen = inCab ? cabs(me) : seen(me.floor); if (me.person.mesh.visible !== meSeen) { me.person.mesh.visible = meSeen; me.person.fresh = true; me.lx = undefined; }
  const fun = { 5: 'dance', 9: 'dance', 16: 'shiver', 20: 'dance', 6: 'look', 12: 'look', 15: 'look', 7: 'look', 17: 'look', 13: 'shiver' }[me.floor];
  const act = me.emote ? me.emote[0] : me.pressT > 0 ? 'press' : me.phase === 'free' && me.idle > 7 && fun ? fun : (me.phase === 'wait' && me.idle > 12) ? 'phone' : 'stand';
  let camLook = null;
  if (me.phase === 'free' && !me.moving && me.idle < 1.4) camLook = [0, -0.05];
  const mine = meSeen ? { o: me, x: me.px + (me.x - me.px) * alpha, z: me.pz + (me.z - me.pz) * alpha, y: meY, rot: me.phase === 'ride' ? 0 : me.face, act, walking: me.moving, floor: me.floor, fixed: inCab, look: camLook } : null;
  life.render(dt, alpha, { seen, cabs, player: mine, near: shotF !== null || !!camCar });

  // Speech.
  if (app.talk) {
    app.talk.t -= dt; const o = app.talk.o, m = o.person.mesh;
    if (app.talk.t <= 0 || !m.visible || app.shot === 'tower') { app.talk = null; ui.bubble(null); } else { const v = m.position.clone(); v.y += 1.72 * o.person.size / 1.05; v.project(stage.camera); ui.bubble(app.talk.text, (v.x * 0.5 + 0.5) * innerWidth + 8, (0.5 - v.y * 0.5) * innerHeight); }
  }
  if (app.note) { app.noteT -= dt; if (app.noteT < 0) app.note = null; }

  // Camera.
  if (app.shot === 'floor') { const b = app.view === 'me' && (me.phase === 'board' || (me.phase === 'ride' && shotF !== null)); dir.mode = b ? 'boarding' : 'floor'; if (b) dir.car = me.car; }
  dir.update(dt, { player: app.view === 'me' && !inCab ? { x: me.x, z: me.z } : null, view: shotF ? tower.floors[shotF].view : null, car: camCar ? { x: CAR_X[camCar.i], y: camCar.ry } : null, v: camCar?.v ?? 0, focusY: floorY(app.watch) + 2 });

  stage.bloom.strength += ((app.shot === 'inside' ? 0.1 : 0.32) - stage.bloom.strength) * 0.2;
  // X-ray lifts, walking marker.
  if (extras.xray.visible) { const front = Math.cos(dir.az) > -0.15; extras.cabs.forEach((c, i) => { const s = sim.cars[i]; c.g.position.y = s.ry; c.g.visible = front; c.dots.forEach((d, k) => { d.visible = k < s.pax.length; }); }); }
  extras.ringT = Math.min(1, extras.ringT + dt * 1.5); extras.ring.material.opacity = 1 - extras.ringT; extras.ring.scale.setScalar(0.7 + extras.ringT * 0.9); extras.ring.visible = extras.ringT < 1 && shotF === me.floor;

  // Sound.
  const c = camCar ?? sim.cars.reduce((a, b) => (Math.abs(b.pos - (shotF ?? 10)) - Math.abs(b.v) * 0.3 < Math.abs(a.pos - (shotF ?? 10)) - Math.abs(a.v) * 0.3 ? b : a)), near = camCar ? 1 : app.shot === 'tower' ? 0 : clamp(1 - Math.abs(c.pos - shotF) / 3.5, 0, 1) * 0.5;
  sound.update({ v: c.v, near, inCab: app.shot === 'inside' || (app.shot === 'outside' && app.view === 'me'), rain: wet, muffle: app.shot === 'floor' ? 0 : 1, floorBed: 1 });

  // Words and numbers.
  if (++frameNo % 4 === 0 || !ui.actKey) {
    if (app.view === 'lift') { const k = sim.cars[app.car]; ui.place(String(clamp(Math.round(k.pos), 1, 20)), `Lift ${CAR_NAMES[app.car]}`, 'Filmed from the street side'); }
    else if (app.shot === 'tower') ui.place(null, 'The whole building', 'Twenty floors, seen from across the street');
    else if (shotF === null && me.car !== null) ui.place(String(clamp(Math.round(sim.cars[me.car].pos), 1, 20)), `Lift ${CAR_NAMES[me.car]}`, me.to ? `On the way to ${FLOOR_INFO[me.to].name}` : 'Standing still');
    else if (shotF) ui.place(String(shotF), FLOOR_INFO[shotF].name, FLOOR_INFO[shotF].line);
    ui.map({ sim, me: me.phase === 'ride' ? null : me.floor, floor: shotF, visited: app.visited, waiting: app.waiting, view: app.view, car: app.car });
    ui.clock(app.hour); ui.view(app.view); actions(); if (frameNo % 60 === 0) ui.stats();
  }
  if (app.warmer) { const open = document.body.classList.contains('open'); if ((!open || frameNo % 5 === 0) && !after && !light.job && !app.warmer.run(open ? 1 : 24, tower, LOBBY)) { app.warmer.dispose(); app.warmer = null; } }
  stage.render(shotF !== null && stage.mirrors.length ? floorY(shotF) : null);
  if (S.quality === 'auto' && !q.has('q') && document.body.classList.contains('open') && !app.warmer && (app.shot !== 'tower' || raw > 45)) stage.govern(raw);
}
let frameNo = 0;

// ---- opening ----------------------------------------------------------------------------------------------
function sorry(text, button) { $('#cover').className = ''; $('#coverLine').textContent = text; $('#coverFine').textContent = ''; const b = $('#enter'); b.disabled = false; b.textContent = button; b.onclick = () => location.reload(); }
window.app = app;
build().then(() => {
  const { stage, me, life, sound } = app;
  app.life.onStep = (p) => { const n = Math.floor(p.o.person.phase / Math.PI); if (n !== p.o.stepN) { p.o.stepN = n; if (app.shown !== null) sound.step(SURFACE[app.shown], p.o === me ? 1 : 0.42, clamp((p.x - stage.camera.position.x) / 9, -0.9, 0.9)); } };
  stage.renderer.setAnimationLoop(frame);
  $('#cover').classList.add('ready');
  // Your character stands beside the title.
  if (innerWidth > innerHeight) { app.dir.shift = app.dir.shiftX = -innerWidth * 0.2; } app.dir.gYaw = app.dir.yaw = 0;
  const b = $('#enter'); b.disabled = false; b.textContent = 'Step inside';
  const go = () => {
    sound.on = store.get('sound', true); if (sound.on) sound.start(); $('#bSound').setAttribute('aria-pressed', sound.on);
    app.ui.resize(); $('#cover').classList.add('gone'); setTimeout(() => $('#cover').remove(), 900);
    document.body.classList.remove('loading'); document.body.classList.add('open');
    me.emote = ['wave', 2.6]; $('#scene').focus({ preventScroll: true });
  };
  b.onclick = go; b.focus({ preventScroll: true });
  if (q.has('go')) go();
  document.body.dataset.ready = 1;
}).catch((e) => { console.error(e); sorry('This building needs 3D graphics, and this browser could not start them. Try a recent version of Chrome, Safari, Edge or Firefox.', 'Try again'); });
