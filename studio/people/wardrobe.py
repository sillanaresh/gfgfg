"""Clothes, hair and small things that more than one person wears, and `person()`, which puts somebody together from them."""
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from people import sculpt as S, rig, cloth as C, mesh as M, paint, parts as X, hair as H
from people.person import Part, piece_part, build
ss, mix, I, N0, N1, c3 = M.smoothstep, paint.mix, rig.ID, X.N0, C.N1, paint.c3
REG1 = S.REGION[S.S1.faceof].astype(str); EAR = np.zeros(len(N1), bool); EAR[np.unique(C.F1[np.char.startswith(REG1, 'ear')])] = True
SKINONLY = np.isin(REG1, ['head']); NOARM = C.ARMW < .3
ring = lambda V, k: np.convolve(np.r_[V[-k:], V, V[:k]], np.ones(2 * k + 1) / (2 * k + 1), 'same')[k:-k]
def outward(V, F, c=None): c = V.mean(0) if c is None else c; f = F[len(F) // 2]; return F if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ (V[f[0]] - c) > 0 else F[:, ::-1]
def tree_of(*VF):
    V, F, n = [], [], 0
    for v, f in VF: V.append(v); F += [q[:3] if q[2] == q[3] else q for q in (f + n).tolist()]; n += len(v)
    return BVHTree.FromPolygons(np.concatenate(V).tolist(), F)
def torso_tree(s, *more): P1 = s.P[:len(N1)]; return tree_of((P1, C.F1[NOARM[C.F1].all(1)]), *[(m.V, m.F) for m in more])
def body_weights(V, P, k=10, power=1.2, feet=False):
    """Weights for hanging cloth: the body near it, never the arms, and shins instead of feet."""
    from scipy.spatial import cKDTree
    ok = np.where(NOARM & (N1[:, 2] < 1.42))[0]; d, i = cKDTree(P[ok]).query(V, k=k); w = 1 / (d + .012) ** power; w /= w.sum(1, keepdims=True); W = (C.W1[ok][i] * w[..., None]).sum(1)
    for sd in 'LR':
        for a in ('foot', 'toe'): W[:, I['shin' + sd]] += W[:, I[a + sd]]; W[:, I[a + sd]] = 0
    return W

# ---- cloth ---------------------------------------------------------------
def trousers(s, hem=.062, flare=.5, waist=.985, ease=.009, grow=.055, frames=50):
    p = C.skin(s.P, ease, C.bottom_field(waist, hem)); x = p.Q; k = ss(.50, .08, x[:, 2])
    for sd in 'LR': m = (x[:, 0] > 0) == (sd == 'L'); a, b = s.J[I['shin' + sd]], s.J[I['foot' + sd]]; u = b - a; tt = np.clip((p.V @ u - a @ u) / (u @ u), -.6, 1.4); ax = a + tt[:, None] * u; p.V += (m * k * flare)[:, None] * (p.V - ax) * [1, 1, 0]
    p.V = M.smooth(p.V, M.laplacian(p.F, len(p.V)), 4, .5); C.unwrap(p); C.drop(p, s.P, ss(.93, .96, x[:, 2]), frames=frames, grow=grow, bend=.5, stiff=18); C.keep_out(p, s.P, .003); p.measure(hem=lambda c: c[2] < .5); return p.rims(.003, .02, [l for l in p.loops() if p.Q[l].mean(0)[2] < .6])

def extend(p, s, hem, flare=.12, rows=14, pleat=None, ease=.012):
    """Lengthens a garment from its lowest edge: shirts into kurtas and coats, waistbands into skirts."""
    L = np.array(min((l for l in p.loops() if len(l) > 30), key=lambda l: p.Q[l][:, 2].mean())); n = len(L); P0, Q0 = p.V[L], p.Q[L]; c = P0.mean(0); zn = Q0[:, 2].mean(); r0 = np.linalg.norm(P0[:, :2] - c[:2], axis=1); a = np.arctan2(P0[:, 0] - c[0], -(P0[:, 1] - c[1])); d = np.stack([np.sin(a), -np.cos(a)], 1); z1 = hem * c[2] / zn; P1 = s.P[:len(N1)][NOARM]; V, Q = [], []; T = np.linspace(0, 1, rows + 1)[1:]; prev = r0
    for t in T:
        z = P0[:, 2] * (1 - t) + z1 * t; near = P1[np.abs(P1[:, 2] - z.mean()) < .035]; hull = ((near[:, :2] - c[:2]) @ d.T).max(0) + ease if len(near) else r0; r = np.maximum(hull, r0 * (1 + flare * t)); r = np.maximum(ring(r, 2), prev * .985); prev = r; rr = r + (0 if pleat is None else pleat(a, t)); V.append(np.c_[c[:2] + d * rr[:, None], z]); Q.append(np.c_[Q0[:, :2] * (rr / r0)[:, None], np.full(n, zn + (hem - zn) * t)])
    k = len(p.V); i = np.arange(n); j = (i + 1) % n; F = []; prevrow = L; l = np.r_[0, np.cumsum(np.linalg.norm(V[-1][j] - V[-1][i], axis=1))]; U = []; Vn = np.concatenate(V); h = np.r_[0, T] * (c[2] - z1)
    for q in range(rows): row = k + q * n + i; F.append(np.stack([prevrow[j], prevrow[i], row[i], row[j]], 1)); U.append(np.stack([np.stack([l[1:], 0 * i + h[q]], 1), np.stack([l[:-1], 0 * i + h[q]], 1), np.stack([l[:-1], 0 * i + h[q + 1]], 1), np.stack([l[1:], 0 * i + h[q + 1]], 1)], 1)); prevrow = row
    p.V = np.r_[p.V, Vn]; p.Q = np.r_[p.Q, np.concatenate(Q)]; p.F = np.r_[p.F, np.concatenate(F)]; p.G = np.r_[p.G, np.full(rows * n, -1)]
    if p.U is not None: p.U = np.concatenate([p.U, np.concatenate(U) + [9, 0]])
    W = np.r_[p.W, body_weights(Vn, s.P)]; lap = M.laplacian(p.F, len(p.V)); W2 = M.smooth(W, lap, 26, .6); f = np.r_[np.zeros(k), np.repeat(ss(0, .25, T), n)][:, None]; near = ss(zn + .05, zn, p.Q[:, 2])[:, None]; p.W = W * (1 - np.maximum(f, near)) + W2 * np.maximum(f, near); p.W /= p.W.sum(1, keepdims=True); return p

def skirt(s, waist=1.0, hem=.06, flare=.1, pleat=None, ease=.012, extra=(), frames=40, grow=.02, rows=18, top=.905, bend=.6):
    x, y, z = N1.T; p = C.skin(s.P, ease, np.where((C.ARMW > .35) | ((np.abs(x) > .3) & (z < 1.02)), -1, np.minimum(waist - z, z - top))); p.V = M.smooth(p.V, M.laplacian(p.F, len(p.V)), 8, .5); C.unwrap(p); extend(p, s, hem, flare, rows, pleat, ease); C.drop(p, s.P, ss(waist - .05, waist - .02, p.Q[:, 2]), frames=frames, grow=grow, bend=bend, stiff=14, extra=extra); C.keep_out(p, s.P, .004); p.measure(hem=lambda c: c[2] < waist - .06); p.more['ang'] = np.arctan2(p.Q[:, 0], -p.Q[:, 1]); return p.rims(.002, .012, [l for l in p.loops() if p.Q[l].mean(0)[2] < waist - .06])

def collar(p, s, fall=.040, stand=.024, point=.030, gap=20, spread=.010, n=44):
    """A shirt collar folded over, standing on the neck edge of `p`. `gap` is half the opening at the throat in degrees."""
    L = np.array(max(((l) for l in p.loops() if p.Q[l].mean(0)[2] > 1.3 and abs(p.Q[l].mean(0)[0]) < .05), key=len)); P = p.V[L]; c = P.mean(0); a = np.degrees(np.arctan2(P[:, 0] - c[0], -(P[:, 1] - c[1]))) % 360; o = np.argsort(a); az = np.linspace(gap, 360 - gap, n); B = np.stack([np.interp(az, np.r_[a[o] - 360, a[o], a[o] + 360], np.tile(P[o][:, i], 3)) for i in range(3)], 1); B = M_smooth_line(B, 3); d = B - c; d[:, 2] = 0; d /= np.linalg.norm(d, axis=1)[:, None]; back = .5 - .5 * np.cos(np.radians(az)); u = np.linspace(-1, 1, n); tip = np.abs(u) ** 7; st = stand * (.45 + .55 * back); up = c3(0, 0, 1)
    rows = [B - up * .004 - d * .001, B + up * st[:, None] * .55 - d * .001, B + up * st[:, None] - d * .001, B + up * (st + .0035)[:, None] + d * .004, B + up * st[:, None] + d * .0095]; T = tree_of((p.V, p.F)); fwd = np.stack([np.sign(-u) * .25 * tip * 0 - np.sign(u) * 0, -tip, -tip * .9], 1)
    for k in (.5, 1.0): rows.append(B + up * (st - (st + fall * .72) * k)[:, None] + d * (.010 + (.016 + spread) * k) + fwd * point * k)
    for r in (5, 6):
        for i, q in enumerate(rows[r]): co, no, *_ = T.find_nearest(Vector(q)); h = (q - np.array(co)) @ np.array(no); rows[r][i] = np.array(co) + np.array(no) * max(h if h < .02 else .010, .0055) if h < .010 else q
    rows[5] = M_smooth_line(rows[5], 2); V = np.concatenate(rows + [rows[6] - d * .0022 - up * .0004, rows[4] - up * .004 - d * .0035]); F = X.grid_faces(9, n, False); F = F if np.cross(V[F[2 * n + 9, 1]] - V[F[2 * n + 9, 0]], V[F[2 * n + 9, 2]] - V[F[2 * n + 9, 0]])[2] > 0 else F[:, ::-1]
    from scipy.spatial import cKDTree
    i = cKDTree(p.V).query(np.tile(B, (9, 1)))[1]; w = p.W[i]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(B, axis=0), axis=1))]; hgt = np.r_[0, .012, .024, .028, .033, .055, .078, .080, .10]; uv = np.stack([np.tile(l, 9), np.repeat(hgt, n)], 1); q = p.Q[i].copy(); q[:, 2] = 1.40; e = np.minimum(np.repeat([9, 9, 9, 9, .04, .02, 0, 0, 9], n), np.tile((1 - np.abs(u)) * .2, 9)); return C.Piece(V, F, q, w, uv[F] + [14, 0], None, edge=e, iscol=np.ones(len(V)))
def M_smooth_line(B, k):
    B = B.copy()
    for _ in range(k): B[1:-1] = (B[:-2] + B[2:] + 2 * B[1:-1]) / 4
    return B

def shirt(s, under=(), sleeve=.66, hem=.83, long=None, flare=.1, ease=.013, loose=.16, round_=(-.030, .024), grow=.05, frames=55, bend=.22, stiff=10, coll=None, pin=.026, pleat=None, waist=0, smooth=14, open_=0):
    p = C.skin(s.P, ease, C.top_field(sleeve=sleeve, round_=round_, hem=hem)); p = p if not open_ else p.cut(np.where((p.Q[:, 1] < -.02) & (np.abs(p.Q[:, 0]) < .2), np.abs(p.Q[:, 0]) - open_ * (1 + .8 * ss(1.0, 1.35, p.Q[:, 2])), 1)); lap = M.laplacian(p.F, len(p.V)); p.V = M.smooth(p.V, lap, smooth, .6); nk = lambda q: C.crew(q, *round_); p.V -= (M.normals(p.V, p.F) * ease * .5) * ss(.05, .01, nk(p.Q))[:, None]; C.keep_out(p, s.P, .004, 1); k = loose * ss(1.10, .84, p.Q[:, 2]); m = s.P[:len(N1)][NOARM & (np.abs(N1[:, 2] - 1.0) < .06)].mean(0); near = (np.abs(p.Q[:, 0]) < .25) | (p.Q[:, 2] > 1.1); p.V[:, :2] += (p.V[:, :2] - m[:2]) * (k * near)[:, None]; C.unwrap(p)
    if long: extend(p, s, long, flare, max(6, int((hem - long) / .035)), pleat)
    pinw = ss(pin, pin * .35, nk(p.Q)) * (np.abs(p.Q[:, 0]) < .13); pinw = pinw if not waist else np.maximum(pinw, .9 * np.exp(-((p.Q[:, 2] - waist) / .012) ** 2)); C.drop(p, s.P, pinw, frames=frames, grow=grow, bend=bend, stiff=stiff, extra=list(under)); C.keep_out(p, s.P, .003); p.measure(neck=lambda c: c[2] > 1.3 and abs(c[0]) < .05, hem=lambda c: c[2] < hem + .03 and abs(c[0]) < .1, cuff=lambda c: abs(c[0]) > .15); nn = len(p.V); p.more['edge'] = np.full(nn, 9.); p.more['iscol'] = np.zeros(nn); cl = collar(p, s, **coll) if coll is not None else None; p.rims(.0025, .014); return p.join(cl) if cl is not None else p

def pallu(s, under, tail=.60, gap=.010, folds=4, seed=0, frames=36, width=1.0):
    """The loose end of a sari: out of the waist on the right, across the front, over the left shoulder and down the back."""
    T = torso_tree(s, *under); k = s.J[I['neck']][2] / S.RIG['J'][I['neck']][2]; nv = 17; v = np.linspace(0, 1, nv); up = np.array([(-.112, 1.050), (-.02, 1.150), (.056, 1.285), (.082, 1.375)]); lo = np.array([(-.112, .925), (.03, .945), (.122, 1.120), (.160, 1.365)]); t = np.linspace(0, 1, 26); V = []
    def shoot(o, d): co, no, *_ = T.ray_cast(Vector(o), Vector(d)); return None if co is None else np.array(co)
    front = lambda x, z: next((h - [0, gap, 0] for h in (shoot((x * j * k, -1, z * k), (0, 1, 0)) for j in (1, .93, .86, .8)) if h is not None), np.array([x * k, 0, z * k]))
    back = lambda x, z: next((h + [0, gap, 0] for h in (shoot((x * j * k, 1, z * k), (0, -1, 0)) for j in (1, .93, .86, .8)) if h is not None), np.array([x * k, 0, z * k]))
    cu = lambda P, q: np.stack([paint.curve(P[:, i], q) for i in (0, 1)], 1); A, B = cu(up, t), cu(lo, t); su = []
    for i in range(26): c = A[i] + (B[i] - A[i]) * v[:, None]; V.append(np.array([front(*q) for q in c]))
    e = np.array([shoot((x * k, V[-1][j][1] * .4, 2), (0, 0, -1)) for j, x in enumerate(np.linspace(up[-1][0], lo[-1][0], nv))]); e[:, 2] = np.minimum(e[:, 2], np.median(e[:, 2]) + .010); V.append(e + [0, 0, gap]); m = 22
    for i in range(1, m + 1): q = i / m; z = 1.385 + (tail - 1.385) * q; x = np.linspace(.080 - .07 * q, .165 + .02 * q, nv); V.append(np.array([back(a, z) for a in x]))
    R = len(V); V = np.array(V); V[1:-1] = (V[:-2] + V[2:] + 2 * V[1:-1]) / 4; a = np.r_[np.linspace(.15, 1, 26) ** 1.4, np.ones(R - 26)]; rip = np.sin(v * 2 * np.pi * folds) ; V[..., 1] += (np.r_[-np.ones(26), 0, np.ones(m)][:, None] * (rip[None] * .5 + .5) * a[:, None] * .010); P = V.reshape(-1, 3); F = X.grid_faces(R, nv, False); F = F if np.cross(P[F[12 * 16 + 8, 1]] - P[F[12 * 16 + 8, 0]], P[F[12 * 16 + 8, 2]] - P[F[12 * 16 + 8, 0]])[1] < 0 else F[:, ::-1]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V[:, 8], axis=0), axis=1))]; uv = np.stack([np.repeat(l, nv), np.tile(v * .5, R)], 1); W = M.smooth(body_weights(P, s.P, 14, 1), M.laplacian(F, len(P)), 10, .5); W /= W.sum(1, keepdims=True); p = C.Piece(P, F, P / k, W, uv[F], None, sv=np.tile(v, R), su=np.repeat(l, nv), end=np.repeat(l[-1] - l, nv)); row = np.repeat(np.arange(R), nv); pin = np.maximum(ss(2.5, .5, np.abs(row - 26)), ss(2, 0, row)); C.drop(p, s.P, pin, frames=frames, grow=.015, bend=.35, stiff=12, extra=list(under)); C.keep_out(p, s.P, .006); return p.rims(.0016, .006)

# ---- paint for cloth -----------------------------------------------------
def plain(col, seed=1, wear=.5, dirt=.3, rough=.9, pattern=None, buttons=None, placket=True, pocket=False, hemat=.020, weave=0):
    """A shirt, coat or trousers. pattern(t) -> (amount, colour). buttons: list of neutral heights, or None."""
    def p(t):
        x, y, z = t.Q.T; C0 = np.tile(c3(*col), (len(x), 1)); h = np.zeros(len(x)); r = np.full(len(x), rough); fr = (y < -.02) & (getattr(t, 'iscol', 0 * x) < .5)
        for a, k in (pattern(t) if pattern else []): C0 = mix(C0, c3(*k), a)
        for a in ('hem', 'cuff'):
            if hasattr(t, a): h += paint.seam(getattr(t, a), hemat, .0010, .0006)
        if hasattr(t, 'edge'): h += paint.seam(t.edge, .006, .0009, .0005)
        if buttons is not None:
            if placket: h += fr * (ss(.0165, .0155, np.abs(x - .002)) * .0009 + paint.seam(np.abs(x - .002), .0125, .0007, .0004)); C0 = C0 * (1 - fr * .22 * np.exp(-((np.abs(x - .002) - .0168) / .0012) ** 2))[:, None]
            for b, bc in ((q if isinstance(q, tuple) else (q, tuple(np.clip(c3(*col) * .55 + .4, 0, .92)))) for q in buttons): d = np.hypot(x - .002, z - b); m = fr * ss(.0066, .0056, d); C0 = mix(C0, c3(*bc), m); C0 = C0 * (1 - fr * .35 * np.exp(-((d - .0068) / .0014) ** 2))[:, None]; h += m * .0016 * (1 - .4 * ss(.004, .002, d)); r = r * (1 - m) + .35 * m
        if pocket: q = np.maximum(np.abs(x - .078) - .040, np.abs(z - 1.215) - .050); h += fr * ss(.0015, -.0015, q) * .0007 + fr * paint.seam(q, -.003, .0007, .0004); C0 = C0 * (1 - fr * .28 * np.exp(-(q / .0012) ** 2))[:, None]
        return paint.cloth_age(t, C0, seed=seed, wear=wear, dirt=dirt), r, h
    return p
def cuv(t):
    """Metres across and along the cloth: round the body and up it, or round the sleeve and along it."""
    x, y, z = t.Q.T; arm = (np.abs(x) > .185) & (z > .95) & (z < 1.45) & (np.abs(x) - .185 > (1.10 - z) * .6); a = np.stack([np.arctan2(x, -(y - .01)) * .15, z], 1); b = np.stack([y, (np.abs(x) - z) * .72], 1); return np.where((getattr(t, 'iscol', 0 * x) > .5)[:, None], t.uv, np.where(arm[:, None], b, a))
def stripes(col, every=.02, w=.12, on='x', amt=.8):
    def p(t): k = cuv(t)[:, 0 if on == 'x' else 1] / every; k = np.abs(k - np.round(k)); return [(ss(w, w * .6, k) * amt, col)]
    return p
def checks(col, every=.022, w=.10, amt=.55, col2=None): return lambda t: [(ss(w, w * .6, np.abs((q := cuv(t)[:, i] / every) - np.round(q))) * amt, col if i == 0 or col2 is None else col2) for i in (0, 1)]
def flowers(cols, every=.045, r=.30, amt=.9, seed=3):
    def p(t):
        out = []; u = t.uv / every
        for i, c in enumerate(cols):
            q = u + [i * .5 + .13 * i, i * .5]; g = np.floor(q); f = q - g - .5; rnd = np.modf(np.sin(g @ [12.9, 78.2] + seed + i) * 4375.5)[0]; f = f + np.stack([rnd, -rnd], 1) * .16; a = np.arctan2(f[:, 1], f[:, 0]) + rnd * 6; d = np.hypot(f[:, 0], f[:, 1]); out.append((ss(r * 1.05, r * .85, d * (1.25 - .3 * np.cos(a * 5))) * amt, c)); out.append((ss(.07, .05, d) * amt, (.75, .62, .25)))
        return out
    return p
def trouser(col, crease=True, seed=4, dust=.3, wear=.5, pattern=None):
    def p(t):
        x, y, z = t.Q.T; C0 = np.tile(c3(*col), (len(x), 1)); h = paint.seam(t.hem, .024, .001, .0005) if hasattr(t, 'hem') else 0 * x
        for a, k in (pattern(t) if pattern else []): C0 = mix(C0, c3(*k), a)
        C0 = paint.cloth_age(t, C0, seed=seed, wear=wear, dirt=.2); du = ss(.16, 0, z - .05) * (.5 + .5 * M.noise3(t.Q, 30, 7, 2)); C0 = mix(C0, c3(.40, .35, .29), np.clip(du, 0, 1) * dust)
        if crease: fc = np.where(np.abs(x) > .01, np.abs(np.abs(x) - np.interp(z, [.08, .46, .9], [.158, .126, .098])), 1) * (y < 0); e = np.exp(-(fc / .0022) ** 2) * ss(.84, .72, z); h += .0010 * e; C0 = mix(C0, C0 * 1.25 + .02, e * .6)
        return C0, np.full(len(x), .88), h
    return p
def sari_paint(col, border, motif=None, bw=.05, seed=5, rough=.85, silk=0, end=.16, every=.05):
    """For the skirt (needs hem, ang) and the loose end (needs sv, su, end) alike."""
    def p(t):
        n = len(t.P); C0 = np.tile(c3(*col), (n, 1)); loose = getattr(t, 'sv', None); d = t.hem if loose is None else np.minimum(1 - loose, loose) * .5; u = t.uv[:, 1 if loose is None else 0]; along = getattr(t, 'su', None); along = t.ang * .2 if along is None else along
        if motif is not None: q = np.stack([along if loose is not None else t.uv[:, 0], (loose * .5 if loose is not None else t.uv[:, 1])], 1) / every; q[:, 0] += .5 * (np.floor(q[:, 1]) % 2); f = q - np.floor(q) - .5; C0 = mix(C0, c3(*motif), ss(.17, .12, np.abs(f[:, 0]) * 1.5 + np.abs(f[:, 1])) * .8)
        b = ss(bw + .001, bw - .001, d); e = 0 * b if loose is None else ss(end + .002, end - .002, t.end); C0 = mix(C0, c3(*border), np.maximum(b, e * .85)); z = np.abs(np.mod(along / .018, 1) - .5) * 2; pat = ss(.12, .06, np.abs(d - bw * (.35 + .3 * z))) * b * (np.abs(d - bw * (.35 + .3 * z)) < .004); C0 = mix(C0, c3(*col) * .5 + .45, pat * .7); C0 = mix(C0, c3(*border) * .55, b * ((np.abs(d - bw) < .0025) | (np.abs(d - bw * .82) < .0012)) * .8)
        C0 = paint.cloth_age(t, C0, seed=seed, wear=.3, dirt=.12, fold=1.1); return C0, np.full(n, rough) - (np.maximum(b, e) * .25 if silk else 0) - silk * .25, M.noise3(t.P, 160, seed, 2) * .00015
    return p

# ---- shoes, hats, spectacles ----------------------------------------------
def shoes(s, col=(.10, .065, .045), top=.082, sole=(.05, .045, .04), tris=700, thick=.012, socks=None):
    x, y, z = N1.T; p = C.skin(s.P, .0055, np.where(C.LEGW > .5, top + .012 * ss(-.02, .05, y) - z, -1)); lap = M.laplacian(p.F, len(p.V)); p.V = M.smooth(p.V, lap, 9, .55); C.keep_out(p, s.P, .003, 1); p.V = M.smooth(p.V, lap, 2, .5); fl = s.P[:, 2].min(); p.V[:, 2] = np.maximum(p.V[:, 2], fl - .001); C.unwrap(p); p.more['kind'] = np.zeros(len(p.V)); p.measure(rimd=lambda c: True); p.rims(.003, .012); V, F, U, W, Q, n = [], [], [], [], [], 0
    for side in 'LR':
        sg = 1 if side == 'L' else -1; e = X.outline(s, side, .010); k = len(e); f = np.arange(k); g = (f + 1) % k; v = np.concatenate([np.c_[e, np.full(k, fl + a)] for a in (-thick, .004)] + [np.c_[e + (e.mean(0) - e) * .12, np.full(k, fl + .0045)], [[*e.mean(0), fl - thick]]]); ff = np.r_[np.stack([f, g, g + k, f + k], 1), np.stack([f + k, g + k, g + 2 * k, f + 2 * k], 1), np.stack([g, f, np.full(k, 3 * k), np.full(k, 3 * k)], 1)]; w = np.zeros((len(v), X.NB), 'f'); jt = s.J[I['toe' + side]]; tt = ss(jt[1] + .012, jt[1] - .012, v[:, 1]); w[:, I['toe' + side]] = tt; w[:, I['foot' + side]] = 1 - tt; l = np.linspace(0, .6, k + 1); a = lambda r, q: np.stack([l[r + q], 0 * r + .0], 1); u0 = np.stack([np.c_[l[:-1], 0 * f], np.c_[l[1:], 0 * f], np.c_[l[1:], 0 * f + .016], np.c_[l[:-1], 0 * f + .016]], 1); V.append(v); F.append(ff + n); U += [u0 + [0, sg * .1], u0 + [0, sg * .1 + .02], v[ff[2 * k:]][..., :2] * .4 + [2 + sg, 0]]; W.append(w); Q.append(np.ones(len(v))); n += len(v)
    V = np.concatenate(V); so = C.Piece(V, np.concatenate(F), V.copy(), np.concatenate(W), np.concatenate(U), None, kind=np.concatenate(Q)); p.join(so)
    def pt(t):
        k = t.kind > .5; c0 = np.where(k[:, None], sole, col).astype(float); x, y, z = t.Q.T; ay = np.abs(np.abs(x) - .165); lace = (~k) * ss(.022, .018, ay) * ss(-.075, -.065, y) * ss(-.005, -.02, y); h = lace * (np.sin(y * 700) * .0006); h += paint.seam(np.abs(y + .092 + ay * .6), 0, .001, .0006) * (~k); c0 = c0 * (1 - .4 * np.clip(t.cav2, 0, 1) + .35 * np.clip(-t.cav2, 0, 1))[:, None]; dust = np.clip(.25 + .5 * M.noise3(t.P, 30, 3, 2), 0, 1) * ss(.05, 0, z); c0 = mix(c0, c3(.36, .31, .26), dust * .45); return c0, np.where(k, .8, .42 + .25 * dust), h
    return piece_part(p, 'shoes', pt, tris, detail=5, density=.4)

def ring_hat(s, sc, tilt=lambda a: 14 + 6 * np.cos(np.radians(a)), rise=.075, taper=.93, squash=1.0, top=.0, puff=.004, k=48, lean=0, roll=.0):
    """A stiff cap: a band round the head and a top. Used for the Parsi pheta, the Gandhi cap, the nurse's cap."""
    az = np.arange(k) / k * 360; P, n = sc.hit(az, tilt(az), 0); r = np.linalg.norm((P - sc.c)[:, :2], axis=1); r = ring(r, 3); d = np.stack([np.sin(np.radians(az)), -np.cos(np.radians(az))], 1); z = ring(P[:, 2], 3); rows = []; T = np.array([0, .04, .3, .6, .85, .96, 1.0, 1.0, 1.0]); sh = np.array([1, 1, 1, 1, 1, .985, .95, .6, .02])
    for t, q in zip(T, sh): rr = (r + puff) * (1 + (taper - 1) * t) * q; x = d * rr[:, None]; x[:, 0] *= 1 + (squash - 1) * t; rows.append(np.c_[sc.c[0] + x[:, 0], sc.c[1] + x[:, 1] + lean * t, z + rise * sc.k * t * (1 + top * np.abs(np.cos(np.radians(az)))) + (q < .9) * .002])
    V = np.concatenate(rows); F = outward(V, X.grid_faces(9, k)); uv = np.stack([np.tile(az / 360 * .58, 9), np.repeat(np.r_[0, .004, .03, .06, .085, .09, .10, .13, .17], k)], 1); uf = uv[F]; wr = np.ptp(uf[..., 0], axis=1) > .3; uf[wr, :, 0] += (uf[wr, :, 0] < .2) * .58; p = C.Piece(V, F, np.c_[np.tile(az, 9), np.repeat(T, k), np.repeat(np.arange(9.), k)], X.rigid(0, 'head', len(V)), uf, None); return p.rims(.003, .014)

def spectacles(s, r=.0215, h=.0185, col=(.045, .035, .03), wire=.0036, drop=.002, fwd=.0175, power=3.0, metal=0, gold=None):
    k = s.er['L'] / .0125; V, F, U, n = [], [], [], 0; a = np.linspace(0, 2 * np.pi, 27)[:-1]; near = lambda q: s.P[np.argmin(np.linalg.norm(S.N - q, axis=1))]; ends = {}; y0 = min(s.eye['L'][1], s.eye['R'][1]) - fwd * k
    def add(v, f, u): nonlocal n; V.append(v); F.append(f + n); U.append(u + [0, len(V) * .02]); n += len(v)
    for sd, sg in (('L', 1), ('R', -1)):
        c = s.eye[sd]; q = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / power) * r * k * 1.08, 0 * a, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / power) * h * k], 1); P = np.array([c[0] + sg * .001, y0, c[2] - drop]) + q; P[:, 1] += np.abs(P[:, 0]) ** 2 * 2.2; add(*X.ribbon(np.r_[P, P[:2]], wire * 1.0, np.tile([0, -1., 0], (28, 1)), wire * .8)); ends[sd] = (P[np.argmax(P[:, 0] * sg) if False else np.argmin(np.linalg.norm(P - (P.mean(0) + [sg * r * 1.1, 0, h * .45]), axis=1))], P[np.argmin(np.linalg.norm(P - (P.mean(0) - [sg * r * 1.1, 0, -h * .3]), axis=1))])
        ear = near([.0775 * sg, -.050, 1.5565]) + [sg * .002, 0, .002]; e0 = ends[sd][0]; tp = np.array([e0, e0 + [sg * .004, .004, 0], (e0 + ear) / 2 + [sg * .0035, 0, .001], ear, ear + [-sg * .001, .018, -.012]]); add(*X.ribbon(tp, wire * 1.1, np.tile([sg * 1., 0, 0], (5, 1)), wire * .6))
    a0, b0 = ends['L'][1], ends['R'][1]; m = (a0 + b0) / 2 + [0, -.002, .003]; add(*X.ribbon(np.array([a0, m * .7 + a0 * .3, m, m * .7 + b0 * .3, b0]), wire * 1.1, np.tile([0, -1., .1], (5, 1)), wire * .7)); V, F, U = map(np.concatenate, (V, F, U)); cc = gold or col; return Part('specs', V, F, U, X.rigid(0, 'head', len(V)), lambda t: (np.tile(cc, (len(t.P), 1)), np.full(len(t.P), .22 if not gold else .3), np.zeros(len(t.P)), 1. if gold else 0.), 1000, density=1.0, far=.2, aow=.3)

# ---- hair ----------------------------------------------------------------
LINE = ([-.14, -.115, -.095, -.075, -.055, -.02, .02], [1.612, 1.600, 1.580, 1.545, 1.560, 1.528, 1.480])
def line_of(Q, up=0, temple=0, nape=0): x, y, z = Q.T; return np.interp(y, *LINE) + up / 1000 * ss(-.07, -.125, y) + temple / 1000 * np.exp(-((np.abs(x) - .048) / .016) ** 2) * ss(-.06, -.10, y) - nape / 1000 * ss(-.02, .02, y)
def scalp(col, amt=.95, bald=0, **k):
    """Hair close to the skin, under everything else, so there is never a hard edge."""
    def p(t): x, y, z = t.Q.T; n = M.noise3(t.Q * [1, 1, .35], 520, 3) * .5 + .5; a = ss(-.010, .007, z - line_of(t.Q, **k) + (n - .5) * .014) * (y > -.15) * (z > 1.44); a = a * (0 if t.tri_region is None else ~np.char.startswith(t.tri_region.astype(str), 'ear')); a = a * (1 - bald * ss(1.615, 1.640, z + ss(-.02, -.1, y) * .02)); return np.clip(a * (.55 + .5 * n), 0, 1) * amt, np.array(col) * 1.2
    return p
def shell(s, thick=9, comb='side', part=.028, col=(.055, .043, .040), grey=0, seed=2, tris=1700, wave=1.8, bald=0, tint=3, rough=.56, sheen=(.09, .075, .068), density=.8, contrast=.5, **k):
    """The mass of the hair: the scalp pushed out, thin at the hairline, with strands painted the way it is combed."""
    x, y, z = N1.T; f = z - line_of(N1, **k) - .001; f = np.where((N1[:, 2] < 1.44) | (y < -.135) & (z < 1.58) | EAR | (C.W1[:, I['head']] < .5), -.01, f); f = f if not bald else np.minimum(f, 1.618 - z + ss(-.03, -.09, y) * -.02); p = C.skin(s.P, .001, f); q = p.Q; x, y, z = q.T; e = z - line_of(q, **k); t = thick / 1000 * ss(-.002, .034, e) ** .8 + .0006
    if comb == 'side': along, across = np.arctan2(x - part, z - 1.53) * .095, y; t = t * (1 - .55 * np.exp(-((x - part) / .004) ** 2) * (y < .0)); t = t * (1 + .28 * ss(.06, -.05, x) * ss(-.02, -.09, y))
    elif comb == 'back': along, across = y - z * .3, np.arctan2(x, z - 1.52) * .09
    else: along, across = np.arctan2(np.abs(x), z - 1.53) * .095, y; t = t * (1 - .6 * np.exp(-(x / .0035) ** 2) * (y < .03))       # middle parting
    t = t * (1 + wave * .20 * M.noise3(np.c_[across * 60, along * 16, 0 * x], 1, seed, 2)); p.V = p.V + M.normals(p.V, p.F) * t[:, None]; p.V = M.smooth(p.V, M.laplacian(p.F, len(p.V)), 2, .5); p.more['uv0'] = np.stack([across, along], 1); p.more['u'] = ss(.02, .10, np.abs(along)); return piece_part(p, 'hair', H.strand_paint(col, grey=grey, rough=rough, seed=seed, sheen=sheen, scale=.22, contrast=contrast), tris, tint=tint, detail=4, density=density)
def fringe(sc, col, n=30, lo=70, hi=290, el=lambda a: 4 + 0 * a, drop=12, width=.018, thick=.0040, seed=5, grey=0, swing=6, off=.006, tris=900):
    """Short locks round the sides and back so the edge of a haircut is never a clean line."""
    rng = np.random.default_rng(seed); items = []
    for a in np.linspace(lo, hi, n): a = a + rng.uniform(-3, 3); u = np.linspace(0, 1, 6); P, nn = sc.hit(a + rng.uniform(-swing, swing) * u, el(a) + rng.uniform(-2, 4) - drop * rng.uniform(.7, 1.1) * u); items.append((P + nn * (off * (1 - .75 * u))[:, None], nn, width * rng.uniform(.7, 1.1), thick, rng.uniform(.8, 1.3), rng.uniform(-.3, .3)))
    return H.locks_part('locks', items, H.strand_paint(col, grey=grey, seed=seed), tris, density=.7)
def top_locks(sc, col, n=36, seed=8, comb=(1, -.2), el=(40, 86), length=34, off=.010, width=.022, grey=0, tris=1400, front=False, thick=.005):
    """Loose locks lying over the shell: what makes combed hair look combed and not moulded."""
    rng = np.random.default_rng(seed); items = []
    for _ in range(n): a = rng.uniform(-70, 70) if front else rng.uniform(0, 360); e = rng.uniform(*el); u = np.linspace(0, 1, 7); d0 = sc.dir(a, e); d1 = d0 + np.r_[comb[0], comb[1], -.25] * np.radians(length); d = d0[None] + (d1 - d0)[None] * u[:, None]; d /= np.linalg.norm(d, axis=1)[:, None]; az = np.degrees(np.arctan2(d[:, 0], -d[:, 1])); eL = np.degrees(np.arcsin(d[:, 2])); P, nn = sc.hit(az, eL); items.append((P + nn * (off * (1 - .35 * u) + .002 * np.sin(u * 3))[:, None], nn, width * rng.uniform(.6, 1.1), thick, rng.uniform(.8, 1.3), rng.uniform(-.3, .3)))
    return H.locks_part('toplocks', items, H.strand_paint(col, grey=grey, seed=seed), tris, density=.7)
def bun(s, sc, col, at=(0, .072, 1.560), r=(.036, .026, .034), grey=0, seed=3, net=False, tris=420):
    c = sc.near([0, .050, at[2]]) + (c3(*at) - [0, .050, at[2]]) * sc.k; A, B = np.meshgrid(np.linspace(0, np.pi, 12), np.linspace(0, 2 * np.pi, 25)[:-1], indexing='ij'); d = np.stack([np.sin(A) * np.cos(B), np.cos(A), np.sin(A) * np.sin(B)], 2).reshape(-1, 3); g = 1 + .05 * np.sin(B.ravel() * 2 + A.ravel() * 7) * np.sin(A.ravel()); V = c + d * c3(*r) * sc.k * g[:, None]; F = outward(V, X.grid_faces(12, 24), c); uv = np.stack([A.ravel() * r[0] * 1.2, B.ravel() * r[0]], 1); uf = uv[F]; wr = np.ptp(uf[..., 1], axis=1) > .1; uf[wr, :, 1] += (uf[wr, :, 1] < .05) * 2 * np.pi * r[0]; return Part('bun', V, F, uf, X.rigid(0, 'head', len(V)), H.strand_paint(col, grey=grey, seed=seed), tris, tint=3, detail=4, density=.7, attrs={'uv0': np.stack([A.ravel() * r[0] * 1.2, B.ravel() * .1], 1), 'u': 0 * A.ravel()}, normal=M.normals(V, F))
def braid(s, path, col, w=.017, n=11, ribbon=None, seed=6, tris=700, grey=0, name='braid'):
    """Three strands, honestly crossed. path in neutral coordinates, any number of points."""
    path = np.array(path, float); near = lambda q: s.P[np.argmin(np.linalg.norm(S.N - q, axis=1))] - S.N[np.argmin(np.linalg.norm(S.N - q, axis=1))]; P = np.array([q + near(q) for q in path]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; from_ = lambda q: np.stack([np.interp(q * l[-1], l, P[:, i]) for i in range(3)], 1); items = []; k = n * 8; u = np.linspace(0, 1, k); c = from_(u); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; out = c - s.J[I['neck']] * [1, 1, 0] - [0, 0, 0]; out[:, 2] = 0; out -= (out * t).sum(1)[:, None] * t; out /= np.linalg.norm(out, axis=1)[:, None]; side = np.cross(t, out); V, F, U, UV0, m = [], [], [], [], 0; fat = w * np.interp(u, [0, .1, .85, .93, 1], [.9, 1, .75, .35, .8])
    for j in range(3): ph = u * n * np.pi + j * 2 * np.pi / 3; q = c + side * (np.sin(ph) * fat * .55)[:, None] + out * (np.sin(ph * 2) * fat * .28 + fat * .5)[:, None]; tt = np.gradient(q, axis=0); v, f, uu, _ = X.lock(q, out, 1, 1, n=6); r = np.cross(tt / np.linalg.norm(tt, axis=1)[:, None], out); o2 = np.cross(r, tt / np.linalg.norm(tt, axis=1)[:, None]); a = np.arange(6) / 6 * 2 * np.pi; v = (q[:, None] + r[:, None] * (fat[:, None] * .52 * np.cos(a))[..., None] + o2[:, None] * (fat[:, None] * .42 * np.sin(a))[..., None]).reshape(-1, 3); a2 = np.stack([np.tile(np.arange(6) / 6 * w * 2.2, k) + j * .05, np.repeat(u * l[-1], 6)], 1); f = outward(v, X.grid_faces(k, 6), q[k // 2]); uf = a2[f]; wr = np.ptp(uf[..., 0], axis=1) > w; uf[wr, :, 0] += (uf[wr, :, 0] < j * .05 + w * .5) * w * 2.2; V.append(v); F.append(f + m); U.append(uf); UV0.append(a2); m += len(v)
    V, F, U, UV0 = map(np.concatenate, (V, F, U, UV0)); W = body_weights(V, s.P, 8, 1.5) if P[-1][2] < s.J[I['neck']][2] else X.rigid(0, 'head', len(V)); hz = ss(s.J[I['neck']][2] + .02, s.J[I['neck']][2] + .09, V[:, 2])[:, None]; hd = X.rigid(0, 'head', len(V)); W = W * (1 - hz) + hd * hz; uu = np.tile(np.repeat(u, 6), 3); base = H.strand_paint(col, grey=grey, seed=seed)
    def pt(t):
        c0, r, h = base(t)
        if ribbon is not None: c0 = mix(c0, c3(*ribbon), ss(.88, .885, t.u) * ss(.945, .94, t.u))
        return c0, r, h
    return Part(name, V, F, U, W, pt, tris, tint=3, detail=4, density=.5, attrs={'uv0': UV0, 'u': uu}, far=.12)
def moustache(s, sc, col=(.80, .78, .74), n=26, length=.026, droop=.010, thick=.0052, width=.0085, seed=4, grey=0, z=1.5005, tip=0, tris=700):
    rng = np.random.default_rng(seed); items = []
    for sg in (1, -1):
        for j in np.linspace(.0015, .021, n // 2):
            u = np.linspace(0, 1, 6); x = j + (length * (.55 + .45 * j / .021)) * u + rng.uniform(-.001, .001); zz = z - .004 * (j / .021) - droop * (u ** 1.5) * (.6 + .5 * j / .021) + tip * u ** 3 + rng.uniform(-.0014, .0014) - .0035 * u; Q = np.stack([x * sg, np.full(6, -.150), zz], 1); P = np.array([sc.near(q) for q in Q]); P = P + (M_smooth_line(P, 4) - P); nn = np.stack([np.linspace(0, .45, 6) * sg, -np.ones(6), np.full(6, .1)], 1); nn /= np.linalg.norm(nn, axis=1)[:, None]; items.append((P + nn * (.0035 + .003 * np.sin(u * np.pi))[:, None], nn, width * rng.uniform(.8, 1.2), thick * rng.uniform(.8, 1.1), 1.0, 0))
    return H.locks_part('moustache', items, H.strand_paint(col, grey=grey, seed=seed, contrast=.35), tris, density=1.0, tint=0, variants=4)

# ---- somebody ------------------------------------------------------------
def person(who, s, tone, parts, post=None, arm=.42, neck=1.33, top=None, chest=.115, feet=.135, torso=None, skin=None, eyes=None, lash=(.0048, .4), white=(.76, .72, .64), size=1024, rays=36, sole=.012, ss_=1, headtris=4600):
    """Lays out the skin that shows, eyes, lashes and teeth, adds `parts`, bakes and writes the file."""
    x, y, z = N0.T; ax = np.abs(x); W = S.RIG['W']; isarm = sum(W[:, i] for n, i in I.items() if n[:-1] in ('uarm', 'uarmT', 'farm', 'farmT', 'hand') or n[:-2] in rig.FING) > .5; al = np.where(x > 0, C.along('uarmL', 'farmL', N0), C.along('uarmR', 'farmR', N0)); fore = 1 + np.where(x > 0, C.along('farmL', 'handL', N0), C.along('farmR', 'handR', N0)); al = np.where(al > 1, np.maximum(fore, 1), al); mo = X.morphs(s); kw = dict(red=.42, lip=(.46, .25, .22), lipamt=.55, eye=.30, seed=3); kw.update(skin or {}); hk = {k: kw.pop(k) for k in ('fine', 'brow', 'brow_col', 'brow_amt', 'liner', 'kajal', 'scalp', 'stubble', 'beard', 'moles') if k in kw}; sk = lambda **k: (lambda t: (post or (lambda t, *r: r))(t, *paint.skin(t, tone, **{**kw, **k}))); face = np.where((z > neck) & (np.hypot(x, y + .01) < chest) | (z > 1.42), 9. if top is None else top(N0) - z, -1)
    P = [X.skin_part(s, 'head', face, sk(**{'fine': 'fine', **hk}), headtris, 1.0, morphs=mo, lock=X.head_lock()), X.skin_part(s, 'arms', np.where(isarm, al - arm, -1), sk(palm=.55), 2500, .42)]
    if feet: P.append(X.skin_part(s, 'feet', feet - z, sk(dust=.35), 1000, .27))
    if torso: P.append(X.skin_part(s, 'torso', np.where(~isarm & (z < 1.43) & (z > torso), 1, -1), sk(), 700, .25))
    P += [X.eyes(s, **{**dict(iris=(.14, .075, .042), white=(.74, .70, .645), vein=.4), **(eyes or {})}), X.lashes(s, *lash), X.teeth(s, white=white)]; build(who, P + [p for p in parts if p is not None], s, ss=ss_, size=size, rays=rays, extra=dict(sole=sole))
def lift(s, by): s.P[:, 2] += by; s.J[:, 2] += by; s.eye['L'][2] += by; s.eye['R'][2] += by; return s

def bindi(col=(.42, .05, .06), r=.0036, z=1.5835, more=None):
    def f(t, c, r_, h): d = np.hypot(t.Q[:, 0], t.Q[:, 2] - z) * (t.Q[:, 1] < -.10) + (t.Q[:, 1] >= -.10); c = mix(c, c3(*col), ss(r * 1.1, r * .85, d) * .95); return (c, r_, h) if more is None else more(t, c, r_, h)
    return f
