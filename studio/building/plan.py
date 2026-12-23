"""Where everything in the shell is. Numbers come from src/layout.js; this adds what the building team decides:
wall faces, windows, columns between the shafts, what stands on each landing, lamps. Game coordinates, metres, y relative to the floor."""
import json, math, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
L = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import('file://%s/src/layout.js').then(m=>console.log(JSON.stringify(m)))" % ROOT], stderr=subprocess.DEVNULL))
FLOOR_Y, HEAD_Y, SLAB, LIFTS, DOORS, STAIR, ENTRANCE, LABELS = (L[k] for k in ('FLOOR_Y', 'HEAD_Y', 'SLAB', 'LIFTS', 'DOORS', 'STAIR', 'ENTRANCE', 'LABELS'))
N = 8
PI = math.pi
TOP = FLOOR_Y + [HEAD_Y]
def rise(f): return TOP[f + 1] - TOP[f]
def clear(f): return rise(f) - SLAB          # floor to ceiling

# Faces of the plaster. Partitions are half a brick (0.12), outer walls one brick (0.23) and plaster.
PART = .06
WX0, WX1 = -11.5, -4.6 - PART                 # west room, inside
LX0 = -4.6 + PART                             # landing, west wall
SX = 4.0                                      # wall between shafts and stair
EX0, EX1 = 6.8 + PART, 13.7                   # east room, inside
SEX = 6.8 - PART                              # stair bay, east wall
BACK = -6.2
OUT = .27                                     # outer wall thickness
OX0, OX1, OZ = WX0 - OUT, EX1 + OUT, BACK - OUT
GZ = -4.2
RISERS = [12 if f == 0 else 10 for f in range(N - 1)]   # in each flight

# Columns between the shafts (front face in the gate plane) and the wide panel right of Bijli.
EDGE = [(l['x'] - l['shaftW'] / 2, l['x'] + l['shaftW'] / 2) for l in LIFTS]
COLS = [(LX0, EDGE[0][0]), (EDGE[0][1], EDGE[1][0]), (EDGE[1][1], EDGE[2][0])]
PANEL = (EDGE[2][1], SX)
COL_D = .34

# Windows. Facade openings: (x0, x1, sill, head) per bay. Side windows: (z0, z1, sill, head).
def front(f):
    if f == 0:
        e = ENTRANCE
        return [(-10.9, -8.5, .75, 2.75), (-7.7, -5.4, .75, 2.75), (-3.9, -2.3, 1.0, 2.6), (e['x'] - e['w'] / 2, e['x'] + e['w'] / 2, 0, e['h']), (1.7, 3.3, 1.0, 2.6),
                (4.75, 6.05, 1.0, 2.6), (7.6, 9.9, .6, 2.75), (10.7, 13.0, .6, 2.75)]
    if f == 7: return [(-10.4, -8.9, .95, 2.15), (-3.6, -1.0, .95, 2.4), (.4, 3.0, .95, 2.4), (4.75, 6.05, .95, 2.4)]
    return [(-10.8, -8.5, .8, 2.45), (-7.7, -5.4, .8, 2.45), (-3.9, -1.5, .9, 2.45), (-.9, .9, .9, 2.45), (1.5, 3.4, .9, 2.45), (4.75, 6.05, .9, 2.45), (7.5, 9.8, .8, 2.45), (10.6, 12.9, .8, 2.45)]
def west_side(f): return [] if f == 7 else [(-4.5, -2.5, .85, 2.4)]
def east_side(f): return [] if f == 7 else ([(-4.6, -2.6, .85, 2.4)] if f == 0 else [(-5.4, -3.9, .85, 2.4), (-2.75, -1.45, 0, 2.4)])   # the second is the balcony door
STAIR_WIN = (4.95, 6.05)                      # one tall strip of coloured glass up the back of the stair
SHAFT_WIN = (2.2, 2.85)                       # small wired-glass lights high in the back wall of each shaft
BALCONY = {'x1': 15.35, 'z0': -3.3}

# Lamps on the landings and in the stair: (x, y, z, kind, watts-ish, colour). Rooms get theirs from rooms/manifest, or these defaults.
def lamps(f):
    h = clear(f)
    if f == 0: return [(-2.55, h - .55, -2.2, 'globe', 1.0), (1.75, h - .55, -2.2, 'globe', 1.0)]
    kind = {1: 'shade', 2: 'globe', 3: 'globe', 4: 'tube', 5: 'schoolhouse', 6: 'globe', 7: 'bulb'}[f]
    return [(-.35, h - {'tube': .07, 'bulb': .62, 'shade': .6}.get(kind, .5), -2.3, kind, 1.25)]
def stair_lamp(f): return None if f == 7 else (5.4, rise(f) / 2 + 2.35, BACK + .12, 'bulkhead', .5)
LAMP_K = [2700, 2600, 2750, 2500, 4300, 2700, 2550, 2450]
def room_lamp(f, side):
    if f == 7 and side == 'east': return None
    x = (WX0 + WX1) / 2 if side == 'west' else (EX0 + EX1) / 2
    return (x, clear(f) - .5, -3.0, 'none', 1.6)

def box(id, x, z, w, d, y1, mat, y0=0, ry=0, **k): return dict(id=id, shape='box', x=round(x, 3), z=round(z, 3), w=round(w, 3), d=round(d, 3), ry=ry, y0=round(y0, 3), y1=round(y1, 3), mat=mat, **k)
def cyl(id, x, z, r, y1, mat, y0=0, **k): return dict(id=id, shape='cyl', x=x, z=z, r=r, y0=y0, y1=round(y1, 3), mat=mat, **k)
def span(id, a, b, axis, at, t, y1, mat, y0=0, **k):
    return box(id, (a + b) / 2, at, b - a, t, y1, mat, y0, **k) if axis == 'x' else box(id, at, (a + b) / 2, t, b - a, y1, mat, y0, **k)
def mark(id, kind, x, z, ry, **k): return dict(id=id, kind=kind, x=x, z=z, ry=round(ry, 3), room='landing', **k)

N_, S_, E_, W_ = PI, 0.0, PI / 2, -PI / 2     # facing: towards the lifts, the sea, right, left

# What stands on each landing. The same numbers place the props.
def furniture(f):
    c = {
     0: [box('letterboxes', LX0 + .11, -3.36, .22, 1.44, 1.86, 'wood', .78), box('lobby-bench', LX0 + .24, -.66, .44, 1.06, .46, 'wood'),
         box('liftman-desk', 3.40, -3.93, .84, .46, .78, 'wood'), cyl('liftman-stool', 3.22, -3.36, .17, .47, 'wood'),
         cyl('palm', -1.92, -.42, .23, .55, 'brass'), cyl('umbrella-stand', 1.34, -.34, .14, .6, 'metal')],
     1: [cyl('canvas-rolls', LX0 + .24, -3.72, .22, 2.0, 'cloth'), box('paint-tins', LX0 + .22, -2.86, .4, .62, .34, 'metal'), box('step-ladder', LX0 + .13, -.72, .24, .62, 1.75, 'wood')],
     2: [cyl('umbrella-stand', LX0 + .2, -2.72, .14, .6, 'metal'), box('cane-chair', LX0 + .36, -.62, .56, .54, .44, 'cane'), box('milk-crate', 6.5, -.2, .34, .26, .28, 'metal')],
     3: [box('wedding-trunks', LX0 + .34, -3.5, .62, .92, .84, 'metal'), box('chair-stack', LX0 + .3, -.62, .46, .48, 1.05, 'wood')],
     4: [box('bicycle', 3.16, -3.93, 1.68, .42, 1.02, 'metal'), box('radio-carcass', LX0 + .26, -2.86, .42, .56, .52, 'wood')],
     5: [cyl('stick-stand', LX0 + .2, -2.74, .14, .62, 'brass'), box('hall-table', LX0 + .2, -3.62, .36, .84, .8, 'wood'), box('shoe-rack', LX0 + .17, -.74, .3, .74, .46, 'wood')],
     6: [cyl('pot-a', 3.66, -3.86, .21, 1.25, 'clay'), cyl('pot-b', 3.12, -3.94, .16, .8, 'clay'), cyl('pot-c', LX0 + .26, -3.8, .22, 1.5, 'clay'), cyl('pot-d', LX0 + .22, -2.8, .15, .6, 'clay'),
         cyl('pot-e', LX0 + .24, -.34, .2, .9, 'clay'), cyl('pot-f', LX0 + .2, -.86, .15, .55, 'clay'), cyl('pot-g', 3.74, -.3, .17, .7, 'clay')],
     7: [box('roof-ladder', 3.36, -4.12, .5, .14, 3.7, 'metal'), box('junk', LX0 + .3, -3.6, .56, .9, .8, 'wood'), cyl('bucket', LX0 + .24, -2.8, .16, .3, 'metal')],
    }[f]
    return c

def solids(f):
    h, s = clear(f), []
    dw, de = DOORS['west'], DOORS['east']
    for side, x, d in (('west', dw['x'], dw), ('east', de['x'], de)):
        s += [span(f'wall-{side}-back', BACK, d['z0'], 'z', x, .12, h, 'plaster'), span(f'wall-{side}-front', d['z1'], 0, 'z', x, .12, h, 'plaster'),
              span(f'wall-{side}-over', d['z0'], d['z1'], 'z', x, .12, h, 'plaster', d['h'])]
        for k, z in (('a', d['z0'] - .025), ('b', d['z1'] + .025)): s.append(box(f'jamb-{side}-{k}', x, z, .2, .07, d['h'] + .05, 'wood'))
    if f < 7:
        s += [span('wall-out-west', BACK, 0, 'z', WX0 - OUT / 2, OUT, h, 'plaster')]
        if f == 0: s.append(span('wall-out-east', BACK, 0, 'z', EX1 + OUT / 2, OUT, h, 'plaster'))
        else:
            z0, z1, _, hd = east_side(f)[1]
            s += [span('wall-out-east-a', BACK, z0, 'z', EX1 + OUT / 2, OUT, h, 'plaster'), span('wall-out-east-b', z1, 0, 'z', EX1 + OUT / 2, OUT, h, 'plaster'), span('balcony-door', z0, z1, 'z', EX1 + .12, .08, hd, 'wood')]
        s.append(span('wall-back', WX0, EX1, 'x', BACK - OUT / 2, OUT, h, 'plaster'))
    else:
        s += [span('wall-out-west', BACK, 0, 'z', WX0 - OUT / 2, OUT, h, 'plaster'), span('wall-back', WX0, SEX, 'x', BACK - OUT / 2, OUT, h, 'plaster'),
              span('parapet-back', EX0, OX1, 'x', BACK - .1, .2, 1.05, 'plaster'), span('parapet-east', BACK, .25, 'z', EX1 + .1, .2, 1.05, 'plaster'),
              box('tank-pier-a', 10.75, -5.5, .3, .9, 1.0, 'brick'), box('tank-pier-b', 13.0, -5.5, .3, .9, 1.0, 'brick'), box('tank', 11.87, -5.35, 2.6, 1.5, 2.5, 'metal', 1.0), cyl('line-post', 13.35, -.7, .05, 2.4, 'metal')]
    # the shaft fronts between the gate openings
    x = LX0
    for i, l in enumerate(LIFTS):
        a, b = l['x'] - l['gateW'] / 2, l['x'] + l['gateW'] / 2
        s.append(span(f'shaft-front-{i}', x, a, 'x', GZ - COL_D / 2, COL_D, h, 'iron')); x = b
    s.append(span('shaft-front-3', x, SX, 'x', GZ - COL_D / 2, COL_D, h, 'plaster'))
    s.append(span('shaft-stair-wall', BACK, GZ, 'z', SX, .12, h, 'plaster'))
    # stairs. `flight` boxes are where a flight fills the plan: stand on them only by taking the stairs.
    zf, zt = STAIR['zFront'], STAIR['zTurn']
    if f < 7:
        (a, b), (c, d) = STAIR['left'], STAIR['right']
        s.append(box('flight-up', (a + b) / 2, (zf + zt) / 2, b - a, zf - zt, rise(f) / 2, 'stair', flight='up'))
        s.append(span('balustrade-landing', GZ, zf, 'z', a - .05, .08, .95, 'iron'))
        if f == 0: s.append(box('stair-cupboard', (c + d) / 2 + .02, -4.0, d - c + .16, 1.9, 1.9, 'wood'))
    else:
        a, b = STAIR['left']; c, d = STAIR['right']
        s.append(span('stairwell-rail', a - .1, c - .04, 'x', zf - .06, .08, .95, 'iron'))
    if f > 0:
        c, d = STAIR['right']
        s.append(box('flight-down', (c + d) / 2, (zf + zt) / 2, d - c, zf - zt, .9, 'stair', flight='down'))
    s.append(span('balustrade-well', zt, zf, 'z', 5.4, .1, .95, 'iron'))
    # the street wall. It is not drawn in the section, but it is there.
    x = WX0
    if f == 0:
        e = ENTRANCE; a, b = e['x'] - e['w'] / 2, e['x'] + e['w'] / 2
        s += [span('street-wall-a', WX0, a, 'x', .125, .25, h, 'plaster'), span('street-wall-b', b, EX1, 'x', .125, .25, h, 'plaster'),
              box('jamb-entrance-a', a + .03, .12, .06, .3, e['h'], 'wood'), box('jamb-entrance-b', b - .03, .12, .06, .3, e['h'], 'wood')]
    else: s.append(span('street-wall', WX0 if f < 7 else WX0, EX1, 'x', .125, .25, h if f < 7 else 1.05, 'plaster'))
    return s + furniture(f)

def marks(f):
    dw, de = DOORS['west'], DOORS['east']
    zw, ze = (dw['z0'] + dw['z1']) / 2, (de['z0'] + de['z1']) / 2
    m = [mark('door-west', 'door', LX0 + .55, zw, W_), mark('door-east', 'door', SEX - .55, ze, E_),
         mark('wait-1', 'stand', -2.3, -1.75, N_), mark('wait-2', 'stand', -1.25, -1.2, N_ - .2), mark('wait-3', 'stand', .35, -1.65, N_ + .1), mark('wait-4', 'stand', 1.6, -1.25, N_),
         mark('wait-5', 'stand', -3.35, -1.2, N_ - .35), mark('wait-6', 'stand', 2.75, -1.9, N_ + .5), mark('talk-a', 'stand', -.55, -2.45, E_), mark('talk-b', 'stand', .25, -2.35, W_),
         mark('window', 'stand', .1 if f else 2.3, -.42, S_), mark('stair-foot', 'stand', 4.7, -1.1, N_), mark('stair-head', 'stand', 6.1, -1.1, S_)]
    seat = lambda id, x, z, ry, h: mark(id, 'sit', round(x, 3), z, ry, seat=h)
    m += {0: [seat('liftman-stool', 3.22, -3.36, S_ - .45, .47), seat('lobby-bench-a', LX0 + .26, -.92, E_, .46), seat('lobby-bench-b', LX0 + .26, -.42, E_, .46),
              mark('liftman-desk', 'work', 2.72, -3.62, E_ + .75), mark('letterboxes', 'stand', -3.86, -3.3, W_), mark('entrance', 'door', ENTRANCE['x'], -.7, N_), mark('rate-card', 'stand', 2.62, -3.3, N_ - .6),
              mark('indicator-board', 'stand', 2.5, -2.4, N_ - .3)],
          2: [seat('cane-chair', LX0 + .4, -.62, E_, .44)], 5: [mark('hall-table', 'work', -3.7, -3.6, W_)], 6: [mark('water-plants', 'work', 3.2, -3.35, N_)],
          4: [mark('bicycle', 'work', 3.1, -3.35, N_)], 3: [mark('chalk-stumps', 'stand', 3.1, -3.2, N_), mark('bowler', 'stand', 1.6, -.7, N_ - .5)],
          7: [mark('terrace-door', 'stand', 7.5, ze, E_), mark('terrace-rail', 'stand', 12.6, -.7, E_), mark('terrace-middle', 'stand', 10.0, -2.6, S_), mark('washing', 'work', 9.4, -3.1, N_), mark('tank-tap', 'work', 10.4, -4.05, N_ - .6)]}.get(f, [])
    return m

def layout():
    floors = [dict(solids=solids(f), marks=marks(f), loose=[]) for f in range(N)]
    notes = {'y': 'y0, y1 are above that floor, not above the street', 'ry': 'the way a body faces: 0 looks at the sea (+z), pi at the lifts, pi/2 to the right',
             'flight': "solids with `flight` fill the stairs in plan. Bodies cross them only while taking the stairs", 'street-wall': 'the front wall stands at z 0 to 0.25 and is hidden in the section view'}
    stairs = [dict(rise=rise(f), risers=RISERS[f], turnY=rise(f) / 2, going=round((STAIR['zFront'] - STAIR['zTurn']) / (RISERS[f] - 1), 5),
                   left=dict(x=STAIR['left'], z0=STAIR['zFront'], z1=STAIR['zTurn'], y0=0, y1=rise(f) / 2), right=dict(x=STAIR['right'], z0=STAIR['zTurn'], z1=STAIR['zFront'], y0=rise(f) / 2, y1=rise(f)),
                   turn=dict(x=[SX + PART, SEX], z=[BACK, STAIR['zTurn']])) for f in range(N - 1)]
    rooms = [dict(west=dict(x=[WX0, WX1], z=[BACK, 0], h=clear(f), windows=dict(front=[w for w in front(f) if w[1] < -4.6], side=west_side(f))),
                  east=dict(x=[EX0, EX1], z=[BACK, 0], h=clear(f), windows=dict(front=[w for w in front(f) if w[0] > 6.8], side=east_side(f)))) for f in range(N)]
    return dict(version=1, notes=notes, stairs=stairs, stairRule='riser k (1..n) stands at z0+(z1-z0)*(k-1)/(n-1); the tread on top of it is at y0+(y1-y0)*k/n', rooms=rooms, floors=floors)

if __name__ == '__main__':
    out = os.path.join(ROOT, 'assets/building/layout.json')
    json.dump(layout(), open(out, 'w'), separators=(',', ':'))
    print(out, os.path.getsize(out), 'bytes', [len(solids(f)) for f in range(N)])
