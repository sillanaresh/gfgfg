"""Who has which face and which body. Only sculpting here; clothes, hair and paint are in the other files."""
from people.sculpt import Sculpt, face, wrinkles, body

def kittu():
    s = Sculpt(.50)
    face(s, skull=(.965, .99, 1.0), long=-1, brow=.2, browlow=.4, eye=1.08, open=-2.7, tilt=1.2, apart=.7, deep=.4, hood=.5, nose=.4, nosew=1.8, tipw=1.8, nosefwd=-.4, nostril=.6, bridge=.2, hump=-1.4, bone=1.0, hollow=.2, cheek=1.6, jaw=-3.5, chin=(-.2, -1.0), chinw=-1.6,
         mouthw=-.6, lipup=2.4, liplow=2.4, mouthfwd=1.8, corner=.5, ear=1.15, earout=9, lobe=.5, neck=.86, philtrum=.7, shut=.7)
    wrinkles(s, under=.22)
    s.move((-.0305, -.133, 1.573), (.026, .03, .012), (0, 0, 1.0), sym=False).move((0, -.158, 1.528), (.016, .03, .02), (.8, 0, 0), sym=False)       # one brow up, nose a little bent
    s.asym(11, .9)
    return body(s, legs=1.03, arms=1.03, shoulders=-13, drop=13, thin=6.0, hand=1.09, head=1.11, limb=.93, neckl=1.08, foot=1.06, tall=.965)

def apparao():
    s = Sculpt(-.08)
    face(s, skull=(1.01, 1.02, 1.0), long=8, brow=3.2, browlow=2.2, temple=4.5, eye=1.02, open=-.6, tilt=-1.4, deep=3.0, hood=3.4, bag=2.0, nose=6.5, nosefwd=5.0, hump=3.2, bridge=1.2, nosew=4.2, tipw=2.4, tipdrop=3.2, nostril=1.0, bone=2.8, hollow=5.0, cheek=-1.0,
         jaw=1.5, chin=(2.5, 2.5), chinw=2.5, jowl=4.0, mouthw=1.5, lipup=-1.2, liplow=.6, corner=-2.0, ear=1.27, earout=6, lobe=6, neck=.94, wattle=7, philtrum=.4)
    wrinkles(s, brow=1.25, frown=1.0, crow=1.15, fold=1.7, mouth=.7, under=1.2, neck=1.2)
    s.asym(4, 1.8)
    return body(s, legs=.98, arms=1.02, shoulders=-4, belly=26, thin=3.0, hand=1.13, head=1.11, limb=.96, foot=1.08, tall=.955)

PEOPLE = {k: v for k, v in globals().items() if callable(v) and v.__module__ == __name__}
