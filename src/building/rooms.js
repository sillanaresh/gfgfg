// Sixteen rooms full of other people's furniture. One model, six materials; it arrives after the curtain is up.
import * as T from '../../vendor/three.js';
const DIR = 'assets/rooms/';
export async function furnish(ctx, parent) {
  const { assets, look, env } = ctx, tex = (n, srgb) => assets.tex(`${DIR}${n}.webp`, { srgb, repeat: true });
  const [glb, ...t] = await Promise.all([assets.glb(DIR + 'rooms.glb'), tex('trim_col', true), tex('trim_orm', false), tex('trim_nor', false), tex('scan1_col', true), tex('scan1_orm', false), tex('scan1_nor', false), tex('art1_col', true), tex('leaf_col', true)]);
  const full = (i, more) => new T.MeshStandardMaterial({ map: t[i], roughnessMap: t[i + 1], metalnessMap: t[i + 1], normalMap: t[i + 2], roughness: 1, metalness: 1, ...more }), flat = (i, more) => new T.MeshStandardMaterial({ map: t[i], roughness: 0.72, ...more });
  const mats = { trim: full(0), scan1: full(3), art1: flat(6), leaf: flat(7, { alphaTest: 0.45, roughness: 0.6 }), glass: new T.MeshStandardMaterial({ transparent: true, opacity: 0.22, roughness: 0.06, depthWrite: false }) };
  for (const [k, m] of Object.entries(mats)) {
    m.vertexColors = true; m.side = T.DoubleSide; m.name = 'room-' + k;
    // vertex colours are stored as sRGB so that eight bits are enough
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = pow(vColor.rgb, vec3(2.2));'); }; m.customProgramCacheKey = () => 'room-' + k; look.dynamic(m, { interior: true });
  }
  mats.glow = new T.MeshBasicMaterial({ vertexColors: true, name: 'room-glow' });
  const group = new T.Group(), fans = [], trains = []; group.name = 'rooms'; const meshes = [];
  for (const o of [...glb.scene.children]) {
    const [a, k] = (o.userData.name ?? o.name).split('/'), kind = k ?? o.material.name; o.material = mats[kind]; o.floor = +a >= 0 ? +a : o.userData.floor; o.castShadow = false; o.receiveShadow = kind !== 'glow'; o.renderOrder = kind === 'glass' ? 2 : 0; group.add(o); meshes.push(o);
    if (a === 'fan') { o.rate = 3.4 + (o.position.x * 7.3 % 1) * 1.6; fans.push(o); } else if (a.startsWith('train')) { const [rx, rz, late] = o.userData.track; trains.push({ o, rx, rz, late, x: o.position.x, z: o.position.z }); } else { o.updateMatrix(); o.matrixAutoUpdate = false; }
  }
  parent.add(group); let s = 0, t0 = 0;
  return {
    group, meshes, show(floors) { for (const m of meshes) m.visible = !floors || floors.includes(m.floor); },
    update(dt) {
      t0 += dt;      for (const f of fans) f.rotation.y += f.rate * dt; const l = ctx.building?.light?.inner ?? env.lamps; mats.glow.color.setScalar(0.22 + 2.6 * l);
      // The tin train: stops for a while now and then, because somebody has to wind it.
      s += dt * 0.42 * Math.min(1, Math.max(0, Math.sin(t0 * 0.21) * 4 + 2.2)); for (const { o, rx, rz, late, x, z } of trains) { const a = s - late * 0.95; o.position.x = x + rx * Math.cos(a); o.position.z = z + rz * Math.sin(a); o.rotation.y = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a)); }
    },
  };
}
