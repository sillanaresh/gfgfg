// Buttons, building map, panels and the algorithm race. Knows nothing about 3D.
import { FLOORS, FLOOR_INFO, CAR_NAMES } from '../config.js';
import { ALGORITHMS, ALGO_ORDER, MANUAL } from '../sim/algorithms.js';
import { PATTERNS } from '../sim/traffic.js';

const $ = (s) => document.querySelector(s);
export const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); }
  e.append(...kids.flat().filter((k) => k != null));
  return e;
};
export const algoInfo = (k) => (k === 'manual' ? MANUAL : ALGORITHMS[k]);
export const clockText = (hr) => { const m = Math.floor((hr % 24) * 60 + 0.001), H = Math.floor(m / 60); return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const secs = (s) => (s >= 100 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${Math.round(s)}s`);

export class UI {
  constructor(app) {
    this.app = app;
    this.actKey = '';
    this.open = null;
    this.buildMap();
    $('#bTower').onclick = () => app.toggleTower();
    $('#bRide').onclick = () => app.toggleRide();
    $('#bAlgo').onclick = () => this.togglePanel('algo');
    $('#bScene').onclick = () => this.togglePanel('scene');
    $('#bSound').onclick = () => { const on = app.toggleSound(); $('#bSound').setAttribute('aria-pressed', on); };
    $('#bMap').onclick = () => this.showMap(!$('#map').classList.contains('open'));
  }
  showMap(v) { $('#map').classList.toggle('open', v); $('#bMap').classList.toggle('on', v); $('#bMap').setAttribute('aria-expanded', v); if (v) this.closePanel(); }

  // ---- where you are --------------------------------------------------------------
  place(no, name, line) { if (this.placeKey === no + name + line) return; this.placeKey = no + name + line; const p = $('#plateNo'); p.textContent = no ?? ''; p.style.display = no ? '' : 'none'; $('#placeName').textContent = name; $('#placeLine').textContent = line ?? ''; }
  card(floor) {
    const c = $('#card'), f = FLOOR_INFO[floor];
    if (!f) { c.classList.remove('on'); return; }
    c.querySelector('b').textContent = floor; c.querySelector('strong').textContent = f.name; c.querySelector('span').textContent = f.line;
    c.classList.add('on'); clearTimeout(this.cardT); this.cardT = setTimeout(() => c.classList.remove('on'), 3400);
  }
  bubble(text, x, y) { const b = $('#bubble'); if (!text) { b.classList.remove('on'); return; } if (b.textContent !== text) b.textContent = text; b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - 260, x))}px, calc(${Math.max(60, y)}px - 100%))`; b.classList.add('on'); }

  // ---- building map -----------------------------------------------------------------
  buildMap() {
    const g = $('#mapGrid'), { app } = this;
    this.rows = []; this.cells = [];
    for (let f = FLOORS; f >= 1; f--) {
      const row = FLOORS - f + 1;
      const b = h('button', { class: 'f', style: `grid-row:${row}`, 'aria-label': `Look at floor ${f}, ${FLOOR_INFO[f].name}`, onclick: () => { app.watchFloor(f); }, onpointerenter: () => this.note(f), onfocus: () => this.note(f), onpointerleave: () => this.note(null), onblur: () => this.note(null) }, String(f));
      g.append(b);
      const cells = [];
      for (let i = 0; i < 4; i++) { const s = h('div', { class: 's', style: `grid-row:${row};grid-column:${i + 2}`, onclick: () => app.sendLift(i, f) }); g.append(s); cells.push(s); }
      const up = h('i', { class: 'up' }), dn = h('i', { class: 'dn' }), n = document.createTextNode('');
      g.append(h('div', { class: 'q', style: `grid-row:${row}` }, up, dn, n));
      this.rows[f] = { b, up, dn, n, cells, key: '' };
    }
    this.cars = CAR_NAMES.map((name, i) => { const d = h('button', { class: 'carDot', style: `left:${34 + i * 27 + 3}px`, 'aria-label': `Follow lift ${name}`, title: `Follow lift ${name}`, onclick: () => app.watchLift(i) }); g.append(d); return d; });
  }
  note(f) { this.noteFloor = f; this.noteText(); }
  noteText() {
    const f = this.noteFloor, n = this.app.waiting?.[f] ?? 0;
    const t = f ? `${FLOOR_INFO[f].name}${n ? `, ${n} waiting` : ''}` : this.app.manual ? 'Tap a glowing square to send that lift there.' : 'Pick a floor to look in, or a lift to follow it.';
    if (t !== this.noteWas) { this.noteWas = t; $('#mapNote').textContent = t; }
  }
  map({ sim, me, floor, visited, waiting, view, car }) {
    const rowH = this.rowH ??= ($('#mapGrid').getBoundingClientRect().height / FLOORS) || 24;
    for (let f = 1; f <= FLOORS; f++) {
      const r = this.rows[f], up = sim.calls.some((c) => c.floor === f && c.dir > 0), dn = sim.calls.some((c) => c.floor === f && c.dir < 0);
      const open = this.app.manual && sim.calls.some((c) => c.floor === f && c.car < 0), key = `${up}${dn}${waiting[f]}${floor === f}${visited.has(f)}${me === f}${open}`;
      if (r.key === key) continue;
      r.key = key;
      r.up.classList.toggle('on', up); r.dn.classList.toggle('on', dn); r.n.textContent = waiting[f] ? String(waiting[f]) : '';
      r.b.classList.toggle('here', floor === f); r.b.classList.toggle('seen', visited.has(f)); r.b.classList.toggle('me', me === f);
      for (const c of r.cells) c.classList.toggle('hot', open);
    }
    sim.cars.forEach((c, i) => {
      const d = this.cars[i]; d.style.transform = `translateY(${((FLOORS - (c.ry / 4.2 + 1)) * rowH + 1.5).toFixed(2)}px)`;
      const k = `${c.pax.length}|${c.door > 0.3}|${view === 'lift' && car === i}`; if (d.dataset.k !== k) { d.dataset.k = k; d.textContent = c.pax.length || ''; d.classList.toggle('open', c.door > 0.3); d.classList.toggle('mine', view === 'lift' && car === i); }
    });
    const v = `${visited.size} of 20 floors visited`; if (this.vWas !== v) { this.vWas = v; $('#visited').textContent = v; }
    this.noteText();
  }

  // ---- the bar at the bottom: whatever makes sense at this moment ------------------------
  act(key, build) { if (key === this.actKey) return; const had = document.activeElement?.closest?.('#act'); this.actKey = key; $('#act').replaceChildren(...[build()].flat().filter(Boolean)); if (had) $('#act').querySelector('button')?.focus(); }
  line(text) { const l = $('#act .line'); if (l && l.textContent !== text) l.textContent = text; }
  keypad(title, here, lit, onPick) {
    const hint = h('p', { class: 'hint' }, lit ? `${lit}, ${FLOOR_INFO[lit].name}` : 'Where to?');
    const say = (f) => { hint.textContent = f ? `${f}, ${FLOOR_INFO[f].name}` : lit ? `${lit}, ${FLOOR_INFO[lit].name}` : 'Where to?'; };
    const keys = Array.from({ length: FLOORS }, (_, i) => i + 1).map((f) => h('button', { class: `key${f === lit ? ' lit' : ''}`, disabled: f === here, 'aria-label': `Floor ${f}, ${FLOOR_INFO[f].name}`, onclick: () => onPick(f), onpointerenter: () => say(f), onfocus: () => say(f), onpointerleave: () => say(null) }, String(f)));
    return h('div', { class: 'pad' }, h('h2', {}, title), h('div', { class: 'keys' }, keys), hint);
  }
  btn(text, fn, quiet) { return h('button', { class: `btn${quiet ? ' quiet' : ''}`, onclick: fn }, text); }

  // ---- panels -----------------------------------------------------------------------
  togglePanel(which) { if (this.open === which) this.closePanel(); else { this.showMap(false); this.open = which; this.drawPanel(); } }
  closePanel() { this.open = null; $('#panel').hidden = true; this.marks(); this.resize(); }
  marks() { for (const [id, k] of [['#bAlgo', 'algo'], ['#bScene', 'scene']]) { $(id).classList.toggle('on', this.open === k); $(id).setAttribute('aria-expanded', this.open === k); } }
  drawPanel() {
    const p = $('#panel'), top = p.scrollTop;
    this.marks();
    p.replaceChildren(h('button', { class: 'x', 'aria-label': 'Close', onclick: () => this.closePanel() }, '×'), ...(this.open === 'algo' ? this.algoPanel() : this.scenePanel()));
    p.hidden = false; p.scrollTop = top; this.resize();
  }
  algoPanel() {
    const { app } = this, now = app.sim.algoKey;
    const row = (k) => { const a = algoInfo(k); return h('button', { class: 'pick', role: 'radio', 'aria-checked': String(k === now), onclick: () => { app.setAlgo(k); this.drawPanel(); } }, h('b', {}, a.name), h('span', {}, a.short), h('em', {}, a.how)); };
    this.tiles = h('div', { class: 'tiles' });
    this.stats(true);
    return [h('h2', {}, 'How the lifts think'), h('p', { class: 'sub' }, 'Someone presses a button. Which lift should go? Pick a rule and the whole building switches to it.'),
      this.tiles, h('h3', {}, 'Race them'), h('p', { class: 'sub', style: 'margin:0 0 10px' }, 'Same building, same passengers, a different rule each time.'), this.raceBox(),
      h('h3', {}, 'Drive them yourself'), row('manual'), h('h3', {}, 'Choose a rule'), h('div', { role: 'radiogroup', 'aria-label': 'Lift algorithm' }, ALGO_ORDER.map(row))];
  }
  stats(force) {
    if (this.open !== 'algo' || !this.tiles) return;
    const s = this.app.sim.summary(), v = [[s.wait ? secs(s.wait) : '0s', 'Average wait'], [secs(s.longest), 'Longest wait'], [String(s.served), 'Journeys finished'], [`${s.kwh.toFixed(2)} kWh`, 'Energy used']], key = v.join();
    if (!force && key === this.statKey) return;
    this.statKey = key;
    this.tiles.replaceChildren(...v.map(([a, b]) => h('div', {}, h('b', {}, a), h('span', {}, b))));
  }

  // One measure at a time, sorted, one colour. Hover or focus for the rest.
  raceBox() {
    const R = this.race ??= { metric: 'wait', pattern: 'evening', results: {}, running: false, id: 0 };
    const M = { wait: ['Average wait', secs, 'Average wait for a lift, shorter is better'], longest: ['Longest wait', secs, 'The unluckiest passenger, shorter is better'], kwh: ['Energy', (x) => `${x.toFixed(1)} kWh`, 'Energy used in the same hour, shorter is better'] };
    const box = h('div', { class: 'race' }), body = h('tbody'), cap = h('caption');
    const seg = (opts, cur, fn) => { const s = h('div', { class: 'seg' }); for (const [k, t] of opts) s.append(h('button', { 'aria-pressed': String(k === cur), onclick: (e) => { s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fn(k); } }, t)); return s; };
    const rows = {};
    const draw = () => {
      const [, fmt, title] = M[R.metric], got = Object.values(R.results), max = Math.max(1e-6, ...got.map((r) => r[R.metric]));
      cap.textContent = got.length ? title : 'Press start to run one busy hour through all twelve.';
      const order = [...ALGO_ORDER].sort((a, b) => (R.results[a]?.[R.metric] ?? 1e9) - (R.results[b]?.[R.metric] ?? 1e9));
      for (const k of order) {
        const r = R.results[k], w = rows[k];
        w.tr.classList.toggle('wait', !r); w.small.textContent = k === this.app.sim.algoKey ? ' in use' : '';
        w.bar.style.width = r ? `${(r[R.metric] / max) * 100}%` : '0'; w.val.textContent = r ? fmt(r[R.metric]) : ''; body.append(w.tr);
      }
      start.textContent = R.running ? 'Running' : got.length ? 'Run it again' : 'Start the race'; start.disabled = R.running;
    };
    const tip = $('#tip');
    for (const k of ALGO_ORDER) {
      const small = h('small'), bar = h('i'), val = h('span'), show = (x, y) => {
        const r = R.results[k]; if (!r) return;
        const L = (a, b) => h('div', {}, h('b', {}, b), ` ${a}`);
        tip.replaceChildren(h('b', {}, ALGORITHMS[k].name), L('average wait', secs(r.wait)), L('longest wait', secs(r.longest)), L('door to door', secs(r.journey)), L('used', `${r.kwh.toFixed(1)} kWh`), L('passengers moved', String(r.served)));
        tip.style.transform = `translate(${Math.min(innerWidth - 240, x + 16)}px, ${Math.min(innerHeight - 170, y + 12)}px)`; tip.classList.add('on');
      }, hide = () => tip.classList.remove('on');
      const tr = h('tr', { tabindex: 0, onpointermove: (e) => show(e.clientX, e.clientY), onpointerleave: hide, onfocus: (e) => { const q = e.currentTarget.getBoundingClientRect(); show(q.left + 150, q.bottom); }, onblur: hide }, h('th', { scope: 'row' }, ALGORITHMS[k].name, small), h('td', {}, h('div', { class: 'bar' }, h('div', { style: 'flex:1;display:flex;align-items:center;gap:8px;padding-right:58px' }, bar, val))));
      val.style.marginRight = '-58px'; rows[k] = { tr, small, bar, val };
    }
    const start = h('button', { class: 'btn', onclick: () => {
      R.results = {}; R.running = true; const id = ++R.id; draw();
      R.worker?.terminate(); R.worker = new Worker(new URL('../sim/race.worker.js', import.meta.url), { type: 'module' });
      R.worker.onmessage = ({ data }) => { if (data.id !== id) return; if (data.finished) R.running = false; else R.results[data.result.algo] = data.result; R.draw(); };
      R.worker.onerror = () => { R.running = false; R.draw(); };
      R.worker.postMessage({ id, algos: ALGO_ORDER, pattern: R.pattern, seed: 20 + id, seconds: 3600 });
    } });
    R.draw = draw;
    box.append(seg(Object.entries(PATTERNS).map(([k, p]) => [k, p.name]), R.pattern, (k) => { R.pattern = k; }), start,
      h('div', { style: 'height:16px' }), seg(Object.entries(M).map(([k, m]) => [k, m[0]]), R.metric, (k) => { R.metric = k; draw(); }), h('table', { style: 'margin-top:12px' }, cap, body));
    draw();
    return box;
  }

  scenePanel() {
    const { app } = this, S = app.settings;
    const seg = (opts, cur, fn) => h('div', { class: 'seg' }, opts.map(([k, t]) => h('button', { 'aria-pressed': String(k === cur), onclick: () => { fn(k); this.drawPanel(); } }, t)));
    const sw = (label, val, fn) => { const b = h('button', { class: 'sw', role: 'switch', 'aria-checked': String(val), 'aria-label': label, onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v); } }); return h('div', { class: 'rowline' }, h('span', {}, label), b); };
    const slide = (label, val, fn) => h('label', { class: 'rowline' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: val, oninput: (e) => fn(+e.target.value) }));
    this.day = h('input', { type: 'range', class: 'day', min: 0, max: 23.99, step: 0.01, value: app.hour, 'aria-label': 'Time of day', oninput: (e) => app.setHour(+e.target.value) });
    return [h('h2', {}, 'Set the scene'),
      h('h3', {}, 'Time of day'), this.day, sw('Let time pass', S.flow, (v) => app.set('flow', v)),
      h('h3', {}, 'Weather'), seg([['clear', 'Clear'], ['rain', 'Rain'], ['storm', 'Storm']], S.weather, (k) => app.set('weather', k)),
      h('h3', {}, 'How busy'), seg([['auto', 'Follow the clock'], ...Object.entries(PATTERNS).map(([k, p]) => [k, p.name])], S.traffic, (k) => app.set('traffic', k)),
      h('h3', {}, 'Speed'), seg([[1, 'Normal'], [2, 'Double'], [5, 'Five times']], S.speed, (k) => app.set('speed', k)),
      h('h3', {}, 'Sound'), slide('Everything', app.sound.vol.all, (v) => app.volume('all', v)), slide('Lift music', app.sound.vol.music, (v) => app.volume('music', v)), sw('Floor announcements', S.voice, (v) => app.set('voice', v)),
      h('h3', {}, 'Picture quality'), seg([['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], S.quality, (k) => app.set('quality', k))];
  }
  clock(hr) { const t = clockText(hr); if (t !== this.clockWas) { this.clockWas = t; $('#clock').textContent = t; if (this.day && document.activeElement !== this.day) this.day.value = hr; } }
  algo(k) { $('#algoLabel').textContent = algoInfo(k).name; document.body.classList.toggle('hand', k === 'manual'); }
  view(v) { $('#bTower').classList.toggle('on', v === 'tower'); $('#bRide').classList.toggle('on', v === 'lift'); }
  // Keeps the picture and the buttons centred in whatever space is free.
  resize() {
    this.rowH = null;
    const map = $('#map').offsetWidth + 20, wide = innerWidth > 760 && innerHeight > 560, panel = wide && this.open && innerWidth > 1100 ? $('#panel').offsetWidth + 20 : 0;
    this.app.dir.shift = wide ? Math.round((map - panel) / 2) : 0;
    const st = document.documentElement.style; st.setProperty('--mid', `${wide ? Math.round(map / 2) : 0}px`); st.setProperty('--amid', `${this.app.dir.shift}px`);
  }
}
