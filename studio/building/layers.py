"""The materials every surface of the shell is made of, in the order they sit in the texture stack.
name, tile size in metres, average albedo (used by the bake), roughness, metal, bump"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAYERS = [
    ('wall',      2.2, (.80, .80, .80), .86, 0, .7),   # distemper on plaster, takes any tint
    ('oilpaint',  1.7, (.80, .80, .80), .36, 0, .8),   # shiny enamel on the lower wall
    ('stucco',    2.4, (.80, .80, .80), .92, 0, 1.0),  # outside walls
    ('terrazzo',  1.3, (.62, .60, .55), .26, 0, .1),   # marble chips in tinted cement
    ('concrete',  1.0, (.33, .32, .30), .92, 0, 1.0),  # cut slab, stones showing
    ('brick',     1.0, (.34, .16, .11), .90, 0, 1.0),
    ('screed',    1.6, (.42, .40, .37), .90, 0, .8),
    ('ips',       2.4, (.78, .78, .78), .34, 0, .4),   # polished cement, red oxide with a tint
    ('teak',      1.1, (.22, .11, .055), .42, 0, .35),
    ('gloss',     1.2, (.80, .80, .80), .44, 0, .8),   # painted wood, chipped
    ('iron',       .8, (.60, .60, .60), .52, 0, .7),   # painted iron, rusting
    ('brass',      .7, (.80, .80, .80), .34, 1, .3),
    ('sheet',     1.2, (.45, .43, .41), .62, .3, 1.0), # corrugated roofing
    ('tileA',      .8, (.45, .40, .33), .38, 0, .3),   # patterned cement tiles
    ('tileB',      .8, (.42, .38, .34), .38, 0, .3),
    ('chequer',   1.2, (.45, .44, .42), .24, 0, .2),
    ('mosaic',    1.2, (.70, .69, .66), .40, 0, .9),   # broken china on the terrace
    ('cloth',      .5, (.80, .80, .80), .95, 0, .8),
    ('paper',     1.0, (.62, .52, .44), .88, 0, .3),   # wallpaper
    ('leaf',       .4, (.70, .70, .70), .60, 0, .6),
    ('peeled',    2.6, (.70, .69, .66), .88, 0, 1.0),  # old limewash coming off
    ('stone',     1.5, (.40, .40, .39), .45, 0, .4),   # kota and basalt steps
]
ID = {l[0]: i for i, l in enumerate(LAYERS)}
TILE = {l[0]: l[1] for l in LAYERS}
# Things that shine: material number 40 + n. The runtime gives each its own strength.
GLOW = ['landing', 'west', 'east', 'stair', 'sky', 'bulbs', 'sign', 'street']
for i, g in enumerate(GLOW): ID['glow:' + g] = 40 + i; TILE['glow:' + g] = 1.0
_atlas = None
def atlas():
    global _atlas
    if _atlas is None: _atlas = json.load(open(os.path.join(ROOT, '.context/work/building/signs.json')))
    return _atlas
