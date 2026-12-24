"""Hair. Shells for the mass, locks for the edges, strands painted along the way the hair runs."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from people import mesh as M, rig, sculpt as S, cloth as C, paint
from people.parts import lock, grid_faces, rigid, NB, I
from people.person import Part
ss = M.smoothstep

class Scalp:
    """Skull as directions from its middle, ears left out. az 0 = front, 90 = the person's left, el 90 = crown (degrees)."""
    def __init__(s, sc):
        P1 = sc.P[:len(C.N1)]; keep = np.isin(S.REGION[S.S1.faceof], ['head']); s.tree = BVHTree.FromPolygons(P1.tolist(), C.F1[keep].tolist()); near = lambda q: sc.P[np.argmin(np.linalg.norm(S.N - q, axis=1))]; s.c = (near([0, -.135, 1.600]) + near([0, .050, 1.590])) / 2; s.k = np.linalg.norm(near([0, -.037, 1.664]) - s.c) / .069; s.near = near
    def dir(s, az, el): az, el = np.radians(az), np.radians(el); return np.stack(np.broadcast_arrays(np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el)), -1)
    def hit(s, az, el, off=0.):
        d = s.dir(np.asarray(az, float), np.asarray(el, float)).reshape(-1, 3); off = np.broadcast_to(off, len(d)); P, Nn = [], []
        for q, o in zip(d, off):
            co, no, i, dist = s.tree.ray_cast(Vector(s.c), Vector(q)); 
            if co is None: co, no = Vector(s.c + q * .1), Vector(q)
            P.append(np.array(co) + np.array(no) * o); Nn.append(np.array(no))
        return np.array(P), np.array(Nn)

def strand_paint(base, tip=None, grey=0, rough=.50, contrast=.55, seed=1, sheen=(.10, .08, .07), scale=1.0, grey_col=(.72, .70, .67)):
    """Needs uv0 (metres across, metres along) and u (0 root, 1 tip)."""
    base = np.array(base, float)
    def p(t):
        x, y = t.uv0.T; q = np.c_[x * 1500 * scale, y * 26, 0 * x]; a = M.noise3(q, 1, seed, 1); b = M.noise3(np.c_[x * 420 * scale, y * 14, 0 * x + 3], 1, seed + 5, 2); col = np.tile(base, (len(x), 1)); u = getattr(t, 'u', 0 * x)
        if tip is not None: col = paint.mix(col, np.array(tip, float), ss(.4, 1, u))
        col = col * (1 + contrast * (.55 * a + .6 * b))[:, None] + np.clip(a * .6 + b * .5, 0, 1)[:, None] * np.array(sheen) * .6
        if grey: g = ss(.25, .55, M.noise3(np.c_[x * 1100 * max(scale, .6), y * 6, 0 * x + 9], 1, seed + 11, 1) + (grey - .5) * 1.7) * (.45 + .5 * grey); col = paint.mix(col, np.array(grey_col) * (1 + .12 * a)[:, None], g)
        col = col * (.55 + .45 * t.ao)[:, None] * (1 - .25 * np.clip(t.cav2, 0, 1))[:, None]; return col, np.full(len(x), rough) + .1 * np.clip(-a, 0, 1), (a * .00005 + b * .00016)
    return p

def locks_part(name, items, painter, tris, w_bone='head', density=.8, weights=None, far=.06, tint=3, variants=5, detail=4):
    """items: (path, normal, width, thick, taper, twist). Locks share a handful of places in the picture."""
    V, F, U, Uv, UU, n = [], [], [], [], [], 0
    for i, (p, nn, w, h, tp, tw) in enumerate(items):
        v, f, uv, u = lock(p, nn, w, h, taper=tp, twist=tw); j = i % variants; r = items[j]; _, _, uv2, _ = lock(r[0], r[1], r[2], r[3], taper=r[4]) if len(r[0]) == len(p) else (0, 0, uv, 0); uv2 = uv2 + [0, .0]; V.append(v); F.append(f + n); n += len(v); U.append(uv2 + [j * .5, 0]); UU.append(u); q = np.zeros((len(v), 2)); q[f.ravel()] = (uv2 + [j * .083, j * .31]).reshape(-1, 2); Uv.append(q)
    nf = np.cumsum([len(f) for f in F])[min(variants, len(F)) - 1]; V, F, U, Uv, UU = map(np.concatenate, (V, F, U, Uv, UU)); P = Part(name, V, F, U, rigid(0, w_bone, len(V)) if weights is None else weights, painter, tris, tint=tint, detail=detail, density=density, attrs={'uv0': Uv, 'u': UU}, far=far, keepw=.6); P.skip = np.arange(len(F)) >= nf; return P
