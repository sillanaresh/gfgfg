"""The workbench for the rooms: shapes, materials, scans, pictures, lamps, solids, marks, and a plain GLB writer.
Everything is in game coordinates: x right, y up, z towards the viewer, y = 0 on the room's own floor. Angles are in
degrees here and radians in the shipped files; ry = 0 faces the viewer, ry = 90 faces +x."""
import json, math, os, struct, sys, random
import numpy as np
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dims
ROOT = dims.ROOT; WORK = os.path.join(ROOT, '.context/work/rooms')
def _load(p, d): return json.load(open(p)) if os.path.exists(p) else d
BANDS = _load(WORK + '/trim.json', {}); SCANS = _load(WORK + '/scans.json', {}); ART = _load(WORK + '/art.json', {})

# ---------------------------------------------------------------- colour and small maths
def lin(c):
    """sRGB '#rrggbb' or 0..1 tuple to linear."""
    if isinstance(c, str): c = c.lstrip('#'); c = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def rot(ry=0, rx=0, rz=0):
    a, b, c = np.radians([ry, rx, rz])
    Y = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    X = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Y @ X @ Z
def quat(m):
    t = np.trace(m)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0] * 4
        q[i] = s / 4; q[3] = (m[k, j] - m[j, k]) / s; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s
    q = np.array(q); return (q / np.linalg.norm(q)).tolist()
def unit(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def spline(pts, n=8, closed=False):
    """Smooth line through the points."""
    p = np.asarray(pts, float); m = len(p); out = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]) if closed else (p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, m - 1)])
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out)
def noise2(x, y, seed=0):
    """Smooth value noise, -1..1."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - xi, y - yi; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    h = lambda a, b: (np.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453) % 1 * 2 - 1
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v

# ---------------------------------------------------------------- geometry. Each returns P, N, UV (metres), I (uv island), F
def g_quad(a, b, c, d):
    P = np.array([a, b, c, d], float); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); w, h = np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[3] - P[0])
    return P, np.repeat(n[None], 4, 0), np.array([[0, h], [w, h], [w, 0], [0, 0]], float), np.zeros(4, int), np.array([[0, 1, 2], [0, 2, 3]])
def g_box(w, h, d, c=.004, faces='xXyYzZ', grain=None):
    """Box standing on y = 0 with a chamfer whose shading rolls into the flat faces. grain: axis the texture runs along."""
    H = np.array([w, h, d]) / 2; c = min(c, H.min() * .45); P, N, UV, I, F = [], [], [], [], []; corner = {}; n = 0; isl = 0
    for ax in range(3):
        for sg in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            g = grain if grain is not None and grain != ax else (u if H[u] >= H[v] else v); x = v if g == u else u
            for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3); p[ax] = sg * H[ax]; p[u] = su * (H[u] - c); p[v] = sv * (H[v] - c); m = np.zeros(3); m[ax] = sg
                P.append(p); N.append(m); UV.append([p[g] + H[g], p[x] + H[x]]); I.append(isl)
                corner[(ax, sg, tuple(np.sign(p).astype(int)))] = n; n += 1
            if ('xyz'[ax] if sg < 0 else 'XYZ'[ax]) in faces: q = [n - 4, n - 3, n - 2, n - 1]; q = q if sg > 0 else q[::-1]; F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            isl += 1
    P = np.array(P); N = np.array(N)
    def tri(a, b, e):
        m = N[a] + N[b] + N[e]; F.append([a, b, e] if np.dot(np.cross(P[b] - P[a], P[e] - P[a]), m) > 0 else [a, e, b])
    if c > 0:
        for a in range(3):
            b = (a + 1) % 3; o = (a + 2) % 3
            for sa in (-1, 1):
                for sb in (-1, 1):
                    k = lambda ax, so: corner[(ax, sa if ax == a else sb, tuple({a: sa, b: sb, o: so}[i] for i in range(3)))]
                    if ('xyz'[a] if sa < 0 else 'XYZ'[a]) in faces or ('xyz'[b] if sb < 0 else 'XYZ'[b]) in faces: q = [k(a, -1), k(b, -1), k(b, 1), k(a, 1)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3])
        for s in np.ndindex(2, 2, 2):
            s = tuple(2 * i - 1 for i in s)
            if not (s[1] < 0 and 'y' not in faces): tri(*[corner[(ax, s[ax], s)] for ax in range(3)])
    P[:, 1] += H[1]
    return P, N, np.array(UV), np.array(I), np.array(F)
def g_lathe(prof, seg=20, arc=360, sharp=35):
    """Profile of (radius, height) from bottom to top (outside on the right)."""
    prof = np.asarray(prof, float); d = np.diff(prof, axis=0); L = np.linalg.norm(d, axis=1); keep = np.r_[True, L > 1e-7]; prof = prof[keep]; d = np.diff(prof, axis=0); L = np.linalg.norm(d, axis=1)
    nrm = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]; s = np.r_[0, np.cumsum(L)]
    rows = []  # (r, y, normal, s)
    for i in range(len(prof)):
        if i == 0: rows.append((prof[i], nrm[0], s[i], 0))
        elif i == len(prof) - 1: rows.append((prof[i], nrm[-1], s[i], 0))
        elif np.dot(nrm[i - 1], nrm[i]) < math.cos(math.radians(sharp)): rows.append((prof[i], nrm[i - 1], s[i], 1)); rows.append((prof[i], nrm[i], s[i], 0))
        else: rows.append((prof[i], unit(nrm[i - 1] + nrm[i]), s[i], 0))
    a = np.radians(np.linspace(0, arc, seg + 1)); ca, sa = np.cos(a), np.sin(a); R = max(prof[:, 0].max(), 1e-4); P, N, UV = [], [], []
    for (r, y), n, t, _ in rows: P.append(np.stack([r * ca, np.full_like(a, y), -r * sa], 1)); N.append(np.stack([n[0] * ca, np.full_like(a, n[1]), -n[0] * sa], 1)); UV.append(np.stack([a * R, np.full_like(a, t)], 1))
    m = seg + 1; F = []
    for i in range(len(rows) - 1):
        if rows[i][3]: continue
        for j in range(seg):
            q = [i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j]
            if rows[i][0][0] > 1e-6: F.append([q[0], q[1], q[2]])
            if rows[i + 1][0][0] > 1e-6: F.append([q[0], q[2], q[3]])
    return np.concatenate(P), np.concatenate(N), np.concatenate(UV), np.zeros(len(rows) * m, int), np.array(F)
def g_cyl(r, h, seg=16, r2=None, c=.002, bottom=True):
    r2 = r if r2 is None else r2; c = min(c, h * .3, r * .3, r2 * .3 if r2 else 1)
    p = ([(0, 0)] if bottom else []) + [(r - c, 0), (r, c), (r2, h - c), (r2 - c, h), (0, h)]
    return g_lathe(p, seg)
def g_tube(pts, r, seg=8, closed=False, caps=True, flat=1.0, up=None):
    """Round bar along a line. r may vary along it; flat squashes it across `up`."""
    p = np.asarray(pts, float); n = len(p); r = np.broadcast_to(np.asarray(r, float), (n,))
    t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0))
    v = np.asarray(up if up is not None else ([0, 1, 0] if abs(t[0][1]) < .9 else [1, 0, 0]), float); U = []
    for k in range(n): v = unit(v - t[k] * np.dot(v, t[k])); U.append(v)
    U = np.array(U); W = np.cross(t, U)
    if closed:   # share the leftover twist out along the loop
        e = unit(U[-1] - t[0] * np.dot(U[-1], t[0])); an = math.atan2(np.dot(np.cross(e, U[0]), t[0]), np.dot(e, U[0])); q = np.linspace(0, an, n)[:, None]; U, W = U * np.cos(q) + W * np.sin(q), W * np.cos(q) - U * np.sin(q)
    a = np.linspace(0, 2 * math.pi, seg + 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    if closed: p = np.vstack([p, p[:1]]); U = np.vstack([U, U[:1]]); W = np.vstack([W, W[:1]]); r = np.r_[r, r[0]]; L = np.r_[L, L[-1] + np.linalg.norm(p[-1] - p[-2])]; t = np.vstack([t, t[:1]])
    m = len(p); c, s = np.cos(a), np.sin(a)
    P = p[:, None] + (U[:, None] * c[None, :, None] + W[:, None] * s[None, :, None] * flat) * r[:, None, None]; N = unit(U[:, None] * c[None, :, None] * flat + W[:, None] * s[None, :, None])
    UV = np.stack([np.repeat(L[:, None], seg + 1, 1), np.repeat((a * r.max())[None], m, 0)], 2); k = np.arange((m) * (seg + 1)).reshape(m, seg + 1)
    A, B, C, D = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); F = np.vstack([np.stack([A, D, C], 1), np.stack([A, C, B], 1)])
    P, N, UV = P.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2); f0 = P[F[:, 1]] - P[F[:, 0]]; f1 = P[F[:, 2]] - P[F[:, 0]]
    if (np.einsum('ij,ij->i', np.cross(f0, f1), N[F[:, 0]])).sum() < 0: F = F[:, ::-1]
    I = np.zeros(len(P), int)
    if caps and not closed:
        for e, sg in ((0, -1), (m - 1, 1)):
            b = len(P); ring = P[e * (seg + 1):(e + 1) * (seg + 1) - 1]; P = np.vstack([P, ring]); N = np.vstack([N, np.repeat((t[e] * sg)[None], seg, 0)]); UV = np.vstack([UV, np.stack([np.cos(a[:-1]), np.sin(a[:-1])], 1) * r[e] + r[e]]); I = np.r_[I, np.full(seg, 1 + (e > 0))]
            f = np.array([[b, b + i, b + i + 1] for i in range(1, seg - 1)]); q = np.cross(P[f[0][1]] - P[f[0][0]], P[f[0][2]] - P[f[0][0]]); F = np.vstack([F, f if np.dot(q, t[e] * sg) > 0 else f[:, ::-1]])
    return P, N, UV, I, F
def g_surf(P, uv=None, flip=False, close_u=False):
    """Grid of points [nu, nv, 3] to a smooth sheet. Faces towards cross(du, dv)."""
    P = np.asarray(P, float); nu, nv = P.shape[:2]
    if close_u: Q = np.concatenate([P[-2:-1], P, P[1:2]]); du = Q[2:] - Q[:-2]
    else: du = np.gradient(P, axis=0)
    dv = np.gradient(P, axis=1); N = unit(np.cross(du, dv))
    if uv is None:
        su = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]; sv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0))]; uv = np.stack(np.meshgrid(su, sv, indexing='ij'), 2)
    k = np.arange(nu * nv).reshape(nu, nv); A, B, C, D = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel(); F = np.vstack([np.stack([A, B, C], 1), np.stack([A, C, D], 1)])
    if flip: F = F[:, ::-1]; N = -N
    return P.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), np.zeros(nu * nv, int), F
def g_pillow(w, h, d, nu=16, nv=10, e=.55, sag=0, seed=0, crease=.0):
    """Stuffed thing: cushion, mattress, bolster, folded cloth. e near 0 is boxy, 1 is round. Stands on y = 0."""
    u = np.linspace(0, 2 * math.pi, nu + 1); v = np.linspace(-math.pi / 2, math.pi / 2, nv + 1); f = lambda c, p: np.sign(c) * np.abs(c) ** p
    U, V = np.meshgrid(u, v, indexing='ij'); X = f(np.cos(V), e) * f(np.cos(U), e) * w / 2; Z = -f(np.cos(V), e) * f(np.sin(U), e) * d / 2; Y = f(np.sin(V), e) * h / 2
    if sag: Y -= sag * np.maximum(0, 1 - (2 * X / w) ** 2) * np.maximum(0, 1 - (2 * Z / d) ** 2) * (Y > 0)
    if crease: Y += crease * noise2(X * 9 + seed, Z * 9, seed) * (Y > 0)
    P = np.stack([X, Y + h / 2, Z], 2); g = g_surf(P, close_u=True); n = g[1].reshape(nu + 1, nv + 1, 3); n[:, 0] = [0, -1, 0]; n[:, -1] = [0, 1, 0]
    F = g[4]; a = np.linalg.norm(np.cross(g[0][F[:, 1]] - g[0][F[:, 0]], g[0][F[:, 2]] - g[0][F[:, 0]]), axis=1); F = F[a > 1e-10]
    return g[0], n.reshape(-1, 3), g[2], g[3], F
def g_plate(poly, t, c=0):
    """Flat board cut to an outline [(x, y)…] anticlockwise, thickness t towards +z, back at z = 0."""
    p = np.asarray(poly, float); n = len(p); cen = p.mean(0); ears = _ears(p); P, N, UV, I, F = [], [], [], [], []
    for z, s in ((t, 1), (0, -1)): b = len(P); P += [[x, y, z] for x, y in p]; N += [[0, 0, s]] * n; UV += (p - p.min(0)).tolist(); I += [0 if s > 0 else 1] * n; F += [[b + i for i in (e if s > 0 else e[::-1])] for e in ears]
    L = 0
    for i in range(n):
        a, b_ = p[i], p[(i + 1) % n]; d = b_ - a; l = np.linalg.norm(d); m = [d[1] / l, -d[0] / l, 0]; b = len(P)
        P += [[*a, 0], [*b_, 0], [*b_, t], [*a, t]]; N += [m] * 4; UV += [[L, 0], [L + l, 0], [L + l, t], [L, t]]; I += [2] * 4; F += [[b, b + 1, b + 2], [b, b + 2, b + 3]]; L += l
    return np.array(P, float), np.array(N, float), np.array(UV, float), np.array(I), np.array(F)
def _ears(p):
    idx = list(range(len(p))); out = []; area = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); go = 0
    while len(idx) > 3 and go < 4000:
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]; a, b, c = p[i], p[j], p[l]
            if area(a, b, c) <= 1e-12: continue
            if any(area(a, b, p[m]) >= 0 and area(b, c, p[m]) >= 0 and area(c, a, p[m]) >= 0 for m in idx if m not in (i, j, l)): continue
            out.append([i, j, l]); idx.pop(k); break
        else: idx.pop()
        go += 1
    return out + [idx]
def g_join(*gs):
    P, N, U, I, F = [], [], [], [], []; n = k = 0
    for a, b, c, d, f in gs: P.append(a); N.append(b); U.append(c); I.append(d + k); F.append(f + n); n += len(a); k += d.max() + 1
    return np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I), np.concatenate(F)
def g_move(g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    R = rot(ry, rx, rz); s = np.broadcast_to(np.asarray(s, float), (3,)); N = unit((g[1] / s) @ R.T); F = g[4] if np.prod(s) > 0 else g[4][:, ::-1]
    return (g[0] * s) @ R.T + [x, y, z], N, g[2], g[3], F

# ---------------------------------------------------------------- the room
CLOTHY = 'cloth'   # same textures as trim, seen from both sides
class Room:
    def __init__(self, rid, title='', accent='', seed=None):
        self.id = rid; self.side = rid[-1]; self.floor = dims.FLOOR[rid[:-1]]; self.h = dims.height(self.floor); self.x0, self.x1 = dims.FACE[self.side]; self.zb = dims.BACK
        self.cx = (self.x0 + self.x1) / 2; self.title, self.accent = title, accent; self.rng = random.Random(seed if seed is not None else rid); self.np = np.random.default_rng(abs(hash(rid)) % 1000 if False else sum(map(ord, rid)) * 7)
        self.parts = {'': {}}; self.nodes = {}; self.order = []; self.lamps = []; self.solids, self.marks, self.loose, self.loose_defs = [], [], [], {}; self.shots = {}; self.look = {}; self.windows = []; self.notes = []
        self._M = [(np.eye(3), np.zeros(3), np.ones(3))]; self._g = ''; self._mesh = {}; self.slots = []
    # --- where we are
    def at(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1): return _At(self, x, y, z, ry, rx, rz, s)
    def node(self, name, x=0, y=0, z=0, ry=0, rx=0, rz=0, share=None, **extras):
        """Everything added inside is a separate part that the game can move about its own origin. share: reuse the shape."""
        return _Node(self, name, x, y, z, ry, rx, rz, share, extras)
    def world(self, x, y, z):
        R, t, s = self._M[-1]; return R @ (np.array([x, y, z], float) * s) + t
    # --- putting shapes in
    def put(self, m, g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1, tint='#ffffff', scale=1.0, both=False, shade=None, vary=.05):
        """m: band of the trim sheet. tint multiplies it. shade(P) -> 0..1.x per vertex for dirt and folds. both: seen from both sides."""
        if (x, y, z, ry, rx, rz) != (0, 0, 0, 0, 0, 0) or not np.isscalar(s) or s != 1: g = g_move(g, x, y, z, ry, rx, rz, s)
        P, N, UV, I, F = g; b = BANDS.get(m)
        col = np.repeat((lin(tint) * (1 + self.rng.uniform(-vary, vary)))[None], len(P), 0)
        if shade is not None: col = col * np.asarray(shade(P))[:, None]
        if b:
            n = I.max() + 1; hi = np.zeros(n); np.maximum.at(hi, I, UV[:, 1]); lo = np.full(n, 1e9); np.minimum.at(lo, I, UV[:, 1]); size = (hi - lo) / scale; k = np.maximum(1, size / b['h'])
            slack = np.maximum(0, b['h'] - size / k); ro = np.array([self.rng.random() for _ in range(2 * n)]).reshape(2, n)
            u = UV[:, 0] / scale / k[I] / b['w'] + ro[0][I]; v = ((UV[:, 1] - lo[I]) / scale / k[I] + slack[I] * ro[1][I]) / b['h']; UV = np.stack([u, b['v0'] + np.clip(v, 0, 1) * (b['v1'] - b['v0'])], 1)
        self._add('cloth' if both else 'trim', P, N, UV, col, F)
    def _add(self, mat, P, N, UV, C, F):
        R, t, s = self._M[-1]; P = (P * s) @ R.T + t; N = unit((N / s) @ R.T)
        if np.prod(s) < 0: F = F[:, ::-1]
        self.parts[self._g].setdefault(mat, []).append((P.astype(np.float32), N.astype(np.float32), UV.astype(np.float32), np.clip(C, 0, 1).astype(np.float32), F.astype(np.int32)))
    def box(self, m, x, y, z, w, h, d, ry=0, c=.004, tint='#ffffff', rx=0, rz=0, grain=None, faces='xXyYzZ', **k): self.put(m, g_box(w, h, d, c, faces, grain), x, y, z, ry, rx, rz, tint=tint, **k)
    def cyl(self, m, x, y, z, r, h, seg=16, r2=None, tint='#ffffff', ry=0, rx=0, rz=0, c=.002, **k): self.put(m, g_cyl(r, h, seg, r2, c), x, y, z, ry, rx, rz, tint=tint, **k)
    def lathe(self, m, x, y, z, prof, seg=20, tint='#ffffff', ry=0, rx=0, rz=0, sharp=35, **k): self.put(m, g_lathe(prof, seg, sharp=sharp), x, y, z, ry, rx, rz, tint=tint, **k)
    def tube(self, m, pts, r, seg=8, tint='#ffffff', closed=False, smooth=0, **k):
        kw = {a: k.pop(a) for a in ('caps', 'flat', 'up') if a in k}
        self.put(m, g_tube(spline(pts, smooth, closed) if smooth else pts, r, seg, closed, **kw), tint=tint, **k)
    def scan(self, key, x=0, y=0, z=0, ry=0, s=1, rx=0, rz=0, tint='#ffffff', vary=.04):
        d = _scan(key); g = g_move((d['P'], d['N'], d['UV'], d['M'], d['F']), x, y, z, ry, rx, rz, s); c = lin(tint) * (1 + self.rng.uniform(-vary, vary))
        if key in SCANS['leaf']: uv = (d['UV'] * 512 + [SCANS['leaf'][key], 0]) / [1024, 512]; self._add('leaf', g[0], g[1], uv, np.repeat(c[None], len(uv), 0), g[4]); return
        fm = d['M'][d['F'][:, 0]]
        for i, (pg, tx, ty, tz) in SCANS['tiles'][key].items():
            f = g[4][fm == int(i)]
            if not len(f): continue
            v, inv = np.unique(f, return_inverse=True); W, H = SCANS['pages'][pg]; uv = (d['UV'][v] * (tz - 5) + 2.5 + [tx, ty]) / [W, H]; self._add(f'scan{pg + 1}', g[0][v], g[1][v], uv, np.repeat(c[None], len(v), 0), inv.reshape(-1, 3))
    def pic(self, name, x, y, z, w, h=None, ry=0, rx=0, rz=0, tint='#ffffff', grid=1, bend=None, mat=None, part=(0, 0, 1, 1), both=False):
        """A painted picture lying in the xy plane, centred on x, y, facing +z. bend(P) may push the sheet about."""
        a = ART['pics'].get(name) or ART['pics']['blank']; h = h or w * a[4] / a[3] * (part[3] - part[1]) / (part[2] - part[0])
        n = grid if isinstance(grid, tuple) else (grid, grid); u, v = np.meshgrid(np.linspace(0, 1, n[0] + 1), np.linspace(0, 1, n[1] + 1), indexing='ij'); P = np.stack([(u - .5) * w, (v - .5) * h, u * 0], 2)
        if bend: P = bend(P)
        g = g_surf(P); g = g_move(g, x, y, z, ry, rx, rz); W, H = ART['pages'][a[0]]; U = part[0] + (part[2] - part[0]) * u; V = part[1] + (part[3] - part[1]) * (1 - v)
        uv = np.stack([(a[1] + .5 + U * (a[3] - 1)) / W, (a[2] + .5 + V * (a[4] - 1)) / H], 2).reshape(-1, 2); self._add(mat or (f'art{a[0] + 1}' + ('b' if both else '')), g[0], g[1], uv, np.repeat(lin(tint)[None], len(uv), 0), g[4])
    def wrap(self, name, g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1, tint='#ffffff', part=(0, 0, 1, 1), both=False):
        """Any shape with its UVs stretched to one picture (labels round tins, painted cloth)."""
        a = ART['pics'].get(name) or ART['pics']['blank']; g = g_move(g, x, y, z, ry, rx, rz, s); q = g[2] - g[2].min(0); q = q / np.maximum(q.max(0), 1e-9); W, H = ART['pages'][a[0]]
        uv = np.stack([(a[1] + .5 + (part[0] + (part[2] - part[0]) * q[:, 0]) * (a[3] - 1)) / W, (a[2] + .5 + (part[1] + (part[3] - part[1]) * (1 - q[:, 1])) * (a[4] - 1)) / H], 1); self._add(f'art{a[0] + 1}' + ('b' if both else ''), g[0], g[1], uv, np.repeat(lin(tint)[None], len(uv), 0), g[4])
    def glass(self, g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1, tint='#dfeee6'):
        g = g_move(g, x, y, z, ry, rx, rz, s); self._add('glass', g[0], g[1], g[2] * 0, np.repeat(lin(tint)[None], len(g[0]), 0), g[4])
    def glow(self, g, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1, tint='#ffd9a0'):
        g = g_move(g, x, y, z, ry, rx, rz, s); self._add('glow', g[0], g[1], g[2] * 0, np.repeat(lin(tint)[None], len(g[0]), 0), g[4])
    # --- things the other teams read
    def lamp(self, name, x, y, z, color='#ffd2a1', power=60, size=.05, kind='bulb', when='dark', flicker=None, look=None, w=None):
        p = self.world(x, y, z); self.lamps.append(dict(name='lamp:' + name, pos=[round(float(v), 3) for v in p], color=[round(float(v), 4) for v in lin(color)], power=power, size=size, kind=kind, when=when, **({'flicker': flicker} if flicker else {}), **({'aim': look} if look else {}), **({'w': w} if w else {})))
    def solid(self, name, x, z, w, d, y0, y1, ry=0, mat='wood'):
        p = self.world(x, 0, z); R, _, s = self._M[-1]; a = math.degrees(math.atan2(R[0, 2], R[0, 0])); s = np.abs(s)
        self.solids.append(dict(id=f'{self.id}:{name}', shape='box', x=_r(p[0]), z=_r(p[2]), w=_r(w * s[0]), d=_r(d * s[2]), ry=round(math.radians(ry + a), 4), y0=_r(y0 * s[1] + p[1]), y1=_r(y1 * s[1] + p[1]), mat=mat))
    def round(self, name, x, z, r, y0, y1, mat='wood'):
        p = self.world(x, 0, z); s = self._M[-1][2]; self.solids.append(dict(id=f'{self.id}:{name}', shape='cyl', x=_r(p[0]), z=_r(p[2]), r=_r(r * abs(s[0])), y0=_r(y0 * s[1] + p[1]), y1=_r(y1 * s[1] + p[1]), mat=mat))
    def mark(self, name, kind, x, z, ry=0, seat=None, **k):
        p = self.world(x, 0, z); R = self._M[-1][0]; a = math.degrees(math.atan2(R[0, 2], R[0, 0])); q = (ry + a + 180) % 360 - 180
        self.marks.append(dict(id=f'{self.id}:{name}', kind=kind, x=_r(p[0]), z=_r(p[2]), ry=round(math.radians(q), 3), **({'seat': _r(seat)} if seat is not None else {}), room=self.id, **k))
    def shot(self, name, at, look, fov=35): self.shots[name] = (at, look, fov)
    # --- counting
    def tris(self): return sum(len(c[4]) for g in self.parts.values() for m in g.values() for c in m)
def _r(v): return round(float(v), 3)
class _At:
    def __init__(s, R, x, y, z, ry, rx, rz, k): s.R = R; s.a = (rot(ry, rx, rz), np.array([x, y, z], float), np.broadcast_to(np.asarray(k, float), (3,)))
    def __enter__(s):
        R, t, k = s.R._M[-1]; r2, t2, k2 = s.a
        if not np.allclose(k, k[0]) and not np.allclose(r2, np.eye(3)): raise ValueError('turn first, then stretch')
        s.R._M.append((R @ r2, R @ (t2 * k) + t, k * k2)); return s.R
    def __exit__(s, *e): s.R._M.pop()
class _Node:
    def __init__(s, R, name, x, y, z, ry, rx, rz, share, extras): s.R, s.name, s.a, s.share, s.x = R, name, (x, y, z, ry, rx, rz), share, extras
    def __enter__(s):
        R = s.R; A = _At(R, *s.a, 1); A.__enter__(); Rm, t, k = R._M.pop(); s.pg = R._g; parent = s.pg; n = s.name; i = 2
        while n in R.nodes: n = f'{s.name}.{i}'; i += 1
        if parent: PR, pt, _ = R._abs[parent]; lt, lr = t, Rm; Rm_abs, t_abs = PR @ Rm, PR @ t + pt
        else: Rm_abs, t_abs = Rm, t
        if not hasattr(R, '_abs'): R._abs = {}
        R._abs[n] = (Rm_abs, t_abs); R.nodes[n] = dict(t=t, q=quat(Rm), parent=parent or None, extras=s.x, share=s.share, k=k.copy()); R.parts[n] = {}; R._g = n; R._M.append((np.eye(3), np.zeros(3), k)); s.n = n; s.keep = R.world; s.skip = s.share in R._mesh
        return R
    def __exit__(s, *e):
        R = s.R; R._M.pop(); R._g = s.pg
        if s.share:
            if s.skip: R.parts[s.n] = {}
            else: R._mesh[s.share] = s.n
_cache = {}
def _scan(k):
    if k not in _cache: z = np.load(f'{WORK}/scan/{k}.npz'); _cache[k] = {a: z[a] for a in z.files}
    return _cache[k]

# ---------------------------------------------------------------- materials, as every reader needs them
def materials():
    """name -> textures and settings. The same names are used in every room, so the game can keep one set of textures."""
    m = {}; T = lambda n: dict(map=f'tex/{n}_col.webp', orm=f'tex/{n}_orm.webp', normal=f'tex/{n}_nor.webp')
    m['trim'] = dict(**T('trim'), repeat=True); m['cloth'] = dict(**T('trim'), repeat=True, double=True)
    for i in range(len(SCANS.get('pages', []))): m[f'scan{i + 1}'] = T(f'scan{i + 1}')
    for i in range(len(ART.get('pages', []))): m[f'art{i + 1}'] = dict(map=f'tex/art{i + 1}_col.webp', rough=.62, metal=0); m[f'art{i + 1}b'] = dict(map=f'tex/art{i + 1}_col.webp', rough=.8, metal=0, double=True)
    m['leaf'] = dict(map='tex/leaf_col.webp', rough=.6, metal=0, double=True, cut=.45)
    m['glass'] = dict(rough=.06, metal=0, alpha=.2); m['mirror'] = dict(rough=.07, metal=1); m['glow'] = dict(unlit=True)
    return m

def write_glb(R, path, tex='tex/', ext='.webp'):
    """Plain GLB. Textures stay outside the file so all rooms share them."""
    mats = materials(); used = []; J = dict(asset=dict(version='2.0', generator='liftman rooms'), scene=0, scenes=[dict(name=R.id, nodes=[], extras=dict(room=R.id))], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], images=[], textures=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)]); B = bytearray(); imgs = {}
    def acc(a, comp, typ, target, norm=False, mm=False):
        a = np.ascontiguousarray(a); 
        while len(B) % 4: B.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=target)); B.extend(a.tobytes()); d = dict(bufferView=len(J['bufferViews']) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        J['accessors'].append(d); return len(J['accessors']) - 1
    def tx(uri):
        uri = uri.replace('tex/', tex).replace('.webp', ext)
        if uri not in imgs: J['images'].append(dict(uri=uri, name=os.path.basename(uri).split('.')[0])); J['textures'].append(dict(sampler=0, **({'extensions': {'EXT_texture_webp': dict(source=len(J['images']) - 1)}} if ext == '.webp' else dict(source=len(J['images']) - 1)))); imgs[uri] = len(J['textures']) - 1
        return imgs[uri]
    def mat(n):
        if n in used: return used.index(n)
        d = mats[n]; p = dict(metallicFactor=d.get('metal', 1), roughnessFactor=d.get('rough', 1)); o = dict(name=n, pbrMetallicRoughness=p)
        if 'map' in d: p['baseColorTexture'] = dict(index=tx(d['map']))
        if 'orm' in d: p['metallicRoughnessTexture'] = dict(index=tx(d['orm'])); o['normalTexture'] = dict(index=tx(d['normal']))
        if d.get('double'): o['doubleSided'] = True
        if d.get('cut'): o['alphaMode'] = 'MASK'; o['alphaCutoff'] = d['cut']
        if 'alpha' in d: p['baseColorFactor'] = [1, 1, 1, d['alpha']]; o['alphaMode'] = 'BLEND'
        if d.get('unlit'): o['extensions'] = {'KHR_materials_unlit': {}}
        J['materials'].append(o); used.append(n); return len(used) - 1
    def mesh(parts, name):
        pr = []
        for m, ch in parts.items():
            P, N, U, C = (np.concatenate([c[i] for c in ch]) for i in range(4)); n = 0; F = []
            for c in ch: F.append(c[4] + n); n += len(c[0])
            F = np.concatenate(F); C = np.c_[C, np.ones(len(C))]; at = dict(POSITION=acc(P, 5126, 'VEC3', 34962, mm=True), NORMAL=acc(N, 5126, 'VEC3', 34962))
            if 'map' in mats[m]: at['TEXCOORD_0'] = acc(U, 5126, 'VEC2', 34962)
            at['COLOR_0'] = acc((C * 65535 + .5).astype(np.uint16), 5123, 'VEC4', 34962, norm=True); pr.append(dict(attributes=at, indices=acc(F.astype(np.uint32).ravel(), 5125, 'SCALAR', 34963), material=mat(m)))
        if not pr: return None
        J['meshes'].append(dict(name=name, primitives=pr)); return len(J['meshes']) - 1
    J['nodes'].append(dict(name=R.id, mesh=mesh(R.parts[''], R.id))); J['scenes'][0]['nodes'].append(0); at = {}
    for n, d in R.nodes.items():
        i = len(J['nodes']); at[n] = i; o = dict(name=n, translation=[float(v) for v in d['t']], rotation=d['q'])
        if d['extras']: o['extras'] = _plain(d['extras'])
        src = R._mesh.get(d['share'], n)
        ms = J['nodes'][at[src]].get('mesh') if src != n else mesh(R.parts[n], n)
        if ms is not None: o['mesh'] = ms
        J['nodes'].append(o)
        if d['parent']: J['nodes'][at[d['parent']]].setdefault('children', []).append(i)
        else: J['scenes'][0]['nodes'].append(i)
    for l in R.lamps: J['scenes'][0]['nodes'].append(len(J['nodes'])); J['nodes'].append(dict(name=l['name'], translation=l['pos'], extras={k: v for k, v in l.items() if k not in ('name', 'pos')}))
    ex = (['EXT_texture_webp'] if ext == '.webp' and J['images'] else []) + (['KHR_materials_unlit'] if 'glow' in used else [])
    if ex: J['extensionsUsed'] = ex
    if ext == '.webp' and J['images']: J['extensionsRequired'] = ['EXT_texture_webp']
    for k in [k for k in ('images', 'textures') if not J[k]]: del J[k]
    J['buffers'] = [dict(byteLength=len(B))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); B += b'\0' * (-len(B) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B))); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js); f.write(struct.pack('<I4s', len(B), b'BIN\0')); f.write(B)
def _plain(o):
    if isinstance(o, dict): return {k: _plain(v) for k, v in o.items()}
    if isinstance(o, (list, tuple, np.ndarray)): return [_plain(v) for v in o]
    return o.item() if isinstance(o, np.generic) else o
