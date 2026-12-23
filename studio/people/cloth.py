"""Cutting and dropping clothes. Garments start as a piece of the person's own (once subdivided) skin pushed outwards, or as rings and strips, then Blender's cloth solver drops them on the body."""
import numpy as np, bpy
from people import mesh as M, rig, sculpt as S
N1 = S.N[:S.S1.N]; F1 = S.S1.F; W1 = S.S1.linear(S.RIG['W']); LAP1 = M.laplacian(F1, len(N1)); I = rig.ID

U1 = S.S1.loops(S.U0); _r = S.REGION[S.S1.faceof]
# Cutting pattern: which panel each bit of skin belongs to. Panels are sewn along the sides, the shoulders and the legs, never down the front.
_panel = {'chest': 1, 'belly': 1, 'back': 2, 'loin': 2, 'thighL': 3, 'shinL': 3, 'ankleL': 3, 'hamL': 4, 'calfL': 4, 'heelL': 4, 'thighR': 5, 'shinR': 5, 'ankleR': 5, 'hamR': 6, 'calfR': 6, 'heelR': 6, 'armL': 7, 'wristL': 7, 'armR': 8, 'wristR': 8, 'footL': 9, 'footR': 10}
PANEL = np.array([_panel.get(r, _panel.get(r[:-1], 0)) for r in _r])

class Piece:
    """A bit of cloth: V where it is now, Q where that bit of cloth sat on the neutral body (for stripes and hems), W skin weights, U loop UVs in metres of cloth."""
    def __init__(s, V, F, Q=None, W=None, U=None, G=None, **more): s.V, s.F, s.Q, s.W, s.U = np.asarray(V, float), np.asarray(F, int), Q, W, U; s.G = np.zeros(len(s.F), int) if G is None else G; s.more = more
    def cut(s, phi):
        """Keep the part where phi > 0, slicing the quads along phi = 0 so hems are clean."""
        V, F, U = s.V, s.F, s.U; keep = phi > 0; c = keep[F].sum(1); full = F[c == 4]; part = np.where((c > 0) & (c < 4))[0]
        n = len(V); new = {}; nv, nq, nw, nf, nu, ng = [], [], [], [], [], []
        for f in part:
            poly, pu = [], []
            for i in range(4):
                a, b = F[f, i], F[f, (i + 1) % 4]
                if a == b: continue
                if keep[a]: poly.append(a); pu.append(None if U is None else U[f, i])
                if keep[a] != keep[b]:
                    k = (min(a, b), max(a, b)); t = phi[k[0]] / (phi[k[0]] - phi[k[1]]); t = min(max(t, .02), .98)
                    if k not in new: new[k] = n + len(nv); nv.append(V[k[0]] * (1 - t) + V[k[1]] * t); nq.append(s.Q[k[0]] * (1 - t) + s.Q[k[1]] * t); nw.append(s.W[k[0]] * (1 - t) + s.W[k[1]] * t)
                    poly.append(new[k]); tt = t if a == k[0] else 1 - t; pu.append(None if U is None else U[f, i] * (1 - tt) + U[f, (i + 1) % 4] * tt)
            if len(poly) < 3: continue
            if len(poly) == 5: nf += [[poly[0], poly[1], poly[2], poly[3]], [poly[0], poly[3], poly[4], poly[4]]]; nu += [[pu[0], pu[1], pu[2], pu[3]], [pu[0], pu[3], pu[4], pu[4]]]; ng += [s.G[f]] * 2
            else: ng.append(s.G[f]); poly += [poly[-1]] * (4 - len(poly)); pu += [pu[-1]] * (4 - len(pu)); nf.append(poly); nu.append(pu)
        F2 = np.concatenate([full, np.array(nf, int).reshape(-1, 4)]); U2 = None if U is None else np.concatenate([U[c == 4], np.array(nu, float).reshape(-1, 4, 2)])
        V2 = np.concatenate([V, np.array(nv).reshape(-1, 3)]); Q2 = np.concatenate([s.Q, np.array(nq).reshape(-1, 3)]); W2 = np.concatenate([s.W, np.array(nw).reshape(-1, s.W.shape[1])]); V3, F3, used = M.compact(V2, F2); return Piece(V3, F3, Q2[used], W2[used], U2, np.r_[s.G[c == 4], np.array(ng, int)], **{k: v for k, v in s.more.items() if np.ndim(v) == 0})
    def loops(s):
        """Boundary loops as lists of vertex indices, in face winding order."""
        a = s.F; b = np.roll(a, -1, 1); ok = a != b; e = np.stack([a[ok], b[ok]], 1); have = set(map(tuple, e.tolist())); nxt = {}
        for i, j in e.tolist():
            if (j, i) not in have: nxt.setdefault(i, []).append(j)
        out = []
        while nxt:
            st = next(iter(nxt)); L = [st]; cur = st
            while cur in nxt:
                n = nxt[cur].pop(); 
                if not nxt[cur]: del nxt[cur]
                if n == st: break
                L.append(n); cur = n
            out.append(L)
        return sorted(out, key=len, reverse=True)
    def normals(s): return M.normals(s.V, s.F)
    def rims(s, thick=.003, turn=.014, loops=None, taper=1.0):
        """Folds every free edge inwards so the cloth has an edge you can see. Adds two rings per loop; `rim` marks them (1 edge, 2 inside)."""
        rim = s.more.get('rim', np.zeros(len(s.V))); NV = s.normals()
        for L in (loops or s.loops()):
            L = np.array(L); n = len(L); f = {}
            P = s.V[L]; tan = np.roll(P, -1, 0) - np.roll(P, 1, 0); tan /= np.linalg.norm(tan, axis=1)[:, None] + 1e-9; nn = NV[L]; inn = np.cross(nn, tan)    # points back into the cloth
            k = len(s.V); A = P - nn * thick; B = A + inn * turn * taper - nn * .001; s.V = np.r_[s.V, A, B]; s.Q = np.r_[s.Q, s.Q[L], s.Q[L]]; s.W = np.r_[s.W, s.W[L], s.W[L]]; rim = np.r_[rim, np.ones(n), np.full(n, 2.)]
            for a in s.more:
                if a != 'rim': s.more[a] = np.r_[s.more[a], s.more[a][L], s.more[a][L]]
            i = np.arange(n); j = (i + 1) % n; q1 = np.stack([L[j], L[i], k + i, k + j], 1); q2 = np.stack([k + j, k + i, k + n + i, k + n + j], 1); s.F = np.r_[s.F, q1, q2]; s.G = np.r_[s.G, np.full(2 * n, -1)]
            if s.U is not None:
                l = np.r_[0, np.cumsum(np.linalg.norm(P[j] - P[i], axis=1))]; a, b = l[:-1], l[1:]; z = np.zeros(n); uv = lambda y0, y1: np.stack([np.stack([b, z + y0], 1), np.stack([a, z + y0], 1), np.stack([a, z + y1], 1), np.stack([b, z + y1], 1)], 1); o = np.array([5 + 3 * np.random.default_rng(n).random(), 0]); s.U = np.concatenate([s.U, uv(turn + thick, turn) + o, uv(turn, 0) + o])
        s.more['rim'] = rim; return s
    def measure(s, **names):
        """Distance of every bit of cloth to a hem. names: attribute -> function picking loops by the centre of the loop on the neutral body."""
        from scipy.spatial import cKDTree
        L = s.loops()
        for a, pick in names.items():
            pts = [np.concatenate([s.V[l] * (1 - k) + s.V[l[1:] + l[:1]] * k for k in (0, .33, .66)]) for l in L if pick(s.Q[l].mean(0))]; s.more[a] = cKDTree(np.concatenate(pts)).query(s.V)[0] if pts else np.full(len(s.V), 9.)
        return s
    def join(s, *others):
        for o in others:
            k = len(s.V); s.V = np.r_[s.V, o.V]; s.F = np.r_[s.F, o.F + k]; s.G = np.r_[s.G, o.G]; s.Q = np.r_[s.Q, o.Q]; s.W = np.r_[s.W, o.W]
            if s.U is not None: s.U = np.concatenate([s.U, o.U])
            for a in set(s.more) | set(o.more): s.more[a] = np.r_[s.more.get(a, np.zeros(k)), o.more.get(a, np.zeros(len(o.V)))]
        return s

def skin(P, ease=.012, where=None):
    """The body's own surface, pushed out, as cloth. where = function of neutral position and weights giving a field; > 0 is kept."""
    P1 = P[:len(N1)]; p = Piece(P1 + M.normals(P1, F1) * (ease if np.ndim(ease) == 0 else ease[:, None]), F1, N1.copy(), W1.copy(), U1, PANEL)
    return p if where is None else p.cut(where)

def along(a, b, Q): a, b = S.RIG['J'][I[a]], S.RIG['J'][I[b]]; u = b - a; return (Q - a) @ u / (u @ u)          # 0 at joint a, 1 at joint b
arm = lambda n: W1[:, [I[n + 'L'], I[n + 'R']]].sum(1)
ARMW = sum(W1[:, i] for i, n in enumerate(rig.NAMES) if n[:-1] in ('uarm', 'uarmT', 'farm', 'farmT', 'hand') or n[:-2] in rig.FING); LEGW = sum(W1[:, i] for i, n in enumerate(rig.NAMES) if n[:-1] in ('thigh', 'shin', 'foot', 'toe'))

def crew(Q, front=-.040, back=.020, side=.060):
    """Round neckline: a tilted cut from the pit of the throat to the nape, heights measured from the neck joint. Above 0 is cloth."""
    x, y, z = np.asarray(Q).T; j = S.RIG['J'][I['neck']]; return j[2] + front + np.clip((y + .068) / .105, -.3, 1.1) * (back - front) + np.maximum(0, np.abs(x) - side) * .7 - z

def top_field(sleeve=.55, neck=1.372, neckv=.0, hem=.80, wide=.075, slope=.55, round_=None):
    """Where a shirt covers the body: sleeve = how far down the arm (1 = elbow, 2 = wrist), hem height, neck hole."""
    side = N1[:, 0] > 0; t = np.where(side, along('uarmL', 'farmL', N1), along('uarmR', 'farmR', N1)); t2 = 1 + np.where(side, along('farmL', 'handL', N1), along('farmR', 'handR', N1)); isarm = ARMW > .5
    a = np.where(isarm & (np.abs(N1[:, 0]) > .2), sleeve - np.where((t > 1) | (t2 > 1.02), np.maximum(t2, t * .2), t), 1) * .26
    x, y, z = N1.T; r = np.hypot(x / 1.0, (y + .012 + (z - neck) * .55) / .95); cyl = np.where(z > neck - .09, r - wide - (z - neck) * -.35, 1); nk = np.where(z > neck + .05, -1, np.maximum(cyl, neck - neckv * np.maximum(0, -(y + .02)) / .07 - z + np.abs(x) * 0 - (y + .01) * -slope * .5))
    if round_ is not None: nk = np.where(isarm & (np.abs(x) > .2), 1, crew(N1, *round_))
    leg = z - hem; leg = np.where(isarm & (np.abs(x) > .2), 1, leg)
    return np.minimum(np.minimum(a, nk), leg)

def bottom_field(waist=.985, hem=.10, hemR=None):
    x, y, z = N1.T; h = np.where(x > 0, hem, hem if hemR is None else hemR); f = np.minimum(waist - z, z - h); return np.where((ARMW > .35) | ((np.abs(x) > .3) & (z < 1.0)), -1, f)

def weight_from_body(V, P, k=6, power=2):
    """Skin weights for loose cloth: average of the nearest bits of body."""
    from scipy.spatial import cKDTree
    P1 = P[:len(N1)]; d, i = cKDTree(P1).query(V, k=k); w = 1 / (d + .004) ** power; w /= w.sum(1, keepdims=True); return (W1[i] * w[..., None]).sum(1)

def drop(p, P, pin=None, frames=50, stiff=12, bend=.4, mass=.25, grow=0.0, dist=.0025, quality=7, damp=6, gravity=1.0, friction=8, selfc=False, extra=(), pressure=0, rest=None, sew=None):
    """Runs the cloth solver and puts the result back in p.V. `extra`: more pieces to collide with. grow > 0 cuts the cloth larger than the body, which is what makes folds."""
    sc = bpy.context.scene; sc.gravity = (0, 0, -9.81 * gravity); made = []
    def ob(n, V, F): me = bpy.data.meshes.new(n); me.from_pydata(V.tolist(), [], [f[:3] if f[2] == f[3] else f for f in F.tolist()]); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); made.append(o); return o
    b = ob('body', P[:len(N1)], F1); m = b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = dist; b.collision.thickness_inner = .02; b.collision.cloth_friction = friction
    for e in extra: x = ob('x', e.V, e.F); x.modifiers.new('c', 'COLLISION'); x.collision.thickness_outer = dist; x.collision.thickness_inner = .01; x.collision.cloth_friction = friction
    c = ob('cloth', p.V, p.F)
    if rest is not None: c.shape_key_add(name='Basis'); k = c.shape_key_add(name='rest'); k.data.foreach_set('co', rest.ravel())
    m = c.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = quality; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * .4; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = damp; s.shear_damping = damp; s.bending_damping = .6; s.air_damping = 1.5
    if rest is not None: s.rest_shape_key = c.data.shape_keys.key_blocks['rest']
    s.shrink_min = -grow; m.collision_settings.distance_min = dist; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = selfc; m.collision_settings.self_distance_min = dist * 1.2
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    if pin is not None:
        g = c.vertex_groups.new(name='pin'); 
        for i in np.where(pin > .001)[0]: g.add([int(i)], float(min(1, pin[i])), 'REPLACE')
        s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.0
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); e = c.evaluated_get(dg); me = e.to_mesh(); V = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', V); e.to_mesh_clear(); p.moved = np.linalg.norm(V.reshape(-1, 3) - p.V, axis=1); p.V = V.reshape(-1, 3).astype(float)
    for o in made: bpy.data.objects.remove(o)
    sc.frame_set(1); return p

def keep_out(p, P, gap=.003, times=2, extra=None):
    """Last check: any cloth inside the body comes back out."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P1 = P[:len(N1)]; t = BVHTree.FromPolygons(P1.tolist(), F1.tolist()); 
    for _ in range(times):
        for i, v in enumerate(p.V):
            c, n, _f, d = t.find_nearest(Vector(v)); h = (Vector(v) - c).dot(n)
            if h < gap: p.V[i] = np.array(c + n * gap)
    return p

def unwrap(p, method='MINIMUM_STRETCH', groups=True):
    """Flattens the cloth into its panels, in metres. Seams go where panels meet and where the skin's own map was cut, except down the middle."""
    faces = np.where(p.G >= 0)[0]; V, F, used = M.compact(p.V, p.F[faces]); G = p.G[faces]; U = None if p.U is None else p.U[faces]
    me = bpy.data.meshes.new('u'); me.from_pydata(V.tolist(), [], [f[:3] if f[2] == f[3] else f for f in F.tolist()]); o = bpy.data.objects.new('u', me); bpy.context.scene.collection.objects.link(o)
    ed = {}
    for i, f in enumerate(F.tolist()):
        for k in range(4):
            a, b = f[k], f[(k + 1) % 4]
            if a != b: ed.setdefault((min(a, b), max(a, b)), []).append((i, k, a < b))
    seam = set()
    for e, L in ed.items():
        if len(L) != 2: continue
        (i, k, d), (j, l, _) = L
        if G[i] != G[j]: seam.add(e)
        elif U is not None and groups:
            mid = abs(V[e[0], 0]) < .012 and abs(V[e[1], 0]) < .012
            if not mid and np.abs(U[i, k] - U[j, (l + 1) % 4]).max() + np.abs(U[i, (k + 1) % 4] - U[j, l]).max() > .02: seam.add(e)
    for e in me.edges: e.use_seam = tuple(sorted(e.vertices)) in seam
    me.uv_layers.new(name='u'); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method=method, fill_holes=False, margin=0, **({'iterations': 30, 'no_flip': True} if method == 'MINIMUM_STRETCH' else {})); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); st = np.array([q.loop_start for q in me.polygons]); n = np.array([q.loop_total for q in me.polygons]); hu = np.stack([uv[np.minimum(st + i, st + n - 1)] for i in range(4)], 1)
    bpy.data.objects.remove(o); out = np.zeros((len(p.F), 4, 2)) if p.U is None else np.array(p.U, float); out[faces] = hu; p.U = out; return metric(p)

def metric(p):
    """Scales every UV island to its real size."""
    from people.headuv import islands
    isl = islands(p.F, np.round(p.U, 5)); P = p.V; f = p.F; A = .5 * np.linalg.norm(np.cross(P[f[:, 2]] - P[f[:, 0]], P[f[:, 3]] - P[f[:, 1]]), axis=1); u = p.U
    a = .5 * np.abs((u[:, 2, 0] - u[:, 0, 0]) * (u[:, 3, 1] - u[:, 1, 1]) - (u[:, 3, 0] - u[:, 1, 0]) * (u[:, 2, 1] - u[:, 0, 1])); k = np.sqrt(np.bincount(isl, A) / np.maximum(np.bincount(isl, a), 1e-12)); p.U = u * k[isl][:, None, None]; return p
