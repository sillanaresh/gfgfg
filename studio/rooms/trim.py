"""The two shared sheets of the rooms. trim: bands of wood, metal and cloth. art: everything painted, printed or photographed.
  python studio/rooms/trim.py   -> .context/work/rooms/{trim,art}.json and tex/*.png"""
import json, math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageEnhance
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WORK = ROOT + '/.context/work/rooms'; DL = ROOT + '/.context/dl/pht_'; os.makedirs(WORK + '/tex', exist_ok=True)
R = random.Random(4); N = np.random.default_rng(4)

# ---------------------------------------------------------------- trim: 1024 wide, 320 pixels to the metre
W, H, PX = 1024, 2048, 320
def pic(name, kind): p = f'{DL}{name}/{kind}.jpg'; return Image.open(p).convert('RGB') if os.path.exists(p) else None
def strip(name, h, kind, zoom=1.0, turn=False):
    im = pic(name, kind)
    if im is None: return None
    if turn: im = im.rotate(90)
    im = im.resize((int(W / zoom), int(W / zoom)), Image.LANCZOS); out = Image.new('RGB', (W, h))
    for x in range(0, W, im.width):
        for y in range(0, h, im.height): out.paste(im, (x, y))
    return out
def plain(im, mean, keep=0.0, con=1.0):
    a = np.asarray(im, float) / 255; g = a @ [.3, .59, .11]; g = mean + (g - g.mean()) * con; g = np.repeat(g[..., None], 3, 2); return Image.fromarray((np.clip(g * (1 - keep) + a * keep, 0, 1) * 255).astype(np.uint8))
# name: (photo, pixels high, mean when it is to be tinted, contrast, roughness, metal, zoom, turned)
BANDS = dict(teak=('teak_veneer', 160, None, 1, .46, 0, 1, 0), walnut=('walnut_veneer', 128, None, 1, .5, 0, 1, 0), pale=('plywood', 128, None, 1, .72, 0, 1, 0), planks=('worn_planks', 128, None, 1, .82, 0, 1, 0), painted=('distressed_painted_planks', 128, .80, .45, .55, 0, 1, 0),
    steel=('metal_plate_02', 96, .72, .5, .34, 1, 1, 0), brass=('metal_plate_02', 64, .80, .45, .3, 1, 1.5, 0), metal=('blue_metal_plate', 96, .82, .4, .48, 0, 1, 0), rust=('rusty_painted_metal', 96, None, 1, .82, 0, 1, 0),
    linen=('rough_linen', 128, .84, .7, .95, 0, 2, 0), velvet=('velour_velvet', 96, .78, .6, .9, 0, 2, 0), jacquard=('floral_jacquard', 128, .74, 1.1, .8, 0, 1.6, 0), gingham=('gingham_check', 96, .78, 1.0, .92, 0, 2, 0), silk=('crepe_satin', 96, .82, .7, .42, 0, 2, 0),
    carpet=('dirty_carpet', 96, .74, .9, .97, 0, 1, 0), leather=('brown_leather', 96, .74, .8, .45, 0, 1.5, 0), paper=(None, 64, .92, 1, .9, 0, 1, 0), gloss=(None, 64, .94, 1, .16, 0, 1, 0), marble=('marble_01', 96, None, 1, .2, 0, 1, 0), wicker=('hessian_230', 64, .7, 1.2, .9, 0, 2, 0))
def trim():
    col, orm, nor = Image.new('RGB', (W, H)), Image.new('RGB', (W, H), (255, 200, 0)), Image.new('RGB', (W, H), (128, 128, 255)); y = 0; out = {}
    for k, (ph, h, mean, con, rough, metal, zoom, turn) in BANDS.items():
        c = strip(ph, h, 'diff', zoom, turn) if ph else None
        if c is None: a = np.clip(mean + N.normal(0, .012, (h, W, 1)) + 0, 0, 1); c = Image.fromarray((np.repeat(a, 3, 2) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7))
        elif mean: c = plain(c, mean, con=con)
        r = strip(ph, h, 'rough', zoom, turn) if ph else None; r = np.asarray(r.convert('L'), float) / 255 if r else np.full((h, W), .5); r = np.clip(rough + (r - r.mean()) * .7, .04, 1)
        o = np.stack([np.full((h, W), 1.), r, np.full((h, W), float(metal))], 2); n = strip(ph, h, 'nor', zoom, turn) if ph else None
        col.paste(c, (0, y)); orm.paste(Image.fromarray((o * 255).astype(np.uint8)), (0, y))
        if n: nor.paste(n, (0, y))
        out[k] = dict(v0=(y + 3) / H, v1=(y + h - 3) / H, w=W / PX, h=(h - 6) / PX); y += h
    print('trim used', y, 'of', H); assert y <= H
    col.save(WORK + '/tex/trim_col.png'); orm.resize((512, 1024), Image.LANCZOS).save(WORK + '/tex/trim_orm.png'); nor.resize((512, 1024), Image.LANCZOS).save(WORK + '/tex/trim_nor.png'); json.dump(out, open(WORK + '/trim.json', 'w'))

# ---------------------------------------------------------------- art: one page, 2048 x 2048
def font(n, s):
    try: return ImageFont.truetype(f'{ROOT}/assets/fonts/{n}.woff2', s)
    except OSError: return ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia.ttf', s)
INK = '#2a211c'; A = {}
def art(w, h):
    def deco(fn): A[fn.__name__] = (fn, w, h); return fn
    return deco
def sheet(w, h, c): im = Image.new('RGB', (w, h), c); return im, ImageDraw.Draw(im)
def text(d, x, y, s, f, size, fill, anchor='mm', w=None):
    ft = font(f, size)
    while w and d.textlength(s, font=ft) > w: size -= 1; ft = font(f, size)
    d.text((x, y), s, font=ft, fill=fill, anchor=anchor)
def age(im, k=.12):
    a = np.asarray(im, float) / 255; h, w = a.shape[:2]; n = np.asarray(Image.fromarray((N.random((max(2, h // 40), max(2, w // 40))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; v = 1 - k * (np.maximum(abs(x), abs(y)) ** 6) - k * .8 * n; a = a * v[..., None]; a[..., 2] *= 1 - k * .5; return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def face(who, box=(.12, .1, .88, .9)): im = Image.open(f'{ROOT}/.context/shots/core/po-{who}.png').convert('RGB'); w, h = im.size; return im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
def bw(im, tone=('#1b1512', '#8b7a66', '#f0e6d2')): g = ImageOps.autocontrast(ImageOps.grayscale(im), 2); return ImageOps.colorize(g, *[tone[0], tone[2]], mid=tone[1])
@art(8, 8)
def blank(): return Image.new('RGB', (8, 8), '#e8dfca')
@art(300, 440)
def rules():
    im, d = sheet(300, 440, '#1f3a33'); d.rectangle((7, 7, 292, 432), outline='#d9b25f', width=2); text(d, 150, 30, 'CAFE FIROZA', 'yatra', 31, '#e9cf8e')
    for i, s in enumerate(['Chai first. Politics after.', 'One chai, one hour.', 'Do not wake the cashier.', 'The cat works here.', 'Table four is reserved.', 'Table four is always reserved.', 'Combs stay in pockets.', 'Feet stay on the floor.', 'The clock is correct.', 'The telephone is not.', 'Raspberry is not a medicine.', 'Credit is available tomorrow.', 'Umbrellas drip outside.', 'Count your change here.', 'Do not argue with the menu.', 'Come again.']): text(d, 26, 66 + i * 22.5, s, 'laila', 17, '#f1ead7', 'lm')
    return im
@art(420, 96)
def menu():
    im, d = sheet(420, 96, '#efe3c4'); d.rectangle((4, 4, 415, 91), outline='#8c3b2a', width=3); text(d, 210, 30, 'BUN MASKA  -  BRUN  -  KHARI', 'jost', 25, '#8c3b2a'); text(d, 210, 65, 'IRANI CHAI 30p    RASPBERRY 75p', 'jost', 22, INK); return im
@art(420, 90)
def bhojwani(): im, d = sheet(420, 90, '#7b1f33'); d.rectangle((5, 5, 414, 84), outline='#e3b95e', width=2); text(d, 210, 34, 'BHOJWANI SAREES', 'yatra', 40, '#f2d58d'); text(d, 210, 68, 'Banaras  Kanchipuram  Paithan', 'laila', 18, '#f3e6c8'); return im
@art(640, 512)
def hoarding():
    a = face('officer', (.13, .16, .74, .80)).resize((330, 380), Image.LANCZOS); b = face('collegegirl', (.10, .16, .72, .80)).resize((330, 380), Image.LANCZOS); im, d = sheet(640, 512, '#d8421f')
    for i in range(24): t = i / 24; d.polygon([(320, 520), (320 + 900 * math.cos(t * 6.3), 520 - 900 * math.sin(t * 6.3)), (320 + 900 * math.cos(t * 6.3 + .13), 520 - 900 * math.sin(t * 6.3 + .13))], fill='#f0a02a')
    def hot(f, lo, mid, hi): g = ImageOps.autocontrast(ImageOps.grayscale(f), 3); g = ImageOps.posterize(g.filter(ImageFilter.ModeFilter(9)), 3).filter(ImageFilter.ModeFilter(7)); return ImageOps.colorize(g, lo, hi, mid)
    def oval(sz, c): m = Image.new('L', sz, 0); ImageDraw.Draw(m).ellipse((c[0], c[1], c[2], c[3]), fill=255); return m.filter(ImageFilter.GaussianBlur(5))
    im.paste(hot(a, '#1d1030', '#c2452a', '#ffe28a'), (0, 60), oval((330, 380), (28, 4, 300, 372))); g = hot(b, '#20143a', '#d9577a', '#ffe9b8'); line = ImageOps.colorize(ImageOps.invert(ImageOps.grayscale(b).filter(ImageFilter.FIND_EDGES)), '#4a3a30', '#e7dcc6'); half = g.copy(); half.paste(line, (0, 0), Image.linear_gradient('L').rotate(90).resize((330, 380)).point(lambda v: 255 if v > 150 else 0)); im.paste(half, (300, 30), oval((330, 380), (30, 4, 306, 372)))
    d = ImageDraw.Draw(im)
    for x in range(560, 640, 20): d.line((x, 0, x, 512), fill='#e7dcc6', width=1)
    text(d, 322, 462, 'TOOFAN MAIL', 'yatra', 74, '#3a0d12'); text(d, 318, 457, 'TOOFAN MAIL', 'yatra', 74, '#ffe46b')
    a = np.asarray(im, float); a += N.normal(0, 7, a.shape); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
@art(150, 230)
def eyechart():
    im, d = sheet(150, 230, '#f4f0e2')
    for i, (s, z) in enumerate([('E', 58), ('F P', 40), ('T O Z', 29), ('L P E D', 22), ('P E C F D', 16), ('E D F C Z P', 12)]): text(d, 75, [34, 82, 120, 152, 178, 198][i], s, 'jost', z, '#17130f')
    return im
@art(170, 240)
def anatomy():
    im, d = sheet(170, 240, '#efe5cb'); d.ellipse((66, 16, 104, 62), fill='#c98d6b', outline=INK); d.polygon([(52, 70), (118, 70), (112, 150), (58, 150)], fill='#c0715a', outline=INK); [d.arc((60, 76 + i * 9, 110, 92 + i * 9), 190, 350, fill='#f3e3cf', width=2) for i in range(6)]; d.ellipse((78, 86, 98, 108), fill='#8e1f22'); [d.line((x, 150, x + dx, 228), fill='#c98d6b', width=15) for x, dx in ((70, -6), (100, 6))]; [d.line((x, 74, x + dx, 150), fill='#c98d6b', width=9) for x, dx in ((52, -20), (118, 20))]; text(d, 85, 8, 'THE HUMAN BODY', 'jost', 12, INK); return im
@art(150, 200)
def music():
    im, d = sheet(150, 200, '#f3ecd8')
    for r in range(7):
        y = 18 + r * 26; [d.line((10, y + i * 3.4, 140, y + i * 3.4), fill='#6b6257') for i in range(5)]
        for i in range(11): x = 20 + i * 11; q = y + R.randint(-1, 13); d.ellipse((x - 2.6, q - 2, x + 2.6, q + 2), fill=INK); d.line((x + 2.4, q, x + 2.4, q - 11), fill=INK)
    return im
@art(512, 64)
def keys():
    im, d = sheet(512, 64, '#f2ead6')
    for i in range(52): x = i * 512 / 52; d.line((x, 0, x, 64), fill='#8b7f6c')
    for i in range(52):
        if i % 7 not in (2, 6): x = (i + 1) * 512 / 52; d.rectangle((x - 3, 0, x + 3, 40), fill='#15110f')
    return im
@art(256, 40)
def dial(): im, d = sheet(256, 40, '#f0d79a'); [d.line((8 + i * 6, 4, 8 + i * 6, 12 if i % 5 else 20), fill='#5b2a1c') for i in range(41)]; text(d, 128, 29, 'DELHI  COLOMBO  LONDON  MOSCOW', 'jost', 13, '#5b2a1c'); d.line((150, 2, 150, 38), fill='#d8301c', width=2); return im
def _clock(style, t):
    c = dict(a=('#f4ecd8', INK), b=('#2c2a28', '#e8dcc0'), c=('#dfe8dc', '#23413a'), d=('#f1d9a8', '#5a2316'))[style]; im, d = sheet(128, 128, c[0]); d.ellipse((3, 3, 124, 124), outline=c[1], width=2)
    for i in range(12): a = i * math.pi / 6; text(d, 64 + 48 * math.sin(a), 64 - 48 * math.cos(a), ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i] if style in 'ad' else str(i or 12), 'laila', 13, c[1])
    for a, l, w in (((t % 12) / 12, 27, 5), (t % 1, 42, 3)): d.line((64, 64, 64 + l * math.sin(a * 2 * math.pi), 64 - l * math.cos(a * 2 * math.pi)), fill=c[1], width=w)
    return im
for _k, _t in (('a', 5.86), ('b', 5.85), ('c', 5.87), ('d', 5.86)): A['clock_' + _k] = ((lambda k=_k, t=_t: _clock(k, t)), 128, 128)
for _i, _w in enumerate(['kittu', 'bride', 'daruwalla', 'pestonji', 'nurse', 'aunty', 'guestm', 'student', 'meher', 'revathi']):
    A['photo%d' % _i] = ((lambda w=_w: ImageOps.expand(ImageOps.fit(bw(face(w)), (96, 124)), 6, '#efe7d3')), 108, 136)
@art(150, 200)
def wedding(): return age(ImageOps.fit(bw(face('revathi', (.05, .1, .95, .95))), (150, 200)), .25)
@art(150, 200)
def grandmother(): return age(ImageOps.fit(bw(face('aunty', (.05, .1, .95, .95)), ('#2a1a12', '#93765a', '#ecd8b6')), (150, 200)), .4)
@art(210, 300)
def poster1():
    im, d = sheet(210, 300, '#16515a'); d.ellipse((30, 20, 180, 170), fill='#f0b93a'); im.paste(ImageOps.colorize(ImageOps.posterize(ImageOps.autocontrast(ImageOps.grayscale(face('guestm', (.16, .14, .86, .82)))), 2).resize((150, 180)), '#1c0f1f', '#ffd98a', '#c03a2b'), (30, 36)); d = ImageDraw.Draw(im); text(d, 105, 244, 'AAKHRI', 'yatra', 46, '#ffe07a', w=190); text(d, 105, 280, 'MANZIL', 'yatra', 32, '#f6efe0'); return age(im, .2)
@art(210, 300)
def poster2():
    im, d = sheet(210, 300, '#e7dcc0'); [d.rectangle((0, y, 210, y + 9), fill='#2f9c95') for y in range(150, 215, 17)]; d.polygon([(20, 150), (105, 60), (190, 150)], fill='#c9482d'); d.ellipse((130, 24, 180, 74), fill='#f0a02a'); text(d, 105, 238, 'SEE GOA', 'rozha', 40, '#8c2a1e', w=190); text(d, 105, 276, 'by steamer, daily', 'laila', 18, INK); return age(im, .25)
@art(160, 210)
def calendar():
    im, d = sheet(160, 210, '#f3ead5'); d.rectangle((8, 8, 152, 104), fill='#d9603a'); d.ellipse((50, 22, 110, 82), fill='#f3bd46'); [d.ellipse((80 + 38 * math.cos(a) - 9, 52 + 38 * math.sin(a) - 9, 80 + 38 * math.cos(a) + 9, 52 + 38 * math.sin(a) + 9), fill='#e98a97') for a in np.arange(0, 6.2, .785)]; text(d, 80, 118, 'JUNE 1978', 'jost', 16, '#8c2a1e')
    for i in range(30): text(d, 20 + ((i + 4) % 7) * 20, 136 + (i + 4) // 7 * 15, str(i + 1), 'jost', 11, '#b3261a' if (i + 4) % 7 == 0 else INK)
    return im
@art(200, 140)
def worldmap():
    im, d = sheet(200, 140, '#8fb8bd')
    for x, y, r, k in ((45, 42, 26, 1.3), (60, 92, 16, .8), (102, 45, 14, 1.2), (106, 82, 20, .9), (145, 42, 32, 1.4), (150, 66, 13, .8), (168, 104, 12, 1.4)): d.ellipse((x - r * k, y - r, x + r * k, y + r), fill=R.choice(['#d9b66a', '#c98d5e', '#b7a35c', '#cf9f8f']))
    return age(im, .2)
@art(150, 110)
def crayon():
    im, d = sheet(150, 110, '#f4efe0'); d.rectangle((52, 30, 98, 96), outline='#c0392b', width=3); [d.rectangle((58 + (i % 3) * 13, 36 + i // 3 * 14, 66 + (i % 3) * 13, 45 + i // 3 * 14), outline='#2f6fae', width=2) for i in range(12)]; d.ellipse((112, 10, 136, 34), fill='#f2b52c'); d.line((10, 98, 142, 96), fill='#3f8a4a', width=4); d.ellipse((20, 62, 32, 74), outline=INK, width=2); d.line((26, 74, 26, 92), fill=INK, width=2); return im
@art(512, 128)
def spines():
    im, d = sheet(512, 128, '#241a14'); x = 0
    while x < 512:
        w = R.randint(9, 21); h = R.randint(92, 126); c = R.choice(['#7b2d20', '#23413a', '#1f3350', '#8b6a34', '#5c4630', '#a9977a', '#45233a', '#c9b98f', '#6d6a5c']); d.rectangle((x, 128 - h, x + w - 2, 128), fill=c); d.line((x + 2, 128 - h + 14, x + w - 4, 128 - h + 14), fill='#d9b25f', width=2); d.line((x + w / 2 - 1, 128 - h + 30, x + w / 2 - 1, 100), fill='#d9c69a', width=2); x += w
    return im
@art(512, 128)
def bolts():
    im, d = sheet(512, 128, '#2a1b16'); x = 0
    while x < 512:
        w = R.randint(17, 30); c = R.choice(['#c2185b', '#e08a1e', '#7b1f33', '#157a6e', '#f1c232', '#4a2a7b', '#d8421f', '#efe3c4', '#1f5c9c', '#9c2743', '#6b8e23']); d.rounded_rectangle((x, 6, x + w - 2, 126), 5, fill=c); q = Image.new('RGB', (w, 128)); d.rectangle((x, 104, x + w - 2, 112), fill='#e3b95e'); d.line((x + 4, 8, x + 4, 124), fill='#ffffff', width=1); [d.point((x + w / 2, y), fill='#f2d58d') for y in range(12, 100, 6)]; x += w
    return im.filter(ImageFilter.GaussianBlur(.6))
@art(200, 120)
def notice(): im, d = sheet(200, 120, '#f3ead5'); text(d, 100, 24, 'FIROZA COURT', 'yatra', 24, '#8c2a1e'); [d.line((16, 46 + i * 13, 184 - (i % 3) * 22, 46 + i * 13), fill='#6b6257', width=2) for i in range(5)]; return im
@art(120, 150)
def certificate(): im, d = sheet(120, 150, '#f0e4c2'); d.rectangle((6, 6, 113, 143), outline='#8b6a34', width=3); text(d, 60, 30, 'M.B.B.S.', 'rozha', 19, INK); text(d, 60, 52, 'Grant Medical College', 'laila', 9, INK); [d.line((20, 72 + i * 11, 100, 72 + i * 11), fill='#8a7f70') for i in range(4)]; d.ellipse((78, 112, 104, 138), fill='#a8382f'); return im
@art(160, 200)
def garland():
    im, d = sheet(160, 200, '#33211a')
    for i in range(1500): a, b = R.random(), R.random(); d.ellipse((a * 160 - 5, b * 200 - 5, a * 160 + 5, b * 200 + 5), fill=R.choice(['#f0a02a', '#e87d1a', '#f6c445', '#d9601a', '#fff1d0']))
    return im
def pages():
    S, pad = 2048, 4; order = sorted(A, key=lambda k: -A[k][2]); page = Image.new('RGB', (S, S // 2), '#8a7f70'); x = y = row = 0; out = {}
    for k in order:
        fn, w, h = A[k]
        if x + w + pad > S: x = 0; y += row + pad; row = 0
        im = fn(); assert im.size == (w, h), (k, im.size); im = im if k in ('blank',) else age(im, .06); big = im.resize((w + 4, h + 4)); page.paste(big, (x, y)); page.paste(im, (x + 2, y + 2)); out[k] = [0, x + 2, y + 2, w, h]; x += w + pad + 4; row = max(row, h + 4)
    print('art used', y + row, 'of', S // 2); assert y + row <= S // 2; page.save(WORK + '/tex/art1_col.png'); json.dump(dict(pages=[[S, S // 2]], pics=out), open(WORK + '/art.json', 'w'))
if __name__ == '__main__': trim(); pages()
