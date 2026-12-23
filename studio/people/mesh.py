"""Plain numpy mesh tools shared by the whole people pipeline. A mesh is (V, F) with quads; a triangle in F repeats its last index."""
import numpy as np
from scipy.spatial import cKDTree
from scipy import sparse, ndimage

def edges_of(F):
    e = np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2); e = e[e[:, 0] != e[:, 1]]
    return np.unique(np.sort(e, 1), axis=0)

class Subdiv:
    """One step of splitting every quad (and triangle) into quads. New vertices: old ones, edge middles, face centres. `faceof` maps new faces to old."""
    def __init__(s, F, n):
        tri = F[:, 2] == F[:, 3]; k = np.where(tri, 3, 4); s.n = n; s.F0 = F
        a = F; b = np.roll(F, -1, 1).copy(); b[tri, 2] = F[tri, 0]
        valid = np.ones(F.shape, bool); valid[tri, 3] = False
        key = np.sort(np.stack([a, b], 2), 2); kk = key[..., 0].astype(np.int64) * n + key[..., 1]
        u, inv = np.unique(kk[valid], return_inverse=True); E = np.full(F.shape, -1); E[valid] = inv
        s.edges = np.stack([u // n, u % n], 1); s.count = np.bincount(inv); m = len(u); s.k = k
        cid = n + m + np.arange(len(F)); prev = np.roll(E, 1, 1); prev[tri, 0] = E[tri, 2]
        q = np.stack([a, n + E, np.repeat(cid[:, None], 4, 1), n + prev], 2); s.F = q[valid]; s.faceof = np.repeat(np.arange(len(F)), 4).reshape(-1, 4)[valid]; s.corner = np.tile(np.arange(4), (len(F), 1))[valid]
        s.N = n + m + len(F); s.E = E; s.valid = valid
    def linear(s, X):
        X = np.asarray(X, float); w = s.valid[..., None] if X.ndim > 1 else s.valid
        return np.concatenate([X, X[s.edges].mean(1), (X[s.F0] * w).sum(1) / (s.k[:, None] if X.ndim > 1 else s.k)])
    def loops(s, UV):
        """UV is (faces, 4, 2); returns the same for the split faces."""
        tri = s.k == 3; b = np.roll(UV, -1, 1).copy(); b[tri, 2] = UV[tri, 0]; mid = (UV + b) / 2; prev = np.roll(mid, 1, 1).copy(); prev[tri, 0] = mid[tri, 2]
        c = (UV * s.valid[..., None]).sum(1) / s.k[:, None]
        return np.stack([UV, mid, np.repeat(c[:, None], 4, 1), prev], 2)[s.valid]
    def smooth(s, X):
        """Catmull-Clark."""
        n = s.n; X = np.asarray(X, float); fp = (X[s.F0] * s.valid[..., None]).sum(1) / s.k[:, None]; m = len(s.edges)
        fe = np.zeros((m, X.shape[1])); np.add.at(fe, s.E[s.valid], np.repeat(fp[:, None], 4, 1)[s.valid]); em = X[s.edges].mean(1); inner = s.count == 2
        ep = np.where(inner[:, None], (em * 2 + fe) / 4, em)
        val = np.bincount(s.edges.ravel(), minlength=n).astype(float); R = np.zeros_like(X); np.add.at(R, s.edges[:, 0], em); np.add.at(R, s.edges[:, 1], em)
        Q = np.zeros_like(X); cnt = np.zeros(n); ff = s.F0[s.valid]; np.add.at(Q, ff, np.repeat(fp[:, None], 4, 1)[s.valid]); np.add.at(cnt, ff, 1)
        val = np.maximum(val, 1); V = (Q / np.maximum(cnt, 1)[:, None] + 2 * R / val[:, None] + (val - 3)[:, None] * X) / val[:, None]
        be = s.edges[s.count == 1]
        if len(be):
            B = np.zeros_like(X); bc = np.zeros(n); 
            for i, j in ((0, 1), (1, 0)): np.add.at(B, be[:, i], X[be[:, j]]); np.add.at(bc, be[:, i], 1)
            on = bc >= 2; V[on] = X[on] * .75 + B[on] / bc[on][:, None] * .25; lone = bc == 1; V[lone] = X[lone]
        V[cnt == 0] = X[cnt == 0]
        return np.concatenate([V, ep, fp])

def tris_of(F):
    """Triangles, and the loop corners they use, dropping the degenerate half of triangles."""
    a = np.stack([F[:, 0], F[:, 1], F[:, 2]], 1); b = np.stack([F[:, 0], F[:, 2], F[:, 3]], 1); n = len(F)
    fi = np.r_[np.arange(n), np.arange(n)]; c = np.r_[np.tile([0, 1, 2], (n, 1)), np.tile([0, 2, 3], (n, 1))]; t = np.r_[a, b]
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return t[ok], fi[ok], c[ok]

def normals(V, F):
    d1 = V[F[:, 2]] - V[F[:, 0]]; d2 = V[F[:, 3]] - V[F[:, 1]]; f = np.cross(d1, d2); N = np.zeros_like(V)
    for i in range(4): np.add.at(N, F[:, i], f)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]

def laplacian(F, n, keep=None):
    """Row-normalised neighbour average as a sparse matrix. Vertices in `keep` stay put."""
    e = edges_of(F); A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    d = np.asarray(A.sum(1)).ravel(); D = sparse.diags(1 / np.maximum(d, 1)); W = D @ A + sparse.diags((d == 0).astype(float))
    if keep is not None: k = sparse.diags(keep.astype(float)); W = sparse.diags(1 - keep.astype(float)) @ W + k
    return W

def smooth(X, W, times=1, amount=1.0):
    for _ in range(times): X = X + amount * (W @ X - X)
    return X

def compact(V, F, *attrs):
    """Drops unused vertices. Returns V, F, index of kept vertices, and each attribute cut down."""
    used = np.unique(F); m = np.full(len(V), -1); m[used] = np.arange(len(used)); return (V[used], m[F], used, *[a[used] for a in attrs])

def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def noise3(P, freq, seed=0, octaves=1, gain=.5):
    """Smooth value noise, about -1..1."""
    P = np.asarray(P, float); out = np.zeros(len(P)); amp = 1; tot = 0
    for o in range(octaves):
        rng = np.random.default_rng(seed + o * 17); G = rng.random((64, 64, 64)).astype('f') * 2 - 1; X = P * freq * 2 ** o + rng.random(3) * 64
        i = np.floor(X).astype(int); f = X - i; f = f * f * (3 - 2 * f); r = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): r = r + G[(i[:, 0] + a) & 63, (i[:, 1] + b) & 63, (i[:, 2] + c) & 63] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
        out += r * amp; tot += amp; amp *= gain
    return out / tot * 1.6

def raster(UVt, size, pad=0):
    """UVt (T,3,2) in 0..1, v up. Returns per texel: triangle index (-1 empty) and barycentric weights. Row 0 is the TOP of the image (v = 1 at top)."""
    tri = np.full((size, size), -1, np.int32); bary = np.zeros((size, size, 3), 'f'); P = UVt.astype(float) * size; P[..., 1] = size - P[..., 1]
    lo = np.floor(P.min(1) - .5).astype(int); hi = np.ceil(P.max(1) + .5).astype(int); lo = np.maximum(lo, 0); hi = np.minimum(hi, size); ext = (hi - lo).max(1); ext = np.maximum(ext, 1)
    a, b, c = P[:, 0], P[:, 1], P[:, 2]; den = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); good = np.abs(den) > 1e-12
    best = np.full((size, size), -1e9, 'f')
    for p in range(0, 11):
        w = 2 ** p; sel = np.where(good & (ext <= w) & (ext > w // 2 if p else ext <= 1))[0]; step = max(1, int(3e6 // (w * w)))
        gy, gx = np.mgrid[0:w, 0:w]; gx = gx.ravel(); gy = gy.ravel()
        for s in range(0, len(sel), step):
            t = sel[s:s + step]; X = lo[t, 0][:, None] + gx; Y = lo[t, 1][:, None] + gy; px = X + .5; py = Y + .5; d = den[t][:, None]
            A, B, C = a[t], b[t], c[t]
            w1 = ((px - A[:, :1]) * (C[:, 1:] - A[:, 1:]) - (C[:, :1] - A[:, :1]) * (py - A[:, 1:])) / d; w2 = ((B[:, :1] - A[:, :1]) * (py - A[:, 1:]) - (px - A[:, :1]) * (B[:, 1:] - A[:, 1:])) / d; w0 = 1 - w1 - w2
            m = np.minimum(np.minimum(w0, w1), w2); ok = (m > -.02) & (X < size) & (Y < size) & (X >= 0) & (Y >= 0)
            k, j = np.nonzero(ok); y, x, mm = Y[k, j], X[k, j], m[k, j]; o = np.argsort(mm, kind='stable'); k, j, y, x, mm = k[o], j[o], y[o], x[o], mm[o]
            up = mm > best[y, x]; k, j, y, x, mm = k[up], j[up], y[up], x[up], mm[up]; best[y, x] = mm; tri[y, x] = t[k]; bary[y, x] = np.stack([w0[k, j], w1[k, j], w2[k, j]], 1)
    b = np.clip(bary, 0, 1); bary = b / np.maximum(b.sum(2, keepdims=True), 1e-9); return tri, bary

def fill(img, mask):
    """Bleeds colours out of the islands so mip maps do not pick up the background."""
    ix = ndimage.distance_transform_edt(~mask, return_distances=False, return_indices=True); return img[ix[0], ix[1]]

def interp(attr_t, tri, bary):
    """attr_t (T,3,...) -> image; empty texels get zeros."""
    m = tri >= 0; out = np.zeros(tri.shape + attr_t.shape[2:], 'f'); w = bary[m]; w = w.reshape(w.shape + (1,) * (attr_t.ndim - 2)); out[m] = (attr_t[tri[m]] * w).sum(1); return out
