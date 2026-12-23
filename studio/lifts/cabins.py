"""Rani, Moti and Bijli: three cabins from three decades, and the light of each one's own lamp baked onto its own walls.
Origin: middle of the cabin floor, x right, y up, z towards the gate. Run: .context/bin/bl studio/lifts/cabins.py rani [quick]"""
import sys, math, numpy as np
sys.path.insert(0, 'studio/lifts'); sys.path.insert(0, 'studio')
from kit import *
WHO = sys.argv[1] if len(sys.argv) > 1 else 'rani'; QUICK = 'quick' in sys.argv; L = layout(); l = next(q for q in L['LIFTS'] if q['id'] == WHO); I = L['LIFTS'].index(l)
W, D, H, G = l['cab']['w'], l['cab']['d'], l['cab']['h'], l['gateW']; blkit.clean(); sc = bpy.context.scene
T = {'rani': .042, 'moti': .036, 'bijli': .030}[WHO]; A = W / 2 - T; ZB = -D / 2 + T; ZF = D / 2 - .085; HC = H - .085; g = G / 2; PI = math.pi      # inside faces: sides, back, front returns, ceiling
s, o = Shop(True), Shop(True)                                                    # inside, outside
wall = dict(back=((0, 0, ZB), (1, 0, 0), A), left=((-A, 0, 0), (0, 0, -1), D / 2 - T), right=((A, 0, 0), (0, 0, 1), D / 2 - T), front=((0, 0, ZF), (-1, 0, 0), A))
def on(w): s.on(wall[w][0], wall[w][1])

def field(mat, u0, u1, y0, y1, steps, frame=None):
    """A panel made of nested rectangles: steps = [(inset, depth), …], the last one filled in."""
    R = [[(u0 + i, y0 + i, d), (u1 - i, y0 + i, d), (u1 - i, y1 - i, d), (u0 + i, y1 - i, d)] for i, d in steps]
    s._add(mat, [p for r in R for p in r], [[k * 4 + e, k * 4 + (e + 1) % 4, k * 4 + 4 + (e + 1) % 4, k * 4 + 4 + e] for k in range(len(R) - 1) for e in range(4)] + [[len(R) * 4 - 4 + e for e in range(4)]])
def rail(mat, pts, r, stand, wmat=None, step=.5):
    """A hand rail along the walls: points are (wall, u) corners already in cabin coordinates."""
    s.on(); s.tube(mat, pts, r, 10)
def floor(mat, a, zb, zf):
    s.on(); s._add(mat, [(-a, 0, zf), (a, 0, zf), (a, 0, zb), (-a, 0, zb)], [[0, 1, 2, 3]], [[(0, 1), (1, 1), (1, 0), (0, 0)]])
def buttons(name, w, at, rows, r, square=False):
    """Collars for the pushes. The caps themselves move, so the game draws them. Returns their places."""
    X, Y, PW, PH = SIGN[name]; k = w / PW; out = []
    for lab, px, py in rows: u, v = (px - PW / 2) * k, (PH / 2 - py) * k; out.append((lab, at[0] + u, at[1] + v)); (s.box('black' if square else 'brass' if WHO == 'rani' else 'chrome', (at[0] + u, at[1] + v, at[2] + .002), (r * 2.5, r * 2.5, .006), .0015) if square else s.lathe('brass' if WHO == 'rani' else 'chrome', (at[0] + u, at[1] + v, at[2]), [(r * 1.55, -.001), (r * 1.55, .003), (r * 1.3, .0052), (r * 1.08, .0052), (r * 1.08, -.002)][::-1], 16))
    return out
info = {}

if WHO == 'rani':
    P = [(0, 0), (.010, -.010), (.026, -.010), (.052, -.001)]                     # raised and fielded
    def panelled(w, cuts, over=lambda k: None):
        on(w); d = .012
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            for u in ((a, a + .034), (b - .034, b)): s.span('teak', *u, .14, HC - .02, -.012, d)
            for y0, y1 in ((.14, .20), (.86, 1.02), (1.94, 2.02), (HC - .10, HC - .02)): s.span('teakh', a + .034, b - .034, y0, y1, -.012, d - .001)
            field('teak', a + .034, b - .034, .20, .86, [(i, z + .004) for i, z in P])
            if over(k) is None: field('teak', a + .034, b - .034, 1.02, 1.94, [(i, z + .004) for i, z in P])
            n = max(9, round((b - a) / .021)); s.span('black', a + .034, b - .034, 2.02, HC - .10, -.012, -.006, .001)      # pierced brass for the air: a row of little towers
            for j in range(n): u = a + .034 + (b - a - .068) * (j + .5) / n; t = 1 - abs(j - (n - 1) / 2) / ((n - 1) / 2) * .6; s.span('brass', u - .0075, u + .0075, 2.024, 2.024 + (HC - 2.13) * t, -.005, .001, .001)
        s.span('teakh', cuts[0], cuts[-1], .0, .14, -.012, .018, .004); s.span('brass', cuts[0], cuts[-1], .012, .10, .017, .020, .001); s.span('teakh', cuts[0], cuts[-1], .925, .965, .010, .030, .008); s.span('teakh', cuts[0], cuts[-1], HC - .022, HC, -.012, .030, .008)
    panelled('back', [-A, -.47, .47, A], lambda k: 1 if k == 1 else None); panelled('left', [-D / 2 + T + .043, 0, D / 2 - T]); panelled('right', [-D / 2 + T, 0, D / 2 - T - .043])
    # The mirror, bevelled, with damp in its corners. One corner clip is newer than the others.
    on('back'); s.span('brass', -.432, .432, 1.03, 1.93, -.006, .010, .004); field('mirror', -.418, .418, 1.044, 1.916, [(0, .0115), (.022, .0150)]); [s.box('steel' if (a > 0 and b > 0) else 'brass', (a * .40, 1.48 + b * .418, .0165), (.034, .034, .004), .0015) for a in (-1, 1) for b in (-1, 1)]
    # front returns and header
    for sg in (-1, 1):
        s.on(); a, b = sorted((sg * g, sg * A)); s.span('teak', a, b, 0, HC, ZF + .001, ZF + .030); s.span('teak', *sorted((sg * (g - .001), sg * (g + .018))), 0, 2.14, ZF - .006, D / 2 - .003, .003); on('front'); a, b = sorted((-sg * (g + .02), -sg * (A - .006))); s.span('teakh', a, b, 0, .14, 0, .012, .004); field('teak', a + .012, b - .012, .18, .88, [(i * .7, z + .012) for i, z in P])
    s.on(); s.span('teakh', -A, A, 2.14, HC, ZF, D / 2 - .003, .003); s.span('brass', -g, g, 2.10, 2.139, D / 2 - .055, D / 2 - .016, .002)
    # hand rail on three sides, brackets standing on the dado
    y = 1.055; e = .062; r = .05; pts = [(-A + .012, y, ZF - .16), (-A + e, y, ZF - .19)] + [(-A + e + r - r * math.cos(t), y, ZB + e + r - r * math.sin(t)) for t in np.linspace(0, PI / 2, 5)] + [(A - e - r + r * math.sin(t), y, ZB + e + r - r * math.cos(t)) for t in np.linspace(0, PI / 2, 5)] + [(A - e, y, ZF - .30), (A - .012, y, ZF - .27)]; s.tube('brass', pts, .0125, 10)
    for x, z, n in [(-A, ZF - .45, (1, 0, 0)), (-A, ZB + .34, (1, 0, 0)), (-.47, ZB, (0, 0, 1)), (.47, ZB, (0, 0, 1)), (A, ZB + .34, (-1, 0, 0)), (A, ZF - .5, (-1, 0, 0))]: q, n = np.array((x, y, z)), np.array(n, float); s.rod('brass', q + n * .010, q + n * .018, .022, 12); s.rod('brass', q + n * .012, q + n * e, .007, 8)
    # Appa Rao's folding seat, up against the wall, and what he keeps by him
    s.on((-A, 0, .23), (0, 0, -1)); s.span('teak', -.215, .215, .465, .765, .014, .040, .006); s.span('leather', -.185, .185, .490, .740, .039, .052, .010); [s.span('brass', u - .022, u + .022, .452, .492, .012, .043, .002) for u in (-.14, .14)]; s.span('teakh', -.24, .24, .405, .455, .010, .034, .005)
    [s.rod('brass', (u * .172, .51 + v * .21, .050), (u * .172, .51 + v * .21, .054), .005, 8) for u in (-1, 1) for v in (0, .5, 1)]
    on('left'); s.sign('umbrella', (-.32, 1.53, .017), .19, right=(.9993, -.037, 0), up=(.037, .9993, 0), thick=.001, back='white')
    s.rod('brass', (.24, 1.74, .012), (.24, 1.74, .05), .006, 8); s.lathe('brass', (.24, 1.74, .05), [(0, .014), (.012, .010), (.014, 0), (0, -.002)][::-1], 12)
    # yesterday's paper, rolled, pushed behind the rail
    s.on(); s.rod('paper', (-A + .032, 1.00, -.05), (-A + .036, 1.24, -.072), .015, 10, .018)
    # the panel: eight pushes, and under them the handle he actually uses
    on('front'); u = -(g + A) / 2; pw = .205; ph = pw * 640 / 300; yc = 1.30; s.span('teak', u - .118, u + .118, yc - .24, yc + .24, .0, .016, .004); s.sign('panelRani', (u, yc, .0215), pw, mat='signbrass', thick=.005, back='brass'); [s.screw('brass', (u + a * .090, yc + b * .206, .023), .0045) for a in (-1, 1) for b in (-1, 1)]
    info['buttons'] = buttons('panelRani', pw, (u, yc, .0227), [(c, 172, 64 + 50 * k) for k, c in enumerate('T654321G')], .0115); k = pw / 300; info['crank'] = [u, yc + (320 - 530) * k, .0227]; s.lathe('brass', (u, yc + (320 - 530) * k, .0227), [(0, .012), (.012, .012), (.020, .008), (.026, .004), (.028, 0)][::-1], 20)
    s.sign('lotus', (u, 1.745, .006), .115, thick=.003, back='teak'); n = 26
    for k in range(n):                                                             # dried marigolds on a thread
        t = k / (n - 1) * 2 - 1; s.lathe('marigold', (u + t * .074, 1.845 - .115 * (1 - abs(t) ** 2.4) - .02 * 0 if abs(t) < .92 else 1.845 - .02, .016 + .004 * (k % 2)), [(0, .010), (.008, .008), (.0115, .002), (.009, -.005), (0, -.007)][::-1], 7)
    on('front'); s.sign('gates', ((g + A) / 2, 1.62, .004), .215, thick=.003); on('right'); s.sign('capRani', (.36, 1.66, .021), .24, mat='signbrass', thick=.005, back='brass'); on('right'); s.span('teak', -.44, -.20, 1.30, 1.66, .010, .026, .004); s.sign('licence', (-.32, 1.48, .028), .20)
    floor('floorRani', A, ZB, D / 2 - .06); s.on(); s.span('brass', -g, g, -.03, .004, D / 2 - .065, D / 2, .002)
    # ceiling: painted boards, brown round the lamp from thirty years of bulbs
    n = 14; [s.span('ceiling', -A + 2 * A * k / n + .001, -A + 2 * A * (k + 1) / n - .001, HC, HC + .02, ZB, D / 2 - .01, .003) for k in range(n)]
    s.lathe('brass', (0, HC, .0), [(.178, 0), (.178, -.012), (.160, -.020), (.0, -.021)], 32, 'y'); info['lamp'] = dict(kind='tower', at=[0, HC - .02, 0]); light = [(0, HC - .13, 0, .09)]
    # caged fan, back corner
    f = (.66, HC - .23, ZB + .21); s.rod('brass', (f[0], HC, f[2]), (f[0], HC - .11, f[2]), .009, 8); s.lathe('black', (f[0], HC - .15, f[2]), [(0, .04), (.035, .035), (.042, 0), (.035, -.03), (0, -.035)], 14, 'y'); info['fan'] = dict(at=[f[0] - .035, f[1] + .03, f[2] + .06], r=.105, aim=[-.45, -.25, .85])
elif WHO == 'moti':
    R = .16; a, zb = A, ZB                                                         # one sheet of pressed steel bent round the back corners
    def sheet(mat, y0, y1, inset=0, z1=ZF + .001, prof=None):
        s.on(); b = a - inset; c = zb + inset; q = R - inset; path = [(-b, z1), (-b, c + q)] + [(-b + q - q * math.cos(t), c + q - q * math.sin(t)) for t in np.linspace(0, PI / 2, 9)[1:]] + [(b - q + q * math.sin(t), c + q - q * math.cos(t)) for t in np.linspace(0, PI / 2, 9)[:-1]] + [(b, c + q), (b, z1)]
        P = np.array(path); n = len(P); T_ = np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; N = np.c_[-T_[:, 1], T_[:, 0]]; N = N if (N[n // 2][1] > 0) else -N; run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; prof = prof or [(0, y0), (0, y1)]
        V = [(P[i][0] + N[i][0] * d, y, P[i][1] + N[i][1] * d) for d, y in prof for i in range(n)]; F = [[k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i] for k in range(len(prof) - 1) for i in range(n - 1)]
        q0 = np.array(V)[F[0]]; F = F if np.cross(q0[1] - q0[0], q0[2] - q0[0])[0] > 0 else [f[::-1] for f in F]; ylen = [y + d for d, y in prof]
        s._add(mat, V, F, [[(run[j % n], ylen[j // n]) for j in f] for f in F], smooth=True); return path
    sheet('green', .12, .90); sheet('cream', .99, HC - .10); sheet('black', 0, .12, 0, prof=[(.004, 0), (.004, .11), (0, .12)]); sheet('green', .90, .99)
    for y in (.905, .945, .985): sheet('chrome', y - .009, y + .009, prof=[(0, y - .009), (.007, y - .007), (.010, y), (.007, y + .007), (0, y + .009)])
    sheet('cream', HC - .10, HC, prof=[(0, HC - .10), (.006, HC - .098), (.012, HC - .07), (.032, HC - .03), (.07, HC - .006), (.11, HC)])
    s.on(); s._add('cream', [(-a, HC - .001, ZF), (a, HC - .001, ZF), (a, HC - .001, zb), (-a, HC - .001, zb)], [[3, 2, 1, 0]])
    for w, us in (('back', (-.36, .36)), ('left', (.05,)), ('right', (-.05,))): on(w); [s.span('chrome', u - .010, u + .010, .12, HC - .095, -.002, .004, .002) or [s.screw('chrome', (u, v, .0045), .0035) for v in (.2, .55, .85, 1.15, 1.6, 2.0)] for u in us]
    on('back'); [s.box('black', (u, HC - .165, .001), (.10, .010, .004), .001) for u in (-.12, 0, .12)] and [s.box('black', (u, HC - .195, .001), (.10, .010, .004), .001) for u in (-.12, 0, .12)]
    s.lathe('chrome', (0, 1.52, .001), [(.232, 0), (.234, .010), (.224, .018), (.212, .014), (.210, .006)][::-1], 40); s.lathe('mirror', (0, 1.52, .001), [(.211, .0085), (.196, .0115), (0, .0116)], 40, flip=True)      # the round mirror
    s.on(); y = 1.10; e = .06; pts = [(-a, y, ZF - .22), (-a + e, y, ZF - .25)] + [(-a + e + .1 - .1 * math.cos(t), y, zb + e + .1 - .1 * math.sin(t)) for t in np.linspace(0, PI / 2, 6)] + [(a - e - .1 + .1 * math.sin(t), y, zb + e + .1 - .1 * math.cos(t)) for t in np.linspace(0, PI / 2, 6)] + [(a - e, y, ZF - .40), (a, y, ZF - .37)]; s.tube('chrome', pts, .0135, 10)
    for x, z, n in [(-a, .1, (1, 0, 0)), (-.36, zb, (0, 0, 1)), (.36, zb, (0, 0, 1)), (a, 0, (-1, 0, 0))]: q, n = np.array((x, y, z)), np.array(n, float); s.rod('chrome', q, q + n * e, .007, 8); s.rod('chrome', q + n * .002, q + n * .008, .02, 12)
    for sg in (-1, 1):
        s.on(); s.span('cream', *sorted((sg * g, sg * (A + .01))), 0, HC, ZF + .001, ZF + .025, .004); s.span('chrome', *sorted((sg * (g - .001), sg * (g + .014))), 0, 2.14, ZF - .004, D / 2 - .003, .003); on('front'); b, c = sorted((-sg * (g + .015), -sg * A)); s.span('green', b, c, .12, .90, 0, .003, .001); s.span('black', b, c, 0, .12, 0, .006, .002)
        for y in (.905, .945, .985): s.span('chrome', b, c, y - .009, y + .009, 0, .009, .003)
    s.on(); s.span('cream', -A, A, 2.14, HC, ZF, D / 2 - .003, .003); s.span('chrome', -g, g, 2.10, 2.139, D / 2 - .055, D / 2 - .016, .002)
    on('front'); u = -(g + A) / 2; pw = .158; ph = pw * 600 / 220; yc = 1.36; s.sign('panelMoti', (u, yc, .0075), pw, thick=.007, back='chrome'); [s.screw('chrome', (u + p * .068, yc + q * .205, .009), .004) for p in (-1, 1) for q in (-1, 1)]
    info['buttons'] = buttons('panelMoti', pw, (u, yc, .0087), [(c, 138, 62 + 56 * k) for k, c in enumerate('T654321G')] + [('!', 110, 518)], .0125)
    on('front'); s.sign('capMoti', ((g + A) / 2 + .004, 1.58, .004), .165, thick=.003, back='white'); on('right'); s.sign('smoke', (.30, 1.62, .004), .24, thick=.003, back='white'); on('left'); s.sign('carrom', (-.36, 1.50, .002), .19, right=(.9986, .052, 0), up=(-.052, .9986, 0), thick=.0008, back='white')
    floor('floorMoti', A, ZB, D / 2 - .06); s.on(); s.span('chrome', -g, g, -.03, .004, D / 2 - .065, D / 2, .002)
    s.lathe('chrome', (0, HC, 0), [(.235, 0), (.238, -.014), (.222, -.026), (.206, -.022), (.204, -.004)], 40, 'y'); info['lamp'] = dict(kind='dish', at=[0, HC - .006, 0]); light = [(0, HC - .11, 0, .12)]
else:
    F = .026                                                                      # aluminium angle at every edge, laminate screwed between
    def bay(w, cuts, tone='orange'):
        on(w)
        for a_, b_ in zip(cuts, cuts[1:]):
            s.span(tone, a_ + .006, b_ - .006, .20, HC - .02, -.010, .002, .001); s.span('alu', a_ + .006, b_ - .006, .02, .20, -.008, .004, .001)
            for x in (a_ + .05, (a_ + b_) / 2, b_ - .05): [s.screw('steel', (x, y, .0035), .0045) for y in (.235, HC - .055)]
        for c in cuts: s.span('alu', c - F / 2, c + F / 2, 0, HC, -.010, .010, .002)
        s.span('alu', cuts[0], cuts[-1], .19, .215, -.006, .011, .002); s.span('alu', cuts[0], cuts[-1], HC - .025, HC, -.006, .011, .002)
    q = D / 2 - T; bay('back', [-A, -.02, A]); bay('left', [-q + .055, .0, q]); bay('right', [-q, .0, q - .055])
    on('back'); s.span('alu', -.41, -.17, .98, 1.86, .002, .006, .001); field('mirror', -.40, -.18, .99, 1.85, [(0, .0068), (.010, .0085)])         # a strip of mirror, off to one side
    s.span('alu', .03, A - .03, 1.02, 1.055, .042, .050, .002); [s.span('alu', u - .012, u + .012, 1.022, 1.053, .0, .044, .002) for u in (.09, A - .09)]; s.sign('scratch', (.30, 1.36, .0032), .22, .08)
    for w, u0, u1 in (('left', -.30, .52), ('right', -.52, .10)): on(w); s.span('alu', u0, u1, 1.02, 1.055, .042, .050, .002); [s.span('alu', u - .012, u + .012, 1.022, 1.053, .0, .044, .002) for u in (u0 + .06, u1 - .06)]
    for sg in (-1, 1): s.on(); s.span('alu', *sorted((sg * g, sg * A)), 0, HC, ZF + .001, ZF + .025, .003); s.span('alu', *sorted((sg * (g - .001), sg * (g + .012))), 0, 2.14, ZF - .004, D / 2 - .003, .003)
    s.on(); s.span('orange', -A, A, 2.14, HC, ZF, D / 2 - .003, .003); s.span('alu', -g, g, 2.10, 2.139, D / 2 - .055, D / 2 - .016, .002)
    on('front'); u = -(g + A) / 2; pw = .128; yc = 1.34; s.sign('panelBijli', (u, yc, .0070), pw, thick=.007, back='alu'); [s.screw('steel', (u + p * .054, yc + v * .157, .0085), .004) for p in (-1, 1) for v in (-1, 1)]
    X, Y, PW, PH = SIGN['panelBijli']; info['buttons'] = buttons('panelBijli', pw, (u, yc, .0082), [(c, 50 if k % 2 == 0 else 142, 84 + 86 * (k // 2)) for k, c in enumerate('T654321G')] + [('!', 100, 428)], .0095, True)
    on('front'); s.sign('capBijli', ((g + A) / 2, 1.60, .004), .150, right=(.9996, .028, 0), up=(-.028, .9996, 0), thick=.0015); s.sign('smoke', ((g + A) / 2 + .003, 1.47, .003), .148, thick=.0015, back='white')
    floor('floorBijli', A, ZB, D / 2 - .06); s.on(); s.span('alu', -g, g, -.03, .004, D / 2 - .065, D / 2, .002)
    s.on(); s.span('white', -A, A, HC, HC + .02, ZB, D / 2 - .01, .003); [s.span('black', -.45 + .07 * k, -.41 + .07 * k, HC - .0012, HC + .004, ZB + .12, ZB + .15, .001) for k in range(13)]
    # tube light: a bare tin channel, two end caps, one wire that was only ever going to be temporary
    s.span('white', -.34, .34, HC - .045, HC, -.032, .032, .004); [s.span('white', v - .012, v + .012, HC - .092, HC - .03, -.015, .015, .003) for v in (-.315, .315)]; s.tube('black', [(.34, HC - .02, .01), (.40, HC - .035, .03), (.47, HC - .012, .06), (.55, HC - .02, .10), (A - .005, HC - .008, .14)], .0035, 6); s.span('black', .50, .535, HC - .024, HC - .001, .068, .092, .001)
    info['lamp'] = dict(kind='tube', at=[0, HC - .070, 0]); light = [(x, HC - .10, 0, .03) for x in np.linspace(-.27, .27, 7)]

# ---- outside: skins, roof, the steel sling she hangs in, and what a man on the pit floor would see
s.on(); o.on(); skin = {'rani': 'teak', 'moti': 'green', 'bijli': 'alu'}[WHO]
for sg in (-1, 1): o.span(skin, *sorted((sg * (W / 2 - .012), sg * W / 2)), -.10, H, -D / 2, D / 2 - .001, .003)
o.span(skin, -W / 2 + .013, W / 2 - .013, -.10, H, -D / 2, -D / 2 + .012, .003); o.span('iron', -W / 2 + .013, W / 2 - .013, H - .03, H, -D / 2 + .013, D / 2 - .012, .003); o.span('iron', -W / 2, W / 2, -.135, -.032, -D / 2, D / 2 - .002, .004)
for sg in (-1, 1): o.span(skin, *sorted((sg * g, sg * (W / 2 - .013))), -.03, H - .001, D / 2 - .055 + .002, D / 2 - .001, .002)
o.span(skin, -g + .001, g - .001, 2.142, H - .001, D / 2 - .0025, D / 2 - .0008, .0004); o.span('steel', -g, g, -.40, -.033, D / 2 - .012, D / 2 - .004, .002)      # apron under the sill
zr = -D / 2 + .08 if WHO != 'rani' else -.68; zs = D / 2 * -1 + (L['CAB_FRONT_Z'] - D / 2 - 0) * 0
zr = (L['SHAFT_Z0'] + .20) - (L['CAB_FRONT_Z'] - D / 2)                          # where the rails are, seen from the cabin
for sg in (-1, 1):
    x0, x1 = sorted((sg * (W / 2 + .004), sg * (W / 2 + .030))); o.span('iron', x0, x1, -.22, H + .20, max(zr, -D / 2 + .05) - .04, max(zr, -D / 2 + .05) + .04, .003); [o.box('black', (sg * (W / 2 + .048), y, zr), (.05, .12, .05), .004) for y in (-.12, H + .12)]
for z in (-.05, .05): o.span('iron', -W / 2 - .03, W / 2 + .03, H + .10, H + .22, z - .010, z + .010, .002)
o.span('iron', -W / 2 - .03, W / 2 + .03, H + .20, H + .22, -.10, .10, .002); zz = max(zr, -D / 2 + .05)
for sg in (-1, 1): o.bar('iron', (sg * (W / 2 + .017), H + .15, zz), (sg * (W / 2 + .017), H + .15, 0), .05, .012, (1, 0, 0))
o.span('steel', -.13, .13, H + .215, H + .245, -.09, .09, .004); [o.rod('steel', (0, H + .24, x), (0, H + .40, x), .012, 8, .008) for x in (-.039, -.013, .013, .039)]; o.span('iron', -.10, .10, H, H + .10, -.10, .10, .004)
for z in (-.25, .25): o.span('iron', -W / 2 - .02, W / 2 + .02, -.22, -.135, z - .025, z + .025, .003)
o.rod('steel', (.18, H, .22), (.18, H + .30, .22), .008, 6); o.rod('white', (.18, H + .30, .22), (.18, H + .38, .22), .028, 10, .03)                                      # inspection lamp
info['hitch'] = H + .40; info['light'] = light

print(WHO, 'inside', s.tris(), 'outside', o.tris(), {m: len(P['f']) for m, P in s.parts.items()})
inside = s.objects('in.'); outer = o.objects('out.')
bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in inside]; bpy.context.view_layer.objects.active = inside[0]; bpy.ops.object.join(); room = bpy.context.view_layer.objects.active; room.name = 'in'
bk = room.data.uv_layers.new(name='bake'); room.data.uv_layers.active = bk; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0016, area_weight=.2, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
N = 512 if QUICK else 1024; blkit.gpu(48 if QUICK else 384); sc.cycles.max_bounces = 8; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
img = bpy.data.images.new('bake', N, N, float_buffer=True)
for m in room.data.materials: nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n; b = nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 1
def bake(kind='DIFFUSE'):
    bpy.ops.object.select_all(action='DESELECT'); room.select_set(True); bpy.context.view_layer.objects.active = room; a = dict(type=kind, margin=8, margin_type='EXTEND', use_clear=True); a.update(dict(pass_filter={'DIRECT', 'INDIRECT'}) if kind == 'DIFFUSE' else {}); bpy.ops.object.bake(**a); q = np.empty(N * N * 4, np.float32); img.pixels.foreach_get(q); return q.reshape(N, N, 4)[::-1, :, :3].copy()
def sources(on): [bpy.data.objects.remove(x) for x in [x for x in bpy.data.objects if x.type == 'LIGHT']]; [on_() for on_ in on]
def bulb(x, y, z, r, e, c): d = bpy.data.lights.new('b', 'POINT'); d.shadow_soft_size = r; d.energy = e; d.color = c; q = bpy.data.objects.new('b', d); q.location = blkit.pos(x, y, z); sc.collection.objects.link(q)
def window(y0, y1, e): d = bpy.data.lights.new('w', 'AREA'); d.shape = 'RECTANGLE'; d.size = G; d.size_y = y1 - y0; d.energy = e * (y1 - y0) / 1.05; q = bpy.data.objects.new('w', d); q.location = blkit.pos(0, (y0 + y1) / 2, D / 2 - .012); q.rotation_euler = (-PI / 2, 0, 0); q.rotation_euler = (Vector((0, 1, 0))).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
warm = {'rani': (1, .74, .44), 'moti': (1, .86, .66), 'bijli': (.86, 1, .93)}[WHO]
sources([lambda p=p: bulb(*p, 34 / len(light), warm) for p in light]); lamp = bake()
sources([lambda: window(1.05, 2.08, 26)]); hi = bake().mean(2); sources([lambda: window(.02, 1.05, 26)]); lo = bake().mean(2); sources([]); ao = bake('AO').mean(2)
from PIL import Image
top = float(np.percentile(lamp, 99.7)); topw = float(max(np.percentile(hi, 99.7), np.percentile(lo, 99.7))); enc = lambda a, t: (np.sqrt(np.clip(a / t, 0, 1)) * 255 + .5).astype(np.uint8); os.makedirs('assets/lifts/tex', exist_ok=True)
Image.fromarray(enc(lamp, top)).save(f'assets/lifts/tex/{WHO}_lamp.webp', quality=88, method=6); Image.fromarray(np.stack([enc(hi, topw), enc(lo, topw), (np.clip(ao, 0, 1) * 255).astype(np.uint8)], -1)).save(f'assets/lifts/tex/{WHO}_day.webp', quality=85, method=6)
info.update(lampMax=top, dayMax=topw); json.dump(info, open(f'assets/lifts/{WHO}.json', 'w')); print('lamp', top, 'day', topw, 'mean', lamp.mean())
for m in bpy.data.materials: m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .2 + .01 * list(bpy.data.materials).index(m)
for m in room.data.materials:
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
ship([room] + outer, WHO, '--quality', '80')
