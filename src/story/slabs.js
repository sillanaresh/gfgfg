// Words painted on the concrete between the floors, seen from inside a moving lift.
import * as T from '../../vendor/three.js';
export class SlabTitles {
  constructor(ctx) { this.ctx = ctx; this.made = []; }
  /** Paints `big` (and `small` under it) on the slab above floor f in shaft i. */
  paint(i, f, big, small = '', { colour = '#f1e6cc', size = 1 } = {}) {
    const s = this.ctx.lifts.slabs?.find((q) => q.lift === i && q.floor === f); if (!s) return; const W = 1024, H = Math.round(W * Math.min(0.62, 0.9 / s.w)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour;
    let px = 210 * size; const fit = (t, p, f0) => { g.font = `${p}px ${f0}`; while (g.measureText(t).width > W * 0.86) { p -= 4; g.font = `${p}px ${f0}`; } return p; };
    px = fit(big, px, '"Yatra One"'); g.fillText(big, W / 2, small ? H * 0.40 : H * 0.5); if (small) { fit(small, 74, 'Laila'); g.fillText(small, W / 2, H * 0.40 + px * 0.66); }
    // A brush on rough concrete: the paint misses the low places.
    g.globalCompositeOperation = 'destination-out'; let r = 9 + f; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let n = 0; n < 2600; n++) { g.globalAlpha = rnd() * 0.5; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 5, 1 + rnd() * 2.4); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const w = s.w * 0.92, h = w * H / W, m = new T.Mesh(new T.PlaneGeometry(w, h), this.ctx.look.dynamic(new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32, polygonOffset: true, polygonOffsetFactor: -2 }), { interior: true }));
    m.position.set(s.centre[0], s.centre[1], s.centre[2] - 0.006); m.rotation.y = Math.PI; m.name = 'title'; this.ctx.scene.add(m); this.made.push(m);
  }
  clear() { for (const m of this.made) { m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); } this.made = []; }
  update() {}
}
