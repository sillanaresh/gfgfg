"""Numbers from src/layout.js, read and not copied, plus the wall faces and door clearances the rooms are drawn to."""
import json, os, re, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_js = ("import('file://%s/src/layout.js').then(m=>console.log(JSON.stringify("
       "{FLOOR_Y:m.FLOOR_Y,HEAD_Y:m.HEAD_Y,SLAB:m.SLAB,BAY:m.BAY,DOORS:m.DOORS,LABELS:m.LABELS})))" % ROOT)
L = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', _js], stderr=subprocess.DEVNULL))
DOORS, BAY, FLOOR_Y = L['DOORS'], L['BAY'], L['FLOOR_Y']
# Inner faces of the plaster, as these rooms assume them (outer walls 0.2 thick, partitions 0.12 thick, centred on the bay lines).
FACE = {'W': (BAY['west']['x0'] + .1, BAY['west']['x1'] - .06), 'E': (BAY['east']['x0'] + .06, BAY['east']['x1'] - .1)}
BACK = BAY['west']['z0']
FLOOR = {'G': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, 'T': 7}
def height(f): return ((FLOOR_Y + [L['HEAD_Y']])[f + 1] - FLOOR_Y[f]) - L['SLAB']
def door(side):
    """Door opening and the floor that must stay clear inside it: 1 m deep, 15 cm wider than the door each side."""
    d = DOORS['west' if side == 'W' else 'east']
    x0, x1 = (d['x'] - 1.06, d['x']) if side == 'W' else (d['x'], d['x'] + 1.06)
    return {**d, 'clear': (x0, x1, d['z0'] - .15, min(0, d['z1'] + .15))}
