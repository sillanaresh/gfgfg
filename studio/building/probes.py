"""Light in the air, for everything that moves: a grid of tiny cubes baked with the same lamps and skies as the walls.
   bl studio/building/probes.py [--spp 400]        -> assets/building/probes.bin + probes.json
Rows stop either side of every wall and floor, so light never leaks through a partition and a rising lift crosses a slab smoothly."""
import json, math, os, pickle, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import numpy as np, plan as B, bake as K
XK = [(-11.35, 0), (-4.74, 11), (-4.46, 12), (6.66, 29), (6.94, 30), (13.55, 41)]; NX, NZ, NL = 42, 10, 4; Z0, Z1 = -6.05, -.15; E = .12
xs = np.interp(np.arange(NX), [k[1] for k in XK], [k[0] for k in XK]); zs = np.linspace(Z0, Z1, NZ); ys = np.concatenate([B.FLOOR_Y[f] + np.linspace(E, B.rise(f) - B.SLAB - E, NL) for f in range(8)]); NY = len(ys)
def grid(): Z, Y, X = np.meshgrid(zs, ys, xs, indexing='ij'); return np.stack([X, Y, Z], -1).reshape(-1, 3)
AX = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
def run():
    bpy, sc = K.setup(); sc.cycles.samples = int(K.arg('--spp', 400)); model = pickle.load(open(K.W + '/model.pkl', 'rb')); plain, clear = K.material(bpy, 'plain'), K.material(bpy, 'clear', clear=True); facade = []; import rooms
    for key, m in list(model.items()) + rooms.models():
        a, g = str(key[0]), key[1]
        if g in ('glass', 'frost') or g.startswith(('wed', 'decal')) or a == 'doors': continue
        o = K.mesh(bpy, f'{a}/{g}', K.parts(m)[0][0], clear if g == 'stained' else plain); facade += [o] if a == 'facade' else []
    P = grid(); n = len(P); S = math.ceil(math.sqrt(n * 6)); r = .004; faces = []; V = []; UV = []
    for i in range(6):
        d = AX[i]; u = np.array([0, 1, 0]) if abs(d[1]) < .5 else np.array([1, 0, 0]); w = np.cross(d, u); c = P + d * r
        V.append(np.stack([c - u * r - w * r, c - u * r + w * r, c + u * r + w * r, c + u * r - w * r], 1)); k = np.arange(n) * 6 + i; x, y = k % S, k // S; UV.append(np.stack([np.stack([x + a, y + b], 1) for a, b in ((.02, .02), (.98, .02), (.98, .98), (.02, .98))], 1) / S)
    V = np.stack(V, 1).reshape(-1, 3); UV = np.stack(UV, 1).reshape(-1, 2); q = np.arange(len(V)).reshape(-1, 4); tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); t = V[tri[:len(q)]]; nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); want = np.tile(AX, (n, 1)); bad = np.sum(nn * want, 1) < 0; tri[np.concatenate([bad, bad])] = tri[np.concatenate([bad, bad])][:, ::-1]
    im = bpy.data.images.new('p', S, S, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; mt = K.material(bpy, 'probe', im); o = K.mesh(bpy, 'probes', dict(P=V, idx=tri, luv=UV, tint=np.full((len(V), 3), .5), layer=np.zeros(len(V), int)), mt)
    for v in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow', 'visible_volume_scatter'): setattr(o, v, False)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = math.pi; from mathutils import Vector; sun.rotation_euler = Vector((-.30, -.82, .48)).to_track_quat('Z', 'Y').to_euler(); res = {}
    for ps in K.PASSES[:-1]:
        t0 = time.time(); lamps = []; K.world(bpy, sc, {'day': 'all', 'back': 'back', 'open': 'front'}.get(ps, 'none')); filt = {'DIRECT', 'INDIRECT'}
        for f in facade: f.hide_render = ps == 'open'
        if ps == 'sun': sc.collection.objects.link(sun); filt = {'INDIRECT'}
        if ps.startswith('lamp'): room = {'L': 'landing', 'W': 'west', 'E': 'east'}[ps[-1]]; lamps = [l for f in ([0, 3, 6] if room == 'landing' else range(8)) for l in K.lamp_objects(bpy, f, room)]
        if room_dup := (ps == 'lampL'):                                  # each call brings its neighbours' lamps too, so take every lamp once
            seen = set()
            for l in list(lamps):
                key = tuple(round(v, 2) for v in l.location)
                if key in seen: lamps.remove(l); bpy.data.objects.remove(l)
                else: seen.add(key)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; b = sc.render.bake; b.margin = 0; b.use_clear = True; bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt); res[ps] = K.read(im, S)[::-1].reshape(-1, 3)[:n * 6].reshape(n, 6, 3).copy()
        for l in lamps: bpy.data.objects.remove(l)
        if ps == 'sun': sc.collection.objects.unlink(sun)
        print(ps, f'{time.time() - t0:.1f}s mean {res[ps].mean():.3f}', flush=True)
    np.savez(K.NP + '/probes.npz', **res)
def fix(a):
    """Cubes that sit inside a step or a wall are dark: take their light from the neighbours on the same floor."""
    a = a.reshape(NZ, NY, NX, -1); lum = a.reshape(NZ, NY, NX, 6, -1).mean((3, 4)); out = a.copy()
    for f in range(8):
        s = slice(f * NL, f * NL + NL); L = lum[:, s]; med = np.zeros_like(L); w = np.zeros_like(L); acc = np.zeros_like(a[:, s])
        for dz in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    zz, yy, xx = np.meshgrid(np.clip(np.arange(NZ) + dz, 0, NZ - 1), np.clip(np.arange(NL) + dy, 0, NL - 1), np.clip(np.arange(NX) + dx, 0, NX - 1), indexing='ij'); q = L[zz, yy, xx]; med += q / 27; acc += a[:, s][zz, yy, xx] * q[..., None]; w += q
        bad = L < med * .3; out[:, s][bad] = (acc / np.maximum(w, 1e-6)[..., None])[bad]
    return out.reshape(-1, 6, a.shape[-1] // 6)
def write():
    r = {k: fix(v) for k, v in np.load(K.NP + '/probes.npz').items()}; lum = np.array([.2126, .7152, .0722]); L0 = lambda a: a.mean(1); sq = lambda v, m=1: np.sqrt(np.clip(v / m, 0, 1))
    def direction(s): d = np.stack([s[:, 0] - s[:, 1], s[:, 2] - s[:, 3], s[:, 4] - s[:, 5]], 1) / 2 / np.maximum(s.mean(1), 1e-4)[:, None]; return np.clip(d, -1, 1) * .5 + .5
    day, back, opn, sun = (r[k] @ lum for k in ('day', 'back', 'open', 'sun')); lamp = np.stack([r['lamp' + c] @ lum for c in 'LWE'], -1)
    blocks = [np.c_[sq(L0(r['day'])), sq(L0(back))], np.c_[direction(day), sq(L0(sun))], np.c_[direction(opn), sq(L0(opn))], np.c_[sq(lamp.mean(1), 4), np.ones(len(day))], np.c_[direction(lamp.sum(-1)), np.ones(len(day))]]
    a = np.concatenate([(np.clip(b, 0, 1) * 255 + .5).astype(np.uint8) for b in blocks]); open(B.ROOT + '/assets/building/probes.bin', 'wb').write(a.tobytes()); json.dump(dict(size=[NX, NY, NZ], blocks=len(blocks), x=XK, z=[Z0, Z1], edge=E, layers=NL), open(B.ROOT + '/assets/building/probes.json', 'w')); print('probes', len(day), a.nbytes // 1024, 'KB')
if __name__ == '__main__':
    if '--encode' not in sys.argv: run()
    write()
