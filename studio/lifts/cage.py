"""The wrought-iron fronts, 1937: one per lift, the same on every floor. The dial is a sun coming up and the iron is its light.
Run: .context/bin/bl studio/lifts/cage.py"""
import sys, math, numpy as np
sys.path.insert(0, 'studio/lifts'); sys.path.insert(0, 'studio')
from kit import *
L = layout(); GZ, LIFTS = L['GATE_Z'], L['LIFTS']; blkit.clean(); objs = []
Z = GZ - .006; TOP = 2.80; RAIL = 2.13; DIAL_Y = 2.235                                 # middle of the iron; underside of the building's beam; gate rail; bottom of the dial
def arc(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(a), cy + r * math.sin(a), Z) for a in np.linspace(a0, a1, n)]

def clip(cx, cy, a, x0, x1, y1):
    """How far a ray at angle a goes before it meets the frame."""
    c, s = math.cos(a), math.sin(a); t = (y1 - cy) / s if s > 1e-6 else 1e9; u = (x1 - cx) / c if c > 1e-6 else (x0 - cx) / c if c < -1e-6 else 1e9; return min(t, u)

def side(s, x0, x1, mirror, bell):
    """The fixed panel beside a gate: a kick plate, a stepped tower of bars, three fast lines."""
    b = .011; s.span('iron', x0, x1, .27, .30, Z - .012, Z + .012); s.span('iron', x0, x1, .006, .036, Z - .012, Z + .012); w = x1 - x0; cx = (x0 + x1) / 2
    s.span('iron', x0 + .004, x1 - .004, .036, .27, Z - .003, Z + .001, .001)                             # kick plate, a chevron pressed in it
    for k in range(2): y = .085 + k * .045; [s.bar('iron', (cx, y + .07, Z + .004), (x, y, Z + .004), .014, .006) for x in (x0 + .03, x1 - .03)]
    n = 5 if w > .37 else 4; xs = [x0 + w * (k + 1) / (n + 1) for k in range(n)]
    for k, x in enumerate(xs):
        d = abs(k - (n - 1) / 2) / ((n - 1) / 2); top = 2.02 - .42 * round(d * 2) / 2
        if bell and .9 < top: s.bar('iron', (x, .30, Z), (x, 1.0, Z), b, b); s.bar('iron', (x, 1.46, Z), (x, top, Z), b, b)
        else: s.bar('iron', (x, .30, Z), (x, top, Z), b, b)
        s.lathe('brass', (x, top, Z), [(.0, .0), (.010, .002), (.012, .012), (.007, .024), (0, .028)][::-1], 8, 'y')            # little brass caps on the tower
    for y in ((1.02, 1.045, 1.07) if not bell else ()): s.bar('iron', (x0, y, Z + .009), (x1, y, Z + .009), .009, .006)
    # a quarter sun in the top corner by the gate
    ox, oy = (x1, RAIL) if mirror else (x0, RAIL); sg = -1 if mirror else 1
    for r in (.10, .17): s.tube('iron', [(ox + sg * r * math.sin(a), oy - r * math.cos(a), Z) for a in np.linspace(0, math.pi / 2, 8)], .005, 6)
    if bell:                                                                                          # the board that carries the bell plate
        s.span('teak', cx - .088, cx + .088, 1.0, 1.46, Z - .010, Z + .030, .006); s.span('teak', cx - .076, cx + .076, 1.012, 1.448, Z + .029, Z + .037, .005)
        s.sign('bell', (cx + .012 * 0, 1.24, Z + .0445), .13, .30, mat='signbrass', thick=.006, back='brass'); [s.screw('brass', (cx + u * .056, 1.24 + v * .141, Z + .046), .004) for u in (-1, 1) for v in (-1, 1)]
        for k, dy in enumerate((.052, -.006, -.07)): s.lathe('brass', (cx, 1.24 + dy, Z + .0445), [(.0215, 0), (.0215, .004), (.0185, .0075), (.0145, .0075), (.0145, .001)][::-1], 20)

for l in LIFTS:
    s = Shop(); x, W, g, i = l['x'], l['shaftW'], l['gateW'], LIFTS.index(l); a0, a1, g0, g1 = x - W / 2 + .001, x + W / 2 - .001, x - g / 2, x + g / 2
    for u, v in ((a0, a0 + .03), (a1 - .03, a1)): s.span('iron', u, v, .004, TOP - .004, Z - .018, Z + .018)
    for u, sg in ((g0, -1), (g1, 1)):                                                                  # gate posts: a square bar with a reed down it, stepped at the head
        p, q = sorted((u, u + sg * .04)); s.span('iron', p, q, .004, TOP - .004, Z - .022, Z + .022, .003); m = (p + q) / 2; s.bar('iron', (m, .12, Z + .023), (m, 1.95, Z + .023), .012, .008)
        for k in range(3): s.span('iron', p - .004 - .003 * k, q + .004 + .003 * k, 2.02 + .03 * k, 2.038 + .03 * k, Z - .025, Z + .027 + .003 * k)
    side(s, a0 + .03, g0 - .04, False, False); side(s, g1 + .04, a1 - .03, True, True)
    # over the gate
    s.span('iron', a0, a1, RAIL + .012, RAIL + .042, Z - .016, Z + .016); s.span('iron', a0, a1, TOP - .034, TOP - .004, Z - .016, Z + .016)
    s.span('iron', g0, g1, 2.100, 2.142, Z - .058, Z - .020)                                            # the channel the gate hangs from
    R = min(.245, g / 2 - .1); cy = DIAL_Y; xi0, xi1, yi = a0 + .03, a1 - .03, TOP - .034; m = 23
    for k in range(m):
        a = math.pi * (k + .5) / m; t = clip(x, cy, a, xi0, xi1, yi); st = R + .035; long = k % 2 == 0
        if t < st + .03: continue
        e = t if long else st + (t - st) * .62; p = lambda r: (x + r * math.cos(a), cy + r * math.sin(a), Z); s.bar('iron', p(st), p(e), .013 if long else .008, .008)
        if not long: s.lathe('brass', p(e), [(0, -.009), (.008, -.005), (.010, 0), (.008, .005), (0, .009)], 8, 'y')
    s.tube('iron', arc(x, cy, R + .035, 0, math.pi, 28), .0075, 6)
    for k in (1, 2, 3): s.bar('iron', (xi0, cy - .012 * 0 + .0, Z) if k == 1 else (xi0, cy + .0, Z), (x - R - .03, cy, Z), .012, .010) if k == 1 else None
    s.bar('iron', (x + R + .03, cy, Z), (xi1, cy, Z), .012, .010)
    # dial: a brass half drum, the face set back in it
    H = np.linspace(0, math.pi, 33); rim = lambda r: [(x + r * math.cos(a), cy + r * math.sin(a)) for a in H]
    s.press('brass', rim(R + .020), Z - .008, Z + .018); s.tube('brass', [(px, py, Z + .024) for px, py in rim(R + .012)], .009, 8); s.box('brass', (x, cy - .008, Z + .012), (2 * R + .058, .022, .040), .004)
    X, Y, PW, PH = SIGN['dial']; face = [(x + R * math.cos(a), cy + R * math.sin(a)) for a in H]; k = R / 300                 # the drawing's centre is at (320, 318), radius 300
    s._add('sign', [(u, v, Z + .0205) for u, v in face], [list(range(33))], [[((X + 320 + (u - x) / k) / SW, 1 - (Y + 318 - (v - cy) / k) / SH) for u, v in face]])
    # notices, not quite straight, none of them in the same place
    if i == 0: s.sign('gates', ((a0 + g0) / 2 - .002, 1.52, Z + .016), .30, right=(.99985, .0174, 0), up=(-.0174, .99985, 0), thick=.004)
    if i == 1: s.sign('gates', ((a0 + g0) / 2 + .004, 1.60, Z + .016), .27, thick=.004)
    if i == 2: s.sign('lean', ((a0 + g0) / 2, 1.42, Z + .016), .245, right=(.9994, -.0349, 0), up=(.0349, .9994, 0), thick=.004)
    # threshold track
    s.span('steel', g0 + .002, g1 - .002, -.030, .002, GZ - .075, GZ - .006, .003); [s.span('iron', g0 + .004, g1 - .004, .001, .0055, GZ - z - .0025, GZ - z + .0025, .001) for z in (.016, .062)]
    objs += s.objects(l['id'] + '_front.'); print(l['id'], 'front', s.tris())

    # the extra height above the beam line: tall ground floor, open terrace landing
    for name, h in (('g', 3.18 - TOP), ('t', 3.70 - TOP)):
        s = Shop(); y1 = h - .004; s.span('iron', a0, a1, y1 - .028, y1, Z - .014, Z + .014); [s.span('iron', u, v, -.004, y1, Z - .016, Z + .016) for u, v in ((a0, a0 + .03), (a1 - .03, a1))]
        n = round(W / .11); [s.bar('iron', (a0 + W * (k + .5) / n, -.004, Z), (a0 + W * (k + .5) / n, y1 - .028 if (k % 3) else y1 * .7, Z), .010, .010) for k in range(n)]
        s.bar('iron', (a0, y1 * .5, Z + .008), (a1, y1 * .5, Z + .008), .012, .006); objs += s.objects(f"{l['id']}_{name}.")

    # inside the shaft: rails, light mesh to the sides and back, angle posts. One storey of 3.4 m, from the floor up.
    s = Shop(); zb = L['SHAFT_Z0']; zc = (GZ + zb) / 2; h = 3.4
    for u in (a0 + .008, a1 - .008):
        for z in (zb + .012,): s.span('iron', u - .010, u + .010, 0, 3.10, z - .010, z + .010)
        for y in (.05, 1.05, 2.05, 3.05): s.span('iron', u - .004, u + .004, y - .014, y + .014, zb + .02, GZ - .36, .001)
        for k in range(8): z = zb + .12 + k * (GZ - .4 - zb - .12) / 7; s.bar('iron', (u, .05, z), (u, 3.05, z), .008, .008, (1, 0, 0))
    objs += s.objects(l['id'] + '_shaft.'); print(l['id'], 'shaft', s.tris())
    # guide rails for the car (T section, planed bright where the shoes run) with a fishplate at the joint, and thinner ones for the weight
    s = Shop(); w = l['cab']['w'] / 2; zr = zb + .20
    for sg in (-1, 1): xr = x + sg * (W / 2 - .02); s.span('iron', min(xr, xr - sg * .010), max(xr, xr - sg * .010), 0, 2.4, zr - .045, zr + .045); s.span('steel', min(xr - sg * .010, xr - sg * .062), max(xr - sg * .010, xr - sg * .062), 0, 2.4, zr - .008, zr + .008); s.box('iron', (xr - sg * .004, 0.0, zr), (.022, .22, .078), .002); s.box('iron', (xr - sg * .012, 1.3, zr), (.018, .05, .15), .002)
    for z in (-4.52, -5.62): xr = x - W / 2 + .058; s.span('steel', xr - .02, xr + .02, 0, 2.4, z - .006, z + .006)
    objs += s.objects(l['id'] + '_rail.')
    # what you see between floors: the slab, faced with board-marked concrete, a steel lip under it
    for name, y0, y1 in (('slab', 2.66, 3.386), ('slabg', 3.00, 4.186), ('slabt', 3.56, 3.99)):
        s = Shop(); s.span('concrete', a0 + .002, a1 - .002, y0 + .02, y1, GZ - .062, GZ - .032, .004); s.span('iron', a0 + .002, a1 - .002, y0, y0 + .022, GZ - .067, GZ - .030, .003); objs += s.objects(f"{l['id']}_{name}.")
ship(objs, 'cage')
