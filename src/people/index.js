// Draws every Body the crowd keeps. Where somebody is belongs to the crowd; how they carry themselves belongs here.
import * as T from '../../vendor/three.js';
import { FLOOR_Y } from '../layout.js';
import { cast, gestures } from './cast.js';
import { Clips } from './pose.js';
import { loadModel } from './model.js';
import { personMaterial, weaveTexture } from './material.js';
import { RECOLOUR, INSTEAD } from './style.js';
import { Actor } from './actor.js';
import { hold } from './props.js';

export async function create(ctx) {
  const { assets, scene, look, clock, bus, stage } = ctx, weave = weaveTexture();
  const [info, bin, list] = await Promise.all([assets.json('assets/people/clips.json'), assets.bin('assets/people/clips.bin'), assets.json('assets/people/manifest.json')]);
  const clips = new Clips(info, bin), models = new Map(), actors = new Map(), have = new Set(list.people);
  const load = (who) => models.get(who)?.promise ?? (models.set(who, { promise: loadModel(assets, who, weave).then((m) => { models.get(who).model = m; return m; }) }), models.get(who).promise);
  /** Whose body somebody wears: their own, or the first stand-in that exists. */
  const bodyFor = (who) => [who, ...(INSTEAD[who] ?? []), ...(list.any ?? []), 'kittu'].find((k) => have.has(k));
  await load('kittu');
  /** The rest arrive one after another in the background, so the first picture does not wait for the twentieth hat. */
  const rest = (async () => { await ctx.arrived; for (const w of ['apparao', ...list.people]) await load(w).catch((e) => console.error('person', w, e)); })();

  const ground = (b, x, z, inCar) => (inCar ? b.pos[1] : b.stance === 'stairs' ? FLOOR_Y[b.floor] + (ctx.crowd.treadHeight?.(b.floor, x, z) ?? 0) : z > 0.02 && b.floor === 0 ? b.pos[1] : b.pos[1]);
  function make(b) {
    const who = bodyFor(b.who), model = models.get(who)?.model; if (!model) { load(who).catch(() => {}); return null; }
    const mat = personMaterial({ ...model.maps, chain: (m) => look.dynamic(m, { interior: true }) }), own = who === b.who && !cast[b.who]?.extra, paint = own ? null : RECOLOUR[Math.floor((b.seed ?? 0.4) * 997) % RECOLOUR.length];
    if (paint) paint.forEach((c, i) => mat.userData.uniforms.uTint.value[i].setRGB(...c));
    const a = new Actor(b, model, clips, mat, (cast[b.who]?.height ?? 1.65) / (cast[who]?.height ?? 1.67), b.seed ?? 0.5); a.onStep = (x, y, w) => ctx.bus.emit('foot', { x, y, w, hard: cast[b.who]?.height > 1.5 ? 1 : 0.7 }); scene.add(a.group); return a;
  }
  bus.on('say', ({ who, body, dur }) => { const b = body ?? ctx.crowd.find?.(who), a = b && actors.get(b); if (a) a.sayUntil = clock.t + (dur ?? 2) * 0.92; });

  const v = new T.Vector3();
  const api = {
    cast, gestures, actors, models, all: rest, ready: (who) => load(bodyFor(who)),
    head(b) { const a = actors.get(b); if (!a) return [b.pos[0], b.pos[1] + (cast[b.who]?.height ?? 1.6) - 0.1, b.pos[2]]; a.joint('head', v); return [v.x, v.y + 0.1, v.z]; },
    update(dt) {
      const live = new Set(ctx.crowd?.people ?? []), H = Math.exp(ctx.rig.now.h), eye = ctx.camera.position;
      for (const [b, a] of actors) if (!live.has(b)) { a.dispose(); actors.delete(b); }
      for (const b of live) {
        let a = actors.get(b); if (!a) { a = make(b); if (!a) continue; actors.set(b, a); }
        const px = innerHeight * 1.7 / (2 * Math.tan(ctx.camera.fov * Math.PI / 360) * Math.max(0.5, eye.distanceTo(a.group.position))), near = px > 170 && stage.tierName !== 'low' || px > 330;
        a.mesh.lod0.visible = near || !a.mesh.lod1; if (a.mesh.lod1) a.mesh.lod1.visible = !near;
        if (a.held?.name !== b.carry) { a.held?.dispose(); a.held = b.carry ? hold(b.carry, a, look, scene) : null; }
        a.update(Math.min(dt, 0.1), clock.t, near, ground, b.car !== null);
      }
    },
  };
  return api;
}
