// The small movements that are not going up or down: guide shoes finding every joint in the rails, a motor that dims the lamp.
const JOINT = 2.4;                    // metres of rail between joints
const noise = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };

export class Rattle {
  constructor(car, sp, bus) { this.car = car; this.sp = sp; this.bus = bus; this.x = 0; this.vx = 0; this.buzz = 0; this.last = 0; this.t = 0; this.pull = 0; this.dark = 0; }
  step(dt) {
    const { car, sp } = this, k = sp.rattle, v = Math.abs(car.v); this.t += dt;
    // The rail is never quite straight, and a joint is a small sideways knock.
    const push = (noise(car.y * 1.9 + car.i * 40) * 0.9 + noise(car.y * 6.3 + car.i * 9) * 0.5) * v * k;
    const j = Math.floor((car.y + 40) / JOINT + car.i * 0.37);
    if (j !== this.last) { if (v > 0.15) { this.vx += (j % 2 ? 1 : -1) * 0.012 * k * Math.min(1, v); this.buzz = Math.min(1, v) * k; this.bus.emit('car:joint', { i: car.i, speed: v }); } this.last = j; }
    this.vx += (push * 0.55 - this.x * 210 - this.vx * (5 + 9 * (1 - k))) * dt; this.x += this.vx * dt;
    this.buzz *= Math.exp(-dt * 9);
    car.shake[0] = this.x; car.shake[1] = this.buzz * 0.0011 * Math.sin(this.t * 71) + noise(this.t * 13 + car.i * 7) * 0.0004 * v * k;
    // Starting current pulls the house voltage down for a moment. Bijli's tube has its own ideas.
    this.pull += ((car.state === 'moving' ? Math.min(1, Math.abs(car.a) / sp.accel) : 0) - this.pull) * Math.min(1, dt * 12);
    let lamp = 1 - this.pull * [0.1, 0.07, 0.05][car.i];
    if (car.i === 2) { if (this.dark > 0) this.dark -= dt; else if (noise(this.t * 1.7) > 0.86) this.dark = 0.05 + 0.07 * Math.abs(noise(this.t * 31)); if (this.dark > 0) lamp *= 0.42; else lamp *= 0.97 + 0.03 * noise(this.t * 23); }
    car.lamp = lamp;
  }
}
