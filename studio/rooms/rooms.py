"""Sixteen rooms, each with one person's life in it. Game metres; x across, z back from the cut face (0) to the wall (-6.2)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import Room, g_box, g_cyl, g_lathe, g_pillow, g_surf, g_tube, g_plate, noise2, spline
ALL = []
def room(rid, title):
    def deco(fn): ALL.append((rid, title, fn)); return fn
    return deco
BACK = -6.18
# ---------------------------------------------------------------- things every house has
def rug(R, x, z, w, d, tint, edge=None, m='carpet', ry=0):
    with R.at(x, 0, z, ry): R.box(m, 0, .002, 0, w, .012, d, tint=tint, c=.004); (R.box('linen', 0, .004, 0, w - .22, .0125, d - .22, tint=edge, c=.002), R.box(m, 0, .006, 0, w - .34, .0125, d - .34, tint=tint, c=.002)) if edge else None
def table(R, x, z, w, d, h=.75, m='teak', tint='#ffffff', leg=.05, ry=0, cloth=None):
    with R.at(x, 0, z, ry):
        R.box(m, 0, h - .035, 0, w, .035, d, tint=tint); R.box(m, 0, h - .13, d / 2 - .06, w - .12, .095, .02, tint=tint); R.box(m, 0, h - .13, -d / 2 + .06, w - .12, .095, .02, tint=tint)
        for sx in (-1, 1):
            for sz in (-1, 1): R.box(m, sx * (w / 2 - leg), 0, sz * (d / 2 - leg), leg, h - .035, leg, tint=tint)
        if cloth: drape(R, 0, h + .002, 0, w + .02, d + .02, .24, cloth)
def drape(R, x, y, z, w, d, fall, tint, m='linen'):
    n = 25; u = np.linspace(-1, 1, n); X, Z = np.meshgrid(u, u, indexing='ij'); ex, ez = w / 2 + fall, d / 2 + fall; px, pz = X * ex, Z * ez; ox, oz = np.maximum(0, abs(px) - w / 2), np.maximum(0, abs(pz) - d / 2); dn = np.maximum(ox, oz)
    q = .10 * dn / max(fall, .01) * (1 + .8 * np.sin(px * 17) * np.cos(pz * 15)); P = np.stack([np.clip(px, -w / 2, w / 2) + np.sign(px) * np.minimum(ox, 1) * .12 + np.sign(px) * q * (ox > 0) * .25, -dn, np.clip(pz, -d / 2, d / 2) + np.sign(pz) * oz * .12 + np.sign(pz) * q * (oz > 0) * .25], 2)
    R.put(m, g_surf(P, flip=True), x, y, z, tint=tint, both=True)
def shelf(R, x, z, w, h, d, n, m='teak', tint='#ffffff', back=True, ry=0, y=0):
    with R.at(x, y, z, ry):
        for s in (-1, 1): R.box(m, s * (w / 2 - .0125), 0, 0, .025, h, d, tint=tint)
        for i in range(n): R.box(m, 0, .04 + i * (h - .07) / (n - 1), 0, w - .05, .024, d, tint=tint)
        if back: R.box(m, 0, 0, -d / 2 + .006, w - .04, h, .012, tint=tint)
    return [.064 + i * (h - .07) / (n - 1) + y for i in range(n)]
def books(R, x, y, z, w, h=.24, part=None, d=.16, ry=0, pic='spines'):
    a = part if part is not None else R.rng.random() * .6; b = min(1, a + w / (h * 4)); R.pic(pic, x, y + h / 2, z + d / 2, w, h, ry=ry, part=(a, 0, b, 1)); R.box('paper', x, y, z, w, h * .74, d - .012, tint='#4a382b', ry=ry, c=0)
def frame(R, pic, x, y, w, h, tint='#6b3f22', z=BACK, ry=0, m='teak', b=.03, rz=0, x_wall=None):
    with R.at(x if x_wall is None else x_wall, y, z, ry, 0, rz): R.box(m, 0, -h / 2 - b, .011, w + 2 * b, h + 2 * b, .022, tint=tint, c=.006); R.pic(pic, 0, 0, .0235, w, h)
def clock(R, face, x, y, r, tint='#6b3f22', z=BACK, m='teak'):
    with R.at(x, y, z): R.cyl(m, 0, 0, 0, r, .05, 28, rx=90, tint=tint); R.pic(face, 0, 0, .0515, r * 1.72, r * 1.72)
def pendant(R, x, z, drop=.55, tint='#2f6f66', r=.19, glow='#ffd9a0', kind='shade', name='room'):
    y = R.h - drop; R.tube('metal', [(x, R.h, z), (x, y + .13, z)], .004, 6, tint='#1c1815'); R.cyl('metal', x, R.h - .03, z, .045, .03, 14, tint='#d9d0ba')
    if kind == 'shade': R.lathe('metal', x, y, z, [(r, 0), (r * .92, .03), (r * .5, .09), (r * .2, .13), (.02, .15)], 24, tint=tint, both=True); R.glow(g_lathe([(0, -.02), (.03, -.01), (.036, .03), (.02, .07)], 12), x, y, z, tint=glow)
    elif kind == 'globe': R.glow(g_lathe([(.0, -.14), (.08, -.115), (.13, -.05), (.14, 0), (.12, .07), (.05, .12)], 20), x, y, z, tint=glow)
    elif kind == 'paper': R.glow(g_lathe([(.06, -.17), (.15, -.12), (.2, 0), (.15, .12), (.06, .17)], 20), x, y, z, tint=glow)
    else: R.glow(g_lathe([(0, -.05), (.03, -.03), (.034, 0), (.015, .05)], 12), x, y, z, tint=glow)
def tube_light(R, x, y, z, w=1.2, ry=0): R.box('metal', x, y, z, w + .1, .05, .045, tint='#e4e0d0', ry=ry); R.glow(g_cyl(.017, w, 10), x - w / 2 * math.cos(math.radians(ry)), y + .02, z + .045, rz=-90, tint='#eaf6ff')
def fan(R, x, z, drop=.42, tint='#d9cfb8'):
    y = R.h - drop; R.tube('metal', [(x, R.h, z), (x, y + .05, z)], .012, 8, tint=tint); R.lathe('metal', x, R.h - .06, z, [(.02, 0), (.07, .03), (.075, .06)], 16, tint=tint)
    with R.node('fan', x, y, z, share='fan-' + tint, spin=1):
        R.lathe('metal', 0, -.05, 0, [(0, -.02), (.05, -.02), (.11, .01), (.115, .06), (.08, .1), (0, .1)], 20, tint=tint)
        for i in range(3): a = i * 120; c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); R.box('metal', c * .16, -.005, -s * .16, .14, .006, .03, ry=a, tint='#5b5348'); R.box('metal', c * .41, -.006, -s * .41, .44, .007, .125, ry=a, rx=9, tint=tint)
def curtain(R, x, z, w, h, y, tint, m='linen', ry=0, gather=.05):
    n = max(12, int(w * 34)); u = np.linspace(0, 1, n); v = np.linspace(0, 1, 7); U, V = np.meshgrid(u, v, indexing='ij'); P = np.stack([(U - .5) * w * (1 - .10 * np.sin(V * math.pi)), -V * h, gather * np.sin(U * w * 42) * (.6 + .4 * V) + .02 * np.sin(U * 9 + V * 3)], 2); R.put(m, g_surf(P, flip=True), x, y, z, ry, tint=tint, both=True, shade=lambda p: .82 + 3.2 * np.clip(p[:, 2] if ry == 0 else 0 * p[:, 0], -.05, .05))
def bed(R, x, z, w=.95, l=1.95, sheet='#e8dfca', blanket='#7a3b34', ry=0, pillow='#f1ead9', m='linen', frame_='teak'):
    with R.at(x, 0, z, ry):
        for sx in (-1, 1):
            for sz in (-1, 1): R.box(frame_, sx * (w / 2 - .03), 0, sz * (l / 2 - .03), .06, .5 if sz > 0 else .92, .06)
        R.box(frame_, 0, .28, 0, w, .08, l); R.box(frame_, 0, .55, -l / 2 + .03, w - .1, .28, .03); R.put('linen', g_pillow(w - .06, .15, l - .1, 24, 10, .28), 0, .35, 0, tint=sheet); R.put(m, g_pillow(w * .58, .13, .36, 18, 8, .5, crease=.012), 0, .47, -l / 2 + .28, tint=pillow)
        if blanket: drape(R, 0, .505, l * .14, w - .02, l * .62, .17, blanket, 'carpet')
def washing(R, a, b, y, items, sag=.12):
    n = len(items); pts = [(a[0] + (b[0] - a[0]) * t, y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 13)]; R.tube('linen', pts, .004, 5, tint='#b9ac92'); ry = -math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    for i, (w, h, tint, m) in enumerate(items): t = (i + .5) / n; curtain(R, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w, h, y - sag * 4 * t * (1 - t), tint, m, ry, .018)
def stack(R, x, y, z, n, tint=None, w=.24, d=.17, m='paper'):
    for i in range(n): h = R.rng.uniform(.018, .045); R.box(m, x + R.rng.uniform(-.02, .02), y, z + R.rng.uniform(-.02, .02), w * R.rng.uniform(.85, 1.1), h, d * R.rng.uniform(.85, 1.1), ry=R.rng.uniform(-16, 16), tint=tint or R.rng.choice(['#7b2d20', '#23413a', '#1f3350', '#8b6a34', '#a9977a', '#c9b98f', '#45233a']), c=.003); y += h
    return y
def jar(R, x, y, z, fill, r=.07, h=.17): R.glass(g_lathe([(0, 0), (r, 0), (r, h * .8), (r * .7, h)], 14), x, y, z); R.lathe('gloss', x, y + .004, z, [(0, 0), (r * .92, 0), (r * .92, h * .62), (0, h * .64)], 12, tint=fill); R.cyl('metal', x, y + h, z, r * .74, .022, 14, tint='#b3261a')
def tin(R, x, y, z, r, h, tint, m='metal'): R.cyl(m, x, y, z, r, h, 16, tint=tint)
def steel_pots(R, x, y, z, n, top=.13):
    for i in range(n): r = top * (1 - i * .16); R.lathe('steel', x, y, z, [(r * .8, 0), (r, .02), (r * .96, r * .9), (r * 1.06, r * .92), (r * 1.06, r * .95), (0, r * .97)], 20, tint='#ffffff'); y += r * .95
def bench(R, x, z, w, ry=0, tint='#7c8f7e'): R.scan('painted_wooden_bench', x, 0, z, ry, (w / 1.16, 1, 1), tint=tint)

# ---------------------------------------------------------------- G
@room('GW', 'Cafe Firoza')
def cafe(R):
    x0 = R.x0
    for i, (x, z) in enumerate([(-10.1, -1.5), (-8.0, -1.35), (-10.2, -3.6), (-7.9, -3.45)]):
        R.lathe('metal', x, 0, z, [(.2, 0), (.2, .02), (.05, .05), (.03, .1), (.03, .66), (.12, .71), (0, .72)], 18, tint='#23201d'); R.cyl('marble', x, .72, z, .37, .025, 32, tint='#f4f0e6'); R.scan('teacup', x + .1, .745, z + .05, 40 * i); R.scan('saucer', x + .1, .743, z + .05); R.scan('sugar', x - .12, .745, z - .08); 
        for a in (20 + 30 * i, 205 + 20 * i): bentwood(R, x + .62 * math.sin(math.radians(a)), z + .62 * math.cos(math.radians(a)), a + 180)
    # counter with jars, till, cat
    R.box('teak', -7.05, 0, -5.2, 3.1, 1.02, .55); R.box('marble', -7.05, 1.02, -5.2, 3.2, .035, .64, tint='#f4f0e6'); [R.box('walnut', -8.3 + i * .62, .12, -4.918, .52, .78, .02, tint='#e8c9a8') for i in range(5)]
    for i in range(7): jar(R, -8.45 + i * .235, 1.055, -5.3, ['#c98a3c', '#e8c27a', '#7a4323', '#f0d9a8', '#b3541e', '#d9a066', '#5b3420'][i], .085, .22)
    R.scan('CashRegister_01', -6.05, 1.055, -5.2, 0, .72); R.scan('concrete_cat_statue', -5.45, 1.055, -5.15, -25, 1.0, tint='#d98f4e')
    ys = shelf(R, -7.05, BACK + .16, 3.1, 1.15, .28, 3, y=1.75); [jar(R, -8.42 + i * .3, y, BACK + .16, R.rng.choice(['#c98a3c', '#b3261a', '#7a4323', '#e3c23a', '#2f7d4a']), .08, .24) if R.rng.random() < .75 else tin(R, -8.42 + i * .3, y, BACK + .16, .085, .22, R.rng.choice(['#8c2a1e', '#1f5c5a', '#d9a441'])) for y in ys[:2] for i in range(10)]
    R.pic('menu', -7.05, 3.22, BACK + .02, 2.6, .58); frame(R, 'rules', -9.35, 2.3, 1.02, 1.5, '#8a5a34'); R.scan('ornate_mirror_01', -10.75, 1.45, BACK, 0, 1.7); clock(R, 'clock_a', -10.72, 3.18, .24)
    fan(R, -9.9, -2.6, .75); fan(R, -7.2, -2.6, .75); [pendant(R, x, -4.2, .9, '#e8e0cc', .15, kind='globe') for x in (-9.0, -5.7)]; R.scan('pot_big', -5.2, 0, -.55, 0, .8, tint='#c98a4e'); R.scan('plant_big', -5.2, .24, -.55, 40, 1.0)
def bentwood(R, x, z, ry, tint='#a8623a'):
    with R.at(x, 0, z, ry):
        R.cyl('teak', 0, .44, 0, .2, .03, 24, tint=tint); a = np.linspace(0, 2 * math.pi, 25)[:-1]; R.tube('teak', np.stack([.165 * np.cos(a), a * 0 + .25, .165 * np.sin(a)], 1), .008, 6, closed=True, tint=tint)
        for s in (-1, 1): R.tube('teak', [(s * .15, .44, .14), (s * .19, 0, .19)], .014, 7, tint=tint); R.tube('teak', [(s * .15, .44, -.14), (s * .19, 0, -.2)], .014, 7, tint=tint)
        R.tube('teak', [(-.17, .44, -.12), (-.18, .7, -.2), (-.12, .88, -.23), (0, .92, -.24), (.12, .88, -.23), (.18, .7, -.2), (.17, .44, -.12)], .014, 7, smooth=4, tint=tint); R.tube('teak', [(-.09, .45, -.15), (-.09, .66, -.2), (0, .8, -.225), (.09, .66, -.2), (.09, .45, -.15)], .010, 6, smooth=4, tint=tint)
@room('GE', 'Bhojwani Sarees')
def sarees(R):
    for i in range(5):
        x = 7.55 + i * 1.3; ys = shelf(R, x, BACK + .2, 1.26, 3.05, .4, 7, tint='#ecd9c0'); [books(R, x, y, BACK + .2, 1.18, .37, R.rng.random() * .3, .3, pic='bolts') for y in ys[:-1]]
    R.pic('bhojwani', 10.3, 3.48, BACK + .05, 2.6, .56); R.box('linen', 10.4, 0, -3.0, 5.4, .16, 3.3, tint='#f2ecdd', c=.05)
    for x, z, w in ((8.3, -4.35, .9), (9.6, -4.4, .9), (11.0, -4.4, .9), (12.4, -4.35, .9)): R.put('linen', g_pillow(w, .24, .24, 20, 10, .75), x, .16, z, tint='#f5efe0')
    cols = ['#c2185b', '#e08a1e', '#157a6e', '#f1c232', '#4a2a7b', '#7b1f33', '#1f5c9c']
    for i, (x, z, a) in enumerate([(8.6, -2.6, 10), (10.1, -2.0, -14), (11.7, -2.7, 24), (12.4, -1.9, -30)]):
        n = 26; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, 9), indexing='ij'); P = np.stack([(u - .5) * 1.35, .018 + .05 * np.abs(np.sin(u * 17 + v * 2)) * u + .02 * noise2(u * 5, v * 4, i) + .02, (v - .5) * .72 + .08 * np.sin(u * 5)], 2); R.put('silk', g_surf(P, flip=True), x, .16, z, a, tint=cols[i], both=True); R.put('silk', g_surf(P[:, :2] * [1, 1, 1] + [0, .004, 0], flip=True), x, .162, z, a, tint='#e3b95e', both=True)
        [R.box('silk', x + .72 * math.cos(math.radians(a)), .16 + j * .035, z - .72 * math.sin(math.radians(a)), .34, .034, .26, ry=a + j * 5, tint=cols[(i + j) % 7]) for j in range(5)]
    R.box('gloss', 7.4, 0, -3.4, .5, .95, 1.6, tint='#e8dcc0'); R.scan('CashRegister_01', 7.4, .95, -3.8, 90, .6); fan(R, 9.0, -2.7, .7); fan(R, 11.8, -2.7, .7); tube_light(R, 10.4, 3.15, BACK + .5, 1.6); R.scan('wooden_ladder', 13.1, 0, -5.4, -90, 1.4)
    for x in (13.25, 13.25): curtain(R, x + .3, -3.6, .5, 1.75, 2.55, '#7b1f33', 'silk', 90)

# ---------------------------------------------------------------- 1
@room('1W', "The hoarding painter's studio")
def painter(R):
    with R.at(-8.35, .28, BACK + .12, 0, -3): R.box('pale', 0, 0, -.03, 3.3, 2.62, .04, tint='#c9a97c'); R.pic('hoarding', 0, 1.31, .0, 3.2, 2.55)
    for x in (-9.75, -7.0): R.scan('wooden_ladder', x, 0, -5.0, 90, (1.1, 1.05, 1.0))
    R.box('planks', -8.38, 1.36, -5.0, 3.2, .045, .3, tint='#d9b98c'); cols = ['#d8421f', '#f0a02a', '#16515a', '#f4ecd8', '#1d1030', '#d9577a', '#ffe46b', '#2f7d4a']
    for i, (x, y, z) in enumerate([(-9.1, 1.405, -5.0), (-8.8, 1.405, -4.95), (-7.6, 1.405, -5.02), (-9.9, 0, -3.6), (-9.6, 0, -3.3), (-9.98, 0, -3.15), (-7.2, 0, -3.9), (-6.9, 0, -3.7), (-7.0, 0, -4.1), (-10.6, 0, -4.8), (-10.6, .19, -4.8)]): c = cols[i % 8]; R.cyl('metal', x, y, z, .085, .185, 18, tint='#cfc9bb'); R.cyl('gloss', x, y + .176, z, .078, .012, 18, tint=c); R.tube('gloss', [(x + .086, y + .185, z), (x + .087, y + .12, z + .01), (x + .087, y + .05, z + .012)], .009, 5, tint=c)
    r = R.np
    for i in range(46): x, z = r.uniform(-10.9, -5.6), -abs(r.normal(4.2, 1.1)); R.cyl('gloss', x, .001, max(z, -5.9), r.uniform(.012, .07), .0025, 9, tint=cols[r.integers(8)], c=.0005)
    table(R, -5.7, -5.0, .95, .7, .78, 'planks', '#cfae84'); [tin(R, -5.95 + i * .16, .78, -5.05 + .1 * (i % 2), .05, .13, cols[i]) for i in range(5)]; R.cyl('steel', -5.42, .78, -4.85, .05, .14, 14); [R.tube('teak', [(-5.42, .8, -4.85), (-5.42 + .05 * math.cos(i * 2), 1.12, -4.85 + .05 * math.sin(i * 2))], .006, 5, tint=['#e8c27a', '#7b2d20', '#23413a'][i % 3]) for i in range(5)]
    R.scan('wooden_stool_01', -7.9, 0, -2.5, 20); R.scan('cardboard_box_01', -5.4, 0, -3.4, 30); R.scan('wooden_bucket_01', -10.8, 0, -1.6, 0, .8); frame(R, 'poster1', -10.95, 1.75, .62, .9, '#2a211c', b=.012); R.pic('poster2', -5.3, 1.85, BACK + .012, .62, .88, rz=2); [R.pic('photo%d' % i, -5.8 + .2 * i, 2.62, BACK + .012, .15, .19, rz=R.rng.uniform(-6, 6)) for i in (5, 6, 7)]
    R.box('pale', -10.4, 0, -3.9, .04, 1.5, 1.1, rz=-12, tint='#d8c19a'); pendant(R, -8.4, -3.2, .5, '#3f5a52', .24); drape(R, -6.1, .5, -2.0, .5, .4, .35, '#b9ac92'); R.scan('chinese_stool', -6.1, 0, -2.0, 0, .8)
@room('1E', "Dr. Kulkarni's clinic")
def clinic(R):
    R.box('metal', 8.25, 0, -4.9, .05, 1.85, .05, tint='#e8efe8'); [R.box('metal', 9.5, y, -4.9, 2.5, .025, .025, tint='#dfe6de') for y in (1.82, .1)]; [curtain(R, 8.7 + i * .82, -4.9, .78, 1.55, 1.8, '#a9cfc4') for i in range(3)]; R.box('metal', 10.72, 0, -4.9, .03, 1.85, .05, tint='#e8efe8')
    R.box('metal', 9.4, .55, -5.6, 1.85, .05, .65, tint='#e8efe8'); [R.box('metal', 9.4 + sx * .85, 0, -5.6 + sz * .27, .035, .55, .035, tint='#e8efe8') for sx in (-1, 1) for sz in (-1, 1)]
    R.scan('metal_office_desk', 12.0, 0, -4.5, 0, (.72, 1, .8), tint='#c9d6c9'); bentwood(R, 12.1, -5.35, 0); bentwood(R, 11.2, -3.55, 160); R.scan('desk_lamp_arm_01', 12.55, .79, -4.6, 0, .62, tint='#b9d9cf'); R.scan('vintage_microscope', 11.55, .79, -4.6, 25); R.scan('clipboard', 12.0, .79, -4.35, 12); stack(R, 12.35, .79, -4.3, 4); R.scan('medical_box', 11.1, .55, -5.75, 0, .8)
    R.pic('eyechart', 11.15, 1.75, BACK + .012, .55, .84); frame(R, 'anatomy', 12.0, 1.9, .66, .93, '#2a211c', b=.015); frame(R, 'certificate', 12.72, 1.95, .36, .45); R.scan('wall_clock', 11.55, 2.62, BACK + .03, 0, 1.1); R.scan('wheelchair_01', 7.75, 0, -3.3, 60, .95); R.scan('vintage_crutches_01', 7.15, 0, -5.9, 0, .95, rz=5)
    bench(R, 9.6, -1.2, 2.1, 180, '#8fb0a2'); 
    with R.at(8.1, 0, -5.75): R.box('metal', 0, 0, 0, .42, .1, .42, tint='#e8efe8'); R.box('metal', 0, .1, -.16, .07, 1.35, .05, tint='#e8efe8'); R.box('steel', 0, 1.42, -.15, .46, .05, .03); R.box('brass', .1, 1.4, -.13, .04, .1, .04)
    with R.at(12.95, 0, -2.9): R.box('metal', 0, 0, 0, .5, 1.75, .9, tint='#dfe8de'); [R.box('gloss', -.256, .1 + i * .55, 0, .012, .5, .82, tint='#bcd3ca') for i in range(3)]
    tube_light(R, 10.3, 2.75, BACK + .06, 1.3); fan(R, 10.4, -2.6); jar(R, 11.75, .79, -4.62, '#e8efe8', .045, .12)

# ---------------------------------------------------------------- 2
@room('2W', "Philomena D'Souza's music room")
def musicroom(R):
    rug(R, -8.1, -3.0, 3.3, 2.3, '#8c3a44', '#d9b98c'); R.scan('Sofa_01', -9.6, 0, -4.9, 12, 1.1, tint='#c98a93'); R.scan('ArmChair_01', -10.4, 0, -2.5, 65, 1.0, tint='#8fa58c'); R.scan('side_table_tall_01', -10.75, 0, -5.55, 0, 1.0); R.scan('vintage_oil_lamp', -10.75, .76, -5.55, 0, .8); R.scan('small_wooden_table_01', -9.1, 0, -3.3, 8)
    R.scan('teapot', -9.2, .53, -3.3, 60); R.scan('teacup', -8.9, .53, -3.2, 10); [R.scan('teaplate', -9.0, .53, -3.45)]
    for i, (x, z, a) in enumerate([(-7.55, -3.0, 15), (-6.75, -3.4, -18)]):
        with R.at(x, 0, z, a): R.tube('metal', [(0, .02, 0), (0, 1.05, 0)], .011, 7, tint='#1c1815'); [R.tube('metal', [(0, .22, 0), (.26 * math.cos(q), .01, .26 * math.sin(q))], .008, 5, tint='#1c1815') for q in (.5, 2.6, 4.7)]; R.box('teak', 0, 1.05, 0, .5, .36, .015, rx=-22); R.pic('music', -.12, 1.24, -.045, .24, .31, rx=-22); R.pic('music', .13, 1.24, -.045, .24, .31, rx=-22)
        bentwood(R, x + .1, z + .75, a + 180)
    ys = shelf(R, -10.5, BACK + .17, 1.6, 2.0, .3, 6); [books(R, -10.5 + R.rng.uniform(-.1, .1), y, BACK + .17, 1.25, .26) for y in ys[:-1]]; R.scan('mantel_clock_01', -10.7, 2.02, BACK + .17); R.scan('marble_bust_01', -10.1, 2.02, BACK + .17, 0, .75)
    # where the piano will go: a clean patch of wall, a stool that is ready
    R.scan('chinese_stool', -6.5, 0, -4.9, 0, .8, tint='#8a5a44'); [frame(R, p, x, y, w, h, t) for p, x, y, w, h, t in (('wedding', -8.9, 1.95, .4, .53, '#a97c3c'), ('photo4', -8.35, 2.15, .24, .3, '#2a211c'), ('photo9', -8.35, 1.72, .24, .3, '#6b3f22'), ('music', -7.85, 1.95, .3, .4, '#a97c3c'))]
    with R.at(-5.55, 0, -5.6): table(R, 0, 0, .7, .45, .8); [R.lathe('teak', -.2 + .2 * i, .8, 0, [(.06, 0), (.055, .03), (.022, .2), (0, .21)], 4, tint='#d9a87c') for i in range(3)]
    for z in (-4.62, -2.38): curtain(R, -11.38, z, .5, 1.85, 2.55, '#d99aa0', ry=90)
    pendant(R, -8.0, -3.1, .6, '#d99aa0', .26); R.scan('plant_low', -5.3, .0, -3.3, 0, 1); R.scan('brass_vase_01', -11.0, 0, -1.5)
@room('2E', "The telephone operator's room, always asleep by day")
def operator(R):
    bed(R, 11.8, -4.95, 1.0, 1.95, '#dfe5ea', '#3b5a86', 0); R.put('carpet', g_pillow(.62, .3, 1.15, 20, 10, .75, crease=.03), 11.82, .5, -4.75, tint='#46689a'); rug(R, 10.1, -3.0, 2.2, 1.5, '#345074', '#b9c4cc')
    R.scan('ClassicNightstand_01', 10.85, 0, -5.75, 0, .9); R.scan('alarm_clock_01', 10.85, .63, -5.75, 0, 1.1); R.scan('teacup', 10.98, .63, -5.6); shelf(R, 7.55, BACK + .2, 1.1, 1.75, .36, 4, tint='#c9b59a'); [books(R, 7.4, y, BACK + .2, .7, .24) for y in (.063, .62)]; R.scan('television_02', 7.6, 1.78, BACK + .25, 0, 1.0)
    table(R, 9.15, -5.6, 1.35, .6, .75, 'pale', '#a98a66'); bentwood(R, 9.2, -4.85, 175)
    with R.at(9.0, .75, -5.7): R.lathe('gloss', 0, 0, 0, [(.1, 0), (.1, .03), (.06, .07), (.05, .1), (0, .11)], 16, tint='#17130f'); R.tube('gloss', [(-.12, .13, .02), (-.08, .16, .02), (.08, .16, .02), (.12, .13, .02)], .017, 8, tint='#17130f', smooth=3); R.pic('clock_b', 0, .06, .078, .07, .07, rx=-50)
    stack(R, 9.55, .75, -5.6, 5); frame(R, 'poster2', 9.15, 1.9, .66, .94, '#e7dcc0', b=.01); frame(R, 'calendar', 10.35, 1.75, .3, .4, '#e7dcc0', b=.004); clock(R, 'clock_c', 11.8, 2.3, .16, '#2f5a7a', m='metal'); [curtain(R, 13.55, z, .75, 1.95, 2.55, '#2c4568', 'velvet', 90) for z in (-5.2, -4.45, -3.85)]
    R.scan('suitcase_a', 7.5, 0, -4.7, 65); R.scan('vintage_day_bed', 8.0, 0, -2.4, 62, .92, tint='#9fb2c4'); washing(R, (12.4, -2.6), (13.4, -5.0), 2.35, [(.4, .7, '#f3efe2', 'linen'), (.35, .5, '#c9d8e6', 'linen')]); pendant(R, 9.6, -3.2, .5, '#2c4568', .22); fan(R, 11.3, -2.6)

# ---------------------------------------------------------------- 3
@room('3W', 'The Raos, no relation')
def raos(R):
    # kitchen platform along the back
    R.box('marble', -9.3, .78, -5.82, 4.2, .05, .7, tint='#6d6a66'); [R.box('painted', -11.2 + i * 1.02, 0, -5.8, .06, .78, .6, tint='#d9d2bd') for i in range(5)]; [curtain(R, -10.7 + i * 1.02, -5.52, .9, .66, .76, ['#c9482d', '#e0a53a'][i % 2], 'gingham', 0, .025) for i in range(4)]
    R.scan('small_lpg_tank', -7.05, 0, -5.75, 0, .9, tint='#e05a3a'); R.box('metal', -8.0, .83, -5.8, .62, .09, .36, tint='#d9d9d4'); [steel_pots(R, x, .92 if x > -8.5 else .83, -5.8, n, t) for x, n, t in ((-8.15, 1, .15), (-7.85, 1, .12), (-9.0, 4, .14), (-9.4, 3, .16), (-9.85, 5, .13), (-10.3, 3, .15), (-10.75, 4, .12))]
    for j, y in enumerate((1.5, 1.95)): R.box('teak', -9.4, y, BACK + .13, 3.6, .026, .24); [tin(R, -11.0 + i * .27, y + .026, BACK + .13, .085, .15 + .05 * ((i * 7 + j) % 3), '#ffffff', 'steel') for i in range(12)]
    [R.tube('steel', [(-11.05 + i * .12, 1.42, BACK + .03), (-11.05 + i * .12, 1.16, BACK + .05)], .006, 5) for i in range(9)]
    # wedding shopping
    rug(R, -8.0, -2.9, 3.2, 2.2, '#d9863a', '#8c2a1e', 'jacquard'); box = ['#c2185b', '#e3b95e', '#7b1f33', '#157a6e', '#d8421f', '#f1c232']
    for i in range(15): x, z = [(-7.3, -3.2), (-6.6, -3.7), (-8.9, -3.6), (-6.4, -2.6), (-9.4, -2.7)][i % 5]; y = [0, .16, .3][i // 5]; w = .42 - .08 * (i // 5); a = R.rng.uniform(-20, 20); R.box('gloss', x, y, z, w, .15, w * .75, ry=a, tint=box[(i * 5 + i // 5) % 6]); R.box('silk', x, y - .001, z, .045, .153, w * .75 + .004, ry=a, tint='#f2d58d')
    for i in range(3): R.put('silk', g_pillow(.4, .07, .3, 12, 6, .3), -8.0 + .1 * i, .02 + .07 * i, -2.4, 12 * i, tint=box[i])
    R.scan('chinese_cabinet', -5.75, 0, -5.85, 0, (.9, .8, .9)); R.wrap('garland', g_tube(spline([(-11.0, 2.75, BACK + .1), (-9.9, 2.45, BACK + .12), (-8.8, 2.75, BACK + .1), (-7.7, 2.45, BACK + .12), (-6.6, 2.75, BACK + .1)], 8), .045, 8)); frame(R, 'grandmother', -7.0, 2.05, .36, .48, '#a97c3c'); R.wrap('garland', g_tube(spline([(-7.24, 2.3, BACK + .05), (-7.2, 1.95, BACK + .06), (-7.0, 1.72, BACK + .06), (-6.8, 1.95, BACK + .06), (-6.76, 2.3, BACK + .05)], 6), .022, 7))
    table(R, -10.4, -3.6, 1.3, .8, .74, 'teak', cloth='#f1ead9'); R.scan('brass_pot_02', -10.5, .75, -3.6); [R.scan('lemon', -10.05 + .07 * i, .75, -3.5 - .05 * (i % 2), 50 * i) for i in range(4)]; bentwood(R, -10.2, -2.9, 170); bentwood(R, -9.5, -3.9, -80); R.scan('wicker_basket_02', -10.9, 0, -2.2, 20, 1.3); [R.scan('yellow_onion', -10.95 + .07 * i, .12, -2.2 + .06 * (i % 2)) for i in range(4)]
    pendant(R, -8.6, -3.4, .55, '#d9863a', .24); fan(R, -6.6, -2.5); R.scan('brass_pot_01', -5.2, 0, -3.3); R.scan('brass_pot_01', -5.2, .27, -3.3, 30, .8)
@room('3E', 'The empty flat')
def empty(R):
    def dust(x, z, w, d, h, bump=0): drape(R, x, h, z, w, d, h - .03, '#d9d6cc'); 
    dust(9.2, -4.9, 1.7, .75, .72); R.put('linen', g_pillow(1.6, .5, .3, 18, 10, .5), 9.2, .7, -5.2, tint='#d9d6cc'); dust(12.3, -4.6, .75, .75, .95); dust(8.1, -2.6, .9, .55, .8); R.scan('wooden_crate_01', 11.0, 0, -5.5, 12); R.scan('cardboard_box_01', 10.9, .35, -5.5, -20); R.scan('cardboard_box_01', 12.9, 0, -2.6, 50, 1.1)
    with R.at(7.15, 0, -5.9, 0, 0, 9): R.box('pale', 0, 0, 0, .108, .56, .05, tint='#ffe2b0', c=.015); R.cyl('leather', 0, .56, 0, .016, .3, 10, tint='#23413a')
    R.scan('baseball_01', 7.6, 0, -5.5, 0, 1, tint='#9c2f22'); R.scan('wooden_ladder', 12.9, 0, -5.7, 10, 1.5); [frame(R, 'blank', x, y, w, h, '#b9b3a4', b=.004) for x, y, w, h in ((9.2, 1.9, .9, .6), (10.6, 1.85, .4, .55))]; stack(R, 11.7, 0, -3.1, 6, '#c9c0a8', .4, .3); pendant(R, 10.3, -3.1, .7, kind='bulb'); R.scan('fancy_picture_frame_02', 10.1, 0, -5.95, 0, 1, rx=-8)

# ---------------------------------------------------------------- 4
@room('4W', 'Radio repair')
def radios(R):
    def radio(x, y, z, w=.46, h=.28, d=.2, ry=0, tint='#ffffff', on=False, m='teak'):
        with R.at(x, y, z, ry): R.box(m, 0, .012, 0, w, h, d, tint=tint, c=.03); R.box('wicker', -w * .12, .05, d / 2 + .001, w * .6, h * .52, .006, tint='#c9a96a'); (R.glow(g_box(w * .8, .045, .004, 0), 0, h - .06, d / 2 + .004, tint='#ffcf7a') if on else None); R.pic('dial', 0, h - .038, d / 2 + .008, w * .8, .045); [R.cyl('gloss', w * .33, .06 + .08 * i, d / 2, .024, .024, 14, rx=90, tint='#f0e4c8') for i in range(2)]
    table(R, -9.0, -5.5, 3.6, .8, .86, 'planks', '#c9a377'); table(R, -6.0, -4.0, .8, 1.5, .8, 'planks', '#b9946a'); woods = ['#ffffff', '#d9a87c', '#8a5a44', '#f0d9b0', '#6b3f2a']
    for j, (y, n) in enumerate(((1.55, 7), (2.0, 7), (2.45, 6))): R.box('planks', -8.9, y, BACK + .16, 3.9, .028, .3, tint='#a9855c'); [radio(-10.55 + i * .56 + .03 * j, y + .028, BACK + .17, .36 + .11 * ((i * 5 + j) % 2), .22 + .05 * ((i + j) % 3), .2, R.rng.uniform(-7, 7), woods[(i * 3 + j) % 5], i == 3 and j == 0) for i in range(n)]
    for i, x in enumerate((-10.3, -9.2, -8.1)):
        with R.at(x, .86, -5.45, R.rng.uniform(-14, 14)): R.box('steel', 0, 0, 0, .34, .05, .2, tint='#b9b6a8'); [(R.glass(g_lathe([(0, 0), (.018, 0), (.02, .06), (0, .085)], 10), -.12 + k * .06, .05, .04 * ((k % 2) - .5)), R.cyl('steel', -.12 + k * .06, .05, .04 * ((k % 2) - .5), .009, .045, 8, tint='#4a4540')) for k in range(5)]; R.box('metal', .1, .05, -.05, .08, .08, .07, tint='#23201d')
    R.scan('retro_multimeter', -8.7, .86, -5.35, 20); R.scan('vintage_radio_transceiver', -7.6, .86, -5.5, -10); R.scan('desk_lamp_arm_01', -9.75, .86, -5.6, 30, .75, tint='#3f7a5a'); R.scan('screwdriver', -8.6, .87, -5.2, 0, 1, rz=90); R.scan('metal_toolbox', -7.0, 0, -5.6, 15); R.scan('Television_01', -6.0, .8, -4.2, -70, .95); R.scan('television_02', -6.05, .8, -3.55, -80); bentwood(R, -8.9, -4.6, 185)
    [R.scan('cardboard_box_01', x, y, z, a) for x, y, z, a in ((-10.9, 0, -4.2, 10), (-10.95, .34, -4.25, -15), (-10.9, 0, -3.3, 35))]; [R.tube('gloss', [(x, 2.42, BACK + .3), (x + .05, 2.1, BACK + .34), (x - .03, 1.8, BACK + .33), (x + .06, 1.62, BACK + .32)], .006, 5, tint=c, smooth=4) for x, c in ((-9.8, '#b3261a'), (-8.35, '#23201d'), (-7.3, '#d9a441'))]
    R.pic('poster1', -5.35, 1.9, BACK + .012, .66, .94, rz=-1); rug(R, -8.6, -2.6, 1.9, 1.2, '#6d7a58', '#c9b98f'); pendant(R, -8.9, -4.3, .7, '#3f7a5a', .26); clock(R, 'clock_d', -5.95, 2.6, .17); R.scan('Rockingchair_01', -7.6, 0, -2.0, -30)
@room('4E', "The photographer's darkroom")
def darkroom(R):
    table(R, 10.2, -5.6, 4.6, .75, .88, 'planks', '#8a6a52'); [(R.box('gloss', x, .88, -5.5, .46, .05, .36, tint=c), R.glass(g_box(.42, .012, .32, 0), x, .92, -5.5, tint='#ff9a8a')) for x, c in ((8.7, '#e8dcc0'), (9.3, '#c9482d'), (9.9, '#e8dcc0'))]; R.pic('photo1', 9.3, .935, -5.5, .2, .26, rx=-90)
    with R.at(11.2, .88, -5.65): R.box('pale', 0, 0, 0, .5, .03, .5); R.cyl('steel', 0, .03, -.16, .02, .85, 12); R.box('metal', 0, .62, -.02, .16, .1, .26, tint='#23201d'); R.lathe('metal', 0, .5, .05, [(.05, 0), (.06, .04), (.09, .12), (.1, .3), (.05, .36), (0, .37)], 18, tint='#3a3a38')
    [jar(R, 12.0 + i * .14, .88, -5.75, '#5b3420', .05, .24) for i in range(4)]
    for a, b, y in (((7.3, -4.6), (13.3, -4.4), 2.35), ((7.3, -3.6), (13.3, -3.8), 2.42)):
        R.tube('linen', [(a[0] + (b[0] - a[0]) * t, y - .3 * t * (1 - t), a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 11)], .003, 5, tint='#d9d2bd')
        for i in range(12): t = (i + .6) / 12.4; x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; R.pic('photo%d' % ((i * 3 + int(y * 100)) % 10), x, y - .3 * t * (1 - t) - .15, z, .22, .28, ry=R.rng.uniform(-14, 14), rz=R.rng.uniform(-3, 3), both=True); R.box('pale', x, y - .3 * t * (1 - t) - .03, z, .012, .05, .014)
    R.box('metal', 8.0, 2.35, BACK + .1, .2, .24, .16, tint='#1c1815'); R.glow(g_box(.15, .18, .02, .004), 8.0, 2.38, BACK + .185, tint='#ff2a14'); ys = shelf(R, 7.35, -4.9, .9, 2.1, .32, 5, 'planks', '#6b4a3a', ry=90); [R.box('paper', 7.37, y, -4.9 + k * .22 - .25, .22, .1 + .06 * (k % 2), .2, tint=['#c9a24a', '#8c2a1e', '#23413a'][k % 3]) for y in ys[:4] for k in range(3)]; R.scan('Camera_01', 12.7, .88, -5.4, -30, 1.3); R.scan('filmstrip_projector_8mm', 10.55, .88, -5.6, -20)
    R.scan('worn_metal_rack', 13.1, 0, -4.2, -90, 1, tint='#9a8a80'); R.scan('metal_stool_02', 9.9, 0, -4.7); [curtain(R, 13.52, z, .8, 2.0, 2.5, '#1c1416', 'velvet', 90) for z in (-5.3, -4.5, -2.4)]; frame(R, 'poster1', 12.6, 1.95, .6, .86, '#1c1815'); R.scan('sofa_02', 9.0, 0, -2.4, 160, 1, tint='#8a4a44')

# ---------------------------------------------------------------- 5
@room('5W', "Mr. Daruwalla's eleven clocks")
def daruwalla(R):
    rug(R, -8.2, -3.0, 3.0, 2.0, '#2f5a48', '#c9b98f'); R.scan('vintage_grandfather_clock_01', -10.9, 0, -5.8, 0, 1.08); clocks = [('clock_a', -9.95, 2.35, .19), ('clock_b', -9.45, 1.95, .14), ('clock_d', -8.95, 2.45, .17), ('clock_c', -8.4, 2.0, .2), ('clock_a', -7.85, 2.5, .13), ('clock_d', -7.4, 2.08, .16), ('clock_b', -6.85, 2.42, .18)]; [clock(R, *c, t) for c, t in zip(clocks, ['#6b3f22', '#a97c3c', '#3a2519', '#8a5a34', '#2a211c', '#a97c3c', '#6b3f22'])]
    R.scan('vintage_telephone_wall_clock', -9.4, 1.95 - .5, BACK + .1, 0, .001) if False else None; R.scan('ClassicConsole_01', -8.4, 0, -5.8, 0, (1.35, .95, .8)); R.scan('mantel_clock_01', -8.95, .9, -5.8, 0, 1.2); R.scan('alarm_clock_01', -8.4, .9, -5.75, 6, 1.1); R.scan('mantel_clock_01', -7.8, .9, -5.8, 0, .95, tint='#d9a87c'); R.scan('vintage_pocket_watch', -8.15, .9, -5.62, 0, 1.2, rx=-90)
    R.scan('chinese_armchair', -9.7, 0, -3.3, 50, .82); R.scan('ArmChair_01', -7.0, 0, -3.2, -40, 1.0, tint='#5c7a5a'); R.scan('round_wooden_table_02', -8.35, 0, -2.85, 0, .9); R.scan('teapot', -8.45, .68, -2.9, 30); R.scan('teacup', -8.15, .68, -2.75); R.pic('notice', -8.5, .682, -2.6, .3, .2, rx=-90, rz=12)
    ys = shelf(R, -5.7, BACK + .19, 1.5, 2.3, .34, 7, 'walnut', '#c98a5a'); [books(R, -5.7, y, BACK + .19, 1.38, .27) for y in ys[:-1]]; R.scan('horse_statue_01', -5.9, 2.31, BACK + .19); frame(R, 'photo2', -10.35, 1.75, .26, .34, '#a97c3c'); pendant(R, -8.3, -3.0, .6, '#23413a', .24); [curtain(R, -11.38, z, .5, 1.9, 2.55, '#3f6a4e', 'velvet', 90) for z in (-4.65, -2.35)]; R.scan('Lantern_01', -5.3, 2.31, BACK + .19, 0, 1); R.scan('pot_big', -5.3, 0, -3.4, 0, .7); R.scan('plant_mid', -5.3, .2, -3.4, 0, 1.5)
@room('5E', "Meher's room")
def meher(R):
    bed(R, 12.45, -4.9, .85, 1.7, '#f6efe0', '#d9577a', pillow='#f2c9d2'); rug(R, 9.8, -3.0, 3.3, 2.3, '#c9d9a8', '#f0a02a'); R.scan('SchoolDesk_01' if False else 'small_wooden_table_01', 10.7, 0, -5.7, 0, (1, 1.1, 1)); R.pic('crayon', 10.7, .59, -5.7, .3, .22, rx=-90, rz=8); R.scan('painted_wooden_stool', 10.7, 0, -5.1, 0, .75, tint='#f0a02a')
    # the tin train goes all the way round; the engine is a loose part that the game moves
    a = np.linspace(0, 2 * math.pi, 49)[:-1]; ex, ez = 1.15, .78; [R.tube('steel', np.stack([9.8 + (ex + s) * np.cos(a), a * 0 + .028, -3.0 + (ez + s) * np.sin(a)], 1), .004, 5, closed=True) for s in (-.03, .03)]; [R.box('teak', 9.8 + ex * math.cos(q), .014, -3.0 + ez * math.sin(q), .1, .008, .018, ry=-math.degrees(q)) for q in a[::1]]
    for i, c in enumerate(('#c0392b', '#2f6fae', '#2f7d4a')):
        with R.node('train', 9.8, .032, -3.0, track=[ex, ez, i * .19]):
            R.box('gloss', 0, .012, 0, .13, .055, .06, tint=c, c=.006); (R.cyl('gloss', -.02, .05, 0, .024, .08, 12, rz=-90, tint='#23201d'), R.box('gloss', -.045, .06, 0, .045, .055, .058, tint='#23201d'), R.cyl('brass', .045, .07, 0, .009, .045, 10)) if i == 0 else [R.box('gloss', -.04 + .04 * k, .04, 0, .022, .02, .061, tint='#ffe9a8') for k in range(3)]; [R.cyl('gloss', sx * .04, .012, -.034, .014, .068, 10, rx=90, tint='#1c1815') for sx in (-1, 1)]
    for i, (x, z, c) in enumerate([(8.3, -4.3, '#c0392b'), (8.42, -4.15, '#f0a02a'), (8.18, -4.14, '#2f6fae'), (8.3, -4.2, '#2f7d4a')]): R.box('gloss', x, .1 if i == 3 else 0, z, .1, .1, .1, ry=20 * i, tint=c, c=.008)
    ys = shelf(R, 7.75, BACK + .18, 1.4, 1.35, .32, 4, 'painted', '#f0c45a'); [books(R, 7.6, ys[0], BACK + .18, .9, .24), books(R, 7.9, ys[1], BACK + .18, .7, .24)]; R.scan('rubber_duck_toy', 7.45, ys[2], BACK + .18, 10, .8); R.scan('carved_wooden_elephant', 7.95, ys[2], BACK + .2, -20, 1.8); R.scan('dirty_football', 9.0, 0, -5.6, 0, 1.0); R.scan('throw_pillows_01', 12.45, .52, -5.3, 0, .6, tint='#f2c94c')
    frame(R, 'worldmap', 9.35, 1.95, 1.15, .8, '#e8dcc0', b=.012); [R.pic('crayon', 10.7 + .0 + .5 * i, 1.85 - .08 * i, BACK + .012, .38, .28, rz=4 - 7 * i) for i in range(2)]; R.pic('photo8', 12.2, 1.75, BACK + .012, .18, .23); [curtain(R, 13.55, z, .55, 1.8, 2.5, '#f0c45a', 'gingham', 90) for z in (-5.45, -3.85)]
    pendant(R, 9.9, -3.1, .75, kind='paper', glow='#ffe2b0'); 
    with R.at(8.2, 2.35, -3.6, 30): R.box('paper', 0, 0, 0, .5, .003, .12, tint='#d8421f', c=0); R.box('paper', .05, .0, 0, .12, .004, .7, tint='#ffe46b', c=0); R.tube('linen', [(0, 0, 0), (.02, .7, .02)], .002, 4)

# ---------------------------------------------------------------- 6
@room('6W', "Mrs. Pestonji's forty years")
def pestonji(R):
    rug(R, -8.1, -3.1, 4.2, 2.6, '#8c3b2a', '#d9b98c', 'jacquard'); R.scan('vintage_cabinet_01', -10.3, 0, -5.8, 0, 1.0); R.scan('GothicCommode_01', -8.4, 0, -5.8, 0, .95); R.scan('chinese_screen_panels', -5.6, 0, -4.6, -35, 1.1); R.scan('Sofa_01', -8.3, 0, -4.1, 4, 1.15, tint='#a8623a'); R.scan('Rockingchair_01', -10.3, 0, -2.6, 55, 1.0); R.scan('ArmChair_01', -6.3, 0, -2.7, -50, 1.0, tint='#c9a24a')
    R.scan('chinese_tea_table', -8.3, 0, -2.7, 0, (1.1, .9, .8)); R.scan('candelabra', -8.75, 1.15, -5.8, 0, 1.2); R.scan('antique_ceramic_vase_01', -8.05, 1.15, -5.8); R.scan('teapot', -8.45, .45, -2.7, 40); [R.scan('teacup', -8.1 + .2 * i, .45, -2.6 - .1 * i, 60 * i) for i in range(2)]; R.scan('brass_goblets' if False else 'goblet', -7.65, 1.15, -5.7, 0, .8)
    R.scan('ornate_mirror_01', -8.4, 1.62, BACK + .02, 0, 1.25); frame(R, 'wedding', -7.1, 2.1, .42, .56, '#a97c3c'); frame(R, 'grandmother', -6.55, 1.95, .33, .44, '#3a2519'); [frame(R, 'photo%d' % p, x, y, .2, .26, t) for p, x, y, t in ((0, -7.1, 1.45, '#6b3f22'), (3, -6.75, 1.42, '#a97c3c'), (7, -6.15, 2.35, '#2a211c'), (6, -6.1, 1.85, '#a97c3c'), (8, -5.7, 2.2, '#6b3f22'))]
    # the parrot
    with R.at(-6.95, 0, -5.55): R.tube('brass', [(0, .02, 0), (0, 1.75, 0), (.12, 1.92, 0), (.24, 1.75, 0)], .011, 8, smooth=5); R.cyl('brass', 0, 0, 0, .16, .025, 20); [R.tube('brass', [(.24 + .15 * math.cos(q), 1.05, .15 * math.sin(q)), (.24 + .15 * math.cos(q), 1.45, .15 * math.sin(q)), (.24, 1.66, 0)], .0035, 4, smooth=3) for q in np.arange(0, 6.28, .449)]; R.cyl('brass', .24, 1.03, 0, .155, .02, 20); R.put('velvet', g_pillow(.09, .19, .09, 12, 8, .9), .24, 1.12, 0, 0, 0, 10, tint='#3f9a3a'); R.put('gloss', g_pillow(.05, .03, .03, 8, 6, .9), .29, 1.25, 0, tint='#c0392b')
    R.scan('Chandelier_01', -8.3, R.h - .86, -3.0, 0, 100); R.scan('side_table_01', -11.0, 0, -3.9, 90, 1.0); R.scan('vintage_oil_lamp', -11.0, .55, -3.9, 0, .8); [curtain(R, -11.38, z, .55, 1.95, 2.6, '#a8502e', 'velvet', 90) for z in (-4.7, -2.3)]; R.scan('chinese_stool', -5.4, 0, -3.3, 0, .8); R.scan('plant_mid', -5.4, .5, -3.3, 0, 1.3); R.scan('brass_vase_02', -10.9, 2.23, -5.8); R.scan('teaplate', -9.8, 2.23, -5.8, 0, 1.2)
@room('6E', "Dr. Kulkarni's flat")
def kulkarni(R):
    rug(R, 10.0, -3.0, 2.8, 1.9, '#7a8f86', '#e8dcc0'); R.scan('sofa_02', 9.9, 0, -4.6, 0, 1.0, tint='#8fa58c'); R.scan('small_wooden_table_01', 9.9, 0, -3.2, 0, (1.1, .8, 1.1)); stack(R, 9.7, .43, -3.2, 4); R.scan('teacup', 10.15, .43, -3.1)
    for x in (7.65, 8.95): ys = shelf(R, x, BACK + .17, 1.25, 2.35, .3, 7, 'pale', '#b98d62'); [books(R, x, y, BACK + .17, 1.14, .27) for y in ys[:-1]]
    bed(R, 12.6, -4.9, .95, 1.9, '#efe8d8', '#4f7f78'); R.scan('ClassicNightstand_01', 11.75, 0, -5.8, 0, .85); 
    with R.at(11.75, .6, -5.8): R.lathe('brass', 0, 0, 0, [(.07, 0), (.07, .015), (.015, .04), (.015, .26)], 16); R.glow(g_lathe([(.13, .24), (.09, .4)], 18), tint='#ffe2b0')
    # the bag, always ready by the door
    with R.at(7.35, 0, -2.2, 90): R.box('leather', 0, 0, 0, .4, .24, .2, tint='#3a2519', c=.03); R.box('brass', 0, .235, 0, .36, .012, .03); R.tube('leather', [(-.1, .24, 0), (-.08, .33, 0), (.08, .33, 0), (.1, .24, 0)], .011, 7, smooth=4, tint='#2a1a12')
    frame(R, 'certificate', 10.3, 2.05, .4, .5, '#6b3f22'); frame(R, 'photo5', 10.9, 2.1, .24, .31, '#a97c3c'); frame(R, 'photo8', 10.9, 1.7, .22, .28, '#2a211c'); R.scan('wall_clock', 11.75, 2.3, BACK + .03); R.scan('pot_big', 12.95, 0, -2.9, 0, .8, tint='#a8573a'); R.scan('plant_big', 12.95, .24, -2.9, 0, 1.1); [curtain(R, 13.55, z, .6, 1.95, 2.55, '#e8dcc0', 'linen', 90) for z in (-5.5, -3.8)]; pendant(R, 9.9, -3.2, .6, '#e8dcc0', .27); fan(R, 11.6, -2.7); R.tube('leather', [(7.0, 1.6, -5.0), (7.02, 1.2, -4.95), (7.05, .95, -5.0), (7.02, 1.2, -5.08), (7.0, 1.58, -5.05)], .008, 5, tint='#1c1815', smooth=4)

# ---------------------------------------------------------------- T
@room('TW', "Appa Rao's room")
def apparao(R):
    bed(R, -8.9, -4.7, 1.0, 2.0, '#dcd3bd', '#5a6b52'); R.scan('painted_wooden_nightstand', -8.0, 0, -5.75, 0, .95, tint='#8fa6a0'); R.scan('alarm_clock_01', -8.1, .59, -5.75, -8, 1.1); R.scan('vintage_oil_lamp', -7.85, .59, -5.8, 0, .7)
    # the radio, and the speaking tube that goes all the way down
    table(R, -6.7, -5.75, 1.1, .5, .76, 'teak', '#b98d62')
    with R.at(-6.9, .76, -5.8): R.box('teak', 0, .012, 0, .52, .32, .22, c=.04); R.box('wicker', -.06, .05, .111, .32, .17, .006, tint='#c9a96a'); R.glow(g_box(.42, .05, .003, 0), 0, .25, .112, tint='#ffcf7a'); R.pic('dial', 0, .275, .118, .42, .05); [R.cyl('gloss', .18, .07 + .08 * i, .11, .026, .024, 14, rx=90, tint='#f0e4c8') for i in range(2)]
    R.tube('brass', [(-5.35, 0, BACK + .08), (-5.35, 1.35, BACK + .08), (-5.35, 1.48, BACK + .12), (-5.35, 1.5, BACK + .22)], .024, 10, smooth=4); R.lathe('brass', -5.35, 1.5, BACK + .2, [(.024, 0), (.03, .05), (.07, .1), (.062, .1), (.02, .04)], 18, rx=90)
    R.box('planks', -10.4, 1.05, BACK + .02, 1.7, 1.15, .03, tint='#c9a377'); [R.scan(k, x, y, BACK + .055, 0, 1, 0, rz) for k, x, y, rz in (('adjustable_wrench', -11.0, 1.7, 0), ('pipe_wrench', -10.8, 1.55, 0), ('cross_pein_hammer', -10.58, 1.65, 0), ('screwdriver', -10.4, 1.75, 180), ('screwdriver', -10.3, 1.72, 180), ('rusted_hacksaw', -10.0, 1.85, 0))]; R.scan('small_oil_can_01', -10.9, 1.15, BACK + .1, 0, .8)
    table(R, -10.4, -5.65, 1.5, .55, .8, 'planks', '#b9946a'); R.scan('bench_vice_01', -10.9, .8, -5.6, 0, .9); R.scan('vintage_hand_drill', -10.2, .8, -5.6, 70, 1, 0, 90); R.scan('oil_tin', -9.95, .8, -5.75); R.scan('Rockingchair_01', -6.3, 0, -3.3, -45, .95, tint='#c9a88a'); R.scan('painted_wooden_cabinet', -5.35, 0, -4.4, -90, (.8, 1, .75), tint='#8fa6a0'); R.scan('vintage_flashlight', -5.35, 1.19, -4.2, 30); stack(R, -5.35, 1.19, -4.55, 5)
    frame(R, 'grandmother', -7.4, 1.95, .36, .48, '#a97c3c'); R.wrap('garland', g_tube(spline([(-7.63, 2.2, BACK + .05), (-7.6, 1.85, BACK + .06), (-7.4, 1.62, BACK + .06), (-7.2, 1.85, BACK + .06), (-7.17, 2.2, BACK + .05)], 6), .02, 7)); R.pic('calendar', -6.3, 1.8, BACK + .012, .34, .45, rz=-2); frame(R, 'photo0', -8.0, 2.1, .2, .26, '#2a211c'); R.pic('notice', -9.1, 2.15, BACK + .012, .3, .18, rz=2)
    rug(R, -7.8, -3.4, 1.6, 1.0, '#7a5a3a', '#c9b98f', 'wicker'); pendant(R, -7.7, -3.4, .8, '#3f5a62', .24); [R.tube('brass', [(-9.55 + i * .1, 1.95, BACK + .02), (-9.55 + i * .1, 1.93, BACK + .07)], .004, 5) for i in range(5)]; curtain(R, -9.52, BACK + .08, .34, .95, 1.94, '#a08a55', 'linen'); R.scan('wooden_bucket_01', -11.0, 0, -4.3, 0, .8)
    R.mark('rao-bed', 'sit', -8.38, -4.3, 90, seat=.5)
@room('TE', 'The open terrace')
def terrace(R):
    washing(R, (7.6, -4.6), (11.6, -4.9), 1.95, [(.95, 1.35, '#f3efe2', 'linen'), (.6, .8, '#c9482d', 'linen'), (1.1, 1.5, '#2f9c95', 'silk'), (.45, .55, '#f1c232', 'linen'), (.7, 1.0, '#e8dfca', 'gingham')]); washing(R, (7.7, -3.3), (11.4, -3.7), 1.9, [(1.2, 1.45, '#d9577a', 'silk'), (.5, .7, '#f3efe2', 'linen'), (.55, .75, '#46689a', 'linen'), (.9, 1.3, '#f3efe2', 'linen')])
    for x, z in ((7.6, -4.6), (11.6, -4.9), (7.7, -3.3), (11.4, -3.7)): R.tube('metal', [(x, 0, z), (x, 2.0, z)], .018, 8, tint='#5e6a64'); R.box('metal', x, 1.93, z, .04, .03, .5, tint='#5e6a64')
    [(R.scan('planter_pot_clay', x, 0, z, 0, s), R.scan(k, x, .2 * s, z, 70 * x, s2)) for x, z, s, k, s2 in ((13.1, -1.1, 1.3, 'plant_low', .9), (13.2, -1.8, 1.0, 'plant_mid', 1.0), (13.05, -2.4, 1.4, 'plant_big', .8), (13.2, -3.1, 1.1, 'plant_low', .8))]; R.scan('wicker_basket_01', 9.4, 0, -3.0, 15, 1.3); R.scan('wooden_bucket_01', 11.9, 0, -3.2, 0, .8); R.scan('folding_wooden_stool', 12.0, 0, -1.9, 25); R.scan('watering_can_metal_01', 12.6, 0, -2.0, 60)
    charpai(R, 8.8, -1.7, 12)
def charpai(R, x, z, ry):
    with R.at(x, 0, z, ry): [R.lathe('teak', sx * .92, 0, sz * .4, [(.03, 0), (.045, .12), (.03, .2), (.045, .32), (.04, .45), (0, .46)], 12) for sx in (-1, 1) for sz in (-1, 1)]; [R.tube('teak', [(-.95, .38, sz * .4), (.95, .38, sz * .4)], .024, 8) for sz in (-1, 1)]; [R.tube('teak', [(sx * .92, .38, -.42), (sx * .92, .38, .42)], .024, 8) for sx in (-1, 1)]; R.box('wicker', 0, .385, 0, 1.8, .012, .78, tint='#e3d3ac', c=.003)

def build(rid=None):
    out = []
    for r, t, fn in ALL:
        if rid and r not in rid: continue
        R = Room(r, t); fn(R); out.append(R)
    return out
