"""Floors, walls, stairs, shafts, windows and the cut face, for all eight storeys."""
import math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, plan as B, palette as C
from kit import Kit, on, rng, mixc, rgb

def noise1(x, seed=0, f=1.0):
    x = np.asarray(x, float) * f; r = np.random.default_rng(seed).random(4096) * 2 - 1; i = np.floor(x).astype(int); t = x - i; t = t * t * (3 - 2 * t); return r[i % 4096] * (1 - t) + r[(i + 1) % 4096] * t

def bands(f, y, top, up=None, d=None):
    c = C.LAND[f]; lay = 'terrazzo' if f == 0 else ('peeled' if f == 7 else 'oilpaint')
    return [(y - 9, y + 1.35, lay, c['dado']), (y + 1.35, y + 1.385, 'oilpaint', c['line']), (y + 1.385, top + 9, 'peeled' if f == 7 else 'wall', c['up'])]

SKIRT = [(0, .15), (.012, .15), (.018, .142), (.018, 0)]
CORNICE = [(0, -.17), (.02, -.17), (.02, -.13), (.05, -.13), (.05, -.085), (.09, -.085), (.095, -.08), (.095, -.04), (.14, -.04), (.14, 0)]
SMALL_CORNICE = [(0, -.08), (.02, -.08), (.024, -.05), (.05, -.04), (.055, 0)]

def casement(k, facing, at, a0, a1, y0, y1, tint, cols=None, depth=.05, open_=(), glass='glass', transom=.7, sill=True, wallt=.2):
    """A steel window. at is the room-side face of the wall; the frame sits back in the opening."""
    w, h = a1 - a0, y1 - y0; cols = cols or max(2, round(w / .58)); rev = facing in ('+x', '-z'); keep = k.key
    k.frame(on(facing, at, y0, a1 if rev else a0)); lay = 'iron'; z0 = -wallt * .6
    bar = lambda x0, x1, v0, v1, t=.03, dz=0: k.box(x0, x1, v0, v1, z0 + dz, z0 + t + dz, lay, tint, density=.5)
    bar(0, .035, 0, h, .045); bar(w - .035, w, 0, h, .045); bar(.035, w - .035, 0, .035, .045); bar(.035, w - .035, h - .035, h, .045)
    ty = h * transom if transom else h; cw = w / cols
    if transom: bar(.035, w - .035, ty - .018, ty + .018, .04)
    for i in range(1, cols): bar(i * cw - .014, i * cw + .014, .035, h - .035, .036)
    bars = max(2, round(ty / .42))
    for i in range(cols):
        if i in open_: continue
        for j in range(1, bars): bar(i * cw + .014, (i + 1) * cw - .014, ty * j / bars - .007, ty * j / bars + .007, .02, .004)
    k.into(keep[0], glass)
    for i in range(cols):
        for v0, v1 in ((.02, ty), (ty, h - .02)) if transom else ((.02, h - .02),):
            if i in open_ and v0 < .1: continue
            k.quad((i * cw + .01, v0, z0 + .014), ((i + 1) * cw - .01, v0, z0 + .014), ((i + 1) * cw - .01, v1, z0 + .014), (i * cw + .01, v1, z0 + .014), 'wall', '#ffffff', density=.4)
    k.key = keep
    for n, i in enumerate(open_):                                      # leaves standing open, pushed out over the street
        ang = 1.25 + .2 * (n % 2); s = 1 if n % 2 == 0 else -1; hx = i * cw + (.014 if s > 0 else cw - .014); c_, s_ = math.cos(ang), math.sin(ang); L = cw - .03
        def leaf(u0, u1, v0, v1):
            p = lambda u, d: (hx + s * (u * c_ - d * s_), z0 - u * s_ - d * c_); (xa, za), (xb, zb), (xc, zc), (xd, zd) = p(u0, 0), p(u1, 0), p(u1, .025), p(u0, .025)
            pts = [(xa, za), (xb, zb), (xc, zc), (xd, zd)]
            for (x_, z_), (X_, Z_) in zip(pts, pts[1:] + pts[:1]):
                q = np.array([[(x_, v0, z_), (X_, v0, Z_)], [(x_, v1, z_), (X_, v1, Z_)]]); k.grid(q if s < 0 else q[:, ::-1], lay, tint, smooth=False, density=.4)
        for r in ((0, .03, .03, ty - .02), (L - .03, L, .03, ty - .02), (.03, L - .03, .03, .06), (.03, L - .03, ty - .05, ty - .02), (.03, L - .03, ty * .5, ty * .5 + .016)): leaf(*r)
        k.into(keep[0], glass); a, b = (hx + s * .03 * c_, z0 - .03 * s_), (hx + s * (L - .03) * c_, z0 - (L - .03) * s_); q = [(a[0], .06, a[1]), (b[0], .06, b[1]), (b[0], ty - .05, b[1]), (a[0], ty - .05, a[1])]; k.quad(*(q if s > 0 else q[::-1]), 'wall', '#ffffff', density=.4); k.key = keep
    # plaster reveal and a stone sill
    for q in ([(0, 0, -wallt), (0, 0, 0), (0, h, 0), (0, h, -wallt)], [(w, 0, 0), (w, 0, -wallt), (w, h, -wallt), (w, h, 0)], [(0, h, 0), (w, h, 0), (w, h, -wallt), (0, h, -wallt)]): k.quad(*q, 'wall', '#e6dfcf')
    if sill: k.box(-.05, w + .05, -.035, .003, -wallt, .045, 'stone', '#b9b7ae', bevel=.006)
    else: k.quad((0, 0, 0), (w, 0, 0), (w, 0, -wallt), (0, 0, -wallt), 'stone', '#b9b7ae')
    k.frame()

def door_hole(d): return (d['z0'], d['z1'], 0, 2.62)
def door_frame(k, side, f, room, y):
    """Teak lining, architraves, a ventilator over the door with frosted glass, a worn stone threshold."""
    d = B.DOORS[side]; x = d['x']; z0, z1 = d['z0'], d['z1']; tint, lay = ('#ffffff', 'teak'); t = B.PART
    k.into(f, 'landing'); outf = '+x' if side == 'west' else '-x'; inf = '-x' if side == 'west' else '+x'
    k.box(x - t - .012, x + t + .012, 0, 2.62, z0 - .001, z0 + .035, lay, tint, 'xXZ', .003, spin=True); k.box(x - t - .012, x + t + .012, 0, 2.62, z1 - .035, z1 + .001, lay, tint, 'xXz', .003, spin=True)
    k.box(x - t - .012, x + t + .012, 2.585, 2.62, z0 + .035, z1 - .035, lay, tint, 'xXy', .003); k.box(x - t - .012, x + t + .012, 2.10, 2.155, z0 + .035, z1 - .035, lay, tint, 'xXyY', .003)
    for face, group in ((outf, 'landing'), (inf, room)):
        k.into(f, group); sg = 1 if face == '+x' else -1; w = z1 - z0; k.frame(on(face, x + sg * t, 0, z1 if face == '+x' else z0)); a = .075
        k.box(-a, .004, 0, 2.62 + a, 0, .02, lay, tint, 'xXZY', .004, spin=True); k.box(w - .004, w + a, 0, 2.62 + a, 0, .02, lay, tint, 'xXZY', .004, spin=True); k.box(.004, w - .004, 2.616, 2.62 + a, 0, .02, lay, tint, 'ZYy', .004)
        if group == 'landing': k.box(-a - .03, w + a + .03, 2.62 + a, 2.62 + a + .03, 0, .05, lay, tint, bevel=.006)
        k.frame()
    k.into(f, 'landing')
    for i in range(5): zz = z0 + .035 + (z1 - z0 - .07) * (i + .5) / 5; k.box(x - .008, x + .008, 2.155, 2.585, zz - .009, zz + .009, 'iron', C.IRON, 'xXzZ', density=.5)
    k.into(f, 'frost'); k.wall(outf, x - (.02 if side == 'west' else -.02), z0 + .03, z1 - .03, 2.15, 2.59, [(0, 9, 'wall', '#e9efe6')], density=.4)
    k.into(f, 'landing'); k.box(x - t - .03, x + t + .05 if side == 'west' else x + t + .03, -.02, .012, z0 + .035, z1 - .035, 'stone', '#8f8d84', 'xXY', .006)

def clip_line(pts): return [list(p) for p in pts]

def stairs(k, f):
    r, n = B.rise(f), B.RISERS[f]; zf, zt = B.STAIR['zFront'], B.STAIR['zTurn']; go = (zf - zt) / (n - 1); up = r / 2 / n; c = C.LAND[f]; k.into(f, 'landing'); waist = .17
    slope = (r / 2) / (zf - zt)
    for side, (x0, x1), z0, dz, y0 in (('l', B.STAIR['left'], zf, -go, 0), ('r', B.STAIR['right'], zt, go, r / 2)):
        s = -1 if side == 'l' else 1; xs = np.linspace(x0, x1, 9); mid = (x0 + x1) / 2 + .05 * s
        dip = lambda i: .009 * np.exp(-((xs - mid) / .24) ** 2) * (1 + .3 * math.sin(i * 2.1 + f))
        for i in range(n):
            z, y = z0 + dz * i, y0 + up * i; a = np.stack([xs, np.full(9, y), np.full(9, z)], 1); b = a.copy(); b[:, 1] += up - .032 - dip(i); front = np.array([0, 0, -s * 1.])
            lip = b.copy(); lip[:, 2] -= s * .018; top = lip.copy(); top[:, 1] = y + up - .006 - dip(i); top2 = top.copy(); top2[:, 1] += .006; top2[:, 2] += s * .006; back = top2.copy(); back[:, 2] = z + dz + (s * .002); back[:, 1] = y + up - dip(i) * .25
            o = slice(None) if s < 0 else slice(None, None, -1)
            k.grid(np.stack([a, b])[:, o], 'stone', '#a9a79c', density=.8); k.grid(np.stack([b, lip])[:, o], 'stone', '#8f8d84', density=.5); k.grid(np.stack([lip, top, top2])[:, o], 'stone', '#8a887f', density=.5)
            if i < n - 1: k.grid(np.stack([top2, back])[:, o], 'stone', '#b4b1a5')
        ya, yb = y0, y0 + r / 2; zz = [z0, z0 + dz * (n - 1)]; nose = lambda z: y0 + up + (z - z0) / (dz) * up      # line through the nosings
        soff = lambda z: nose(z) - up - waist
        if not (f == 0 and side == 'l'):
            q = [(x0, soff(zz[0]), zz[0]), (x1, soff(zz[0]), zz[0]), (x1, soff(zz[1]), zz[1]), (x0, soff(zz[1]), zz[1])]; k.quad(*(q if s > 0 else q[::-1]), 'wall', C.CEIL)
        for face, x in (('-x', x0), ('+x', x1)):
            if side == 'r' and face == '+x': continue
            cells = []
            for i in range(n):
                zA, zB = z0 + dz * i, z0 + dz * min(i + 1, n - 1) if i < n - 1 else z0 + dz * i + s * .001; yy = y0 + up * (i + 1); lowA, lowB = (max(0, soff(zA)), max(0, soff(zB))) if f == 0 and side == 'l' else (soff(zA), soff(zB))
                if f == 0 and side == 'l': lowA = lowB = 0
                cells.append(([[zA, lowA], [zB, lowB], [zB, yy], [zA, yy]], 'oilpaint' if f else 'terrazzo', c['dado']))
            k.panel(face, x, min(zz), max(zz), min(y0 - .4, 0) if f or side == 'r' else 0, y0 + r / 2 + .01, cells)
    # the turn
    ty, th = r / 2, .18; x0, x1 = B.SX + B.PART, B.SEX
    k.floor(x0, x1, B.BACK, zt, ty, [(x0, x1, B.BACK, zt, 'terrazzo', c['field'])]); k.floor(x0, x1, B.BACK, zt, ty - th, [(x0, x1, B.BACK, zt, 'wall', C.CEIL)], up=False)
    k.wall('+z', zt + .001, x0, x1, ty - th, ty - .001, [(-9, 99, 'stone', '#8a887f')])

def slope_y(f, z, flight):
    """Height of the nosing line above floor f."""
    zf, zt = B.STAIR['zFront'], B.STAIR['zTurn']; t = np.clip((zf - z) / (zf - zt), 0, 1); r = B.rise(f)
    return r / 2 * t if flight == 'l' else r - r / 2 * t

def well_walls(k, f):
    """Stair walls: the shiny dado climbs with the steps."""
    k.into(f, 'landing'); c = C.LAND[f]; r = B.rise(f) if f < 7 else B.clear(7); zf, zt = B.STAIR['zFront'], B.STAIR['zTurn']; D = 1.35; lay = 'peeled' if f == 7 else 'oilpaint'; up = 'peeled' if f == 7 else 'wall'
    d_up = C.LAND[f]['dado']; d_dn = C.LAND[max(f - 1, 0)]['dado']; full = lambda a0, a1: [[a0, 0], [a1, 0], [a1, r], [a0, r]]
    def climbing(facing, x, flight, a0, a1):
        cells = [(full(a0, a1), up, c['up'])]; zs = [a0] + [z for z in (zt,) if a0 < z < a1] + [a1]
        def dado(yfun, tint, lift=0):
            for p, q in zip(zs, zs[1:]):
                e = 1e-4; yp, yq = yfun(p + e), yfun(q - e)
                for lo, hi, t in ((-.45, D, tint), (D, D + .035, c['line'])): cells.append(([[p, yp + lo], [q, yq + lo], [q, yq + hi], [p, yp + hi]], lay, t))
        out = []
        if f < 7: dado(lambda z: slope_y(f, z, flight), d_up)
        if f > 0: rp = B.rise(f - 1); dado(lambda z: slope_y(f - 1, z, flight) - rp, d_dn)
        # paint does not overlap in the model: cut the upper wall round the dado strips
        return cells
    for facing, x, flight, a0, a1 in (('-x', B.SEX, 'r', B.BACK, zf), ('+x', B.SX + B.PART, 'l', B.BACK, B.GZ - .12)):
        cells = climbing(facing, x, flight, a0, a1); zs = [a0] + [z for z in (zt,) if a0 < z < a1] + [a1]; made = []
        for p, q in zip(zs, zs[1:]):
            strips = sorted([c2 for c2 in cells[1:] if abs(c2[0][0][0] - p) < 1e-6], key=lambda s: s[0][0][1] + s[0][1][1]); lowp, lowq = 0.0, 0.0
            for poly, l2, t2 in strips:
                (_, a), (_, b), (_, e), (_, g) = poly; made += [([[p, lowp], [q, lowq], [q, b], [p, a]], up, c['up'])] if (a > lowp or b > lowq) else []; made.append((poly, l2, t2)); lowp, lowq = g, e
            made.append(([[p, lowp], [q, lowq], [q, r + 3], [p, r + 3]], up, c['up']))
        k.panel(facing, x, a0, a1, 0, r, made)
    # behind the turn, with the tall strip of coloured glass
    x0, x1 = B.SX + B.PART, B.SEX; w0, w1 = B.STAIR_WIN; holes = []; ty = r / 2
    if f < 7: holes.append((w0, w1, ty + .55, r))
    if f > 0: holes.append((w0, w1, 0, ty - .38 if f < 7 else 2.0))
    bn = [(ty - 9, ty, up, c['up']), (ty, ty + D, lay, d_up), (ty + D, ty + D + .035, lay, c['line']), (ty + D + .035, 99, up, c['up'])] if f < 7 else [(-9, 99, up, c['up'])]
    k.wall('+z', B.BACK, x0, x1, 0, r, bn, holes)

def stair_glass(k, f):
    """Turquoise, amber and clear panes between concrete fins."""
    w0, w1 = B.STAIR_WIN; r = B.rise(f) if f < 7 else B.clear(7); y0 = 0 if f else r / 2 + .55; parts = []
    if f < 7: parts.append((r / 2 + .55, r, True, False))
    if f > 0: parts.append((0, (r / 2 - .38) if f < 7 else 2.0, False, True))
    for a, b, bot, top in parts:
        k.into(f, 'landing'); z = B.BACK
        for x, s in ((w0, 1), (w1, -1)): k.wall('+x' if s > 0 else '-x', x, z - .22, z, a, b, [(-9, 99, 'wall', '#ddd6c4')])
        if bot: k.box(w0 - .04, w1 + .04, a - .03, a + .004, z - .22, z + .04, 'stone', '#b9b7ae', bevel=.006)
        if top: k.quad((w0, b, z), (w1, b, z), (w1, b, z - .22), (w0, b, z - .22), 'wall', '#ddd6c4')
        n = max(2, round((b - a) / .4)); hh = (b - a) / n
        for i in range(n + 1): k.box(w0, w1, a + i * hh - .011, a + i * hh + .011, z - .16, z - .125, 'iron', '#39504d', density=.4)
        for i in range(4): x = w0 + (w1 - w0) * i / 3; k.box(x - .012, x + .012, a, b, z - .162, z - .123, 'iron', '#39504d', density=.4)
        k.into(f, 'stained'); cw = (w1 - w0) / 3; base = round((B.FLOOR_Y[f] + a) / hh)
        for i in range(n):
            for j in range(3):
                m = (base + i) % 4; tint = '#f1ecda' if j == 1 and m in (1, 3) else '#55b3a6' if (j != 1) == (m % 2 == 0) else '#e0a84a' if m == 2 else '#dfe9dc'
                if (f, i, j) in ((2, 1, 0), (5, 2, 2)): tint = '#f4f4ee'      # panes that broke and were never matched
                xa, ya = w0 + j * cw + .012, a + i * hh + .011; k.quad((xa, ya, z - .14), (xa + cw - .024, ya, z - .14), (xa + cw - .024, ya + hh - .022, z - .14), (xa, ya + hh - .022, z - .14), 'wall', tint, density=.5)

def balustrade(k, f):
    """Flat iron bars that run with the stair, rings between them, a teak rail polished by hands."""
    k.into(f, 'landing'); r = B.rise(f) if f < 7 else 0; zf, zt = B.STAIR['zFront'], B.STAIR['zTurn']; up = r / 2 / B.RISERS[min(f, 6)]
    def run(x, za, ya, zb, yb, posts, ringed=True, ends=(True, True)):
        P = lambda t, h: np.array([x, ya + (yb - ya) * t + h, za + (zb - za) * t]); L = math.hypot(zb - za, yb - ya)
        for h, w in ((.10, .012), (.20, .012), (.62, .012), (.74, .012)): k.tube([P(0, h), P(1, h)], .008, 'iron', C.IRON, sides=6, density=.4)
        for t in np.linspace(0, 1, posts): b = P(t, -.02); k.box(b[0] - .009, b[0] + .009, b[1], b[1] + .86, b[2] - .009, b[2] + .009, 'iron', C.IRON, 'xXzZ', density=.4)
        m = (posts - 1) * 2
        for i in range(m):
            t = (i + .5) / m; c = P(t, .68); a = np.linspace(0, 2 * math.pi, 13); k.tube(np.stack([np.full(13, x), c[1] + .05 * np.sin(a), c[2] + .05 * np.cos(a)], 1), .006, 'iron', C.IRON, sides=5, closed=True, density=.4)
            for h0, h1 in ((.20, .62),): q = P(t, h0); k.box(x - .005, x + .005, q[1], q[1] + h1 - h0, q[2] - .012, q[2] + .012, 'iron', C.IRON, 'xXzZ', density=.4)
        rail = [P(-.02, .86), P(0, .86), P(.33, .86), P(.66, .86), P(1, .86), P(1.02, .86)]; prof = [math.radians(d) for d in range(0, 361, 45)]
        k.tube(np.array(rail), .03, 'teak', sides=10, caps=True, density=1)
    if f < 7:
        run(B.STAIR['left'][0] - .045, zf + .02, up, zt + .72, slope_y(f, zt + .72, 'l') + up, 6)
        run(5.355, zf + .02, up, zt - .02, r / 2 + up * .4, 7); run(5.445, zt - .02, r / 2 + up * .6, zf + .02, r + .02, 7)
        a = np.linspace(-math.pi / 2, math.pi / 2, 9); k.tube([(5.4 + .045 * math.sin(t), r / 2 + up * .5 + .86, zt - .06 - .05 * math.cos(t)) for t in a], .03, 'teak', sides=10, density=1)
        for x in (B.STAIR['left'][0] - .045, 5.355):                    # newels: iron post, brass collar, turned teak ball
            z = zf + .06; k.lathe(x, 0, z, [(.055, 0), (.055, .05), (.032, .07), (.026, .12), (.026, .9), (.036, .92), (.036, .95), (.026, .97)], 'iron', C.IRON, 12); k.lathe(x, 0, z, [(.0365, .925), (.0385, .93), (.0385, .94), (.0365, .945)], 'brass', C.BRASS, 12); k.ball(x, 1.02, z, .055, 'teak', seg=14, rings=10, density=1)
    else:
        for (x0, x1) in ((4.06, 5.40),):
            z = zf - .05
            for h in (.1, .2, .62, .74): k.tube([(x0, h, z), (x1, h, z)], .008, 'iron', C.IRON, sides=6, density=.4)
            for x in np.linspace(x0, x1, 6): k.box(x - .009, x + .009, 0, .88, z - .009, z + .009, 'iron', C.IRON, 'xXzZ', density=.4)
            k.tube([(x0, .88, z), (x1, .88, z)], .03, 'teak', sides=10, caps=True)

def border(f):
    """Terrazzo: field, a thin strip, a border along the walls. One tile laid wrong on two of the floors."""
    c = C.LAND[f]; x0, x1, z0, z1 = B.LX0, B.SX, B.GZ, 0.0; b, s = .26, .022; T = 'terrazzo'
    A = [(x0, x1, z0, z0 + b, T, c['border']), (x0, x0 + b, z0 + b, z1, T, c['border']), (x0 + b, x1, z0 + b, z0 + b + s, T, c['strip']), (x0 + b, x0 + b + s, z0 + b + s, z1, T, c['strip'])]
    fx, fz = x0 + b + s, z0 + b + s
    if f == 0: A += sunburst(fx, x1, fz, z1)
    else:
        nx, nz = 6, 3; W, H = (x1 - fx) / nx, (z1 - fz) / nz; g = .006; wrong = {(2, 4, 0): '#9fae9a', (5, 1, 1): '#b98f7a'}
        for i in range(nx):
            for j in range(nz):
                tone = 1 + .05 * noise1(i * 7.3 + j * 3.1 + f * 11, 5); t = wrong.get((f, i, j)); col = rgb(t) if t else rgb(c['field']) * tone
                A.append((fx + i * W + g, fx + (i + 1) * W, fz + j * H + g, fz + (j + 1) * H, T, col))
        for i in range(nx): A.append((fx + i * W, fx + i * W + g, fz, z1, 'brass', '#8a7a55'))
        for j in range(nz):
            for i in range(nx): A.append((fx + i * W + g, fx + (i + 1) * W, fz + j * H, fz + j * H + g, 'brass', '#8a7a55'))
    zf = B.STAIR['zFront']; A += [(x1, B.SEX, zf, zf + .2, T, c['border']), (x1, B.SEX, zf + .2, zf + .2 + s, T, c['strip']), (x1, B.SEX, zf + .2 + s, z1, T, c['field'])]
    return A

def sunburst(x0, x1, z0, z1):
    """Rays from the middle of the lifts out to the street door, brass between the colours."""
    from kit import clip
    cx, cz = -.4, z0 - .35; n = 22; cols = ['#e6dcc4', '#2f8a83', '#e6dcc4', '#c9b98f']; out = []
    def add(a0, a1, r0, r1, col):
        t = np.linspace(a0, a1, 5); pts = [[cx + r1 * math.sin(a), cz + r1 * math.cos(a)] for a in t] + ([[cx + r0 * math.sin(a), cz + r0 * math.cos(a)] for a in t[::-1]] if r0 > 0 else [[cx, cz]])
        for nn, c in (((1, 0), x0), ((-1, 0), -x1), ((0, 1), z0), ((0, -1), -z1)): pts = clip(pts, nn, c)
        if len(pts) > 2: out.append((pts, 'terrazzo' if col[0] == '#' else 'brass', col if col[0] == '#' else '#a98a52'))
    th = np.linspace(-math.pi / 2, math.pi / 2, n + 1); br = .0
    rings = [(0, .85, None), (.85, .87, 'b'), (.87, 9.5, 'rays')]
    add(-math.pi / 2, 0, 0, .85, '#b5442f'); add(0, math.pi / 2, 0, .85, '#b5442f')
    for a, b in zip(th, th[1:]): add(a, b, .85, .872, 'b')
    for i, (a, b) in enumerate(zip(th, th[1:])):
        add(a + .0035, b - .0035, .872, 9.6, cols[i % 4])
        for r0, r1 in ((.872, 2.2), (2.2, 4.4), (4.4, 9.6)): w = .003 * 2.0 / ((r0 + r1) / 2) + .0004; add(b - .0035, b + .0035, r0, r1, 'b') if i < n - 1 else None
    return out

def shaft_bay(k, f):
    """Back wall of the shafts with small wired-glass lights, dirty limewash, slab edges you see from inside a moving lift."""
    k.into(f, 'landing'); r = B.rise(f) if f < 7 else B.clear(7); w = '#c9c3b2'; holes = []; s0, s1 = B.SHAFT_WIN
    for l in B.LIFTS: holes.append((l['x'] - .45, l['x'] + .45, s0, s1))
    k.wall('+z', B.BACK, B.LX0, B.PANEL[0] + .02, 0, r, [(-9, 99, 'peeled', w)], holes); k.wall('+x', B.LX0, B.BACK, B.GZ - .1, 0, r, [(-9, 99, 'peeled', w)])
    k.wall('-x', B.PANEL[0] + .02, B.BACK, B.GZ - .06, 0, r, [(-9, 99, 'peeled', w)])
    for a, b, c, d in holes: casement(k, '+z', B.BACK, a, b, c, d, '#4d5a55', cols=2, transom=None, glass='frost', wallt=.24)
    if f == 0: k.floor(B.LX0, B.PANEL[0], B.BACK, B.GZ, B.L['PIT_Y'], [(B.LX0, B.PANEL[0], B.BACK, B.GZ, 'screed', '#8d8880')])
    z0, z1 = B.L['SHAFT_Z0'] - .03, B.GZ; gaps = [(B.LX0, B.EDGE[0][0]), (B.EDGE[0][1], B.EDGE[1][0]), (B.EDGE[1][1], B.EDGE[2][0])]; low = -B.SLAB if f else B.L['PIT_Y']
    cells = [(a, b, B.BACK, z1, 'screed', '#b5afa2') for a, b in gaps] + [(a, b, B.BACK, z0, 'screed', '#b5afa2') for a, b in B.EDGE]
    k.floor(B.LX0, B.PANEL[0], B.BACK, z1, 0, cells)
    if f: k.floor(B.LX0, B.PANEL[0], B.BACK, z1, -B.SLAB, cells, up=False)
    for a, b in B.EDGE:
        k.wall('-z', z1, a, b, low, 0, [(-9, 9, 'peeled', '#bdb7a6')], uv0=(0, 0)); k.wall('+z', z0, a, b, low, 0, [(-9, 9, 'peeled', '#a9a392')])
        k.wall('+x', a, z0, z1, low, 0, [(-9, 9, 'peeled', '#a9a392')]); k.wall('-x', b, z0, z1, low, 0, [(-9, 9, 'peeled', '#a9a392')])
        k.into(f, 'landing'); k.box(a + .03, b - .03, -.012, .006, z1 - .002, z1 + .06, 'brass', '#8f7a50', 'xXyYzZ', .003)

def arc(cx, cz, r, a0, a1, n=5): return [(cx + r * math.cos(t), cz + r * math.sin(t)) for t in np.linspace(a0, a1, n)]
def columns(k, f):
    k.into(f, 'landing'); h = B.clear(f); g, zb, r = B.GZ - .004, B.GZ - B.COL_D, .06; bn = bands(f, 0, h); P = math.pi
    for i, (a, b) in enumerate(B.COLS):
        a, b = (a, b - .02) if i == 0 else (a + .02, b - .02)
        pl = ([(a, g)] if i == 0 else [(a, zb)] + arc(a + r, g - r, r, P, P / 2)) + arc(b - r, g - r, r, P / 2, 0) + [(b, zb)]; k.pillar(pl[::-1], 0, h, bn)
        k.wall('-z', zb, a, b, 0, h, [(-9, 99, 'peeled', '#c9c3b2')])
    a, b, R = B.PANEL[0] + .02, B.SX + B.PART, .12
    k.pillar(([(a, zb)] + arc(a + r, g - r, r, P, P / 2) + arc(b - R, g - R, R, P / 2, 0, 7))[::-1], 0, h, bn)
    # deco fluting on the two middle columns
    for a, b in B.COLS[1:]:
        for i in range(3): x = (a + b) / 2 + (i - 1) * .075; k.tube([(x, 1.62, g + .001), (x, h - .52, g + .001)], .012, 'wall', C.LAND[f]['up'], sides=6, density=.5); k.ball(x, 1.62, g + .001, .012, 'wall', C.LAND[f]['up'], 6, 4)

def beam(k, f):
    k.into(f, 'landing'); h = B.clear(f); d = .3 if f else .72; z0, z1 = B.GZ + .045, B.GZ + .17; c = C.LAND[f]; x0, x1 = B.LX0, B.SX + B.PART
    k.wall('-z', z0, x0, x1, h - d, h, [(-9, 99, 'peeled', '#c6c0b0')]); k.quad((x0, h - d, z1), (x0, h - d, z0), (x1, h - d, z0), (x1, h - d, z1), 'wall', c['up'])
    step = [(0, h - d), (0, h - d + .05), (.018, h - d + .05), (.018, h - d + .1), (0, h - d + .1), (0, h)] if f else [(0, h - d), (0, h - d + .06), (.02, h - d + .06), (.02, h - d + .12), (.04, h - d + .12), (.04, h - d + .18), (0, h - d + .18), (0, h)]
    k.sweep([(x0, 0, z1), (x1, 0, z1)], step, 'wall', c['up'])
    k.wall('+x', x1, z0, z1, h - d, h, [(-9, 99, 'wall', c['up'])])

def landing(k, f):
    k.into(f, 'landing'); h, c = B.clear(f), C.LAND[f]; zf = B.STAIR['zFront']; dw, de = B.DOORS['west'], B.DOORS['east']; bn = bands(f, 0, h)
    if f == 7: k.floor(B.LX0, B.SEX, B.GZ, 0, 0, [(B.LX0, B.SX, B.GZ, 0, 'screed', '#b7b2a6'), (B.SX, B.SEX, zf, 0, 'screed', '#b7b2a6')])
    else: k.floor(B.LX0, B.SEX, B.GZ, 0, 0, border(f))
    top = [(B.LX0, B.SX, B.GZ, 0, 'wall', C.CEIL), (B.SX, B.SEX, zf, 0, 'wall', C.CEIL)] if f < 7 else [(B.LX0, B.SEX, B.BACK, 0, 'wall', C.CEIL)]
    k.floor(B.LX0, B.SEX, B.GZ if f < 7 else B.BACK, 0, h, top, up=False)
    if f < 7: k.wall('-z', zf, B.SX + .1, B.SEX, h, h + B.SLAB, [(-9, 99, 'wall', C.CEIL)])
    if f < 7: k.wall('+x', B.SX + .1, B.GZ, zf, h, h + B.SLAB, [(-9, 99, 'wall', C.CEIL)]); k.floor(B.SX, B.SX + .1, B.GZ, zf, h, [(B.SX, B.SX + .1, B.GZ, zf, 'wall', C.CEIL)], up=False)
    if f > 0: k.into(f, 'landing'); k.floor(B.SX, B.SX + .1, B.GZ, zf, 0, [(B.SX, B.SX + .1, B.GZ, zf, 'stone', '#a9a79c')])
    else: k.floor(B.SX, B.SEX, B.BACK, zf, 0, [(B.SX, B.SEX, B.BACK, zf, 'screed', '#9a958a')])
    k.wall('+x', B.LX0, B.GZ, 0, 0, h, bn, [door_hole(dw)]); k.wall('-x', B.SEX, zf, 0, 0, h, bn, [door_hole(de)])
    columns(k, f); beam(k, f); shaft_bay(k, f); well_walls(k, f); stair_glass(k, f); balustrade(k, f)
    if f < 7: stairs(k, f)
    sk = C.OXIDE if f else '#3f7d77'; a = .076
    for zz0, zz1, x, s in ((B.GZ, dw['z0'] - a, B.LX0, 1), (dw['z1'] + a, 0, B.LX0, 1), (zf, de['z0'] - a, B.SEX, -1), (de['z1'] + a, 0, B.SEX, -1)):
        if zz1 - zz0 > .02: k.sweep([(x, 0, zz1), (x, 0, zz0)] if s > 0 else [(x, 0, zz0), (x, 0, zz1)], SKIRT, 'ips', sk)
    k.sweep([(B.LX0, h, 0), (B.LX0, h, B.GZ + .17), (B.SX + B.PART, h, B.GZ + .17)], CORNICE if f < 7 else SMALL_CORNICE, 'wall', '#ece5d3')
    k.sweep([(B.SEX, h, zf), (B.SEX, h, 0)], CORNICE if f < 7 else SMALL_CORNICE, 'wall', '#ece5d3')
    door_frame(k, 'west', f, 'west', 0); door_frame(k, 'east', f, 'east', 0)

def room(k, f, side):
    if f == 7 and side == 'east': return
    k.into(f, side); h = B.clear(f); low, lh, up, wl, fl, ft, wood = C.ROOM[(f, side)]; W = side == 'west'; x0, x1 = (B.WX0, B.WX1) if W else (B.EX0, B.EX1); z0 = B.BACK
    bn = [(-9, 99, wl, up)] if not low else [(-9, lh, 'oilpaint', low), (lh, lh + .03, 'oilpaint', mixc(low, '#1c1512', .55)), (lh + .03, 99, wl, up)]
    k.floor(x0, x1, z0, 0, 0, [(x0, x1, z0, 0, fl, ft)], uv0=(0, 0)); k.floor(x0, x1, z0, 0, h, [(x0, x1, z0, 0, 'wall' if f < 7 else 'sheet', C.CEIL if (f, side) != (4, 'east') else '#6b5a54')], up=False)
    d = B.DOORS[side]; k.wall('+z', z0, x0, x1, 0, h, bn, uv0=(0, 0))
    wins = B.west_side(f) if W else B.east_side(f); k.wall('+x' if W else '-x', x0 if W else x1, z0, 0, 0, h, bn, wins); k.wall('-x' if W else '+x', x1 if W else x0, z0, 0, 0, h, bn, [door_hole(d)])
    wt = wood if wood != 'teak' else '#ffffff'; wlay = 'teak' if wood == 'teak' else 'gloss'
    path = [(x0, 0, 0), (x0, 0, z0), (x1, 0, z0), (x1, 0, 0)]; skl, skt = ('ips', C.OXIDE) if fl != 'chequer' else ('stone', '#5b5a55')
    a = .076; cut = lambda zz0, zz1, x, s: k.sweep([(x, 0, zz1), (x, 0, zz0)] if s > 0 else [(x, 0, zz0), (x, 0, zz1)], SKIRT, skl, skt)
    bal = [w for w in wins if w[2] == 0]; lx, rx = (x0, x1); k.sweep([(x0, 0, z0), (x1, 0, z0)], SKIRT, skl, skt)
    for x, s, hs in ((x0, 1, [(d['z0'], d['z1'])] if not W else []), (x1, -1, [(d['z0'], d['z1'])] if W else [(b[0], b[1]) for b in bal])):
        zz = z0
        for p, q in hs + [(0 + a, 0)]: cut(zz, min(p - a, 0), x, s) if min(p - a, 0) - zz > .05 else None; zz = q + a
    if (f, side) not in ((7, 'west'), (1, 'west'), (4, 'east')): k.sweep([(x0, h, 0), (x0, h, z0), (x1, h, z0), (x1, h, 0)], CORNICE if f in (0, 5, 6) else SMALL_CORNICE, 'wall', '#ebe5d6')
    frame = {0: '#5d6f66', 1: '#6f8a86', 2: '#d9d2be', 3: '#4f7f78', 4: '#5a5a50', 5: '#dcd4c0', 6: '#7b5a48'}.get(f, '#5b8a86')
    for w in wins:
        if w[2] > 0: casement(k, '+x' if W else '-x', x0 if W else x1, *w, frame, open_=(0,) if (f + W) % 3 == 0 else (), wallt=B.OUT)
        else: balcony_door(k, f, x1, w, wt, wlay)

def balcony_door(k, f, x, w, tint, lay):
    """Glazed double doors, one leaf standing open."""
    z0, z1, _, h = w; W = z1 - z0; keep = k.key; k.frame(on('-x', x, 0, z0)); T = B.OUT
    for q in ([(0, 0, -T), (0, 0, 0), (0, h, 0), (0, h, -T)], [(W, 0, 0), (W, 0, -T), (W, h, -T), (W, h, 0)], [(0, h, 0), (W, h, 0), (W, h, -T), (0, h, -T)]): k.quad(*q, 'wall', '#e6dfcf')
    k.quad((0, .004, 0), (W, .004, 0), (W, .004, -T), (0, .004, -T), 'stone', '#8f8d84')
    k.box(0, .05, 0, h, -.16, -.08, lay, tint, bevel=.004); k.box(W - .05, W, 0, h, -.16, -.08, lay, tint, bevel=.004); k.box(.05, W - .05, h - .05, h, -.16, -.08, lay, tint, bevel=.004)
    def leaf(M):
        k.frame(M); L = W / 2 - .055
        for r in ((0, .08, 0, h - .06), (L - .08, L, 0, h - .06), (.08, L - .08, 0, .55), (.08, L - .08, h - .16, h - .06), (.08, L - .08, 1.05, 1.1), (.08, L - .08, 1.62, 1.66)): k.box(r[0], r[1], r[2] + .01, r[3], -.02, .02, lay, tint, bevel=.003, density=.6)
        k.into(keep[0], 'glass'); k.quad((.08, .55, 0), (L - .08, .55, 0), (L - .08, h - .16, 0), (.08, h - .16, 0), 'wall', '#ffffff', density=.4); k.key = keep
    base = on('-x', x, 0, z0); m = np.eye(4); m[:3, 3] = (.052, 0, -.12); leaf(base @ m); a = 1.9; m = np.eye(4); m[0, 0], m[0, 2], m[2, 0], m[2, 2] = -math.cos(a), math.sin(a), -math.sin(a), -math.cos(a); m[:3, 3] = (W - .052, 0, -.13); leaf(base @ m); k.frame()

# ---- the cut face: what the saw went through
def strip(k, x0, x1, edges, vertical=False, seed=0, z=0.0, ends=True):
    """edges: [(pos, depth)..] and mats between them, each a rough-edged ribbon. vertical=True for walls (edges in x, run in y)."""
    pos, mats = edges; L = x1 - x0; n = max(2, int(L / .07)); s = np.linspace(x0, x1, n + 1); m = len(pos)
    jit = [np.zeros(n + 1) if i in (0, m - 1) else .0045 * noise1(s, seed + i * 7, 9) + .003 * noise1(s, seed + i * 13 + 1, 27) for i in range(m)]
    for i, (layer, tint, dep) in enumerate(mats):
        a, b = pos[i] + jit[i], pos[i + 1] + jit[i + 1]; w = pos[i + 1] - pos[i]; e = min(.006, w * .25); rough = {'concrete': .007, 'brick': .006}.get(layer, .002)
        rows = [(a, -.007 if i else -.005), (a + e, dep), (b - e, dep), (b, -.007 if i < m - 2 else -.005)]
        if w > .1: rows.insert(2, ((a + b) / 2, dep))
        P = np.zeros((len(rows), n + 1, 3))
        for j, (q, dz) in enumerate(rows):
            zz = z + dz + (rough * noise1(s, seed + j * 31 + i, 11) if 0 < j < len(rows) - 1 else 0)
            P[j] = np.stack([s, q, np.broadcast_to(zz, s.shape)], 1) if not vertical else np.stack([q, s, np.broadcast_to(zz, s.shape)], 1)
        if vertical: P = P[:, ::-1]
        uv = P[..., :2] / {'concrete': 1.0, 'brick': 1.0}.get(layer, 1.6); k.grid(P, layer, tint, uv=uv, density=.7)

def cut_face(k):
    for f in range(8):
        k.into(f, 'cut'); y = 0; bays = [(B.OX0, B.WX0, 'screed', '#c9c4b6'), (B.WX0, B.WX1, *C.ROOM[(f, 'west')][4:6]), (B.WX1, B.LX0, 'screed', '#c9c4b6'), (B.LX0, B.SEX, 'terrazzo' if f < 7 else 'screed', C.LAND[f]['field']), (B.SEX, B.EX0, 'screed', '#c9c4b6'),
            (B.EX0, B.EX1, *(C.ROOM[(f, 'east')][4:6] if f < 7 else ('mosaic', '#ffffff'))), (B.EX1, B.OX1, 'screed', '#c9c4b6')]
        for a, b, fl, tint in bays:
            low = -.3 if f else -.62; under = [] if f else [(-.3, 'brick')]
            if f: strip(k, a, b, ([-.3, -.272, -.07, -.026, 0], [('screed', '#d9d3c4', -.001), ('concrete', '#ffffff', -.012), ('screed', '#b9b2a4', -.006), (fl, tint, 0.0)]), seed=int(f * 100 + (a + 12) * 7))
            else: strip(k, a, b, ([-.62, -.22, -.07, -.026, 0], [('brick', '#d8d0c8', -.012), ('concrete', '#e6e0d6', -.01), ('screed', '#b9b2a4', -.006), (fl, tint, 0.0)]), seed=int((a + 12) * 7))
            if f and a in (B.WX0, B.LX0, B.EX0):                          # reinforcing bars, sawn through
                for x in np.arange(a + .12, b - .05, .21):
                    for yy in (-.235, -.11): k.lathe(x + .02 * noise1(x * 9, 3), yy, -.011, [(0, .0045), (.008, .004), (.0085, 0)][::-1], 'iron', '#7d4a33', 7, axis='z', density=.3)
        h = B.clear(f); pl = '#e3dccb'
        for a, b in ((B.OX0, B.WX0), (B.WX1, B.LX0), (B.SEX, B.EX0), (B.EX1, B.OX1)):
            if f == 7 and a == B.EX1: continue
            t = .022 if b - a > .2 else .016; strip(k, 0, h, ([a, a + t, b - t, b], [('screed', pl, 0.0), ('brick', '#ffffff', -.012), ('screed', pl, 0.0)]), True, seed=int(f * 50 + a * 11 + 900))

def outer(k):
    """Side and back walls from outside. Seen only when the camera leaves the front."""
    k.into('ext', 'ext'); y1 = B.FLOOR_Y[7]
    st = [(-9, 99, 'stucco', '#e2d6bb')]
    for facing, x, fn in (('-x', B.OX0, B.west_side), ('+x', B.OX1, B.east_side)):
        holes = [(w[0], w[1], B.FLOOR_Y[f] + w[2], B.FLOOR_Y[f] + w[3]) for f in range(7) for w in fn(f)]; bn = []; y = -.62
        for f in range(1, 8): t = B.FLOOR_Y[f]; bn += [(y, t - .42, 'stucco', '#e6dabf'), (t - .42, t - .12, 'stucco', '#5aa29b')]; y = t - .12
        bn.append((y, 60, 'stucco', '#e6dabf')); k.wall(facing, x, B.OZ, 0, -.62, y1 + (B.clear(7) if x < 0 else 0), bn, holes, density=.35)
    sw = [(B.STAIR_WIN[0], B.STAIR_WIN[1], 2.65, B.FLOOR_Y[7] + 2.0)] + [(l['x'] - .45, l['x'] + .45, B.FLOOR_Y[f] + B.SHAFT_WIN[0], B.FLOOR_Y[f] + B.SHAFT_WIN[1]) for f in range(7) for l in B.LIFTS]
    k.wall('-z', B.OZ, B.OX0, B.OX1, -.62, y1, [(-9, 99, 'stucco', '#cfc6b0')], sw, density=.25)
    k.wall('-z', B.OZ, B.OX0, B.EX0, y1, y1 + B.clear(7), [(-9, 99, 'stucco', '#cfc6b0')], [(B.STAIR_WIN[0], B.STAIR_WIN[1], y1, y1 + 2.0)] + [(l['x'] - .45, l['x'] + .45, y1 + B.SHAFT_WIN[0], y1 + B.SHAFT_WIN[1]) for l in B.LIFTS], density=.25)

def build():
    k = Kit()
    for f in range(8):
        k.at(0, B.FLOOR_Y[f], 0); landing(k, f); room(k, f, 'west'); room(k, f, 'east')
    for f in range(8): k.at(0, B.FLOOR_Y[f], 0)
    cut(k); k.at(); outer(k); return k
def cut(k):
    orig = k.into
    def into(f, g): k.at(0, B.FLOOR_Y[f], 0); return orig(f, g)
    k.into = into; cut_face(k); k.into = orig; k.at()
