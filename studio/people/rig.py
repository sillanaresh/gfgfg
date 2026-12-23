"""Step 2. One skeleton for everybody: where the joints sit in the base body, which vertices they follow when the body changes shape, and skin weights.
bl studio/people/rig.py   ->  .context/work/people/rig.npz"""
import sys; sys.path.insert(0, 'studio')
import numpy as np
from scipy.sparse import csr_matrix, diags
from scipy.sparse.csgraph import dijkstra
from people import mesh as M

# name, parent. Everything the animation touches comes first; cloth and hair chains are added per person after these.
SPINE = [('hips', None), ('spine1', 'hips'), ('spine2', 'spine1'), ('chest', 'spine2'), ('neck', 'chest'), ('head', 'neck'), ('jaw', 'head'), ('eyeL', 'head'), ('eyeR', 'head')]
SIDE = [('clav', 'chest'), ('uarm', 'clav'), ('farm', 'uarm'), ('hand', 'farm'), ('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'), ('toe', 'foot'), ('uarmT', 'uarm'), ('farmT', 'farm')]
FING = ['thumb', 'index', 'middle', 'ring', 'pinky']
BONES = SPINE + [(n + s, p + (s if p not in ('chest', 'hips') else '')) for s in 'LR' for n, p in SIDE] + [(f'{f}{k}{s}', f'{f}{k-1}{s}' if k > 1 else f'hand{s}') for s in 'LR' for f in FING for k in (1, 2, 3)]
NAMES = [b[0] for b in BONES]; ID = {n: i for i, n in enumerate(NAMES)}; PARENT = np.array([-1 if p is None else ID[p] for _, p in BONES])

J0 = dict(hips=(0, .0, .925), spine1=(0, .012, 1.03), spine2=(0, .018, 1.135), chest=(0, .02, 1.25), neck=(0, .012, 1.40), head=(0, -.02, 1.475), jaw=(0, -.055, 1.512), eyeL=(.0329, -.1221, 1.5541),
          clavL=(.022, -.012, 1.365), uarmL=(.182, .022, 1.345), farmL=(.2745, .022, 1.085), handL=(.362, -.036, .876), thighL=(.092, .003, .865), shinL=(.128, .004, .462), footL=(.148, .052, .082), toeL=(.186, -.075, .022))
TIPS = dict(thumb=(9921, (.026, .056, .092)), index=(9871, (.022, .044, .084)), middle=(9888, (.023, .049, .092)), ring=(9840, (.022, .047, .088)), pinky=(9901, (.019, .037, .070)))

def base():
    d = np.load('.context/work/people/base.npz'); return d, (d['male'] + d['female']) / 2

def joints(N0, F0):
    e = M.edges_of(F0); w = np.linalg.norm(N0[e[:, 0]] - N0[e[:, 1]], axis=1); G = csr_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(N0),) * 2)
    J = dict(J0); D = {f: dijkstra(G, indices=t) for f, (t, _) in TIPS.items()}; own = np.stack([D[f] for f in FING]).argmin(0)
    for i, f in enumerate(FING):
        t, (d3, d2, d1) = TIPS[f]; ring = lambda a: N0[(np.abs(D[f] - a) < .0045) & (own == i)].mean(0)
        a, b = ring(d3), ring(d2); J[f'{f}3L'], J[f'{f}2L'] = a, b; u = (b - a) / np.linalg.norm(b - a); J[f'{f}1L'] = b + u * (d1 - d2) + (np.array([-.004, .004, 0]) if f != 'thumb' else np.array([-.006, .006, .004]))
        J[f'{f}4L'] = N0[t]                           # tip, only used for bone direction
    J['uarmTL'] = (np.array(J['uarmL']) + J['farmL']) / 2; J['farmTL'] = (np.array(J['farmL']) + J['handL']) / 2
    out = {}
    for n in NAMES + [f'{f}4{s}' for f in FING for s in 'LR']: v = np.array(J[n[:-1] + 'L'] if n[-1] in 'LR' and n not in J else J[n], float); out[n] = v * ([-1, 1, 1] if n.endswith('R') else [1, 1, 1])
    return out

TAIL = dict(hips='spine1', spine1='spine2', spine2='chest', chest='neck', neck='head', clavL='uarmL', uarmL='farmL', farmL='handL', handL='middle1L', thighL='shinL', shinL='footL', footL='toeL')
def tail(n, J):
    if n == 'head': return J[n] + [0, 0, .15]
    if n.startswith('toe'): return J[n] + [0.02 if n[-1] == 'L' else -.02, -.07, 0]
    if n[:-2] in FING: return J[f'{n[:-2]}{int(n[-2]) + 1}{n[-1]}']
    k = n if n in TAIL else n[:-1] + 'L'; t = TAIL[k]; return J[t if n in TAIL else t[:-1] + 'R']

def follow(N0, J, W):
    """For each joint, the vertices whose average movement it copies."""
    A = np.zeros((len(NAMES), len(N0)), 'f')
    for i, n in enumerate(NAMES):
        r = {'hips': .16, 'spine1': .15, 'spine2': .16, 'chest': .17, 'neck': .08, 'head': .08}.get(n, .075 if n[:5] in ('uarmL', 'uarmR', 'thigh') else .06 if 'shin' in n or 'farm' in n or 'foot' in n else .035 if n[:4] in ('hand', 'toeL', 'toeR', 'clav') else .016)
        if n.startswith('eye'): r = .02
        d = np.linalg.norm(N0 - J[n], axis=1); own = W[:, i] + (W[:, PARENT[i]] if PARENT[i] >= 0 else 0); w = np.exp(-(d / r) ** 2 * 1.5) * (.02 + own); A[i] = w / w.sum()
    return A

if __name__ == '__main__':
    import bpy, blkit
    d, N = base(); F0 = d['F0'].astype(int); N0 = N[:10582]; J = joints(N0, F0); blkit.clean(); sc = bpy.context.scene
    me = bpy.data.meshes.new('b'); me.from_pydata(N0.tolist(), [], [f[:3] if f[2] == f[3] else f for f in F0.tolist()]); o = bpy.data.objects.new('b', me); sc.collection.objects.link(o)
    ad = bpy.data.armatures.new('a'); a = bpy.data.objects.new('a', ad); sc.collection.objects.link(a); bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
    skip = lambda n: n.startswith('eye') or n == 'jaw' or n[:-1] in ('uarmT', 'farmT')
    for n, p in BONES:
        if skip(n): continue
        b = ad.edit_bones.new(n); b.head = J[n]; b.tail = tail(n, J)
        if p: b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a
    bpy.ops.object.parent_set(type='ARMATURE_AUTO'); W = np.zeros((len(N0), len(NAMES)))
    for v in me.vertices:
        for g in v.groups: W[v.index, ID[o.vertex_groups[g.group].name]] = g.weight
    print('unweighted', (W.sum(1) < .01).sum(), np.round(W.sum(0), 0).tolist())
    # Left side must mirror the right: average the two.
    from scipy.spatial import cKDTree
    dm, mi = cKDTree(N0).query(N0 * [-1, 1, 1]); print('mirror err', dm.max()); swap = [ID[n[:-1] + ('R' if n[-1] == 'L' else 'L')] if n[-1] in 'LR' else i for i, n in enumerate(NAMES)]
    W = (W + W[mi][:, swap]) / 2
    np.savez('.context/work/people/rig_raw.npz', W=W, mirror=mi, **{'J_' + k: v for k, v in J.items()})

def finish():
    """Adds jaw, eyes and twist bones to the heat weights. Pure numpy; run once after __main__."""
    r = np.load('.context/work/people/rig_raw.npz'); u = np.load('.context/work/people/uv.npz'); d, N = base(); F0 = d['F0'].astype(int); N0 = N[:10582]; J = {k[2:]: r[k] for k in r if k.startswith('J_')}
    W = r['W'].copy(); L = M.laplacian(F0, len(N0)); z = N0[:, 2]; y = N0[:, 1]
    body = (z < 1.40) & ~((np.abs(N0[:, 0]) > .33) & (z < .9)) & (z > .15); S = M.smooth(W, L, 3, .7); W[body] = S[body]
    head = M.smoothstep(1.425, 1.475, z + np.maximum(0, -(y + .02)) * .25)[:, None]; k = W[:, ID['head']] + W[:, ID['neck']]; W[:, ID['head']] = k * head[:, 0]; W[:, ID['neck']] = k * (1 - head[:, 0])
    # jaw: closer over the skin to the lower lip than to the upper one
    e = M.edges_of(F0); w = np.linalg.norm(N0[e[:, 0]] - N0[e[:, 1]], axis=1); G = csr_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(N0),) * 2)
    up = np.argmin(np.linalg.norm(N0 - [0, -.156, 1.491], axis=1)); lo = np.argmin(np.linalg.norm(N0 - [0, -.154, 1.478], axis=1)); Du, Dl = dijkstra(G, indices=[up, lo])
    line = M.smoothstep(.012, -.012, z - (1.484 + (y + .138) * .32)); near = M.smoothstep(.055, .025, np.minimum(Du, Dl)); lip = M.smoothstep(-.006, .006, Du - Dl)
    jaw = (near * lip + (1 - near) * line) * M.smoothstep(-.035, -.075, y) * M.smoothstep(1.405, 1.445, z + (-.09 - y) * .3); jaw = M.smooth(jaw, L, 2, .5) * (1 - near) + jaw * near
    W[:, ID['jaw']] = W[:, ID['head']] * jaw; W[:, ID['head']] *= 1 - jaw; nk = W[:, ID['neck']] * jaw * .8; W[:, ID['jaw']] += nk; W[:, ID['neck']] -= nk
    for s in 'LR':
        a, b, c = J['uarm' + s], J['farm' + s], J['hand' + s]; t = np.clip((N0 - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); k = W[:, ID['uarm' + s]] * (1 - M.smoothstep(.08, .7, t)); W[:, ID['uarmT' + s]] = k; W[:, ID['uarm' + s]] -= k
        t = np.clip((N0 - b) @ (c - b) / ((c - b) @ (c - b)), 0, 1); k = W[:, ID['farm' + s]] * M.smoothstep(.15, .85, t); W[:, ID['farmT' + s]] = k; W[:, ID['farm' + s]] -= k
    W /= W.sum(1, keepdims=True); A = follow(N0, J, W); near = np.exp(-(np.minimum(Du, Dl) / .02) ** 2)
    np.savez('.context/work/people/rig.npz', W=W.astype('f'), A=A, J=np.stack([J[n] for n in NAMES]), tips=np.stack([J[f'{f}4{s}'] for s in 'LR' for f in FING]), Du=Du, Dl=Dl)
    print('jaw weight sum', W[:, ID['jaw']].sum().round(1))
