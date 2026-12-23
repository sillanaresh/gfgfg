"""Everything above the sixth floor and everything that hangs off the sides: balconies, terrace, tank, machine room, the name."""
import math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, plan as B, palette as C
from kit import on, rgb
from shell import arc, strip, casement, SMALL_CORNICE
from facade import balcony_plan, rails, CR, TQ, TQ2
FONT = B.ROOT + '/.context/dl/fonts/'

def balconies(k):
    x0, x1, z0, R = balcony_plan(0)
    for f in range(1, 7):
        k.at(0, B.FLOOR_Y[f], 0); k.into(f, 'east')
        k.floor(x0, x1, z0, -.002, 0, [(x0, x1, z0, -.002, 'terrazzo', '#cfc6b0')], density=.6); k.floor(x0, x1, z0, -.002, -.24, [(x0, x1, z0, -.002, 'stucco', '#ded4ba')], up=False, density=.5)
        k.wall('+x', x1, z0, -.002, -.24, 0, [(-9, 9, 'stucco', TQ)], density=.6); k.wall('-z', z0, x0, x1, -.24, 0, [(-9, 9, 'stucco', TQ)], density=.6)
        a, b = x1 - .15, x1 - .05
        k.box(a, b, 0, .46, z0 + .05, -.012, 'stucco', CR, 'xXzY', .01, density=.6); k.box(x0, a, 0, .46, z0 + .05, z0 + .15, 'stucco', CR, 'zZY', .01, density=.6); pts = [(x0 + .02, z0 + .1), (x1 - .22, z0 + .1), (x1 - .13, z0 + .13), (x1 - .1, z0 + .22), (x1 - .1, -.02)]; rails(k, pts, 0)
        for z in (z0 + .24, -1.7, -.06): k.cyl(x1 - .1, .46, .98, z, .014, 'iron', '#dcd3bc', 7)
        k.into(f, 'cut'); strip(k, x0 + .27 * 0, x1, ([-.24, -.03, 0], [('concrete', '#ffffff', -.01), ('terrazzo', '#cfc6b0', 0)]), seed=f * 77)
        strip(k, .0, .46, ([a, b], [('brick', '#e8ddd0', -.004)]), True, seed=f * 79)
        k.into(f, 'east'); k.quad((x0, 0, z0 + .15), (x0, 0, z0 + .15), (x0, 0, z0 + .15), (x0, 0, z0 + .15), 'stucco', CR) if False else None

def sheet_roof(k): pass

def machine_room(k):
    """Three round-cornered openings in front of the wheels, a stepped top, a flagpole, a louvred door nobody oils."""
    y = B.HEAD_Y; k.at(0, y, 0); k.into(7, 'ext'); x0, x1, z0, z1, h = B.LX0 - .3, B.SX + .35, B.BACK, -3.0, 2.32; w = '#d7d2c2'
    # slab over the landing and stair
    k.floor(B.OX0 + 7.0, B.SEX + .4, B.OZ, 0, 0, [(B.OX0 + 7.0, B.SEX + .4, B.OZ, 0, 'mosaic', '#e4e0d4')], density=.6); 
    holes = [(l['x'] - l['shaftW'] / 2 + .12, l['x'] + l['shaftW'] / 2 - .12, 0.18, 2.06) for l in B.LIFTS]
    k.wall('+z', z1, x0, x1, 0, h, [(-9, .2, 'stucco', TQ2), (.2, 2.24, 'stucco', CR), (2.24, 99, 'stucco', TQ)], holes, density=.8); k.wall('-z', z1 - .2, x0, x1, 0, h, [(-9, 99, 'peeled', w)], holes, density=.6)
    for a, b, s, t in holes:
        k.frame(on('+z', z1, 0, 0)); T = .2
        for q in ([(a, s, -T), (a, s, 0), (a, t, 0), (a, t, -T)], [(b, s, 0), (b, s, -T), (b, t, -T), (b, t, 0)], [(a, t, 0), (b, t, 0), (b, t, -T), (a, t, -T)], [(a, s, -T), (b, s, -T), (b, s, 0), (a, s, 0)]): k.quad(*q, 'stucco', '#d9cfb6')
        for r, dz in ((.10, .035), (.17, .02)): k.box(a - r, a - r + .05, s, t + r, 0, dz, 'stucco', TQ if dz > .03 else CR, 'xXZY', .006); k.box(b + r - .05, b + r, s, t + r, 0, dz, 'stucco', TQ if dz > .03 else CR, 'xXZY', .006); k.box(a - r + .05, b + r - .05, t + r - .05, t + r, 0, dz, 'stucco', TQ if dz > .03 else CR, 'yYZ', .006)
        for yy in (s + .28, s + .56): k.tube([(a, yy, -.1), (b, yy, -.1)], .014, 'iron', C.IRON, sides=6)
        k.frame()
    k.wall('+z', z0, x0, x1, 0, h, [(-9, 99, 'peeled', w)], density=.6); k.wall('+x', x0 + .001, z0, z1 - .2, 0, h, [(-9, 99, 'peeled', w)], density=.6); k.wall('-x', x1 - .001, z0, z1 - .2, 0, h, [(-9, 99, 'peeled', w)], density=.6); k.floor(x0, x1, z0, z1, h, [(x0, x1, z0, z1, 'wall', '#cfcabb')], up=False, density=.6)
    k.floor(x0, x1, z0, z1 - .2, .012, [(x0, x1, z0, z1 - .2, 'screed', '#8b857b')], density=.7)
    for facing, x in (('-x', x0 - .2), ('+x', x1 + .2)): k.wall(facing, x, B.OZ, z1, 0, h, [(-9, .2, 'stucco', TQ2), (.2, 2.24, 'stucco', CR), (2.24, 99, 'stucco', TQ)], density=.5)
    k.wall('+z', z1 - .001, x0 - .2, x0, 0, h, [(-9, 99, 'stucco', CR)]); k.wall('+z', z1 - .001, x1, x1 + .2, 0, h, [(-9, 99, 'stucco', CR)])
    for i, (o, t0, t1, col) in enumerate(((.42, 0, .11, CR), (.12, .11, .27, TQ), (-.5, .27, .44, CR))): k.box(x0 - o, x1 + o, h + t0, h + t1, B.OZ - min(o, .1) if i < 2 else -5.4, z1 + o * .9 if i < 2 else z1 - .3, 'stucco', col, 'xXyYzZ', .015, density=.5)
    k.tube([(x0 + 1.4, h + .5, -4.4), (x0 + 1.4, h + 3.1, -4.4)], .028, 'iron', '#d9d0b8', sides=8, taper=[1, .6]); k.ball(x0 + 1.4, h + 3.12, -4.4, .05, 'brass', C.BRASS)
    # cut face of the slab and its coping, washing over the edge
    k.into(7, 'cut'); strip(k, B.OX0 + 7.0, B.SEX + .4, ([-.3, -.275, -.05, 0], [('screed', '#d9d3c4', -.001), ('concrete', '#ffffff', -.012), ('mosaic', '#e4e0d4', 0)]), seed=991)
    k.into(7, 'ext')
    for x, facing in ((B.OX0 + 7.0, '-x'), (B.SEX + .4, '+x')): k.wall(facing, x, B.OZ, 0, -.3, 0, [(-9, 9, 'stucco', TQ)], density=.6)
    k.floor(B.EX0, B.SEX + .4, B.OZ, 0, -.3, [(B.EX0, B.SEX + .4, B.OZ, 0, 'stucco', '#ded4ba')], up=False, density=.6)

def appa_roof(k):
    """Tin sheets on teak purlins over Appa Rao's room."""
    k.at(0, B.FLOOR_Y[7], 0); h = B.clear(7); k.into(7, 'ext'); x0, x1 = B.OX0 - .35, B.OX0 + 7.0; n = 60; xs = np.linspace(x0, x1, n * 2 + 1); zz = .028 * np.cos(np.arange(n * 2 + 1) * math.pi)
    P = np.stack([np.stack([xs, h + .16 + (xs - x0) * .028 + zz, np.full(len(xs), z)], 1) for z in (.10, B.OZ - .25)]); k.grid(P, 'sheet', '#ffffff', uv=np.stack(np.broadcast_arrays(P[..., 0] * 2.0, P[..., 2] / 1.2), -1)[..., :], density=.6); Q = P.copy(); Q[..., 1] -= .012; k.grid(Q[:, ::-1], 'sheet', '#d8d2c8', density=.4)
    for z in (-.35, -2.2, -4.2, -6.0): k.box(x0 + .1, x1, h + .0, h + .1, z - .035, z + .035, 'teak', '#cbb9a6', 'yYzZx', .004)
    k.into(7, 'cut'); strip(k, B.OX0, x1, ([h, h + .08, h + .12], [('screed', '#d9d3c4', -.004), ('concrete', '#ffffff', -.01)]), seed=17)

def terrace(k):
    k.at(0, B.FLOOR_Y[7], 0); k.into(7, 'east'); x0, x1 = B.EX0, B.EX1; M = 'mosaic'
    k.floor(x0, x1, B.BACK, 0, 0, [(x0, x1, B.BACK, 0, M, '#ffffff')]); h = B.clear(7); d = B.DOORS['east']
    k.wall('+x', x0, B.BACK, 0, 0, h, [(-9, .3, 'stucco', '#cdbf9e'), (.3, 99, 'stucco', '#e2d6bb')], [(d['z0'], d['z1'], 0, 2.62)])
    for a, b, zz0, zz1, f1, f2 in ((x0, B.OX1, B.BACK - .2, B.BACK, 'Zz', None), (x1, x1 + .2, B.BACK, .012, 'xX', None)):
        k.box(a, b, 0 if f1 == 'Zz' else 0, 1.05, zz0, zz1, 'stucco', '#d9cdb0', f1, density=.8); k.box(a - (.03 if f1 == 'xX' else 0), b + .03, 1.05, 1.13, zz0 - .03, zz1 + .03 if f1 == 'Zz' else zz1, 'stucco', '#cbbf9f', bevel=.012)
    # round the foot of the parapet the mosaic curls up to keep the rain out
    k.sweep([(x0, 0, B.BACK), (x1, 0, B.BACK), (x1, 0, 0)], [(0, .16), (.012, .155), (.03, .06), (.1, .003)], M, '#ffffff'); k.sweep([(x0, 0, d['z0'] - .08), (x0, 0, B.BACK)], [(0, .16), (.012, .155), (.03, .06), (.1, .003)], M, '#ffffff')
    k.into(7, 'cut'); strip(k, 0, 1.05, ([x1, x1 + .02, x1 + .18, x1 + .2], [('screed', '#e3dccb', 0), ('brick', '#ffffff', -.012), ('screed', '#e3dccb', 0)]), True, seed=5)
    k.into(7, 'east')
    # the tank: riveted steel panels on brick piers, streaked with rust, a float valve that never quite shuts
    X, Z, W, D, Y0, Y1 = 11.87, -5.35, 2.6, 1.5, 1.12, 2.6
    for x in (10.75, 13.0): k.box(x - .15, x + .15, 0, 1.0, -5.95, -5.05, 'brick', '#e8ddd0', bevel=.01)
    for z in (-5.8, -5.35, -4.9): k.box(X - W / 2, X + W / 2, 1.0, 1.12, z - .04, z + .04, 'iron', '#5a4a40', bevel=.004)
    k.box(X - W / 2, X + W / 2, Y0, Y1, Z - D / 2, Z + D / 2, 'iron', '#8b9a94', bevel=.02)
    for i in range(6): x = X - W / 2 + W * i / 5; k.box(x - .03, x + .03, Y0, Y1, Z + D / 2, Z + D / 2 + .012, 'iron', '#83918b', 'xXZ', .003)
    for yy in (Y0 + .02, (Y0 + Y1) / 2, Y1 - .05): k.box(X - W / 2, X + W / 2, yy, yy + .05, Z + D / 2, Z + D / 2 + .016, 'iron', '#83918b', 'yYZ', .003)
    for i in range(6):
        for j in range(7): k.lathe(X - W / 2 + W * i / 5, Y0 + .1 + j * .21, Z + D / 2 + .012, [(.011, 0), (.009, .006), (0, .009)], 'iron', '#7d8a85', 6, axis='z', density=.3)
    k.cyl(X + .5, Y1, Y1 + .1, Z, .3, 'iron', '#6f7d78', 18); k.tube([(X - W / 2 - .12, 0, Z + .3), (X - W / 2 - .12, 2.75, Z + .3), (X - W / 2 + .2, 2.78, Z + .3), (X - W / 2 + .25, 2.6, Z + .3)], .025, 'iron', '#8a8578'); k.tube([(X - W / 2, 1.3, Z + .55), (X - W / 2 - .2, 1.28, Z + .6), (X - W / 2 - .22, .55, Z + .62), (X - W / 2 - .22, .5, Z + .75)], .018, 'iron', '#8a8578'); k.cyl(X - W / 2 - .22, .48, .56, Z + .78, .016, 'brass', C.BRASS, 8)
    for s in (-.18, .18): k.tube([(X + .9 + s, 0, Z + D / 2 + .1), (X + .9 + s, 2.85, Z + D / 2 + .1)], .016, 'iron', '#5f6b66', sides=6)
    for j in range(9): k.tube([(X + .72, .25 + j * .3, Z + D / 2 + .1), (X + 1.08, .25 + j * .3, Z + D / 2 + .1)], .011, 'iron', '#5f6b66', sides=5)
    # washing posts, a television aerial, a pipe run, a broken cane chair
    k.tube([(13.35, 0, -.7), (13.35, 2.4, -.7)], .035, 'iron', '#7d776c'); k.box(13.0, 13.7, 2.3, 2.35, -.73, -.67, 'teak', '#b8a48e'); 
    k.tube([(7.4, 1.1, -5.95), (7.4, 4.9, -5.95)], .018, 'iron', '#9a958a', sides=6); [k.tube([(7.4 - w, 4.2 + i * .18, -5.95), (7.4 + w, 4.2 + i * .18, -5.95)], .006, 'iron', '#b5b0a5', sides=5) for i, w in enumerate((.55, .5, .46, .4))]
    k.tube([(x0 + .06, .22, d['z0'] - .3), (x0 + .06, .22, -6.05), (x1 - .1, .22, -6.05), (x1 - .1, .22, -1.4)], .02, 'iron', '#8a8578', sides=7)

def letters(text, font, size):
    """Outline of each letter as triangles, using Blender's own text."""
    import bpy
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = text; cu.font = bpy.data.fonts.load(FONT + font, check_existing=True); cu.size = size; cu.extrude = .03; cu.bevel_depth = .006; cu.bevel_resolution = 0; cu.resolution_u = 4; cu.align_x = 'CENTER'
    ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    P = np.array([v.co[:] for v in me.vertices]); I = np.array([t.vertices[:] for t in me.loop_triangles]); bpy.data.objects.remove(ob); return P, I
def put_letters(k, P, I, layer, tint, density=.4):
    t = P[I]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); q = t.reshape(-1, 3); lo = P[:, :2].min(0); s = P[:, :2].max(0) - lo; k.add(q, np.repeat(n, 3, 0), q[:, :2] / .8, q[:, :2] - lo, k.chart(*s, density), np.arange(len(q)).reshape(-1, 3), layer, tint)

def fin(k):
    """The vertical blade at the west corner with the name on it, letters one above the other, painted metal on standoffs."""
    k.at(); k.into('ext', 'ext'); x0, x1, y0, y1, z0, z1 = -13.05, B.OX0 - .02, 9.6, 27.6, -.95, -.35; R = .55
    pl = [(x1, z1), (x0 + .1, z1), (x0, z1 - .1), (x0, z0 + .1), (x0 + .1, z0), (x1, z0)]; k.pillar(pl, y0, y1, [(-9, y0 + .5, 'stucco', TQ), (y0 + .5, y1 - .55, 'stucco', CR), (y1 - .55, 99, 'stucco', TQ)], density=.6); k.fan([(a, y1, b) for a, b in pl], 'stucco', '#cbbf9f', (0, 1, 0)); k.fan([(a, y0, b) for a, b in pl], 'stucco', TQ2, (0, -1, 0))
    for i in range(3): k.box(x0 + .2 + i * .12, x0 + .25 + i * .12, y1, y1 + 1.5 - i * .42, z0 + .15, z1 - .02, 'stucco', [TQ, CR, TQ][i], 'xXzZY', .01)
    for x in (x0 + .16, x1 - .14): k.box(x - .02, x + .02, y0 + .5, y1 - .55, z1, z1 + .03, 'stucco', TQ, 'xXZ', .006)
    word = 'FIROZACOURT'; step = (y1 - y0 - 1.9) / 11.6; y = y1 - 1.0 - step * .62
    for i, ch in enumerate(word):
        if i == 6: y -= step * .6
        P, I = letters(ch, 'Federo-iJWFBX-cbD_ETsbmjQ.ttf', step * 1.16); P = P[:, [0, 1, 2]]; a = {3: .035, 9: -.05}.get(i, 0); P[:, :2] = P[:, :2] @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]); P += [(x0 + x1) / 2, y, z1 + .075]; put_letters(k, P, I, 'iron', ['#2f7f79', '#2f7f79', '#38867f', '#2f7f79', '#2c756f', '#2f7f79', '#2f7f79', '#357f79', '#2f7f79', '#4a6f69', '#2f7f79'][i], .8); y -= step
    for yy in (y1 - .75, 18.6, y0 + .7): k.tube([(x0 + .5, yy, z1), (x0 + .5, yy + .12, z1 + .3), (x0 + .5, yy + .1, z1 + .5)], .014, 'iron', '#54605c', sides=6); k.lathe(x0 + .5, yy + .02, z1 + .52, [(.09, 0), (.05, .07), (.02, .1), (0, .1)], 'iron', '#54605c', 12); k.ball(x0 + .5, yy + .015, z1 + .52, .04, 'glow:sign', '#ffe9c4', 8, 6)

def build(k):
    balconies(k); terrace(k); appa_roof(k); machine_room(k); fin(k); k.at()
