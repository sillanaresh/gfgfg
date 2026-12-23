"""A small modeller. Everything is made of patches: a grid of points that knows its size in metres, so each one
gets a texture at true scale and its own rectangle in the light map. Game coordinates throughout."""
import json, math, struct
import numpy as np
import layers as LY

def rgb(h):
    """'#rrggbb' to linear."""
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mixc(a, b, k): return rgb(a) * (1 - k) + rgb(b) * k if isinstance(a, str) else np.asarray(a) * (1 - k) + np.asarray(b) * k
def unit(v): v = np.asarray(v, float); n = np.linalg.norm(v, axis=-1, keepdims=True); return v / np.maximum(n, 1e-12)
rng = np.random.default_rng(1937)

def clip(q, n, c):
    """Keeps the part of a polygon where n.p >= c."""
    out = []
    for i in range(len(q)):
        a, b = q[i], q[(i + 1) % len(q)]; da, db = a[0] * n[0] + a[1] * n[1] - c, b[0] * n[0] + b[1] * n[1] - c
        if da >= -1e-9: out.append(a)
        if (da > 1e-9 and db < -1e-9) or (da < -1e-9 and db > 1e-9): t = da / (da - db); out.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    return out

def on(facing, at, y=0.0, a=0.0):
    """Local frame on a wall: x along it (to the right as you look at it), y up, z out into the room. `a` is the world x or z of local zero."""
    M = np.eye(4); ex, ez = {'+z': ((1, 0, 0), (0, 0, 1)), '-z': ((-1, 0, 0), (0, 0, -1)), '+x': ((0, 0, -1), (1, 0, 0)), '-x': ((0, 0, 1), (-1, 0, 0))}[facing]
    M[:3, 0], M[:3, 2] = ex, ez; M[:3, 3] = (a, y, at) if facing[1] == 'z' else (at, y, a); return M

class Kit:
    def __init__(self):
        self.parts, self.charts, self.key, self.off = {}, {}, None, np.zeros(3)
        self.M = None

    def into(self, atlas, group):
        """Everything after this goes into mesh `group`, lit by light map `atlas`."""
        self.key = (atlas, group); self.parts.setdefault(self.key, []); self.charts.setdefault(atlas, []); return self
    def at(self, x=0, y=0, z=0): self.off = np.array([x, y, z], float); return self
    def frame(self, M=None): self.M = None if M is None else np.asarray(M, float); return self

    def chart(self, w, h, density=1.0):
        a = self.charts[self.key[0]]; a.append([max(w, .004), max(h, .004), density]); return len(a) - 1

    def add(self, P, N, uv, luv, chart, idx, layer, tint, flip=False):
        P = np.asarray(P, float).reshape(-1, 3); N = np.asarray(N, float).reshape(-1, 3)
        if self.M is not None: P = P @ self.M[:3, :3].T + self.M[:3, 3]; N = N @ self.M[:3, :3].T
        if isinstance(layer, str): layer = LY.ID[layer]
        t = rgb(tint) if isinstance(tint, str) else np.asarray(tint, float)
        T = np.broadcast_to(t, (len(P), 3)) if t.ndim == 1 else t.reshape(-1, 3)
        uv = np.asarray(uv, float).reshape(-1, 2)
        if layer or not self.key[1].startswith('decal'): uv = uv - np.floor(uv.min(0))
        idx = np.asarray(idx, np.int64).reshape(-1, 3)
        if flip: idx = idx[:, ::-1]
        self.parts[self.key].append(dict(P=P + self.off, N=unit(N), uv=np.asarray(uv, float).reshape(-1, 2), luv=np.asarray(luv, float).reshape(-1, 2), chart=np.full(len(P), chart),
                                         tint=T, layer=np.full(len(P), layer), idx=idx))

    # ---- grids
    def grid(self, P, layer, tint='#ffffff', smooth=True, normals=None, density=1.0, uv=None, scale=1.0, spin=False, flip=False, uv0=None):
        """P[m, n, 3]. Rows run along v, columns along u. Outward is dP/du x dP/dv."""
        P = np.asarray(P, float); m, n = P.shape[:2]
        du = np.linalg.norm(np.diff(P, axis=1), axis=2).max(axis=0) if n > 1 else np.zeros(0); dv = np.linalg.norm(np.diff(P, axis=0), axis=2).max(axis=1)
        u, v = np.r_[0, np.cumsum(du)], np.r_[0, np.cumsum(dv)]
        U, V = np.meshgrid(u, v)
        if normals is None:
            gu, gv = np.gradient(P, axis=1), np.gradient(P, axis=0)
            if np.allclose(P[:, 0], P[:, -1]) and n > 3: g = (P[:, 1] - P[:, -2]) / 2; gu[:, 0] = gu[:, -1] = g
            if np.allclose(P[0], P[-1]) and m > 3: g = (P[1] - P[-2]) / 2; gv[0] = gv[-1] = g
            normals = np.cross(gu, gv)
            bad = np.linalg.norm(normals, axis=2) < 1e-12
            if bad.any():
                for i, j in zip(*np.nonzero(bad)):
                    i2 = i + 1 if i < m - 1 and not bad[i + 1, j] else i - 1; normals[i, j] = normals[max(0, min(m - 1, i2)), j]
        if flip: normals = -normals
        t = LY.TILE[layer] * scale
        if uv is None:
            uv = np.stack([V, U] if spin else [U, V], -1) / t + (rng.random(2) if uv0 is None else np.asarray(uv0))
        if not smooth:
            quads = [(i, j) for i in range(m - 1) for j in range(n - 1)]
            I = np.array([[(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)] for i, j in quads]); a, b = I[..., 0], I[..., 1]
            p = P[a, b]; nn = np.cross(p[:, 1] - p[:, 0], p[:, 3] - p[:, 0]); nn = np.where(np.linalg.norm(nn, axis=1, keepdims=True) < 1e-12, np.cross(p[:, 2] - p[:, 1], p[:, 3] - p[:, 1]), nn)
            if flip: nn = -nn
            c = self.chart(u[-1], v[-1], density); k = np.arange(len(quads))[:, None] * 4
            t2 = np.asarray(tint) if not isinstance(tint, str) else tint
            if not isinstance(tint, str) and t2.ndim == 3: t2 = t2[a, b]
            return self.add(p, np.repeat(nn[:, None], 4, 1), uv[a, b], np.stack([U, V], -1)[a, b], c, np.concatenate([k + [0, 1, 2], k + [0, 2, 3]], 1), layer, t2, flip)
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij'); a = (i * n + j).ravel(); idx = np.stack([a, a + 1, a + n + 1, a, a + n + 1, a + n], 1)
        self.add(P, normals, uv, np.stack([U, V], -1), self.chart(u[-1], v[-1], density), idx, layer, tint, flip)

    def quad(self, a, b, c, d, layer, tint='#ffffff', **k):
        """Corners anticlockwise seen from the front."""
        self.grid(np.array([[a, b], [d, c]], float), layer, tint, smooth=False, **k)

    # ---- flat things that share one chart
    def plane(self, origin, eu, ev, w, h, cells, density=1.0, spin=False, uv0=None):
        """A flat panel w by h. cells: (u0, u1, v0, v1, layer, tint) rectangles, or (polygon[[u,v]..], layer, tint)."""
        o, eu, ev = (np.asarray(v, float) for v in (origin, eu, ev)); n = np.cross(eu, ev); c = self.chart(w, h, density); off = rng.random(2) if uv0 is None else np.asarray(uv0, float)
        for cell in cells:
            if len(cell) == 6: u0, u1, v0, v1, layer, tint = cell; poly = np.array([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], float)
            else: poly, layer, tint = cell; poly = np.asarray(poly, float)
            if len(poly) < 3: continue
            P = o + poly[:, :1] * eu + poly[:, 1:] * ev; k = len(poly)
            t = LY.TILE[layer if isinstance(layer, str) else 'wall']; q = poly[:, ::-1] if spin else poly
            self.add(P, np.broadcast_to(n, P.shape), q / t + off, poly, c, [[0, i, i + 1] for i in range(1, k - 1)], layer, tint)

    @staticmethod
    def cut(w, h, holes, bands):
        """Rectangles that cover a w by h wall except its holes (u0, u1, v0, v1), coloured by horizontal bands (v0, v1, layer, tint)."""
        out = []
        vs = sorted({0.0, h} | {min(max(v, 0), h) for b in bands for v in b[:2]} | {min(max(v, 0), h) for o in holes for v in o[2:]})
        for v0, v1 in zip(vs, vs[1:]):
            if v1 - v0 < 1e-6: continue
            mid = (v0 + v1) / 2; band = next(b for b in bands if b[0] <= mid <= b[1])
            cuts = sorted((max(o[0], 0), min(o[1], w)) for o in holes if o[2] < mid < o[3]); u = 0.0
            for a, b in cuts + [(w, w)]:
                if a - u > 1e-6: out.append((u, a, v0, v1, band[2], band[3]))
                u = max(u, b)
        return out

    def wall(self, facing, at, a0, a1, y0, y1, bands, holes=(), density=1.0, uv0=None):
        """facing '+x' '-x' '+z' '-z'. a0..a1 along the wall (z or x), holes (a0, a1, y0, y1) in the same numbers, bands in world y."""
        w, h = a1 - a0, y1 - y0
        o, eu = {'+z': ((a0, y0, at), (1, 0, 0)), '-z': ((a1, y0, at), (-1, 0, 0)), '+x': ((at, y0, a1), (0, 0, -1)), '-x': ((at, y0, a0), (0, 0, 1))}[facing]
        rev = facing in ('-z', '+x')
        H = [((a1 - b, a1 - a) if rev else (a - a0, b - a0)) + (c - y0, d - y0) for a, b, c, d in holes]
        self.plane(o, eu, (0, 1, 0), w, h, self.cut(w, h, H, [(b[0] - y0, b[1] - y0, b[2], b[3]) for b in bands]), density, uv0=uv0)

    def panel(self, facing, at, a0, a1, y0, y1, cells, density=1.0):
        """Like wall, but cells are ([[a, y]..], layer, tint) in world numbers. Anything outside the panel is clipped off."""
        w, h = a1 - a0, y1 - y0; rev = facing in ('-z', '+x')
        o, eu = {'+z': ((a0, y0, at), (1, 0, 0)), '-z': ((a1, y0, at), (-1, 0, 0)), '+x': ((at, y0, a1), (0, 0, -1)), '-x': ((at, y0, a0), (0, 0, 1))}[facing]; out = []
        for poly, layer, tint in cells:
            q = [[a1 - a if rev else a - a0, y - y0] for a, y in poly]
            for n, c in (((1, 0), 0), ((-1, 0), -w), ((0, 1), 0), ((0, -1), -h)): q = clip(q, n, c)
            if len(q) < 3: continue
            ar = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
            if abs(ar) > 1e-6: out.append((q if ar > 0 else q[::-1], layer, tint))
        self.plane(o, eu, (0, 1, 0), w, h, out, density)

    def floor(self, x0, x1, z0, z1, y, cells, up=True, density=1.0, uv0=None):
        """cells in world x, z: (x0, x1, z0, z1, layer, tint) or ([[x, z]..], layer, tint)."""
        w, h = x1 - x0, z1 - z0; out = []
        for c in cells:
            if len(c) == 6: poly = [[c[0], c[2]], [c[1], c[2]], [c[1], c[3]], [c[0], c[3]]]; layer, tint = c[4], c[5]
            else: poly, layer, tint = c
            q = [[p[0] - x0, (z1 - p[1]) if up else (p[1] - z0)] for p in poly]
            a = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
            out.append((q if a > 0 else q[::-1], layer, tint))
        self.plane((x0, y, z1) if up else (x0, y, z0), (1, 0, 0), (0, 0, -1) if up else (0, 0, 1), w, h, out, density, uv0=uv0)

    # ---- solids
    def box(self, x0, x1, y0, y1, z0, z1, layer, tint='#ffffff', faces='xXyYzZ', bevel=0.0, density=1.0, spin=False):
        """Capital letters are the far faces. With a bevel the edges catch the light."""
        lo, hi, b = np.array([x0, y0, z0], float), np.array([x1, y1, z1], float), min(bevel, (x1 - x0) / 2.5, (y1 - y0) / 2.5, (z1 - z0) / 2.5)
        spec = {'z': (2, 0), 'Z': (2, 1), 'x': (0, 0), 'X': (0, 1), 'y': (1, 0), 'Y': (1, 1)}
        axes = {'Z': ((1, 0, 0), (0, 1, 0)), 'z': ((-1, 0, 0), (0, 1, 0)), 'X': ((0, 0, -1), (0, 1, 0)), 'x': ((0, 0, 1), (0, 1, 0)), 'Y': ((1, 0, 0), (0, 0, -1)), 'y': ((1, 0, 0), (0, 0, 1))}
        mid, half = (lo + hi) / 2, (hi - lo) / 2
        for f in faces:
            k, far = spec[f]; eu, ev = (np.array(v, float) for v in axes[f]); n = np.cross(eu, ev); hu, hv = abs(half @ eu), abs(half @ ev)
            c = mid + n * half[k]
            if b <= 0: self.plane(c - eu * hu - ev * hv, eu, ev, 2 * hu, 2 * hv, [(0, 2 * hu, 0, 2 * hv, layer, tint)], density, spin); continue
            # face shrunk by the bevel, with a ring sloping to the corner line shared with its neighbours
            U, V = np.array([-hu, -hu + b, hu - b, hu]), np.array([-hv, -hv + b, hv - b, hv]); P = np.zeros((4, 4, 3)); Nn = np.zeros((4, 4, 3)); r = b * .2929
            for i in range(4):
                for j in range(4):
                    eu_, ev_ = i in (0, 3), j in (0, 3); inn = r if (eu_ or ev_) else 0
                    uu = U[i] + (r if i == 0 else -r if i == 3 else 0); vv = V[j] + (r if j == 0 else -r if j == 3 else 0)
                    P[j, i] = c + eu * uu + ev * vv - n * inn
                    Nn[j, i] = unit(n + (eu * np.sign(U[i]) if eu_ else 0) + (ev * np.sign(V[j]) if ev_ else 0))
            self.grid(P, layer, tint, normals=Nn, density=density, spin=spin)

    def sweep(self, path, profile, layer, tint='#ffffff', closed=False, hard=30, density=1.0, spin=False, caps=False):
        """Runs a profile [(out, up)..] along a level path [(x, y, z)..]; out is to the right of travel. Mitred corners."""
        path = np.asarray(path, float); prof = np.asarray(profile, float); k = len(path)
        if prof[-1, 1] < prof[0, 1]: prof = prof[::-1]
        d = unit(np.diff(path, axis=0)); side = np.stack([-d[:, 2], np.zeros(len(d)), d[:, 0]], 1)
        mit = np.zeros((k, 3))
        for i in range(k):
            a = side[i - 1] if i > 0 else (side[-1] if closed else side[0]); b = side[i] if i < k - 1 else (side[0] if closed else side[-1]); s = unit(a + b); mit[i] = s / max(.3, s @ b)
        runs = self.runs(prof, hard)
        tot = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; alen = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        corner = [i for i in range(1, k - 1) if d[i - 1] @ d[i] < math.cos(math.radians(hard))]; segs = list(zip([0] + corner, corner + [k - 1]))
        c = self.chart(tot[-1], alen[-1], density); t = LY.TILE[layer]; off = rng.random(2)
        for a, b in runs:
            for s0, s1 in segs:
                ii = np.arange(s0, s1 + 1); pr = prof[a:b + 1]
                P = path[ii][:, None] + mit[ii][:, None] * pr[None, :, :1] + np.array([0, 1, 0]) * pr[None, :, 1:]
                tp = np.gradient(pr, axis=0); nn = np.stack([tp[:, 1], -tp[:, 0]], 1)
                sd = np.array([unit((side[i - 1] if i > s0 else side[min(i, len(side) - 1)]) + (side[i] if i < s1 else side[i - 1])) for i in ii])
                N = sd[:, None] * nn[None, :, :1] + np.array([0, 1, 0]) * nn[None, :, 1:]
                U, V = np.meshgrid(tot[a:b + 1], alen[ii]); uv = np.stack([V, U] if not spin else [U, V], -1) / t + off
                m, n = P.shape[:2]; I, J = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij'); q = (I * n + J).ravel(); idx = np.stack([q, q + 1, q + n + 1, q, q + n + 1, q + n], 1)
                self.add(P, N, uv, np.stack([U, V], -1), c, idx, layer, tint, self.wrong(P, N))
        if caps:
            for e, sg in ((0, -1), (k - 1, 1)):
                P = path[e] + mit[e] * prof[:, :1] + np.array([0, 1, 0]) * prof[:, 1:]; self.fan(P, layer, tint, d[min(e, len(d) - 1)] * sg, density)

    @staticmethod
    def wrong(P, N):
        a = np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]); return float(a @ N[0, 0]) < 0
    @staticmethod
    def runs(prof, hard):
        d = unit(np.diff(prof, axis=0)); br = [i for i in range(1, len(prof) - 1) if d[i - 1] @ d[i] < math.cos(math.radians(hard))]; return list(zip([0] + br, br + [len(prof) - 1]))

    def fan(self, P, layer, tint, normal, density=1.0):
        """A flat convex polygon."""
        P = np.asarray(P, float); n = unit(normal); eu = unit(np.cross([0, 1, 0], n)) if abs(n[1]) < .9 else np.array([1., 0, 0]); ev = np.cross(n, eu); q = np.stack([(P - P[0]) @ eu, (P - P[0]) @ ev], 1); q -= q.min(0)
        area = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
        w, h = q.max(0); self.add(P, np.broadcast_to(n, P.shape), q / LY.TILE[layer], q, self.chart(w, h, density), [[0, i, i + 1] for i in range(1, len(P) - 1)], layer, tint, flip=area < 0)

    def lathe(self, cx, cy, cz, profile, layer, tint='#ffffff', seg=20, hard=35, arc=(0, 2 * math.pi), axis='y', density=1.0, wob=0.0):
        """profile [(r, y)..] from bottom to top."""
        prof = np.asarray(profile, float); th = np.linspace(arc[0], arc[1], seg + 1); tot = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; rm = max(prof[:, 0].max(), 1e-3)
        span = rm * (arc[1] - arc[0]); c = self.chart(span, tot[-1], density); t = LY.TILE[layer]; off = rng.random(2)
        for a, b in self.runs(prof, hard):
            pr = prof[a:b + 1]; tp = np.gradient(pr, axis=0); nr, ny = tp[:, 1], -tp[:, 0]
            R = pr[:, :1] * (1 + wob * np.sin(3 * th + 1)[None])
            P = np.stack([R * np.sin(th), np.repeat(pr[:, 1:], seg + 1, 1), R * np.cos(th)], -1); N = np.stack([nr[:, None] * np.sin(th), np.repeat(ny[:, None], seg + 1, 1), nr[:, None] * np.cos(th)], -1)
            if axis == 'z': P, N = P[..., [0, 2, 1]] * [1, 1, 1], N[..., [0, 2, 1]]
            if axis == 'x': P, N = P[..., [1, 0, 2]], N[..., [1, 0, 2]]
            U, V = np.meshgrid(th / (arc[1] - arc[0]) * span - arc[0] / (arc[1] - arc[0]) * span, tot[a:b + 1]); m, n = P.shape[:2]
            I, J = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij'); q = (I * n + J).ravel(); idx = np.stack([q, q + 1, q + n + 1, q, q + n + 1, q + n], 1)
            tri = P.reshape(-1, 3)[idx]; g = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ok = np.linalg.norm(g, axis=1) > 1e-12
            s = np.sum(g * N.reshape(-1, 3)[idx[:, 0]], axis=1); flip = np.sum(np.sign(s[ok])) < 0
            self.add(P + [cx, cy, cz], N, np.stack([U, V], -1) / t + off, np.stack([U, V], -1), c, idx[ok], layer, tint, bool(flip))

    def cyl(self, x, y0, y1, z, r, layer, tint='#ffffff', seg=16, bevel=.004, bottom=False, **k):
        p = [(0, y1), (r - bevel, y1), (r, y1 - bevel), (r, y0)] + ([(0, y0)] if bottom else []); self.lathe(x, 0, z, p[::-1], layer, tint, seg, **k)

    def tube(self, path, r, layer, tint='#ffffff', sides=8, closed=False, density=.6, caps=False, taper=None, flat=None):
        """A bent bar. flat=(w, h) makes it a strap."""
        p = np.asarray(path, float); k = len(p); d = np.gradient(p, axis=0)
        if closed: d[0] = d[-1] = (p[1] - p[-2]) / 2
        d = unit(d); up = np.array([0, 1., 0]) if abs(d[0][1]) < .9 else np.array([1., 0, 0]); u = unit(np.cross(up, d[0])); U = [u]
        for i in range(1, k): u = unit(u - d[i] * (u @ d[i])); U.append(u)
        U = np.array(U); V = np.cross(d, U); th = np.linspace(0, 2 * math.pi, sides + 1)
        rr = np.full(k, r) if taper is None else np.asarray(taper, float) * r
        if flat:
            w, h = flat; q = np.array([[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]]) / 2
            for a, b in zip(q, q[1:]):
                P = np.stack([p + U * e[0] + V * e[1] for e in (a, b)], 1); self.grid(P, layer, tint, density=density, normals=np.broadcast_to((U * (b - a)[1] - V * (b - a)[0])[:, None], P.shape))
            return
        N = np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * V[:, None]; P = p[:, None] + N * rr[:, None, None]
        self.grid(P, layer, tint, normals=N, density=density)
        if caps:
            for e, s in ((0, -1), (k - 1, 1)): self.fan(P[e, :-1], layer, tint, d[e] * s, density)

    def pillar(self, plan, y0, y1, bands, closed=False, density=1.0, hard=30, cap=None):
        """A wall that follows a plan [(x, z)..], outside on the left of travel seen from above, with horizontal bands."""
        plan = np.asarray(plan, float)
        for a, b, layer, tint in bands:
            a, b = max(a, y0), min(b, y1)
            if b - a < 1e-6: continue
            for s, e in self.runs(plan, hard):
                q = plan[s:e + 1]; P = np.stack([np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1) for y in (a, b)]); tg = np.gradient(q, axis=0); n = np.stack([tg[:, 1], np.zeros(len(q)), -tg[:, 0]], 1)
                self.grid(P, layer, tint, normals=np.stack([n, n]), flip=False, density=density) if not self.wrong(P, np.stack([n, n])) else self.grid(P[:, ::-1], layer, tint, normals=np.stack([n, n])[:, ::-1], density=density)
        if cap: self.fan([(x, y1, z) for x, z in plan], cap[0], cap[1], (0, 1, 0), density)

    def ball(self, x, y, z, r, layer, tint='#ffffff', seg=12, rings=8, squash=1.0, density=.6):
        a = np.linspace(-math.pi / 2, math.pi / 2, rings + 1); self.lathe(x, y, z, [(max(math.cos(t) * r, 0), math.sin(t) * r * squash) for t in a], layer, tint, seg, hard=180, density=density)

    def decal(self, name, x, y, z, w, facing='+z', spin=0.0, h=None, tint='#ffffff', group=None, lift=.004):
        """A painted thing on a wall or floor, from the sign atlas. x, y, z is its middle."""
        keep = self.key; self.into(keep[0], group or 'decal'); u0, v0, u1, v1, ar = LY.atlas()[name]; h = h or w / ar
        eu, ev = {'+z': ((1, 0, 0), (0, 1, 0)), '-z': ((-1, 0, 0), (0, 1, 0)), '+x': ((0, 0, -1), (0, 1, 0)), '-x': ((0, 0, 1), (0, 1, 0)), '+y': ((1, 0, 0), (0, 0, -1)), '-y': ((1, 0, 0), (0, 0, 1)), '+yE': ((0, 0, -1), (-1, 0, 0)), '+yW': ((0, 0, 1), (1, 0, 0))}[facing]
        eu, ev = np.array(eu, float), np.array(ev, float); n = np.cross(eu, ev); c, s = math.cos(spin), math.sin(spin); eu, ev = eu * c + ev * s, ev * c - eu * s
        o = np.array([x, y, z], float) + n * lift; q = np.array([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]])
        P = o + q[:, :1] * eu + q[:, 1:] * ev
        self.add(P, np.broadcast_to(n, (4, 3)), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], q + [w / 2, h / 2], self.chart(w, h, .5), [[0, 1, 2], [0, 2, 3]], 0, tint); self.key = keep

    # ---- finishing
    def pack(self, atlas, size, pad=2, start=60.0):
        """Fits every chart into size x size at the finest scale that works. Returns pixels per metre and places."""
        ch = np.array(self.charts[atlas], float); lo, hi, best = 1.0, start * 2, None
        for _ in range(12):
            ppm = (lo + hi) / 2; got = self.shelf(ch, ppm, size, pad)
            if got is None: hi = ppm
            else: lo, best = ppm, (ppm, got)
        return best

    @staticmethod
    def shelf(ch, ppm, size, pad):
        w = np.maximum(np.ceil(ch[:, 0] * ch[:, 2] * ppm), 1) + pad * 2; h = np.maximum(np.ceil(ch[:, 1] * ch[:, 2] * ppm), 1) + pad * 2
        rot = h > w; W, H = np.where(rot, h, w), np.where(rot, w, h)
        if W.max() > size: return None
        out = np.zeros((len(ch), 5)); sky = [[0, 0, size]]            # skyline: x, y, width
        for i in np.lexsort((-W, -H)):
            best = None
            for s in range(len(sky)):
                x = sky[s][0]
                if x + W[i] > size: break
                y, k, left = 0, s, W[i]
                while left > 0: y = max(y, sky[k][1]); left -= sky[k][2]; k += 1
                if y + H[i] <= size and (best is None or y < best[1]): best = (x, y)
            if best is None: return None
            x, y = best; out[i] = (x + pad, y + pad, W[i] - pad * 2, H[i] - pad * 2, rot[i]); new = []
            for sx, sy, sw in sky:
                if sx + sw <= x or sx >= x + W[i]: new.append([sx, sy, sw]); continue
                if sx < x: new.append([sx, sy, x - sx])
                if sx + sw > x + W[i]: new.append([x + W[i], sy, sx + sw - x - W[i]])
            new.append([x, y + H[i], W[i]]); new.sort(); sky = []
            for s in new:
                if sky and sky[-1][1] == s[1]: sky[-1][2] += s[2]
                else: sky.append(s)
        return out

    def finish(self, sizes):
        """One set of arrays per (atlas, group)."""
        out = {}; self.ppm = {}
        for atlas in self.charts:
            if not self.charts[atlas]: continue
            size = sizes.get(atlas, sizes['*']); self.ppm[atlas], place = self.pack(atlas, size); ch = np.array(self.charts[atlas], float)
            for (a, g), parts in self.parts.items():
                if a != atlas or not parts: continue
                base = np.cumsum([0] + [len(p['P']) for p in parts]); m = {k: np.concatenate([p[k] for p in parts]) for k in ('P', 'N', 'uv', 'luv', 'chart', 'tint', 'layer')}
                m['idx'] = np.concatenate([p['idx'] + b for p, b in zip(parts, base)]); c = m['chart']; pl = place[c]; f = np.clip(m['luv'] / np.maximum(ch[c, :2], 1e-9), 0, 1); f = np.where(pl[:, 4:5] > 0, f[:, ::-1], f)
                # half a pixel in from the edge, so every sample lies on the surface
                m['luv'] = (pl[:, :2] + .5 + f * np.maximum(pl[:, 2:4] - 1, 0)) / size; m['luv'][:, 1] = 1 - m['luv'][:, 1]; out[(a, g)] = m
        return out

def tidy(m):
    """Drops slivers and welds equal vertices."""
    t = m['P'][m['idx']]; m['idx'] = m['idx'][np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-10]
    k = np.concatenate([np.round(m['P'] * 5e3), np.round(m['N'] * 200), np.round(m['uv'] * 2e3), np.round(m['luv'] * 16384), np.round(np.sqrt(np.clip(m['tint'], 0, 1)) * 255), m['layer'][:, None]], 1).astype(np.int64)
    used = np.zeros(len(k), bool); used[m['idx']] = True
    _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); idx = inv[m['idx']]
    keep = np.unique(idx); remap = np.zeros(len(first), np.int64); remap[keep] = np.arange(len(keep)); sel = first[keep]
    return {**{q: m[q][sel] for q in ('P', 'N', 'uv', 'luv', 'tint', 'layer')}, 'idx': remap[idx]}

UVMAX = 24   # texture coordinates are stored as 0..1 of this
def write_glb(path, meshes):
    """meshes: {name: dict(P, N, uv, luv, tint, layer, idx, extras)}. COLOR_0 is the square root of the tint, with the material number in alpha."""
    acc, views, blob, nodes, ms = [], [], bytearray(), [], []
    def put(a, comp, typ, target, norm=False, mm=False):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob.extend(a.tobytes())
        d = dict(bufferView=len(views) - 1, componentType=comp, count=len(a) if a.ndim > 1 else a.size, type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    for name, m in meshes.items():
        assert 'decal' in name or m['uv'].max() <= UVMAX, (name, m['uv'].max())
        col = np.concatenate([np.round(np.sqrt(np.clip(m['tint'], 0, 1)) * 255), m['layer'][:, None]], 1).astype(np.uint8)
        at = dict(POSITION=put(m['P'].astype('<f4'), 5126, 'VEC3', 34962, mm=True), NORMAL=put(m['N'].astype('<f4'), 5126, 'VEC3', 34962), TEXCOORD_0=put(np.round(np.clip(m['uv'] / (1 if 'decal' in name else UVMAX), 0, 1) * 65535).astype('<u2'), 5123, 'VEC2', 34962, True),
                  TEXCOORD_1=put(np.round(np.stack([m['luv'][:, 0], 1 - m['luv'][:, 1]], 1) * 65535).astype('<u2'), 5123, 'VEC2', 34962, True), COLOR_0=put(col, 5121, 'VEC4', 34962, True))
        big = len(m['P']) > 65535; i = put(m['idx'].ravel().astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', 34963)
        ms.append(dict(name=name, primitives=[dict(attributes=at, indices=i, material=0)])); nodes.append(dict(name=name, mesh=len(ms) - 1, extras=m.get('extras', {})))
    while len(blob) % 4: blob.append(0)
    g = dict(asset=dict(version='2.0', generator='liftman'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=ms, materials=[dict(name='shell')], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob)
