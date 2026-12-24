"""Appa Rao, sixty-eight, liftman since 1937."""
from people.wardrobe import *
from people import faces
TONE = (.52, .355, .26); WHITE = (.74, .72, .69); KHAKI = (.50, .42, .285)
def make(ss_=1):
    s = lift(faces.apparao(), .014); sc = H.Scalp(s); pl = lambda a, t: .016 * t * np.sin(a * 13) * ss(1.1, .2, np.abs(a)) + .006 * t * np.sin(a * 7 + 1)
    ve = skirt(s, 1.0, .10, .06, pl, extra=(), frames=34); co = shirt(s, [ve], sleeve=1.92, hem=.86, long=.66, flare=.10, ease=.016, loose=.10, round_=(-.010, .030), bend=.6, stiff=16, grow=.035, coll=dict(fall=.042, stand=.026, gap=12, point=.022))
    brass = (.72, .55, .24); bt = [(z, brass) for z in (1.335, 1.255, 1.175, 1.015, .935)] + [(1.095, (.12, .11, .10))]
    def coat(t):
        c0, r, h = plain(KHAKI, 7, wear=.8, dirt=.45, rough=.86, buttons=bt)(t); x, y, z = t.Q.T; fr = y < -.02
        for sg, zz, w, hh in ((1, 1.225, .044, .048), (-1, 1.225, .044, .048), (1, .90, .055, .065), (-1, .90, .055, .065)): q = np.maximum(np.abs(x - sg * .085) - w, np.abs(z - zz) - hh); fl = fr * (np.abs(x - sg * .085) < w + .002) * np.exp(-((z - zz - hh * .45) / .0014) ** 2); c0 = c0 * (1 - fr * .17 * np.exp(-(q / .0014) ** 2) - .3 * fl)[:, None]; h += fr * ss(.0015, -.0015, q) * .0010 + fl * -.0006
        for b, m in ((.0, 1),): e = np.exp(-((t.cuff - .055) / .0014) ** 2); c0 = c0 * (1 - .25 * e)[:, None]; h += ss(.055, .054, t.cuff) * .0007
        return c0, r, h
    veshti = lambda t: (paint.cloth_age(t, mix(np.tile(c3(.80, .775, .72), (len(t.P), 1)), c3(.33, .15, .12), ss(.026, .024, t.hem) * ss(.010, .012, t.hem) * .8), seed=3, wear=.2, dirt=.4, fold=1.2), np.full(len(t.P), .92), 0 * t.hem)
    person('apparao', s, TONE, [shell(s, 6, 'side', -.03, WHITE, grey=0, up=26, temple=16, bald=0, wave=.7, sheen=(.10, .10, .09), rough=.6, contrast=.16), top_locks(sc, WHITE, 26, comb=(-1, -.1), off=.0065, thick=.0036, tris=900), fringe(sc, WHITE, 30, drop=11, off=.005), moustache(s, sc, (.80, .78, .74), 34, .030, .012, .0062, .0100), piece_part(co, 'coat', coat, 2600, tint=1, detail=2, density=.34), piece_part(ve, 'veshti', veshti, 1700, tint=2, detail=2, density=.24), X.chappals(s, sole=(.25, .17, .11), strap=(.22, .13, .085), thick=.014, leather=True)],
        arm=1.75, skin=dict(red=.35, lip=(.42, .255, .225), eye=.55, spots=.5, brow=lambda t: paint.brows(t, 1.5, 260, length=11, wild=20, seed=6), brow_col=(.62, .60, .57), liner=.3, scalp=scalp(WHITE, .8, up=26, temple=16), stubble=.35, beard=(.62, .60, .58), moles=((.041, 1.507, 1.3),)), eyes=dict(iris=(.13, .075, .05), white=(.70, .655, .58), vein=.8, old=.8), lash=(.0036, .2), white=(.70, .62, .48), sole=.014, ss_=ss_)
