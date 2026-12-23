// What each machine weighs and how it is geared. SI units. Everything about how a lift feels comes from here.
import { LIFTS, FLOOR_Y, FLOORS, HEAD_Y } from '../../layout.js';

export const G = 9.81;
export const STEP = 1 / 60;
export const SUB = 4;                 // physics runs at 240 Hz so stiff ropes stay calm
export const BALANCE = 0.45;          // counterweight = car + this much of the rated load
export const SHEAVE_Y = HEAD_Y + 1.05; // axle of the big wheel, in the machine room
export const RISE = FLOOR_Y[FLOORS - 1] - FLOOR_Y[0];

// speed, accel, jerk: what the controller asks for. EA: stretch of all the hoist ropes together. spring: the rubber the car stands on.
// zeta: how fast a bob dies. tame: how much of the ropes' stretch the controller knows about (the rest is felt).
// jolt: how wrong the motor's first guess at the load is when the brake lifts. creep: last few centimetres.
const NUMBERS = {
  rani: {
    built: 1937, car: 1240, rated: 620, sheave: 760, sheaveR: 0.46, speed: 1.2, accel: 0.52, jerk: 0.5, creep: 0.09, creepLen: 0.03,
    EA: 2e7, spring: 1.6e6, zeta: 0.3, tame: 1, jolt: 0.05, power: 5200, force: 7800, brakeLift: 0.5, brakeSet: 0.3, drag: 34,
    gate: { mass: 46, push: 74, drag: 40, lag: 0.28 }, rattle: 0.35,
  },
  moti: {
    built: 1952, car: 860, rated: 440, sheave: 460, sheaveR: 0.38, speed: 1.55, accel: 0.78, jerk: 0.95, creep: 0.12, creepLen: 0.03,
    EA: 1.3e7, spring: 8.5e5, zeta: 0.17, tame: 0.85, jolt: 0.16, power: 4600, force: 6200, brakeLift: 0.36, brakeSet: 0.22, drag: 26,
    gate: { mass: 30, push: 62, drag: 28, lag: 0.2 }, rattle: 0.6,
  },
  bijli: {
    built: 1969, car: 520, rated: 290, sheave: 240, sheaveR: 0.3, speed: 2.1, accel: 1.05, jerk: 1.7, creep: 0.16, creepLen: 0.02,
    EA: 5.6e6, spring: 3.9e5, zeta: 0.075, tame: 0.45, jolt: 0.38, power: 4400, force: 4700, brakeLift: 0.22, brakeSet: 0.12, drag: 18,
    gate: { mass: 19, push: 54, drag: 17, lag: 0.13 }, rattle: 1,
  },
};

export const SPEC = LIFTS.map((L, i) => {
  const n = NUMBERS[L.id];
  return { ...n, ...L, i, travel: L.gateW * 0.86, cw: n.car + BALANCE * n.rated, cwH: { rani: 2.1, moti: 1.8, bijli: 1.5 }[L.id] };
});

/** Rope between the sheave and the car, and between the sheave and the counterweight, for a car at height y. */
export const carRope = (sp, y) => Math.max(1.2, SHEAVE_Y - y - sp.cab.h - 0.45);
export const cwBottom = (sp, y) => SHEAVE_Y - 1.75 - sp.cwH - (y - FLOOR_Y[0]);
export const cwRope = (sp, y) => Math.max(0.9, SHEAVE_Y - cwBottom(sp, y) - sp.cwH);
export const stiffness = (sp, len) => 1 / (len / sp.EA + 1 / sp.spring);

/** A loaded motor accelerates more gently and tops out lower, as a real one does. */
export function pace(sp, kg, dir, limp = 1) {
  const pull = Math.abs((sp.car + kg - sp.cw) * G), mass = sp.car + kg + sp.cw + sp.sheave;
  const spare = Math.max(0.12, (sp.force * 0.92 - pull) / mass);
  const uphill = (sp.car + kg - sp.cw) * dir > 0 ? pull : 0;
  return {
    v: Math.min(sp.speed, uphill > 1 ? sp.power / uphill : sp.speed) * limp,
    a: Math.min(sp.accel, spare) * (0.4 + 0.6 * limp), j: sp.jerk * (0.4 + 0.6 * limp), creep: sp.creep, creepLen: sp.creepLen,
  };
}
