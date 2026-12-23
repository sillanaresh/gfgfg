"""Everything painted, chalked, pinned up or scuffed on by hand, in one 2048 picture with alpha.   bl studio/building/signs.py"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features
from scipy.ndimage import gaussian_filter, map_coordinates
import layers as LY, palette as C
F = {n.split('-')[0]: LY.ROOT + '/.context/dl/fonts/' + n for n in sorted(os.listdir(LY.ROOT + '/.context/dl/fonts'), reverse=True) if n.endswith('.ttf')}
F['KalamB'] = next(v for v in (LY.ROOT + '/.context/dl/fonts/' + n for n in os.listdir(LY.ROOT + '/.context/dl/fonts')) if 'YA9Qr' in v)
SS = 2; items = []; r = np.random.default_rng(1978)
def font(n, s): return ImageFont.truetype(F[n], int(s * SS), layout_engine=ImageFont.Layout.RAQM if features.check('raqm') else None)
class Card:
    def __init__(self, w, h, bg=None): self.w, self.h = w, h; self.im = Image.new('RGBA', (w * SS, h * SS), bg or (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def text(self, x, y, s, f, size, fill, anchor='mm', turn=0, space=0, shadow=None):
        fo = font(f, size)
        if space:
            tw = sum(fo.getlength(c) for c in s) + space * SS * (len(s) - 1); px = x * SS - (tw / 2 if anchor[0] == 'm' else 0)
            for c in s: self.d.text((px, y * SS), c, font=fo, fill=fill, anchor='l' + anchor[1]); px += fo.getlength(c) + space * SS
            return self
        lay = Image.new('RGBA', self.im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        if shadow: d.text((x * SS + shadow[0] * SS, y * SS + shadow[1] * SS), s, font=fo, fill=shadow[2], anchor=anchor)
        d.text((x * SS, y * SS), s, font=fo, fill=fill, anchor=anchor)
        if turn: lay = lay.rotate(turn, center=(x * SS, y * SS), resample=Image.BICUBIC)
        self.im.alpha_composite(lay); return self
    def rect(self, x0, y0, x1, y1, fill=None, line=None, width=1): self.d.rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], fill=fill, outline=line, width=int(width * SS)); return self
    def line(self, pts, fill, width): self.d.line([(a * SS, b * SS) for a, b in pts], fill=fill, width=int(width * SS), joint='curve'); return self
    def ring(self, x, y, rad, fill=None, line=None, width=1): self.d.ellipse([(x - rad) * SS, (y - rad) * SS, (x + rad) * SS, (y + rad) * SS], fill=fill, outline=line, width=int(width * SS)); return self
def cloud(h, w, s, seed): g = gaussian_filter(np.random.default_rng(seed).random((h, w)), s); return (g - g.min()) / (g.max() - g.min() + 1e-9)
def put(name, c, wob=1.2, rub=.35, fade=.12, soft=0):
    """Hand of the painter: edges wander, the brush runs dry, the sun and the duster take some off."""
    a = np.asarray(c.im, float) / 255; h, w = a.shape[:2]; k = len(items) * 13 + 5; dy, dx = (cloud(h, w, 9, k) - .5) * wob * SS * 4, (cloud(h, w, 9, k + 1) - .5) * wob * SS * 4; Y, X = np.mgrid[0:h, 0:w]
    a = np.stack([map_coordinates(a[..., i], [Y + dy, X + dx], order=1, mode='nearest') for i in range(4)], -1); n = cloud(h, w, 1.6, k + 2) * .6 + cloud(h, w, 14, k + 3) * .4; a[..., 3] *= 1 - rub * np.clip((n - .56) * 7, 0, 1); a[..., :3] = a[..., :3] * (1 - fade * cloud(h, w, 30, k + 4)[..., None])
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((c.w, c.h), Image.LANCZOS); items.append((name, im.filter(ImageFilter.GaussianBlur(soft)) if soft else im))

# floor numbers, a different day's work each time
NUM = [('G', 'Limelight', 250, '#2f7f79', '#c9a24c'), ('1', 'Federo', 270, '#5b2c1d', '#e8dcc0'), ('2', 'Limelight', 250, '#5d2f33', '#e9d9c2'), ('3', 'RozhaOne', 270, '#a8382f', '#e8dcc0'), ('4', 'Federo', 262, '#1f3524', '#d8c07a'), ('5', 'Limelight', 246, '#23405a', '#e8e2d0'), ('6', 'RozhaOne', 262, '#7a2f1e', '#f0dfb8'), ('T', 'Federo', 262, '#2c5564', '#ece9dc')]
MAR = ['तळमजला', 'पहिला', 'दुसरा', 'तिसरा', 'चौथा', 'पाचवा', 'सहावा', 'गच्ची']
for i, (n, f, s, col, sh) in enumerate(NUM): c = Card(230, 300); c.text(112 + i % 3 * 4, 128, n, f, s, col, turn=[0, 2, -1, 0, 3, -2, 1, 0][i], shadow=(7, 6, sh)); c.text(114, 268, MAR[i], 'YatraOne', 34, col, turn=[0, -2, 1, 2, 0, 0, -1, 0][i]); put(f'num{i}', c, 1.5, .4)
# boards beside the doors
def board(name, w, h, bg, edge, rows, **k):
    c = Card(w, h, bg); c.rect(5, 5, w - 6, h - 6, line=edge, width=2.5)
    for x, y, s, f, z, col in rows: c.text(x, y, s, f, z, col)
    put(name, c, .8, .10, .2); 
K, W_, GD = '#1d1a18', '#eee4cc', '#cfa24a'
board('name0w', 420, 190, '#12403c', GD, [(210, 60, 'Cafe Firoza', 'Playball', 66, '#ecd9a4'), (210, 116, 'IRANI RESTAURANT & STORES', 'Oswaldwght500', 23, W_), (210, 150, 'estd. 1937     no credit     no combing of hair', 'JosefinSanswght400600', 16, '#c9d6c8')])
board('name0e', 420, 160, '#6d1f33', GD, [(210, 58, 'BHOJWANI SAREES', 'Limelight', 40, '#f1d27c'), (210, 106, 'भोजवानी साड़ी सेंटर', 'YatraOne', 30, '#f3e6cf'), (210, 138, 'Fixed Price', 'JosefinSanswght400600', 15, '#e9c9b0')])
board('name1w', 300, 130, '#e9d9ae', '#a8382f', [(150, 44, 'S. Mistry', 'Playball', 46, '#a8382f'), (150, 82, 'CINEMA HOARDINGS', 'Oswaldwght500', 24, '#1f4f63'), (150, 108, 'banners  -  slides  -  heroes any size', 'JosefinSanswght400600', 14, K)])
board('name1e', 300, 140, '#f1efe6', '#3c4b52', [(150, 36, 'Dr. (Mrs.) S. Kulkarni', 'JosefinSanswght400600', 24, K), (150, 62, 'M.B.B.S., D.G.O.', 'JosefinSanswght400600', 15, K), (150, 90, 'डॉ. सौ. एस. कुलकर्णी', 'YatraOne', 22, '#9c2f28'), (150, 118, '9 to 12        5 to 8       Sunday closed', 'JosefinSanswght400600', 13, K)])
board('name2w', 260, 110, '#3a221b', GD, [(130, 38, "Miss P. D'Souza", 'Playball', 34, '#f0dca8'), (130, 72, 'PIANOFORTE & THEORY', 'JosefinSanswght400600', 16, '#f0dca8'), (130, 92, 'wipe your feet', 'JosefinSanswght400600', 12, '#d9c08c')])
c = Card(230, 150, '#efe6cd'); [c.text(115, y, s, 'CaveatBrush', z, '#2a2a4a', turn=-1) for y, s, z in ((36, 'NIGHT DUTY', 34), (72, 'Do not ring. Do not knock.', 21), (100, 'Milkman: leave 2.', 21), (128, 'Thank you', 18))]; put('name2e', c, .6, .05)
board('name3w', 280, 110, '#f3e3b4', '#a8382f', [(140, 40, 'K. V. RAO', 'JosefinSanswght400600', 34, '#7a2f1e'), (140, 80, 'కె. వి. రావు' if False else 'श्री के. वी. राव', 'YatraOne', 24, '#7a2f1e')])
board('name3e', 240, 90, '#cfc9b6', '#6b6a60', [(120, 34, 'FLAT VACANT', 'Oswaldwght500', 24, '#4b4a44'), (120, 64, 'keys with Secretary, 5th floor', 'SpecialElite', 12, '#4b4a44')])
board('name4w', 320, 150, '#1f3f5e', '#e9d9ae', [(160, 42, 'NATIONAL', 'Limelight', 36, '#f0d67a'), (160, 78, 'RADIO REPAIR', 'Oswaldwght500', 26, W_), (160, 104, 'valves tested free', 'Playball', 21, '#f0b07a'), (160, 130, 'रेडियो दुरुस्ती', 'YatraOne', 18, W_)])
c = Card(230, 130, '#7c1f1a'); [c.text(115, y, s, 'Oswaldwght500', z, '#f3e6cf') for y, s, z in ((34, 'DARK ROOM', 32), (70, 'IF THE LAMP IS LIT', 17), (92, 'KNOCK AND WAIT', 17), (114, 'J. Irani, photographer', 13))]; put('name4e', c, .4, .12)
board('name5w', 290, 100, '#b98f45', '#5d431d', [(145, 38, 'K. R. DARUWALLA', 'JosefinSanswght400600', 27, '#33230e'), (145, 70, 'Hon. Secretary', 'Playball', 23, '#33230e')])
c = Card(210, 150, '#cfe0e2'); [c.text(x, y, s, 'GochiHand', z, col, turn=t) for x, y, s, z, col, t in ((100, 36, "MEHER'S", 40, '#b3402f', 4), (112, 78, 'ROOM', 44, '#2f6f9a', -3), (104, 120, 'knock 3 times', 25, '#3b6b45', 2))]; put('name5e', c, .8, .1)
board('name6w', 270, 90, '#5b2f3f', GD, [(135, 46, 'Mrs. D. Pestonji', 'Playball', 34, '#f0dca8')]); board('name6e', 270, 90, '#e9e4d4', '#3c4b52', [(135, 34, 'Dr. S. Kulkarni', 'JosefinSanswght400600', 26, K), (135, 64, 'Night bell', 'JosefinSanswght400600', 15, '#9c2f28')])
c = Card(190, 80); c.text(95, 40, 'Liftman', 'CaveatBrush', 46, '#2c5564', turn=2); put('name7w', c, 1, .3)
# notices
c = Card(330, 210, '#efe7d0'); c.rect(6, 6, 323, 203, line='#8c2b22', width=4); [c.text(165, y, s, f, z, col) for y, s, f, z, col in ((44, 'PLEASE CLOSE', 'Oswaldwght500', 40, '#8c2b22'), (92, 'BOTH GATES', 'Oswaldwght500', 46, '#8c2b22'), (138, 'कृपया दोन्ही दरवाजे बंद करा', 'YatraOne', 23, K), (174, 'the lift cannot move until you do', 'JosefinSanswght400600', 15, K))]; put('gates', c, .4, .10, .2)
c = Card(250, 330, '#ece2c6'); c.rect(7, 7, 243, 323, line='#2f5f5b', width=3); c.text(125, 40, 'TELEPHONE', 'Limelight', 32, '#2f5f5b'); [(c.text(22, 84 + i * 30, a, 'SpecialElite', 15, K, 'lm'), c.text(228, 84 + i * 30, b, 'SpecialElite', 15, K, 'rm')) for i, (a, b) in enumerate((('Local, 3 minutes', '30 p'), ('Wrong number', '30 p'), ('Trunk, Poona', 'Rs 4'), ('Trunk, elsewhere', 'ask'), ('Doctor', 'free')))]; c.line([(20, 236), (230, 236)], '#2f5f5b', 1.5); [c.text(125, y, s, 'CaveatBrush', 20, '#8c2b22', turn=-1) for y, s in ((262, 'No credit since 1961.'), (290, 'You know why.'))]; put('rates', c, .3, .06, .2)
c = Card(280, 360, '#f0ead8'); c.text(140, 34, 'FIROZA COURT C.H.S. LTD.', 'SpecialElite', 16, K); c.text(140, 58, 'NOTICE', 'SpecialElite', 22, K); [c.text(20, 92 + i * 19, s, 'SpecialElite', 12.5, '#2a2622', 'lm') for i, s in enumerate(('Members are informed that from', 'Sunday 11th June the three lifts', 'will be worked by an automatic', 'controller (Eastern Lift Automation', 'Co.). Shri Appa Rao retires after', '41 years. Collection for a clock:', 'see Secretary.', '', 'It has been pointed out that he', 'does not need a clock.'))]; c.text(190, 312, 'K. R. Daruwalla', 'Playball', 21, '#23357a', turn=4); c.text(186, 336, 'Hon. Secretary', 'SpecialElite', 11, K); put('notice', c, .2, .02, .15)
c = Card(280, 200, '#e6ecd8'); [c.text(18, 28 + i * 22, s, 'SpecialElite', 13, '#2a2622', 'lm') for i, s in enumerate(('WATER  6.10 to 7.05 a.m. only.', 'Fill first, bathe after.', '', 'Whoever is keeping a goat on', 'the terrace is requested to', 'stop keeping a goat.'))]; c.text(210, 178, 'K. R. D.', 'Playball', 20, '#23357a'); put('water', c, .2, .02, .15)
c = Card(200, 300, '#f4efe2'); c.rect(0, 0, 200, 150, fill='#c9583a'); c.ring(100, 92, 48, fill='#f0c25a'); c.rect(0, 104, 200, 150, fill='#2f6f7a'); [c.line([(100, 92), (100 + 96 * math.cos(t), 92 + 96 * math.sin(t))], '#f0c25a', 3) for t in np.linspace(math.pi * 1.08, math.pi * 1.92, 9)]; c.text(100, 128, 'SUNRISE GLYCERINE SOAP', 'Oswaldwght500', 14, '#f4efe2'); c.text(100, 172, 'AUGUST 1974', 'Oswaldwght500', 21, '#8c2b22')
for i in range(31): c.text(24 + (i + 3) % 7 * 25.5, 200 + (i + 3) // 7 * 20, str(i + 1), 'Oswaldwght500', 12, '#8c2b22' if (i + 3) % 7 == 0 else K)
put('calendar', c, .2, .02, .22)
c = Card(160, 160, '#c22a20'); c.rect(6, 6, 153, 153, line=W_, width=3); c.text(80, 42, 'DANGER', 'Oswaldwght500', 32, W_); c.ring(80, 84, 20, fill=W_); [c.ring(80 + s * 8, 82, 5, fill='#c22a20') for s in (-1, 1)]; [c.line([(48, 108 + s * 8), (112, 108 - s * 8)], W_, 6) for s in (-1, 1)]; c.text(80, 138, '440 V   खतरा', 'YatraOne', 18, W_); put('danger', c, .3, .22)
c = Card(150, 40, '#a9853f'); c.text(75, 21, 'LETTERS', 'JosefinSanswght400600', 22, '#33230e'); put('letters', c, .1, .1)
for i, (n, col) in enumerate((('RANI', '#8c2b22'), ('MOTI', '#24584f'), ('BIJLI', '#a5561d'))): c = Card(230, 76, '#efe6cd'); c.rect(4, 4, 225, 71, line=col, width=3); c.text(115, 39, n, 'Limelight', 46, col); put(f'lift{i}', c, .4, .12, .15)
c = Card(900, 190); c.text(450, 98, 'FIROZA COURT', 'Federo', 132, '#2b6f69', space=9); put('inlay', c, .3, .16, .25)
c = Card(250, 90); c.text(120, 32, 'CLINIC', 'Oswaldwght500', 34, '#9c2f28'); c.line([(30, 66), (205, 66)], '#9c2f28', 6); c.line([(182, 50), (206, 66), (182, 82)], '#9c2f28', 6); put('clinic', c, 1, .3)
c = Card(330, 120); c.text(165, 40, 'NO SPITTING', 'Oswaldwght500', 40, '#2f3a3a'); c.text(165, 88, 'येथे थुंकू नये', 'YatraOne', 32, '#2f3a3a'); put('spit', c, .8, .4)
# the indicator board: three half-round dials
c = Card(600, 250, (0, 0, 0, 0))
for i, n in enumerate(('RANI', 'MOTI', 'BIJLI')):
    x, y, R = 100 + i * 200, 170, 86; c.d.pieslice([(x - R) * SS, (y - R) * SS, (x + R) * SS, (y + R) * SS], 180, 360, fill='#efe5cb'); c.d.arc([(x - R) * SS, (y - R) * SS, (x + R) * SS, (y + R) * SS], 180, 360, fill='#3a2a14', width=5)
    for j, L in enumerate('G123456T'): t = math.pi * (1 + (j + .5) / 8); c.text(x + 68 * math.cos(t), y + 68 * math.sin(t), L, 'JosefinSanswght400600', 21, '#8c2b22' if L in 'GT' else K); c.line([(x + 50 * math.cos(t), y + 50 * math.sin(t)), (x + 56 * math.cos(t), y + 56 * math.sin(t))], K, 1.6)
    c.text(x, 206, n, 'Limelight', 27, '#33230e')
put('dials', c, .05, .03, .1)
c = Card(480, 330, '#8a6b34')                                         # brass name slips on the letterboxes
NM = ['Cafe', 'Bhojwani', 'Mistry', 'Dr. Kulkarni', "D'Souza", 'Miss Lobo', 'Rao', 'VACANT', 'National R.', 'J. Irani', 'Daruwalla', 'M. Daruwalla', 'Pestonji', 'Dr. Kulkarni', 'Society', 'Appa Rao']
for i, n in enumerate(NM): x, y = i % 4 * 120, i // 4 * 82.5; c.rect(x + 8, y + 20, x + 112, y + 62, fill='#efe5cb', line='#4a3716', width=2); c.text(x + 60, y + 41, n, ['SpecialElite', 'Kalamwght400700', 'SpecialElite', 'CaveatBrush'][i * 7 % 4], [15, 17, 14, 18][i * 7 % 4], K, turn=[0, 1, -2, 0][i % 4])
put('slips', c, .1, .04)
# chalk and pencil
def chalk(w, h, strokes, col='#f2efe4', width=4):
    c = Card(w, h); [c.line(s, col, width) for s in strokes]; return c
c = chalk(200, 330, [[(60, 20), (62, 318)], [(98, 18), (99, 318)], [(138, 22), (136, 316)], [(58, 20), (98, 17)], [(98, 18), (140, 21)], [(30, 320), (172, 318)], [(61, 22), (64, 316)], [(137, 24), (139, 312)]]); c.text(100, 6, '', 'GochiHand', 10, W_); put('stumps', c, 1.5, .75, 0)
c = Card(260, 150); [c.text(x, y, s, 'GochiHand', z, '#f2efe4', turn=t) for x, y, s, z, t in ((90, 30, 'RAOS XI', 34, 3), (70, 72, '64 for 7', 32, -2), (130, 118, 'one tip one hand OUT', 25, 2))]; put('score', c, 1, .7, 0)
c = Card(240, 520)
for i, n in enumerate(('1', '2', '3', '4 5', '6', '7 8')): y = 450 - i * 82; wide = ' ' in n; x0, x1 = (30, 210) if wide else (75, 165); c.line([(x0, y), (x1, y - 2), (x1 + 2, y + 78), (x0 - 1, y + 80), (x0, y)], '#f2efe4', 5); wide and c.line([(120, y), (121, y + 79)], '#f2efe4', 5); [c.text(x, y + 40, q, 'GochiHand', 40, '#f2efe4') for x, q in zip((75, 165) if wide else (120,), n.split())]
put('hopscotch', c, 1.8, .85, 0)
c = Card(110, 400); c.line([(20, 8), (21, 392)], '#4a4640', 1.6); [(c.line([(12, y), (44, y - 1)], '#4a4640', 1.8), c.text(48, y, s, 'Kalamwght400700', 17, '#4a4640', 'lm', turn=2)) for y, s in ((360, '4 yrs'), (300, '5'), (236, '6'), (178, '7'), (120, '8 !'))]; put('heights', c, .6, .2, 0)
# rice-flour drawing at the Raos' door
c = Card(420, 420); q = lambda t, R: (210 + R * math.cos(t), 210 + R * math.sin(t))
for i in range(8): t = i * math.pi / 4; c.line([(lambda u: (210 + math.cos(t) * u[0] - math.sin(t) * u[1], 210 + math.sin(t) * u[0] + math.cos(t) * u[1]))((40 + 130 * s, 34 * math.sin(s * math.pi) * k)) for k in (1,) for s in np.linspace(0, 1, 16)], '#f6f1e2', 6); c.line([(lambda u: (210 + math.cos(t) * u[0] - math.sin(t) * u[1], 210 + math.sin(t) * u[0] + math.cos(t) * u[1]))((40 + 130 * s, -34 * math.sin(s * math.pi))) for s in np.linspace(0, 1, 16)], '#f6f1e2', 6); c.ring(*q(t + math.pi / 8, 128), 8, fill='#f6f1e2'); c.ring(*q(t, 92), 9, fill=['#c8452f', '#e0a63a'][i % 2])
c.ring(210, 210, 34, line='#f6f1e2', width=6); c.ring(210, 210, 12, fill='#e0a63a'); c.ring(210, 210, 188, line='#f6f1e2', width=5); put('rangoli', c, 1.5, .5, 0)
# damage: patches, cracks, stains, old bills
def blob(name, w, h, col, edge, seed, a=.9, tone=.16):
    y, x = np.mgrid[0:h, 0:w]; d = np.hypot((x - w / 2) / (w * .44), (y - h / 2) / (h * .44)) + (cloud(h, w, w / 9, seed) - .5) * .9; m = np.clip((1 - d) * 22, 0, 1); rim = np.exp(-((1 - d) / .045) ** 2); c3 = np.array([int(col[i:i + 2], 16) for i in (1, 3, 5)]) / 255 * (1 + (cloud(h, w, 2, seed + 1)[..., None] - .5) * tone * 2); im = np.concatenate([c3 * (1 - edge * rim[..., None]), (m * a)[..., None]], -1); items.append((name, Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8))))
blob('patchA', 260, 200, '#b9b0a0', .35, 1); blob('patchB', 200, 260, '#e9e2d2', .12, 2, .85, .06); blob('patchC', 150, 110, '#8f877a', .3, 3)
def ringstain(name, w, h, seed, col='#6d5a3a'):
    y, x = np.mgrid[0:h, 0:w]; d = np.hypot((x - w / 2) / (w * .42), (y - h / 2) / (h * .42)) + (cloud(h, w, w / 8, seed) - .5) * .8; m = np.clip(1.02 - d, 0, 1); al = np.exp(-((1 - d) / .05) ** 2) * .5 + np.exp(-((.72 - d) / .04) ** 2) * .28 + np.clip(m * 3, 0, 1) * .16; c3 = np.array([int(col[i:i + 2], 16) for i in (1, 3, 5)]) / 255; items.append((name, Image.fromarray((np.concatenate([np.broadcast_to(c3, (h, w, 3)), al[..., None]], -1) * 255).astype(np.uint8))))
ringstain('stainA', 320, 260, 11); ringstain('stainB', 230, 230, 12)
def crack(name, w, h, seed, n=3):
    q = np.random.default_rng(seed); c = Card(w, h)
    def go(x, y, t, L, wd):
        pts = [(x, y)]
        for _ in range(int(L / 7)): t += q.normal(0, .34); x += 7 * math.cos(t); y += 7 * math.sin(t); pts.append((x, y)); (q.random() < .07 and wd > .7) and go(x, y, t + q.choice([-1, 1]) * .8, L * .35, wd * .6)
        c.line(pts, '#3f3830', wd)
    go(w * .1, h * .1, .9, max(w, h) * 1.1, 1.5); put(name, c, .3, .2, 0)
crack('crackA', 240, 300, 5); crack('crackB', 300, 200, 9); crack('crackC', 200, 380, 14)
c = Card(260, 340, '#d9c8a0'); c.rect(0, 0, 260, 340, fill='#c8a03a'); c.ring(130, 130, 84, fill='#a8382f'); c.rect(60, 120, 200, 236, fill='#1f3f4e'); c.ring(130, 112, 46, fill='#d79a6b'); c.d.pieslice([84 * SS, 60 * SS, 176 * SS, 150 * SS], 180, 360, fill='#1c1512'); c.text(130, 262, 'DO RAASTE', 'RozhaOne', 44, '#7a1f1a'); c.text(130, 304, 'दो रास्ते नहीं' , 'YatraOne', 25, K); im = c; a = np.asarray(c.im.resize((260, 340)), float); n = cloud(340, 260, 26, 71) + .15 * cloud(340, 260, 3, 72); a[..., 3] *= np.clip((.80 - n) * 30, 0, 1); a[..., :3] = a[..., :3] * .8 + 38; items.append(('bill', Image.fromarray(a.clip(0, 255).astype(np.uint8))))
c = Card(330, 200, '#5d4a35'); [c.line([(x, 0), (x, 200)], '#6d573f', 2) for x in range(0, 330, 6)]; c.rect(14, 14, 315, 185, line='#3a2c1f', width=5); c.text(165, 100, 'WELCOME', 'Oswaldwght500', 50, '#2c2017'); put('mat', c, .8, .35, .3)

def pack(size=2048, pad=4, k0=.88):
    global items; items = [(n, im.resize((round(im.width * k0), round(im.height * k0)), Image.LANCZOS)) for n, im in items]
    out = Image.new('RGBA', (size, size)); x = y = row = 0; rects = {}
    for n, im in sorted(items, key=lambda e: -e[1].height):
        w, h = im.size
        if x + w + pad * 2 > size: x, y, row = 0, y + row, 0
        assert y + h + pad * 2 <= size, f'atlas full at {n}'
        out.paste(im, (x + pad, y + pad)); rects[n] = [(x + pad) / size, (y + pad) / size, (x + pad + w) / size, (y + pad + h) / size, w / h]; x += w + pad * 2; row = max(row, h + pad * 2)
    a = np.asarray(out, float); k = a[..., 3:] / 255; rgb = a[..., :3] * k; ww = k.copy(); fill = np.zeros_like(rgb); have = np.zeros_like(k)
    for s in (1.5, 4, 12): b = gaussian_filter(rgb, [s, s, 0]); m = gaussian_filter(ww, [s, s, 0]); new = (have < .5) & (m > 1e-3); fill = np.where(new, b / np.maximum(m, 1e-6), fill); have = np.where(new, 1, have)
    a[..., :3] = np.where(k > .02, a[..., :3], fill); Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').save(LY.ROOT + '/assets/building/signs.webp', quality=82, alpha_quality=80, method=6, exact=True); out.save(LY.ROOT + '/.context/work/building/signs.png'); json.dump(rects, open(LY.ROOT + '/.context/work/building/signs.json', 'w')); print(len(items), 'signs, used', round((y + row) / size, 2), os.path.getsize(LY.ROOT + '/assets/building/signs.webp') // 1024, 'KB raqm', features.check('raqm'))
pack()
