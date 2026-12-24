// Black, and one brass plate with a bell push. It is in the page itself, so it is there before anything else has come.
// The dial on it is honestly the loading bar: G when nothing is here, T when everything is. Whoever rings early is let in as soon as the lift arrives.
const el = document.querySelector('.plate'), bell = el?.querySelector('.bell'), needle = el?.querySelector('.needle');
let shown = 0, to = 0, v = 0, ready = false, asked = false, last = performance.now(), let_in; const rung = new Promise((r) => { let_in = r; });
const set = (k) => { to = Math.max(to, Math.min(1, k) * 0.97); };
function go() { if (!asked) { asked = true; el.classList.add('rung'); } if (ready && shown > 0.97) { removeEventListener('keydown', key); let_in(); } }
function key(e) { if (e.key === 'Enter' || e.key === ' ') go(); }
if (el) {
  // Files are counted as they land, whoever asked for them.
  const due = new Set([...document.querySelectorAll('link[data-first]')].map((l) => l.href)), all = due.size || 1;
  const seen = (list) => { for (const e of list) due.delete(e.name); set(1 - due.size / all); };
  try { new PerformanceObserver((l) => seen(l.getEntries())).observe({ type: 'resource', buffered: true }); } catch { /* the needle then waits for the end */ }
  bell.addEventListener('click', go); addEventListener('keydown', key);
  (function tick(now) {
    if (!el.isConnected) return; requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    v += ((to - shown) * 60 - v * 9) * dt; shown += v * dt; needle.style.transform = `rotate(${(-66 + Math.min(1.02, shown) * 132).toFixed(2)}deg)`;
    if (ready && shown > 0.985) { if (asked) go(); else el.classList.add('ready'); }
  })(last);
}
export function plate() { return { el, rung, set, ready() { ready = true; to = 1; }, remove(after = 1500) { el?.classList.add('away'); setTimeout(() => el?.remove(), after); } }; }
