"""Real people's movement, moved onto our skeleton. Reads BVH files as plain text. Game axes here: Y up, +Z is the way the person faces, +X is their left."""
import numpy as np, re
BONES = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'head'] + [n + s for s in 'LR' for n in ('clav', 'uarm', 'farm', 'hand', 'thigh', 'shin', 'foot', 'toe')]
PAR = {'hips': None, 'spine1': 'hips', 'spine2': 'spine1', 'chest': 'spine2', 'neck': 'chest', 'head': 'neck', **{a + s: (b + s if b not in ('chest', 'hips') else b) for s in 'LR' for a, b in (('clav', 'chest'), ('uarm', 'clav'), ('farm', 'uarm'), ('hand', 'farm'), ('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'), ('toe', 'foot'))}}
NEXT = {'clav': 'uarm', 'uarm': 'farm', 'farm': 'hand', 'thigh': 'shin', 'shin': 'foot', 'foot': 'toe'}
XS = {'hips': 'Hips', 'spine1': 'Chest', 'spine2': 'Chest2', 'chest': 'Chest4', 'neck': 'Neck', 'head': 'Head', **{a + s[0]: s + b for s in ('Left', 'Right') for a, b in (('clav', 'Collar'), ('uarm', 'Shoulder'), ('farm', 'Elbow'), ('hand', 'Wrist'), ('thigh', 'Hip'), ('shin', 'Knee'), ('foot', 'Ankle'), ('toe', 'Toe'))}}
CMU = {'hips': 'Hips', 'spine1': 'LowerBack', 'spine2': 'Spine', 'chest': 'Spine1', 'neck': 'Neck', 'head': 'Head', **{a + s[0]: s + b for s in ('Left', 'Right') for a, b in (('clav', 'Shoulder'), ('uarm', 'Arm'), ('farm', 'ForeArm'), ('hand', 'Hand'), ('thigh', 'UpLeg'), ('shin', 'Leg'), ('foot', 'Foot'), ('toe', 'ToeBase'))}}

def rest():
    """Our joints on the neutral body, game axes."""
    from people import rig; d = np.load('.context/work/people/rig.npz'); J = d['J']; return {n: np.array([J[i, 0], J[i, 2], -J[i, 1]]) for n, i in rig.ID.items()}

def read(path):
    s = open(path).read(); h, m = s.split('MOTION'); names, par, off, chan, st = [], [], [], [], []; tok = h.split(); i = 0
    while i < len(tok):
        t = tok[i]
        if t in ('ROOT', 'JOINT'): names.append(tok[i + 1]); par.append(st[-1] if st else -1); off.append(None); chan.append([]); cur = len(names) - 1; i += 2
        elif t == 'End': cur = -2; i += 2
        elif t == '{': st.append(cur); i += 1
        elif t == '}': st.pop(); i += 1
        elif t == 'OFFSET':
            if cur >= 0: off[cur] = [float(x) for x in tok[i + 1:i + 4]]
            i += 4
        elif t == 'CHANNELS': n = int(tok[i + 1]); chan[cur] = tok[i + 2:i + 2 + n]; i += 2 + n
        else: i += 1
    L = m.strip().split('\n'); dt = float(L[1].split(':')[1]); D = np.array([l.split() for l in L[2:] if l.strip()], dtype=np.float64); return names, par, np.array(off), chan, D, dt

def rot(axis, a):
    c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a); m = {'X': [o, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, o, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, o]}[axis]; return np.stack(m, -1).reshape(a.shape + (3, 3))
def between(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
yaw_only = lambda d: np.array([d[0], 0, d[2]])

def load(path, fps=30, a=0, b=None):
    """World rotations of our bones (frames, bones, 3, 3), hip position in leg lengths, joint positions of the source in leg lengths."""
    names, par, off, chan, D, dt = read(path); ix = {n: i for i, n in enumerate(names)}; MAP = CMU if 'LowerBack' in ix else XS; step = 1 / fps / dt; T = len(D); fr = np.arange(0, T - 1, step); 
    if b: fr = fr[(fr * dt >= a) & (fr * dt < b)]
    elif a: fr = fr[fr * dt >= a]
    D = D[np.round(fr).astype(int)]; F = len(D); W = [None] * len(names); P = [None] * len(names); k = 0
    for i, n in enumerate(names):
        R = np.tile(np.eye(3), (F, 1, 1)); t = np.tile(off[i], (F, 1))
        for c in chan[i]:
            v = D[:, k]; k += 1
            if c.endswith('position'): t = t.copy(); t[:, 'XYZ'.index(c[0])] = v + (0 if par[i] < 0 else off[i]['XYZ'.index(c[0])])
            else: R = R @ rot(c[0], np.radians(v))
        if par[i] < 0: W[i], P[i] = R, t
        else: W[i] = W[par[i]] @ R; P[i] = P[par[i]] + (W[par[i]] @ t[..., None])[..., 0]
    Z = np.zeros((len(names), 3))
    for i in range(len(names)): Z[i] = off[i] * (par[i] >= 0) + (Z[par[i]] if par[i] >= 0 else 0)
    J = rest(); out = np.zeros((F, len(BONES), 3, 3)); g = lambda n: Z[ix[MAP[n]]]
    leg = np.linalg.norm(g('shinL') - g('thighL')) + np.linalg.norm(g('footL') - g('shinL'))
    for j, n in enumerate(BONES):
        A = np.eye(3); base = n[:-1] if n[-1] in 'LR' else n
        if base in NEXT:
            c = NEXT[base] + n[-1]; dm, ds = J[c] - J[n], g(c) - g(n)
            A = between(yaw_only(dm), yaw_only(ds)) if base == 'foot' else between(dm, ds)
        elif base == 'hand': c = 'farm' + n[-1]; A = between(J[n] - J[c], g(n) - g(c))
        elif base == 'toe': c = 'foot' + n[-1]; A = between(yaw_only(J[n] - J[c]), yaw_only(g(n) - g(c)))
        out[:, j] = W[ix[MAP[n]]] @ A
    pos = {n: P[ix[MAP[n]]] / leg for n in BONES}; return dict(R=out, hip=(pos['thighL'] + pos['thighR']) / 2, pos=pos, fps=fps)

def heading(R):
    """Which way the hips face, in radians round Y."""
    f = R[:, 0, :, 2]; return np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
def turn(a): return rot('Y', np.asarray(a, float))

def fk(R, hip, J=None):
    """Joint positions on our own neutral skeleton. hip = middle of the hip joints in leg lengths."""
    J = J or rest(); leg = np.linalg.norm(J['shinL'] - J['thighL']) + np.linalg.norm(J['footL'] - J['shinL']); P = {}; ix = {n: i for i, n in enumerate(BONES)}
    for n in BONES:
        p = PAR[n]
        if p is None: P[n] = hip * leg - (R[:, 0] @ ((J['thighL'] + J['thighR']) / 2 - J['hips']))
        else: P[n] = P[p] + R[:, ix[p]] @ (J[n] - J[p])
    return P, leg

def quat(R):
    """Rotation matrices to quaternions (x, y, z, w), made continuous over time."""
    m = R; q = np.empty(m.shape[:-2] + (4,)); t = np.stack([1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2], 1 + m[..., 0, 0] + m[..., 1, 1] + m[..., 2, 2]], -1); k = t.argmax(-1)
    Q = np.stack([np.stack([t[..., 0], m[..., 0, 1] + m[..., 1, 0], m[..., 2, 0] + m[..., 0, 2], m[..., 2, 1] - m[..., 1, 2]], -1), np.stack([m[..., 0, 1] + m[..., 1, 0], t[..., 1], m[..., 1, 2] + m[..., 2, 1], m[..., 0, 2] - m[..., 2, 0]], -1), np.stack([m[..., 2, 0] + m[..., 0, 2], m[..., 1, 2] + m[..., 2, 1], t[..., 2], m[..., 1, 0] - m[..., 0, 1]], -1), np.stack([m[..., 2, 1] - m[..., 1, 2], m[..., 0, 2] - m[..., 2, 0], m[..., 1, 0] - m[..., 0, 1], t[..., 3]], -1)], -2)
    q = np.take_along_axis(Q, k[..., None, None], -2)[..., 0, :]; q /= np.linalg.norm(q, axis=-1, keepdims=True)
    for i in range(1, len(q)): f = (q[i] * q[i - 1]).sum(-1) < 0; q[i][f] *= -1
    return q
def local(R): ix = {n: i for i, n in enumerate(BONES)}; return np.stack([R[:, i] if PAR[n] is None else np.swapaxes(R[:, ix[PAR[n]]], 1, 2) @ R[:, i] for i, n in enumerate(BONES)], 1)

def strip(frames, path, cols=16, size=150, view=0, labels=None):
    """Stick figures side by side, for the eye. frames: list of {joint: xyz}."""
    from PIL import Image, ImageDraw
    n = len(frames); rows = (n + cols - 1) // cols; im = Image.new('RGB', (cols * size, rows * size), 'white'); d = ImageDraw.Draw(im); ca, sa = np.cos(view), np.sin(view)
    for i, P in enumerate(frames):
        ox, oy = (i % cols) * size + size / 2, (i // cols + 1) * size - 12; c = P['hips']; pr = lambda p: (ox + ((p[0] - c[0]) * ca + (p[2] - c[2]) * sa) * size * .52, oy - p[1] * size * .52)
        for b in BONES:
            if PAR[b]: d.line([pr(P[PAR[b]]), pr(P[b])], fill=(200, 60, 40) if b[-1] == 'L' and b[:-1] else (40, 70, 160) if b[-1] == 'R' else (40, 40, 40), width=2)
        d.line([(ox - size / 2, oy), (ox + size / 2, oy)], fill=(200, 200, 200)); d.text((ox - size / 2 + 3, oy - size + 14), str(labels[i] if labels else i), fill=(0, 0, 0))
    im.save(path)
