// Black, and one brass plate with a bell push. The dial on it is honestly the loading bar: G when nothing is here, T when everything is.
export function plate(root) {
  const el = document.createElement('div'); el.className = 'plate';
  el.innerHTML = `<button type="button" class="bell" aria-label="Lift. Ring once." disabled><img src="assets/paper/plate-dark.webp" alt=""><img class="lit" src="assets/paper/plate-lit.webp" alt=""><img class="pressed" src="assets/paper/plate-pressed.webp" alt=""><svg viewBox="0 0 252 376" aria-hidden="true"><g class="needle"><path class="shade" d="M124.4 150L126.6 80L129.4 150Z"/><path d="M123.6 149L125.4 74L127.6 149Z"/><circle cx="125.6" cy="149" r="6"/></g></svg></button>`;
  root.append(el); const needle = el.querySelector('.needle'), bell = el.querySelector('.bell'); let shown = 0, to = 0, v = 0, ready = false, last = performance.now();
  (function tick(now) {
    if (!el.isConnected) return; requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    v += ((to - shown) * 60 - v * 9) * dt; shown += v * dt; needle.style.transform = `rotate(${(-66 + Math.min(1.02, shown) * 132).toFixed(2)}deg)`;
    if (ready && shown > 0.985 && bell.disabled && !el.classList.contains('rung')) { bell.disabled = false; el.classList.add('ready'); }
  })(last);
  const rung = new Promise((res) => {
    const go = () => { if (bell.disabled) return; bell.disabled = true; el.classList.add('rung'); removeEventListener('keydown', key); res(); }, key = (e) => { if (e.key === 'Enter' || e.key === ' ') go(); };
    bell.addEventListener('click', go); addEventListener('keydown', key);
  });
  return { el, rung, set(k) { to = Math.max(to, k * 0.97); }, ready() { ready = true; to = 1; }, remove(after = 1500) { el.classList.add('away'); setTimeout(() => el.remove(), after); } };
}
