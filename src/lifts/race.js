// Runs the trial on the desk without stopping the game: in a worker, or in slices if there is none.
let worker = null, id = 0;
const jobs = new Map();
function start() {
  worker = new Worker(new URL('./sim/race.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; if (data.finished) { jobs.delete(data.id); j.resolve(j.results); } else { j.results[data.result.rule] = data.result; j.onResult?.(data.result); } };
  worker.onerror = (e) => { worker = null; for (const [k, j] of jobs) { jobs.delete(k); inline(j).then(j.resolve, j.reject); } e.preventDefault?.(); };
}
async function inline(j) {
  const { trial } = await import('./sim/race.js');
  for (const rule of j.rules) if (!j.results[rule]) { j.results[rule] = trial(rule, j.pattern, j.options); j.onResult?.(j.results[rule]); await new Promise((r) => setTimeout(r)); }
  return j.results;
}
/** → { [rule]: { served, total, average, longest, median, ride, metres, stops, kwh, waits } }. `onResult` is called as each one finishes. */
export function race({ rules, pattern = 'school', seconds = 90, seed = 1, days = 4, onResult = null }) {
  return new Promise((resolve, reject) => {
    const j = { rules, pattern, options: { seconds, seed, days }, onResult, results: {}, resolve, reject };
    if (typeof Worker === 'undefined') { inline(j).then(resolve, reject); return; }
    if (!worker) start();
    jobs.set(++id, j); worker.postMessage({ id, rules, pattern, options: j.options });
  });
}
