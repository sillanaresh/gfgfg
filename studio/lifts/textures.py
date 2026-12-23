"""Surfaces for the lifts: ages the sign sheet and makes the small set of tiling textures. Run: .context/bin/bl studio/lifts/textures.py"""
import os, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = ROOT + '/.context/dl/'; OUT = ROOT + '/assets/lifts/tex/'; os.makedirs(OUT, exist_ok=True)
rs = np.random.RandomState(1978)
def load(p, n): return np.asarray(Image.open(D + p).convert('RGB').resize((n, n), Image.LANCZOS)).astype(np.float32) / 255
def save(a, name, q=82, mode='RGB'): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), mode).save(OUT + name + '.webp', quality=q, method=6); print(name, os.path.getsize(OUT + name + '.webp') // 1024, 'KB')
def lum(a): return a @ np.array([.3, .59, .11], np.float32)
def noise(w, h, cell, oct=4):
    """Tiling fractal noise, 0..1."""
    out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(oct):
        gx, gy = max(1, round(w / cell)), max(1, round(h / cell)); g = rs.rand(gy, gx).astype(np.float32)
        x = np.arange(w) * gx / w; y = np.arange(h) * gy / h; x0, y0 = x.astype(int), y.astype(int); fx, fy = x - x0, y - y0; fx = fx * fx * (3 - 2 * fx); fy = (fy * fy * (3 - 2 * fy))[:, None]
        a = g[np.ix_(y0 % gy, x0 % gx)]; b = g[np.ix_(y0 % gy, (x0 + 1) % gx)]; c = g[np.ix_((y0 + 1) % gy, x0 % gx)]; d = g[np.ix_((y0 + 1) % gy, (x0 + 1) % gx)]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy); tot += amp; amp *= .55; cell /= 2
    return out / tot
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, k): k = k[..., None] if k.ndim == 2 else k; return a * (1 - k) + b * k
def col(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def scratches(n, count, lo, hi, width=1, angle=None):
    im = Image.new('L', (n * 2, n * 2), 0); d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = rs.rand(2) * n * 2; a = rs.rand() * 3.14 if angle is None else angle + rs.randn() * .05; l = lo + rs.rand() * (hi - lo); b = a + rs.randn() * .1
        p = [(x, y), (x + np.cos(a) * l, y + np.sin(a) * l), (x + np.cos(a) * l + np.cos(b) * l, y + np.sin(a) * l + np.sin(b) * l)]
        for ox in (-2 * n, 0, 2 * n):
            for oy in (-2 * n, 0, 2 * n): d.line([(u + ox, v + oy) for u, v in p], fill=int(60 + rs.rand() * 195), width=width)
    return np.asarray(im.resize((n, n), Image.LANCZOS)).astype(np.float32) / 255

# ---- the sign sheet, forty years later
S = np.asarray(Image.open(ROOT + '/.context/shots/lifts/signs-sheet.png').convert('RGB')).astype(np.float32) / 255; R = json.load(open(ROOT + '/.context/work/lifts/signs.json')); json.dump(R, open(ROOT + '/studio/lifts/signs.json', 'w'))
H, W = S.shape[:2]; big, mid, fine = noise(W, H, 170, 5), noise(W, H, 46, 4), noise(W, H, 9, 3)
AGE = dict(gates=1.0, smoke=.8, capMoti=.55, dial=.25, lean=.7, capBijli=.4, panelBijli=.2, licence=.0, umbrella=0, carrom=0, lotus=.2, scratch=0)
for name, (x, y, w, h) in R.items():
    sl = np.s_[y:y + h, x:x + w]; p = S[sl].copy(); yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)).astype(np.float32); b, m, f = big[sl], mid[sl], fine[sl]
    if name in ('bell', 'panelRani', 'capRani', 'maker'):
        tar = step(.42, .8, b * .6 + m * .4 + .25 * np.exp(-e / 14)); p = p * (1 - .45 * tar[..., None]) * (.92 + .16 * f[..., None]) + np.array([0, .012, .008]) * tar[..., None]
    elif name == 'panelMoti': p *= (.86 + .2 * b)[..., None]
    else:
        a = AGE.get(name, .3); chip = step(.60, .66, m * .55 + f * .25 + .36 * np.exp(-e / 16) + (a - 1) * .16) * (a > .15)
        for sx, sy in ((18, 18), (w - 18, 18), (18, h - 18), (w - 18, h - 18)):          # rust blooms round the screws
            if a > .35: q = np.hypot(xx - sx, (yy - sy) * np.where(yy > sy, .45, 1)); p = mix(p, p * col('#8a4a22') * 1.3, .75 * np.exp(-q / 11)); p = mix(p, np.ones(3) * .55, step(7, 5.5, np.hypot(xx - sx, yy - sy))); p = mix(p, np.ones(3) * .1, step(2, 1, np.abs((xx - sx) * .7 + (yy - sy) * .7)) * step(6, 5, np.hypot(xx - sx, yy - sy)))
        rim = step(.0, 1, np.clip(np.asarray(Image.fromarray((chip * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255 * 1.4, 0, 1))
        p = mix(p, p * col('#a06a44') * 1.15, rim * .8); p = mix(p, col('#2c1f1a') * (.7 + .7 * f[..., None]), chip)
        p *= (1 - (.10 + .22 * a) * step(.45, .85, b))[..., None]; p = mix(p, p * col('#cbb68a'), np.full((h, w), .16 + .1 * a, np.float32)); p *= (1 - .18 * np.exp(-e / 7))[..., None]
    S[sl] = p
save(S, 'signs', 84)

# ---- floor numbers, painted on concrete by hand with a stencil and not much patience
im = Image.new('L', (1024, 160), 0); d = ImageDraw.Draw(im); ft = ImageFont.truetype(D + 'fonts_rooms/AlfaSlabOne-Regular.ttf', 118)
for i, c in enumerate('G123456T'):
    g = Image.new('L', (128, 160), 0); q = ImageDraw.Draw(g); bx = q.textbbox((0, 0), c, font=ft); q.text(((128 - bx[2] - bx[0]) / 2, (150 - bx[3] - bx[1]) / 2), c, font=ft, fill=255); q.rectangle([61, 0, 66, 160], fill=0) if c not in '1T' else q.rectangle([0, 74, 128, 79], fill=0)
    if i in (2, 5): k = q.getfont() if False else None; [q.line([(40 + 23 * t, 118), (40 + 23 * t + rs.randint(-2, 3), 134 + rs.randint(0, 20))], fill=210, width=3) for t in range(1 + i % 2)]
    im.paste(g.rotate(rs.randn() * 2.2, resample=Image.BICUBIC), (i * 128, 0))
a = np.asarray(im.filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255; n1, n2 = noise(1024, 160, 34, 4), noise(1024, 160, 5, 2); a = step(.3, .6, a) * step(.24, .42, n1 * .6 + n2 * .4) * (.72 + .28 * n1)
save(np.repeat(a[..., None], 3, 2), 'numbers', 80)

# ---- tiles
t = load('pht_teak_veneer/diff.jpg', 1024).transpose(1, 0, 2); L = lum(t); L = (L - L.mean()) / L.std(); n = noise(1024, 1024, 260, 4)      # grain runs upright
teak = mix(col('#8a5230')[None, None] * np.ones_like(t), col('#4a2714')[None, None] * np.ones_like(t), step(-1.6, 1.4, -L)); teak *= (.86 + .3 * n)[..., None]; pores = scratches(1024, 2600, 6, 22, 1, 1.5708); teak *= (1 - .3 * pores)[..., None]
save(teak, 'teak', 80)
def normal(hgt, k):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * k; dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * k; z = np.ones_like(dx); l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, dy / l, z / l], -1) * .5 + .5
save(normal(-pores * .6 + L * .06, 1.6)[::2, ::2], 'teak_n', 80)
# One sheet of handling for every metal and enamel: red = scratches, green = roughness, blue = dirt in the low places.
f = 512; n1, n2, n3 = noise(f, f, 128, 5), noise(f, f, 30, 4), noise(f, f, 6, 2); s1, s2 = scratches(f, 260, 10, 70), scratches(f, 1500, 3, 14)
prints = np.zeros((f, f), np.float32)
for _ in range(46):
    cx, cy = rs.rand(2) * f; yy, xx = np.mgrid[0:f, 0:f]; dx = (xx - cx + f / 2) % f - f / 2; dy = (yy - cy + f / 2) % f - f / 2; r = np.hypot(dx * 1.35, dy); prints = np.maximum(prints, step(13, 9, r) * (.55 + .45 * np.sin(r * 2.1 + n2 * 9)))
rough = np.clip(.34 + .46 * (n1 - .3) + .22 * (n2 - .5) + .25 * s2 + .3 * s1 + .16 * prints, 0, 1)
save(np.stack([np.clip(s1 + .5 * s2, 0, 1), rough, step(.42, .75, n1 * .6 + n2 * .4)], -1), 'handled', 82)
# Cast iron under forty years of black-green paint: chips to red lead, then to rust.
n1, n2, n3 = noise(f, f, 90, 5), noise(f, f, 22, 4), noise(f, f, 5, 2); chip = step(.70, .725, n2 * .7 + n3 * .3); lead = step(.665, .695, n2 * .7 + n3 * .3)
iron = np.ones((f, f, 3), np.float32) * col('#2b3a36') * (.8 + .4 * n1)[..., None]; iron = mix(iron, col('#6b3527') * (.7 + .6 * n3)[..., None], lead * .75); iron = mix(iron, col('#4b3a32') * (.6 + .7 * n3)[..., None], chip); iron = mix(iron, iron + .10, s2 * .5)
save(iron, 'iron', 80)
save(normal((n1 * .5 + n3 * .35 - chip * .5 - lead * .2), 1.5), 'iron_n', 78)
# Board-marked concrete behind the plaster, greasy, streaked.
c = load('pht_scuffed_cement/diff.jpg', 1024); L = lum(c); L = (L - L.mean()) / (L.std() + 1e-6); n1, n2 = noise(1024, 1024, 300, 5), noise(1024, 1024, 60, 4)
board = np.zeros((1024, 1024), np.float32); ys = np.arange(1024)
for k in range(6): yb = k * 1024 // 6 + rs.randint(-6, 6); board += np.exp(-((ys - yb) / 2.2) ** 2)[:, None] * (.6 + .4 * n2); 
tone = np.repeat((rs.rand(6) * .12 - .06), 1024 // 6 + 1)[:1024][:, None]
con = np.ones((1024, 1024, 3), np.float32) * col('#a39d90') * (1 + .10 * np.clip(L, -2, 2) + .30 * (n1 - .5) + tone)[..., None]; con *= (1 - .45 * board)[..., None]
streak = np.asarray(Image.fromarray((noise(1024, 1024, 26, 3) * 255).astype(np.uint8)).resize((1024, 40)).resize((1024, 1024), Image.BICUBIC)).astype(np.float32) / 255; con = mix(con, con * col('#6f6355') * 1.1, step(.55, .75, streak) * .55)
save(con, 'concrete', 78)

# ---- floors, each one whole, worn where feet go
F = 768; yy, xx = np.mgrid[0:F, 0:F] / F; n1, n2, n3 = noise(F, F, 200, 5), noise(F, F, 40, 4), noise(F, F, 6, 2); sc = scratches(F, 420, 8, 80)
path = np.exp(-(((xx - .5) / .33) ** 2 + ((yy - .93) / .34) ** 2)) + .55 * np.exp(-(((xx - .5) / .4) ** 2 + ((yy - .45) / .32) ** 2)); edge = np.minimum(np.minimum(xx, 1 - xx), yy)      # yy = 1 is the gate
A, B = col('#6e2a22'), col('#d8c9a6'); sq = ((np.floor(xx * 10) + np.floor(yy * 8)) % 2)[..., None]; r = A * sq + B * (1 - sq); r *= (.84 + .3 * n1 + .1 * n3)[..., None]
worn = step(.72, 1.05, path * .72 + n1 * .5 + n2 * .3 - .12); r = mix(r, col('#7a5a3c') * (.75 + .5 * n2)[..., None], worn * .9); grout = np.minimum(np.abs((xx * 10) % 1 - .5), np.abs((yy * 8) % 1 - .5)); r *= (1 - .35 * (np.minimum(np.minimum((xx * 10) % 1, 1 - (xx * 10) % 1), np.minimum((yy * 8) % 1, 1 - (yy * 8) % 1)) < .012))[..., None]
patch = (xx > .1) & (xx < .2) & (yy > .25) & (yy < .375); r[patch] = (col('#3f6a62') * (.85 + .3 * n1)[..., None])[patch]                        # one tile, the wrong colour
r *= (1 - .4 * np.exp(-edge / .025) - .18 * sc)[..., None]; save(r, 'floorRani', 80)
g = np.ones((F, F, 3), np.float32) * col('#2f5d57') * (.75 + .5 * n1)[..., None]; rib = (.5 + .5 * np.cos(xx * F * 2 * np.pi / 16)); g *= (.68 + .4 * step(.2, .7, rib))[..., None]; g = mix(g, col('#6f7a70') * (.8 + .4 * n2)[..., None], step(.6, .9, path * .75 + n1 * .4) * .7); g = mix(g, col('#171512') * np.ones_like(g), step(.7, .72, n2 * .7 + n3 * .3)); g *= (1 - .45 * np.exp(-edge / .03))[..., None]; save(g, 'floorMoti', 80)
u, v = xx * 18, yy * 18; z = np.zeros((F, F), np.float32)
for i in range(18):
    for j in range(18): a = .785 if (i + j) % 2 else -.785; dx, dy = u - i - .5, v - j - .5; p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); z = np.maximum(z, step(.13, .08, np.abs(q) + .16 * p * p) * step(.44, .38, np.abs(p)))
alu = np.ones((F, F, 3), np.float32) * col('#9b9d9b') * (.6 + .4 * n1 + .32 * z)[..., None]; alu = mix(alu, col('#3d3831') * np.ones_like(alu), (1 - z) * step(.4, .8, n1 * .6 + n2 * .4) * .75); alu *= (1 - .5 * np.exp(-edge / .03))[..., None]; save(alu, 'floorBijli', 80); save(normal(np.asarray(Image.fromarray((z * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255, 1.9), 'floorBijli_n', 80)
