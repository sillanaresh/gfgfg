"""Above the top floor: three winding machines from three decades. And what hangs down the shafts: counterweights, and buffers in the pit.
Run: .context/bin/bl studio/lifts/machine.py"""
import sys, math, numpy as np
sys.path.insert(0, 'studio/lifts'); sys.path.insert(0, 'studio')
from kit import *
L = layout(); blkit.clean(); objs = []; Y0 = L['HEAD_Y']; YS = Y0 + 1.05; PI = math.pi
for i, l in enumerate(L['LIFTS']):
    id, x, W = l['id'], l['x'], l['shaftW']; zc = L['CAB_FRONT_Z'] - l['cab']['d'] / 2; cwx = x - W / 2 + .06; xs, r = (x + cwx) / 2, (x - cwx) / 2; hue = ('green', 'cream', 'orange')[i]
    s = Shop()
    for z in (zc - .24, zc + .24):                                                 # two girders on concrete blocks, and a bearing stand on each
        s.span('iron', xs - r - .25, xs + 1.25, Y0 + .14, Y0 + .155, z - .06, z + .06); s.span('iron', xs - r - .25, xs + 1.25, Y0 + .325, Y0 + .34, z - .06, z + .06); s.span('iron', xs - r - .25, xs + 1.25, Y0 + .155, Y0 + .325, z - .006, z + .006, .001)
        for u in (xs - r - .12, xs + 1.10): s.span('concrete', u - .13, u + .13, Y0 + .001, Y0 + .14, z - .11, z + .11, .010)
        s.on((0, 0, z)); s.press(hue, [(xs - .24, Y0 + .34), (xs + .24, Y0 + .34), (xs + .24, Y0 + .40), (xs + .085, YS - .02), (xs - .085, YS - .02), (xs - .24, Y0 + .40)], -.04, .04, back=True); s.on()
        s.rod(hue, (xs, YS, z - .055), (xs, YS, z + .055), .085, 20); s.rod('brass', (xs, YS + .08, z), (xs, YS + .13, z), .018, 10, .022); s.rod('steel', (xs, YS, z - .085), (xs, YS, z + .085), .036, 14)
        for u in (-.19, .19): s.rod('steel', (xs + u, Y0 + .40, z), (xs + u, Y0 + .43, z), .016, 6)
    zf = zc + .46; mx = xs + .40; my = Y0 + .62                                       # worm box, brake drum, motor: all on one shaft, in front
    s.span(hue, xs - .22, xs + .22, my - .20, my + .16, zf - .12, zf + .12, .02); s.rod(hue, (xs, YS, zc + .28), (xs, YS, zf + .13), .20, 24); s.rod(hue, (xs, YS, zf + .13), (xs, YS, zf + .15), .15, 24, .13); [s.rod('steel', (xs + .165 * math.cos(a), YS + .165 * math.sin(a), zf + .13), (xs + .165 * math.cos(a), YS + .165 * math.sin(a), zf + .145), .012, 6) for a in np.arange(8) * PI / 4]
    s.span('iron', xs - .3, xs + 1.22, Y0 + .34, Y0 + .40, zf - .16, zf + .14, .006); s.rod('steel', (xs + .22, my, zf), (mx + .20, my, zf), .026, 12); s.rod('steel', (mx - .02, my, zf), (mx + .08, my, zf), .125, 28)
    m0, m1 = mx + .20, mx + (.76, .68, .58)[i]; R = (.205, .18, .15)[i]; s.rod(hue, (m0, my, zf), (m1, my, zf), R, 28)
    if i == 0: [s.lathe(hue, (m, my, zf), [(R + .018, -.03), (R + .026, 0), (R + .018, .03)], 28, 'x') for m in (m0 + .04, m1 - .04)]; s.lathe('brass', (m0 - .012, my, zf), [(0, -.02), (.06, -.018), (.10, 0), (.12, .012)], 20, 'x', flip=False)
    else: [s.span(hue, m0 + .03, m1 - .06, my + (R + .008) * math.sin(a) - .004, my + (R + .008) * math.sin(a) + .004, zf + (R + .008) * math.cos(a) - .012, zf + (R + .008) * math.cos(a) + .012, .001) for a in np.linspace(-1.2, 1.9, 15)]
    s.rod('black', (m1, my, zf), (m1 + .05, my, zf), R * .92, 28, R * .8); s.span(hue, m0 + .08, m1 - .1, Y0 + .40, my - R * .6, zf - .13, zf + .13, .006); s.span('black', m0 + .12, m0 + .28, my + R - .01, my + R + .09, zf - .06, zf + .06, .006)
    s.tube('black', [(m0 + .20, my + R + .09, zf), (m0 + .20, my + R + .3, zf - .1), (m0 + .22, my + R + .45, zf - .5), (m0 + .22, my + R + .5, -6.12)], .013, 6)
    s.sign('maker', ((m0 + m1) / 2, my + .02, zf + R + .004), .17, mat='signbrass', thick=.003, back='brass')
    s.span('black', mx - .06, mx + .12, my + .26, my + .36, zf - .05, zf + .05, .008); s.rod('steel', (mx + .03, my + .20, zf), (mx + .03, my + .27, zf), .014, 8)                    # brake magnet
    for u in (x, cwx): [s.span('iron', u - .09, u + .09, Y0 + .001, Y0 + .05, zc + a - .008, zc + a + .008) for a in (-.09, .09)] and [s.span('iron', u + a - .008, u + a + .008, Y0 + .001, Y0 + .05, zc - .082, zc + .082) for a in (-.09, .09)]
    gx, gz = x + W / 2 - .12, zc - .30; s.span('iron', gx - .10, gx + .10, Y0 + .001, Y0 + .03, gz - .10, gz + .10); s.rod(hue, (gx, Y0 + .03, gz), (gx, Y0 + .34, gz), .05, 14, .03)                 # governor stand
    objs += s.objects(f'{id}_base.')

    s = Shop()                                                                     # the wheel. origin at its middle, axle along z
    s.lathe('steel', (0, 0, 0), [(r - .035, -.062), (r + .012, -.062), (r + .012, -.054)] + [p for k in range(4) for p in ((r + .010, -.052 + .026 * k), (r - .005, -.046 + .026 * k), (r - .005, -.034 + .026 * k), (r + .010, -.028 + .026 * k))] + [(r + .012, .054), (r + .012, .062), (r - .035, .062)], 48, smooth=False)
    s.lathe(hue, (0, 0, 0), [(r - .035, .062), (r - .055, .050), (r - .055, -.050), (r - .035, -.062)], 48); s.rod(hue, (0, 0, -.085), (0, 0, .085), .095, 24); s.rod('steel', (0, 0, -.12), (0, 0, .12), .05, 16); n = (6, 5, 4)[i]
    for k in range(n):
        a = 2 * PI * k / n
        if i == 0:
            t = np.linspace(0, 1, 9); rr = .08 + (r - .13) * t; b = a + .42 * np.sin(t * PI) ; pts = [(q * math.cos(c), q * math.sin(c), 0) for q, c in zip(rr, b)]; [s.bar(hue, p, q, .062 - .022 * e / 8, .05, c=.006) for e, (p, q) in enumerate(zip(pts, pts[1:]))]
        else: s.bar(hue, (.07 * math.cos(a), .07 * math.sin(a), 0), ((r - .045) * math.cos(a), (r - .045) * math.sin(a), 0), (.058, .10)[i - 1], .045, c=.006)
        s.rod('steel', (.065 * math.cos(a), .065 * math.sin(a), .085), (.065 * math.cos(a), .065 * math.sin(a), .10), .010, 6)
    s.span('white', r - .050, r - .036, -.05, .05, .0625, .066, .001); objs += s.objects(f'{id}_wheel.')

    s = Shop(); s.box('black', (0, 0, 0), (.032, .16, .07), .006); s.bar(hue, (-.022 * 0 + .020, -.20, 0), (.020, .27, 0), .026, .03); objs += s.objects(f'{id}_shoe.')               # one brake arm, middle of the lining at the origin, drum on its left
    s = Shop(); s.rod('steel', (0, 0, 0), (0, .20, 0), .010, 8); s.rod('brass', (0, .19, 0), (0, .215, 0), .022, 12); objs += s.objects(f'{id}_gov.')

    s = Shop(); H = (2.1, 1.8, 1.5)[i]; dz = (1.0, .95, .9)[i] / 2; stack = (1.62, 1.3, .92)[i]                             # counterweight: a frame full of iron, bottom at the origin
    for z in (-dz, dz): s.span('iron', -.036, .036, 0, H - .08, z - .022, z + .022, .003)
    s.span('iron', -.040, .040, 0, .09, -dz - .02, dz + .02, .003); s.span('iron', -.040, .040, H - .17, H - .06, -dz - .02, dz + .02, .003); n = round(stack / .118)
    for k in range(n): h = stack / n; s.span('weight', -.034 + .003 * (k % 3 == 1), .034 - .002 * (k % 4 == 2), .092 + h * k, .092 + h * (k + 1) - .004, -dz + .024, dz - .024, .007)
    [s.rod('steel', (0, .09, z), (0, H - .16, z), .010, 8) for z in (-dz * .5, dz * .5)] if False else None; [s.rod('steel', (0, H - .06, z), (0, H + .10, z), .012, 8, .008) for z in (-.039, -.013, .013, .039)]; [s.box('black', (0, y, sg * (dz + .034)), (.05, .10, .03), .003) for y in (.06, H - .11) for sg in (-1, 1)]; objs += s.objects(f'{id}_cw.')

    s = Shop(); P = L['PIT_Y']                                                       # springs in the pit
    for bx, bz, br, bh in ((x - .25, zc, .075, .62), (x + .25, zc, .075, .62), (cwx, zc, .03, .5)): t = np.linspace(0, 1, 60); s.tube('iron', [(bx + br * math.cos(q * 2 * PI * 6), P + .06 + bh * q, bz + br * math.sin(q * 2 * PI * 6)) for q in t], .011, 6); s.span('iron', bx - br - .03, bx + br + .03, P + .002, P + .06, bz - br - .03, bz + br + .03); s.rod('steel', (bx, P + .06 + bh, bz), (bx, P + .085 + bh, bz), br + .012, 14)
    objs += s.objects(f'{id}_pit.')

s = Shop(); bx, by, z = .1, Y0 + 1.35, -6.10                                          # slate board, with every wire that was ever added
s.span('black', bx - .95, bx + .95, by - .45, by + .45, z, z + .03, .004); [s.span('iron', bx + u - .02, bx + u + .02, Y0, by + .5, z - .03, z, .002) for u in (-.9, .9)]
for k in range(3):
    for j in range(5): u, v = bx - .70 + .62 * k + .085 * j, by + .22; s.span('black', u - .032, u + .032, v - .06, v + .06, z + .03, z + .075, .004); s.span('brass', u - .022, u + .022, v - .012, v + .012, z + .075, z + .084, .002); s.rod('brass', (u, v - .06, z + .035), (u, v - .13, z + .035), .004, 6)
    u = bx - .53 + .62 * k; s.lathe('brass', (u, by - .10, z + .03), [(.075, 0), (.075, .025), (.068, .03), (.062, .024)][::-1], 24); s.lathe('white', (u, by - .10, z + .05), [(.0, .001), (.063, .001)][::-1], 24); [s.rod('ivoryw', (u + .12 * a, by - .30, z + .03), (u + .12 * a, by - .30, z + .06), .028, 14, .022) for a in (-1, 0, 1)]
objs += s.objects('board.'); ship(objs, 'machine')
