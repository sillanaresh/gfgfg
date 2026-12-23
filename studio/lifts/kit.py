"""A small workshop: boxes with real edges, bars, tubes, turned and pressed shapes, gathered by material and handed to Blender at the end.
Everything here is in game coordinates (x right, y up, z towards the viewer) and metres."""
import sys, os, json, math, numpy as np
sys.path.insert(0, 'studio')
import bpy, blkit
from mathutils import Matrix, Vector
SIGN = json.load(open('studio/lifts/signs.json')); SW, SH = 2048, 1024

COLOUR = dict(teak=(.26, .10, .045), teakh=(.26, .10, .045), brass=(.5, .33, .13), cream=(.78, .70, .54), green=(.10, .22, .19), orange=(.78, .24, .04), alu=(.45, .46, .45), chrome=(.6, .6, .6), steel=(.3, .3, .3), white=(.75, .72, .64), ceiling=(.75, .72, .64), black=(.02, .02, .02), iron=(.03, .05, .045), sign=(.5, .45, .35), mirror=(.5, .5, .5), leather=(.12, .04, .02), floorRani=(.35, .20, .13), floorMoti=(.05, .12, .10), floorBijli=(.3, .3, .29))
def mark(m):
    """The optimiser folds identical materials together, so each one gets a colour of its own. The game ignores it."""
    k = len(bpy.data.materials); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*COLOUR.get(m.name, (.3, .3, .3)), 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .3 + .01 * k; return m

class Shop:
    def __init__(s, uvs=False): s.parts = {}; s.X = None; s.rng = np.random.RandomState(7); s.uvs = uvs     # without uvs the game lays them on in metres itself, which is a smaller file
    def _add(s, mat, v, f, uv=None, smooth=False):
        P = s.parts.setdefault(mat, dict(v=[], f=[], uv=[], sm=[], j=[])); n = sum(len(a) for a in P['v']); v = np.asarray(v, float); v = v if s.X is None else v @ s.X[0].T + s.X[1]; P['v'].append(v); P['j'] += [s.rng.rand(2) if mat.startswith('teak') else (0, 0)] * len(f)
        for k, face in enumerate(f): P['f'].append([i + n for i in face]); P['uv'].append(None if uv is None else uv[k]); P['sm'].append(smooth)
    # Work on a wall: x runs along `u`, y up, z out of the wall into the room, from the point `o`.
    def on(s, o=None, u=(1, 0, 0)): s.X = None if o is None else (np.stack([np.asarray(u, float), (0., 1., 0.), np.cross(u, (0, 1, 0))], 1), np.asarray(o, float)); return s
    # A box with its edges taken off. `at` is the centre. rot is a 3x3 matrix.
    def box(s, mat, at, size, c=.002, rot=None):
        hx, hy, hz = [d / 2 for d in size]; c = min(c, hx * .49, hy * .49, hz * .49); V = []; I = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for a in range(3): p = [sx * hx, sy * hy, sz * hz]; q = [sx, sy, sz]; [p.__setitem__(b, p[b] - q[b] * c) for b in range(3) if b != a]; I[(sx, sy, sz, a)] = len(V); V.append(p)
        F = []
        for a in range(3):
            b, d = (a + 1) % 3, (a + 2) % 3
            for t in (-1, 1):
                def k(u, w): e = [0, 0, 0]; e[a] = t; e[b] = u; e[d] = w; return I[(*e, a)]
                f = [k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)]; F.append(f if t > 0 else f[::-1])
        for a in range(3):                                                             # the bevels
            b, d = (a + 1) % 3, (a + 2) % 3
            for u in (-1, 1):
                for w in (-1, 1):
                    def k(t, ax): e = [0, 0, 0]; e[a] = t; e[b] = u; e[d] = w; return I[(*e, ax)]
                    f = [k(-1, b), k(1, b), k(1, d), k(-1, d)]; F.append(f if u * w > 0 else f[::-1])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1): f = [I[(sx, sy, sz, a)] for a in range(3)]; F.append(f if sx * sy * sz > 0 else f[::-1])
        V = np.array(V); V = V @ np.asarray(rot).T if rot is not None else V; s._add(mat, V + np.asarray(at), F)
    def span(s, mat, x0, x1, y0, y1, z0, z1, c=.002): s.box(mat, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), c)
    # A flat or square bar from p to q, w wide in the plane facing `face`, t thick along it.
    def bar(s, mat, p, q, w, t, face=(0, 0, 1), c=.0015):
        p, q, n = map(lambda a: np.asarray(a, float), (p, q, face)); d = q - p; L = np.linalg.norm(d); d = d / L; x = np.cross(d, n); x /= np.linalg.norm(x); n = np.cross(x, d); s.box(mat, (p + q) / 2, (w, L, t), c, np.stack([x, d, n], 1))
    def rod(s, mat, p, q, r, n=8, r2=None, caps=True):
        p, q = np.asarray(p, float), np.asarray(q, float); d = q - p; d /= np.linalg.norm(d); a = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(d, a); r2 = r if r2 is None else r2
        t = np.arange(n) * 2 * math.pi / n; ring = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b; V = np.concatenate([p + ring * r, q + ring * r2]); s._add(mat, V, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], smooth=True)
        if caps: s._add(mat, p + ring * r, [list(range(n))[::-1]]); s._add(mat, q + ring * r2, [list(range(n))])
    def tube(s, mat, path, r, n=8, closed=False):
        P = np.asarray(path, float); m = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
        if not closed: T[0] = P[1] - P[0]; T[-1] = P[-1] - P[-2]
        T /= np.linalg.norm(T, axis=1)[:, None]; a = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); V = []; t = np.arange(n) * 2 * math.pi / n
        for i in range(m): a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a); b = np.cross(T[i], a); V.append(P[i] + r * (np.cos(t)[:, None] * a + np.sin(t)[:, None] * b))
        F = [[i * n + k, i * n + (k + 1) % n, ((i + 1) % m) * n + (k + 1) % n, ((i + 1) % m) * n + k] for i in range(m if closed else m - 1) for k in range(n)]; s._add(mat, np.concatenate(V), F, smooth=True)
        if not closed: s._add(mat, V[0], [list(range(n))[::-1]]); s._add(mat, V[-1], [list(range(n))])
    # Turned on a lathe: profile [(radius, along)], axis 'x' 'y' or 'z', from `at`.
    def lathe(s, mat, at, prof, n=24, axis='z', a0=0, a1=2 * math.pi, smooth=True, flip=False):
        full = abs(a1 - a0 - 2 * math.pi) < 1e-6; k = n if full else n + 1; t = a0 + (a1 - a0) * np.arange(k) / n; V = []
        for r, h in prof:
            c, d, e = r * np.cos(t), r * np.sin(t), np.full(k, h); V.append(np.stack({'z': (c, d, e), 'y': (d, e, c), 'x': (e, c, d)}[axis], 1))
        F = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(len(prof) - 1) for j in range(k if full else k - 1)]; F = [f[::-1] for f in F] if flip else F
        s._add(mat, np.concatenate(V) + np.asarray(at), F, smooth=smooth)
    # A flat outline [(x, y)] counter-clockwise seen from +z, pushed from z0 to z1.
    def press(s, mat, pts, z0, z1, back=False, swap=None):
        P = np.asarray(pts, float); n = len(P); A = np.c_[P, np.full(n, z1)]; B = np.c_[P, np.full(n, z0)]; m = (lambda v: v if swap is None else v @ np.asarray(swap).T)
        s._add(mat, m(A), [list(range(n))]); s._add(mat, m(np.concatenate([B, A])), [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)])
        if back: s._add(mat, m(B), [list(range(n))[::-1]])
    # A rectangle showing one sign. right and up are unit vectors; at is the middle.
    def sign(s, name, at, w, h=None, right=(1, 0, 0), up=(0, 1, 0), mat='sign', thick=0, back='steel'):
        x, y, pw, ph = SIGN[name]; h = h or w * ph / pw; at, r, u = map(lambda a: np.asarray(a, float), (at, right, up)); n = np.cross(r, u); e = 1.5
        if thick: s.box(back, at - n * thick / 2, (w, h, thick), min(.0015, thick / 3), np.stack([r, u, n], 1)); at = at + n * .0012; w -= .003; h -= .003
        V = [at - r * w / 2 - u * h / 2, at + r * w / 2 - u * h / 2, at + r * w / 2 + u * h / 2, at - r * w / 2 + u * h / 2]
        a, b, c, d = (x + e) / SW, (x + pw - e) / SW, 1 - (y + ph - e) / SH, 1 - (y + e) / SH; s._add(mat, V, [[0, 1, 2, 3]], [[(a, c), (b, c), (b, d), (a, d)]])
    def quad(s, mat, a, b, c, d, uv=((0, 0), (1, 0), (1, 1), (0, 1))): s._add(mat, [a, b, c, d], [[0, 1, 2, 3]], [list(uv)])
    def screw(s, mat, at, r=.004, face=(0, 0, 1)): f = np.asarray(face, float); s.rod(mat, np.asarray(at) - f * .002, np.asarray(at) + f * .0018, r, 8, r * .7)

    def objects(s, prefix='', scale=1.0):
        """One Blender object per material. UVs not given are laid on in metres from whichever side a face looks at."""
        out = []
        for mat, P in s.parts.items():
            V = np.concatenate(P['v']); me = bpy.data.meshes.new(prefix + mat); B = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); me.from_pydata(B.tolist(), [], P['f']); own = any(u is not None for u in P['uv']) or s.uvs; uv = me.uv_layers.new(name='UVMap') if own else None; li = 0; data = np.zeros((sum(map(len, P['f'])), 2))
            for f, given, jit in zip(P['f'], P['uv'], P['j']):
                if given is not None: data[li:li + len(f)] = given
                else:
                    q = V[f]; nrm = np.zeros(3)
                    for i in range(len(f)): nrm += np.cross(q[i] - q[0], q[(i + 1) % len(f)] - q[0])
                    a = int(np.argmax(np.abs(nrm))); data[li:li + len(f)] = (q[:, [2, 1]] if a == 0 else q[:, [0, 2]] if a == 1 else q[:, [0, 1]])[:, ::-1 if mat == 'teakh' else 1] * scale + jit
                li += len(f)
            if own: uv.data.foreach_set('uv', data.ravel())
            me.polygons.foreach_set('use_smooth', np.array(P['sm'], bool)); me.validate(); me.update()
            m = bpy.data.materials.get(mat) or mark(bpy.data.materials.new(mat)); me.materials.append(m); o = bpy.data.objects.new(prefix + mat, me); bpy.context.scene.collection.objects.link(o); out.append(o)
        return out
    def tris(s): return sum(len(f) - 2 for P in s.parts.values() for f in P['f'])

def layout():
    import subprocess
    return json.loads(subprocess.check_output(['node', '-e', "import('./src/layout.js').then(m=>console.log(JSON.stringify(m)))"]))
def ship(objs, name, *flags):
    raw = f'.context/work/lifts/{name}.raw.glb'; blkit.export(raw, objs, export_materials='EXPORT', export_texcoords=True, export_normals=True); os.system(f'node tools/optimize.mjs {raw} assets/lifts/{name}.glb --keep ' + ' '.join(flags))
