"""The texture stack: for each material a colour picture and a helper picture (red height, green roughness, blue "keeps its own colour").
Photographs from Poly Haven where that is best, drawn by hand where nobody has photographed it.   bl studio/building/textures.py [names]"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
from scipy.spatial import cKDTree
import layers as LY
S = 1024; OUT = LY.ROOT + '/assets/building/mat/'; DL = LY.ROOT + '/.context/dl/pht_'
os.makedirs(OUT, exist_ok=True)
def photo(name, kind, size=S): im = Image.open(f'{DL}{name}/{kind}.jpg').convert('RGB'); return np.asarray(im.resize((size, size), Image.LANCZOS), float) / 255
def grey(a): return a @ [.3, .59, .11] if a.ndim == 3 else a
def norm(a, lo=1, hi=99): p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / max(q - p, 1e-6), 0, 1)
def blur(a, s): return gaussian_filter(a, [s, s] + [0] * (a.ndim - 2), mode='wrap')
def noise(seed, *oct):
    """Tileable cloud: oct = (cells, weight).."""
    r = np.random.default_rng(seed); out = np.zeros((S, S))
    for n, w in oct:
        g = r.random((n, n) if np.isscalar(n) else n); g = np.pad(g, 2, mode='wrap'); ny, nx = g.shape[0] - 4, g.shape[1] - 4
        y = np.linspace(0, ny, S, endpoint=False) + 2; x = np.linspace(0, nx, S, endpoint=False) + 2; out += w * map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3)
    return norm(out, 0, 100)
def neutral(img, mean=.90, keep=.6, con=1.0):
    """Takes the colour and the big shadows out of a photograph so it can be painted any colour."""
    g = grey(img); big = blur(g, 90); g = g / (big * (1 - keep) + big.mean() * keep); g = (g / g.mean() - 1) * con; return np.clip(mean + g * mean, 0, 1)
def cells(n, seed, jitter=1.0):
    """Tileable Voronoi: nearest cell, distance to it, and how far from the edge between cells."""
    r = np.random.default_rng(seed); p = r.random((n, 2)) * S; q = np.concatenate([p + [dx, dy] for dx in (-S, 0, S) for dy in (-S, 0, S)]); y, x = np.mgrid[0:S, 0:S]
    d, i = cKDTree(q).query(np.stack([x.ravel(), y.ravel()], 1), k=2, workers=4); i = i.reshape(S, S, 2) % n; d = d.reshape(S, S, 2); return i[..., 0], d[..., 0], (d[..., 1] - d[..., 0])
def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def lay3(g): return np.repeat(np.asarray(g)[..., None], 3, 2)
def mixm(a, b, m): return a * (1 - m[..., None]) + np.asarray(b) * m[..., None]
V = {}
def mat(fn): V[fn.__name__] = fn; return fn

@mat
def wall():
    a = neutral(photo('painted_plaster_wall', 'diff'), .91, .5, .8); h = norm(grey(photo('painted_plaster_wall', 'disp'))) * .6 + norm(grey(photo('white_plaster_02', 'disp'))) * .4
    crack = noise(3, (5, 1), (11, .5), (31, .2)); line = np.exp(-((crack - .5) / .0035) ** 2) * (noise(4, (4, 1)) > .62); a = a * (1 - .0 * line); a *= .965 + .05 * noise(9, (3, 1), (7, .5)); 
    return lay3(a), h, .84 + .1 * noise(6, (9, 1), (40, .5)), line * 0
@mat
def oilpaint():
    st = blur(np.random.default_rng(2).random((S, S)), 0); st = gaussian_filter(st, (22, .9), mode='wrap'); st = norm(st); h = norm(grey(photo('painted_concrete_02', 'disp'))) * .55 + st * .45
    a = neutral(photo('painted_concrete_02', 'diff'), .9, .4, .7) * (.97 + .04 * st); chip = np.clip((noise(21, (26, 1), (70, .8), (150, .4)) - .83) * 16, 0, 1) * (noise(22, (5, 1)) > .55); a3 = mixm(lay3(a), hexc('#cfc6b2'), chip * .8)
    return a3, h - chip * .6, .30 + .16 * noise(23, (7, 1), (25, .7), (90, .3)) + .4 * chip, chip
@mat
def stucco():
    a = neutral(photo('white_stucco_02', 'diff'), .88, .5, 1.1); a *= .94 + .08 * noise(31, (3, 1), (8, .6)); return lay3(a), norm(grey(photo('white_stucco_02', 'disp'))), np.full((S, S), .93), a * 0
@mat
def terrazzo():
    big, d1, e1 = cells(2600, 41); sm, d2, e2 = cells(16000, 42); r = np.random.default_rng(43); col = np.array([hexc(c) for c in ('#f3efe6', '#e6dccb', '#c9bca8', '#8f8a82', '#5a5550', '#a8593f', '#d9c08c', '#f7f5ee')]); pr = [.26, .2, .16, .12, .06, .06, .06, .08]
    cb, cs = col[r.choice(8, 2600, p=pr)], col[r.choice(8, 16000, p=pr)]; hb, hs = r.random(2600) < .46, r.random(16000) < .40; wob = noise(44, (90, 1), (200, .6)) * 3
    mb = np.clip((e1 - 3.2 - wob) / 1.5, 0, 1) * hb[big]; ms = np.clip((e2 - 1.6 - wob * .4) / 1.2, 0, 1) * hs[sm] * (1 - mb)
    a = lay3(.90 - .10 * noise(45, (160, 1), (300, 1))); a = a * (cb[big] * mb[..., None] + (1 - mb[..., None])); a = mixm(a, 0, ms) + cs[sm] * ms[..., None]; keep = np.clip(mb + ms, 0, 1); a = mixm(a, 0, mb) + (cb[big] * (.94 + .1 * noise(46, (120, 1), (240, 1)))[..., None]) * mb[..., None]
    pit = np.clip((noise(47, (220, 1)) - .88) * 14, 0, 1); return a * (1 - .35 * pit[..., None]), .5 + .1 * keep - .5 * pit, .24 + .10 * (1 - keep) + .3 * pit, keep * .62
@mat
def concrete():
    a = photo('gravel_embedded_concrete', 'diff'); g = lay3(grey(a)); a = a * .5 + g * .5; return np.clip(a * .88 / a.mean() * .58, 0, 1), norm(grey(photo('gravel_embedded_concrete', 'disp'))), np.full((S, S), .92), g[..., 0] * 0
@mat
def brick():
    # Bombay brick, soft and orange-red, laid in English bond with fat lime joints. Four courses to a third of a metre.
    n = 12; H = S // n; img = np.zeros((S, S, 3)); hgt = np.zeros((S, S)); r = np.random.default_rng(51); y, x = np.mgrid[0:S, 0:S]; row = (y // H); wv = noise(52, (14, 1), (50, .6)) * 7 - 3.5
    half = (row % 2)[...]; W = np.where(half == 0, S / 4, S / 8); u = (x + np.where(half == 0, 0, S / 16) + wv) % S; c = (u // W).astype(int); fx = u - c * W; fy = (y + wv) % H; j = 7.5; e = np.minimum(np.minimum(fx, W - fx), np.minimum(fy, H - fy)); m = np.clip((e - j + noise(53, (80, 1), (200, .6)) * 3) / 2.2, 0, 1)
    tone = r.random((n, 9))[row % n, c % 9]; pal = np.array([hexc(q) for q in ('#a4533a', '#b2603f', '#8f4433', '#bd7350', '#7d3b30')]); idx = (r.random((n, 9)) * 5).astype(int)[row % n, c % 9]; ph = neutral(photo('red_brick_03', 'diff'), .86, .8, .9)
    a = pal[idx] * (.86 + .26 * tone)[..., None] * lay3(ph * .55 + .45 * (.72 + .4 * noise(54, (60, 1), (180, .8)))); mort = lay3(.70 - .16 * noise(55, (70, 1), (260, 1))) * hexc('#f0e6d2'); return mixm(mort, 0, m) + a * m[..., None], .25 + .55 * m + .2 * noise(56, (150, 1), (300, .7)), np.full((S, S), .92), m * 0
@mat
def screed():
    a = photo('scuffed_cement', 'diff'); a = a * .4 + lay3(grey(a)) * .6; return np.clip(a / a.mean() * .66, 0, 1), norm(grey(photo('scuffed_cement', 'disp'))), .82 + .12 * noise(61, (12, 1)), a[..., 0] * 0
@mat
def ips():
    a = neutral(photo('smooth_concrete_floor', 'diff'), .86, .55, 1.0); a *= .9 + .14 * noise(71, (4, 1), (10, .7), (28, .4)); h = norm(grey(photo('smooth_concrete_floor', 'disp'))); return lay3(a), h, .30 + .22 * noise(72, (6, 1), (20, .6), (80, .3)), a * 0
@mat
def teak():
    a = photo('fine_grained_wood', 'diff'); g = norm(grey(a)); fig = blur(norm(grey(photo('rosewood_veneer1', 'diff'))), .6); g = g * .55 + fig * .45; dark, mid, lite = hexc('#33190d'), hexc('#6d3f22'), hexc('#97643a'); c = np.where(g[..., None] < .5, dark + (mid - dark) * g[..., None] * 2, mid + (lite - mid) * (g[..., None] * 2 - 1))
    return c, g * .5 + .25, .42 - .14 * g + .12 * noise(81, (8, 1), (30, .5)), g * 0
@mat
def gloss():
    st = norm(gaussian_filter(np.random.default_rng(91).random((S, S)), (1.0, 34), mode='wrap')); chip = np.clip((noise(92, ((60, 14), 1), ((140, 40), .7), ((260, 90), .4)) - .80) * 14, 0, 1) * (noise(93, (6, 1), (15, .5)) > .56); a = .90 * (.95 + .07 * st); t, *_ = teak()
    return mixm(lay3(a), 0, chip) + t * 1.25 * chip[..., None], .5 + .35 * st - .5 * chip, .40 + .12 * noise(94, (9, 1)) + .35 * chip, chip
@mat
def iron():
    p = photo('rusty_painted_metal', 'diff'); rust = np.clip((noise(101, (6, 1), (19, .8), (60, .7), (170, .6)) - .66) * 9, 0, 1); p = (hexc('#6e3a20') + (hexc('#a8653a') - hexc('#6e3a20')) * noise(104, (30, 1), (120, 1), (300, .6))[..., None]) / .7; a = .86 * (.95 + .08 * noise(102, (60, 1), (200, 1))); hh = norm(grey(photo('rusty_painted_metal', 'disp')))
    return mixm(lay3(a), 0, rust) + (p * .7) * rust[..., None], hh * .5 + .25 * rust, .42 + .1 * noise(103, (20, 1)) + .45 * rust, rust
@mat
def brass():
    r = np.random.default_rng(111); s = np.zeros((S, S)); im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im)
    for _ in range(900): x, y, a, l = r.random() * S, r.random() * S, r.random() * math.pi, r.random() ** 2 * 260 + 20; d.line([x, y, x + math.cos(a) * l, y + math.sin(a) * l], fill=int(40 + r.random() * 150))
    s = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float) / 255; tar = noise(112, (6, 1), (18, .8), (60, .4)); a = lay3(.93 - .22 * tar ** 2 + .08 * s); a[..., 2] *= 1 - .12 * tar; return a, .5 - .3 * s, .22 + .30 * tar + .15 * s, s * 0
@mat
def sheet():
    a = photo('worn_corrugated_iron', 'diff'); g = lay3(grey(a)); return np.clip((a * .55 + g * .45) * 1.05, 0, 1), norm(grey(photo('worn_corrugated_iron', 'disp'))), .5 + .3 * noise(121, (8, 1), (30, .6)), g[..., 0] * 0

def tiles(draw, n, seed, joint=2, worn=.35):
    """n x n printed cement tiles, each a little different, colours rubbed off in the middle of the room's paths."""
    q = S // n; big = q * 4; im = Image.new('RGB', (big, big)); draw(ImageDraw.Draw(im), big); one = np.asarray(im.resize((q, q), Image.LANCZOS), float) / 255; r = np.random.default_rng(seed); a = np.zeros((S, S, 3)); h = np.full((S, S), .6)
    for i in range(n):
        for j in range(n): a[i * q:(i + 1) * q, j * q:(j + 1) * q] = np.rot90(one, (i % 2) * 1 + (j % 2) * (3 if i % 2 == 0 else 1)) * (.90 + .14 * r.random()) + (r.random(3) - .5) * .03; h[i * q:(i + 1) * q, j * q:(j + 1) * q] += (r.random() - .5) * .12
    y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x % q, q - 1 - x % q), np.minimum(y % q, q - 1 - y % q)); gr = np.clip((joint - e) / 1.2, 0, 1); w = noise(seed + 1, (5, 1), (13, .8), (50, .5), (160, .3)); a = a * (1 - worn * w[..., None] * .55) + hexc('#b9ad98') * worn * .55 * w[..., None]
    a = mixm(a, hexc('#6b6257'), gr * .85); fl = np.clip((noise(seed + 2, (120, 1), (260, .8)) - .8) * 8, 0, 1); a = mixm(a, hexc('#cfc6b4'), fl * .4); return a, h - gr * .5 - fl * .2, .32 + .18 * w + .4 * gr, gr * 0 + 1
@mat
def tileA():
    def d(D, b):  # quarter of an eight-petalled star in oxide, cream and bottle green
        c = lambda r, f: D.ellipse([-r, -r, r, r], fill=f); D.rectangle([0, 0, b, b], fill='#d9cba8'); D.polygon([(b, b), (b * .52, b), (b, b * .52)], fill='#8a3f2c'); D.polygon([(b, b), (b * .72, b), (b, b * .72)], fill='#d9cba8'); c(b * .74, '#3d5a4c'); c(b * .66, '#d9cba8'); c(b * .6, '#8a3f2c')
        for t in (15, 45, 75): a = math.radians(t); D.polygon([(0, 0), (b * .56 * math.cos(a - .2), b * .56 * math.sin(a - .2)), (b * .72 * math.cos(a), b * .72 * math.sin(a)), (b * .56 * math.cos(a + .2), b * .56 * math.sin(a + .2))], fill='#e4d8b8')
        c(b * .2, '#3d5a4c'); c(b * .1, '#d9cba8')
    return tiles(d, 4, 131)
@mat
def tileB():
    def d(D, b):  # stepped fans, grey and turquoise
        D.rectangle([0, 0, b, b], fill='#cfcabb')
        for i, f in enumerate(('#5f8f8b', '#cfcabb', '#4a4f50', '#cfcabb', '#5f8f8b', '#d8d2c0')): r = b * (.98 - i * .16); D.pieslice([-r, -r, r, r], 0, 90, fill=f)
        D.polygon([(b, b), (b * .8, b), (b, b * .8)], fill='#a5553a')
    return tiles(d, 4, 141)
@mat
def chequer():
    q = S // 4; y, x = np.mgrid[0:S, 0:S]; k = ((x // q + y // q) % 2); g = .72 + .16 * noise(154, (5, 1), (12, .8), (40, .4), (150, .2)); vein = norm(gaussian_filter(np.random.default_rng(151).random((S, S)), (14, 60), mode='wrap')) ** 6 + .5 * np.exp(-((noise(151, (6, 1), (17, .6), (50, .3)) - .5) / .03) ** 2) * noise(155, (4, 1)); r = np.random.default_rng(152); t = r.random((4, 4))[y // q, x // q]
    wh = hexc('#ded8c9') * lay3(g / .8 * (.9 + .14 * t) * (1 - .22 * vein)); bl = hexc('#34332f') * lay3(.85 + .5 * t) + lay3(.35 * vein * .6); a = np.where(k[..., None] == 0, wh, bl); e = np.minimum(np.minimum(x % q, q - 1 - x % q), np.minimum(y % q, q - 1 - y % q)); gr = np.clip((1.8 - e), 0, 1); w = noise(153, (7, 1), (22, .7), (90, .4))
    return mixm(a, hexc('#57514a'), gr * .8), .6 + .06 * t - .5 * gr, .16 + .22 * w + .4 * gr, gr * 0 + 1
@mat
def mosaic():
    i, d0, e = cells(900, 161); r = np.random.default_rng(162); col = np.array([hexc(c) for c in ('#eae7de', '#f2f0e8', '#dcd8cb', '#e6e0cf', '#5b88a4', '#b9604a', '#7fa89a', '#d6bf86')]); c = col[r.choice(8, 900, p=[.36, .26, .16, .12, .03, .02, .03, .02])] * (.9 + .12 * r.random((900, 1))); m = np.clip((e - 5 - 3 * noise(163, (60, 1))) / 2, 0, 1); mort = lay3(.42 + .12 * noise(164, (90, 1), (260, 1))) * hexc('#fff3df')
    moss = np.clip((noise(165, (5, 1), (16, .7), (60, .4)) - .52) * 3, 0, 1); a = mixm(mort, 0, m) + c[i] * m[..., None]; a = a * (1 - lay3(moss) * [.34, .28, .36]); return a, .2 + .6 * m, .26 + .3 * moss + .4 * (1 - m), m * 0 + 1
@mat
def cloth():
    a = neutral(photo('cotton_jersey', 'diff'), .88, .4, .9); y, x = np.mgrid[0:S, 0:S]; w = np.sin(x * math.pi / 2) * np.sin(y * math.pi / 2); return lay3(a * (.96 + .04 * w)), norm(grey(photo('cotton_jersey', 'disp'))), np.full((S, S), .95), a * 0
@mat
def paper():
    im = Image.new('RGB', (S * 2, S * 2), '#dcc9b6'); D = ImageDraw.Draw(im); r = np.random.default_rng(181); b = S * 2
    for i in range(0, 8): D.rectangle([i * b / 8, 0, i * b / 8 + b / 16, b], fill='#d5bfae')
    for ix in range(4):
        for iy in range(4):
            cx, cy = (ix + .5 + .5 * (iy % 2)) * b / 4, (iy + .5) * b / 4
            for ox in (0, -b):
                X = cx + ox
                for s in (-1, 1): D.line([(X, cy + 30), (X + s * 70, cy + 120), (X + s * 60, cy + 200)], fill='#8f9a78', width=9); [D.ellipse([X + s * (60 + t * 14) - 26, cy + 90 + t * 34 - 13, X + s * (60 + t * 14) + 26, cy + 90 + t * 34 + 13], fill='#98a284') for t in range(3)]
                for n, rad, f in ((9, 74, '#bd7f78'), (8, 52, '#cb9288'), (6, 30, '#dba99a')):
                    for t in range(n): a = t / n * 6.283 + rad; D.ellipse([X + math.cos(a) * rad * .7 - rad * .42, cy + math.sin(a) * rad * .7 - rad * .42, X + math.cos(a) * rad * .7 + rad * .42, cy + math.sin(a) * rad * .7 + rad * .42], fill=f)
                D.ellipse([X - 14, cy - 14, X + 14, cy + 14], fill='#c7a25e')
    a = np.asarray(im.resize((S, S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8)), float) / 255; f = noise(182, (4, 1), (12, .6), (40, .3)); a = a * (1 - .3 * f[..., None]) + hexc('#d6c4a8') * .3 * f[..., None]; a *= lay3(.95 + .06 * noise(183, (200, 1), (400, .6))); x = np.arange(S); seam = np.exp(-((x % (S // 2)) / 1.2) ** 2); a *= 1 - .18 * seam[None, :, None]
    return a, .5 + .1 * grey(a), .85 + .1 * f, f * 0 + .55
@mat
def leaf():
    n = noise(191, (20, 1), (60, .8), (160, .6)); return lay3(.62 + .3 * n), n, .5 + .2 * n, n * 0
@mat
def peeled():
    p = photo('worn_plaster_wall', 'diff'); g = neutral(p, .88, .3, .34); patch = np.clip((noise(201, (7, 1), (19, .7), (60, .45), (150, .25)) - .70) * 14, 0, 1); edge = np.clip(blur(patch, 2.2) - patch, 0, 1); under = lay3(.74 + .1 * noise(202, (50, 1), (200, .8))) * hexc('#fbf0dd'); a = lay3(g); a = mixm(a, 0, patch) + under * patch[..., None]; a *= 1 - lay3(edge) * .35
    return a, norm(grey(photo('worn_plaster_wall', 'disp'))) * .4 + .5 - .4 * patch, np.full((S, S), .9), patch * .75
@mat
def stone():
    y, x = np.mgrid[0:S, 0:S]; n = noise(211, (7, 1), (22, .7), (70, .5), (220, .5)); st = norm(gaussian_filter(np.random.default_rng(212).random((S, S)), (30, 2), mode='wrap')); a = .74 + .16 * n + .08 * st; return lay3(np.clip(a, 0, 1)), .5 + .3 * n, .36 + .24 * noise(213, (9, 1), (30, .7)), n * 0

# how hard to squeeze: colour quality, helper quality, helper size
Q = dict(concrete=(42, 50, 512), terrazzo=(66, 60, 512), cloth=(50, 56, 512), ips=(55, 55, 512), stucco=(55, 60, 1024), wall=(66, 70, 1024), teak=(66, 60, 512), mosaic=(66, 66, 512), peeled=(66, 66, 1024), sheet=(60, 60, 512), leaf=(50, 50, 512), brass=(66, 66, 512))
def save(name):
    a, h, r, k = V[name](); a = np.clip(a, 0, 1); lin = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); m = lin.reshape(-1, 3).mean(0)
    q, qx, sx = Q.get(name, (74, 66, 1024)); Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f'{OUT}{name}.webp', quality=q, method=6)
    aux = np.stack([norm(h, .2, 99.8), np.clip(r, .04, 1), np.clip(k, 0, 1) * np.ones((S, S))], -1); Image.fromarray((aux * 255 + .5).astype(np.uint8)).resize((sx, sx), Image.LANCZOS).save(f'{OUT}{name}-x.webp', quality=qx, method=6)
    size = sum(os.path.getsize(f'{OUT}{name}{e}.webp') for e in ('', '-x')) // 1024; return m, size
if __name__ == '__main__':
    names = sys.argv[1:] or [l[0] for l in LY.LAYERS]; tot = 0
    for n in names: m, kb = save(n); tot += kb; print(f'{n:9} mean {m.round(3)} {kb} KB')
    print('total', tot, 'KB')
