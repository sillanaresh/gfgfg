// How each person moves: which real recordings they walk and wait with, and how they hold themselves on top of that. Degrees.
// posture: stoop (spine), neck (forward), head (chin up), arms (away from the body), elbow (bend), toes (out). `sway` is how restless they are.
const D = { walk: 'walk_neutral', run: 'run_neutral', idle: ['idle_neutral', 'wait_strong'], posture: {}, sway: 1, step: 1, sit: 'sit_c', down: 'sit_down', up: 'sit_up' };
const S = {
  kittu: { idle: ['idle_neutral', 'wait_teen', 'idle_folded', 'wait_bus'], posture: { stoop: 1, neck: 3, head: 6, arms: -2 }, sway: 1.3 },
  apparao: { walk: 'walk_stick', idle: ['idle_stick'], run: 'walk_stick', posture: { stoop: 9, neck: 9, head: 7, arms: 3 }, sway: .6, down: 'sit_down_old', up: 'sit_up_old', sit: 'sit_b', limp: 'R' },
  daruwalla: { walk: 'walk_stiff', idle: ['idle_behind', 'idle_stiff'], posture: { stoop: 2, neck: 6, head: 5 }, sway: .5, down: 'sit_down_old', up: 'sit_up_old', sit: 'sit_b' },
  meher: { walk: 'walk_skip', run: 'run_child', idle: ['wait_teen', 'idle_neutral', 'wait_bus2'], posture: { neck: 2, head: 3 }, sway: 1.8 },
  kulkarni: { walk: 'walk_rushed', idle: ['idle_akimbo', 'idle_neutral', 'wait_bus2'], posture: { stoop: 3, neck: 6 }, sway: 1.1 },
  philomena: { walk: 'walk_proud', idle: ['idle_proud', 'idle_folded'], posture: { stoop: -2, neck: 3, head: 5 }, sway: .7 },
  pandurang: { walk: 'walk_rushed', idle: ['idle_proud'], posture: { neck: -3 }, sway: .5 },
  fonseca: { walk: 'walk_strut', idle: ['idle_pockets', 'wait_strong'], posture: { neck: 3 }, sway: 1 },
  revathi: { walk: 'walk_hips', idle: ['idle_neutral', 'wait_lady', 'idle_folded'], posture: { neck: 3, arms: -3 }, sway: 1.1 }, bride: { walk: 'walk_monk', idle: ['idle_monk'], posture: { neck: 6, head: -6 }, sway: .5 },
  pestonji: { walk: 'walk_old', idle: ['idle_old'], run: 'walk_old', posture: { stoop: 6, neck: 6, head: 10 }, sway: .4, down: 'sit_down_old', up: 'sit_up_old', sit: 'sit_b' },
  clerk: { idle: ['wait_bus', 'idle_neutral', 'idle_folded'], posture: { stoop: 5, neck: 7 } }, officer: { walk: 'walk_back', idle: ['idle_behind', 'idle_stiff'], posture: { neck: 3 } }, nurse: { walk: 'walk_proud', idle: ['idle_folded', 'idle_neutral'], posture: { neck: 3 } },
  student: { walk: 'walk_shoulders', idle: ['wait_teen', 'idle_pockets'], posture: { stoop: 6, neck: 9 }, sway: 1.4 }, collegegirl: { walk: 'walk_hips', idle: ['idle_folded', 'wait_lady', 'idle_neutral'], posture: { neck: 4 } }, porter: { walk: 'walk_heavy', idle: ['idle_heavy', 'idle_akimbo'], posture: { stoop: 5 } }, porter2: { walk: 'walk_neutral', idle: ['wait_strong', 'idle_akimbo'], posture: {} },
  cook: { walk: 'walk_heavy', idle: ['idle_heavy', 'idle_akimbo'], posture: {} }, shopboy: { walk: 'walk_neutral', idle: ['wait_teen', 'wait_bus2'], posture: { neck: 5 }, sway: 1.4 }, aunty: { walk: 'walk_heavy', idle: ['idle_heavy', 'idle_folded'], posture: { arms: 3 } }, guestf: { walk: 'walk_monk', idle: ['wait_lady', 'idle_folded'], posture: {} }, guestm: { walk: 'walk_behind', idle: ['idle_behind', 'wait_strong'], posture: {} },
};
export const styleOf = (who) => ({ ...D, ...(S[who] ?? {}), posture: { stoop: 0, neck: 0, head: 0, arms: 0, elbow: 0, toes: 0, ...(S[who]?.posture ?? {}) } });

/** Who stands in for somebody who has no body of their own yet: the first of these that exists. */
export const INSTEAD = { bride: ['revathi'], daruwalla: ['apparao'], pestonji: ['philomena', 'kulkarni'], philomena: ['kulkarni'], fonseca: ['clerk'], officer: ['fonseca', 'clerk'], guestm: ['officer', 'fonseca'], porter2: ['porter'], cook: ['porter'], pandurang: ['porter'], aunty: ['kulkarni'], guestf: ['revathi', 'kulkarni'], nurse: ['kulkarni'], collegegirl: ['revathi'], meher: ['kittu'], clerk: ['fonseca'], student: ['shopboy', 'kittu'], shopboy: ['student', 'kittu'] };

/** Colours an unknown or repeated person can come in: [skin, top, bottom, hair, extra], multiplied over the paint. */
export const RECOLOUR = [
  [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], [[.92, .9, .88], [1.25, .9, .72], [1.2, 1.1, .95], [1, 1, 1], [.8, .7, .6]], [[1.12, 1.1, 1.08], [.8, 1.05, .85], [1, .9, .8], [1.2, 1.1, 1], [.9, 1, 1.1]], [[.84, .82, .82], [1.35, 1.3, 1.1], [.8, .85, 1.05], [.9, .9, .9], [1.2, .9, .8]],
  [[1.05, 1.02, 1], [.85, .8, 1.15], [1.3, 1.25, 1.1], [1.1, 1, .95], [1, .85, .7]], [[.95, .95, .95], [1.1, .7, .7], [.9, .9, .9], [1, 1, 1], [.7, .8, .9]], [[.9, .88, .86], [.75, .9, 1.05], [1.1, 1.0, .85], [1, 1, 1], [1, 1, .8]],
];
