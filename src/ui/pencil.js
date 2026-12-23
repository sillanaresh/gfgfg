// White wax pencil on the picture itself, the way a film editor marks a print. One canvas over the 3D view.
import { drift, dice, resample, wobble, ring, clamp, smooth } from './hand.js';

export const CHALK = '#fbf4e4', RED = '#ff6a48', SOOT = '10,8,8';
const FONT = (px, w = 700) => `${w} ${px}px Kalam, cursive`;

export class Pencil {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.marks = new Set(); this.clean = true;
    this.grain = this.#grain(); this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    this.k = Math.min(2, devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight;
    this.c.width = Math.round(this.w * this.k); this.c.height = Math.round(this.h * this.k); this.clean = true;
  }
  /** The tooth of the paper: wax only catches the high spots. */
  #grain() {
    const n = 160, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), d = g.createImageData(n, n), r = dice(41), a = Float32Array.from({ length: n * n }, () => r());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0; for (const [i, j, w] of [[0, 0, 0.5], [1, 0, 0.15], [0, 1, 0.15], [1, 1, 0.1], [2, 1, 0.1]]) s += a[((y + j) % n) * n + ((x + i) % n)] * w;
      d.data[(y * n + x) * 4 + 3] = smooth(0.52, 0.78, s) * 215;
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  add(mark) { this.marks.add(mark); return mark; }
  drop(mark) { this.marks.delete(mark); }

  draw() {
    const { g, k } = this, live = [...this.marks].filter((m) => m.seen !== false);
    if (!live.length && this.clean) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, this.c.width, this.c.height); this.clean = !live.length;
    if (!live.length) return;
    g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round';
    for (const m of live) m.wax?.(this);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    g.fillStyle = this.pattern ??= g.createPattern(this.grain, 'repeat'); g.fillRect(0, 0, this.c.width, this.c.height);
    // Underneath, a breath of soot, so white reads on a white wall and on a dark street alike.
    g.globalCompositeOperation = 'destination-over'; g.setTransform(k, 0, 0, k, 0, 0);
    for (const m of live) m.soot?.(this);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    for (const m of live) m.over?.(this);
  }
}

/** One pencil stroke. `pts` may change every frame; the hand's wobble belongs to the stroke, not to the place. */
export class Stroke {
  constructor({ colour = CHALK, w = 2.6, seed = 1, amp = 2, waves = 5, n = 44, alpha = 1, dash = false } = {}) {
    Object.assign(this, { colour, w, seed, amp, waves, n, alpha, dash }); this.pts = null; this.drawn = 0; this.gone = 0;
    this.press = drift(seed + 31); this.lift = drift(seed + 57);
  }
  set(raw, ready = false) { this.pts = raw && raw.length > 1 ? (ready ? raw : wobble(resample(raw, this.n), this.seed, this.amp, this.waves)) : null; }
  #seg(u) { // how much wax is left at u after rubbing
    if (this.gone <= 0) return 1;
    const e = this.gone * 1.7 - (1 - u) * 0.7;
    return clamp(1 - smooth(-0.1, 0.5, e + this.lift(u * 21) * 0.24), 0, 1);
  }
  #path(g, i0, i1) { const p = this.pts; g.beginPath(); g.moveTo(p[i0][0], p[i0][1]); for (let i = i0 + 1; i <= i1; i++) g.lineTo(p[i][0], p[i][1]); }
  #each(fn) {
    const p = this.pts; if (!p || this.drawn <= 0 || this.gone >= 1) return;
    const last = (p.length - 1) * this.drawn;
    for (let i = 0; i < last; i++) {
      const u = i / (p.length - 1), f = Math.min(1, last - i), a = p[i], b = p[i + 1];
      if (this.dash && (i % 4) > 1) continue;
      fn(a, [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], u, this.#seg(u));
    }
  }
  wax({ g }) {
    g.strokeStyle = this.colour;
    this.#each((a, b, u, k) => {
      if (k < 0.02) return;
      const thin = Math.min(1, 0.55 + u * 9, 0.45 + (1 - u) * 6);
      g.globalAlpha = this.alpha * (0.35 + 0.65 * k) * (0.86 + 0.14 * this.press(u * 9)) * Math.min(1, k * 3); g.lineWidth = this.w * thin * (0.92 + 0.22 * this.press(u * 6));
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    });
  }
  soot({ g }) {
    if (!this.pts || this.drawn <= 0 || this.gone >= 1) return;
    const end = Math.max(1, Math.ceil((this.pts.length - 1) * this.drawn)), a = this.alpha * (1 - this.gone) ** 1.5;
    g.strokeStyle = `rgb(${SOOT})`;
    for (const [w, o] of [[this.w + 2, 0.34], [this.w + 6, 0.16], [this.w + 13, 0.08]]) { g.globalAlpha = o * a; g.lineWidth = w; this.#path(g, 0, end); g.stroke(); }
  }
}

/** Something written. Drawn once into its own little canvas, then moved, so letters glide and never shiver. */
export class Note {
  constructor(text, { px = 21, colour = CHALK, tilt = 0, align = 0.5, seed = 1, w = 700, max = 0 } = {}) {
    Object.assign(this, { text, px, colour, tilt, align, seed, weight: w, max }); this.x = this.y = 0; this.drawn = 0; this.gone = 0; this.alpha = 1; this.lift = drift(seed + 9); this.sprite = null; this.scale = 1;
    this.measure();
  }
  measure() {
    const g = (Note.g ??= document.createElement('canvas').getContext('2d')); g.font = FONT(this.px, this.weight);
    this.rows = String(this.text).split('\n'); if (this.max) this.rows = this.rows.flatMap((t) => wrap(g, t, this.max));
    this.width = Math.max(...this.rows.map((t) => g.measureText(t).width)); this.height = this.rows.length * this.px * 1.12;
  }
  #make(pen) {
    const k = this.k = pen.k, pad = this.pad = 14, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.ceil((this.width + pad * 2) * k); c.height = Math.ceil((this.height + pad * 2) * k); g.scale(k, k);
    const each = (fn) => this.rows.forEach((t, i) => fn(t, pad + (this.width - g.measureText(t).width) * this.align, pad + this.px * (0.88 + i * 1.12)));
    g.font = FONT(this.px, this.weight); g.fillStyle = this.colour; each((t, x, y) => g.fillText(t, x, y));
    g.globalCompositeOperation = 'destination-out'; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.7; g.fillStyle = g.createPattern(pen.grain, 'repeat'); g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-over'; g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = `rgb(${SOOT})`;
    for (const [w, o] of [[2.5, 0.5], [6, 0.2], [12, 0.09]]) { g.globalAlpha = o; g.lineWidth = w; each((t, x, y) => g.strokeText(t, x, y)); }
    this.sprite = c;
  }
  get box() { return { x0: this.x - this.width * 0.5, x1: this.x + this.width * 0.5, y0: this.y - this.height / 2, y1: this.y + this.height / 2 }; }
  over(pen) {
    if (this.drawn <= 0 || this.gone >= 1 || this.alpha <= 0) return;
    if (!this.sprite || this.k !== pen.k) this.#make(pen);
    const { g } = pen, c = this.sprite, W = this.width + this.pad * 2, H = this.height + this.pad * 2, n = this.gone > 0 ? 18 : 1;
    g.save(); g.translate(this.x, this.y); g.rotate(this.tilt); g.scale(this.scale, this.scale);
    if (this.drawn < 1) { g.beginPath(); g.rect(-W / 2, -H / 2, this.pad + (this.width + this.pad) * this.drawn, H); g.clip(); }
    for (let i = 0; i < n; i++) {
      const u = i / n; g.globalAlpha = this.alpha * (n === 1 ? 1 : clamp(1 - smooth(-0.1, 0.5, this.gone * 1.7 - (1 - u) * 0.7 + this.lift(i * 0.7) * 0.25), 0, 1));
      g.drawImage(c, (c.width * i) / n, 0, c.width / n, c.height, -W / 2 + (W * i) / n, -H / 2, W / n + (n > 1 ? 0.3 : 0), H);
    }
    g.restore();
  }
}
export function wrap(g, text, max) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > max) { out.push(line); line = w; } else line = t; }
  return [...out, line];
}

/** A ring round something. Follows it. */
export class Ring extends Stroke {
  constructor(o = {}) { super({ colour: RED, w: 3, n: 56, ...o }); }
  round(cx, cy, rx, ry) { this.set(ring(cx, cy, rx, ry, this.seed), true); }
}
/** Crumbs from the rubber. */
export class Crumbs {
  constructor(pts, seed) { const r = dice(seed); this.p = Array.from({ length: 9 }, () => { const q = pts[Math.floor(r() * pts.length)]; return { x: q[0] + r() * 8 - 4, y: q[1], vx: r() * 30 - 15, vy: -r() * 20, s: 1 + r() * 1.6, a: r() * 3 }; }); this.t = 0; }
  step(dt) { this.t += dt; for (const c of this.p) { c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt; } return this.t < 0.7; }
  over({ g }) { g.fillStyle = '#d9cdb8'; for (const c of this.p) { g.globalAlpha = 0.8 * (1 - this.t / 0.7); g.save(); g.translate(c.x, c.y); g.rotate(c.a + this.t * 6); g.fillRect(-c.s, -0.6, c.s * 2, 1.2); g.restore(); } g.globalAlpha = 1; }
}
