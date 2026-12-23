import { trial } from './race.js';
self.onmessage = ({ data: { id, rules, pattern, options } }) => {
  for (const rule of rules) self.postMessage({ id, result: trial(rule, pattern, options) });
  self.postMessage({ id, finished: true });
};
