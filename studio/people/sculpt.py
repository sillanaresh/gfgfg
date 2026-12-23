"""The sculpting hand. Every stroke is placed on the neutral body (so it means the same thing on everybody) and pushed into the current one.
Positions in metres, Blender axes: +x is the person's left, -y is forward, z up. `sym` strokes happen on both sides."""
import numpy as np
from people import mesh as M, rig

_d, N = rig.base(); MALE, FEMALE = _d['male'].astype(float), _d['female'].astype(float); N = N.astype(float); F0 = _d['F0'].astype(int)
S1 = M.Subdiv(F0, 10582); S2 = M.Subdiv(S1.F, S1.N); F2 = S2.F; _u = np.load('.context/work/people/uv.npz'); U0 = _u['U']; U2 = S2.loops(S1.loops(U0)); REGION = _u['region']; REGION2 = REGION[S1.faceof][S2.faceof]
RIG = np.load('.context/work/people/rig.npz'); W2 = S2.linear(S1.linear(RIG['W'])); NN = M.normals(N, F2); LAP = M.laplacian(F2, len(N))
EYE = np.array([.03290944, -.1220627, 1.55406909]); SOCKET = np.zeros(len(N), bool); SOCKET[np.unique(F2[np.isin(REGION2, ['socketL', 'socketR'])])] = True
MOUTHIN = np.zeros(len(N), bool); MOUTHIN[np.unique(F2[np.isin(REGION2, ['mouthlow', 'mouthup'])])] = True
LIPSIDE = S2.linear(S1.linear(RIG['Du'] - RIG['Dl']))      # > 0 belongs to the lower lip
_ear = lambda r: M.smooth(np.isin(np.arange(len(N)), np.unique(F2[REGION2 == r])).astype(float), LAP, 24, 1.0)
EARL, EARR = _ear('earL'), _ear('earR')
v3 = lambda a: np.array(a, float)
ss_ = M.smoothstep
bump = lambda t: np.where(t < 1, (1 - np.minimum(t, 1) ** 2) ** 2, 0)

class Sculpt:
    def __init__(s, sex=.5):
        """sex 0 = the male body, 1 = the female one, anything between or a little outside is fine."""
        s.P = MALE * (1 - sex) + FEMALE * sex; s.eye = {'L': (_d['male_eyeL'] * (1 - sex) + _d['female_eyeL'] * sex).mean(0), 'R': (_d['male_eyeR'] * (1 - sex) + _d['female_eyeR'] * sex).mean(0)}; s.er = {'L': .0120, 'R': .0120}; s.rng = np.random.default_rng(1); s.fine = np.zeros(len(N))
    def w(s, c, r):
        r = np.broadcast_to(v3(r), 3); return bump(np.linalg.norm((N - v3(c)) / r, axis=1))
    def _sides(s, c, d, sym):
        yield v3(c), v3(d)
        if sym: yield v3(c) * [-1, 1, 1], v3(d) * [-1, 1, 1]
    def _eyes(s, c, r, d):
        for k, e in (('L', EYE), ('R', EYE * [-1, 1, 1])): s.eye[k] = s.eye[k] + d * bump(np.linalg.norm((e - c) / np.broadcast_to(v3(r), 3)))
    def move(s, c, r, d, sym=True, mask=None, eyes=False):
        """Grab brush. d in millimetres."""
        for c1, d1 in s._sides(c, d, sym):
            w = s.w(c1, r); w = w if mask is None else w * mask; s.P += w[:, None] * d1 / 1000
            if eyes: s._eyes(c1, r, d1 / 1000)
        return s
    def scale(s, c, r, k, sym=True, mask=None, eye=False):
        """Grow or shrink round a point."""
        for c1, _ in s._sides(c, (0, 0, 0), sym):
            w = s.w(c1, r); w = w if mask is None else w * mask; m = (s.P * w[:, None]).sum(0) / w.sum(); m = s.eye['L' if c1[0] > 0 else 'R'] if eye else m; s.P += w[:, None] * (s.P - m) * (np.broadcast_to(v3(k), 3) - 1)
        return s
    def inflate(s, c, r, mm, sym=True):
        for c1, _ in s._sides(c, (0, 0, 0), sym): s.P += (s.w(c1, r) * mm / 1000)[:, None] * NN
        return s
    def line(s, pts, width, mm, ridge=.45, sym=True, taper=True, wob=.0, fine=False):
        """A crease along a curve: a valley mm deep with a soft swelling beside it. pts on the neutral face; the curve is smoothed through them."""
        pts = v3(pts); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t /= t[-1]; u = np.linspace(0, 1, 60)
        from scipy.interpolate import PchipInterpolator
        c = PchipInterpolator(t, pts)(u) if len(pts) > 2 else pts[0] + (pts[-1] - pts[0]) * u[:, None]
        for sg in ((1, -1) if sym else (1,)):
            q = c * [sg, 1, 1]; k = np.where(np.abs(N - q.mean(0)).max(1) < np.ptp(q, axis=0).max() + width * 5)[0]
            D = np.linalg.norm(N[k][:, None] - q[None], axis=2); i = D.argmin(1); dist = D[np.arange(len(k)), i]; a = u[i]; am = np.sin(np.pi * np.clip(a, 0, 1)) ** .5 if taper else 1
            if wob: am = am * (1 + wob * M.noise3(N[k], 160, 5))
            x = dist / (width / 1000); prof = -np.exp(-x ** 2 * 2.2) + ridge * np.exp(-((x - 1.7) / .8) ** 2); 
            if fine: s.fine[k] += prof * am * mm
            else: s.P[k] += (prof * am * mm / 1000)[:, None] * NN[k]
        return s
    def asym(s, seed, mm=1.2):
        """Nobody is symmetrical. Low frequency drift of the head only, bigger away from the middle of the skull."""
        h = W2[:, rig.ID['head']] + W2[:, rig.ID['jaw']]; rng = np.random.default_rng(seed); o = rng.random(3) * 9
        for i in range(3): s.P[:, i] += h * M.noise3(N + o, 9, seed * 7 + i) * mm / 1000
        for k, e in (('L', EYE), ('R', EYE * [-1, 1, 1])): s.eye[k] = s.eye[k] + np.array([M.noise3((e + o)[None], 9, seed * 7 + i)[0] for i in range(3)]) * mm / 1000
        return s
    def joints(s): return RIG['J'] + np.einsum('jv,vk->jk', RIG['A'], s.P[:10582] - N[:10582])

HEAD = lambda: W2[:, rig.ID['head']] + W2[:, rig.ID['jaw']] + W2[:, rig.ID['eyeL']]

def face(s, skull=(1, 1, 1), long=0, brow=0, browlow=0, forehead=0, temple=0, eye=1.0, open=0, tilt=0, apart=0, deep=0, hood=0, bag=0, nose=0, hump=0, bridge=0, nosew=0, tipw=0, tipdrop=0, nosefwd=0, nostril=0, bone=0, cheek=0, hollow=0,
         jaw=0, chin=(0, 0), chinw=0, jowl=0, mouthw=0, lipup=0, liplow=0, mouthfwd=0, corner=0, ear=1.0, earout=0, lobe=0, neck=1.0, wattle=0, philtrum=0, muzzle=0, shut=0):
    """The face in plain words. Millimetres unless it is a factor. Positive means more of it."""
    c = v3([0, -.045, 1.55]); h = HEAD()[:, None]; k = v3(skull); s.P += h * (s.P - c) * (k - 1)
    for a in 'LR': s.eye[a] = c + (s.eye[a] - c) * k
    if long: t = np.clip((1.548 - N[:, 2]) / .11, 0, 1.2); s.P[:, 2] -= h[:, 0] * t * long / 1000
    if brow: s.move((.020, -.136, 1.573), (.034, .04, .014), (0, -brow, 0)).move((.045, -.125, 1.572), (.022, .03, .013), (0, -brow * .7, 0))
    if browlow: s.move((.030, -.134, 1.574), (.034, .03, .013), (0, 0, -browlow))
    if forehead: s.move((0, -.125, 1.625), (.07, .06, .045), (0, -forehead, 0), sym=False)
    if temple: s.move((.068, -.09, 1.59), (.03, .045, .035), (-temple, 0, 0))
    if apart: s.move((.0329, -.128, 1.554), (.030, .04, .026), (apart, 0, 0), eyes=True)
    if deep: s.move((.0329, -.128, 1.554), (.024, .04, .017), (0, deep, 0), eyes=True)
    if eye != 1:
        s.scale(EYE, (.032, .045, .028), eye, eye=True); s.er = {a: r * (1 + (eye - 1)) for a, r in s.er.items()}
    if tilt: s.move((.046, -.114, 1.553), (.014, .03, .012), (0, 0, tilt)).move((.0205, -.122, 1.551), (.010, .03, .010), (0, 0, -tilt * .5))
    if open: s.move((.0335, -.133, 1.5620), (.017, .02, .0075), (0, 0, open)); s.move((.0335, -.132, 1.5475), (.017, .02, .0065), (0, 0, -open * .45))
    if hood: s.move((.040, -.128, 1.5665), (.020, .025, .0085), (0, -hood * .55, -hood)).move((.047, -.120, 1.562), (.010, .02, .008), (0, -hood * .2, -hood * .7))
    if bag: s.inflate((.033, -.128, 1.5415), (.017, .02, .0062), bag).line([(.019, -.124, 1.5430), (.027, -.128, 1.5360), (.038, -.126, 1.5355), (.049, -.117, 1.5420)], 2.6, bag * .75)
    if nose: s.move((0, -.160, 1.520), (.026, .040, .032), (0, 0, -nose), sym=False).move((0, -.145, 1.506), (.024, .03, .016), (0, 0, -nose * .35), sym=False)
    if nosefwd: s.move((0, -.165, 1.523), (.022, .045, .034), (0, -nosefwd, 0), sym=False)
    if hump: s.move((0, -.150, 1.545), (.012, .03, .016), (0, -hump, 0), sym=False)
    if bridge: s.move((.008, -.138, 1.548), (.010, .025, .022), (bridge, 0, 0))
    if nosew: s.move((.0165, -.146, 1.517), (.012, .025, .013), (nosew, 0, 0)).move((.019, -.141, 1.516), (.008, .02, .009), (nosew * .35, -nosew * .3, 0))
    if nostril: s.move((.0165, -.147, 1.517), (.010, .02, .011), (nostril * .4, -nostril * .5, nostril * .5))
    if tipw: s.move((.007, -.162, 1.522), (.011, .02, .012), (tipw, -tipw * .2, 0))
    if tipdrop: s.move((0, -.166, 1.519), (.013, .022, .015), (0, -tipdrop * .15, -tipdrop), sym=False)
    if bone: s.move((.058, -.105, 1.534), (.028, .04, .018), (bone, -bone * .6, 0))
    if cheek: s.move((.047, -.112, 1.508), (.030, .045, .030), (cheek * .8, -cheek * .8, 0))
    if hollow: s.move((.053, -.100, 1.500), (.026, .045, .025), (-hollow, hollow * .5, 0))
    if muzzle: s.move((0, -.145, 1.490), (.034, .04, .026), (0, -muzzle, 0), sym=False)
    if jaw: s.move((.055, -.070, 1.470), (.040, .050, .034), (jaw, 0, 0))
    if chin[0] or chin[1]: s.move((0, -.142, 1.452), (.036, .045, .024), (0, -chin[0], -chin[1]), sym=False)
    if chinw: s.move((.014, -.140, 1.452), (.018, .035, .018), (chinw, 0, 0))
    if jowl: s.move((.043, -.108, 1.462), (.022, .035, .020), (jowl * .7, -jowl * .35, -jowl)).line([(.030, -.136, 1.476), (.033, -.130, 1.466), (.033, -.124, 1.455)], 3.0, jowl * .28)
    if mouthw: s.move((.0265, -.139, 1.484), (.014, .03, .012), (mouthw, mouthw * .25, 0))
    if corner: s.move((.0265, -.139, 1.484), (.013, .025, .010), (0, 0, corner))
    up, lo = M.smoothstep(.002, -.004, LIPSIDE), M.smoothstep(-.002, .004, LIPSIDE)
    if lipup: s.move((0, -.156, 1.4895), (.026, .02, .0075), (0, -lipup * .8, lipup * .45), sym=False, mask=up * ss_(.0004, .0045, N[:, 2] - 1.4842))
    if liplow: s.move((0, -.154, 1.4785), (.024, .02, .0085), (0, -liplow * .8, -liplow * .5), sym=False, mask=lo * ss_(.0004, .0045, 1.4838 - N[:, 2]))
    if shut: s.move((0, -.150, 1.484), (.029, .03, .009), (0, 0, -shut), sym=False, mask=up).move((0, -.150, 1.484), (.029, .03, .009), (0, 0, shut), sym=False, mask=lo)
    if mouthfwd: s.move((0, -.154, 1.485), (.030, .03, .016), (0, -mouthfwd, 0), sym=False)
    if philtrum: s.line([(0, -.151, 1.506), (0, -.155, 1.4965)], 2.2, philtrum, ridge=.6, sym=False, taper=False)
    if ear != 1 or earout or lobe:
        for sg, k in ((1, EARL), (-1, EARR)):
            w = k[:, None]; o = v3([.071 * sg, -.050, 1.530]) + ((s.P - N) * w).sum(0) / w.sum(); s.P += w * (s.P - o) * (ear - 1); y = np.clip((N[:, 1] + .056) / .035, 0, 1); q = k * y * earout / 1000
            s.P[:, 0] += q * sg * (1 if sg > 0 else .82); s.P[:, 1] -= q * .35
            if lobe: s.P[:, 2] -= k * M.smoothstep(1.520, 1.505, N[:, 2]) * lobe / 1000
    if neck != 1: w = W2[:, rig.ID['neck']] * M.smoothstep(1.36, 1.42, N[:, 2]); a = v3([0, -.03, 0]); s.P[:, :2] += w[:, None] * (s.P[:, :2] - a[:2]) * (neck - 1)
    if wattle: s.move((0, -.098, 1.430), (.030, .035, .030), (0, -wattle * .4, -wattle), sym=False).line([(.010, -.100, 1.440), (.013, -.080, 1.415), (.016, -.066, 1.385)], 4, wattle * .32)
    return s

def wrinkles(s, brow=0, frown=0, crow=0, fold=0, mouth=0, under=0, neck=0, lip=0):
    """Lines a face has earned. Millimetres deep, roughly 0 to 1.5. The fine ones go into the bake only."""
    if brow:
        for i, z in enumerate((1.594, 1.603, 1.6125, 1.622)): a = [1, .9, .75, .45][i]; s.line([(-.046 + i * .003, -.116, z + .001), (-.022, -.133, z - .0008), (.004, -.139, z + .0012), (.026, -.131, z - .0005), (.047 - i * .002, -.114, z + .002)], 1.7, brow * a * .62, sym=False, wob=.5); 
    if frown: s.line([(.0075, -.140, 1.566), (.0085, -.141, 1.574), (.0070, -.140, 1.584)], 1.6, frown).line([(-.0045, -.141, 1.568), (-.0050, -.141, 1.577)], 1.4, frown * .5, sym=False).line([(-.010, -.139, 1.5605), (0, -.141, 1.5595), (.010, -.139, 1.5605)], 1.6, frown * .5, sym=False)
    if crow:
        for i, (dz, l) in enumerate(((.006, .013), (.001, .016), (-.005, .015), (-.011, .012))): s.line([(.050, -.111, 1.552 + dz * .5), (.050 + l * .55, -.106 + l * .35, 1.552 + dz * 1.1), (.050 + l, -.100 + l * .8, 1.552 + dz * 1.8 - .001)], 1.2, crow * [.7, 1, .9, .6][i] * .75)
    if fold: s.line([(.0205, -.140, 1.518), (.0265, -.140, 1.508), (.0325, -.134, 1.496), (.0355, -.130, 1.484), (.0350, -.127, 1.472)], 3.0, fold, ridge=.8)
    if mouth: s.line([(.0290, -.137, 1.482), (.0325, -.132, 1.474), (.0335, -.129, 1.464)], 2.0, mouth, ridge=.5).line([(-.016, -.146, 1.4685), (0, -.147, 1.4700), (.016, -.146, 1.4685)], 2.6, mouth * .7, sym=False)
    if under: s.line([(.020, -.124, 1.5455), (.030, -.130, 1.5415), (.042, -.125, 1.5420)], 1.2, under * .6).line([(.024, -.126, 1.5400), (.034, -.129, 1.5345), (.047, -.119, 1.5360)], 1.3, under * .5)
    if neck:
        for z, y in ((1.418, -.080), (1.400, -.072)): s.line([(-.05, y + .05, z + .012), (-.02, y + .003, z), (.012, y, z + .001), (.05, y + .05, z + .013)], 2.4, neck, sym=False, wob=.4)
    if lip:
        for x in (-.017, -.0115, -.006, .0055, .0105, .0165): s.line([(x, -.153, 1.4935), (x * 1.12, -.151, 1.5000)], 1.0, lip * .5, sym=False)
    return s

def body(s, tall=1.0, legs=1.0, arms=1.0, shoulders=0, fat=0, belly=0, thin=0, hips=0, bust=0, hand=1.06, head=1.07, headonly=None, foot=1.04, muscle=0, stoop=0, limb=1.0, neckl=1.0, drop=0):
    """Proportions. Bone segments are stretched along their length, so joints and skin move together."""
    J = s.joints(); I = rig.ID; W = W2; n = len(rig.NAMES); D = np.zeros((n, 3)); K = np.tile(np.eye(3), (n, 1, 1))
    def seg(names, along, across=1.0):
        for nm in names:
            i = I[nm]; t = {'thigh': 'shin', 'shin': 'foot', 'uarm': 'farm', 'uarmT': 'farm', 'farm': 'hand', 'farmT': 'hand'}[nm[:-1]] + nm[-1]; a = {'uarmT': 'uarm', 'farmT': 'farm'}.get(nm[:-1], nm[:-1]) + nm[-1]
            u = J[I[t]] - J[I[a]]; u /= np.linalg.norm(u); K[i] = np.eye(3) * across + np.outer(u, u) * (along - across)
    for sd in 'LR': seg([f'thigh{sd}', f'shin{sd}'], legs, limb); seg([f'uarm{sd}', f'uarmT{sd}', f'farm{sd}', f'farmT{sd}'], arms, limb); K[I['hand' + sd]] *= hand; K[I['foot' + sd]] *= foot; K[I['toe' + sd]] *= foot
    for f in rig.FING:
        for k in '123':
            for sd in 'LR': K[I[f + k + sd]] *= hand
    for nm in ('head', 'jaw', 'eyeL', 'eyeR'): K[I[nm]] *= head
    K[I['neck']] = np.diag([1, 1, neckl])
    par = rig.PARENT; J2 = J.copy()
    for i in range(n):
        if par[i] >= 0:
            p = par[i]; J2[i] = J2[p] + K[p] @ (J[i] - J[p])
            if rig.NAMES[i][:4] == 'uarm' and rig.NAMES[i][:5] != 'uarmT': J2[i][0] += np.sign(J[i][0]) * shoulders / 1000; J2[i][2] -= drop / 1000
    P = np.zeros_like(s.P)
    for i in range(n):
        w = W[:, i]; k = w > 0; P[k] += w[k, None] * ((s.P[k] - J[i]) @ K[i].T + J2[i])
    s.P = P; hi = I['head']
    for a in 'LR': s.eye[a] = J2[hi] + K[hi] @ (s.eye[a] - J[hi]); s.er[a] *= head
    G = lambda c, r, d, sym=True: s.move(c, r, d, sym)
    if belly: G((0, -.10, 1.00), (.19, .16, .17), (0, -belly, -belly * .15), False); G((.12, -.03, .99), (.09, .14, .13), (belly * .45, 0, 0)); G((0, -.10, 1.12), (.16, .12, .12), (0, -belly * .4, 0), False)
    if fat:
        for c, r, k in (((.09, .06, .86), (.13, .14, .15), .9), ((.13, 0, .70), (.10, .12, .20), .7), ((.235, .02, 1.22), (.07, .08, .14), .6), ((.12, .02, 1.15), (.10, .13, .20), .6), ((0, .07, 1.25), (.18, .08, .16), .5), ((.13, .02, .32), (.08, .09, .16), .4), ((.31, 0, 1.0), (.06, .07, .10), .35)): s.inflate(c, r, fat * k)
    if hips: G((.13, .02, .86), (.12, .15, .16), (hips, hips * .3, 0))
    if bust: G((.085, -.12, 1.215), (.075, .08, .075), (0, -bust, -bust * .1))
    if thin:
        for c, r, k in (((.235, .02, 1.22), (.07, .08, .14), 1), ((.31, 0, 1.0), (.06, .07, .12), .8), ((.10, 0, .70), (.12, .12, .22), 1.1), ((.13, .02, .32), (.08, .09, .18), .9), ((.10, -.06, 1.02), (.14, .12, .16), .8), ((.14, 0, 1.2), (.05, .14, .18), .5)): s.inflate(c, r, -thin * k)
    s.P *= tall
    for a in 'LR': s.eye[a] = s.eye[a] * tall; s.er[a] *= tall
    f = s.P[:, 2].min(); s.P[:, 2] -= f; s.eye['L'][2] -= f; s.eye['R'][2] -= f; s.J = (J2 * tall) - [0, 0, f]
    return s
