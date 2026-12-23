"""Would a body get stuck? Checks that every mark is clear of solids and that a 0.24 m body can walk between every mark on a floor."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan, numpy as np
from collections import deque
D = json.load(open(os.path.join(plan.ROOT, 'assets/building/layout.json')))
R, STEP, bad = .24, .05, 0
def dist(s, x, z):
    if s['shape'] == 'cyl': return math.hypot(x - s['x'], z - s['z']) - s['r']
    return math.hypot(max(abs(x - s['x']) - s['w'] / 2, 0), max(abs(z - s['z']) - s['d'] / 2, 0)) if (abs(x - s['x']) > s['w'] / 2 or abs(z - s['z']) > s['d'] / 2) else -1
for f, fl in enumerate(D['floors']):
    S = [s for s in fl['solids'] if s['y0'] < 1.7 and s['y1'] > .05]
    x0, x1 = (plan.LX0, 13.7 if f == 7 else plan.SEX); xs = np.arange(x0, x1, STEP); zs = np.arange(-4.2, 0, STEP)
    free = np.array([[all(dist(s, x, z) > R for s in S) for z in zs] for x in xs])
    cell = lambda x, z: (int(round((x - x0) / STEP)), int(round((z + 4.2) / STEP)))
    start = cell(0, -2.0); seen = np.zeros_like(free); seen[start] = True; q = deque([start])
    while q:
        a, b = q.popleft()
        for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            if 0 <= c < len(xs) and 0 <= d < len(zs) and free[c, d] and not seen[c, d]: seen[c, d] = True; q.append((c, d))
    for m in fl['marks']:
        near = min(((dist(s, m['x'], m['z']), s['id']) for s in S))
        if m['kind'] == 'sit':
            ok = any(seen[c] for c in (cell(m['x'] + dx, m['z'] + dz) for dx in np.arange(-.6, .61, .1) for dz in np.arange(-.6, .61, .1)) if 0 <= c[0] < len(xs) and 0 <= c[1] < len(zs))
        else: ok = near[0] > R and seen[cell(m['x'], m['z'])]
        if not ok: bad += 1; print('floor', f, m['id'], 'blocked, nearest', near)
    for l in plan.LIFTS:
        if not seen[cell(l['x'], -3.75)]: bad += 1; print('floor', f, l['id'], 'gate cannot be reached')
print('marks and gates blocked:', bad)
sys.exit(bad > 0)
