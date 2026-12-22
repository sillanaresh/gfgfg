// All sound is made here with oscillators and noise. No audio files.
import { FLOORS } from '../config.js';

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rand = (a, b) => a + Math.random() * (b - a);

export class Sound {
  constructor() { this.on = true; this.vol = { all: 0.8, music: 0.5, world: 0.8 }; this.voice = false; this.amb = null; this.ambKey = null; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain(); this.out.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.out.connect(comp).connect(c.destination);
    // A soft hall.
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 0.32; this.rev.connect(this.wet).connect(this.out);
    this.fx = c.createGain(); this.fx.connect(this.out); this.fx.connect(this.rev);
    this.world = c.createGain(); this.world.connect(this.out);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.out);
    const mv = c.createGain(); mv.gain.value = 0.5; this.music.connect(mv).connect(this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b = 0;
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const bb = this.brown = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), bd = bb.getChannelData(0);
    for (let i = 0; i < bd.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = b * 3.2; }
    // Lift motor and wind in the shaft.
    const hum = this.hum = c.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 40;
    const hum2 = this.hum2 = c.createOscillator(); hum2.type = 'triangle'; hum2.frequency.value = 80;
    this.humF = c.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 180;
    this.humG = c.createGain(); this.humG.gain.value = 0; hum.connect(this.humF); hum2.connect(this.humF); this.humF.connect(this.humG).connect(this.world); hum.start(); hum2.start();
    const air = this.loop(this.brown); this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.Q.value = 0.6; this.airF.frequency.value = 300; this.airG = c.createGain(); this.airG.gain.value = 0; air.connect(this.airF).connect(this.airG).connect(this.world);
    this.rainG = c.createGain(); this.rainG.gain.value = 0; const rf = c.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 900; this.loop(this.noise).connect(rf).connect(this.rainG).connect(this.world);
    this.apply();
    this.nextBar = c.currentTime + 0.3; this.bar = 0;
  }
  loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration); return s; }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(this.on ? this.vol.all * 2.6 : 0, t, 0.08); this.world.gain.setTargetAtTime(this.vol.world, t, 0.1); this.fx.gain.setTargetAtTime(this.vol.world, t, 0.1); }
  toggle(v = !this.on) { this.on = v; if (v) this.start(); this.apply(); }

  // ---- little building blocks ---------------------------------------------------
  tone(f, t, d, g, { type = 'sine', to = null, slide = 0, a = 0.005, pan = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), e = c.createGain(), p = c.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
    p.pan.value = pan; o.connect(e).connect(p).connect(to ?? this.fx); o.start(t); o.stop(t + d + 0.05);
  }
  hiss(t, d, g, f, { q = 1, type = 'bandpass', to = null, end = null, a = 0.004, pan = 0 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (end) b.frequency.exponentialRampToValueAtTime(end, t + d);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d); p.pan.value = pan;
    s.connect(b).connect(e).connect(p).connect(to ?? this.fx); s.start(t, Math.random() * 2, d + 0.1);
  }
  get ready() { return this.ctx && this.on && this.ctx.state === 'running'; }

  // ---- lift sounds ----------------------------------------------------------------
  bell(f, t, g, pan) { for (const [k, a, d] of [[1, 1, 1.9], [2.76, 0.35, 1.1], [5.4, 0.16, 0.6], [2.0, 0.22, 1.4]]) this.tone(f * k, t, d, g * a, { pan }); }
  // One chime for up, two for down, as real lifts do.
  ding(dir, pan = 0, g = 0.16) { if (!this.ready) return; const t = this.ctx.currentTime; if (dir >= 0) this.bell(1174.7, t, g, pan); if (dir < 0) { this.bell(1174.7, t, g, pan); this.bell(880, t + 0.42, g, pan); } }
  doors(open, pan = 0, g = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime, d = open ? 1.2 : 1.65;
    this.hiss(t, d, 0.05 * g, 420, { q: 0.8, end: open ? 700 : 300, a: 0.12, pan }); this.tone(open ? 62 : 74, t, d, 0.05 * g, { type: 'triangle', slide: open ? 1.25 : 0.8, a: 0.1, pan });
    this.hiss(t + d - 0.06, 0.12, 0.13 * g, 190, { type: 'lowpass', pan }); this.tone(88, t + d - 0.05, 0.16, 0.12 * g, { slide: 0.6, pan });
  }
  press() { if (!this.ready) return; const t = this.ctx.currentTime; this.hiss(t, 0.03, 0.14, 2600, { q: 2 }); this.tone(1568, t + 0.02, 0.18, 0.05); }
  click() { if (!this.ready) return; this.hiss(this.ctx.currentTime, 0.02, 0.06, 3200, { q: 3 }); }
  chimeUp() { if (!this.ready) return; const t = this.ctx.currentTime; [0, 4, 7, 12].forEach((n, i) => this.tone(mtof(72 + n), t + i * 0.09, 0.7, 0.05, { type: 'triangle' })); }
  // Shoes sound different on marble, carpet, snow and wood.
  step(surface, g = 1, pan = 0) {
    if (!this.ready) return; const t = this.ctx.currentTime, r = rand(0.9, 1.1);
    const S = { marble: [1900, 0.05, 0.05, 240], wood: [700, 0.05, 0.06, 150], carpet: [260, 0.06, 0.045, 90], snow: [3400, 0.13, 0.05, 0], metal: [2600, 0.07, 0.04, 420] }[surface] ?? [1500, 0.05, 0.05, 200];
    this.hiss(t, S[1], S[2] * g, S[0] * r, { q: surface === 'snow' ? 0.5 : 1.6, pan }); if (S[3]) this.tone(S[3] * r, t, 0.07, 0.05 * g, { slide: 0.5, pan });
  }
  thunder() { if (!this.ready) return; const t = this.ctx.currentTime + rand(0.6, 1.8); this.hiss(t, 3.2, 0.35, 110, { type: 'lowpass', a: 0.12, end: 45 }); }
  say(text) { if (!this.voice || !this.on || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.pitch = 1.05; u.volume = Math.min(1, this.vol.all); u.lang = 'en-GB'; speechSynthesis.speak(u); }

  // ---- what each floor sounds like ----------------------------------------------------
  ambience(key) {
    if (!this.ctx || key === this.ambKey) return;
    const c = this.ctx, t = c.currentTime;
    this.ambKey = key;
    if (this.amb) { const old = this.amb; old.g.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => { old.src.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }); old.g.disconnect(); }, 2200); }
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, t, 0.8); g.connect(this.world);
    const a = this.amb = { g, src: [], next: t + 0.5, key };
    const bed = (buf, type, f, q, vol) => { const s = this.loop(buf), b = c.createBiquadFilter(), v = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = vol; s.connect(b).connect(v).connect(g); a.src.push(s); return [b, v]; };
    const drone = (f, type, vol, lp = 400) => { const o = c.createOscillator(), b = c.createBiquadFilter(), v = c.createGain(); o.type = type; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = lp; v.gain.value = vol; o.connect(b).connect(v).connect(g); o.start(); a.src.push(o); return o; };
    const K = {
      lobby: () => bed(this.brown, 'lowpass', 420, 0.3, 0.1), street: () => { bed(this.brown, 'lowpass', 300, 0.3, 0.3); bed(this.noise, 'bandpass', 900, 0.4, 0.008); },
      machine: () => { bed(this.brown, 'lowpass', 220, 0.6, 0.3); drone(55, 'sawtooth', 0.03, 200); }, library: () => bed(this.brown, 'lowpass', 220, 0.3, 0.06),
      restaurant: () => { bed(this.brown, 'bandpass', 420, 0.6, 0.22); bed(this.noise, 'lowpass', 300, 0.3, 0.012); }, arcade: () => drone(55, 'square', 0.012, 240),
      aquarium: () => { bed(this.brown, 'lowpass', 190, 1.2, 0.42); drone(73.4, 'sine', 0.05); }, jungle: () => { bed(this.noise, 'highpass', 3200, 0.4, 0.006); bed(this.brown, 'lowpass', 500, 0.3, 0.12); },
      pool: () => { bed(this.brown, 'bandpass', 520, 0.7, 0.26); bed(this.noise, 'bandpass', 1700, 0.5, 0.009); }, music: () => bed(this.brown, 'lowpass', 260, 0.3, 0.05),
      office: () => { bed(this.brown, 'lowpass', 300, 0.4, 0.13); drone(120, 'triangle', 0.006); }, gallery: () => { bed(this.brown, 'lowpass', 260, 0.3, 0.07); drone(110, 'sine', 0.018); drone(165, 'sine', 0.01); },
      spooky: () => { drone(46, 'sawtooth', 0.05, 160); drone(49.2, 'sawtooth', 0.05, 160); bed(this.brown, 'bandpass', 240, 3, 0.2); }, suite: () => bed(this.brown, 'lowpass', 200, 0.3, 0.06),
      space: () => { drone(65.4, 'sine', 0.07); drone(98, 'sine', 0.05); drone(130.8, 'triangle', 0.015); }, winter: () => { const [b] = bed(this.brown, 'bandpass', 420, 2.2, 0.55); const l = c.createOscillator(), v = c.createGain(); l.frequency.value = 0.11; v.gain.value = 190; l.connect(v).connect(b.frequency); l.start(); a.src.push(l); },
      zen: () => { bed(this.noise, 'bandpass', 2200, 0.6, 0.007); bed(this.brown, 'lowpass', 400, 0.3, 0.08); }, cinema: () => { bed(this.brown, 'lowpass', 180, 0.4, 0.1); }, roof: () => { bed(this.brown, 'bandpass', 340, 0.5, 0.26); },
      server: () => { bed(this.brown, 'bandpass', 700, 0.5, 0.18); drone(120, 'sawtooth', 0.008, 500); },
    };
    (K[key] ?? K.lobby)();
  }
  // Occasional sounds on top of the bed.
  detail(t, g) {
    const p = () => rand(-0.8, 0.8), o = (x) => ({ to: g, ...x }), k = this.amb.key;
    const chat = (n = 5) => { const f = rand(120, 240), q = p(); let s = t; for (let i = 0; i < n; i++) { this.hiss(s, rand(0.08, 0.2), 0.02, f * rand(2.5, 6), o({ q: 5, pan: q, a: 0.03 })); s += rand(0.12, 0.26); } };
    const bird = () => { const f = rand(2200, 4200), q = p(), n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * rand(0.9, 1.15), t + i * 0.13, 0.1, 0.018, o({ slide: rand(0.7, 1.5), pan: q })); };
    const note = (m, d, v, type = 'triangle') => this.tone(mtof(m), t, d, v, o({ type, pan: p() * 0.5 }));
    const blip = () => { const b = 60 + [0, 3, 5, 7, 10, 12, 15][Math.floor(Math.random() * 7)], q = p(); for (let i = 0; i < 4; i++) this.tone(mtof(b + [0, 7, 12, 19][i]), t + i * 0.07, 0.07, 0.016, o({ type: 'square', pan: q })); };
    switch (k) {
      case 'lobby': chat(); return rand(2.5, 6);
      case 'street': if (Math.random() < 0.25) { const f = rand(330, 460); this.tone(f, t, 0.35, 0.02, o({ type: 'sawtooth', pan: p() })); } else this.hiss(t, 2.6, 0.05, 260, o({ type: 'lowpass', a: 1.1, pan: p() })); return rand(2, 6);
      case 'machine': this.hiss(t, 0.09, 0.09, 420, o({ pan: p() })); this.tone(95, t, 0.12, 0.07, o({ slide: 0.6 })); return rand(0.7, 2.4);
      case 'library': if (Math.random() < 0.6) this.hiss(t, 0.35, 0.025, 2600, o({ end: 5200, a: 0.1, pan: p() })); else this.tone(1400, t, 0.03, 0.015, o({ type: 'square' })); return rand(2, 6);
      case 'restaurant': if (Math.random() < 0.5) { const q = p(); this.tone(rand(2600, 4200), t, 0.4, 0.014, o({ pan: q })); this.tone(rand(3600, 5200), t + 0.02, 0.3, 0.009, o({ pan: q })); } else chat(7); return rand(0.5, 2);
      case 'arcade': blip(); return rand(0.25, 1.1);
      case 'aquarium': for (let i = 0; i < 5; i++) this.tone(rand(240, 620), t + i * rand(0.06, 0.14), 0.1, 0.03, o({ slide: 1.9, pan: p() })); return rand(1.5, 4.5);
      case 'jungle': if (Math.random() < 0.7) bird(); else this.tone(rand(500, 900), t, 0.05, 0.03, o({ slide: 1.6, pan: p() })); return rand(0.5, 2.2);
      case 'pool': this.hiss(t, 0.5, 0.06, rand(500, 1200), o({ end: 300, a: 0.03, pan: p() })); return rand(1.2, 4);
      case 'music': { const s = [57, 60, 62, 64, 67, 69, 72, 74, 76]; const n = s[Math.floor(Math.random() * s.length)]; note(n, 1.7, 0.05); if (Math.random() < 0.45) note(n - 12 + (Math.random() < 0.5 ? 7 : 0), 2.2, 0.035); return [0.25, 0.25, 0.5, 0.5, 0.75, 1][Math.floor(Math.random() * 6)]; }
      case 'office': if (Math.random() < 0.8) { const q = p(); for (let i = 0; i < 7; i++) this.hiss(t + i * rand(0.09, 0.16), 0.02, 0.028, rand(1800, 2800), o({ pan: q })); } else { for (let i = 0; i < 2; i++) this.tone(880, t + i * 0.35, 0.22, 0.012, o({ type: 'square', pan: 0.6 })); } return rand(0.9, 3);
      case 'gallery': this.hiss(t, 0.05, 0.03, 1700, o({ pan: p() })); return rand(3, 7);
      case 'spooky': if (Math.random() < 0.5) this.tone(rand(300, 520), t, 1.6, 0.02, o({ type: 'sawtooth', slide: rand(0.8, 1.2), a: 0.6, pan: p() })); else this.hiss(t, 0.7, 0.035, rand(700, 1500), o({ q: 14, end: rand(500, 1900), a: 0.2, pan: p() })); return rand(2.5, 7);
      case 'suite': this.tone(2100, t, 0.025, 0.012, o({ type: 'square', pan: -0.5 })); return 1;
      case 'space': note([60, 62, 67, 69, 74, 79, 81][Math.floor(Math.random() * 7)], 4.5, 0.02, 'sine'); return rand(1, 3.2);
      case 'winter': if (Math.random() < 0.5) [84, 88, 91].forEach((m, i) => this.tone(mtof(m), t + i * 0.07, 0.5, 0.008, o({ pan: 0.5 }))); return rand(3, 7);
      case 'zen': if (Math.random() < 0.35) { this.tone(180, t, 0.22, 0.09, o({ type: 'triangle', slide: 0.7, pan: -0.5 })); } else note([62, 63, 67, 69, 70, 74][Math.floor(Math.random() * 6)] + 12, 2.6, 0.02); return rand(1.5, 5);
      case 'cinema': this.tone(mtof([48, 51, 55, 58, 60][Math.floor(Math.random() * 5)]), t, 1.6, 0.05, o({ type: 'triangle', a: 0.05 })); return rand(0.5, 1.4);
      case 'roof': { const b = Math.floor(t * 2) % 8; this.tone(mtof(45 + [0, 0, 7, 0, 5, 5, 3, 7][b]), t, 0.4, 0.09, o({ type: 'triangle' })); if (b % 2) this.hiss(t, 0.05, 0.02, 7000, o({ type: 'highpass' })); if (Math.random() < 0.3) this.tone(mtof(69 + [0, 3, 5, 7, 10][Math.floor(Math.random() * 5)]), t, 0.5, 0.02, o({ type: 'triangle', pan: 0.4 })); return 0.5; }
      case 'server': if (Math.random() < 0.5) this.tone(rand(900, 1900), t, 0.06, 0.014, o({ pan: p() })); return rand(0.4, 1.8);
      default: return 4;
    }
  }

  // Lift music, written as it goes: a slow bossa on electric piano.
  playBar(t) {
    const P = [[62, 65, 69, 72, 38], [55 + 12, 71, 74, 77, 43], [60, 64, 67, 71, 36], [57 + 12, 72, 76, 79, 45], [62, 65, 69, 76, 38], [67, 70, 73, 77, 43], [64, 67, 71, 74, 40], [69, 73, 76, 79, 45]];
    const c = P[this.bar % P.length], q = 0.29, m = this.music;
    const ep = (n, s, d, g) => { this.tone(mtof(n), s, d, g, { to: m, a: 0.008 }); this.tone(mtof(n) * 2, s, d * 0.4, g * 0.28, { to: m }); };
    for (const s of [0, 3, 6, 10, 12]) for (let i = 0; i < 4; i++) ep(c[i], t + s * q / 2 + i * 0.006, 0.7, 0.03);
    for (const [s, n] of [[0, 0], [3, 0], [4, 7], [8, 0], [11, 0], [12, 7]]) this.tone(mtof(c[4] + n), t + s * q / 2, 0.42, 0.11, { to: m, type: 'triangle' });
    for (let s = 0; s < 16; s += 2) this.hiss(t + s * q / 2, 0.05, s % 4 ? 0.014 : 0.008, 7600, { to: m, type: 'highpass' });
    for (const s of [0, 3, 6, 10, 13]) this.hiss(t + s * q / 2, 0.03, 0.02, 1900, { to: m, q: 5 });
    if (this.bar % 2 === 0 || Math.random() < 0.5) { let s = Math.floor(Math.random() * 4); const sc = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16]; let k = 3 + Math.floor(Math.random() * 4); while (s < 15) { ep(72 + sc[k], t + s * q / 2, 0.55, 0.042); k = Math.max(0, Math.min(9, k + Math.floor(Math.random() * 5) - 2)); s += [1, 2, 2, 3, 4][Math.floor(Math.random() * 5)]; } }
    this.bar++;
    return q * 8;
  }

  // Called every frame. v: speed of the lift you hear, near: how close it is.
  update({ v = 0, near = 0, inCab = false, rain = 0, muffle = 0, floorBed = 1 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = Math.abs(v), set = (p, x, k = 0.12) => p.setTargetAtTime(x, t, k);
    set(this.hum.frequency, 34 + s * 13); set(this.hum2.frequency, 70 + s * 27); set(this.humF.frequency, 110 + s * 80); set(this.humG.gain, near * Math.min(1, s / 1.5) * 0.05);
    set(this.airG.gain, (inCab ? 0.32 : 0.12) * near * (s / 5.4) ** 1.6); set(this.airF.frequency, 180 + s * 90);
    set(this.rainG.gain, rain * (inCab ? 0.05 : 0.028), 0.5);
    set(this.music.gain, inCab ? this.vol.music : 0.0, inCab ? 0.6 : 0.35);
    if (this.amb) set(this.amb.g.gain, floorBed * (1 - muffle), 0.3);
    if (!this.on) return;
    if (this.amb && t > this.amb.next && floorBed > 0.05) this.amb.next = t + this.detail(t + 0.02, this.amb.g);
    if (inCab && t > this.nextBar - 0.15) { if (this.nextBar < t) this.nextBar = t + 0.05; this.nextBar += this.playBar(this.nextBar); }
  }
}
export const SURFACE = { 1: 'marble', 2: 'marble', 3: 'wood', 4: 'marble', 5: 'marble', 6: 'marble', 7: 'marble', 8: 'marble', 9: 'wood', 10: 'marble', 11: 'carpet', 12: 'marble', 13: 'marble', 14: 'carpet', 15: 'marble', 16: 'snow', 17: 'wood', 18: 'carpet', 19: 'metal', 20: 'wood' };
export const floorWords = (f) => ['', 'Street level', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth'][f] + (f > 1 && f <= FLOORS ? ' floor' : '');
