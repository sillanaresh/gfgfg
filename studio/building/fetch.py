"""Downloads the CC0 photographs used for the shell (Poly Haven).  python3 -I studio/building/fetch.py"""
import json, os, urllib.request, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); UA = {'User-Agent': 'asset-fetch/1.0'}
WANT = '''painted_plaster_wall white_plaster_02 white_stucco_02 peeling_painted_wall plastered_wall_04 smooth_concrete_floor gravel_embedded_concrete red_brick_03 fine_grained_wood
painted_concrete_02 rusty_painted_metal worn_corrugated_iron cotton_jersey scuffed_cement worn_plaster_wall marble_01 rosewood_veneer1 beige_wall_001 concrete_floor_worn_001 granite_tile'''.split()
def one(a):
    d = f'{ROOT}/.context/dl/pht_{a}'; os.makedirs(d, exist_ok=True)
    f = json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers=UA), timeout=60)); got = []
    for keys, out in ((('Diffuse', 'diffuse', 'col_1', 'coll1'), 'diff'), (('Displacement', 'displacement'), 'disp'), (('Rough',), 'rough')):
        k = next((k for k in keys if k in f), None)
        if not k: continue
        p = f'{d}/{out}.jpg'
        if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(f[k]['1k']['jpg']['url'], headers=UA), timeout=90).read())
        got.append(out)
    return a, got
if __name__ == '__main__':
    with cf.ThreadPoolExecutor(5) as ex:
        for a, g in ex.map(one, WANT): print(a, g)
