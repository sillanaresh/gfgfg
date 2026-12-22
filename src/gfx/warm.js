// The first time a material is drawn, the graphics card has to prepare it, which can
// take a while. This draws one of everything into a tiny picture, a few at a time.
import * as T from '../../vendor/three.js';

const LAYER = 5;
const kind = (o, m) => [o.isSkinnedMesh, o.isInstancedMesh, !!o.instanceColor, o.type, m.type, m.customProgramCacheKey?.().length > 40 ? m.customProgramCacheKey() : m.fragmentShader?.length ?? m.customProgramCacheKey?.(), !!m.map, !!m.alphaMap, !!m.bumpMap, !!m.emissiveMap, m.transparent, m.side, m.vertexColors, m.clearcoat > 0, m.flatShading, !!m.aoMap, m.blending].join('|');

export class Warmer {
  constructor(stage, light) {
    this.stage = stage; this.light = light;
    this.cam = new T.PerspectiveCamera(60, 1, 0.1, 500); this.cam.layers.set(LAYER);
    this.flat = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType });
    this.main = stage.tier.ao ? stage.ao.beautyRenderTarget.clone() : new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: stage.tier.samples });
    this.main.setSize(8, 8);
    this.jobs = [];
    stage.scene.traverse((o) => { if (o.isLight || o === light.grid) o.layers.enable(LAYER); });
    this.seen = new Set();
  }

  // Queue one example of each kind of thing under `root`.
  add(root, inside, outside) {
    root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine) || !o.material || Array.isArray(o.material)) return;
      const k = kind(o, o.material);
      if (inside && !this.seen.has('i' + k)) { this.seen.add('i' + k); this.jobs.push([o, true]); }
      if (outside && !this.seen.has('o' + k)) { this.seen.add('o' + k); this.jobs.push([o, false]); }
    });
  }

  // Works for about `ms` milliseconds. Returns how many things are left.
  run(ms, tower, floor) {
    if (!this.jobs.length) return 0;
    const { renderer, scene } = this.stage, { light } = this, t0 = performance.now(), was = light.aimed ?? null, grid = light.grid.visible, auto = renderer.shadowMap.needsUpdate, rt = renderer.getRenderTarget();
    renderer.shadowMap.needsUpdate = false;
    do {
      const [o, inside] = this.jobs.shift(), chain = [], culled = o.frustumCulled, bg = scene.background;
      for (let p = o; p; p = p.parent) { chain.push([p, p.visible]); p.visible = true; }
      o.frustumCulled = false; o.layers.enable(LAYER);
      light.aim(inside ? floor : null, tower); light.grid.visible = inside;
      this.cam.position.set(0, 40, 30); this.cam.updateMatrixWorld();
      for (const target of inside ? [this.flat, this.main] : [this.main]) { renderer.setRenderTarget(target); renderer.render(scene, this.cam); }
      o.layers.disable(LAYER); o.frustumCulled = culled; scene.background = bg;
      for (const [p, v] of chain) p.visible = v;
    } while (this.jobs.length && performance.now() - t0 < ms);
    renderer.setRenderTarget(rt); light.aim(was, tower); light.grid.visible = grid; renderer.shadowMap.needsUpdate = auto;
    return this.jobs.length;
  }
  dispose() { this.flat.dispose(); this.main.dispose(); }
}
