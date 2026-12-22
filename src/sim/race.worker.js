import { runTrial } from './traffic.js';

self.onmessage = ({ data }) => {
  const { algos, pattern, seed, seconds, id } = data;
  for (const algo of algos) self.postMessage({ id, result: runTrial(algo, pattern, seed, seconds) });
  self.postMessage({ id, finished: true });
};
