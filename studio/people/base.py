"""Step 1. Turns the Blender Studio realistic bodies (CC0) into one shared topology saved as arrays: coarse mesh, twice subdivided mesh, UVs, eyes.
bl studio/people/base.py"""
import sys, os; sys.path.insert(0, 'studio')
import bpy, numpy as np, blkit
OUT = '.context/work/people/base.npz'
SRC = '.context/dl/humans/x/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'

def arrays(me):
    v = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', v)
    q = np.zeros(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', q)
    s = np.zeros(len(me.polygons), 'i'); me.polygons.foreach_get('loop_start', s); n = np.zeros(len(me.polygons), 'i'); me.polygons.foreach_get('loop_total', n)
    uv = np.zeros(len(me.loops) * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uv)
    return v.reshape(-1, 3), q, s, n, uv.reshape(-1, 2)

def level(o, k):
    for m in o.modifiers:
        if m.type == 'MULTIRES': m.uv_smooth = 'NONE'; m.levels = m.sculpt_levels = m.render_levels = k
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = o.evaluated_get(dg); me = e.to_mesh(); a = arrays(me); e.to_mesh_clear(); return a

blkit.clean()
obs = {o.name: o for o in blkit.append(SRC, lambda n: n.startswith('GEO-body_male_realistic') or n.startswith('GEO-body_female_realistic'))}
out = {}
for sex in ('male', 'female'):
    o = obs[f'GEO-body_{sex}_realistic']
    for k in (0, 2):
        v, q, s, n, uv = level(o, k); print(sex, k, v.shape, 'quads only', (n == 4).all(), 'min', v.min(0), 'max', v.max(0))
        out[f'{sex}{k}_v'], out[f'{sex}{k}_q'], out[f'{sex}{k}_uv'], out[f'{sex}{k}_n'] = v, q, uv, n
    for side in 'LR':
        e = obs[f'GEO-body_{sex}_realistic.eye.{side}']; v, q, s, n, uv = arrays(e.data)
        M = np.array(o.matrix_world.inverted() @ e.matrix_world) if e.parent is None else np.array(e.matrix_parent_inverse @ e.matrix_basis)
        out[f'{sex}_eye{side}'] = v @ M[:3, :3].T + M[:3, 3]; out['eye_q'], out['eye_n'], out['eye_uv'] = q, n, uv; print('eye', side, out[f'{sex}_eye{side}'].mean(0))

# Put everything in one vertex order of our own: coarse vertices first, then edge middles, face centres, twice.
from people import mesh as M
from scipy.spatial import cKDTree
def quads(q, n): st = np.r_[0, np.cumsum(n)[:-1]]; F = np.stack([q[np.minimum(st + i, st + n - 1)] for i in range(4)], 1); return F, st
F0, st = quads(out['male0_q'], out['male0_n']); U0 = np.stack([out['male0_uv'][np.minimum(st + i, st + out['male0_n'] - 1)] for i in range(4)], 1)
S1 = M.Subdiv(F0, 10582); U1 = S1.loops(U0); S2 = M.Subdiv(S1.F, S1.N); U2 = S2.loops(U1); print('split', S2.N, len(S2.F))
res = {'F0': F0, 'U0': U0}
for sex in ('male', 'female'):
    q0 = out[f'{sex}0_q'].astype(np.int64); u0 = out[f'{sex}0_uv']
    ub = out[f'{sex}2_uv'].reshape(-1, 4, 2); qb = out[f'{sex}2_q'].reshape(-1, 4)
    Fs, sts = quads(out[f'{sex}0_q'], out[f'{sex}0_n']); Us = np.stack([u0[np.minimum(sts + i, sts + out[f'{sex}0_n'] - 1)] for i in range(4)], 1)
    s1 = M.Subdiv(Fs, 10582); s2 = M.Subdiv(s1.F, s1.N); us = s2.loops(s1.loops(Us))
    d, ix = cKDTree(ub.mean(1)).query(us.mean(1)); print(sex, 'face match', d.max(), len(np.unique(ix)) == len(ix))
    # corners inside each matched face
    D = np.linalg.norm(us[:, :, None] - ub[ix][:, None], axis=3); c = D.argmin(2); print('  corner match', D.min(2).max())
    vm = np.full(s2.N, -1); vm[s2.F] = qb[ix][np.arange(len(ix))[:, None], c]; P2 = out[f'{sex}2_v'][vm]
    # Edges are numbered by vertex pair, so they agree already. Second-level face centres depend on where each loop starts: line them up by their corners.
    key = lambda F: {tuple(sorted(f)): i for i, f in enumerate(F.tolist())}
    ks = key(s1.F); m = S2.N - len(S1.F); P2 = np.r_[P2[:m], P2[m + np.array([ks[tuple(sorted(f))] for f in S1.F.tolist()])]]
    res[sex] = P2; res[f'{sex}_limit_err'] = np.abs(P2[:10582] - out[f'{sex}0_v']).max(); print('  moved by smoothing', res[f'{sex}_limit_err'])
    if sex == 'female':
        mine = np.linalg.norm(P2 - S2.linear(S1.linear(out['female0_v'])), axis=1).max(); print('  order check', mine)
    for side in 'LR': res[f'{sex}_eye{side}'] = out[f'{sex}_eye{side}']
Fe, ste = quads(out['eye_q'], out['eye_n']); res['Fe'] = Fe; res['Ue'] = np.stack([out['eye_uv'][np.minimum(ste + i, ste + out['eye_n'] - 1)] for i in range(4)], 1)
os.makedirs(os.path.dirname(OUT), exist_ok=True); np.savez(OUT, **res); print('saved', OUT)
