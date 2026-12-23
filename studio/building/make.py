"""Builds the model and writes the raw GLB and the light-map layout.   bl studio/building/make.py"""
import os, sys, time, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan as B, shell, kit
import numpy as np
W = os.path.join(B.ROOT, '.context/work/building'); os.makedirs(W, exist_ok=True)
SIZES = {'*': 1024, 'doors': 512}
def model():
    k = shell.build()
    for name in ('terrace', 'props', 'facade', 'wedding'):
        try: mod = __import__(name)
        except ModuleNotFoundError as e:
            if e.name != name: raise
            continue
        mod.build(k)
    return k
if __name__ == '__main__':
    t = time.time(); k = model(); out = {key: kit.tidy(m) for key, m in k.finish(SIZES).items()}
    pickle.dump(out, open(W + '/model.pkl', 'wb')); tri = 0
    meshes = {f'{a}/{g}': m for (a, g), m in sorted(out.items(), key=lambda e: str(e[0]))}
    for n, m in meshes.items(): tri += len(m['idx']); 
    kit.write_glb(W + '/shell.glb', meshes); print('meshes', len(meshes), 'triangles', tri, 'verts', sum(len(m['P']) for m in meshes.values()), 'MB', round(os.path.getsize(W + '/shell.glb') / 1e6, 1), 'px/m', {a: round(p) for a, p in k.ppm.items()}, f'{time.time() - t:.1f}s')
    import json, layers as LY
    json.dump(dict(names=[l[0] for l in LY.LAYERS], tile=[l[1] for l in LY.LAYERS], albedo=[l[2] for l in LY.LAYERS], rough=[l[3] for l in LY.LAYERS], metal=[l[4] for l in LY.LAYERS], bump=[l[5] for l in LY.LAYERS], glow=LY.GLOW), open(B.ROOT + '/assets/building/layers.json', 'w'), separators=(',', ':'))
