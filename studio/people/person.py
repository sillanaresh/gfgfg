"""Puts one person together: parts -> one atlas -> baked textures -> one skinned mesh with a lighter copy for far away -> glb."""
import numpy as np, bpy, json, struct, subprocess, os, io, time
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
from people import mesh as M, rig, sculpt as S

WORK = '.context/work/people'
class Part:
    """V, F, U, W: the middle mesh. subs: subdivision steps up to the fine mesh hi. attrs: per fine vertex numbers the painter can use."""
    def __init__(s, name, V, F, U, W, paint, tris, tint=0, detail=0, density=1.0, subs=(), hi=None, attrs=None, lock=None, ao_level=0, Q=None, morphs=None, normal=None, keepw=1.0, far=.12, aow=1.0, card=False, fine=1.0):
        s.name, s.V, s.F, s.U, s.W, s.paint, s.tris, s.tint, s.detail, s.density = name, V, F, np.array(U, float), W, paint, tris, tint, detail, density
        s.subs, s.lock, s.ao_level, s.morphs, s.keepw, s.far, s.aow, s.card = list(subs), lock, ao_level, morphs or {}, keepw, far, aow, card; X = V
        for b in s.subs: X = b.smooth(X)
        s.hi = X if hi is None else hi; s.hF = F if not s.subs else s.subs[-1].F; s.hU = s.U; s.attrs = dict(attrs or {}); s.Q = Q
        s.hn = M.normals(s.hi, s.hF) if normal is None else normal
    def faces(s, keep):
        """Hide faces of the middle mesh (and the fine faces that came from them)."""
        s.keep0 = keep; k = keep; s.F = s.F[keep]; s.U = s.U[keep]; f = None
        for b in s.subs: k = k[b.faceof] if f is None else k[b.faceof]; f = k
        s.hF = s.hF[k] if s.subs else s.hF[keep]; s.hkeep = k; return s
    skip = None
    def fine_skip(s):
        """Faces that share their place in the picture with others and are not baked."""
        if s.skip is None: return None
        k = np.zeros(len(s.subs[0].F0) if s.subs else len(s.F), bool); keep = getattr(s, 'keep0', None)
        if keep is None: k = s.skip
        else: k[keep] = s.skip
        for b in s.subs: k = k[b.faceof]
        return k[s.hkeep] if hasattr(s, 'hkeep') else k
    def fine_uv(s, U=None):
        full = np.zeros((len(s.subs[0].F0) if s.subs else len(s.F), 4, 2)); keep = getattr(s, 'keep0', None); U = s.U if U is None else U
        if keep is None: full = U
        else: full[keep] = U
        for b in s.subs: full = b.loops(full)
        return full[s.hkeep] if hasattr(s, 'hkeep') else full

def piece_part(p, name, paint, tris, chain_w=None, **k):
    """A cloth Piece as a Part: one Catmull-Clark step for the fine version."""
    b = M.Subdiv(p.F, len(p.V)); attrs = {'Q': b.linear(p.Q), 'rim': b.linear(p.more.get('rim', np.zeros(len(p.V))))}; attrs.update({a: b.linear(v) for a, v in p.more.items() if a != 'rim'}); W = p.W if chain_w is None else chain_w
    q = Part(name, p.V, p.F, p.U, W, paint, tris, subs=[b], attrs=attrs, **k); q.cloth = True; return q

def pack(parts, size=1024, margin=4):
    """All islands of all parts into one square with Blender's packer. Islands lying exactly on top of each other (left and right hand) stay together."""
    from people.headuv import islands
    V, F, U, off = [], [], [], 0; n = 0; seen = {}
    for p in parts:
        isl = islands(p.F, p.U); u = p.U * p.density
        for k in range(isl.max() + 1):
            m = isl == k; key = (p.name, *np.round(np.r_[u[m].min((0, 1)), u[m].max((0, 1))], 5), m.sum())
            if key not in seen: seen[key] = len(seen)
            u[m] += [seen[key] * 3.0, 0]
        V.append(p.V); F.append(p.F + off); off += len(p.V); U.append(u)
    V, F, U = np.concatenate(V), np.concatenate(F), np.concatenate(U); me = bpy.data.meshes.new('pack'); tri = F[:, 2] == F[:, 3]
    me.from_pydata(V.tolist(), [], [f[:3] if t else f for f, t in zip(F.tolist(), tri)]); o = bpy.data.objects.new('pack', me); bpy.context.scene.collection.objects.link(o); me.uv_layers.new(name='u')
    ok = np.ones(F.shape, bool); ok[tri, 3] = False; assert ok.sum() == len(me.loops), (ok.sum(), len(me.loops)); me.uv_layers[0].data.foreach_set('uv', U[ok].ravel())
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, merge_overlap=True, margin_method='FRACTION', margin=margin / size, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); out = np.zeros(F.shape + (2,)); out[ok] = uv.reshape(-1, 2); out[tri, 3] = out[tri, 2]; bpy.data.objects.remove(o)
    a = lambda u: np.abs((u[:, 1, 0] - u[:, 0, 0]) * (u[:, 2, 1] - u[:, 0, 1]) - (u[:, 2, 0] - u[:, 0, 0]) * (u[:, 1, 1] - u[:, 0, 1])).sum(); k = np.sqrt(a(out) / a(U)); i = 0
    for p in parts: n = len(p.F); p.A = out[i:i + n]; i += n; p.uvm = 1 / (k * p.density)       # metres per whole atlas width
    print('atlas', len(seen), 'islands', f'{a(out) / 2 * 100:.0f}% full, {size * k / 1000:.2f} px per mm at density 1'); return k

def bvh(parts):
    from mathutils.bvhtree import BVHTree
    V, F, o = [], [], 0
    for p in parts:
        if p.card: continue
        V.append(p.hi[:len(p.V)]); F.append(p.F + o); o += len(p.V)
    F = np.concatenate(F); t = np.r_[F[:, :3], F[F[:, 2] != F[:, 3]][:, [0, 2, 3]]]; return BVHTree.FromPolygons(np.concatenate(V).tolist(), t.tolist())

def occlusion(tree, V, n, rays=44, far=.16):
    from mathutils import Vector
    g = (1 + 5 ** .5) / 2; i = np.arange(rays) + .5; z = np.sqrt(1 - i / rays); a = 2 * np.pi * i / g; d = np.stack([np.cos(a) * np.sqrt(1 - z ** 2), np.sin(a) * np.sqrt(1 - z ** 2), z], 1)
    h = np.where(np.abs(n[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]]); t = np.cross(h, n); t /= np.linalg.norm(t, axis=1)[:, None]; b = np.cross(n, t); out = np.zeros(len(V)); O = V + n * .0012; cast = tree.ray_cast
    for k in range(rays):
        D = t * d[k, 0] + b * d[k, 1] + n * d[k, 2]
        for j, (o, r) in enumerate(zip(O.tolist(), D.tolist())):
            q = cast(o, r, far)[3]
            if q is not None: out[j] += 1 - (q / far) ** .7
    return 1 - out / rays

class Texels:
    """What the painter sees: one entry per covered texel of a part."""
    def draw(s, lines, width, value=1.0):
        """Anti-aliased strokes. lines: list of (k,2) pixel paths."""
        im = Image.new('L', (s.size, s.size), 0); d = ImageDraw.Draw(im)
        for l, w, v in zip(lines, np.broadcast_to(width, len(lines)), np.broadcast_to(value, len(lines))): d.line([tuple(q) for q in l], fill=int(255 * v), width=max(1, int(round(w))), joint='curve')
        return np.asarray(im, 'f')[s.y, s.x] / 255
    def project(s, pts, key='Q', mask=None):
        """Nearest texel pixel positions of 3D points."""
        idx = np.arange(len(s.x)) if mask is None else np.where(mask)[0]; k = (key, None if mask is None else mask.sum()); s.trees = getattr(s, 'trees', {})
        if k not in s.trees: s.trees[k] = cKDTree(s.__dict__[key][idx])
        _, i = s.trees[k].query(pts); i = idx[i]; return np.stack([s.x[i], s.y[i]], 1).astype(float)
    def blur(s, a, sigma):
        """Blur inside the island only."""
        im = np.zeros((s.size, s.size), 'f'); w = im.copy(); im[s.y, s.x] = a; w[s.y, s.x] = 1; return (ndimage.gaussian_filter(im, sigma) / np.maximum(ndimage.gaussian_filter(w, sigma), 1e-4))[s.y, s.x]

def cavity(V, F, n):
    """Curvature at two sizes, + in creases, - on ridges, roughly -1..1. Measured in real radii so coarse and fine meshes agree."""
    L = M.laplacian(F, len(V)); e = M.edges_of(F); el = np.zeros(len(V)); c = np.zeros(len(V)); l = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1); np.add.at(el, e[:, 0], l); np.add.at(el, e[:, 1], l); np.add.at(c, e.ravel(), 1); el /= np.maximum(c, 1)
    k = ((L @ V - V) * n).sum(1) * 2 / np.maximum(el, 6e-4) ** 2; return np.clip(M.smooth(k, L, 1) / 260, -1, 1), np.clip(M.smooth(k, L, 14) / 90, -1, 1)

def bake(parts, size=1024, ss=1, rays=44):
    R = size * ss; img = {'col': np.zeros((R, R, 4), 'f'), 'nrm': np.zeros((R, R, 3), 'f'), 'orm': np.zeros((R, R, 3), 'f')}; img['nrm'][:] = (.5, .5, 1); done = np.zeros((R, R), bool); tree = bvh(parts)
    for p in parts:
        t0 = time.time(); lv = p.hi; n = p.hn; m = len(p.V)
        for b in p.subs[:p.ao_level]: m = b.N
        used = np.zeros(len(p.hi), bool); used[np.unique(p.hF)] = True; u = np.where(used[:m])[0]; ao = np.ones(m)
        if not p.card: ao[u] = occlusion(tree, p.hi[u], n[u], rays)
        for b in p.subs[p.ao_level:]: ao = b.linear(ao)
        hU = p.fine_uv(p.A); hF_ = p.hF; T, fi, co = M.tris_of(hF_); sk = p.fine_skip(); ok = np.ones(len(T), bool) if sk is None else ~sk[fi]; T, fi, co = T[ok], fi[ok], co[ok]; uv = hU[fi[:, None], co]; tri, ba = M.raster(uv, R); y, x = np.nonzero(tri >= 0); k = tri[y, x]; w = ba[y, x]; tv = T[k]; get = lambda a: (np.asarray(a, 'f')[tv] * (w if np.ndim(a) == 1 else w[..., None])).sum(1)
        t = Texels(); t.size, t.x, t.y, t.part = R, x, y, p; t.P = get(p.hi); t.n = get(n); t.n /= np.linalg.norm(t.n, axis=1)[:, None] + 1e-9; t.ao = get(ao); c1, c2 = cavity(p.hi, p.hF, n); t.cav, t.cav2 = get(c1), get(c2); t.uv = np.stack([(x + .5) / R, 1 - (y + .5) / R], 1) * p.uvm; t.mm = p.uvm * 1000 / R
        for a, v in p.attrs.items(): setattr(t, a, get(v))
        if not hasattr(t, 'Q'): t.Q = t.P
        t.tri_region = None if not hasattr(p, 'hregion') else p.hregion[fi[k]]
        r = p.paint(t); col, rough, hgt = r[:3]; metal = r[3] if len(r) > 3 else 0; alpha = r[4] if len(r) > 4 else 1
        # normal: the fine surface, tilted by the painted height
        Pt, ut = p.hi[T], uv * R; ut = np.stack([ut[..., 0], R - ut[..., 1]], 2); e1, e2 = Pt[:, 1] - Pt[:, 0], Pt[:, 2] - Pt[:, 0]; d1, d2 = ut[:, 1] - ut[:, 0], ut[:, 2] - ut[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-9, 1e-9, det)[:, None]
        Pu = ((e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det)[k]; Pv = ((e2 * d1[:, :1] - e1 * d2[:, :1]) / det)[k]; H = np.zeros((R, R), 'f'); H[y, x] = hgt; msk = tri >= 0; H = M.fill(H, msk); gx = ndimage.sobel(H, 1) / 8; gy = ndimage.sobel(H, 0) / 8
        hu, hv = gx[y, x][:, None], gy[y, x][:, None]; N = t.n; J = (np.cross(Pu, Pv) * N).sum(1)[:, None]; J = np.where(np.abs(J) < 1e-14, 1e-14, J); g = (hu * np.cross(Pv, N) + hv * np.cross(N, Pu)) / J; gl = np.linalg.norm(g, axis=1)[:, None]; g *= np.minimum(1, 1.6 / np.maximum(gl, 1e-6)); no = N - g; no /= np.linalg.norm(no, axis=1)[:, None]
        # into the tangent frame three.js will build from the low mesh
        LT, lco = p.low; luv = p.lowuv; lk_ = np.ones(len(LT), bool) if sk is None else ~np.isin(LT, np.unique(p.F[p.skip])).all(1); LT, luv = LT[lk_], luv[lk_]; ltri, lba = M.raster(luv, R); lk = np.where(ltri >= 0, ltri, -1); ix = ndimage.distance_transform_edt(lk < 0, return_distances=False, return_indices=True) if (lk[y, x] < 0).any() else None
        if ix is not None: lk = lk[ix[0], ix[1]]; lba = lba[ix[0], ix[1]]
        kk = lk[y, x]; lw = lba[y, x]; LN = (p.hn[LT[kk]] * lw[..., None]).sum(1); LN /= np.linalg.norm(LN, axis=1)[:, None]; q0 = (p.hi[LT[:, 1]] - p.hi[LT[:, 0]])[kk]; q1 = (p.hi[LT[:, 2]] - p.hi[LT[:, 0]])[kk]; s0 = (luv[:, 1] - luv[:, 0])[kk]; s1 = (luv[:, 2] - luv[:, 0])[kk]
        c0 = np.cross(q1, LN); c1_ = np.cross(LN, q0); Tn = c0 * s0[:, :1] + c1_ * s1[:, :1]; Bn = c0 * s0[:, 1:] + c1_ * s1[:, 1:]; sgn = np.sign((np.cross(q0, q1) * LN).sum(1))[:, None]; dd = np.maximum((Tn ** 2).sum(1), (Bn ** 2).sum(1))[:, None]; sc = sgn / np.sqrt(np.maximum(dd, 1e-20)); Tn *= sc; Bn *= sc
        A = np.stack([Tn, Bn, LN], 2); bad = np.abs(np.linalg.det(A)) < 1e-3; A[bad] = np.eye(3); ts = np.linalg.solve(A, no[..., None])[..., 0]; ts[bad] = (0, 0, 1); ts[:, 2] = np.maximum(ts[:, 2], .15); ts /= np.linalg.norm(ts, axis=1)[:, None]
        img['nrm'][y, x] = ts * .5 + .5; img['col'][y, x, :3] = np.clip(col, 0, 1); img['col'][y, x, 3] = alpha; img['orm'][y, x] = np.stack([np.clip(t.ao ** p.aow, 0, 1), np.clip(np.broadcast_to(rough, len(x)), .04, 1), np.broadcast_to(metal, len(x)) * np.ones(len(x))], 1); done |= msk; print(f'  {p.name}: {len(x)} texels, {t.mm:.2f} mm each, {time.time() - t0:.1f}s', flush=True)
    for a in ('col', 'nrm', 'orm'): keepa = img[a][..., 3].copy() if a == 'col' else None; img[a] = M.fill(img[a], done); 
    out = {}
    for a, v in img.items():
        if ss > 1: v = v.reshape(size, ss, size, ss, -1).mean((1, 3))
        if a == 'nrm': q = v * 2 - 1; q /= np.linalg.norm(q, axis=2, keepdims=True); v = q * .5 + .5
        out[a] = Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA' if a == 'col' else 'RGB')
    return out

def simplify(p):
    """Low meshes are subsets of the middle mesh's vertices (which are the first vertices of the fine one)."""
    T, fi, co = M.tris_of(p.F); uv = p.A[fi[:, None], co]; key = np.concatenate([T.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 8192)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); vid = T.ravel()[first]; vuv = uv.reshape(-1, 2)[first]; idx = inv.reshape(-1, 3)
    P = p.hi[vid]; ext = np.ptp(p.V[np.unique(p.F)], axis=0).max(); W = np.asarray(p.W)[vid]; order = np.argsort(-W, 1)[:, :1]
    att = np.concatenate([p.hn[vid], vuv], 1).astype('f'); lock = np.zeros(len(vid), np.uint8) if p.lock is None else p.lock[vid].astype(np.uint8); f = f'{WORK}/job-{os.getpid()}.bin'
    b = P.astype('f').tobytes() + att.tobytes() + lock.tobytes(); b += b'\0' * (-len(b) % 4); at = len(b); open(f, 'wb').write(b + idx.astype('<u4').tobytes())
    json.dump(dict(verts=len(vid), attrs=5, weights=[.35 * p.keepw] * 3 + [.5] * 2, indexAt=at, count=idx.size, targets=[int(p.tris), max(4, int(p.tris * p.far))]), open(f + '.json', 'w'))
    subprocess.run(['node', 'studio/people/simplify.mjs', f], check=True, capture_output=True); r = open(f + '.out', 'rb').read(); out = []; o = 0
    for _ in range(2): n = struct.unpack('<I', r[o:o + 4])[0]; out.append(np.frombuffer(r, '<u4', n, o + 4).reshape(-1, 3).astype(int)); o += 4 + n * 4
    for e in ('', '.json', '.out'): os.remove(f + e)
    p.vid, p.vuv, p.lod = vid, vuv, out; p.low = (vid[out[0]], None); p.lowuv = vuv[out[0]]; return p

OUTER = ('cardigan', 'coat', 'jacket', 'waistcoat')
def bury(parts, reach=.045, poke=.012):
    """Leaves out what lies wholly under cloth, so that nothing can come through a sleeve or a blouse when somebody moves.
    Covered: cloth close outside, or cloth of a later (outer) layer just inside, which means this one has already come through."""
    from mathutils.bvhtree import BVHTree
    T = {}
    for i, p in enumerate(parts):
        if getattr(p, 'cloth', False): F = p.F; t = np.r_[F[:, :3], F[F[:, 2] != F[:, 3]][:, [0, 2, 3]]]; T[i] = BVHTree.FromPolygons(p.hi[:len(p.V)].tolist(), t.tolist())
    for i, p in enumerate(parts):
        if p.card or not T or not (p.name in ('head', 'arms', 'feet', 'torso') or getattr(p, 'cloth', False) and any(parts[j].name in OUTER for j in T if j != i)): continue
        vs = np.unique(p.vid[np.unique(np.concatenate([l.ravel() for l in p.lod]))]); cov = np.zeros(len(p.hi), bool)
        for v in vs:
            o, n = p.hi[v], p.hn[v]
            for j, t in T.items():
                if j == i or (getattr(p, 'cloth', False) and parts[j].name not in OUTER): continue      # a shirt hangs outside the trousers: only a coat hides other clothes
                q, m, _, d = t.ray_cast((o - n * .0005).tolist(), n.tolist(), reach)
                if q is not None and m @ m > 0 and np.dot(m, n) > .2: cov[v] = True; break
                if j > i or not getattr(p, 'cloth', False):
                    q, m, _, d = t.ray_cast((o + n * .0005).tolist(), (-n).tolist(), poke)
                    if q is not None and np.dot(m, n) > .5: cov[v] = True; break
        # a few uncovered points in the middle of covered ones are cloth pinching, not an opening
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        t = p.vid[p.lod[0]]; e = np.r_[t[:, :2], t[:, 1:], t[:, [2, 0]]]; e = e[~cov[e].any(1)]; N = len(cov); _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (N, N)), False); size = np.bincount(lab, minlength=N)
        near = np.zeros(N); a = np.r_[t[:, :2], t[:, 1:], t[:, [2, 0]]]; np.add.at(near, lab[a[~cov[a[:, 0]] & cov[a[:, 1]], 0]], 1); np.add.at(near, lab[a[~cov[a[:, 1]] & cov[a[:, 0]], 1]], 1)
        cov[vs] |= (size[lab[vs]] <= 16) & (near[lab[vs]] >= size[lab[vs]])
        out = []
        for l in p.lod:
            t = p.vid[l]; edge = np.zeros(len(p.hi), bool); edge[t[~cov[t].all(1)].ravel()] = True; out.append(l[~(cov[t] & ~edge[t]).all(1)])
        if len(out[0]) < 8: out = [out[0], out[0]]
        print(f'  under cloth: {p.name} {len(p.lod[0])} -> {len(out[0])}, far {len(p.lod[1])} -> {len(out[1])}'); p.lod = out

def glb(path, parts, bones, J, img, extra):
    """bones: list of (name, parent index). J: joint positions in Blender axes. Writes game axes: (x, y, z) -> (x, z, -y)."""
    g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); nb = len(bones); P, Nn, UV, Wt, Jt, C = [], [], [], [], [], []; lods = [[], []]; names = sorted({m for p in parts for m in p.morphs}); Mo = {m: [] for m in names}; off = 0
    for p in parts:
        used = np.unique(np.concatenate([l.ravel() for l in p.lod])); mp = np.full(len(p.vid), -1); mp[used] = np.arange(len(used)) + off; v = p.vid[used]; W = np.zeros((len(v), nb)); w = np.asarray(p.W)[v]; W[:, :w.shape[1]] = w; top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True); q = np.floor(tw * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); top[q == 0] = 0
        P.append(g(p.hi[v])); Nn.append(g(p.hn[v])); UV.append(np.stack([p.vuv[used][:, 0], 1 - p.vuv[used][:, 1]], 1)); Wt.append(q); Jt.append(top); C.append(np.tile([p.tint * 16, p.detail * 16, min(255, int(p.uvm * 32)), 255], (len(v), 1)))
        for m in names: Mo[m].append(g(p.morphs[m][v]) if m in p.morphs else np.zeros((len(v), 3)))
        for i in (0, 1): lods[i].append(mp[p.lod[i]])
        off += len(used)
    P, Nn, UV, Wt, Jt, C = map(np.concatenate, (P, Nn, UV, Wt, Jt, C)); I0, I1 = np.concatenate(lods[0]), np.concatenate(lods[1]); Jg = g(np.asarray(J)); buf = bytearray(); views, acc = [], []
    def put(a, typ, comp, target=None, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        b = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), **({'target': target} if target else {})}); buf.extend(b); acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(acc) - 1
    Nn /= np.linalg.norm(Nn, axis=1)[:, None] + 1e-9; A = dict(POSITION=put(P.astype('<f4'), 'VEC3', 5126, 34962, mm=True), NORMAL=put(Nn.astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=put(UV.astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=put(Jt.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=put(Wt.astype('u1'), 'VEC4', 5121, 34962, True), COLOR_0=put(C.astype('u1'), 'VEC4', 5121, 34962, True))
    tg = [{'POSITION': put(np.concatenate(Mo[m]).astype('<f4'), 'VEC3', 5126, 34962, mm=True)} for m in names]; prim = lambda I, t: {'attributes': A, 'indices': put(I.astype('<u4').ravel(), 'SCALAR', 5125, 34963), 'material': 0, **({'targets': t} if t else {})}
    meshes = [{'name': 'lod0', 'primitives': [prim(I0, tg)], **({'weights': [0] * len(names), 'extras': {'targetNames': names}} if names else {})}, {'name': 'lod1', 'primitives': [prim(I1, None)]}]
    ibm = np.tile(np.eye(4), (nb, 1, 1)); ibm[:, 3, :3] = -Jg; ib = put(ibm.astype('<f4').reshape(nb, 16), 'MAT4', 5126); im = []
    for a in ('col', 'nrm', 'orm'):
        o = io.BytesIO(); img[a].save(o, 'PNG')
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(o.getvalue())}); buf.extend(o.getvalue()); im.append({'bufferView': len(views) - 1, 'mimeType': 'image/png', 'name': a})
    nodes = [{'name': n, 'translation': (Jg[i] - (Jg[q] if q >= 0 else 0)).tolist(), **({'children': [j for j, (_, r) in enumerate(bones) if r == i]} if any(r == i for _, r in bones) else {})} for i, (n, q) in enumerate(bones)]
    nodes += [{'name': 'lod0', 'mesh': 0, 'skin': 0}, {'name': 'lod1', 'mesh': 1, 'skin': 0}]; js = {'asset': {'version': '2.0', 'generator': 'liftman people'}, 'scene': 0, 'scenes': [{'nodes': [0, nb, nb + 1]}], 'nodes': nodes, 'meshes': meshes, 'skins': [{'joints': list(range(nb)), 'inverseBindMatrices': ib, 'skeleton': 0}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}], 'images': im, 'textures': [{'source': i} for i in range(3)],
          'materials': [{'name': 'person', 'alphaMode': 'MASK', 'alphaCutoff': .4, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}], 'extras': extra}
    while len(buf) % 4: buf.append(0)
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf)); print(path, len(P), 'verts', len(I0), 'tris', len(I1), 'far tris', {p.name: len(p.lod[0]) for p in parts})

def build(who, parts, s, chains=(), extra=None, size=1024, ss=1, rays=44):
    for p in parts: assert np.isfinite(p.hi).all(), p.name + ' has broken vertices'
    """chains: extra bones as (name, parent name, joint position)."""
    bones = [(n, int(q)) for n, q in zip(rig.NAMES, rig.PARENT)]; J = [*s.J]; ix = dict(rig.ID)
    for n, q, j in chains: ix[n] = len(bones); bones.append((n, ix[q])); J.append(np.array(j, float))
    pack(parts, size); [simplify(p) for p in parts]; img = bake(parts, size, ss, rays); bury(parts); parts = [p for p in parts if len(p.lod[0])]; out = f'{WORK}/glb/{who}.glb'; glb(out, parts, bones, np.array(J), img, dict(who=who, eyes=[s.er['L'], s.er['R']], **(extra or {})))
    for a, i in img.items(): i.save(f'{WORK}/glb/{who}-{a}.png')
    os.makedirs('assets/people', exist_ok=True); r = subprocess.run(['node', 'tools/optimize.mjs', out, f'assets/people/{who}.glb', '--tex', str(size), '--quality', '86', '--keep'], capture_output=True, text=True); print(r.stdout[-300:], r.stderr[-800:])
