// Dispatch strategies. Each one answers a single question:
// "someone pressed a button, which lift should go?"
// `assign` returns a car index. Everything else is optional.
import { FLOORS, LOBBY } from '../config.js';

const lowest = (cars, score) => {
  let best = cars[0], bs = Infinity;
  for (const c of cars) { const s = score(c); if (s < bs) { bs = s; best = c; } }
  return best.i;
};
const usable = (sim) => sim.cars;

export const ALGORITHMS = {
  nearest: {
    name: 'Nearest car',
    short: 'Closest lift already heading your way',
    how: 'Scores each lift by distance. A lift moving towards you scores well, a lift moving away scores badly. This is the classic rule used in small buildings.',
    assign: (sim, call) => lowest(usable(sim), (c) => {
      const d = Math.abs(c.pos - call.floor);
      if (c.dir === 0) return d;
      const towards = (call.floor - c.pos) * c.dir >= -0.05;
      if (towards && call.dir === c.dir) return d - 1;
      if (towards) return d + 1;
      return FLOORS + d;
    }),
  },
  eta: {
    name: 'Shortest arrival time',
    short: 'Predicts every lift and picks the soonest',
    how: 'Plays each lift forward in its head, counting every stop, door and passenger, then sends whichever will truly reach you first. It keeps changing its mind as things move.',
    reassign: true,
    assign: (sim, call) => lowest(usable(sim), (c) => sim.eta(c, call) + sim.committed(c) * 0.9),
  },
  look: {
    name: 'LOOK',
    short: 'Sweeps up and down, turning at the last call',
    how: 'Lifts sweep in one direction and collect everyone on the way, turning round as soon as nobody is left ahead. Hard disks borrowed this idea.',
    reassign: true,
    assign: (sim, call) => lowest(usable(sim), (c) => sim.sweep(c, call, false)),
  },
  scan: {
    name: 'SCAN',
    short: 'Always runs to the very top and bottom',
    how: 'Like LOOK, but a lift never turns early. It rides all the way to floor 20 or floor 1 before coming back. Fair, predictable, and wasteful.',
    reassign: true,
    fullSweep: true,
    assign: (sim, call) => lowest(usable(sim), (c) => sim.sweep(c, call, true)),
  },
  destination: {
    name: 'Destination dispatch',
    short: 'Pick your floor first, then share a ride',
    how: 'You choose your floor in the lobby and the system tells you which lift to take. People going to the same place ride together, so each lift makes fewer stops.',
    destination: true,
    assign: (sim, call) => lowest(usable(sim), (c) => {
      const stops = sim.plannedStops(c);
      // Tuned against all five traffic patterns.
      const extra = stops.has(call.dest) ? 0 : 4;
      const load = sim.committed(c) >= 7 ? 45 : sim.committed(c) * 0.6;
      return sim.eta(c, call) + extra + (stops.has(call.floor) ? 0 : 3) + load;
    }),
  },
  priority: {
    name: 'VIP first',
    short: 'Lift A is held back for VIP guests',
    how: 'Lift A only answers calls from guests in gold. Everyone else shares the other three. Wonderful if you are a VIP.',
    reassign: true,
    vip: true,
    assign: (sim, call) => (call.vip
      ? lowest(usable(sim), (c) => sim.eta(c, call) - (c.i === 0 ? 14 : 0))
      : lowest(sim.cars.slice(1), (c) => sim.eta(c, call))),
  },
  energy: {
    name: 'Energy saver',
    short: 'Fewest metres travelled, fewest lifts awake',
    how: 'Prefers a lift that is already moving past you, and lets sleeping lifts sleep. The bill goes down. The queue goes up.',
    assign: (sim, call) => lowest(usable(sim), (c) => {
      const idle = c.dir === 0 && c.state === 'idle';
      const extra = idle ? Math.abs(c.pos - call.floor) + 9 : Math.max(0, sim.sweep(c, call, false) - sim.sweepEnd(c));
      return extra + (sim.committed(c) >= 7 ? 60 : 0);
    }),
  },
  zoned: {
    name: 'Zones',
    short: 'Each lift looks after its own floors',
    how: 'Splits the tower into four bands. Every lift waits in the middle of its own band and answers calls from there.',
    assign: (sim, call) => {
      const home = Math.min(3, Math.floor(((call.floor - 1) / FLOORS) * 4));
      return lowest(usable(sim), (c) => (c.i === home ? 0 : 26) + sim.eta(c, call) * 0.6 + (sim.committed(c) >= 7 ? 40 : 0));
    },
    park: (sim, car) => [3, 8, 13, 18][car.i],
  },
  predictive: {
    name: 'Crystal ball',
    short: 'Learns where people appear and waits there',
    how: 'Remembers which floors have been busy lately. Empty lifts drift there before anybody presses a button, so the doors are often already close by.',
    reassign: true,
    learn: true,
    assign: (sim, call) => lowest(usable(sim), (c) => sim.eta(c, call) + sim.committed(c) * 0.9),
    park: (sim, car) => {
      const claimed = new Set(sim.cars.filter((c) => c !== car).map((c) => (c.target ?? Math.round(c.pos))));
      let best = LOBBY, bs = -1;
      for (let f = 1; f <= FLOORS; f++) {
        let w = 0;
        for (let g = 1; g <= FLOORS; g++) w += sim.demand[g] / (1 + Math.abs(f - g) * 1.2);
        for (const k of claimed) w /= 1 + 2.2 / (1 + Math.abs(k - f) * 0.9);
        if (w > bs) { bs = w; best = f; }
      }
      return best;
    },
  },
  roundRobin: {
    name: 'Round robin',
    short: 'Takes turns: A, B, C, D, repeat',
    how: 'Every new call goes to the next lift in line, wherever it happens to be. Perfectly fair to the lifts, less so to you.',
    assign: (sim) => { sim.rr = (sim.rr + 1) % sim.cars.length; return sim.rr; },
  },
  random: {
    name: 'Random',
    short: 'Rolls a dice for every call',
    how: 'No thinking at all. Useful as a yardstick, because a clever algorithm should always beat it.',
    assign: (sim) => Math.floor(sim.rand() * sim.cars.length),
  },
  furthest: {
    name: 'Furthest car',
    short: 'The worst idea, on purpose',
    how: 'Always sends the lift that is furthest away. Try it at rush hour and watch the lobby fill up.',
    assign: (sim, call) => lowest(usable(sim), (c) => -Math.abs(c.pos - call.floor)),
  },
};

// Not a strategy at all: calls stay open until somebody sends a lift by hand.
export const MANUAL = {
  name: 'You decide', manual: true,
  short: 'Send the lifts yourself',
  how: 'Nothing moves until you say so. Tap a square on the building map to send that lift to that floor, and try to beat the algorithms.',
  assign: () => -1,
};

export const ALGO_ORDER = ['eta', 'predictive', 'destination', 'nearest', 'look', 'scan', 'zoned', 'energy', 'priority', 'roundRobin', 'random', 'furthest'];
