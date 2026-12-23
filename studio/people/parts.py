"""The bits every person is made of: skin, eyes, lashes, teeth, footwear, caps, locks of hair."""
import numpy as np
from scipy.spatial import cKDTree
from people import mesh as M, rig, sculpt as S, cloth as C
from people.person import Part, piece_part
from people import paint
I = rig.ID; NB = len(rig.NAMES); N0 = S.N[:10582]; ss = M.smoothstep

def shared_uv():
    """Left hands, feet and ears borrow the right one's place in the picture."""
    U = S.U0.copy()
    for r in np.unique(S.REGION):
        if r.endswith('L') and r[:-1] in ('handback', 'palm', 'wrist', 'ear', 'socket', 'foot', 'ankle', 'heel', 'shin', 'calf', 'arm'):
            a, b = np.where(S.REGION == r)[0], np.where(S.REGION == r[:-1] + 'R')[0]; d, i = cKDTree(U[b].mean(1)).query(U[a].mean(1)); D = np.linalg.norm(U[a][:, :, None] - U[b[i]][:, None], axis=3).argmin(2); U[a] = U[b[i]][np.arange(len(a))[:, None], D]
    for r, k in (('socket', .35), ('mouthlow', .5), ('mouthup', .5), ('ear', .8)): m = np.char.startswith(S.REGION.astype(str), r); U[m] *= k
    return U
USH = shared_uv(); TWIN = np.array([r.endswith('L') and r[:-1] in ('handback', 'palm', 'wrist', 'ear', 'socket', 'foot', 'ankle', 'heel', 'shin', 'calf', 'arm') for r in S.REGION.astype(str)])

def skin_part(s, name, field, painter, tris, density=1.0, detail=1, tint=0, lock=None, morphs=None, far=.12, ao_level=1):
    """field over the coarse neutral vertices: skin shows where it is > 0."""
    p = Part(name, s.P[:10582], S.F0, USH, S.RIG['W'], painter, tris, tint, detail, density, subs=[S.S1, S.S2], hi=s.P, attrs={'Q': S.N, 'fine': s.fine}, lock=lock, ao_level=ao_level, morphs=morphs, far=far); keep = (field > 0)[S.F0].any(1); p.faces(keep); p.skip = TWIN[keep]; p.hregion = S.REGION2[p.hkeep]; return p

def head_field(neck=1.36, chest=None): x, y, z = N0.T; return np.where((np.abs(x) > .30), -1, z - neck - np.maximum(0, np.abs(x) - .07) * .4) if chest is None else chest
def head_lock():
    d = np.minimum(np.linalg.norm((N0 - S.EYE) / [1.25, 1.6, 1], axis=1), np.linalg.norm((N0 - S.EYE * [-1, 1, 1]) / [1.25, 1.6, 1], axis=1)); lips = (np.abs(N0[:, 0]) < .031) & (np.abs(N0[:, 2] - 1.484) < .0125) & (N0[:, 1] < -.128); return (d < .0155) | lips

def lid_margin(s, side):
    """Lid edge as two curves over the sideways angle: upper and lower elevation."""
    sg = 1 if side == 'L' else -1; F = S.F0; r = S.REGION; a = np.unique(F[r == 'head']); b = np.unique(F[r == 'socket' + side]); m = np.intersect1d(a, b); c = s.eye[side]; d = s.P[m] - c; th = np.arctan2(d[:, 0] * sg, np.hypot(d[:, 1], d[:, 2])); ph = np.arctan2(d[:, 2], -d[:, 1]); up = N0[m][:, 2] > np.interp(N0[m][:, 0] * sg, [.022, .045], [1.5515, 1.5530]); o = np.argsort(th); th, ph, up, m = th[o], ph[o], up[o], m[o]
    lo, hi = th.min(), th.max(); return dict(th=(lo, hi), up=lambda t: np.interp(t, th[up], ph[up]), low=lambda t: np.interp(t, th[~up], ph[~up]), verts=m, upv=m[up])

def blink_move(s, side, P, amount=1.0, close=.14, smile=0):
    sg = 1 if side == 'L' else -1; c, er = s.eye[side], s.er[side]; m = lid_margin(s, side); d = P - c; near = np.linalg.norm(d, axis=1) < er * 2.6; near &= d[:, 1] < er * .15; q = d[near]; th = np.arctan2(q[:, 0] * sg, np.hypot(q[:, 1], q[:, 2])); R = np.linalg.norm(q, axis=1); ph = np.arctan2(q[:, 2], -q[:, 1])
    lo, hi = m['th']; tc = np.clip(th, lo, hi); fu, fl = m['up'](tc), m['low'](tc); edge = np.clip(1 - np.maximum(th - hi, lo - th) / .35, 0, 1); fc = fl + close * (fu - fl); mid = fl + .45 * (fu - fl); up = ph > mid
    wu = 1 - ss(.05, .85, ph - fu); wl = 1 - ss(.02, .55, fl - ph); w = np.where(up, wu, wl) * edge; to = np.where(up, fc - fu, fc - fl) * w * amount; ph2 = ph + to; R2 = np.maximum(R, er * (1.035 + .05 * w * amount)); rr = R + (R2 - R) * np.clip(w * 2, 0, 1); h = np.cos(th) * rr; out = P.copy(); out[near] = c + np.stack([np.sin(th) * rr * sg, -np.cos(ph2) * h, np.sin(ph2) * h], 1); return out

def morphs(s):
    """Expression shapes as offsets of the coarse vertices, sculpted with the same brushes as the face."""
    k = 1.0; base = s.P; out = {}
    def shape(f): t = S.Sculpt.__new__(S.Sculpt); t.__dict__.update(s.__dict__); t.P = base.copy(); t.fine = s.fine.copy(); t.eye = dict(s.eye); f(t); return (t.P - base)[:10582]
    for a in 'LR': out['blink' + a] = (blink_move(s, a, base) - base)[:10582]
    out['smile'] = shape(lambda t: t.move((.0265, -.139, 1.484), (.020, .03, .018), (3.6, 2.6, 3.8)).move((.044, -.118, 1.510), (.026, .035, .022), (1.4, -2.2, 3.4)).move((.034, -.128, 1.541), (.017, .02, .009), (0, -.5, 1.5)).move((0, -.153, 1.489), (.018, .02, .012), (0, 1.2, .5), sym=False))
    out['sad'] = shape(lambda t: t.move((.012, -.137, 1.574), (.015, .03, .015), (-1.0, 0, 4.0)).move((.045, -.125, 1.572), (.016, .03, .012), (0, 0, -1.6)).move((.0265, -.139, 1.483), (.014, .03, .014), (.3, .6, -3.0)).move((0, -.15, 1.470), (.016, .02, .010), (0, -.8, 1.5), sym=False))
    out['frown'] = shape(lambda t: t.move((.016, -.136, 1.572), (.020, .03, .015), (-2.6, -1.0, -3.6)).move((.0335, -.130, 1.564), (.016, .02, .007), (0, -.3, -1.3)).move((.0265, -.139, 1.484), (.012, .02, .010), (-.8, 0, -.8)))
    out['brow'] = shape(lambda t: t.move((.031, -.132, 1.576), (.036, .035, .020), (0, 0, 5.2)).move((0, -.137, 1.590), (.05, .04, .022), (0, 0, 2.4), sym=False).move((.0335, -.130, 1.563), (.016, .02, .006), (0, 0, 1.2)))
    out['oo'] = shape(lambda t: t.move((.022, -.141, 1.484), (.016, .03, .016), (-6.0, -2.5, 0)).move((0, -.154, 1.485), (.024, .03, .018), (0, -3.6, 0), sym=False))
    return out

def rigid(n, bone, count): W = np.zeros((count, NB), 'f'); W[:, I[bone]] = 1; return W
def grid_faces(r, c, wrap=True):
    i, j = np.mgrid[0:r - 1, 0:c if wrap else c - 1]; a = i * c + j; b = i * c + (j + 1) % c; return np.stack([a, b, b + c, a + c], 2).reshape(-1, 4)

def eyes(s, density=2.6, **look):
    rings, seg = 11, 22; a = np.r_[0, .16, .30, .42, .52, .60, .72, .92, 1.15, 1.4, 1.65]; ph = np.arange(seg) / seg * 2 * np.pi; A, B = np.meshgrid(a, ph, indexing='ij'); d = np.stack([np.sin(A) * np.cos(B), -np.cos(A), np.sin(A) * np.sin(B)], 2).reshape(-1, 3); rad = 1 + .055 * np.exp(-(A.ravel() / .52) ** 4); F = grid_faces(rings, seg)[:, ::-1]; g = (A / 1.65) ** .82; uv = np.stack([g * np.cos(B), g * np.sin(B)], 2).reshape(-1, 2) * .018; V, Q, W, FF, UU = [], [], [], [], []
    for k, side in enumerate('LR'): V.append(s.eye[side] + d * rad[:, None] * s.er[side] * .985); Q.append(d); W.append(rigid(0, 'eye' + side, len(d))); FF.append(F + k * len(d)); UU.append(uv[F])
    V, F = np.concatenate(V), np.concatenate(FF); n = np.concatenate(Q); return Part('eyes', V, F, np.concatenate(UU), np.concatenate(W), lambda t: paint.eye(t, **look), 520, tint=0, detail=7, density=density, attrs={'Q': np.concatenate(Q)}, normal=n, far=.2, ao_level=0, aow=1.6)

def lashes(s, length=.0042, lift=.35, dark=(.05, .035, .03), count=46, low=True, seed=4, outer=.35):
    """A fringe on the upper lid. It follows the blink because it copies the lid edge."""
    V, F, U, W, Mo, n = [], [], [], [], {'blinkL': [], 'blinkR': []}, 0
    for side in 'LR':
        sg = 1 if side == 'L' else -1; m = lid_margin(s, side); lo, hi = m['th']; t = np.linspace(lo + .04, hi + .02, 11); er = s.er[side]; c = s.eye[side]; moved = {}
        for state in (0, 1):
            fu, fl = m['up'](t), m['low'](t); ph = fu if not state else fl + .14 * (fu - fl); ph = ph + .03; rows = []
            for r, (dr, dp) in enumerate(((.0, .0), (.55, -.02 + .10 * lift), (1.0, .06 + .34 * lift))):
                L = length * (.45 + .55 * np.sin(np.linspace(.25, 1, 11) * np.pi * .62)) * (1 + outer * np.linspace(0, 1, 11)); q = ph + dp * (1 if not state else -.55) - (0 if not state else .10 * r); R = er * 1.075 + dr * L; h = np.cos(t + .10 * dr) * R; rows.append(c + np.stack([np.sin(t + .10 * dr) * R * sg, -np.cos(q) * h, np.sin(q) * h], 1))
            moved[state] = np.concatenate(rows)
        k = len(moved[0]); V.append(moved[0]); f = grid_faces(3, 11, False); F.append((f if sg > 0 else f[:, ::-1]) + n); n += k; uv = np.stack([np.tile(np.linspace(0, .03, 11), 3), np.repeat([0, .0035, .007], 11)], 1); ff = f if sg > 0 else f[:, ::-1]; U.append(uv[ff]); W.append(rigid(0, 'head', k))
        for a in 'LR': Mo['blink' + a].append(moved[1] - moved[0] if a == side else np.zeros((k, 3)))
    V, F = np.concatenate(V), np.concatenate(F); rng = np.random.default_rng(seed)
    def p(t):
        u = t.uv0[:, 0] / .03; v = t.uv0[:, 1] / .007; x = u + v * .10 * (u - .35); x = x + rng.random() * 0; k = x * count; j = np.floor(k); r = np.random.default_rng(seed).random(200)[np.clip(j.astype(int), 0, 199)]; wd = np.clip(.40 * (1 - (v / (.65 + .35 * r)) ** 1.5), 0, 1); al = ss(wd + .06, wd - .06, np.abs(k - j - .5 + (r - .5) * .3)) * (v < .65 + .35 * r); al = np.maximum(al, ss(.16, .10, v)); return np.tile(dark, (len(u), 1)), np.full(len(u), .6), np.zeros(len(u)), 0, al
    uvv = np.zeros((len(V), 2)); uvv[F.ravel()] = np.concatenate(U).reshape(-1, 2); nn = M.normals(V, F); return Part('lashes', V, F, np.concatenate(U), np.concatenate(W), p, 400, density=1.4, attrs={'uv0': uvv}, card=True, morphs={k: np.concatenate(v) for k, v in Mo.items()}, far=.05, normal=nn)

def teeth(s, white=(.78, .74, .64), gap=0):
    head = I['head']; ins = S.MOUTHIN; P = s.P; fr = P[ins & (np.abs(S.N[:, 0]) < .004)]; yf = fr[:, 1].min(); yf += .0035; zc = P[np.argmin(np.linalg.norm(S.N - [0, -.150, 1.484], axis=1))][2]; k = np.linspace(-1, 1, 15); x = k * .0215; y = yf + .0042 + np.abs(k) ** 2.2 * .017; z = np.array([.0085, .001, -.0028]); V = np.concatenate([np.stack([x, y + (.0008 if i != 1 else 0), np.full(15, zc + a)], 1) for i, a in enumerate(z)]); F = grid_faces(3, 15, False)[:, ::-1]; uv = np.stack([np.tile(k * .024, 3), np.repeat(z, 15)], 1)
    uvv = uv.copy()
    def p(t): u = t.uv0[:, 0] / .0072; d = np.abs(u - np.round(u)); g = ss(.42, .5, d); v = t.uv0[:, 1]; col = paint.mix(np.tile(white, (len(u), 1)), paint.c3(.32, .16, .13), g * .8); col = paint.mix(col, paint.c3(.55, .28, .26), ss(.0045, .006, v + .001 * np.cos(u * 2 * np.pi))); return col, np.full(len(u), .28), -g * .0005
    n = M.normals(V, F); n = n * np.sign(-n[:, 1:2] + 1e-6); return Part('teeth', V, F, uv[F], rigid(0, 'head', len(V)), p, 200, attrs={'uv0': uvv}, density=.7, normal=n, far=.05)

def outline(s, side, grow=.006):
    """Footprint of a foot as a smooth closed curve."""
    from scipy.spatial import ConvexHull
    m = (S.N[:, 0] > 0) == (side == 'L'); q = s.P[m & (s.P[:, 2] < s.P[:, 2].min() + .03) & (S.N[:, 2] < .05)][:, :2]; h = q[ConvexHull(q).vertices]; c = h.mean(0); a = np.linspace(0, 2 * np.pi, 49)[:-1]; d = np.stack([np.cos(a), np.sin(a)], 1); r = np.array([(h @ e).max() for e in d - 0 * c] ) if False else None
    from scipy.interpolate import splprep, splev
    t = np.r_[h, h[:1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(t, axis=0), axis=1))]; u = np.linspace(0, l[-1], 73)[:-1]; e = np.stack([np.interp(u, l, t[:, i]) for i in (0, 1)], 1)
    for _ in range(5): e = (np.roll(e, 1, 0) + np.roll(e, -1, 0) + 2 * e) / 4
    n = np.roll(e, -1, 0) - np.roll(e, 1, 0); n = np.stack([n[:, 1], -n[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; n *= np.sign(((e - c) * n).sum(1).mean()); return e + n * grow

def ribbon(path, width, up, thick=.002, closed=False, crown=.0):
    """A strap: path (k,3), width (k,), up (k,3) = outward direction. Returns V, F, U: a flat tube with a rounded top."""
    path, up = np.asarray(path, float), np.asarray(up, float); k = len(path); t = np.gradient(path, axis=0) if not closed else np.roll(path, -1, 0) - np.roll(path, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; side = np.cross(t, up); side /= np.linalg.norm(side, axis=1)[:, None]; up = np.cross(side, t); w = np.broadcast_to(width, k)[:, None] / 2; th = np.broadcast_to(thick, k)[:, None]
    ring = [path - side * w, path - side * w * .92 + up * th, path + up * (th + crown), path + side * w * .92 + up * th, path + side * w, path - up * .0004]; V = np.stack(ring, 1).reshape(-1, 3); F = grid_faces(k, 6); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; ws = np.r_[0, .1, .5, .9, 1, 1.5, 2]; uvg = lambda i, j: np.stack([l[i], (ws[j] * np.broadcast_to(width, k)[i])], -1)
    i, j = np.mgrid[0:k - 1, 0:6]; i, j = i.ravel(), j.ravel(); U = np.stack([uvg(i, j), uvg(i, j + 1), uvg(i + 1, j + 1), uvg(i + 1, j)], 1); return V, F, U

def chappals(s, sole=(.80, .78, .72), strap=(.20, .33, .52), thick=.015, heel=.0, leather=False, width=.017, tris=620):
    """Rubber (Hawai) or leather chappals. Call after the body has been lifted by `thick`."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P1 = s.P[:len(C.N1)]; tree = BVHTree.FromPolygons(P1.tolist(), C.F1.tolist()); V, F, U, W, Q, n = [], [], [], [], [], 0; Jn = S.RIG['J']
    def add(v, f, u, w, kind): nonlocal n; V.append(v); F.append(f + n); U.append(u); W.append(w); Q.append(np.full(len(v), float(kind))); n += len(v)
    for side in 'LR':
        sg = 1 if side == 'L' else -1; e = outline(s, side, .007); k = len(e); zb = s.P[(S.N[:, 0] > 0) == (side == 'L')][:, 2].min(); f = np.arange(k); g = (f + 1) % k; c = e.mean(0); ty = (e[:, 1] - e[:, 1].min()) / np.ptp(e[:, 1]); rows = [(e, zb - thick), (e + (e - c) * .012, zb - thick * .5), (e, zb - .0005), (e + (c - e) * .06, zb + .0008)]; v = np.concatenate([np.c_[r, np.full(k, z)] for r, z in rows] + [[[*c, zb + .0004]], [[*c, zb - thick]]]); cc = 4 * k
        l = np.r_[0, np.cumsum(np.linalg.norm(np.roll(e, -1, 0) - e, axis=1))]; ff, uu = [], []
        for r in range(3): ff.append(np.stack([r * k + f, r * k + g, (r + 1) * k + g, (r + 1) * k + f], 1)); uu.append(np.stack([np.c_[l[:-1], 0 * f + r * .007], np.c_[l[1:], 0 * f + r * .007], np.c_[l[1:], 0 * f + r * .007 + .007], np.c_[l[:-1], 0 * f + r * .007 + .007]], 1))
        top = np.stack([3 * k + f, 3 * k + g, np.full(k, cc), np.full(k, cc)], 1); bot = np.stack([g, f, np.full(k, cc + 1), np.full(k, cc + 1)], 1); uv2 = v[:, :2] * [sg, 1]; ff += [top, bot]; uu += [uv2[top], uv2[bot] * .4 + 2]; ff = np.concatenate(ff); w = np.zeros((len(v), NB), 'f'); jf, jt = s.J[I['foot' + side]], s.J[I['toe' + side]]; tt = ss(jt[1] + .012, jt[1] - .012, v[:, 1]); w[:, I['toe' + side]] = tt; w[:, I['foot' + side]] = 1 - tt
        add(v, ff if sg > 0 else ff, np.concatenate(uu), w, 0); V[-1] = v
        # straps from between the toes back to both sides
        toe = np.array([.166, -.098, .0]) * [sg, 1, 1]; m = lambda q: s.P[np.argmin(np.linalg.norm(S.N - q, axis=1))]; post = m([.1655 * sg, -.098, .012]); mid = m([.160 * sg, -.060, .048])
        for a, b in (((.128, .020, .030), -1), ((.200, .010, .022), 1)):
            end = m([a[0] * sg, a[1], a[2]]); u = np.linspace(0, 1, 11); arch = mid if b < 0 else m([.184 * sg, -.052, .036]); p = (1 - u)[:, None] ** 2 * post + 2 * (u * (1 - u))[:, None] * (arch * 1.35 - (post + end) * .175) + (u ** 2)[:, None] * end; P_, N_ = [], []
            for q in p: co, no, *_ = tree.find_nearest(Vector(q)); P_.append(np.array(co) + np.array(no) * .0022); N_.append(np.array(no))
            P_, N_ = np.array(P_), np.array(N_); P_[-1][2] = zb; P_[-1][0] += sg * b * .006; P_[0] = post * [1, 1, 0] + [0, 0, zb + .002]
            for _ in range(2): P_[1:-1] = (P_[:-2] + P_[2:] + 2 * P_[1:-1]) / 4; N_[1:-1] = (N_[:-2] + N_[2:] + 2 * N_[1:-1]) / 4
            v, f2, u2 = ribbon(P_, np.interp(u, [0, .12, .45, 1], [.006, .009, width, width * .85]), N_ / np.linalg.norm(N_, axis=1)[:, None], .0028); tt = ss(jt[1] + .02, jt[1] - .02, v[:, 1]); w = np.zeros((len(v), NB), 'f'); w[:, I['toe' + side]] = tt; w[:, I['foot' + side]] = 1 - tt; add(v, f2, u2, w, 1)
    V, F, U, W, Q = map(np.concatenate, (V, F, U, W, Q))
    def p(t):
        k = t.kind > .5; col = np.where(k[:, None], strap, sole).astype(float); n = M.noise3(t.P, 60, 3, 3); under = t.n[:, 2] > .5; r = np.full(len(k), .72); h = M.noise3(t.P, 700, 4) * .0001; dirt = (~k) * under * ss(-.2, .8, M.noise3(t.P, 30, 8, 2)); col = paint.mix(col, paint.c3(.33, .27, .22), (dirt * .5 + (~k) * under * .25)); col *= (1 + .06 * n)[:, None]; col = col * (.75 + .25 * t.ao)[:, None]
        if leather: r = r * 0 + .5; h += seam(np.abs(np.modf(np.abs(t.P[:, 0]) * 100)[0]), .5) * 0
        return col, r, h
    return Part('chappals', V, F, U, W, p, tris, density=.5, detail=5, attrs={'kind': Q}, far=.12)

def lock(path, normal, width, thick, n=6, taper=1.1, twist=0.):
    """One lock of hair: a flattened, tapering tube along a path (k,3). Width across the head, thickness away from it."""
    path = np.asarray(path, float); k = len(path); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; side = np.cross(t, normal); side /= np.linalg.norm(side, axis=1)[:, None] + 1e-9; up = np.cross(side, t); u = np.linspace(0, 1, k); w = width / 2 * np.clip(1 - u ** (2.2 * taper), .03, 1) * np.interp(u, [0, .15, 1], [.7, 1, 1]); h = thick * np.clip(1 - u ** 2.4, .06, 1); a = np.arange(n) / n * 2 * np.pi; tw = twist * u
    ca = np.cos(a[None] + 0) ; sa = np.sin(a[None]); V = path[:, None] + side[:, None] * (w[:, None] * ca)[..., None] + up[:, None] * (h[:, None] * np.where(sa > 0, sa, sa * .35))[..., None]; F = grid_faces(k, n); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; i, j = np.mgrid[0:k - 1, 0:n]; i, j = i.ravel(), j.ravel(); X = lambda i, j: np.stack([(j / n - .25) * width * 2.2, l[i]], -1); return V.reshape(-1, 3), F, np.stack([X(i, j), X(i, j + 1), X(i + 1, j + 1), X(i + 1, j)], 1), np.repeat(u, n)
