"""Who has which face and which body. Only sculpting here; clothes, hair and paint are in the other files."""
from people.sculpt import Sculpt, face, wrinkles, body

def kittu():
    s = Sculpt(.42)
    face(s, skull=(.955, .99, 1.0), long=2, brow=.8, browlow=.8, eye=1.13, open=-.7, tilt=1.0, apart=.6, deep=1.0, hood=.6, nose=1.5, nosew=2.2, tipw=1.4, nosefwd=.5, nostril=.8, bridge=-.3, hump=-.8, bone=2.0, hollow=2.6, jaw=-6.0, chin=(1.0, .5), chinw=-3.4,
         mouthw=.6, lipup=2.0, liplow=2.0, mouthfwd=2.4, corner=-.3, ear=1.16, earout=9, lobe=1, neck=.86, philtrum=.7)
    wrinkles(s, under=.55, fold=.18)
    s.move((-.0305, -.133, 1.573), (.026, .03, .012), (0, 0, 1.1), sym=False).move((0, -.158, 1.528), (.016, .03, .02), (.9, 0, 0), sym=False)       # one brow up, nose a little bent
    s.asym(11, 1.0)
    return body(s, legs=1.03, arms=1.03, shoulders=-9, thin=6.5, hand=1.09, head=1.10, limb=.93, neckl=1.10, foot=1.06, tall=.965)

def apparao():
    s = Sculpt(-.08)
    face(s, skull=(1.01, 1.02, 1.0), long=8, brow=3.2, browlow=2.2, temple=4.5, eye=1.02, open=-.6, tilt=-1.4, deep=3.0, hood=3.4, bag=2.0, nose=6.5, nosefwd=5.0, hump=3.2, bridge=1.2, nosew=4.2, tipw=2.4, tipdrop=3.2, nostril=1.0, bone=2.8, hollow=5.0, cheek=-1.0,
         jaw=1.5, chin=(2.5, 2.5), chinw=2.5, jowl=4.0, mouthw=1.5, lipup=-1.2, liplow=.6, corner=-2.0, ear=1.27, earout=6, lobe=6, neck=.94, wattle=7, philtrum=.4)
    wrinkles(s, brow=1.25, frown=1.0, crow=1.15, fold=1.7, mouth=.7, under=1.2, neck=1.2)
    s.asym(4, 1.8)
    return body(s, legs=.98, arms=1.02, shoulders=-4, belly=26, thin=3.0, hand=1.13, head=1.11, limb=.96, foot=1.08, tall=.955)

PEOPLE = {k: v for k, v in globals().items() if callable(v) and v.__module__ == __name__}
