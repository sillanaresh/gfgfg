"""Paint, texel by texel. Colours are sRGB 0..1, mixed the way a painter would, on the neutral body's coordinates so 'cheek' is the same place on everybody.
Every painter returns (colour, roughness, height in metres[, metal[, alpha]])."""
import numpy as np
from people import mesh as M, rig, sculpt as S
c3 = lambda *a: np.array(a, float)
J = {n: S.RIG['J'][i] for n, i in rig.ID.items()}; TIPS = {f'{f}{s}': S.RIG['tips'][k * 5 + i] for k, s in enumerate('LR') for i, f in enumerate(rig.FING)}
ss = M.smoothstep
def mix(a, b, t): t = np.asarray(t); return a + (b - a) * (t[:, None] if np.ndim(a) == 2 or np.ndim(b) == 2 or t.ndim == 1 else t)
def spot(Q, c, r, sym=True):
    c = c3(*c); r = np.broadcast_to(np.asarray(r, float), 3); w = np.exp(-(((Q - c) / r) ** 2).sum(1)); return np.maximum(w, np.exp(-(((Q - c * [-1, 1, 1]) / r) ** 2).sum(1))) if sym else w

LIPS = [(0, 1.4928, 1.4722), (.0045, 1.4948, 1.4722), (.009, 1.4938, 1.4730), (.015, 1.4908, 1.4752), (.021, 1.4875, 1.4785), (.0268, 1.4838, 1.4825), (.03, 1.4830, 1.4830)]
def lips(Q, soft=.0011):
    x = np.abs(Q[:, 0]); a = np.array(LIPS); u = np.interp(x, a[:, 0], a[:, 1]); l = np.interp(x, a[:, 0], a[:, 2]); return ss(u + soft, u - soft, Q[:, 2]) * ss(l - soft, l + soft, Q[:, 2]) * (Q[:, 1] < -.128) * ss(.0285, .0255, x)

BROW = c3((.0095, 1.5690), (.0200, 1.5745), (.0330, 1.5775), (.0440, 1.5755), (.0540, 1.5690)).reshape(-1, 2) if False else np.array([(.0095, 1.5690), (.0200, 1.5745), (.0330, 1.5775), (.0440, 1.5755), (.0540, 1.5690)])
def curve(P, u): t = np.linspace(0, 1, len(P)); from scipy.interpolate import PchipInterpolator; return PchipInterpolator(t, P)(u)

def strokes_xz(t, starts, angles, lengths, width_mm, value, bend=.0, zone=None, seed=0):
    """Little hairs on the front of the face. starts (n,2) in neutral x,z; angle 0 = outwards (+x), 90 = up."""
    if not hasattr(t, 'xz'): t.xz = t.Q[:, [0, 2]]
    zone = (t.Q[:, 1] < -.085) & (t.Q[:, 2] > 1.42) & (np.abs(t.Q[:, 0]) < .075) & (t.n[:, 1] < .35) if zone is None else zone
    k = np.linspace(0, 1, 5); pts = []
    for (x, z), a, l in zip(starts, np.radians(angles), lengths):
        aa = a + bend * k; d = np.stack([np.cos(aa), np.sin(aa)], 1) * l / 4; p = np.c_[x, z] + np.r_[[[0, 0]], np.cumsum(d[1:], 0)]; pts.append(p)
    pts = np.array(pts); q = t.project(pts.reshape(-1, 2), 'xz', zone).reshape(len(pts), -1, 2); ok = np.linalg.norm(np.diff(q, axis=1), axis=2).max(1) < 14 * t.size / 1024; return t.draw(list(q[ok]), width_mm / t.mm, np.broadcast_to(value, len(pts))[ok])

def brows(t, thick=1.0, density=260, lift=0, length=8.0, seed=1, taper=1.0, width=.34, wild=8, inner=0, shape=None):
    rng = np.random.default_rng(seed); out = 0; B = BROW if shape is None else shape
    for sg in (1, -1):
        u = rng.random(density) ** .92; c = curve(B, u); th = np.interp(u, [0, .15, .55, 1], [.0055, .0075, .0062, .0018]) * thick; off = (rng.random(density) - .5) * th; ang = np.interp(u, [0, .12, .35, .7, 1], [82, 58, 22, -8, -30]) + rng.normal(0, wild, density) - off / th * 26; st = c + np.c_[0 * off - .001, off + lift / 1000]; st[:, 0] -= inner / 1000 * (1 - u)
        ln = length / 1000 * np.interp(u, [0, .3, 1], [.75, 1, .7]) * rng.uniform(.7, 1.2, density); st[:, 0] *= sg; out = np.maximum(out, strokes_xz(t, st, np.where(sg > 0, ang, 180 - ang), ln, width, rng.uniform(.55, 1, density)))
    return out

def skin(t, tone, red=.5, lip=(.46, .24, .21), eye=.35, stubble=0, beard=None, spots=0, moles=(), oil=.5, palm=.55, blotch=1.0, seed=3, fine=None, brow=None, brow_col=(.07, .055, .05), brow_amt=.9, warm=1.0, nail=.4, lipamt=.75, kajal=0, dust=0, scalp=None, liner=.45):
    Q, n = t.Q, t.n; x, y, z = Q.T; ax = np.abs(x); tone = c3(*tone); head = z > 1.39; N3 = lambda f, s, o=2: M.noise3(Q, f, seed + s, o); col = np.tile(tone, (len(Q), 1)); reg = t.tri_region.astype(str) if t.tri_region is not None else np.full(len(Q), ''); is_ = lambda *k: np.isin(reg, k)
    lum = tone.mean(); redc = tone * c3(1.16, .82, .74); darkc = tone * c3(.66, .58, .56); lightc = np.minimum(tone * c3(1.16, 1.14, 1.10) + .02, 1)
    # broad painterly drift in value and in hue
    b = N3(14, 1, 3) * .5 + N3(45, 2, 2) * .3 + N3(140, 4, 1) * .22; col *= (1 + .055 * blotch * b)[:, None]; h = N3(20, 6, 2); col *= 1 + (h * .035 * blotch)[:, None] * c3(1, -.35, -.9)
    # the warm places: nose, cheeks, ears, chin, lids; cooler and darker round the eyes and the jaw
    w = head * np.clip(spot(Q, (0, -.166, 1.519), (.014, .02, .013), False) * .95 + spot(Q, (.047, -.115, 1.512), (.020, .03, .017)) * .75 + spot(Q, (.083, -.035, 1.530), (.018, .035, .034)) * .9 + spot(Q, (0, -.145, 1.455), (.016, .02, .010), False) * .35, 0, 1); col = mix(col, redc * (1 + .06 * b)[:, None], w * red)
    col = mix(col, lightc, head * (spot(Q, (0, -.14, 1.605), (.040, .04, .024), False) * .34 + spot(Q, (.040, -.12, 1.535), (.018, .03, .010)) * .26 + spot(Q, (0, -.155, 1.545), (.006, .03, .018), False) * .30))
    er = np.sqrt(((ax - .0335) / .0205) ** 2 + ((z - 1.5535) / .0135) ** 2); eyeb = head * (y < -.095) * ss(1.45, .55, er); col = mix(col, darkc * c3(1.05, .98, 1.02), eyeb * eye); col = mix(col, darkc * c3(1.0, .95, 1.03), head * spot(Q, (.026, -.125, 1.541), (.013, .02, .0055)) * eye * .8)
    col = mix(col, darkc, head * (ss(1.475, 1.44, z) * .22 + spot(Q, (.045, -.10, 1.565), (.02, .03, .01)) * .1)); col = mix(col, darkc * .95, head * spot(Q, (.0205, -.139, 1.514), (.0035, .012, .006)) * .45)
    rough = np.full(len(Q), .60 - .05 * oil); rough -= head * oil * .15 * (spot(Q, (0, -.155, 1.53), (.014, .03, .025), False) + spot(Q, (0, -.14, 1.60), (.045, .04, .022), False) * .8 + spot(Q, (.044, -.12, 1.53), (.016, .03, .010)) * .7); hgt = np.zeros(len(Q))
    # small blemishes, sun spots, moles
    f1 = M.noise3(Q, 420, seed + 9, 1); col *= (1 + .035 * f1)[:, None]
    if spots:
        s1 = ss(.52, .75, M.noise3(Q, 105, seed + 21, 1)) * ss(.0, .5, N3(18, 22, 1) + .25) * (head * ss(-.02, -.09, y) + (1 - head)); col = mix(col, tone * c3(.60, .50, .46), s1 * spots * .55)
    for mx, mz, r in moles: d = np.hypot(x - mx, z - mz) * (y < -.08) + (y >= -.08); m = ss(r * 1.25, r * .7, d * 1000); col = mix(col, tone * c3(.30, .24, .24), m * .85); hgt += m * .00035
    # creases gather shadow, ridges catch wear
    cv = np.clip(t.cav, 0, 1); col = mix(col, tone * c3(.60, .44, .40), np.clip(cv * .75, 0, .62)); col = mix(col, lightc, np.clip(-t.cav, 0, 1) * .16)
    if fine is not None: f = getattr(t, fine); hgt += f / 1000; col = mix(col, tone * c3(.55, .42, .40), np.clip(-f * .75, 0, .55)); col = mix(col, lightc, np.clip(f, 0, 1) * .18)
    # pores and fine grain in the relief only
    hgt += (M.noise3(Q, 900, seed + 31, 1) * .000035 + M.noise3(Q, 480, seed + 33, 1) * .00004) * (1 + head)
    if beard is not None or stubble:
        bm = head * np.clip(ss(1.505, 1.485, z + ss(.02, .055, ax) * -.012) * ss(1.425, 1.445, z + (y + .10) * -.35) * ss(-.055, -.085, y) + ss(1.507, 1.499, z) * ss(.036, .028, ax) * (z > 1.487) * (y < -.12), 0, 1) * (1 - lips(Q, .002)); dots = ss(.15, .75, M.noise3(Q, 760, seed + 41, 1)); g = c3(*(beard or (.20, .19, .20))); col = mix(col, tone * .72 * c3(.96, 1.0, 1.06), bm * stubble * .55); col = mix(col, g, bm * dots * stubble * .75); rough += bm * stubble * .08; hgt += bm * dots * stubble * .00012
    # lips
    L = lips(Q) * head; lc = c3(*lip); lower = S.M.smoothstep(1.4845, 1.4825, z); lcol = np.tile(lc, (len(Q), 1)) * (1 + .05 * f1 + .06 * N3(300, 51, 1) + .10 * lower)[:, None]; col = mix(col, lcol, L * lipamt); rough = rough * (1 - L) + .40 * L; hgt += L * M.noise3(Q * [3.2, 1, .7], 330, seed + 52, 1) * .00010; col = mix(col, tone * c3(.50, .34, .32), head * spot(Q, (0, -.15, 1.4838), (.026, .02, .0011), False) * .8)
    inside = is_('mouthlow', 'mouthup'); col[inside] = c3(.24, .09, .085); rough[inside] = .35; sock = is_('socketL', 'socketR'); col[sock] = col[sock] * .4 + c3(.50, .27, .24) * .6 * (.55 + lum); rough[sock] = .4
    # lash line and kajal
    ll = head * (y < -.105) * ss(1.17, 1.0, np.sqrt(((ax - .0335) / .0135) ** 2 + ((z - 1.5555) / .0072) ** 2)) * (z > 1.5535 - .0022 * kajal); col = mix(col, c3(.09, .06, .055), np.clip(ll * (liner + kajal), 0, .92))
    # hands and feet
    if (~head).any():
        kn = sum(np.exp(-(np.linalg.norm(Q - J[f'{f}{k}{s}'], axis=1) / (.0085 if k > 1 else .011)) ** 2) for s in 'LR' for f in rig.FING for k in (1, 2, 3)); hb = is_('handbackL', 'handbackR'); col = mix(col, tone * c3(.70, .53, .48), hb * np.clip(kn, 0, 1) * .55); hgt += hb * np.clip(kn, 0, 1) * M.noise3(Q, 260, 71, 1) * .00025
        pm = is_('palmL', 'palmR'); pc = np.minimum(tone * c3(1.36, 1.22, 1.18) + c3(.05, .03, .03), 1); col = mix(col, pc, pm * palm * (.8 + .2 * b)); nl = sum(np.exp(-(np.linalg.norm(Q - v, axis=1) / .0075) ** 4) for v in TIPS.values()) * hb; nl = ss(.35, .75, nl); col = mix(col, np.minimum(tone * c3(1.28, 1.12, 1.10) + .06, 1), nl * nail * 1.4); rough -= nl * .22
        el = spot(Q, tuple(J['farmL'] + [0, .03, 0]), .035); col = mix(col, tone * c3(.68, .56, .52), el * .5); ft = is_('footL', 'footR'); so = ft * ss(.02, .004, z) * ss(.2, -.6, n[:, 2]); col = mix(col, pc, so * .7); toe = ft * ss(.05, .02, z) * ss(-.04, -.09, y); col = mix(col, redc * .86, toe * .35)
        if dust: col = mix(col, c3(.52, .43, .35), (is_('footL', 'footR') * ss(.10, .0, z) * (.5 + .5 * N3(40, 81, 2))).clip(0, 1) * dust)
    if scalp is not None: k = scalp(t); a, sc = k[:2]; col = mix(col, sc, a); rough = rough + a * .1
    if brow: b1 = brow(t); col = mix(col, tone * .62, np.clip(t.blur(b1, 3 * t.size / 1024) * .55, 0, .5)); col = mix(col, c3(*brow_col), b1 * brow_amt); hgt += b1 * .00035
    return col, np.clip(rough, .2, .95), hgt

def eye(t, iris=(.17, .085, .045), white=(.80, .76, .70), vein=.5, old=0, seed=2, r=.56, warmth=1.0):
    """The eyeball looks along -y; angles are measured from its front pole."""
    d = t.Q / np.linalg.norm(t.Q, axis=1)[:, None]; a = np.arccos(np.clip(-d[:, 1], -1, 1)); phi = np.arctan2(d[:, 2], d[:, 0]); k = a / r; w = c3(*white); col = np.tile(w, (len(a), 1)); col = mix(col, w * c3(.92, .72, .60), ss(.6, 1.25, a) * .75 * warmth); col = mix(col, w * c3(.93, .86, .70), old * .6 * ss(1.4, .5, a))
    v = np.abs(np.sin(phi * 9 + M.noise3(t.Q, 160, seed) * 2.5)); col = mix(col, c3(.62, .22, .18), ss(.10, .0, v) * ss(.55, 1.2, a) * vein * .5); i = c3(*iris); rad = M.noise3(np.c_[np.cos(phi), np.sin(phi), k * .12] * 3.2, 3.5, seed, 3); ic = i * (1 + .55 * rad)[:, None]; ic = mix(ic, i * c3(2.3, 2.0, 1.6), np.exp(-((k - .52) / .16) ** 2) * (.45 + .35 * rad)); ic = mix(ic, i * .22, ss(.78, 1.0, k)); ic = mix(ic, c3(.012, .010, .010), ss(.42, .37, k))
    col = mix(ic, col, ss(.955, 1.05, k)); 
    col = col * (1 - .42 * ss(.12, .75, d[:, 2]) - .14 * ss(.55, .95, np.abs(d[:, 0])))[:, None]
    if old: col = mix(col, c3(.48, .50, .52), np.exp(-((k - 1.0) / .07) ** 2) * old * .55)
    return col, np.full(len(a), .09), np.zeros(len(a))

def cloth_age(t, col, wear=.5, dirt=.3, fold=1.0, seed=0, tint=(1.0, .96, .90)):
    """What years and washing do: paler on ridges and hems, greyer in the folds, never one flat colour."""
    n1 = M.noise3(t.P, 5, seed, 3); n2 = M.noise3(t.P, 28, seed + 3, 2); col = col * (1 + .05 * n1 + .03 * n2)[:, None]; lum = col.mean(1)[:, None]; col = mix(col, lum * .35 + col * .65 + .05, np.clip(-t.cav2 * 1.2 - t.cav * .5, 0, 1) * wear * .55); col = col * (1 - np.clip(t.cav2 * .9 + t.cav * .35, 0, 1) * .30 * fold)[:, None]; col = col * (1 - (1 - t.ao) * .22)[:, None] ** c3(.9, 1.0, 1.08); return col * (1 - dirt * .12 * np.clip(n2 + n1, 0, 1)[:, None] * c3(.6, .9, 1.2))

def seam(d, at, w=.0011, depth=.0006): return -depth * np.exp(-((d - at) / w) ** 2)
def stitch(t, d, at, along_, every=.0032, w=.0006): return np.exp(-((d - at) / w) ** 2) * (np.sin(along_ / every * 2 * np.pi) > -.2)
