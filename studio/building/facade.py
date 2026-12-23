"""The street wall: its own mesh, hidden in the section but always casting its shadow."""
import math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, plan as B, palette as C
from kit import on, mixc
from shell import casement, arc
A, G = 'facade', 'facade'; Z0, Z1 = .012, .25; CR, TQ, TQ2 = '#e4d8bc', '#4f9c95', '#3f8a84'

def ledge(k, x0, x1, y, out=.55, th=.07, tint=CR, r=None):
    """An eyebrow over a window: thin slab, rounded ends, a drip groove, a stain line where the rain runs off."""
    r = min(r or out * .8, out); z = Z1 - .01; n = 7
    pl = [(x0, z)] + arc(x0 + r, z + out - r, r, math.pi, math.pi / 2, n) + arc(x1 - r, z + out - r, r, math.pi / 2, 0, n) + [(x1, z)]
    k.pillar(pl[::-1], y, y + th, [(-9, 99, 'stucco', tint)]); k.fan([(a, y + th, b) for a, b in pl], 'stucco', '#cfc4a8', (0, 1, 0)); k.fan([(a, y, b) for a, b in pl], 'stucco', '#d8ceb4', (0, -1, 0))

def build(k):
    k.into(A, G); k.at(); top = B.FLOOR_Y[7]
    for f in range(8):
        y, h = B.FLOOR_Y[f], B.clear(f); r = B.rise(f); wins = B.front(f); x1 = B.OX1 if f < 7 else B.EX0; k.at(0, y, 0); low = -.62 if f == 0 else -.3
        holes = [(a, b, s, t) for a, b, s, t in wins]; w = lambda s, t: [(-9, 0, 'stucco', TQ), (0, .06, 'stucco', '#d9ceb2'), (.06, h - .02, 'stucco', CR), (h - .02, 99, 'stucco', TQ)]
        bn = w(0, 0) if f else [(-9, .55, 'stone', '#77756d'), (.55, 1e2, 'stucco', CR)]
        k.wall('+z', Z1, B.OX0, x1, low, r - B.SLAB, bn, holes, density=.4)
        for (a, b), col in (((B.WX0, B.WX1), C.ROOM[(f, 'west')][2]), ((B.LX0, B.SEX), C.LAND[f]['up'])) + ((((B.EX0, B.EX1), C.ROOM[(f, 'east')][2]),) if f < 7 else ()):
            bb = [(-9, 99, 'wall', col)] if a != B.LX0 else [(-9, 1.35, 'oilpaint', C.LAND[f]['dado']), (1.35, 1.385, 'oilpaint', C.LAND[f]['line']), (1.385, 99, 'wall', col)]
            k.wall('-z', Z0, a, b, 0, h, bb, [q for q in holes if q[0] > a - .1 and q[1] < b + .1], density=.5)
        for i, (a, b, s, t) in enumerate(wins):
            if s == 0: continue
            n = max(2, round((b - a) / .6)); o = {0: (), 1: (1,), 2: (0, n - 1), 3: (0,)}[(i * 5 + f * 3) % 4] if f != 0 else ()
            casement(k, '-z', Z0, a, b, s, t, '#e6dcc6' if (f + i) % 4 else '#5f8f86', cols=n, open_=o, wallt=Z1 - Z0, transom=.72)
            k.box(a - .06, b + .06, s - .06, s - .005, Z1 - .01, Z1 + .06, 'stucco', '#d2c7ab', 'xXyYZ', .008)
        # ledges run over a pair of windows, and round the corner at the east end
        if 0 < f < 7:
            hd = wins[0][3] + .1; ledge(k, -11.2, -5.0, hd); ledge(k, -4.2, 6.35, hd, .42); ledge(k, 7.1, 13.3, hd)
            for q in (.0, .06, .12): k.box(-11.3, -5.0, .42 + q, .45 + q, Z1 - .005, Z1 + .018, 'stucco', TQ2, 'yYZ')
        elif f == 7: ledge(k, -10.8, -8.5, 2.28, .4); ledge(k, -3.9, 6.35, 2.5, .4)
        else: ledge(k, B.ENTRANCE['x'] - 2.0, B.ENTRANCE['x'] + 2.0, 2.86, 1.35, .14, TQ, r=.9); ledge(k, -11.2, -5.0, 2.95, .6); ledge(k, 7.2, 13.4, 2.95, .6)
    # parapets
    k.at(0, top, 0); k.wall('+z', Z1, B.EX0, B.OX1, -.3, 1.05, [(-9, 0, 'stucco', TQ), (0, 99, 'stucco', CR)], density=.4); k.wall('-z', .05, B.EX0, B.OX1, 0, 1.05, [(-9, 99, 'stucco', '#d9cfb6')], density=.4)
    k.box(B.EX0, B.OX1 + .04, 1.05, 1.13, .02, Z1 + .05, 'stucco', '#cbbf9f', 'xXyYzZ', .012); h7 = B.clear(7); k.box(B.OX0 - .04, B.EX0 + .06, h7, h7 + .3, .0, Z1 + .12, 'stucco', TQ, 'xXyZ', .012)
    entrance(k); balcony_fronts(k); k.at()

def entrance(k):
    e = B.ENTRANCE; y = 0; a, b = e['x'] - e['w'] / 2, e['x'] + e['w'] / 2; k.at(); k.into(A, G); n = e['steps']; go = (e['z1'] - .0) / n; low = B.L['STREET']['pavementY']; up = -low / n
    for i in range(n):                                                 # lowest first, each with rounded ends and a dished tread
        z1 = e['z1'] - go * i + .12; w = .55 - .17 * i; yy = low + up * (i + 1) - (0 if i < n - 1 else 0.0); r = .22; pl = [(a - w, .02)] + arc(a - w + r, z1 - r, r, math.pi, math.pi / 2, 6) + arc(b + w - r, z1 - r, r, math.pi / 2, 0, 6) + [(b + w, .02)]
        k.pillar(pl[::-1], low - .1, yy - .004 * (i == n - 1), [(-9, 9, 'stone', ['#8d8b82', '#96948a', '#9d9b90'][i])]); k.fan([(p, yy - .004 * (i == n - 1), q) for p, q in pl], 'stone' if i < n - 1 else 'terrazzo', '#a3a197' if i < n - 1 else '#d8cdb2', (0, 1, 0))
    k.quad((a, 0, 0), (a, 0, Z1), (a, e['h'], Z1), (a, e['h'], 0), 'stone', '#6f6d66'); k.quad((b, 0, Z1), (b, 0, 0), (b, e['h'], 0), (b, e['h'], Z1), 'stone', '#6f6d66'); k.quad((a, e['h'], Z1), (b, e['h'], Z1), (b, e['h'], 0), (a, e['h'], 0), 'stucco', CR)
    for i in range(3): d = .1 + i * .09; k.box(a - d - .06, a - d, 0, e['h'] + .02 + d, Z1 - .01, Z1 + .09 - i * .025, 'stucco', [TQ, CR, TQ][i], 'xXZY', .01); k.box(b + d, b + d + .06, 0, e['h'] + .02 + d, Z1 - .01, Z1 + .09 - i * .025, 'stucco', [TQ, CR, TQ][i], 'xXZY', .01)
    # the doors stand folded back against the street wall, teak and brass, rising sun in the glass
    for s, hx in ((1, a), (-1, b)):
        L = 1.02; ang = math.radians(97); m = np.eye(4); c_, s_ = math.cos(ang), math.sin(ang); m[:3, 0] = (s * c_, 0, -s_ * 1); m[:3, 2] = np.cross(m[:3, 0], [0, 1, 0]); m[:3, 3] = (hx + s * .03, 0, .06); k.frame(m)
        for x0, x1, y0, y1 in ((0, .12, .02, 2.5), (L - .12, L, .02, 2.5), (.12, L - .12, .02, .32), (.12, L - .12, 2.36, 2.5), (.12, L - .12, .98, 1.08)): k.box(x0, x1, y0, y1, -.024, .024, 'teak', '#ffffff', bevel=.005, spin=x1 - x0 < .2)
        k.box(.13, L - .13, .33, .97, -.012, .012, 'teak', '#e8d8c8', bevel=.003, spin=True); k.box(L - .1, L - .02, .1, 2.4, .024, .028, 'brass', C.BRASS, bevel=.002); k.tube([(L - .06, 1.0, .03), (L - .06, 1.0, .075), (L - .06, 1.5, .075), (L - .06, 1.5, .03)], .012, 'brass', C.BRASS, sides=8)
        for i in range(5): t = math.radians(14 + i * 38 * .8); k.tube([(L / 2, 1.08, 0), (L / 2 + .62 * math.cos(t + .0) * (.62 if abs(math.cos(t)) > .6 else .6), 1.08 + 1.24 * math.sin(t), 0)], .007, 'brass', C.BRASS, sides=5)
        k.into(A, 'glass'); k.quad((.12, 1.08, 0), (L - .12, 1.08, 0), (L - .12, 2.36, 0), (.12, 2.36, 0), 'wall', '#ffffff'); k.into(A, G); k.frame()
    k.lathe(e['x'], 2.62, 1.0, [(0, 0), (.13, .02), (.17, .08), (.17, .16), (.15, .2), (0, .22)], 'glow:street', '#fff0d2', 18)

def balcony_plan(z_in):
    """The east balcony wraps the corner: half circle in front, straight along the side."""
    x0, x1, z0 = B.OX1, B.BALCONY['x1'], B.BALCONY['z0']; R = x1 - x0; return x0, x1, z0, R
def rails(k, pts, y):
    for h, r in ((.62, .016), (.80, .016), (.98, .024)): k.tube([(x, y + h, z) for x, z in pts], r, 'iron', '#dcd3bc', sides=7, density=.5)
def balcony_fronts(k):
    k.into(A, G); x0, x1, z0, R = balcony_plan(0); zc = .02
    for f in range(1, 7):
        k.at(0, B.FLOOR_Y[f], 0); pl = arc(x0, zc, R, math.pi / 2, 0, 13); full = [(x0, zc)] + pl
        k.pillar(pl[::-1], -.24, .0, [(-9, 9, 'stucco', TQ)]); k.fan([(a, 0, b) for a, b in full], 'terrazzo', '#cfc6b0', (0, 1, 0)); k.fan([(a, -.24, b) for a, b in full], 'stucco', '#ded4ba', (0, -1, 0))
        q = arc(x0, zc, R - .05, math.pi / 2, 0, 13); k.pillar(q[::-1], 0, .46, [(-9, 99, 'stucco', CR)]); k.pillar(arc(x0, zc, R - .15, 0, math.pi / 2, 13)[::-1], 0, .46, [(-9, 99, 'stucco', '#d9cfb6')])
        q2 = arc(x0, zc, R - .10, math.pi / 2, 0, 13); k.sweep([(a, .46, b) for a, b in q2], [(-.05, 0), (.055, 0), (.06, .03), (-.055, .03), (-.05, 0)], 'stucco', CR); rails(k, q2, 0)
        for t in (0, 4, 8, 12): a, b = q2[t]; k.cyl(a, .46, .98, b, .014, 'iron', '#dcd3bc', 7)
