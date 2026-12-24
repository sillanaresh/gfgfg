"""Builds every room and writes one model for the lot: a mesh for each floor and material, plus the few things that move.
  python studio/rooms/make.py [--used]   then   node tools/optimize.mjs"""
import json, os, struct, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, kit, dims, rooms
from PIL import Image
OUT = dims.ROOT + '/assets/rooms/'; WORK = kit.WORK
def main():
    B = bytearray(); J = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[]); mats = []; solids = {}; marks = {}; shared = {}
    def acc(a, comp, typ, target, norm=False, mm=False):
        a = np.ascontiguousarray(a)
        while len(B) % 4: B.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=target)); B.extend(a.tobytes()); d = dict(bufferView=len(J['bufferViews']) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        J['accessors'].append(d); return len(J['accessors']) - 1
    def node(name, mat, ch, **k):
        P, N, U, C = (np.concatenate([c[i] for c in ch]) for i in range(4)); n = 0; F = []
        for c in ch: F.append(c[4] + n); n += len(c[0])
        F = np.concatenate(F)
        if mat not in mats: mats.append(mat); J['materials'].append(dict(name=mat, doubleSided=True))
        C8 = np.c_[np.round(np.clip(C, 0, 1) ** (1 / 2.2) * 255), np.full(len(C), 255)].astype(np.uint8)     # kept as sRGB: 8 bits are enough that way; the shader undoes it
        J['meshes'].append(dict(name=name, primitives=[dict(attributes=dict(POSITION=acc(P, 5126, 'VEC3', 34962, mm=True), NORMAL=acc(N, 5126, 'VEC3', 34962), TEXCOORD_0=acc(U, 5126, 'VEC2', 34962), COLOR_0=acc(C8, 5121, 'VEC4', 34962, norm=True)), indices=acc(F.astype(np.uint32).ravel(), 5125, 'SCALAR', 34963), material=mats.index(mat))]))
        add(name, len(J['meshes']) - 1, **k); return len(J['meshes']) - 1
    def add(name, mesh, **k): J['scenes'][0]['nodes'].append(len(J['nodes'])); J['nodes'].append(dict(name=name, mesh=mesh, **k))
    floors = {}
    for R in rooms.build():
        y = dims.FLOOR_Y[R.floor]; f = floors.setdefault(R.floor, {})
        for m, ch in R.parts[''].items():
            m = {'cloth': 'trim', 'art1b': 'art1'}.get(m, m); f.setdefault(m, []).extend(((c[0] + [0, y, 0]).astype(np.float32), *c[1:]) for c in ch)
        for n, d in R.nodes.items():
            src = R._mesh.get(d['share'], n); key = d['share'] or f'{R.id}:{n}'; t = [float(d['t'][0]), float(d['t'][1] + y), float(d['t'][2])]; e = dict(kit._plain(d['extras']), floor=R.floor)
            for m, ch in (R.parts[src] if key not in shared else {}).items(): m = {'cloth': 'trim', 'art1b': 'art1'}.get(m, m); shared.setdefault(key, []).append((m, None)); shared[key][-1] = (m, node(f"{n.split('.')[0]}/{m}", m, ch, translation=t, rotation=d['q'], extras=e))
            if J['nodes'][-1].get('translation') != t:
                for m, i in shared[key]: add(f"{n.split('.')[0]}/{m}", i, translation=t, rotation=d['q'], extras=e)
        solids.setdefault(R.floor, []).extend(R.solids); marks.setdefault(R.floor, []).extend(R.marks)
    for f, ms in floors.items():
        for m, ch in ms.items(): node(f'{f}/{m}', m, ch)
    J['buffers'] = [dict(byteLength=len(B))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); B += b'\0' * (-len(B) % 4)
    os.makedirs(OUT, exist_ok=True); raw = WORK + '/rooms.raw.glb'
    with open(raw, 'wb') as fh: fh.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B))); fh.write(struct.pack('<I4s', len(js), b'JSON')); fh.write(js); fh.write(struct.pack('<I4s', len(B), b'BIN\0')); fh.write(B)
    json.dump(dict(floors=[dict(solids=solids.get(f, []), marks=marks.get(f, [])) for f in range(8)]), open(OUT + 'solids.json', 'w'), separators=(',', ':'))
    print('nodes', len(J['nodes']), 'tris', sum(a['count'] for a in J['accessors'] if a['type'] == 'SCALAR') // 3, 'MB', round(len(B) / 1e6, 1), 'materials', mats)
def textures():
    for n, size, q in (('trim_col', None, 82), ('trim_orm', None, 80), ('trim_nor', None, 80), ('scan1_col', None, 82), ('scan1_orm', None, 78), ('scan1_nor', None, 78), ('art1_col', None, 86), ('leaf_col', (512, 256), 82)):
        im = Image.open(f'{WORK}/tex/{n}.png'); im = im.resize(size, Image.LANCZOS) if size else im; im.save(f'{OUT}{n}.webp', quality=q, method=6)
if __name__ == '__main__': main(); textures()
