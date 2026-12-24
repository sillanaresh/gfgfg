// The week. This file is the projector: it keeps time, moves the camera, waits for people, and lets you skip. The film itself is in days.js.
import { DAYS, opening, ending, sundayLine } from './days.js';
import { FLOOR_Y, LABELS, LIFTS } from '../layout.js';
import { SlabTitles } from './slabs.js';

const KEY = 'liftman-1978';
class Skip extends Error {} class Gone extends Error {}
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export async function create(ctx) {
  const { bus, clock, rig, env, stage, params, crowd, lifts, ui } = ctx, saved = { day: 0, done: {}, seen: false, settings: {}, ...load() };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private window: play without a memory */ } };
  const waits = new Set(); let turn = 0, scene = null, line = null, fade = { to: params.has('dev') ? 0 : 1, rate: 1 }, mode = 'idle', shift = null, env0 = null;
  const slabs = new SlabTitles(ctx);

  /* --- time ------------------------------------------------------------- */
  /** Resolves when fn() is true. Everything the story waits for goes through here, so everything can be skipped or thrown away. */
  function until(fn, max = 1e9) { const mine = turn, s = scene; return new Promise((res, rej) => { waits.add({ t1: clock.t + max, fn, res, rej, mine, s }); }); }
  const wait = (s) => until(() => false, s);
  function check() { for (const w of waits) { if (w.mine !== turn) { waits.delete(w); w.rej(new Gone()); } else if (w.s?.skip) { waits.delete(w); w.rej(new Skip()); } else if (clock.t >= w.t1 || w.fn()) { waits.delete(w); w.res(clock.t < w.t1); } } }

  const S = {
    ctx, wait, until, FLOOR_Y, LABELS, slabs, get result() { return api.result; },
    /** A subtitle, and the time to read it. A tap moves on. */
    async say(who, text, o = {}) { const t = ui.subtitle(who, text, o); line = { done: false }; const l = line; await until(() => l.done, t); ui.subtitle(null, ''); await wait(o.after ?? 0.22); },
    async fade(to, secs = 0.7) { fade = { to, rate: 1 / secs }; await until(() => Math.abs(stage.film.uFade.value - to) < 0.01, secs + 0.3); },
    async cut(fn, secs = 0.45) { await S.fade(1, secs); fn(); await wait(0.12); S.fade(0, secs * 1.4).catch(() => {}); },
    /** Somebody, standing here, now. Makes them if they are not in the house yet. */
    put(who, floor, x, z, ry = 0, more = {}) { let b = crowd.find(who); if (!b) b = crowd.spawn({ who, id: who, floor, at: { x, z, ry } }); crowd.stop(b); crowd.place(b, floor, x, z, ry); crowd.hold(b); Object.assign(b, { look: null, mood: 0, ...more }); ctx.people.ready?.(who); return b; },
    remove(...ids) { for (const id of ids) { const b = crowd.find(id); if (b && b !== crowd.player) crowd.remove(b); } },
    async tell(b, tasks, max = 40) { let done = false; crowd.tell(b, tasks).then(() => { done = true; }, () => { done = true; }); await until(() => done, max); },
    send(b, tasks) { crowd.tell(b, tasks); }, gesture(b, n) { crowd.gesture(b, n); },
    look(a, b) { a.look = b ? ctx.people.head(b) : null; }, eyes(...list) { for (const a of list) { const o = list.find((q) => q !== a); if (o) a.look = ctx.people.head(o); } },
    head: (b) => ctx.people.head(b),
    /** One face. `yaw` is how far round from straight on, `d` how many metres away. */
    face(b, { d = 1.5, yaw = 0.45, fov = 24, up = 0.02, dur = 8, push = 0.12, low = 0 } = {}) { const h = S.head(b), a = b.ry + yaw, p = [h[0] + Math.sin(a) * d, h[1] - 0.06 + up - low, h[2] + Math.cos(a) * d], k = 1 - push; rig.shot({ pos: p, to: [h[0] + (p[0] - h[0]) * k, p[1], h[2] + (p[2] - h[2]) * k], look: [h[0], h[1] - 0.09, h[2]], fov, dur }); },
    /** Two people, from the open side of the building. */
    two(a, b, { d = 2.6, yaw = 0, fov = 28, h = 1.32, dur = 10, aim = 1.18, drift = 0.18 } = {}) { const m = [(a.pos[0] + b.pos[0]) / 2, a.pos[1], (a.pos[2] + b.pos[2]) / 2], x = Math.sin(yaw) * d, z = Math.cos(yaw) * d; rig.shot({ pos: [m[0] + x - drift, m[1] + h, m[2] + z], to: [m[0] + x + drift, m[1] + h, m[2] + z], look: [m[0], m[1] + aim, m[2]], fov, dur }); },
    shot: (o) => rig.shot(o), hour(h, rain = env.rain) { env.hour = h; env.rain = rain; }, carsAt(...f) { f.forEach((floor, i) => { if (!lifts.cars[i].riders.length) lifts.place?.(i, floor); }); },
  };

  /** Plays one scene with the bars down and the buttons put away. Skipping it leaves the world tidy for what follows. */
  async function play(fn, ...more) {
    scene = { skip: false }; ui.lines.clear(); ui.lines.on = false; ui.bars(true); ui.stopwatch(null); ui.say(null); ui.buttons({ skip: true, book: false }); const mine = turn;
    try { await fn(S, ...more); } catch (e) { if (e instanceof Gone || mine !== turn) throw new Gone(); if (!(e instanceof Skip)) console.error('scene', e); } finally { if (mine === turn) { scene = null; line = null; ui.subtitle(null, ''); ui.bars(false); ui.buttons({}); } }
  }
  /** Clears the stage between scenes. */
  function sweep() { shift?.stop(); shift = null; crowd.life(false); for (const b of [...crowd.people]) if (b !== crowd.player) crowd.remove(b); const k = crowd.player; crowd.stop(k); crowd.hold(k); k.carry = null; k.look = null; for (const c of [...lifts.calls]) lifts.cancel(c); for (let i = 0; i < 3; i++) lifts.limp?.(i, 1); ui.lines.clear(); ui.stopwatch(null); slabs.clear(); }

  /** A shift: real people, real bells, one stopwatch. */
  async function work(d) {
    mode = 'shift'; api.walk = d.walk ?? true; lifts.setRule(d.key); ui.lines.on = true; crowd.hold(crowd.player, false);
    const list = typeof d.crowd === 'function' ? d.crowd(ctx) : d.crowd; shift = crowd.rush(list, { seconds: d.seconds, seed: d.seed ?? 7 }); d.during?.(S, shift); rig.section({ cut: true }); S.fade(0, 0.8).catch(() => {});
    ui.stopwatch(shift, d.goal); ui.buttons({ skip: true, book: d.book }); if (d.hint) ui.say(d.hint, 9); bus.emit('day', { key: d.key, phase: 'shift' }); let gone = false; const quit = () => { gone = true; }; api.quit = quit;
    await until(() => shift.done || gone, d.seconds + 50); await wait(gone ? 0 : 1.2); api.quit = null; const r = shift.result(); r.average = Math.round(r.average * 10) / 10; ui.stopwatch(null); ui.buttons({}); return r;
  }
  function stamp(text) { const el = document.createElement('div'); el.className = 'stamp'; el.textContent = text; ui.root.append(el); setTimeout(() => el.remove(), 2700); bus.emit('stamp', { text }); }

  /** The whole of day n, and then the next one, until somebody stops us. */
  async function start(n = 0) {
    const mine = ++turn; check(); if (ctx.ui.book.open) ctx.ui.book.toggle(false);
    try {
      for (let i = n; i < DAYS.length; i++) {
        const d = DAYS[i]; api.day = i; mode = 'story'; await S.fade(1, 0.6); sweep(); d.set?.(S); bus.emit('day', { key: d.key, phase: 'before' }); ui.title(d.name, d.time, { secs: 3.6 });
        if (d.before) await play(d.before); await S.fade(1, 0.5); let r = null;
        if (d.page !== false) { if (d.pick) { const k = await ui.book.choose(d.pick, { head: 'Pin one to the machine', text: 'You can change your mind while it runs.', button: 'Pin it' }); d.key = k; } else await ui.book.page(d.key, { day: `${d.name}, ${d.time}`, extra: d.task, button: d.button }); if (mine !== turn) return; }
        if (d.crowd) { d.stage?.(S); r = api.result = await work(d); saved.done[i] = r; saved.day = Math.max(saved.day, Math.min(DAYS.length - 1, i + 1)); keep(); stamp(!d.goal ? 'SEEN' : r.average <= d.goal ? 'IN ORDER' : 'LATE'); await wait(1.6); await S.fade(1, 0.6); shift?.stop(); shift = null; }
        else { saved.done[i] = r ?? { done: true }; saved.day = Math.max(saved.day, Math.min(DAYS.length - 1, i + 1)); keep(); }
        if (d.after) await play(d.after, r); if (d.result) { saved.done[i] = { ...saved.done[i], ...d.result }; keep(); }
      }
      await S.fade(1, 0.8); sweep(); saved.free = true; keep(); await play(ending); free();
    } catch (e) { if (!(e instanceof Gone)) { console.error('story', e); if (mine === turn) free(); } }
  }
  /** No script. The building goes about its day and the lifts are yours. */
  async function free() {
    const mine = ++turn; check(); try { await S.fade(1, 0.5); if (mine !== turn) return; sweep(); mode = 'free'; api.day = null; api.walk = true; ui.lines.on = true; if (lifts.rule === 'hand') lifts.setRule('nearest'); const st = saved.settings; S.hour(st.hour ?? 17.2, st.rain ?? 0.15); crowd.hold(crowd.player, false); crowd.place(crowd.player, 0, -1.2, -1.5, 0.4); crowd.life(true, { people: st.crowd ?? 24 }); rig.section({ cut: true }); ui.buttons({ book: true }); ui.title('Firoza Court', 'stays open', { secs: 3 }); ui.say('Tap a floor to go there. Tap somebody waiting to send a lift yourself.', 8); await S.fade(0, 0.9); } catch (e) { if (!(e instanceof Gone)) console.error('free', e); }
  }

  const api = {
    S, days: DAYS.map((d) => ({ name: d.name, rule: lifts.rules[d.key]?.name ?? '', goal: d.goal })), saved, settings: saved.settings, day: null, walk: true, result: null, start, free, play, sundayLine,
    get busy() { return !!scene; }, get mode() { return mode; },
    skip() { if (scene) { scene.skip = true; check(); } else api.quit?.(); },
    tap() { if (!scene) return false; if (line) line.done = true; return true; },
    setRule(k) { lifts.setRule(k); if (mode === 'shift' && api.day !== null && DAYS[api.day].pick) DAYS[api.day].key = k; ui.say(`The lifts now follow: ${lifts.rules[k].name}.`, 4); },
    remember(o) { Object.assign(saved.settings, o); keep(); },
    environment({ hour, rain, crowd: n }) { const s = saved.settings; if (hour !== undefined) env.hour = s.hour = hour; if (rain !== undefined) env.rain = s.rain = rain; if (n !== undefined) { s.crowd = n; crowd.life(false); crowd.life(true, { people: n }); } keep(); },
    async crowd(k) { const mine = ++turn; check(); try { await S.fade(1, 0.4); sweep(); mode = 'free'; api.walk = true; shift = crowd.rush(k, { seconds: 90, seed: Math.floor(clock.t) }); ui.stopwatch(shift); rig.section({ cut: true }); ui.buttons({ book: true, skip: true }); let gone = false; api.quit = () => { gone = true; }; S.fade(0, 0.7).catch(() => {}); await until(() => shift.done || gone, 160); if (mine === turn) free(); } catch (e) { if (!(e instanceof Gone)) console.error(e); } },
    async begin() {
      if (saved.settings.quality) stage.setTier(saved.settings.quality); if (params.has('free')) return free(); if (params.has('day')) return start(+params.get('day'));
      const p = ui.plate(); ctx.assets.onProgress = (k) => p.set(k); p.set(ctx.assets.progress); await Promise.all([ctx.people.ready?.('kittu'), ctx.people.ready?.('apparao')]).catch(() => {}); p.ready(); await p.rung; bus.emit('bell', { floor: 0, i: 0, dir: 1, first: true }); ctx.sound.start?.(); p.remove();
      if (saved.seen && (saved.day > 0 || saved.free)) return saved.free ? free() : start(saved.day);
      const mine = ++turn; sweep(); try { await play(opening); } catch { return; } if (mine !== turn) return; saved.seen = true; keep(); start(0);
    },
    update(dt) { const f = stage.film.uFade; if (f.value !== fade.to) { const k = dt * fade.rate; f.value = fade.to > f.value ? Math.min(fade.to, f.value + k) : Math.max(fade.to, f.value - k); } check(); slabs.update(dt); if (scene) for (const b of crowd.people) if (b.lookAt) b.look = ctx.people.head(b.lookAt); },
  };
  void env0; void LIFTS;
  // Everything after this module still has to be built, so the curtain waits for the page to say it is ready.
  if (!params.has('dev') || params.has('day') || params.has('free') || params.has('open')) new MutationObserver((_, o) => { if (document.body.dataset.ready !== undefined) { o.disconnect(); api.begin(); } }).observe(document.body, { attributes: true });
  return api;
}
