// Everything drawn on the glass: pencil lines, subtitles, the stopwatch, the notebook. And whatever your finger does.
import * as T from '../../vendor/three.js';
import { Pencil } from './pencil.js';
import { Lines } from './lines.js';
import { plate } from './plate.js';
import { Notebook } from './notebook.js';
import { ink } from './hand.js';
import { cast } from '../people/cast.js';

export const NAMES = { kittu: 'Kittu', apparao: 'Appa Rao', daruwalla: 'Mr. Daruwalla', meher: 'Meher', kulkarni: 'Dr. Kulkarni', philomena: "Philomena D'Souza", pandurang: 'Pandurang', fonseca: 'Mr. Fonseca', revathi: 'Revathi', bride: 'Revathi', pestonji: 'Mrs. Pestonji', porter: 'Porter' };
const tag = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };

export async function create(ctx) {
  const { bus, camera, rig, clock } = ctx, view = document.querySelector('#view');
  const root = tag('<div id="ui"><canvas id="pencil" aria-hidden="true"></canvas><div class="bars"></div><div class="titles" aria-hidden="true"></div><p class="sub" role="status" aria-live="polite"></p><div class="watch" hidden></div><p class="hint" hidden></p><nav class="tools" hidden></nav></div>'); document.body.append(root);
  const $ = (s) => root.querySelector(s), pen = new Pencil($('#pencil')), v = new T.Vector3();
  await Promise.all(['700 20px Kalam', '400 20px Kalam', '500 20px Laila', '600 20px Laila', '400 40px "Yatra One"'].map((f) => document.fonts.load(f).catch(() => null)));
  const screen = (x, y, z) => { v.set(x, y, z).project(camera); return v.z > 1 || v.z < -1 ? null : [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; };
  const lines = new Lines(ctx, pen, screen);

  /* --- words ------------------------------------------------------------ */
  const sub = $('.sub'); let until = 0;
  /** One line, as in a film. Returns how long it needs to be read. */
  function subtitle(who, text, { dur = Math.max(1.9, 0.9 + text.replace(/<[^>]+>/g, '').length * 0.052), body = null } = {}) {
    if (!text) { sub.classList.remove('on'); until = 0; return 0; }
    sub.innerHTML = `${who ? `<b>${NAMES[who] ?? who}</b>` : ''}<span></span>`; sub.lastChild.textContent = text; sub.classList.toggle('narrator', !who); sub.classList.add('on'); until = clock.t + dur;
    if (who) bus.emit('say', { who, text, dur, body: body ?? ctx.crowd.find?.(who) }); return dur;
  }
  const hint = $('.hint'); let hintT = 0;
  function say(text, secs = 6) { hint.hidden = !text; hint.textContent = text ?? ''; hintT = text ? clock.t + secs : 0; }
  /** Big painted words, for the concrete between the floors and the days of the week. */
  function title(big, small = '', { secs = 3.2, kind = 'day' } = {}) { const t = tag(`<div class="title ${kind}"><strong></strong><em></em></div>`); t.firstChild.textContent = big; t.lastChild.textContent = small; $('.titles').append(t); requestAnimationFrame(() => t.classList.add('on')); const off = () => { t.classList.remove('on'); setTimeout(() => t.remove(), 900); }; setTimeout(off, secs * 1000); return off; }
  const bars = (on) => root.classList.toggle('film', on);

  /* --- Mr. Daruwalla's stopwatch ---------------------------------------- */
  const watch = $('.watch'); let shift = null;
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, r = i % 5 ? 41 : 38; return `M${(50 + Math.sin(a) * 44).toFixed(1)} ${(58 - Math.cos(a) * 44).toFixed(1)}L${(50 + Math.sin(a) * r).toFixed(1)} ${(58 - Math.cos(a) * r).toFixed(1)}`; }).join('');
  watch.innerHTML = `<svg viewBox="0 0 100 110" aria-hidden="true"><path class="case" d="M44 2h12v9H44zM50 9a49 49 0 1 0 .01 0Z"/><circle class="glass" cx="50" cy="58" r="45"/><path class="ticks" d="${ticks}"/><g class="hand"><path d="M50 66L49 20L51 20Z"/></g><circle class="pin" cx="50" cy="58" r="3"/></svg><dl><dt>average</dt><dd class="avg">0 s</dd><dt>longest</dt><dd class="long">0 s</dd><dt class="goal"></dt></dl>`;
  function stopwatch(s, goal = null) { shift = s; watch.hidden = !s; watch.querySelector('.goal').textContent = goal ? `to beat: ${goal} s` : ''; }

  /* --- small buttons in the corner -------------------------------------- */
  const tools = $('.tools'), B = {};
  const icon = { book: ink.box(3, 3, 22, 26, 3, 1) + ink.line(9, 3, 9, 29, 8) + ink.line(13, 11, 21, 11, 4) + ink.line(13, 16, 20, 16, 5), back: ink.box(8, 3, 14, 27, 6, 1) + ink.line(8, 12, 22, 12, 2) + ink.line(8, 21, 22, 21, 9), skip: ink.line(6, 6, 16, 16, 3) + ink.line(16, 16, 6, 26, 4) + ink.line(15, 6, 25, 16, 5) + ink.line(25, 16, 15, 26, 6), sound: ink.box(3, 12, 6, 8, 2, 0) + ink.line(9, 12, 16, 6, 3) + ink.line(16, 6, 16, 26, 4) + ink.line(16, 26, 9, 20, 5) + ink.curve([[20, 11], [23, 16], [20, 21]], 4) };
  for (const [k, label, act] of [['skip', 'Skip', () => ctx.story.skip()], ['back', 'Stand back', () => home()], ['sound', 'Sound', () => { ctx.sound.mute?.(!ctx.sound.muted); B.sound.classList.toggle('off', !!ctx.sound.muted); }], ['book', 'Notebook', () => book.toggle()]]) { const b = B[k] = tag(`<button type="button" class="tool t-${k}" aria-label="${label}" title="${label}"><svg viewBox="0 0 32 34" aria-hidden="true"><path d="${icon[k]}"/></svg><span>${label}</span></button>`); b.addEventListener('click', (e) => { e.stopPropagation(); act(); b.blur(); }); tools.append(b); }
  function buttons({ skip = false, back = false, book = false } = {}) { B.skip.hidden = !skip; B.back.hidden = !back; B.book.hidden = !book; tools.hidden = false; }
  const home = () => { if (rig.mode === 'section') return; rig.section({ dur: 1.8 }); };

  const book = new Notebook(ctx, root);

  /* --- the finger -------------------------------------------------------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), touch = new Map(); let moved = 0, spread = 0, chosen = null;
  const pick = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return ctx.crowd.pick?.(ray) ?? null; };
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; spread = 0; });
  view.addEventListener('pointermove', (e) => {
    const p = touch.get(e.pointerId); if (!p) { hover(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.hypot(dx, dy); p[0] = e.clientX; p[1] = e.clientY;
    if (ctx.story.busy) return; if (touch.size === 1) { if (moved > 7) rig.drag(dx, dy); } else { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) rig.zoom(spread / d); spread = d; rig.drag(dx / 2, dy / 2); }
  });
  const up = (e) => { const p = touch.get(e.pointerId); touch.delete(e.pointerId); if (p && e.type === 'pointerup' && moved < 8 && !touch.size) tap(p[0], p[1]); if (touch.size < 2) spread = 0; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (!ctx.story.busy) rig.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  let over = 0; function hover(x, y) { if (ctx.story.busy || performance.now() - over < 60) return; over = performance.now(); const l = lines.manual?.hit(x, y), h = l === null || l === undefined ? pick(x, y) : 1; view.style.cursor = h && (h === 1 || h.kind !== 'floor') ? 'pointer' : 'grab'; }
  const callOf = (b) => ctx.lifts.calls.find((c) => c.who === b.id && !c.here && !c.done);
  function tap(x, y) {
    if (ctx.story.tap?.()) return;                                                        // during a scene a tap turns the page
    const l = lines.manual?.hit(x, y); if (l !== null && l !== undefined) { lines.take(l); say(null); return; }
    // Fingers are thick and people in the section view are small: whoever is ringed counts for a good way round.
    let ringed = null, d0 = 44; for (const c of ctx.lifts.calls) { if (c.here || c.done || (c.car !== null && ctx.lifts.rule === 'hand')) continue; const p = lines.caller(c); if (!p || !lines.shows(c.floor)) continue; const d = Math.hypot(p[0] - x, p[1] + 14 * lines.scale - y); if (d < d0) { d0 = d; ringed = c; } }
    const h = pick(x, y); if (ringed && (h?.kind !== 'lift' || d0 < 22)) { lines.offer(ringed); bus.emit('chosen', { call: ringed }); return; }
    if (!h) { lines.leave(); return; }
    if (h.kind === 'lift' && lines.manual) { lines.take(h.i); return; }
    if (h.kind === 'person') { const c = callOf(h.body); if (c) lines.offer(c); else if (rig.mode === 'section') rig.landing(h.body.floor, { dur: 1.8 }); else if (h.body !== ctx.crowd.player) ctx.crowd.gesture?.(h.body, 'nod'); return; }
    lines.leave();
    if (h.kind === 'lift') { if (rig.mode === 'section') rig.ride(ctx.lifts.cars[h.i], { dur: 2 }); else if (rig.mode === 'landing' && ctx.story.walk !== false) ctx.crowd.ringHere(); return; }
    if (rig.mode === 'section') rig.landing(h.floor, { dur: 1.8 }); else if (rig.mode === 'landing' && ctx.story.walk !== false) ctx.crowd.walkTo(h.floor, h.x, h.z);
  }
  addEventListener('keydown', (e) => {
    if (/input|select|textarea/i.test(document.activeElement?.tagName ?? '') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key;
    if (k === 'Escape') { if (book.open) book.toggle(false); else if (lines.manual) lines.leave(); else if (ctx.story.busy) ctx.story.skip(); else home(); }
    else if (k === ' ' || k === 'Enter') { if (document.activeElement?.tagName === 'BUTTON') return; if (ctx.story.tap?.()) { e.preventDefault(); return; } if (!book.open && ctx.story.walk !== false && k === 'Enter') ctx.crowd.ringHere(); }
    else if (k === 'n' || k === 'N') { if (!B.book.hidden) book.toggle(); }
    else if ('123'.includes(k) && !book.open) { if (!lines.manual) { const c = ctx.lifts.calls.find((q) => q.car === null && !q.done); if (c) lines.offer(c); } lines.take(+k - 1); }
  });
  bus.on('view', ({ mode }) => { if (!ctx.story.busy) B.back.hidden = mode === 'section'; root.dataset.view = mode; });

  const p0 = { x: 0, z: 0 };
  rig.follow = () => { const b = ctx.crowd.player; if (!b || b.floor !== rig.floor) return p0; p0.x = b.pos[0]; p0.z = b.pos[2]; return p0; };
  const api = {
    root, pen, lines, screen, subtitle, say, title, bars, buttons, stopwatch, home, NAMES, cast, plate: () => plate(root, ctx), book, notebook: (open) => book.toggle(open),
    update(dt) { lines.update(dt); if (until && clock.t > until) { sub.classList.remove('on'); until = 0; } if (hintT && clock.t > hintT) say(null); },
    late() {
      pen.draw(); if (!shift) return; const r = shift.result();
      watch.querySelector('.hand').style.transform = `rotate(${(shift.t * 6).toFixed(1)}deg)`; const a = watch.querySelector('.avg'), l = watch.querySelector('.long'), A = `${Math.round(r.average)} s`, M = `${Math.round(r.longest)} s`; if (a.textContent !== A) a.textContent = A; if (l.textContent !== M) l.textContent = M;
    },
  };
  buttons({}); tools.hidden = true; return api;
}
