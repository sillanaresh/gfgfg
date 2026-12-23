"""Step 3. A single island for the whole head and neck, cut only down the back, so the middle of the face has no seam. Also names every UV island of the body.
bl studio/people/headuv.py  ->  .context/work/people/uv.npz"""
import sys; sys.path.insert(0, 'studio')
import numpy as np, bpy, blkit
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from people import rig, mesh as M
d, N = rig.base(); F = d['F0'].astype(int); U = d['U0'].astype(float); N0 = N[:10582]

def islands(F, U):
    """Faces joined through edges whose two UV ends agree."""
    b = np.roll(F, -1, 1); ub = np.roll(U, -1, 1); fi = np.repeat(np.arange(len(F))[:, None], 4, 1); lo = F < b
    k1 = np.where(lo, F, b); k2 = np.where(lo, b, F); q = np.round(np.concatenate([np.where(lo[..., None], U, ub), np.where(lo[..., None], ub, U)], 2) * 1e4).astype(int)
    ok = F != b; key = np.concatenate([k1[..., None], k2[..., None], q], 2)[ok]; f = fi[ok]; _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); o = np.argsort(inv, kind='stable'); a = o[:-1]; c = o[1:]; s = inv[a] == inv[c]
    n = len(F); return connected_components(coo_matrix((np.ones(s.sum()), (f[a[s]], f[c[s]])), shape=(n, n)), False)[1]
isl = islands(F, U)
NAMES = {4: 'head', 25: 'head', 10: 'earR', 29: 'earL', 3: 'socketR', 24: 'socketL', 6: 'mouthlow', 9: 'mouthlow', 7: 'mouthup', 27: 'mouthup', 18: 'handbackR', 37: 'handbackL', 19: 'palmR', 38: 'palmL', 20: 'wristR', 39: 'wristL', 11: 'armR', 30: 'armL', 2: 'footR', 23: 'footL',
         5: 'chestR', 26: 'chestL', 8: 'backR', 28: 'backL', 12: 'loinR', 31: 'loinL', 15: 'bellyR', 34: 'bellyL', 13: 'hamR', 32: 'hamL', 14: 'thighR', 33: 'thighL', 16: 'shinR', 35: 'shinL', 17: 'calfR', 36: 'calfL', 0: 'heelR', 21: 'heelL', 1: 'ankleR', 22: 'ankleL'}
if __name__ == '__main__':
    region = np.array([NAMES[i] for i in isl]); blkit.clean(); hs = np.where(region == 'head')[0]; hv, hf, used = M.compact(N0, F[hs])
    me = bpy.data.meshes.new('h'); me.from_pydata(hv.tolist(), [], [f[:3] if f[2] == f[3] else f for f in hf.tolist()]); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o)
    mid = np.abs(hv[:, 0]) < 1e-3
    for e in me.edges:
        a, b = e.vertices; p = (hv[a] + hv[b]) / 2
        if mid[a] and mid[b] and (p[1] > -.02 or p[2] > 1.655): e.use_seam = True
    imp = o.vertex_groups.new(name='imp'); y, z = hv[:, 1], hv[:, 2]
    w = M.smoothstep(-.07, -.12, y) * M.smoothstep(1.43, 1.46, z) * M.smoothstep(1.64, 1.60, z)
    for i, x in enumerate(w): imp.add([i], float(.12 + .88 * x), 'REPLACE')
    me.uv_layers.new(name='u'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=True, iterations=60, no_flip=True, use_weights=True, weight_group='imp', weight_factor=2.0, margin=0)
    bpy.ops.object.mode_set(mode='OBJECT'); uv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    st = np.array([p.loop_start for p in me.polygons]); n = np.array([p.loop_total for p in me.polygons]); hu = np.stack([uv[np.minimum(st + i, st + n - 1)] for i in range(4)], 1)
    # turn it upright: chin down, forehead up, x to the right
    top = hu[np.argmin(np.linalg.norm(hv[hf].mean(1) - [0, -.135, 1.60], axis=1))].mean(0); bot = hu[np.argmin(np.linalg.norm(hv[hf].mean(1) - [0, -.14, 1.455], axis=1))].mean(0)
    a = np.pi / 2 - np.arctan2(*(top - bot)[::-1]); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); hu = hu @ R.T
    if hu[hv[hf][:, :, 0].mean(1) > .03][..., 0].mean() < hu[hv[hf][:, :, 0].mean(1) < -.03][..., 0].mean(): hu[..., 0] *= -1; print('flipped')
    V = U.copy(); V[hs] = hu
    # every island in metres, so one number sets its share of the picture
    area = lambda P, f: .5 * np.linalg.norm(np.cross(P[f[:, 2]] - P[f[:, 0]], P[f[:, 3]] - P[f[:, 1]]), axis=1)
    ua = lambda u: .5 * np.abs((u[:, 2, 0] - u[:, 0, 0]) * (u[:, 3, 1] - u[:, 1, 1]) - (u[:, 3, 0] - u[:, 1, 0]) * (u[:, 2, 1] - u[:, 0, 1]))
    A = area(N0, F); face = hs[(N0[F[hs]].mean(1)[:, 1] < -.10) & (N0[F[hs]].mean(1)[:, 2] > 1.45)]
    for r in np.unique(region): s = np.where(region == r)[0]; t = face if r == 'head' else s; V[s] = (V[s] - V[s].min((0, 1))) * np.sqrt(A[t].sum() / ua(V[t]).sum())
    np.savez('.context/work/people/uv.npz', U=V, region=region)
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1100, 1000), 'white'); dr = ImageDraw.Draw(im); q = V[hs]; k = 990 / (q.max((0, 1)) - q.min((0, 1))).max()
    for f in q: dr.polygon([(5 + x * k, 995 - y * k) for x, y in f], outline=(40, 40, 60))
    im.save('.context/work/people/headuv.png'); print('size', q.max((0, 1)))
