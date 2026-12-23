// Does assets/building/layout.json still agree with src/layout.js?
import { readFileSync } from 'node:fs';
import * as L from '../../src/layout.js';
const D = JSON.parse(readFileSync(new URL('../../assets/building/layout.json', import.meta.url))); const bad = [];
const near = (a, b) => Math.abs(a - b) < 0.011, want = (ok, m) => ok || bad.push(m);
D.floors.forEach((fl, f) => {
  const s = Object.fromEntries(fl.solids.map((x) => [x.id, x])), m = Object.fromEntries(fl.marks.map((x) => [x.id, x]));
  for (const side of ['west', 'east']) {
    const d = L.DOORS[side], o = s[`wall-${side}-over`]; want(near(o.z - o.d / 2, d.z0) && near(o.z + o.d / 2, d.z1) && near(o.y0, d.h), `${f} ${side} door hole`);
    const k = m[`door-${side}`]; want(k && k.z > d.z0 && k.z < d.z1 && Math.sign(d.x - k.x) === (side === 'east' ? 1 : -1), `${f} door-${side} mark`);
    want(near(k.ry, side === 'east' ? Math.PI / 2 : -Math.PI / 2), `${f} door-${side} faces wrong way`);
  }
  if (f < 7) { const u = s['flight-up']; want(near(u.z + u.d / 2, L.STAIR.zFront) && near(u.z - u.d / 2, L.STAIR.zTurn), `${f} stair`); want(near(D.stairs[f].rise, L.heightOf(f)), `${f} rise`); }
});
const g = Object.fromEntries(D.floors[0].solids.map((x) => [x.id, x])), E = L.ENTRANCE;
want(near(g['jamb-entrance-a'].x - 0.03, E.x - E.w / 2) && near(g['jamb-entrance-b'].x + 0.03, E.x + E.w / 2), 'entrance jambs'); want(D.floors[0].marks.some((k) => k.id === 'entrance'), 'entrance mark');
console.log(bad.length ? 'MISMATCH ' + bad.join(', ') : 'layout.json agrees with layout.js'); process.exit(bad.length ? 1 : 0);
