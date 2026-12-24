// Firoza Court: the shell, the landings, the light in them.
import * as T from '../../vendor/three.js';
import { stack } from './stack.js';
import { Light } from './light.js';
import { shellMaterial, signMaterial, glassMaterial, shadowOnly } from './material.js';
import { dynamicLight } from './dynamic.js';
import { doors } from './doors.js';
import { furnish } from './rooms.js';

const DIR = 'assets/building/';
export async function create(ctx) {
  const { assets, scene, layout: L, stage } = ctx, light = new Light(ctx);
  const [glb, layout, layers, baked, sheet, moving] = await Promise.all([assets.glb(DIR + 'shell.glb'), assets.json(DIR + 'layout.json'), assets.json(DIR + 'layers.json'), assets.json(DIR + 'bake.json'), assets.tex(DIR + 'signs.webp'), dynamicLight(ctx, light)]);
  const pics = await stack(ctx, layers); pics.black = new T.DataTexture(new Uint8Array(4), 1, 1); pics.black.needsUpdate = true; light.black = pics.black;
  ctx.look.dynamic = moving.dynamic;
  const group = new T.Group(); group.name = 'building'; scene.add(group);
  const mats = {}, signs = {}, glass = glassMaterial(ctx, light), hidden = shadowOnly(), parts = [];
  const names = [...new Set(glb.scene.children.map((o) => (o.userData.name ?? o.name).split('/')[0]))];
  const maps = Object.fromEntries(await Promise.all(names.map(async (a) => [a, baked.maps[a] ? Object.fromEntries(await Promise.all(baked.maps[a].map(async (k) => [k, await assets.tex(`${DIR}light/${a}-${k}.webp`, { srgb: false })]))) : null])));
  for (const a of names) { mats[a] = shellMaterial(ctx, light, layers, pics, maps[a], +a); signs[a] = signMaterial(ctx, light, sheet, maps[a], +a); }
  for (const m of [...glb.scene.children]) {
    const [atlas, kind] = (m.userData.name ?? m.name).split('/'), clear = kind in glass, sign = kind === 'decal';
    if (atlas === 'doors') continue;
    Object.assign(m, { floor: +atlas, atlas, kind, matrixAutoUpdate: false, receiveShadow: !clear, castShadow: !clear && !sign, material: clear ? glass[kind] : sign ? signs[atlas] : mats[atlas], renderOrder: clear ? 2 : sign ? 1 : 0 });
    m.updateMatrix(); m.drawn = m.material; group.add(m); parts.push(m);
  }
  const leaf = doors(ctx, glb.scene, layers, pics); group.add(...leaf.objects);
  // After dark the name stands black against a blue-green tube light that has never been quite well.
  const neon = new T.Mesh(new T.PlaneGeometry(1.14, 16.7), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { uOn: { value: 0 }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uOn,uTime;
    void main(){ float side=abs(vU.x-.5)*2., y=vU.y*16.7, w=0.; for(int i=0;i<3;i++){ float d=y-(i==0?.55:i==1?8.4:16.2); w+=exp(-d*d*.22); } float bad=step(5.6,y)*step(y,7.0), f=1.-bad*step(.55,fract(sin(floor(uTime*11.)*12.99)*437.5))*step(.72,sin(uTime*.7)); float tube=exp(-pow((side-.93)*16.,2.)); gl_FragColor=vec4((vec3(.10,.62,.54)*(.55+.5*(1.-side*side))+vec3(1.,.7,.36)*w*.55+vec3(.35,1.6,1.4)*tube)*uOn*f,1.); }` }));
  neon.position.set(-12.37, 18.55, -0.325); neon.visible = false; group.add(neon);
  const seen = { facade: null, floors: null }; let rooms = null; ctx.arrived.then(() => furnish(ctx, group)).then((r) => { rooms = r; r.show(seen.floors); }).catch((e) => console.error('rooms', e));
  const api = {
    layout, group, parts, light, door: leaf.door,
    /** facade: draw the street wall. floors: a list, or null for all of them. */
    show({ facade, floors } = {}) {
      if (facade !== undefined && facade !== seen.facade) { seen.facade = facade; light.wantOpen = facade ? 0 : 1; for (const m of parts) if (m.atlas === 'facade') { m.material = facade ? m.drawn : hidden; if (m.kind !== 'facade') m.visible = facade; } }
      if (floors !== undefined) { seen.floors = floors; for (const m of parts) if (m.floor >= 0) m.visible = !floors || floors.includes(m.floor); rooms?.show(floors); }
    },
    lamp: (floor, room = 'landing') => light.room[floor][room], bell() {}, sign() {},
    update(dt) {
      light.update(dt); moving.update(); rooms?.update(dt); neon.material.uniforms.uOn.value = ctx.env.lamps * 0.4; neon.material.uniforms.uTime.value = ctx.clock.t; neon.visible = ctx.env.lamps > 0.02; leaf.update(ctx.lifts?.cars, ctx.clock.t, dt);
      for (const a of names) { const g = mats[a].userData.own.uGlow.value, l = light.lamps[+a]?.value, n = light.inner ?? ctx.env.lamps; if (l) { g[0].copy(l[0]).multiplyScalar(2.4); g[1].copy(l[1]).multiplyScalar(2.4); g[2].copy(l[2]).multiplyScalar(2.4); g[3].copy(l[0]).multiplyScalar(1.6); } g[6].setRGB(3 * n, 2.2 * n, 1.2 * n); g[7].copy(g[6]); }
    },
  };
  api.show({ facade: false });
  ctx.bus.on('view', ({ mode }) => { if (mode === 'ride') api.show({ facade: true }); else if (mode !== 'shot') api.show({ facade: false }); });
  return api;
}
