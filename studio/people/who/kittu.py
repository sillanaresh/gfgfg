"""Kittu, nineteen, off the night train from Vizag."""
import numpy as np
from people import sculpt as S, faces, rig, cloth as C, mesh as M, paint, parts as X, hair as H
from people.person import Part, piece_part, build
ss, mix, I, N0, N1 = M.smoothstep, paint.mix, rig.ID, X.N0, C.N1
TONE = (.555, .375, .265); HAIR = (.055, .043, .040)

def trousers(s):
    p = C.skin(s.P, .009, C.bottom_field(.985, .062)); x = p.Q; k = ss(.50, .08, x[:, 2])
    for sd in 'LR':
        m = (x[:, 0] > 0) == (sd == 'L'); a, b = s.J[I['shin' + sd]], s.J[I['foot' + sd]]; u = b - a; tt = np.clip((p.V @ u - a @ u) / (u @ u), -.6, 1.4); ax = a + tt[:, None] * u; p.V += (m * k * .50)[:, None] * (p.V - ax) * [1, 1, 0]
    p.V = M.smooth(p.V, M.laplacian(p.F, len(p.V)), 4, .5); C.unwrap(p); C.drop(p, s.P, ss(.93, .96, x[:, 2]), frames=55, grow=.055, bend=.5, stiff=18); C.keep_out(p, s.P, .003); p.measure(hem=lambda c: c[2] < .3); return p.rims(.003, .02, [l for l in p.loops() if p.Q[l].mean(0)[2] < .3])

def tee(s, tr):
    f = C.top_field(sleeve=.66, neck=1.370, hem=.835); p = C.skin(s.P, .013, f); lap = M.laplacian(p.F, len(p.V)); p.V = M.smooth(p.V, lap, 14, .6); C.keep_out(p, s.P, .006, 1); p.V[:, :2] *= 1 + .16 * ss(1.05, .84, p.Q[:, 2])[:, None]; C.unwrap(p); q = p.Q
    C.drop(p, s.P, ss(1.345, 1.372, q[:, 2]) * (np.abs(q[:, 0]) < .115) * .7, frames=60, grow=.05, bend=.22, stiff=10, extra=[tr]); C.keep_out(p, s.P, .003); p.measure(neck=lambda c: c[2] > 1.3 and abs(c[0]) < .05, hem=lambda c: c[2] < .9, cuff=lambda c: abs(c[0]) > .15); return p.rims(.0025, .014)

def tee_paint(t):
    Q = t.Q; x, y, z = Q.T; ax = np.abs(x); sl = np.where(x > 0, C.along('uarmL', 'farmL', Q), C.along('uarmR', 'farmR', Q)) * .27; arm = ss(.165, .205, ax + (1.30 - z) * .10) * (z > 1.05); wob = M.noise3(Q, 7, 3) * .0012; k = np.where(arm > .5, 1.345 - sl, z) + wob; band = np.mod(k, .046) / .046; e = .02; b = ss(.5 - e, .5 + e, band) * ss(1.0, 1.0 - e, band) + ss(e, 0, band) * 0
    blue, black = np.array([.285, .405, .515]), np.array([.150, .150, .170]); col = mix(np.tile(blue, (len(x), 1)), black, b); rib = ss(.0175, .0165, t.neck); col = mix(col, np.array([.165, .175, .215]), rib); col = C_age(t, col, 9); h = np.zeros(len(x)); ang = np.arctan2(y + .01, x); h += rib * (np.sin(ang * 260) * .00016 + .0007); h += paint.seam(t.neck, .0182, .0010, .0008) + paint.seam(t.hem, .019, .0010, .0005) + paint.seam(t.hem, .0225, .0008, .0003) + paint.seam(t.cuff, .017, .0010, .0005); h += -.0006 * np.exp(-((np.abs(t.hem - .021)) / .006) ** 2) * (.5 + .5 * M.noise3(Q, 70, 5))
    sweat = paint.spot(Q, (.135, -.02, 1.27), (.03, .05, .05)); col = col * (1 - .10 * sweat)[:, None]; return col, np.full(len(x), .93), h
def C_age(t, col, seed, **k): return paint.cloth_age(t, col, seed=seed, **k)

def trouser_paint(t):
    x, y, z = t.Q.T; col = np.tile([.155, .150, .158], (len(x), 1)); col = C_age(t, col, 4, wear=.5, dirt=.2, tint=(1, .98, .95)); kn = paint.spot(t.Q, (.128, -.05, .47), (.05, .05, .06)); col = mix(col, np.array([.25, .24, .245]), kn * .45 + ss(.012, .0, t.hem) * .35); dust = ss(.16, .0, z - .05) * (.5 + .5 * M.noise3(t.Q, 30, 7, 2)); col = mix(col, np.array([.36, .31, .26]), np.clip(dust, 0, 1) * .38)
    h = paint.seam(t.hem, .024, .001, .0005); fc = np.where(np.abs(x) > .01, np.abs(np.abs(x) - np.interp(z, [.08, .46, .9], [.158, .126, .098])), 1) * (y < 0); h += .0010 * np.exp(-(fc / .0022) ** 2) * ss(.82, .72, z); col = mix(col, np.array([.23, .225, .23]), np.exp(-(fc / .0022) ** 2) * ss(.82, .72, z) * .5); return col, np.full(len(x), .88), h

def rimel(a): c = np.cos(np.radians(np.asarray(a, float))); return -9.5 + 14 * c + 3.5 * c ** 2 + 1.5 * np.sin(np.radians(a))
def cap(s, sc):
    """An old school cricket cap a size too big, pushed round to one side."""
    az = np.arange(56) / 56 * 360; T = np.array([0, .13, .27, .43, .59, .74, .88, 1.0]); V = []
    for i, t in enumerate(T):
        el = 90 + (rimel(az) - 90) * t; P, n = sc.hit(az, np.minimum(el, 89.5), 0); r = np.linalg.norm(P - sc.c, axis=1); r = np.convolve(np.r_[r[-6:], r, r[:6]], np.ones(9) / 9, 'same')[6:-6]; ca = np.cos(np.radians(az - 14)); puff = .0095 + .0135 * np.sin(np.pi * min(t * 1.03, 1)) ** .7 + .004 * (t < .5) + .007 * np.sin(np.pi * t) * np.clip(-ca, 0, 1) + .006 * ss(.35, .8, t) * ss(1.05, .85, t) * np.abs(np.sin(np.radians(az))); d = (P - sc.c) / np.linalg.norm(P - sc.c, axis=1)[:, None]; V.append(sc.c + d * (r + puff * sc.k)[:, None])
    V = np.concatenate(V); V[:56] = V[:56].mean(0); k = 56; F = X.grid_faces(8, k); V += (M.noise3(V, 22, 4, 2) * .0042 * np.repeat(np.sin(np.pi * T) ** .7, k))[:, None] * (V - sc.c) / np.linalg.norm(V - sc.c, axis=1)[:, None]; a = np.radians(az); u = np.concatenate([np.stack([t * .135 * np.sin(a), -t * .135 * np.cos(a)], 1) for t in T]); W = X.rigid(0, 'head', len(V)); q = np.c_[np.tile(az, 8), np.repeat(T, k), np.zeros(len(V))]; F = F[:, ::-1] if np.cross(V[F[80, 1]] - V[F[80, 0]], V[F[80, 2]] - V[F[80, 0]]) @ (V[F[80, 0]] - sc.c) < 0 else F
    dome = C.Piece(V, F, q, W, u[F], None, part=np.zeros(len(V))); dome.rims(.003, .012, [l for l in dome.loops() if dome.Q[l].mean(0)[1] > .5])
    # peak
    A = np.linspace(-62, 62, 21) + 9; R, nn = sc.hit(A, rimel(A), 0); r0 = np.stack([np.interp(A % 360, np.r_[az, 360], np.r_[V[7 * k:8 * k, i], V[7 * k, i]]) for i in range(3)], 1); rows = []; c = np.linspace(-1, 1, 21); out = np.stack([np.sin(np.radians(A * .42)), -np.cos(np.radians(A * .42)), 0 * A], 1); L = .064 * (1 - np.abs(c) ** 2.2) ** .62 + .002
    for j, t in enumerate(np.linspace(0, 1, 6)): rows.append(r0 + [0, 0, .001] + out * (L * t)[:, None] + np.array([0, 0, 1]) * ((-.015 * t - .010 * t ** 2) * (1 - np.abs(c) ** 2 * .3) - .020 * np.abs(c) ** 1.7 * t ** .8)[:, None])
    B = np.concatenate(rows); f = X.grid_faces(6, 21, False); f = f if np.cross(B[f[10, 1]] - B[f[10, 0]], B[f[10, 2]] - B[f[10, 0]])[2] > 0 else f[:, ::-1]; low = B - [0, 0, .0032]; n = len(B); edge = [i * 21 for i in range(6)] + [5 * 21 + i for i in range(1, 21)] + [i * 21 + 20 for i in range(4, -1, -1)]; e = np.array(edge); g = np.stack([e[:-1], e[1:], e[1:] + n, e[:-1] + n], 1); uvb = np.stack([np.tile(c * .062, 6), np.repeat(np.linspace(0, .066, 6), 21)], 1)
    gn = np.cross(B[g[12, 1] % n] - B[g[12, 0]], np.array([0, 0, -1.])); g = g if gn @ (B[g[12, 0]] - B.mean(0)) > 0 else g[:, ::-1]; VV = np.r_[B, low]; FF = np.r_[f, f[:, ::-1] + n, g]; uu = np.concatenate([uvb[f], uvb[f[:, ::-1]] + [.3, 0], np.tile(np.array([[0, 0], [.004, 0], [.004, .004], [0, .004]]), (len(g), 1, 1)) + [.6, 0]]); qq = np.c_[np.tile(c, 12), np.tile(np.repeat(np.linspace(0, 1, 6), 21), 2), np.r_[np.ones(n), np.full(n, 2.)]]
    peak = C.Piece(VV, FF, qq, X.rigid(0, 'head', len(VV)), uu, None, part=np.r_[np.ones(n), np.full(n, 2.)]); bv, bf = V[0] + np.array([[0, 0, .006]]), None
    ba = np.arange(8) / 8 * 2 * np.pi; bt = np.concatenate([V[0] + np.stack([.0065 * np.cos(ba), .0065 * np.sin(ba), 0 * ba - .001], 1), V[0] + np.stack([.005 * np.cos(ba), .005 * np.sin(ba), 0 * ba + .0032], 1), [V[0] + [0, 0, .0045]]]); j = np.arange(8); bf = np.r_[np.stack([j, (j + 1) % 8, (j + 1) % 8 + 8, j + 8], 1), np.stack([j + 8, (j + 1) % 8 + 8, np.full(8, 16), np.full(8, 16)], 1)]; but = C.Piece(bt, bf, np.zeros((17, 3)), X.rigid(0, 'head', 17), (bt[:, :2] - V[0][:2])[bf] + 1.2, None, part=np.full(17, 3.)); return dome.join(peak, but)

def cap_paint(t):
    a, T, _ = t.Q.T; part = t.part; dome = part < .5; col = np.tile([.300, .385, .285], (len(a), 1)); d = np.abs(np.mod(a + 22.5, 45) - 22.5) / 180 * np.pi * np.sin(np.clip(T, .02, 1) * 1.35) * .10; h = np.where(dome, -.0011 * np.exp(-(d / .0012) ** 2) + .0006 * np.exp(-((d - .0032) / .0012) ** 2), 0); col = mix(col, np.array([.215, .285, .21]), dome * np.exp(-(d / .0014) ** 2) * .7); col = mix(col, np.array([.44, .50, .40]), dome * np.exp(-((d - .0032) / .0015) ** 2) * .28 + (part > .5) * (part < 1.5) * ss(.86, 1.0, T) * .55 + dome * ss(.2, .0, T) * .30)
    col = mix(col, np.array([.20, .24, .17]), dome * ss(.86, 1.0, T) * (.35 + .25 * M.noise3(t.P, 40, 3))); col = mix(col, np.array([.34, .33, .26]), (part > 1.6) * (part < 2.5) * .8)
    # club badge, thread mostly gone
    f = dome * ss(.02, .0, np.abs((a + 180) % 360 - 180 - 9) / 57.3 * .085 - .013 * ss(1.02, .72, T) ** .4) * ss(.66, .68, T) * ss(.93, .91, T); col = mix(col, np.array([.62, .55, .33]), f * (.45 + .35 * M.noise3(t.P, 260, 4))); h += f * .0006
    h += ((part > .5) * (part < 1.5)) * (np.sin(T * 34) > .8) * -.0002; col = C_age(t, col, 12, wear=.6, dirt=.5); return col, np.full(len(a), .92), h

def locks(sc):
    rng = np.random.default_rng(5); items = []
    def run(az, el, daz, drop, w, off0=.004, off1=.012, curl=.008, th=.0045, k=7):
        u = np.linspace(0, 1, k); a = az + daz * u ** 1.3; e = el - drop * u; P, n = sc.hit(a, e); P = P + n * (off0 + (off1 - off0) * np.sin(u * np.pi * .75) + curl * ss(.6, 1, u))[:, None]; return (P, n, w, th, rng.uniform(.8, 1.3), rng.uniform(-.5, .5))
    for lay, num in ((0, 26), (1, 23)):
        for a in np.linspace(58, 302, num):                               # round the back from temple to temple
            a = a + rng.uniform(-3, 3); back = max(0, np.sin(np.radians((a - 58) / 244 * 180))); near = min(abs(a - 88), abs(a - 272)); drop = 7 + 25 * back ** 1.4 if near > 16 else 9; w = .026 if near > 16 else .018
            items.append(run(a, rimel(a) + 9 - lay * 2, rng.uniform(-8, 8), (drop + 9) * rng.uniform(.85, 1.15), w * rng.uniform(.8, 1.15), off0=.0015 + .003 * lay, off1=.0065 + .0045 * lay, curl=rng.uniform(.0, .009) * (1 + back), th=.0048))
    for a, d, w in ((-49, 17, .015), (-41, 23, .016), (-33, 19, .012), (-25, 13, .010), (47, 14, .013), (53, 22, .014), (60, 24, .012), (-57, 25, .013)): items.append(run(a, rimel(a) + 6, rng.uniform(-10, 14), d, w, off0=.003, off1=.007, curl=.002, th=.0034))
    return items

def scalp_paint(t):
    """Shaved-close hair on the skin under the locks, thinning out towards the face."""
    x, y, z = t.Q.T; ax = np.abs(x); line = np.interp(y, [-.14, -.115, -.095, -.075, -.055, -.02, .02], [1.612, 1.600, 1.580, 1.545, 1.560, 1.528, 1.480]); n = M.noise3(t.Q * [1, 1, .35], 520, 3) * .5 + .5; k = ss(-.010, .006, z - line + (n - .5) * .012) * (y > -.15) * (z > 1.44); return np.clip(k * (.55 + .5 * n), 0, 1) * .95, np.array(HAIR) * 1.25

def make(ss_=1, size=1024, rays=36):
    s = faces.kittu(); lift = .014; s.P[:, 2] += lift; s.J[:, 2] += lift
    for a in 'LR': s.eye[a][2] += lift
    tr = trousers(s); te = tee(s, tr); sc = H.Scalp(s); mo = X.morphs(s); lk = X.head_lock(); x, y, z = N0.T; ax = np.abs(x); arm = np.where(x > 0, C.along('uarmL', 'farmL', N0), C.along('uarmR', 'farmR', N0)); wa = S.RIG['W']; isarm = sum(wa[:, i] for n, i in I.items() if n[:-1] in ('uarm', 'uarmT', 'farm', 'farmT', 'hand') or n[:-2] in rig.FING) > .5
    capline = np.interp(y, [-.14, -.04, .05], [1.632, 1.598, 1.588]); face = np.where((z > 1.33) & (np.hypot(x, y + .01) < .115) | (z > 1.42), capline - z, -1)
    def sk(**k): return lambda t: paint.skin(t, TONE, red=.42, lip=(.44, .245, .215), lipamt=.62, eye=.42, seed=3, moles=((.031, 1.4995, 1.1), (-.047, 1.523, .8)), **k)
    P = [X.skin_part(s, 'head', face, sk(fine='fine', brow=lambda t: paint.brows(t, 1.12, 330, lift=-1.0, length=8.5, seed=6), brow_col=(.050, .038, .035), stubble=.10, liner=.62, scalp=scalp_paint), 5000, 1.0, morphs=mo, lock=lk),
         X.skin_part(s, 'arms', np.where(isarm, arm - .42, -1), sk(palm=.6), 2700, .42), X.skin_part(s, 'feet', .135 - z, sk(dust=.35), 1000, .27)]
    P += [X.eyes(s, iris=(.155, .080, .045), white=(.80, .765, .71), vein=.35), X.lashes(s, .0052, .4), X.teeth(s), X.chappals(s, thick=lift), piece_part(te, 'tee', tee_paint, 1900, tint=1, detail=2, density=.35), piece_part(tr, 'trousers', trouser_paint, 1350, tint=2, detail=3, density=.22), piece_part(cap(s, sc), 'cap', cap_paint, 900, tint=4, detail=3, density=.5)]
    P.append(H.locks_part('locks', locks(sc), H.strand_paint(HAIR, rough=.48, seed=4), 2500, density=.75))
    build('kittu', P, s, ss=ss_, size=size, rays=rays, extra=dict(sole=lift))
