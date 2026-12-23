"""Everything that stands, hangs or is nailed up on the landings. Positions come from plan.furniture so people walk round the real thing."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, plan as B, palette as C
from kit import on, rgb
R = np.random.default_rng(6)
def Rz(a, x=0, y=0, z=0):                                              # turn about the upright, then move
    c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s, x], [0, 1, 0, y], [-s, 0, c, z], [0, 0, 0, 1.0]])
def tilt(ax, a):
    c, s = math.cos(a), math.sin(a); M = np.eye(4); i, j = {'x': (1, 2), 'z': (0, 1)}[ax]; M[i, i], M[i, j], M[j, i], M[j, j] = c, -s, s, c; return M
def item(f, id): return next(s for s in B.furniture(f) if s['id'] == id)
def legs(k, x, z, w, d, h, t=.035, lay='teak', tint='#ffffff', splay=0): [k.box(x + sx * (w / 2 - t / 2) - t / 2, x + sx * (w / 2 - t / 2) + t / 2, 0, h, z + sz * (d / 2 - t / 2) - t / 2, z + sz * (d / 2 - t / 2) + t / 2, lay, tint, 'xXzZ', .003, spin=False) for sx in (-1, 1) for sz in (-1, 1)]

def lamp(k, f):
    h = B.clear(f)
    for x, y, z, kind, p in B.lamps(f):
        k.into(f, 'landing')
        if kind == 'tube':
            k.box(x - .64, x + .64, h - .05, h, z - .035, z + .035, 'iron', '#d9d4c4', bevel=.004); k.tube([(x - .59, h - .085, z), (x + .59, h - .085, z)], .016, 'glow:landing', '#f2fff0', sides=10); [k.box(x + s * .6 - .015, x + s * .6 + .015, h - .11, h - .05, z - .018, z + .018, 'iron', '#c9c4b4') for s in (-1, 1)]; k.cyl(x + .3, h - .085, h - .05, z + .04, .012, 'iron', '#8a8578', 8); continue
        k.lathe(x, h, z, [(.0, -.05), (.03, -.05), (.05, -.03), (.055, 0)], 'brass', C.BRASS, 14); r = {'globe': .15, 'schoolhouse': .13, 'shade': .02, 'bulb': .006}[kind]; low = {'globe': y + .13, 'schoolhouse': y + .16, 'shade': y + .2, 'bulb': y + .1}[kind]; k.tube([(x, h, z), (x + (.02 if kind == 'bulb' else 0), low, z)], .004 if kind in ('bulb', 'shade') else .009, 'iron' if kind in ('bulb', 'shade') else 'brass', '#2a2624' if kind in ('bulb', 'shade') else C.BRASS, sides=6)
        if kind == 'globe': k.lathe(x, y, z, [(.035, .16), (.06, .14), (.06, .115), (.045, .10)][::-1], 'brass', C.BRASS, 16); k.ball(x, y - .03, z, .15, 'glow:landing', '#fff3de', 20, 12)
        if kind == 'schoolhouse': k.lathe(x, y, z, [(.05, .19), (.065, .17), (.06, .13)][::-1], 'brass', C.BRASS, 16); k.lathe(x, y, z, [(0, -.14), (.05, -.135), (.10, -.10), (.15, -.02), (.145, .02), (.09, .075), (.06, .14)], 'glow:landing', '#fff0d8', 20, hard=60)
        if kind == 'shade': k.lathe(x, y, z, [(.17, .02), (.10, .08), (.04, .14), (.03, .2), (0, .2)], 'iron', '#33584c', 20, hard=70); k.lathe(x, y - .003, z, [(0, .19), (.03, .19), (.04, .135), (.10, .075), (.17, .02)][::-1], 'glow:landing', '#6a6152', 20, hard=70); k.ball(x, y + .03, z, .034, 'glow:landing', '#ffffff', 10, 8, 1.2)
        if kind == 'bulb': k.cyl(x + .02, y + .03, y + .1, z, .02, 'iron', '#1e1a18', 10); k.ball(x + .02, y, z, .034, 'glow:landing', '#ffffff', 10, 8, 1.25)
    s = B.stair_lamp(f)
    if s: k.into(f, 'landing'); x, y, z = s[:3]; k.box(x - .12, x + .12, y - .07, y + .07, B.BACK, B.BACK + .03, 'iron', '#5e6a64', bevel=.01); k.lathe(x, y, B.BACK + .03, [(.09, 0), (.085, .04), (.05, .07), (0, .08)], 'glow:stair', '#ffeccb', 14, hard=70, axis='z'); [k.tube([(x - .1, y + q, B.BACK + .03), (x - .06, y + q, B.BACK + .11), (x + .06, y + q, B.BACK + .11), (x + .1, y + q, B.BACK + .03)], .004, 'iron', '#4c5550', sides=5) for q in (-.03, .03)]

def wiring(k, f):
    """Conduit clipped to the wall by three different electricians, a fuse box, a switchboard, bell wire stapled along the beam."""
    k.into(f, 'landing'); h = B.clear(f); x = B.LX0 + .012; zf = B.GZ + .25; q = .5 * math.sin(f * 3.1); col = ['#cfc6ae', '#bfb79f'][f % 2]
    k.tube([(x, 1.75, -2.72), (x, h - .22, -2.72), (x, h - .19, -2.69), (x, h - .19, -.35)], .009, 'iron', col, sides=6); k.tube([(x, 1.62, -2.76), (x, h - .24, -2.76 + .01), (x + .02, h - .015, -2.76), (B.lamps(f)[0][0], h - .012, B.lamps(f)[0][2] - .02)], .007, 'iron', C.CEIL, sides=6)
    for yy in np.arange(1.9, h - .3, .42): k.box(x - .012, x + .014, yy, yy + .018, -2.785, -2.70, 'iron', '#a39b86', 'XYyzZ')
    k.box(B.LX0, B.LX0 + .05, 1.42, 1.62, -2.84, -2.66, 'teak', '#d8c8b8', bevel=.006); [(k.lathe(B.LX0 + .05, 1.52 + yy, -2.75 + zz, [(.021, 0), (.02, .012), (.0, .014)], 'gloss', '#1d1815', 12, axis='x'), k.box(B.LX0 + .06, B.LX0 + .078, 1.514 + yy + .004 * s, 1.526 + yy + .004 * s, -2.754 + zz, -2.746 + zz, 'brass', C.BRASS)) for yy, zz, s in ((.045, -.04, 1), (.045, .04, -1), (-.045, -.04, -1))]
    P = (B.PANEL[0] + .16, B.GZ); yb = 2.05 + .1 * q; k.box(P[0], P[0] + .30, yb, yb + .36, P[1] - .004, P[1] + .11, 'iron', ['#6f7a72', '#5b6b74', '#8a8578', '#6f7a72', '#4a4f50', '#7a6a5a', '#6f7a72', '#8a8578'][f], bevel=.008); k.box(P[0] + .27, P[0] + .285, yb + .13, yb + .2, P[1] + .11, P[1] + .13, 'brass', C.BRASS); k.decal('danger', P[0] + .14, yb + .2, P[1] + .111, .13, spin=.03 * (f % 3 - 1))
    k.tube([(P[0] + .08, yb + .36, P[1] + .03), (P[0] + .08, h - (.34 if f else .76), P[1] + .03)], .011, 'iron', col, sides=6); k.tube([(P[0] + .2, yb, P[1] + .03), (P[0] + .2, .16, P[1] + .025)], .009, 'iron', col, sides=6); k.tube([(P[0] + .24, yb + .36, P[1] + .03), (P[0] + .25, yb + .55, P[1] + .02), (P[0] + .45, yb + .62, P[1] + .015), (B.SX - .15, yb + .60 + .03 * q, P[1] + .012)], .005, 'cloth', '#4a3328', sides=5)
    d = .3 if f else .72; xs = np.linspace(B.LX0 + .1, B.SX - .1, 40); k.tube([(a, h - d - .0 + .012 + .006 * math.sin(a * 5 + f) - .010 * abs(math.sin(a * 2.3)), B.GZ + .176) for a in xs], .0035, 'cloth', '#2d2420', sides=5)

def leafy(k, x, y, z, n, size, spread, tint, droop=.5, tall=.4, seed=0):
    r = np.random.default_rng(seed)
    for i in range(n):
        a = i * 2.4 + r.random() * .5; el = r.uniform(.25, 1.25); L = spread * r.uniform(.7, 1.15); s = size * r.uniform(.75, 1.2); t = np.linspace(0, 1, 6); pts = np.stack([x + math.cos(a) * L * t * math.cos(el * .8), y + tall * t * math.sin(el) * 2 * .8 - droop * (t ** 2) * L * .7, z + math.sin(a) * L * t * math.cos(el * .8)], 1); k.tube(pts[:5], .004, 'leaf', '#4f6a35', sides=4, density=.3)
        side = np.array([-math.sin(a), 0, math.cos(a)]); w = np.sin(np.linspace(.12, math.pi - .03, 5)) * s * .42; base = pts[3]; d = pts[5] - pts[3]; d = d / np.linalg.norm(d); mid = np.array([base + d * s * q + np.array([0, -.10 * s * q * q * 3, 0]) for q in np.linspace(0, 1, 5)]); col = rgb(tint) * r.uniform(.7, 1.25); G = np.stack([mid - side * w[:, None] + [0, .06 * s, 0] * (w[:, None] > 0), mid, mid + side * w[:, None] + [0, .06 * s, 0] * (w[:, None] > 0)], 1); k.grid(G, 'leaf', col, density=.4); k.grid(G[:, ::-1] - [0, .0015, 0], 'leaf', col * .8, density=.4)
def pot(k, x, z, r, h, tint='#a8573a', y=0): k.lathe(x, y, z, [(r * .62, 0), (r * .92, h * .8), (r * .95, h * .82), (r, h * .83), (r, h), (r * .86, h), (r * .82, h * .88), (0, h * .87)], 'screed', tint, 18)
def shoes(k, x, z, turn, tint, kind='chappal', gap=.11):
    for s in (-1, 1):
        k.frame(Rz(turn + s * .09 + .15 * math.sin(x * 9 + s), x + s * gap / 2 * math.cos(turn), 0, z - s * gap / 2 * math.sin(turn))); t = np.linspace(0, 1, 9); w = .038 + .014 * np.sin(t * 5.2 + .4); pl = [(-a, .125 - .25 * q) for q, a in zip(t, w)]; pr = [(a, .125 - .25 * q) for q, a in zip(t[::-1], w[::-1])]; k.pillar((pl + pr + pl[:1])[::-1], 0, .018, [(0, 1, 'gloss', '#2a1d16')]); k.fan([(a, .018, b) for a, b in pl + pr], 'cloth', tint, (0, 1, 0))
        if kind == 'chappal': k.tube([(-.035, .016, .02), (-.018, .045, .045), (0, .03, .085), (.018, .045, .045), (.035, .016, .02)], .006, 'cloth', '#3a2519', sides=5)
        else: k.lathe(0, .018, -.03, [(.042, 0), (.044, .03), (.036, .06), (.03, .06), (.028, .01), (0, .008)], 'gloss', tint, 12); k.ball(0, .03, .07, .04, 'gloss', tint, 10, 6, .7)
        k.frame()

def lobby(k):
    f = 0; k.into(f, 'landing'); x = B.LX0; t = 'teak'
    # letterboxes: sixteen doors, one never shuts
    z0, z1, y0 = -4.08, -2.64, .82; k.box(x, x + .2, y0, y0 + 1.0, z0, z1, t, bevel=.008, spin=False); w, h = (z1 - z0 - .06) / 4, .235
    for i in range(4):
        for j in range(4):
            a = z1 - .03 - i * w; b = y0 + .97 - j * h; k.frame(on('+x', x + .2, 0, a)); k.box(.012, w - .012, b - h + .012, b - .012, 0, .012, t, '#e9dccf' if (i * 3 + j) % 5 else '#cdb8a4', bevel=.004); k.box(.05, w - .05, b - .062, b - .05, .0125, .015, 'iron', '#0e0c0b'); k.lathe(w / 2, b - h + .05, .012, [(.011, 0), (.012, .008), (0, .012)], 'brass', C.BRASS, 8, axis='z', density=.4); k.frame()
    k.decal('slips', x + .2125, y0 + .50, (z0 + z1) / 2, z1 - z0 - .06, '+x', h=.94); k.decal('letters', x + .003, 1.93, (z0 + z1) / 2, .34, '+x')
    k.sweep([(x + .0, y0 + 1.0, z1 + .02), (x + .0, y0 + 1.0, z0 - .02)], [(0, 0), (.215, 0), (.235, .02), (.235, .045), (.22, .05), (0, .05)], t, caps=True)
    # bench
    s = item(0, 'lobby-bench'); X, Z = s['x'], s['z']; [k.box(X - .2 + i * .082, X - .13 + i * .082, .425, .455, Z - .53, Z + .53, t, bevel=.005) for i in range(5)]; [(k.box(X - .2, X + .2, .06, .42, zz - .02, zz + .02, 'iron', C.IRON, bevel=.004), k.tube([(X - .2, 0, zz), (X - .15, .22, zz), (X - .2, .42, zz)], .012, 'iron', C.IRON)) for zz in (Z - .46, Z + .46)]
    # the liftman's corner: desk, stool, telephone, ledger, brass lamp, tea glass
    s = item(0, 'liftman-desk'); X, Z = s['x'], s['z']; k.box(X - .42, X + .42, .74, .775, Z - .235, Z + .235, t, bevel=.006); legs(k, X, Z, .76, .40, .74, .045); k.box(X - .37, X + .37, .60, .74, Z + .17, Z + .195, t, '#e4d4c4', bevel=.003); [k.lathe(X + q, .67, Z + .195, [(.014, 0), (.015, .012), (0, .018)], 'brass', C.BRASS, 10, axis='z') for q in (-.18, .18)]
    k.frame(Rz(.25, X + .22, .775, Z - .05)); k.lathe(0, 0, 0, [(.10, 0), (.10, .025), (.075, .05), (.055, .10), (0, .11)], 'gloss', '#17130f', 16, hard=50); k.lathe(0, .062, .058, [(.04, 0), (.04, .008), (0, .010)], 'brass', '#b9b2a0', 14, axis='z'); k.tube([(-.10, .125, 0), (-.07, .14, 0), (0, .145, 0), (.07, .14, 0), (.10, .125, 0)], .014, 'gloss', '#17130f'); [k.ball(q, .115, 0, .028, 'gloss', '#17130f', 10, 6, .8) for q in (-.10, .10)]; k.frame()
    k.frame(Rz(-.12, X - .12, .775, Z + .04)); k.box(-.15, .15, 0, .022, -.10, .10, 'paper', '#d9d2bd', bevel=.003); k.box(-.155, .155, -.001, .005, -.105, .105, 'cloth', '#6d2a24'); k.frame(); k.lathe(X - .33, .775, Z - .1, [(.024, 0), (.03, .085), (.028, .085), (.022, .004), (0, .004)], 'glow:sky', '#0c0906', 12); k.lathe(X - .33, .777, Z - .1, [(0, .05), (.026, .05), (.0265, .048)][::-1], 'gloss', '#8a5230', 12)
    s = item(0, 'liftman-stool'); X2, Z2 = s['x'], s['z']; k.cyl(X2, .43, .465, Z2, .17, t, seg=24, bevel=.008, bottom=True); k.lathe(X2, .466, Z2, [(.15, 0), (.13, .02), (.05, .028), (0, .028)], 'cloth', '#7d3a30', 20, hard=80); [k.tube([(X2 + .09 * math.cos(a), .43, Z2 + .09 * math.sin(a)), (X2 + .15 * math.cos(a), 0, Z2 + .15 * math.sin(a))], .016, t, sides=8) for a in (.6, 2.2, 3.7, 5.3)]; k.tube([(X2 + .125 * math.cos(a), .16, Z2 + .125 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)], .008, 'iron', C.IRON, sides=6, closed=True)
    # brass indicator board: the needles are drawn live
    bx, by, bz = (B.PANEL[0] + B.SX) / 2 + .02, 2.98, B.GZ + .0; k.box(bx - .62, bx + .62, by - .27, by + .25, bz - .004, bz + .06, 'brass', C.BRASS, bevel=.012); k.box(bx - .66, bx + .66, by - .31, by + .29, bz - .006, bz + .03, t, bevel=.01); k.decal('dials', bx, by, bz + .061, 1.18, lift=.002)
    k.decal('rates', 3.82, 1.62, B.GZ, .28, spin=-.02); k.decal('notice', 3.42, 1.72, B.GZ, .27, spin=.015); k.decal('water', 3.10, 1.83, B.GZ, .19, spin=-.03); k.decal('calendar', 3.09, 1.55, B.GZ, .16)
    # palm in a brass pot, umbrella stand, mat
    s = item(0, 'palm'); k.lathe(s['x'], 0, s['z'], [(.13, 0), (.15, .02), (.21, .16), (.225, .26), (.20, .36), (.205, .40), (.19, .40), (.17, .33), (0, .33)], 'brass', C.BRASS, 24, hard=50); leafy(k, s['x'], .36, s['z'], 15, .46, .62, '#5b7a3a', .8, .75, 3); umbrellas(k, 0, item(0, 'umbrella-stand'), 3); e = B.ENTRANCE; k.decal('mat', e['x'], .0, -.42, 1.05, '+y', lift=.006)
    # fan rose; the fan itself turns in the game
    k.lathe(-.4, B.clear(0), -1.55, [(0, -.07), (.03, -.07), (.07, -.03), (.075, 0)], 'iron', '#d6cfba', 16)

def umbrellas(k, f, s, n):
    k.into(f, 'landing'); x, z = s['x'], s['z']; lay, tint = ('brass', C.BRASS) if f in (2, 5) else ('iron', '#3f4f4a'); k.lathe(x, 0, z, [(.10, 0), (.12, .02), (.12, .5), (.13, .52), (.13, .54), (.11, .54), (.105, .03), (0, .03)], lay, tint, 18)
    for i in range(n): a = i * 2.3 + f; top = np.array([x + .13 * math.cos(a), .92 - .06 * i, z + .13 * math.sin(a)]); low = np.array([x - .05 * math.cos(a), .06, z - .05 * math.sin(a)]); d = top - low; pts = [low + d * t for t in np.linspace(0, 1, 6)]; k.tube(pts, .022, 'cloth', ['#1d1c1e', '#2b2422', '#4a2f2a'][i % 3], sides=8, taper=[.2, .5, .9, 1.1, .7, .3]) if f != 5 or i == 0 else k.tube(pts, .011, 'teak', sides=8); hd = top + np.array([0, .10, 0]); k.tube([top, hd, hd + [.03 * math.cos(a), .035, .03 * math.sin(a)], hd + [.07 * math.cos(a), .02, .07 * math.sin(a)], hd + [.075 * math.cos(a), -.02, .075 * math.sin(a)]], .009, 'teak', sides=7, density=.5)

def bicycle(k, s):
    """A black roadster, rod brakes, a dynamo, the chain guard that rubs."""
    k.into(4, 'landing'); k.frame(Rz(.035, s['x'], 0, s['z']) @ tilt('x', -.10)); blk, chrome = '#191817', '#c9c5b8'; r = .33; a = np.linspace(0, 2 * math.pi, 33); bx, fx = -.52, .53; up = np.array([0, 0, 0])
    for x in (bx, fx):
        ring = lambda q: np.stack([x + q * np.cos(a), .345 + q * np.sin(a), a * 0], 1); k.tube(ring(r), .017, 'cloth', '#1f1c1a', sides=8, closed=True, density=.5); k.tube(ring(r - .022), .010, 'brass', chrome, sides=6, closed=True, density=.5); k.lathe(x, .345, -.03, [(0, 0), (.022, .0), (.022, .06), (0, .06)], 'brass', chrome, 10, axis='z')
        for i in range(18): t = i * math.pi / 9; s_ = (i % 2 - .5) * .04; k.tube([(x, .345, s_), (x + (r - .03) * math.cos(t), .345 + (r - .03) * math.sin(t), 0)], .0014, 'brass', chrome, sides=3, density=.2)
        g = np.linspace(.15 if x < 0 else .6, math.pi * (.98 if x < 0 else 1.0), 12); k.tube(np.stack([x + (r + .035) * np.cos(g), .345 + (r + .035) * np.sin(g), g * 0], 1), .02, 'gloss', blk, sides=6, density=.5)
    bb, seat, head = (-.10, .30, 0), (-.24, .82, 0), (.33, .84, 0)
    for p, q, w in ((bb, seat, .016), (bb, (.36, .74, 0), .016), (seat, head, .015), ((bx, .345, .045), bb, .009), ((bx, .345, -.045), bb, .009), ((bx, .345, .045), seat, .008), ((bx, .345, -.045), seat, .008), ((.32, .90, 0), (.38, .68, 0), .019), ((.38, .68, .045), (fx, .345, .045), .010), ((.38, .68, -.045), (fx, .345, -.045), .010), (seat, (-.255, .90, 0), .012)): k.tube([p, q], w, 'gloss', blk, sides=8, density=.5)
    k.tube([(.32, .90, 0), (.31, .97, 0)], .012, 'brass', chrome); k.tube([(.16, .99, -.27), (.24, 1.0, -.24), (.33, .985, -.10), (.34, .98, 0), (.33, .985, .10), (.24, 1.0, .24), (.16, .99, .27)], .011, 'brass', chrome); [k.tube([(.14, .988, z), (.24, 1.0, z * .9)], .016, 'cloth', '#2b1f1a') for z in (-.27, .27)]
    k.lathe(-.26, .90, 0, [(0, 0), (.09, .0), (.11, .02), (.10, .045), (0, .05)], 'gloss', '#4a2d1c', 14, hard=60); k.tube([(-.24, .925, 0), (-.12, .925, 0), (-.03, .915, 0)], .035, 'gloss', '#4a2d1c', taper=[1.5, 1, .5]); k.box(-.44, .0, .26, .37, .05, .062, 'gloss', '#1f3a2e', bevel=.01); k.lathe(-.10, .30, .062, [(0, .0), (.09, .0), (.09, .004), (0, .005)], 'brass', chrome, 18, axis='z')
    for sg in (1, -1): e = (-.10 + sg * .12, .30 - sg * .12, sg * .09); k.tube([(-.10, .30, sg * .07), e], .007, 'brass', chrome); k.box(e[0] - .04, e[0] + .04, e[1] - .012, e[1] + .012, e[2] - .03 * (sg < 0), e[2] + .06 * (sg > 0) + .03 * (sg < 0) * 0, 'cloth', '#221d1a')
    [k.tube([(-.80, y_, z), (-.36, y_, z)], .005, 'gloss', blk, sides=5) for y_ in (.735,) for z in (-.07, -.03, .03, .07)]; k.box(-.76, -.44, .745, .87, -.085, .085, 'cloth', '#8a7a55', bevel=.02); k.tube([(-.76, .81, -.088), (-.44, .81, -.088), (-.44, .81, .088), (-.76, .81, .088)], .006, 'cloth', '#3a2a1c', sides=5); k.lathe(.42, .80, 0, [(0, 0), (.02, 0), (.045, .06), (.05, .08), (0, .085)], 'brass', chrome, 14, axis='x'); k.frame()

def on_floor(k, f):
    k.into(f, 'landing'); x = B.LX0; I = lambda n: item(f, n)
    if f == 1:
        s = I('canvas-rolls'); [k.tube([(s['x'] - .02 + dx, 0, s['z'] + dz), (s['x'] - .10 + dx * .6, h, s['z'] + dz * .3)], r, 'cloth', t, sides=12, caps=True) for dx, dz, h, r, t in ((.02, .10, 1.95, .06, '#d8ccb0'), (.09, -.06, 1.7, .05, '#c9b88f'), (-.05, -.10, 2.0, .045, '#cf9a86'))]
        s = I('paint-tins'); cols = ['#c23b2a', '#1f6f8a', '#e0a92e', '#e9e2cf', '#2c5a3a']
        for i, (dx, dz, y) in enumerate(((-.08, -.2, 0), (.07, -.05, 0), (-.06, .1, 0), (.09, .22, 0), (-.03, -.05, .19))): X, Z = s['x'] + dx, s['z'] + dz; k.cyl(X, y, y + .185, Z, .083, 'iron', '#a9a598', 18, bottom=False); k.lathe(X, y + .187, Z, [(.07, 0), (0, .001)], 'gloss', cols[i], 16); k.lathe(X, y, Z, [(.0845, .10), (.0845, .186)], 'gloss', cols[i], 18, arc=(1.0 + i, 2.3 + i)); k.tube([(X - .083, y + .16, Z), (X - .06, y + .05, Z + .085), (X + .06, y + .05, Z + .085), (X + .083, y + .16, Z)], .002, 'iron', '#8a867a', sides=4)
        s = I('step-ladder'); [k.tube([(x + .10 + q, 0, s['z'] + d * .26), (x + .03 + q * .5, 1.72, s['z'] + d * .17)], .018, 'gloss', '#b8a27a', sides=4) for d in (-1, 1) for q in (0, .08)]; [k.box(x + .055 + (1.6 - y) * .03, x + .15 + (1.6 - y) * .03, y, y + .022, s['z'] - .25 + y * .05, s['z'] + .25 - y * .05, 'gloss', '#a8906a', bevel=.003) for y in (.3, .6, .9, 1.2, 1.5)]
        [k.lathe(X, .002, Z, [(q, 0), (0, .001)], 'gloss', c, 9, wob=.25) for X, Z, q, c in ((-3.9, -2.55, .035, '#c23b2a'), (-3.75, -2.7, .02, '#c23b2a'), (-3.95, -2.95, .028, '#1f6f8a'), (-3.55, -2.4, .015, '#e0a92e'), (-3.85, -2.38, .012, '#e9e2cf'))]; k.decal('clinic', 3.36, 1.62, B.GZ, .42, spin=.03); shoes(k, 6.42, -.22, -1.4, '#5a3a26'); shoes(k, 6.12, -.18, -1.7, '#7d2f2a'); shoes(k, 5.86, -.24, -1.2, '#2f4a5a')
    if f == 2:
        umbrellas(k, 2, I('umbrella-stand'), 2); cane_chair(k, 2, I('cane-chair')); s = I('milk-crate'); X, Z = s['x'], s['z']; [k.tube([(X - .15, y, Z - .11), (X + .15, y, Z - .11), (X + .15, y, Z + .11), (X - .15, y, Z + .11), (X - .15, y, Z - .11)], .004, 'iron', '#8f8b80', sides=5) for y in (.01, .10, .19)]; [bottle(k, X - .10 + i * .10, Z - .055 + j * .11, full=(i + j) % 3 != 1) for i in range(3) for j in range(2)]; k.decal('name2e', B.SEX, 1.52, -.21, .2, '-x', spin=.03); shoes(k, -4.2, -2.55, 1.4, '#1f1c1a', 'shoe')
    if f == 3:
        s = I('wedding-trunks'); X, Z = s['x'], s['z']; k.box(X - .3, X + .3, 0, .42, Z - .45, Z + .45, 'iron', '#3f6f78', bevel=.012); k.box(X - .27, X + .25, .42, .74, Z - .40, Z + .30, 'iron', '#a8432f', bevel=.012); [k.box(X + .30, X + .306, .02, .40, Z + q - .02, Z + q + .02, 'brass', C.BRASS) for q in (-.3, 0, .3)]; k.box(X + .3, X + .32, .26, .34, Z - .05, Z + .05, 'brass', C.BRASS, bevel=.004); [k.box(X - .2 + dx, X + .1 + dx, .74 + y, .74 + y + h, Z - .3 + dz, Z + .02 + dz, 'cloth', t, bevel=.01) for dx, dz, y, h, t in ((0, 0, 0, .1, '#c22f55'), (.02, .02, .1, .07, '#e0a63a'))]; k.tube([(X - .05, .845, Z - .3), (X - .05, .918, Z - .13), (X - .05, .845, Z + .05)], .006, 'cloth', '#d9c25a', flat=(.03, .003))
        s = I('chair-stack'); [chair(k, x + .29, s['z'], i * .16, .06 * i) for i in range(3)]; k.decal('stumps', 3.32, .40, B.GZ, .44, h=.76); k.decal('score', 3.62, 1.12, B.GZ, .30); k.decal('rangoli', -4.02, 0, -1.90, .78, '+y'); shoes(k, -4.25, -1.18, 1.5, '#8a5a30'); shoes(k, -4.28, -.98, 1.9, '#a83a4a'); shoes(k, -4.2, -2.58, 1.2, '#c9a24a')
        [k.tube([(x + .02 + .01 * math.sin(i), 2.70, z), (x + .03, 2.70 - .10 - .03 * math.sin(i * 1.7), z + .004)], .012, 'leaf', ['#6f7f35', '#59702f', '#8a8a3c'][i % 3], sides=4, taper=[.4, 1.4]) for i, z in enumerate(np.linspace(-2.42, -1.33, 17))]; k.tube([(x + .02, 2.70 - .015 * math.sin((q + .5) * 3.14 / 1), -1.875 + q) for q in np.linspace(-.55, .55, 9)], .005, 'cloth', '#c98a2e', sides=5)
    if f == 4:
        bicycle(k, I('bicycle')); s = I('radio-carcass'); X, Z = s['x'], s['z']; k.box(X - .19, X + .19, 0, .06, Z - .27, Z + .27, 'gloss', '#9a8a66', bevel=.005); k.box(X - .17, X + .15, .06, .42, Z - .25, Z + .25, 'teak', '#ffffff', 'xzZY', .015); k.quad((X + .13, .08, Z + .23), (X + .13, .08, Z - .23), (X + .13, .40, Z - .23), (X + .13, .40, Z + .23), 'cloth', '#a8946a'); [k.ball(X + .14, .13, Z + q, .018, 'gloss', '#e0d2b0', 10, 6) for q in (-.15, .15)]; [k.lathe(X - .1 + i * .07, .42, Z + .1, [(.014, 0), (.018, .03), (.014, .07), (0, .08)], 'glow:sky', '#0b0d0c', 8) for i in range(3)]; shoes(k, 6.45, -.2, -1.5, '#3a2a20', 'shoe')
    if f == 5:
        umbrellas(k, 5, I('stick-stand'), 3); s = I('hall-table'); X, Z = s['x'], s['z']; k.box(X - .18, X + .18, .74, .775, Z - .42, Z + .42, 'teak', bevel=.008); legs(k, X, Z, .32, .78, .74, .036); k.lathe(X, .775, Z - .18, [(.09, 0), (.09, .012), (.02, .02), (.016, .10), (.03, .12), (.032, .16), (0, .16)], 'brass', C.BRASS, 16); k.box(X - .09, X + .08, .775, .79, Z + .08, Z + .30, 'paper', '#cfd6c9', bevel=.003); k.box(X - .08, X + .09, .79, .802, Z + .07, Z + .29, 'paper', '#e4d6b4', bevel=.002)
        s = I('shoe-rack'); X, Z = s['x'], s['z']; legs(k, X, Z, .28, .72, .46, .03); [k.box(X - .13, X + .13, y, y + .02, Z - .35, Z + .35, 'teak', bevel=.003) for y in (.10, .27, .44)]; [(k.at(0, B.FLOOR_Y[5] + y, 0), shoes(k, X, Z + q, 1.57, t, kd), k.at(0, B.FLOOR_Y[5], 0)) for y, q, t, kd in ((.29, -.22, '#15120f', 'shoe'), (.29, .06, '#15120f', 'shoe'), (.12, -.2, '#5a2f1c', 'shoe'), (.12, .12, '#c03a34', 'chappal'), (.46, .1, '#3a2a1c', 'chappal'))]
        k.decal('hopscotch', 1.1, 0, -1.35, .62, '+y', spin=.10); k.decal('heights', x + .012, 1.05, -2.52, .17, '+x')
    if f == 6:
        for i, n in enumerate('abcdefg'):
            s = I('pot-' + n); h = [.30, .22, .34, .2, .28, .2, .24][i]; pot(k, s['x'], s['z'], s['r'] * .86, h, ['#a8573a', '#b5694a', '#8f4a34', '#a8573a', '#5f7f78', '#b5694a', '#a04f36'][i]); leafy(k, s['x'], h * .9, s['z'], [13, 9, 16, 8, 11, 7, 10][i], [.24, .15, .34, .12, .2, .16, .17][i], [.34, .22, .42, .2, .3, .24, .26][i], ['#5d7f3c', '#7d9a45', '#466b35', '#8a9a55', '#5a7a3a', '#6b4a55', '#6f8f42'][i], [.5, .9, .5, .3, .8, .6, 1.0][i], [.42, .2, .6, .14, .28, .2, .2][i], i)
        k.lathe(3.40, 0, -3.62, [(.085, 0), (.09, .16), (.085, .17), (.08, .16), (.075, .01), (0, .01)], 'iron', '#6f8f8a', 14); k.tube([(3.48, .06, -3.62), (3.60, .15, -3.58), (3.63, .18, -3.57)], .010, 'iron', '#6f8f8a'); t = np.linspace(0, 1, 26); vine = np.stack([3.70 - .55 * t + .05 * np.sin(t * 19), .4 + 2.1 * t, np.full(26, B.GZ + .02)], 1); k.tube(vine, .004, 'leaf', '#4f6a35', sides=4); [leaf1(k, vine[i], .085 + .02 * (i % 3), i) for i in range(2, 26)]; shoes(k, 6.42, -.22, -1.5, '#4a2f22')
    if f == 7:
        X = item(7, 'roof-ladder')['x']; H = B.clear(7) + .3; [k.tube([(X + s * .2, 0, B.GZ + .13), (X + s * .2, H, B.GZ + .13)], .017, 'iron', '#5e6a64', sides=7) for s in (-1, 1)]; [k.tube([(X - .2, y, B.GZ + .13), (X + .2, y, B.GZ + .13)], .010, 'iron', '#7d8a84', sides=6) for y in np.arange(.28, H, .3)]
        s = item(7, 'junk'); XX, Z = s['x'], s['z']; k.box(XX - .26, XX + .22, 0, .4, Z - .4, Z + .25, 'gloss', '#8a7448', bevel=.006); [k.box(XX - .262, XX + .224, y, y + .008, Z - .402, Z + .252, 'gloss', '#3a2d1c') for y in (.13, .26)]; k.tube([(XX, .43, Z - .2), (XX + .02, .43, Z + .3)], .03, 'cloth', '#b9a888'); [k.ball(XX - .1 + i * .08, .44, Z + .05 - i * .1, .034, 'glow:sky', '#101214', 9, 7, 1.25) for i in range(3)]; k.tube([(XX - .15, 0, Z + .42), (XX - .22, 1.35, Z + .40)], .013, 'gloss', '#b8a27a'); [k.tube([(XX - .15, .02, Z + .42), (XX - .15 + .09 * math.cos(a), -.0 + .015, Z + .46 + .09 * math.sin(a))], .012, 'cloth', '#a39c8c', sides=5) for a in np.linspace(0, 6.28, 9)]
        s = item(7, 'bucket'); k.lathe(s['x'], 0, s['z'], [(.10, 0), (.14, .26), (.148, .265), (.135, .265), (.10, .02), (0, .02)], 'iron', '#9aa29c', 18); k.decal('spit', 6.735 + .005, 1.9, -.0 - .22, .3, '-x') if False else None
def leaf1(k, p, s, i):
    a = i * 2.1; d = np.array([math.cos(a) * .6, -.35, .55]); d /= np.linalg.norm(d); side = np.cross(d, [0, 0, 1.0]); side /= np.linalg.norm(side); w = np.sin(np.linspace(.3, math.pi, 5)) * s * .45; m = np.array([p + d * s * q for q in np.linspace(0, 1, 5)]); G = np.stack([m - side * w[:, None], m + [0, 0, .008], m + side * w[:, None]], 1); n = np.cross(G[1, 1] - G[1, 0], G[2, 0] - G[1, 0]); G = G if n[2] > 0 else G[:, ::-1]; k.grid(G, 'leaf', rgb('#6f9440') * (.75 + .4 * (i % 4) / 3), density=.4)
def bottle(k, x, z, full=True): k.lathe(x, .012, z, [(.034, 0), (.036, .01), (.036, .12), (.02, .165), (.019, .195), (0, .196)], 'gloss' if full else 'glow:sky', '#f0ece0' if full else '#0d1210', 12, hard=50); k.lathe(x, .012, z, [(.0205, .185), (.0205, .2), (0, .203)], 'brass', '#c9ccd0', 10)
def cane_chair(k, f, s):
    k.into(f, 'landing'); k.frame(Rz(math.pi / 2 - .12, s['x'], 0, s['z'])); c = '#c9a266'; a = np.linspace(-.25, math.pi + .25, 13); k.tube([(.25 * math.cos(t), .62 + .16 * max(math.sin(t), 0) ** 2, -.24 * math.sin(t)) for t in a], .014, 'teak', '#e8cfa8', sides=7); k.lathe(0, .40, 0, [(0, .0), (.24, 0), (.25, .015), (.24, .03), (0, .022)], 'cloth', c, 20); [k.tube([(sx * .2, 0, sz * .2), (sx * .185, .41, sz * .17), (sx * .24, .64, sz * .05 - .06)], .013, 'teak', '#e8cfa8', sides=7) for sx in (-1, 1) for sz in (-1, 1)]; g = np.linspace(.3, math.pi - .3, 9); P = np.stack([np.stack([.235 * np.cos(g), np.full(9, y), -.225 * np.sin(g)], 1) for y in (.43, .74)]); k.grid(P, 'cloth', c); k.grid(P[:, ::-1] * [1.03, 1, 1.03], 'cloth', c); k.frame()
def chair(k, x, z, y, turn):
    k.frame(Rz(math.pi / 2 + turn, x, y, z)); w = '#a88a62'; k.box(-.2, .2, .42, .44, -.19, .19, 'teak', '#d9b890', bevel=.006); [k.tube([(sx * .17, 0, .17), (sx * .17, .42, .16)], .013, 'teak', '#d9b890', sides=6) for sx in (-1, 1)]; [k.tube([(sx * .18, 0, -.2), (sx * .175, .42, -.17), (sx * .165, .82, -.24)], .013, 'teak', '#d9b890', sides=6) for sx in (-1, 1)]; k.tube([(-.165, .80, -.235), (0, .82, -.265), (.165, .80, -.235)], .012, 'teak', '#d9b890', flat=(.012, .07)); k.frame()

def signs(k, f):
    """Number, names, notices, and the damage of forty years."""
    k.into(f, 'landing'); z = B.GZ; x = B.LX0; q = np.random.default_rng(90 + f); H = B.clear(f)
    cx = 3.42 if f not in (0,) else 0; 
    if f: k.decal(f'num{f}', 3.52 + .05 * math.sin(f * 2), 2.13 + .04 * math.cos(f * 3), z, .50, spin=.02 * math.sin(f * 5))
    else: k.decal('num0', B.SX + B.PART + .001, 2.2, -5.0, .5, '+x')
    if f < 7: [k.decal(f'lift{i}', l['x'], H - (.155 if f else .30), B.GZ + .171, .34, spin=[.0, .012, -.02][i]) for i, l in enumerate(B.LIFTS)]
    w = [.62, .44, .36, .38, .46, .40, .36, .26][f]; zc = -1.12 if f else -.98; k.decal(f'name{f}w', x, 1.72 if f != 0 else 2.02, zc + (.0 if f else -.06), w, '+x', spin=[0, .015, 0, -.02, 0, 0, .01, .05][f])
    if f < 7 and f != 2: k.decal(f'name{f}e', B.SEX, 1.62, -.20 if f else -.21, min([.36, .36, .2, .3, .24, .26, .33][f], .36), '-x', spin=[0, .01, 0, .03, 0, -.06, 0][f])
    k.decal('gates', B.COLS[1][0] + .205, 1.62 if f % 2 else 1.56, z, .30, spin=.01 * (f % 3 - 1)) if f % 3 != 2 else k.decal('gates', B.COLS[2][0] + .255, 1.6, z, .34, spin=-.015)
    if f in (1, 4): k.decal('spit', B.SX + B.PART + .001, 1.75, -4.75, .42, '+x')
    P = ['patchA', 'patchB', 'patchC']; Q = ['crackA', 'crackB', 'crackC']
    k.decal(P[f % 3], x, .55 + .5 * q.random(), -.6 - .5 * q.random() if f in (4, 7) else -3.2, .5 + .3 * q.random(), '+x', spin=q.random() * 6); k.decal(Q[f % 3], x, H - .75, -3.3 + .5 * q.random(), .55, '+x', spin=q.random() * .8); k.decal(Q[(f + 1) % 3], B.SEX, 2.2 if f else 2.6, -3.2 - q.random(), .6, '-x', spin=q.random()); k.decal(P[(f + 1) % 3], B.SEX, B.rise(f) / 2 + .9 if f < 7 else 1.2, -5.6, .55, '-x', spin=q.random() * 6)
    k.decal('stainA', -3 + 5 * q.random(), H, -1.2 - 2 * q.random(), 1.1 + .5 * q.random(), '-y', spin=q.random() * 6); k.decal('stainB', 5.0 + q.random(), H, -.8, .7, '-y'); k.decal(Q[f % 3], -1 + 3 * q.random(), H, -2.6, .9, '-y', spin=q.random() * 6); k.decal(Q[(f + 2) % 3], 1 - 3 * q.random(), 0, -1.4, .8, '+y', spin=q.random() * 6, tint='#5a5046')
    for side, d, xx, face, s in (('west', B.DOORS['west'], x, '+x', 1), ('east', B.DOORS['east'], B.SEX, '-x', -1)):                # bell push beside each door
        if f == 7: continue
        zz = d['z1'] + .13 if s > 0 else d['z0'] - .13; k.frame(on(face, xx, 0, zz)); k.lathe(0, 1.34, 0, [(.032, 0), (.032, .008), (.02, .014), (.012, .015), (.010, .021), (0, .022)], 'brass' if (f + s) % 3 else 'gloss', C.BRASS if (f + s) % 3 else '#2a1d16', 14, axis='z'); k.frame()

def fan_and_leaves(): pass
def buckets(k):
    """Fire buckets, red, sand in most of them."""
    for f in (2, 5):
        k.into(f, 'landing'); z = B.GZ; k.box(2.95, 3.85, 1.28, 1.33, z, z + .03, 'gloss', '#8c2b22', bevel=.004)
        for i in range(3): x = 3.1 + i * .3; k.tube([(x, 1.30, z + .03), (x, 1.31, z + .09), (x, 1.285, z + .11)], .007, 'iron', C.IRON, sides=6); k.lathe(x, .93, z + .125, [(.07, 0), (.105, .24), (.11, .245), (.10, .245), (.09, .18), (0, .185)], 'iron', '#a8281f', 16); a = np.linspace(0, math.pi, 9); k.tube([(x + .105 * math.cos(t), 1.165 + .125 * math.sin(t), z + .125 - .0 * t) for t in a], .004, 'iron', '#6b6a62', sides=5)

def leaf_door(k):
    """The door leaves are one shared mesh, placed by the runtime. Hinge at zero, 0.88 wide."""
    for s, (group, lay, tint) in enumerate((('teak', 'teak', '#ffffff'), ('paint', 'gloss', '#ffffff'))):
        k.into('doors', group); k.at(); k.frame(); W, H, T = .876, 2.075, .021
        for x0, x1, y0, y1 in ((0, .11, 0, H), (W - .11, W, 0, H), (.11, W - .11, 0, .22), (.11, W - .11, H - .13, H), (.11, W - .11, .90, 1.05), (W / 2 - .05, W / 2 + .05, 1.05, H - .13), (W / 2 - .05, W / 2 + .05, .22, .90)): k.box(x0, x1, y0, y1, -T, T, lay, tint, bevel=.004, spin=x1 - x0 < .2)
        for x0, x1 in ((.11, W / 2 - .05), (W / 2 + .05, W - .11)):
            for y0, y1 in ((.22, .90), (1.05, H - .13)): k.box(x0, x1, y0, y1, -.008, .008, lay, tint, 'zZ', spin=True); k.box(x0 + .035, x1 - .035, y0 + .035, y1 - .035, -.015, .015, lay, tint, 'xXyYzZ', .012, spin=True)
        for z in (T, -T): s_ = 1 if z > 0 else -1; k.lathe(W - .055, .98, z if s_ > 0 else z - .055, [(.026, 0), (.026, .004), (.010, .010), (.010, .03), (.026, .038), (.026, .052), (0, .056)] if s_ > 0 else [(0, 0), (.026, .004), (.026, .018), (.010, .026), (.010, .045), (.026, .051), (.026, .055)], 'brass', C.BRASS, 14, axis='z')
        k.box(W / 2 - .12, W / 2 + .12, .945, 1.005, T, T + .006, 'brass', C.BRASS, bevel=.003); k.box(W / 2 - .09, W / 2 + .09, .968, .980, T + .006, T + .009, 'iron', '#0e0c0b'); k.box(W - .07, W - .035, 1.36, 1.44, T, T + .008, 'brass', C.BRASS, bevel=.003); k.box(-.004, W, .02, .16, T, T + .003, 'brass', '#a5854c', 'xXyYZ')
        k.tube([(W / 2, 1.60, T), (W / 2, 1.60, T + .04), (W / 2, 1.57, T + .045)], .008, 'brass', C.BRASS); a = np.linspace(0, 2 * math.pi, 15); k.tube([(W / 2 + .04 * math.sin(t), 1.53 + .04 * math.cos(t), T + .03) for t in a], .007, 'brass', C.BRASS, sides=6, closed=True)
def live(k):
    """Things the game moves: the lobby fan and the needles on the indicator board. Each is centred on its own axle."""
    k.at(); k.frame(); k.into('doors', 'fan'); k.lathe(0, 0, 0, [(0, -.12), (.05, -.115), (.11, -.07), (.12, -.02), (.11, .03), (.05, .06), (.02, .08), (0, .08)], 'iron', '#d6cfba', 20, hard=60); k.lathe(0, 0, 0, [(.121, -.03), (.123, -.02), (.121, -.01)], 'brass', C.BRASS, 20)
    for i in range(3): k.frame(Rz(i * 2.0944) @ tilt('x', 0)); k.box(.10, .24, -.03, -.02, -.018, .018, 'iron', '#8f8a78', bevel=.003); P = np.stack([np.stack([[x, -.028 + .10 * (z - .0) * (1 - .4 * x), z * (.9 + .25 * math.sin(x * 3))] for x in np.linspace(.2, .68, 6)]) for z in (-.065, 0, .065)]); k.grid(P[::-1], 'iron', '#d6cfba'); k.grid(P - [0, .004, 0], 'iron', '#b8b19c')
    k.frame(); k.into('doors', 'rod'); k.tube([(0, .07, 0), (0, .95, 0)], .012, 'iron', '#d6cfba'); k.lathe(0, .10, 0, [(.02, 0), (.045, .02), (.05, .06), (.013, .08)], 'iron', '#d6cfba', 14)
    k.into('doors', 'needle'); k.fan([(-.006, -.02, 0), (.006, -.02, 0), (.0025, .115, 0), (-.0025, .115, 0)], 'iron', '#1c1410', (0, 0, 1)); k.lathe(0, 0, -.001, [(0, .006), (.012, .004), (.013, 0)][::-1], 'brass', C.BRASS, 12, axis='z')
def build(k):
    for f in range(8): k.at(0, B.FLOOR_Y[f], 0); k.frame(); lamp(k, f); wiring(k, f); signs(k, f); on_floor(k, f)
    k.at(0, 0, 0); lobby(k); k.into('facade', 'facade'); k.decal('inlay', B.ENTRANCE['x'], -.004, .50, 1.25, '+y'); k.decal('bill', 12.2, 1.25 if False else 1.2, .25, .5, spin=.04) if False else None
    for f in (2, 5): k.at(0, B.FLOOR_Y[f], 0); 
    orig = k.into; k.into = lambda a, g: (k.at(0, B.FLOOR_Y[a], 0), orig(a, g))[1]; buckets(k); k.into = orig; k.at(); leaf_door(k); live(k)
