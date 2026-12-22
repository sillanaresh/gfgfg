// The light rig for the floor on show: sunlight, soft overhead shadow, real
// reflections of the room, and baked bounce light that refreshes in slices.
import * as T from '../../vendor/three.js';
import { CEIL, floorY } from '../config.js';
import { U } from './materials.js';

export class Lighting {
  constructor(stage, sky) {
    this.stage = stage; this.sky = sky;
    const { scene, renderer } = stage;
    this.sun = new T.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    this.key = new T.DirectionalLight(0xffdcb0, 0.6);
    this.key.castShadow = true;
    this.hemi = new T.HemisphereLight(0xffffff, 0x806040, 0);
    for (const l of [this.sun, this.key]) { scene.add(l, l.target); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.018; }
    scene.add(this.hemi);
    this.key.shadow.radius = 5;
    this.grid = new T.LightProbeGridWebGL(24.6, CEIL + 0.1, 10.9, 11, 3, 6);
    scene.add(this.grid);
    this.grid.position.set(0, floorY(10) + CEIL / 2, 4.9);
    this.pmrem = new T.PMREMGenerator(renderer);
    this.cubeRT = new T.WebGLCubeRenderTarget(192, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    this.cube = new T.CubeCamera(0.05, 900, this.cubeRT);
    this.envRT = null; this.skyRT = null;
    this.skyScene = new T.Scene();
    this.skyClone = sky.mesh.clone(); this.skyScene.add(this.skyClone);
    this.job = null;
    this.floor = null;
    this.setShadow(stage.tier.shadow);
  }

  setShadow(size) {
    for (const [l, s] of [[this.sun, size], [this.key, size / 2]]) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; }
  }

  // Sky-only reflections for the outside views.
  bakeSky() {
    const rt = this.pmrem.fromScene(this.skyScene, 0, 0.1, 500);
    this.skyRT?.dispose(); this.skyRT = rt;
  }

  aim(floor, tower) {
    this.aimed = floor;
    const { sky, sun, key } = this, st = sky.state;
    const inside = floor !== null, y = inside ? floorY(floor) : 42;
    const room = inside ? tower.floors[floor] : null;
    sun.color.copy(st.sun);
    sun.intensity = sky.sunPower * (inside ? 1.15 * room.sun : 0.85);
    sun.target.position.set(0, inside ? y + 1.6 : 44, 4.5);
    sun.position.copy(sky.sunDir).multiplyScalar(inside ? 34 : 110).add(sun.target.position);
    const c = sun.shadow.camera, r = inside ? 13.5 : 54, u = inside ? 8 : 54;
    if (c.right !== r) { c.left = -r; c.right = r; c.top = u; c.bottom = -u; c.near = 1; c.far = inside ? 70 : 230; c.updateProjectionMatrix(); sun.shadow.normalBias = inside ? 0.018 : 0.08; }
    key.visible = true;
    key.intensity = inside ? (room.lampK ?? 1) * 0.75 * st.lamps : 0;
    key.target.position.set(0, y, 4.6);
    key.position.set(0.9, y + (room?.open ? 6 : 3.3), 5.6);
    const kc = key.shadow.camera;
    if (kc.right !== 13) { kc.left = -13; kc.right = 13; kc.top = 7.2; kc.bottom = -7.2; kc.near = 0.02; kc.far = 9; kc.updateProjectionMatrix(); }
    this.hemi.color.copy(st.zenith).lerp(st.horizon, 0.6);
    this.hemi.groundColor.set(0x6a5038).multiplyScalar(0.4 + st.day);
    this.hemi.intensity = inside ? 0.1 : 0.5 + st.day * 1.1;
    U.uLampGain.value = inside ? st.lamps : 0.75 + st.night * 0.7;
    U.uEnvRoom.value = inside ? 0 : 0.7;
    this.grid.visible = inside;
  }

  // Everything a new floor needs. `now` bakes at once, otherwise over many frames.
  show(floor, tower, { now = false, passes = 2, hide = [] } = {}) {
    this.floor = floor; if (floor !== null) this.done = null;
    if (floor === null) { if (!this.job?.quiet) this.job = null; if (this.bakedHour !== this.sky.hour || !this.skyRT) { this.bakedHour = this.sky.hour; this.bakeSky(); } this.stage.scene.environment = this.skyRT.texture; this.stage.scene.environmentIntensity = 0.85; return; }
    this.stage.scene.environmentIntensity = 1;
    this.job = { floor, tower, pass: 0, i: 0, passes, hide };
    this.captureRoom(tower, floor, hide);
    if (now) { while (this.job) this.work(1e9); this.captureRoom(tower, floor, hide); }
  }

  isolate(tower, floor, hide, fn) {
    // Bake with only this floor present and nobody in it.
    const { stage } = this, vis = tower.floors.map((o) => o && o.group.visible);
    hide = [...hide, ...(tower.floors[floor].specks ??= this.specks(tower.floors[floor].group))]; const hv = hide.map((o) => o.visible);
    tower.floors.forEach((o, i) => { if (o) o.group.visible = i === floor; });
    hide.forEach((o) => { o.visible = false; });
    const refl = U.uReflOn.value, fv = tower.front.visible, fy = tower.front.position.y;
    U.uReflOn.value = 0; tower.front.visible = true; tower.front.position.y = floorY(floor);
    stage.renderer.shadowMap.needsUpdate = true;
    fn();
    U.uReflOn.value = refl; tower.front.visible = fv; tower.front.position.y = fy;
    tower.floors.forEach((o, i) => { if (o) o.group.visible = vis[i]; });
    hide.forEach((o, i) => { o.visible = hv[i]; });
    stage.renderer.shadowMap.needsUpdate = true;
  }

  // Snow, stars and dust would fill a tiny light-probe picture, so leave them out.
  specks(group) { const l = []; group.traverse((o) => { if (o.isPoints) l.push(o); }); return l; }

  captureRoom(tower, floor, hide) {
    const { stage, cube } = this;
    this.isolate(tower, floor, hide, () => {
      if (!stage.scene.environment) { this.bakeSky(); stage.scene.environment = this.skyRT.texture; }
      cube.position.set(0, floorY(floor) + 1.75, 5.2);
      cube.update(stage.renderer, stage.scene);
    });
    this.envRT = this.pmrem.fromCubemap(this.cubeRT.texture, this.envRT);
    stage.scene.environment = this.envRT.texture;
  }

  // Light the next room while the camera is somewhere else, so arriving is instant.
  prepare(floor, tower, hide) {
    this.job = { floor, tower, pass: 0, i: 0, passes: 2, hide, quiet: true };
    this.indoors(this.job, () => this.captureRoom(tower, floor, hide));
  }

  indoors(j, fn) {
    const { scene } = this.stage, was = this.aimed, env = scene.environment, k = scene.environmentIntensity;
    this.aim(j.floor, j.tower); if (j.env) scene.environment = j.env; scene.environmentIntensity = 1;
    fn();
    j.env = scene.environment; this.aim(was, j.tower); scene.environment = env; scene.environmentIntensity = k;
  }

  // Step into a floor. Uses the prepared light if there is any.
  enter(floor, tower, hide) {
    const j = this.job;
    this.floor = floor;
    if (j?.quiet && j.floor === floor && j.env) {
      while (this.job && j.pass === 0) this.work(64);
      this.aim(floor, tower);
      this.stage.scene.environment = j.env; this.stage.scene.environmentIntensity = 1;
      j.quiet = false; if (this.job) return;
      this.captureRoom(tower, floor, hide); this.done = null;
      return;
    }
    if (this.done?.floor === floor) { this.aim(floor, tower); this.stage.scene.environment = this.envRT.texture; this.stage.scene.environmentIntensity = 1; this.done = null; return; }
    this.aim(floor, tower);
    this.show(floor, tower, { now: true, hide });
  }

  work(budget = 3) {
    const j = this.job;
    if (!j) return;
    const run = () => {
      const { grid, stage } = this, res = grid.resolution, total = res.x * res.y * res.z;
      if (j.i === 0 && j.pass === 0) grid.position.set(0, floorY(j.floor) + CEIL / 2, 4.9);
      const n = Math.min(budget, total - j.i);
      this.isolate(j.tower, j.floor, j.hide, () => grid.bake(stage.renderer, stage.scene, { cubemapSize: 8, near: 0.05, far: 600, start: j.i, count: n, pass: j.pass }));
      j.i += n;
      if (j.i >= total) { j.i = 0; j.pass++; if (j.pass >= j.passes) { this.job = null; this.captureRoom(j.tower, j.floor, j.hide); if (j.quiet) this.done = { floor: j.floor }; } }
    };
    if (j.quiet) this.indoors(j, run); else run();
  }

  // Refresh gently when the daylight has changed.
  refresh(tower, hide) { if (!this.job && this.floor !== null) this.job = { floor: this.floor, tower, pass: 1, i: 0, passes: 2, hide }; }
}
