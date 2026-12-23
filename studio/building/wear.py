"""Dirt, damp and polish, painted in the light map's own space so no two spots repeat.
red: grime, green: damp and old patches, blue: rubbed smooth by hands and feet. Works from the position and normal of every texel."""
import math
import numpy as np
import plan as B
_r = np.random.default_rng(78); G = _r.random((64, 64, 64)).astype('f4')
def noise(p, f):
    q = p * f; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): out = out + G[(i[..., 0] + dx) % 64, (i[..., 1] + dy) % 64, (i[..., 2] + dz) % 64] * abs(1 - dx - t[..., 0]) * abs(1 - dy - t[..., 1]) * abs(1 - dz - t[..., 2])
    return out
def fbm(p, f, n=4): a, s = 0, 0; [(a := a + noise(p + i * 7.7, f * 2.03 ** i) * .55 ** i, s := s + .55 ** i) for i in range(n)]; return a / s
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def seg(x, z, a, b): ax, az = a; bx, bz = b; dx, dz = bx - ax, bz - az; t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1); return np.hypot(x - ax - t * dx, z - az - t * dz)

def paint(atlas, geo, day):
    P = (geo[..., :3] - .5) / .01; N = (geo[..., 3:] - .5) / .5; valid = np.abs(geo[..., :3]).sum(-1) > 1e-4; p = np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); n = np.stack([N[..., 0], N[..., 2], -N[..., 1]], -1); x, y, z = p[..., 0], p[..., 1], p[..., 2]
    wall, floor, ceil = np.abs(n[..., 1]) < .5, n[..., 1] > .5, n[..., 1] < -.5; big = fbm(p, .55); mid = fbm(p + 31, 1.9); fine = fbm(p + 77, 7.0); grime = np.zeros_like(x); damp = np.zeros_like(x); rub = np.zeros_like(x)
    streak = fbm(np.stack([x * 1.0, y * .10, z * 1.0], -1) + 5, 6.0, 3)
    if atlas.isdigit():
        f = int(atlas); fy = B.FLOOR_Y[f]; h = y - fy; H = B.clear(f); land = (x > B.LX0 - .02) & (x < B.SEX + .02)
        grime += wall * (ss(.42 + .3 * mid, .16, 0) * .34 * ss(h, .55, .02) + ss(mid * .5 + fine * .5, .52, .72) * .12)                        # splashes from the mop
        grime += wall * ss(h, H - .5, H) * .16 * ss(big, .35, .65)                                                                           # soot up by the ceiling
        dw = B.DOORS['west']; de = B.DOORS['east']
        for xx, d in ((-4.6, dw), (6.8, de)):                                                                                                 # hands round the doors
            for zz in (d['z0'], d['z1']): grime += wall * np.exp(-((np.hypot(x - xx, z - zz)) / .30) ** 2) * np.exp(-((h - 1.12) / .34) ** 2) * (.5 + .5 * fine) * .75
        for l in B.LIFTS:                                                                                                                     # and round the bell pushes
            for s in (-1, 1): grime += wall * np.exp(-((x - l['x'] - s * (l['shaftW'] / 2 + .14)) / .16) ** 2) * np.exp(-((z + 4.2) / .3) ** 2) * np.exp(-((h - 1.2) / .22) ** 2) * (.4 + .6 * fine) * .6
        shaft = (z < B.GZ - .05) & (x < B.PANEL[0] + .1) & land; grime += shaft * wall * (.22 + .5 * ss(streak, .45, .75)) ; grime += shaft * floor * .45
        # damp: comes in at the back wall, under windows, and through the ceiling where the pipes run
        spots = np.random.default_rng(40 + f); 
        for _ in range(5): cx, cz = spots.uniform(-11.4, 13.6), spots.choice([-6.1, -5.6, -.4, -3.0]); damp += ceil * ss(np.hypot(x - cx, z - cz) + (big - .5) * 1.3 + (mid - .5) * .5, .75, .25) * .55
        for _ in range(4): cx, cy = spots.uniform(-11.4, 13.6), spots.uniform(.0, H); damp += wall * (z < B.BACK + .05) * ss(np.hypot(x - cx, (h - cy) * .7) + (big - .5) * 1.6 + (mid - .5) * .7, .9, .25) * .5
        damp += wall * ss(h, .62, .05) * ss(big, .50, .68) * .45                                                                              # rising damp, here and there
        ring = np.abs((damp - .22) / .05); grime += np.exp(-ring ** 2) * .16 * (damp > .05)
        # feet: from each flat to each lift, to the stairs, and between the flats
        fz = lambda d: (d['z0'] + d['z1']) / 2; pts = [((-4.5, fz(dw)), (l['x'], -4.1)) for l in B.LIFTS] + [((6.6, fz(de)), (l['x'], -4.1)) for l in B.LIFTS] + [((-4.5, fz(dw)), (6.6, fz(de))), ((4.7, -1.5), (0, -2.6)), ((6.1, -1.5), (6.5, -.9))]
        if f == 0: pts += [((-.3, .2), (l['x'], -4.1)) for l in B.LIFTS] * 2
        path = sum(np.exp(-(seg(x, z, *q) / .34) ** 2) for q in pts); path = np.clip(path / 2.4, 0, 1); rub += floor * land * path * (.55 + .5 * mid); edge = floor * (1 - path) * ss(mid * .6 + fine * .4, .40, .68)
        grime += edge * .20 + floor * ss(fine, .62, .8) * .10; room = floor * ~land; rub += room * ss(fbm(p + 9, .4), .42, .6) * .5; grime += room * ss(big, .5, .7) * .14
        if f == 7: grime += .10 + .25 * ss(streak, .5, .75) * wall; damp += (x > 6.8) * floor * ss(big, .45, .62) * .55
        st = (x > B.SX) & (z < B.STAIR['zFront']) & wall; grime += st * np.exp(-(((h % (B.rise(f) / 2)) - 1.05) / .3) ** 2) * .10 * (.4 + mid)
    else:
        st = ss(streak, .46, .78); top = B.FLOOR_Y[7]; grime += wall * st * .42 + wall * ss(big, .48, .7) * .12
        for f in range(8):
            for a, b, s, t in B.front(f):                                                                                                     # rain runs off the ends of every sill
                if s == 0: continue
                for e in (a - .04, b + .04): dy = B.FLOOR_Y[f] + s - y; grime += wall * (n[..., 2] > .5) * np.exp(-((x - e + .02 * np.sin(y * 9)) / (.05 + .03 * np.clip(dy, 0, 2))) ** 2) * ss(dy, 0, .06) * ss(dy, 1.5, .1) * (.35 + .5 * fine) * .8
        grime += (n[..., 1] < -.5) * .18; damp += wall * ss(big, .6, .78) * .35; grime += (y < .6) * wall * .25 * (.4 + mid); damp += (n[..., 1] > .5) * ss(mid, .45, .7) * .4
    out = np.stack([grime, damp, rub], -1); out[~valid] = 0; return np.clip(out, 0, 1).astype('f4')
