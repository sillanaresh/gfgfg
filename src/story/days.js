// The script. Times, places, words. Kittu is never he or she.
const quote = (r) => Math.max(1, Math.round(r?.longest ?? 48)), count = (n) => { const w = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'], t = { 2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety' }; if (n <= 20) return w[n]; if (n < 100) return t[Math.floor(n / 10)] + (n % 10 ? `-${w[n % 10]}` : ''); if (n < 120) return `a hundred and ${w[n - 100]}`; return `${n}`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1), K = (S) => S.ctx.crowd.player;
/** Kittu at a mark in the lobby, looking at somebody. */
const lobby = (S, who, { x = 0.35, kx = -0.75, z = -1.75, floor = 0 } = {}) => { const a = S.put(who, floor, x, z, -Math.PI / 2 + 0.35), k = S.put('kittu', floor, kx, z, Math.PI / 2 + 0.35 * -1 + 0.25); k.ry = Math.PI / 2 - 0.3; S.eyes(a, k); return [a, k]; };
/** Appa Rao upstairs, on his bed with the knee up, or as near as the furniture allows. */
function bedside(S) {
  const c = S.ctx.crowd, seat = c.mark?.('rao-bed', 7), a = S.put('apparao', 7, seat ? seat.x + 0.5 : -7.6, seat ? seat.z + 0.5 : -2.4, 0.5), k = S.put('kittu', 7, seat ? seat.x + 1.25 : -6.4, seat ? seat.z + 0.75 : -2.0, -1.6); a.carry = null;
  if (seat) S.send(a, [{ sit: 'rao-bed' }]); S.eyes(a, k); return [a, k];
}

/* --- before Monday --------------------------------------------------------- */
export async function opening(S) {
  const { lifts, crowd, rig, bus, stage } = S.ctx; S.hour(5.6, 0.75); S.carsAt(2, 6, 4); lifts.setRule('nearest'); const k = S.put('kittu', 0, -1.15, -0.62, Math.PI);
  k.carry = 'trunk'; rig.shot({ pos: [-2.55, 1.5, 0.9], to: [-2.7, 1.5, -0.2], look: [-2.92, 1.25, -4.2], fov: 38, dur: 13 }); lifts.send(0, 0); await S.wait(0.6); S.fade(0, 4).catch(() => {});
  await S.until(() => lifts.cars[0].floor === 0 && lifts.cars[0].gate > 0.6, 16); await S.wait(0.5); let up = false; crowd.ride(7).then(() => { up = true; }); await S.until(() => k.car === 0, 14); await S.wait(0.8);
  S.slabs.paint(0, 0, 'LIFTMAN'); S.slabs.paint(0, 2, 'Firoza Court', 'Marine Drive'); S.slabs.paint(0, 4, 'Bombay', 'June 1978'); rig.ride(lifts.cars[0], { dur: 1.6 });
  await S.until(() => up || k.car === null && k.floor === 7, 60); await S.wait(0.6); void bus; void stage; await S.fade(1, 0.8); S.slabs.clear();
}

/* --- Monday ---------------------------------------------------------------- */
const monday = {
  name: 'Monday', time: 'ten to six', key: 'hand', goal: 26, seconds: 70, walk: false, hint: 'The bell is ringing. Tap whoever rang, then tap the line of the lift you want.', task: 'Tap the person who rang. Three lines appear. Choose one.', button: 'Go down',
  set(S) { S.hour(5.9, 0.6); S.carsAt(7, 3, 5); },
  async before(S) {
    const [a, k] = bedside(S); await S.wait(0.7); S.two(a, k, { d: 3.0, yaw: 0.15, h: 1.25, aim: 0.95, dur: 14 }); await S.fade(0, 1.2); await S.wait(1.4);
    await S.say('apparao', 'You took Rani. Good. She doesn\'t like strangers.'); S.face(a, { yaw: 0.5, d: 1.35 }); await S.say('apparao', 'Forty-one years I have brought the lift to people. On Tuesday my knee resigned.');
    S.face(k, { yaw: -0.4 }); await S.say('kittu', 'What did the doctor say?'); S.face(a, { yaw: 0.35, d: 1.25 }); await S.say('apparao', 'Six weeks. The society said Sunday.'); S.face(k, { yaw: -0.4, d: 1.4 }); await S.say('kittu', 'What happens on Sunday?');
    S.two(a, k, { d: 2.5, yaw: -0.2, h: 1.2, aim: 0.95 }); await S.say('apparao', 'A machine. It will answer the bell by itself.'); await S.say('apparao', 'But a machine can follow only one rule, and nobody has told it which.'); S.gesture(a, 'offer'); k.carry = 'notebook'; await S.wait(1.1);
    S.face(a, { yaw: 0.5, d: 1.3 }); await S.say('apparao', 'My rules. Most of them are bad. Find out which.'); await S.say('apparao', 'Go down. The bell will ring. Something has to come.');
  },
  stage(S) { S.hour(7.2, 0.45); S.carsAt(0, 3, 6); S.put('kittu', 0, 2.55, -2.9, -0.5); K(S).carry = 'notebook'; },
  crowd: () => [[1, 3, 0, 'man'], [15, 5, 0, 'woman'], [17, 0, 4, 'man'], [28, 2, 0, 'student'], [30, 6, 0, 'doctor'], [31, 0, 5, 'loaded'], [40, 4, 0, 'man'], [41, 1, 6, 'woman'], [42, 5, 2, 'child'], [43, 0, 3, 'woman'], [46, 7, 0, 'man'], [49, 3, 0, 'old'], [52, 0, 6, 'man'], [55, 2, 5, 'woman']].map(([t, from, to, kind]) => ({ t, from, to, kind, kg: 62, cross: kind === 'old' ? 2.2 : kind === 'loaded' ? 1.9 : 1.05, react: 0.5 })),
  async after(S, r) {
    S.hour(9.3, 0.3); const [d, k] = lobby(S, 'daruwalla'); d.carry = 'stopwatch'; S.two(d, k, { d: 3.1, yaw: 0.12 }); await S.fade(0, 0.8); await S.say('daruwalla', 'You are not Appa Rao.'); await S.say('kittu', 'No sir. Grandchild.'); S.face(d, { yaw: 0.35 }); S.gesture(d, 'watch');
    await S.say('daruwalla', 'He averaged twenty-six seconds. I have it in writing.'); if (r) await S.say('daruwalla', r.average <= 26 ? `You averaged ${count(Math.round(r.average))}. I will check the watch.` : `You averaged ${count(Math.round(r.average))}.`);
    await S.cut(() => { S.remove('daruwalla'); const [f, q] = lobby(S, 'fonseca', { x: 0.45 }); f.carry = 'briefcase'; S.two(f, q, { d: 3.0, yaw: -0.15 }); }); const f = S.ctx.crowd.find('fonseca'); await S.wait(0.8); await S.say('fonseca', 'Fonseca, Eastern Lift Automation. Nobody is blaming you.'); S.face(f, { yaw: 0.4, d: 1.45 });
    await S.say('fonseca', 'A person can think about three lifts. This box can think about thirty.'); S.face(k, { yaw: -0.35, d: 1.45 }); await S.say('kittu', 'What does it think?'); S.face(f, { yaw: 0.25, d: 1.25 }); await S.say('fonseca', 'Whatever you tell it. That is the whole trouble.'); await S.wait(0.6);
  },
};

/* --- Tuesday --------------------------------------------------------------- */
const tube = (S, x = 2.45) => { const k = S.put('kittu', 0, x, -2.95, 0.7); S.look(k, null); return k; };
const tuesday = {
  name: 'Tuesday', time: 'ten past seven', key: 'nearest', goal: 26, seconds: 80, crowd: 'school', seed: 5, book: true, task: 'The lifts follow this page now. Watch what it counts, and what it does not. You may still overrule it: tap somebody waiting.', button: 'Try it', hint: 'Each line says how many floors away that lift is. The page takes the smallest number.',
  set(S) { S.hour(7.1, 0.2); S.carsAt(0, 1, 2); },
  async before(S) { const k = tube(S); S.face(k, { yaw: 0.5, d: 2.1, fov: 26 }); await S.fade(0, 1); await S.wait(1.5); await S.say('apparao', 'So. What did you tell it?'); await S.say('kittu', 'The closest one goes.'); S.face(k, { yaw: 0.2, d: 1.5 }); await S.say('apparao', 'Hm.', { dur: 1.6 }); await S.say('apparao', 'Try.', { dur: 1.5 }); },
  stage(S) { S.hour(7.4, 0.15); S.carsAt(0, 1, 2); S.put('kittu', 0, 2.55, -2.9, -0.5); },
  async after(S, r) {
    S.hour(8.2, 0.3); const d = S.put('kulkarni', 6, -1.1, -2.2, 0.9), k = S.put('kittu', 6, 0.0, -1.75, -1.9); d.carry = 'doctorbag'; d.mood = -0.4; S.eyes(d, k); S.two(d, k, { d: 2.9, yaw: 0.1 }); await S.fade(0, 0.8); S.gesture(d, 'watch'); await S.wait(1.0); await S.say('kulkarni', `${cap(count(quote(r)))} seconds.`); S.face(d, { yaw: 0.3, d: 1.35 });
    await S.say('kulkarni', 'An appendix does not know you are new.'); S.send(d, [{ go: { x: 4.6, z: -1.1 } }]); S.face(k, { yaw: 0.35, d: 1.5 }); await S.wait(1.6); await S.cut(() => { S.remove('kulkarni'); const q = tube(S); S.face(q, { yaw: 0.45, d: 1.8 }); }); await S.wait(0.7);
    await S.say('apparao', 'The nearest one was going the other way, no?'); await S.say('apparao', 'You asked where she was. You didn\'t ask where she was going.'); await S.wait(0.5);
  },
};

/* --- Wednesday ------------------------------------------------------------- */
const wednesday = {
  name: 'Wednesday', time: 'half past five', key: 'bus', goal: 26, seconds: 80, crowd: 'evening', seed: 4, book: true, task: 'Look for "on the way" and "after she turns".', button: 'Let her run', hint: 'A lift that is passing you anyway beats a closer one that has to turn round.',
  set(S) { S.hour(17.4, 0.1); S.carsAt(0, 4, 6); },
  async before(S) {
    const m = S.put('meher', 0, -2.75, -5.0, 0); const { lifts, rig } = S.ctx; const k = S.put('kittu', 0, -1.7, -2.6, -2.6); m.carry = 'satchel'; S.eyes(m, k); S.two(m, k, { d: 3.2, yaw: 0.25, h: 1.1, aim: 0.85 }); for (let f = 1; f < 8; f++) lifts.cars[0].lampOn?.add?.(f); await S.fade(0, 1); await S.wait(1.2);
    await S.say('kittu', 'Did you press all of them?'); S.face(m, { yaw: 0.3, d: 1.2 }); await S.say('meher', 'Yes.', { dur: 1.5 }); S.face(k, { yaw: -0.3 }); await S.say('kittu', 'Why?', { dur: 1.5 }); S.face(m, { yaw: 0.15, d: 1.0 }); m.mood = 0.9; await S.say('meher', 'To see everybody.'); await S.wait(0.8); void rig;
  },
  stage(S) { S.hour(17.7, 0.1); S.carsAt(0, 4, 6); S.put('kittu', 0, 2.55, -2.9, -0.5); },
  async after(S) {
    S.hour(18.6, 0.2); const p = S.put('philomena', 2, -0.9, -2.0, 0.7), k = S.put('kittu', 2, 0.25, -1.6, -1.8); p.mood = -0.3; S.eyes(p, k); S.two(p, k, { d: 2.9 }); await S.fade(0, 0.8); await S.say('philomena', 'It passed me. It was going up and I was going down.'); S.gesture(p, 'conduct'); S.face(p, { yaw: 0.3, d: 1.35 }); await S.say('philomena', 'It looked at me, and it passed me.');
    await S.cut(() => { S.remove('philomena'); const q = tube(S); S.face(q, { yaw: 0.45, d: 1.8 }); }); await S.say('apparao', 'Good rule. Nobody is forgotten.'); await S.say('apparao', 'Somebody is always just missed.'); await S.wait(0.5);
  },
};

/* --- Thursday -------------------------------------------------------------- */
const thursday = {
  name: 'Thursday', time: 'four in the afternoon', key: 'zones', goal: 34, seconds: 80, crowd: 'evening', seed: 9, book: true, task: 'Rani has one and two. Moti three and four. Bijli five and up. Nobody else\'s floors, ever.', button: 'Divide them', hint: 'Rani has a piano in her. Watch what happens to floors one and two.',
  set(S) { S.hour(16.1, 0.35); S.carsAt(0, 3, 5); },
  async before(S) {
    const p = S.put('philomena', 0, 0.1, -1.7, -1.2), a = S.put('porter', 0, -1.35, -2.75, 0.9), b = S.put('porter2', 0, -3.6, -2.5, 1.2); a.carry = b.carry = null; const piano = S.prop?.('piano', -2.45, 0, -2.75, 0); S.eyes(p, a); S.look(b, p); S.two(p, a, { d: 3.4, yaw: -0.1, h: 1.35, aim: 1.0 }); await S.fade(0, 0.9); await S.wait(1);
    await S.say('philomena', 'It is only a small piano.'); S.face(a, { yaw: 0.35, d: 1.5 }); S.gesture(a, 'wipe'); await S.say('porter', 'Madam, it is not.'); await S.wait(0.9); piano?.remove();
  },
  stage(S) { S.hour(16.6, 0.4); S.carsAt(0, 3, 5); S.put('kittu', 0, 2.55, -2.9, -0.5); },
  during(S) { const { lifts } = S.ctx; lifts.limp(0, 0.45); lifts.send(0, 2); let free = null; S.until(() => lifts.cars[0].floor === 2 && lifts.cars[0].gate > 0.6, 60).then(async () => { free = lifts.hold(0, 'piano'); await S.wait(22); free?.(); }).catch(() => free?.()); },
  async after(S) {
    S.hour(17.8, 0.3); const p = S.put('pestonji', 1, -0.75, -2.1, 0.8), k = S.put('kittu', 1, 0.35, -1.7, -1.8); p.mood = -0.35; S.eyes(p, k); S.two(p, k, { d: 2.9, h: 1.25, aim: 1.05 }); await S.fade(0, 0.8); await S.say('pestonji', 'That one is doing nothing.'); S.gesture(p, 'point'); await S.say('pestonji', 'I can see it doing nothing.'); S.face(k, { yaw: 0.3 }); await S.say('kittu', 'Those are not its floors, ma\'am.'); S.face(p, { yaw: 0.25, d: 1.2 }); await S.wait(0.7); await S.say('pestonji', 'Does it know that I am eighty?'); await S.wait(0.8);
  },
};

/* --- Friday ---------------------------------------------------------------- */
const friday = {
  name: 'Friday', time: 'half past twelve', key: 'tiffin', goal: 30, seconds: 80, crowd: 'lunch', seed: 6, book: true, task: 'Now the bell asks where you are going. Watch the numbers over their heads.', button: 'Ask them', hint: 'People for the same floor are put in the same lift. Fewer stops for everybody.',
  set(S) { S.hour(12.4, 0.05); S.carsAt(0, 0, 0); },
  async before(S) {
    const [p, k] = lobby(S, 'pandurang', { x: 0.4 }); p.carry = 'tiffins'; S.two(p, k, { d: 3.4, h: 1.5, aim: 1.3 }); await S.fade(0, 0.9); await S.wait(0.8); await S.say('pandurang', 'You let them all get in, and then you ask where they are going?'); S.face(k, { yaw: -0.35 }); await S.say('kittu', 'That is how lifts work.'); S.face(p, { yaw: 0.35, d: 1.5 }); S.gesture(p, 'offer');
    await S.say('pandurang', 'Every box says its floor before it leaves the kitchen.'); await S.say('pandurang', 'Two hundred thousand boxes. I have never opened one to find out.'); await S.wait(0.6);
  },
  stage(S) { S.hour(12.9, 0.05); S.carsAt(0, 0, 3); S.put('kittu', 0, 2.55, -2.9, -0.5); },
  async after(S) { S.hour(14.2, 0.15); const [p, k] = lobby(S, 'pandurang', { x: 0.4 }); p.carry = 'tiffins'; p.mood = 0.6; void k; S.face(p, { yaw: 0.35, d: 1.6 }); await S.fade(0, 0.8); await S.say('pandurang', 'See. Same boxes. Less climbing.'); await S.cut(() => { S.remove('pandurang'); const q = tube(S); S.face(q, { yaw: 0.45, d: 1.8 }); }); await S.say('apparao', 'Very clever.'); await S.say('apparao', 'At night, when there is one person and one bell, it still wants to know everything.'); await S.wait(0.5); },
};

/* --- Saturday -------------------------------------------------------------- */
const saturday = {
  name: 'Saturday', time: 'ten to three in the morning', key: 'soonest', result: null, button: 'Tonight', task: 'One bell. Three sums. Choose the smallest, not the nearest.',
  set(S) { S.hour(2.8, 1); S.carsAt(4, 0, 7); },
  async before(S) {
    const { city } = S.ctx; const d = S.put('daruwalla', 5, 2.4, -3.35, 2.6); d.carry = null; d.mood = -0.8; S.shot({ pos: [-1.6, 6.5 + S.FLOOR_Y[5] - 5.6, 6.5], to: [-0.4, S.FLOOR_Y[5] + 1.5, 3.6], look: [1.6, S.FLOOR_Y[5] + 1.0, -3], fov: 30, dur: 9 }); await S.fade(0, 1.4); city?.lightning?.(); await S.wait(2.2); S.ctx.bus.emit('bell', { floor: 5, i: 2, dir: -1 }); await S.wait(1.8); S.face(d, { yaw: 0.8, d: 1.6, dur: 6 }); await S.say('daruwalla', 'It is only the stairs. I will stand here for a minute.'); await S.wait(0.5);
  },
  async after(S) {
    // The doctor is one floor above him. A taxi has to be waiting on G. What you choose here is what happens.
    const { lifts, ui, crowd, rig } = S.ctx; S.hour(2.9, 1); S.carsAt(4, 0, 7); lifts.setRule('hand'); lifts.cars[0].stops?.clear?.(); const d = S.put('daruwalla', 5, 2.4, -3.35, 2.6), k = S.put('kittu', 6, 0.6, -1.7, -1.4), q = S.put('kulkarni', 6, -0.75, -2.3, 0.6); d.mood = -0.8; q.carry = 'doctorbag'; S.eyes(q, k); lifts.limp(0, 0.6);
    S.two(q, k, { d: 3.6, yaw: 0, h: 1.4, fov: 34, dur: 30, drift: 0.05 }); await S.fade(0, 0.7); const call = lifts.ring(6, -1, { who: q, to: 5, at: 1 }); await S.wait(0.6); await S.say('kulkarni', 'Which one?', { dur: 1.4 }); ui.lines.on = true; const costs = lifts.rules.soonest.look(lifts.bank, call), best = [...costs].sort((a, b) => a.value - b.value)[0].i; const c = ui.lines.offer(call, costs); ui.say('Every second is written on the line. Tap one.', 12);
    S.live = c; await S.until(() => c.car !== null, 16); if (c.car === null) ui.lines.take(best); ui.say(null); const i = c.car ?? best, t0 = S.ctx.clock.t; rig.shot({ pos: [-0.3, S.FLOOR_Y[6] + 1.5, 1.4], to: [-0.3, S.FLOOR_Y[6] + 1.45, 0.7], look: [(lifts.cars[i].x - 0.75) / 2, S.FLOOR_Y[6] + 1.2, -3.4], fov: 36, dur: 14 });
    if (i !== best) { await S.say('kittu', 'That one.', { dur: 1.3 }); await S.wait(1.2); await S.say('kulkarni', 'No. I will take the stairs.', { dur: 1.7 }); S.send(q, [{ stairs: 5 }]); S.gone = true; } else { await S.say('kittu', 'Not that one. That one.', { dur: 1.9 }); }
    await S.until(() => (i === best ? lifts.cars[i].floor === 6 && lifts.cars[i].gate > 0.7 : q.floor === 5), 45); const secs = Math.max(3, Math.round(S.ctx.clock.t - t0)); saturday.result = { average: secs, longest: secs }; if (i === best) { const f = lifts.hold(i, q); S.send(q, [{ lift: 5 }]); await S.wait(2.6); f?.(); }
    await S.fade(1, 0.9); lifts.cancel(call); ui.lines.clear(); S.remove('daruwalla', 'kulkarni'); lifts.limp(0, 1); lifts.setRule('soonest'); await S.wait(0.5); S.hour(6.1, 0.2); const [a, b] = lobby(S, 'daruwalla'); a.mood = 0.1; S.two(a, b, { d: 3.2, yaw: 0.1 }); await S.fade(0, 1.6); await S.wait(1); await S.say('daruwalla', 'How long did it take?'); S.face(b, { yaw: -0.3 }); await S.say('kittu', 'I didn\'t count, sir.'); S.face(a, { yaw: 0.3, d: 1.35 }); await S.say('daruwalla', 'I did.', { dur: 1.6, after: 0.9 }); await S.say('daruwalla', `${cap(count(secs))} seconds.`); await S.wait(1); void crowd;
  },
};

/* --- Sunday ---------------------------------------------------------------- */
const SIX = ['nearest', 'bus', 'zones', 'tiffin', 'soonest', 'hand'];
export const sundayLine = (key, crossed) => (crossed ? 'I see you have a sense of humour.' : { nearest: 'The sixth floor has written a letter.', bus: 'Nobody complained. Nobody was pleased.', zones: 'The lifts were very tidy.', tiffin: 'I was asked where I was going. In my own building.', soonest: 'I have no remarks.', hand: 'You cannot stand there for forty-one years.' }[key]);
const sunday = {
  name: 'Sunday', time: 'the wedding', key: 'soonest', goal: 40, seconds: 90, crowd: 'wedding', seed: 3, book: true, pick: SIX, hint: 'Everybody is going to the terrace. The notebook is open: you can change the page while it runs.',
  set(S) { S.hour(18.9, 0); S.carsAt(0, 0, 0); },
  async before(S) { const [r, k] = lobby(S, 'bride', { x: 0.35 }); r.mood = 0.4; S.two(r, k, { d: 3.1, yaw: 0.1 }); await S.fade(0, 1); await S.wait(0.8); await S.say('revathi', 'My whole family is in your lobby.', { body: r }); S.face(k, { yaw: -0.3 }); await S.say('kittu', 'Yes.', { dur: 1.4 }); S.face(r, { yaw: 0.3, d: 1.35 }); await S.say('revathi', 'They are not patient people.', { body: r }); r.mood = 1; S.gesture(r, 'laugh'); await S.wait(1.4); },
  stage(S) { S.hour(19.4, 0); S.carsAt(0, 0, 0); S.put('kittu', 0, 2.55, -2.9, -0.5); },
  async after(S, r) {
    const { ui, lifts, story, bus } = S.ctx; S.hour(22.6, 0); const [d, k] = lobby(S, 'daruwalla'); d.carry = 'stopwatch'; S.two(d, k, { d: 3.1 }); await S.fade(0, 1); S.gesture(d, 'watch'); await S.wait(1.4); if (r) await S.say('daruwalla', `${cap(count(Math.round(r.average)))} seconds. Longest, ${count(Math.round(r.longest))}.`); S.face(d, { yaw: 0.3, d: 1.35 });
    await S.say('daruwalla', sundayLine(sunday.key, lifts.rules[sunday.key].crossed)); if (sunday.key === 'hand') { await S.wait(0.7); await S.say('daruwalla', 'Can you?'); } if (sunday.key === 'soonest') d.mood = 0.5; await S.wait(0.6);
    await S.cut(() => { S.remove('daruwalla'); const [f] = lobby(S, 'fonseca', { x: 0.45 }); f.carry = 'briefcase'; S.two(f, K(S), { d: 3.0, yaw: -0.1 }); }); await S.wait(0.6); await S.say('fonseca', 'So. Which one do I put in the box?');
    ui.bars(false); ui.buttons({}); const keys = SIX.filter((q) => q !== 'hand'), kept = await ui.book.choose(keys, { head: 'For good', text: 'This is the one the machine will follow after you go home.', button: 'Put it in the box' }); ui.bars(true); story.saved.machine = kept; sunday.kept = kept; lifts.setRule(kept); bus.emit('stamp', { text: 'IN USE' }); const f = S.ctx.crowd.find('fonseca'); if (f) S.face(f, { yaw: 0.35, d: 1.5 }); await S.say('fonseca', `${lifts.rules[kept].name}. All right.`, { dur: 2 }); await S.wait(1);
  },
};

/* --- the last scene -------------------------------------------------------- */
export async function ending(S) {
  const { lifts, crowd, rig, ui, city } = S.ctx, rule = S.ctx.story.saved.machine ?? 'soonest'; lifts.setRule(rule); S.hour(6.3, 0.35); S.carsAt(1, 3, 5); const a = S.put('apparao', 7, -1.55, -2.15, 0.9), k = S.put('kittu', 7, -0.45, -1.7, -1.8); a.carry = 'stick'; S.eyes(a, k); S.two(a, k, { d: 3.2, yaw: 0.05, dur: 14 }); await S.fade(0, 1.6); await S.wait(1.4);
  await S.say('kittu', 'Ring the bell.'); S.face(a, { yaw: 0.35, d: 1.45 }); await S.say('apparao', 'For whom?'); S.face(k, { yaw: -0.2, d: 1.4 }); await S.say('kittu', 'For you.', { dur: 1.7, after: 0.6 }); S.look(a, null); S.face(a, { yaw: 0.6, d: 1.6, dur: 5 }); await S.wait(3);
  rig.shot({ pos: [0.6, S.FLOOR_Y[7] + 1.55, 2.6], to: [0.1, S.FLOOR_Y[7] + 1.5, 1.7], look: [-1.2, S.FLOOR_Y[7] + 1.2, -4], fov: 36, dur: 26 }); ui.lines.on = true; let down = false; crowd.tell(a, [{ lift: 0 }]).then(() => { down = true; }, () => { down = true; });
  const L = lifts, names = [['LIFTMAN', ''], ['Firoza Court', 'does not exist'], ['but the rules do', ''], ['Every lift you take', 'is following one'], ['Somebody', 'told it which'], ['For everyone', 'who ever brought the lift'], ['Thank you', 'for riding']]; await S.until(() => a.car !== null, 60); for (let i = 0; i < 3; i++) for (let f = 0; f < 7; f++) S.slabs.paint(i, 6 - f, ...names[f]);
  await S.wait(1); const c = L.cars[a.car ?? 0]; rig.ride(c, { dur: 1.8 }); await S.say('apparao', 'Forty-one years.', { dur: 2.2, after: 0.6 }); await S.say('apparao', 'So this is what it looks like from this side.', { dur: 3.4 }); S.hour(6.6, 0.12); await S.until(() => down || (a.car === null && a.floor === 0), 90); S.hour(6.9, 0); void city;
  await S.wait(0.4); rig.shot({ pos: [-0.4, 1.6, -3.6], to: [-0.4, 1.9, 0.4], look: [-0.3, 1.55, 6], lookTo: [-0.3, 2.0, 40], fov: 46, dur: 11 }); await S.wait(9); await S.fade(1, 2.2);
}
export const DAYS = [monday, tuesday, wednesday, thursday, friday, saturday, sunday];
