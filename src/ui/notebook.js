// Appa Rao's notebook. It is the menu, the rule book and the settings, and it is made of paper.
import { ink } from './hand.js';
import { LABELS } from '../layout.js';

const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** What each page looks like in pencil: three shafts, somebody waiting, and the one thing that rule notices. */
export function sketch(key) {
  const X = [34, 74, 114], y = (f) => 128 - f * 15.5, at = { nearest: [1, 3, 6], bus: [2, 6, 4], zones: [2, 4, 6], tiffin: [0, 0, 5], soonest: [5, 2, 6], hand: [0, 3, 6] }[key] ?? [1, 4, 6], w = 4; let d = '', r = '', t = '';
  for (let i = 0; i < 3; i++) { d += ink.line(X[i] - 11, 8, X[i] - 11, 136, 3 + i, 0.8) + ink.line(X[i] + 11, 8, X[i] + 11, 136, 8 + i, 0.8) + ink.box(X[i] - 8, y(at[i]) - 12, 16, 13, 20 + i, 1); } d += ink.line(14, 136, 210, 136, 4);
  const px = 168, py = y(w); d += ink.ring(px, py - 15, 4, 4, 5) + ink.line(px, py - 11, px, py - 3, 6, 0.4) + ink.line(px, py - 3, px - 4, py + 3, 7, 0.4) + ink.line(px, py - 3, px + 4, py + 3, 8, 0.4) + ink.line(140, py + 4, 206, py + 4, 9);
  const go = (i, s) => ink.curve([[X[i] + 10, y(at[i]) - 6], [(X[i] + px) / 2, (y(at[i]) + py) / 2 - 14], [px - 9, py - 10]], s), note = (i, s, dy = 0) => { t += `<text x="${X[i] + 46}" y="${y(at[i]) - 10 + dy}">${s}</text>`; };
  if (key === 'nearest') { d += go(0, 1); r += go(1, 2); d += go(2, 3); note(0, '3', 12); note(1, '1', 8); note(2, '2'); }
  else if (key === 'bus') { r += ink.line(X[0], y(2) - 14, X[0], y(3) - 14, 2) + ink.arrow(X[0], y(3) - 16, -Math.PI / 2, 7, 3) + go(0, 6); d += ink.line(X[1], y(6) + 3, X[1], y(5), 2) + ink.arrow(X[1], y(5) + 2, Math.PI / 2, 7, 3) + ink.line(X[2], y(4) - 14, X[2], y(6) - 6, 5) + ink.arrow(X[2], y(6) - 8, -Math.PI / 2, 7, 3); note(0, 'on the way', 14); }
  else if (key === 'zones') { for (const [i, [a, b]] of [[1, 2], [3, 4], [5, 7]].entries()) r += ink.hatch(X[i] - 10, y(b) - 12, 20, y(a) - y(b) + 14, 5, i + 3); r += go(1, 4); }
  else if (key === 'tiffin') { r += ink.ring(px + 16, py - 22, 9, 8, 4); t += `<text x="${px + 16}" y="${py - 18}">6</text>`; r += go(1, 7); d += go(0, 5); note(1, 'with 2 others', 10); }
  else if (key === 'soonest') { d += go(0, 1) + go(2, 3); r += go(1, 2); note(0, '14'); note(1, '9 + 4 = 13', 10); note(2, '21', -2); }
  else if (key === 'hand') { d += go(0, 1) + go(1, 2) + go(2, 3); r += ink.ring(X[1], y(3) - 5, 16, 14, 4); t += '<text x="132" y="112">?</text>'; }
  else if (key === 'sweep') { r += ink.line(X[1], 130, X[1], 12, 3) + ink.arrow(X[1], 11, -Math.PI / 2, 8, 1) + ink.arrow(X[1], 131, Math.PI / 2, 8, 2); }
  else if (key === 'turns') { r += ink.curve([[34, 16], [54, 4], [74, 16]], 2) + ink.curve([[74, 16], [94, 4], [114, 16]], 3); t += '<text x="34" y="30">1</text><text x="74" y="30">2</text><text x="114" y="30">3</text>'; }
  else if (key === 'dice') { r += ink.box(150, 84, 24, 24, 4, 1) + ink.ring(157, 91, 1.6, 1.6, 2) + ink.ring(167, 101, 1.6, 1.6, 3) + ink.ring(162, 96, 1.6, 1.6, 4); }
  else if (key === 'important') { r += ink.poly([[24, 40], [24, 28], [29, 34], [34, 26], [39, 34], [44, 28], [44, 40]], 4); }
  else if (key === 'furthest') { r += go(0, 4); d += go(1, 2); note(0, '3', 14); }
  else if (key === 'save') { t += '<text x="150" y="104">zzz</text>'; d += ink.ring(74, 60, 12, 12, 3); }
  else if (key === 'guess') { r += ink.ring(162, 96, 15, 15, 4) + ink.line(162, 96, 162, 86, 2, 0.3) + ink.line(162, 96, 169, 99, 3, 0.3); }
  return `<svg class="sketch" viewBox="0 0 220 142" aria-hidden="true"><path d="${d}"/><path class="red" d="${r}"/>${t}</svg>`;
}

export class Notebook {
  constructor(ctx, root) {
    this.ctx = ctx; this.open = false; this.tab = 'week'; this.rule = 'nearest'; this.desk = new Set(['nearest', 'soonest']); this.pattern = 'school'; this.results = null;
    this.el = el('<div class="book-wrap" hidden><div class="shade"></div><section class="book" role="dialog" aria-modal="true" aria-label="Appa Rao\'s notebook"><div class="tabs" role="tablist"></div><div class="leaf left"></div><div class="leaf right"></div><button type="button" class="shut" aria-label="Close the notebook">close</button></section></div>'); root.append(this.el);
    this.el.querySelector('.shade').addEventListener('click', () => this.toggle(false)); this.el.querySelector('.shut').addEventListener('click', () => this.toggle(false));
    this.L = this.el.querySelector('.left'); this.R = this.el.querySelector('.right'); this.tabs = this.el.querySelector('.tabs');
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.do(b.dataset.do, b.dataset.v, b); }); this.el.addEventListener('input', (e) => { const i = e.target.closest('[data-set]'); if (i) this.set(i.dataset.set, i.value); });
  }
  toggle(on = !this.open) {
    if (on === this.open && !this.single) return; if (this.single && !on) return; this.single = null; this.open = on; this.el.classList.remove('one'); this.ctx.clock.paused = on;
    if (on) { this.el.hidden = false; this.draw(); requestAnimationFrame(() => this.el.classList.add('on')); this.ctx.bus.emit('page', { key: this.tab }); this.el.querySelector('.tabs button')?.focus({ preventScroll: true }); }
    else { this.el.classList.remove('on'); setTimeout(() => { if (!this.open) this.el.hidden = true; }, 420); }
  }
  /** One page held up before a shift: tomorrow's rule. Resolves when it is put down. */
  page(key, { day = '', button = 'Go down', extra = '' } = {}) {
    const r = this.ctx.lifts.rules[key]; this.open = true; this.single = key; this.el.classList.add('one'); this.el.hidden = false; this.tabs.innerHTML = ''; this.L.innerHTML = ''; this.ctx.bus.emit('page', { key });
    this.R.innerHTML = `<p class="day">${esc(day)}</p><h2>${esc(r.name)}</h2>${sketch(key)}<blockquote>${esc(r.page)}</blockquote><p class="small">${esc(r.explain)}</p>${extra ? `<p class="small task">${esc(extra)}</p>` : ''}<button type="button" class="pencil-btn big" data-do="down">${esc(button)}</button>`;
    requestAnimationFrame(() => this.el.classList.add('on')); setTimeout(() => this.R.querySelector('.big')?.focus({ preventScroll: true }), 60); return new Promise((res) => { this.put = () => { this.put = null; this.single = null; this.open = false; this.el.classList.remove('on'); setTimeout(() => { if (!this.open) { this.el.hidden = true; this.el.classList.remove('one'); } }, 420); res(); }; });
  }
  /** Sunday: all six pages on the desk, choose one. */
  choose(keys, { head = 'Which one?', text = '', button = 'Pin it' } = {}) {
    this.open = true; this.single = 'choose'; this.el.hidden = false; this.tabs.innerHTML = ''; let k = keys.includes(this.rule) ? this.rule : keys[0]; const rules = this.ctx.lifts.rules;
    const draw = () => { this.L.innerHTML = `<p class="day">Sunday</p><h2>${esc(head)}</h2><p class="small">${esc(text)}</p><ul class="index">${keys.map((q) => `<li><button type="button" data-do="hold" data-v="${q}" class="${q === k ? 'on' : ''}">${esc(rules[q].name)}</button></li>`).join('')}</ul>`; this.R.innerHTML = `<h2>${esc(rules[k].name)}</h2>${sketch(k)}<blockquote>${esc(rules[k].page)}</blockquote><button type="button" class="pencil-btn big" data-do="down">${esc(button)}</button>`; };
    draw(); this.held = (q) => { k = q; draw(); this.ctx.bus.emit('page', { key: q }); }; requestAnimationFrame(() => this.el.classList.add('on'));
    return new Promise((res) => { this.put = () => { this.put = null; this.held = null; this.single = null; this.open = false; this.el.classList.remove('on'); setTimeout(() => { if (!this.open) this.el.hidden = true; }, 420); this.rule = k; res(k); }; });
  }
  get allowed() { const s = this.ctx.story.saved ?? {}; return (k) => { const r = this.ctx.lifts.rules[k]; return s.free || (r.crossed ? s.done?.[6] : (s.day ?? 0) >= ['hand', 'nearest', 'bus', 'zones', 'tiffin', 'soonest'].indexOf(k)); }; }
  draw() {
    const T = { week: 'The week', rules: 'Rules', trial: 'The trial', building: 'The building' };
    this.tabs.innerHTML = Object.entries(T).map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === this.tab}" data-do="tab" data-v="${k}">${n}</button>`).join(''); this[this.tab]();
  }
  week() {
    const days = this.ctx.story.days ?? [], s = this.ctx.story.saved ?? { day: 0, done: {} };
    const stub = (d, i) => { const r = s.done?.[i], can = i <= (s.day ?? 0) || r, late = r && d.goal && r.average > d.goal; return `<li><button type="button" class="stub" data-do="day" data-v="${i}" ${can ? '' : 'disabled'}><i>${String(1978 + i * 137).slice(-4)}</i><b>${esc(d.name)}</b><span>${can ? esc(d.rule) : 'not yet'}</span>${r ? `<em>${r.average ? `${Math.round(r.average)} s` : 'done'}</em><u class="${late ? 'late' : ''}">${late ? 'LATE' : 'SEEN'}</u>` : ''}</button></li>`; };
    this.L.innerHTML = `<h2>The week</h2><ol class="stubs">${days.slice(0, 4).map(stub).join('')}</ol>`; this.R.innerHTML = `<p class="day">Bombay, June 1978</p><ol class="stubs">${days.slice(4).map((d, i) => stub(d, i + 4)).join('')}</ol><p class="small">Tear off a day to play it again.</p><button type="button" class="pencil-btn" data-do="free">Leave me alone with the lifts</button>`;
  }
  rules() {
    const { lifts } = this.ctx, ok = this.allowed, r = lifts.rules[this.rule] ?? lifts.rules.nearest, on = lifts.rule === this.rule;
    this.L.innerHTML = `<h2>My rules</h2><p class="small">Most of them are bad.</p><ul class="index">${lifts.ruleOrder.map((k) => `<li><button type="button" data-do="rule" data-v="${k}" class="${k === this.rule ? 'on' : ''} ${lifts.rules[k].crossed ? 'crossed' : ''}" ${ok(k) ? '' : 'disabled'}>${ok(k) ? esc(lifts.rules[k].name) : '. . .'}</button></li>`).join('')}</ul>`;
    this.R.innerHTML = `<h2 class="${r.crossed ? 'crossed' : ''}">${esc(r.name)}</h2>${sketch(this.rule)}<blockquote>${esc(r.page)}</blockquote><p class="small">${esc(r.explain)}</p>${this.ctx.story.mode === 'free' ? `<button type="button" class="pencil-btn" data-do="use" ${on ? 'disabled' : ''}>${on ? 'The lifts follow this one' : 'Make the lifts follow this'}</button>` : ''}`;
  }
  trial() {
    const { lifts } = this.ctx, ok = this.allowed, P = lifts.patterns, keys = lifts.ruleOrder.filter((k) => k !== 'hand' && ok(k)), top = Math.max(1, ...Object.values(this.results ?? {}).map((r) => r.longest));
    this.L.innerHTML = `<h2>The trial</h2><p class="small">Same people, same bells, a different page each time. Put some on the desk.</p><ul class="index two">${keys.map((k) => `<li><button type="button" data-do="desk" data-v="${k}" aria-pressed="${this.desk.has(k)}" class="tick ${this.desk.has(k) ? 'on' : ''} ${lifts.rules[k].crossed ? 'crossed' : ''}">${esc(lifts.rules[k].name)}</button></li>`).join('')}</ul>`;
    const rows = [...this.desk].filter((k) => keys.includes(k)).map((k) => { const r = this.results?.[k]; return `<li><b>${esc(lifts.rules[k].name)}</b>${r ? `<svg viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="${ink.hatch(0, 3, Math.max(6, r.average / top * 296), 18, 5, k.length)}"/><path d="${ink.box(1, 3, Math.max(6, r.average / top * 296), 18, k.length + 2, 1)}"/><path class="red" d="${ink.line(r.longest / top * 296, 0, r.longest / top * 296, 25, 3)}"/></svg><span>${r.average.toFixed(0)} s, worst ${r.longest.toFixed(0)} s</span>` : `<span>${this.running ? 'counting...' : ''}</span>`}</li>`; }).join('');
    this.R.innerHTML = `<div class="kinds">${Object.entries(P).filter(([k]) => k !== 'night').map(([k, p]) => `<button type="button" data-do="kind" data-v="${k}" class="${k === this.pattern ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div><ol class="bars-list">${rows || '<li class="small">Nothing on the desk.</li>'}</ol>${this.results ? '<p class="small">Hatched: the average wait. Red: the unluckiest person.</p>' : ''}<button type="button" class="pencil-btn" data-do="run" ${this.desk.size && !this.running ? '' : 'disabled'}>${this.running ? 'Counting...' : 'Run it'}</button>`;
  }
  building() {
    const { env, stage } = this.ctx, st = this.ctx.story, h = env.hour, s = st.settings ?? {}, row = (k, n, min, max, step, v, show) => `<label class="slide"><span>${n}</span><input type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${show}</output></label>`, hh = (v) => `${Math.floor(v) % 24}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`, free = st.mode === 'free'; this.hh = hh;
    this.L.innerHTML = `<h2>The building</h2>${free ? row('hour', 'The hour', 0, 23.75, 0.25, h, hh(h)) + row('rain', 'Rain', 0, 1, 0.05, env.rain, ['none', 'spitting', 'steady', 'monsoon'][Math.round(env.rain * 3)]) + row('crowd', 'People', 0, 44, 2, s.crowd ?? 24, s.crowd ?? 24) : '<p class="small">The hour and the weather belong to the story until you ask to be left alone with the lifts.</p>'}${row('volume', 'Sound', 0, 1, 0.05, s.volume ?? 0.8, `${Math.round((s.volume ?? 0.8) * 100)}`)}`;
    this.R.innerHTML = `<h2>Pictures</h2><div class="kinds">${['low', 'medium', 'high'].map((q) => `<button type="button" data-do="quality" data-v="${q}" class="${stage.tierName === q ? 'on' : ''}">${{ low: 'Plain', medium: 'Good', high: 'Everything' }[q]}</button>`).join('')}</div>${free ? `<h3>Send for a crowd</h3><div class="kinds">${Object.entries(this.ctx.lifts.patterns).map(([k, p]) => `<button type="button" data-do="crowd" data-v="${k}">${esc(p.name)}</button>`).join('')}</div>` : ''}<button type="button" class="pencil-btn" data-do="${free ? 'story' : 'free'}">${free ? 'Back to the week' : 'Leave me alone with the lifts'}</button><p class="small keys">Drag to look, scroll or pinch to go closer. Tap somebody waiting, then a line. Arrow keys walk Kittu, Enter rings, 1 2 3 choose a lift, N is this notebook.</p>`;
  }
  async do(what, v) {
    const { ctx } = this;
    if (what === 'down') this.put?.(); else if (what === 'hold') this.held?.(v); else if (what === 'tab') { this.tab = v; this.draw(); ctx.bus.emit('page', { key: v }); } else if (what === 'rule') { this.rule = v; this.rules(); ctx.bus.emit('page', { key: v }); }
    else if (what === 'use') { ctx.story.setRule(this.rule); this.rules(); } else if (what === 'desk') { this.desk.has(v) ? this.desk.delete(v) : this.desk.size < 6 && this.desk.add(v); this.trial(); } else if (what === 'kind') { this.pattern = v; this.results = null; this.trial(); }
    else if (what === 'run') { this.running = true; this.results = {}; this.trial(); await ctx.lifts.race({ rules: [...this.desk], pattern: this.pattern, seconds: 120, onResult: (r) => { this.results[r.rule] = r; if (this.tab === 'trial') this.trial(); } }); this.running = false; if (this.tab === 'trial') this.trial(); ctx.bus.emit('stamp', { text: 'TRIED' }); }
    else if (what === 'quality') { ctx.stage.setTier?.(v); this.building(); ctx.story.remember?.({ quality: v }); } else if (what === 'crowd') { this.toggle(false); ctx.story.crowd(v); }
    else if (what === 'day') { this.toggle(false); ctx.story.start(+v); } else if (what === 'free') { this.toggle(false); ctx.story.free(); } else if (what === 'story') { this.tab = 'week'; this.draw(); }
  }
  set(k, v) { v = +v; const st = this.ctx.story; if (k === 'volume') { this.ctx.sound.volume?.(v); st.remember?.({ volume: v }); } else st.environment?.({ [k]: v }); const o = this.el.querySelector(`[data-set="${k}"] + output`); if (o) o.textContent = k === 'hour' ? this.hh(v) : k === 'rain' ? ['none', 'spitting', 'steady', 'monsoon'][Math.round(v * 3)] : k === 'volume' ? Math.round(v * 100) : v; }
}
void LABELS;
