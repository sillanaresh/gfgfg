"""Cuts, loops, cleans and packs the motion.  python studio/people/clips.py  ->  assets/people/clips.json + clips.bin (int16)
Each frame: hip offset x, y, z (leg lengths / 8192) then 22 local rotations as x, y, z of a unit quaternion with w >= 0 (/ 32767)."""
import sys, json; sys.path.insert(0, 'studio')
import numpy as np
from people import mocap as K
FPS = 30; ROOT = '.context/dl/'
def src(f): return ROOT + ('cmu/' if f[0].isdigit() else 'style100/') + f + '.bvh'

def slerp(q, w):
    """Part w (array) of the rotation q (…,4), from nothing."""
    q = q * np.where(q[..., 3:] < 0, -1, 1); a = np.arccos(np.clip(q[..., 3], -1, 1)); s = np.sin(a); k = np.where(s < 1e-6, w, np.sin(a * w) / np.maximum(s, 1e-9)); return np.concatenate([q[..., :3] * k[..., None], np.cos(a * w)[..., None]], -1)
def mul(a, b):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0); return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)
inv = lambda q: q * [-1, -1, -1, 1]
def ease(x): return x * x * (3 - 2 * x)

def close(q, hip, spread=1.0):
    """Makes the last frame flow into the first: the gap is shared out over the whole loop."""
    n = len(q); w = np.linspace(0, 1, n); d = mul(q[0], inv(q[-1])); out = np.stack([mul(slerp(d, np.full(22, x)), q[i]) for i, x in enumerate(w)]); return out[:-1], (hip + w[:, None] * (hip[0] - hip[-1]))[:-1]

def contacts(P, leg, speed, fps=FPS):
    """When each foot is down. Uses ankle and ball of the foot in world space, returns a boolean per foot."""
    out = []
    for s in 'LR':
        a, t = P['foot' + s] / leg, P['toe' + s] / leg; va = np.linalg.norm(np.gradient(a, axis=0), axis=1) * fps; vt = np.linalg.norm(np.gradient(t, axis=0), axis=1) * fps; low = np.minimum(a[:, 1] - np.percentile(a[:, 1], 4), t[:, 1] - np.percentile(t[:, 1], 4)); c = (np.minimum(va, vt) < max(.24, speed * .30)) & (low < .06); c = np.convolve(np.r_[c[:1], c, c[-1:]].astype(float), np.ones(3) / 3, 'valid') > .5; out.append(c)
    return np.array(out)

def spans(c):
    """Contact as [start, end] in 0..1 round the loop, longest first."""
    n = len(c); 
    if c.all(): return [[0, 1]]
    if not c.any(): return []
    st = [i for i in range(n) if c[i] and not c[i - 1]]; r = []
    for i in st:
        j = i
        while c[j % n]: j += 1
        if j - i > 3: r.append([round(i / n, 4), round(j / n, 4)])
    return r

def ground(d):
    """Puts the soles on the floor: removes slow vertical drift between their legs and ours."""
    P, leg = K.fk(d['R'], d['hip']); J = K.rest(); f = np.min([P['foot' + s][:, 1] - J['footL'][1] for s in 'LR'] + [P['toe' + s][:, 1] - J['toeL'][1] for s in 'LR'], axis=0) / leg; k = 9; f = np.convolve(np.r_[[f[0]] * k, f, [f[-1]] * k], np.ones(2 * k + 1) / (2 * k + 1), 'valid'); d['hip'] = d['hip'] - np.stack([0 * f, f, 0 * f], 1); return d

def walk(f, cycles=2, want=None, fast=False):
    """The straightest, best matching stretch of `cycles` strides in a long take."""
    d = ground(K.load(src(f), FPS)); R, hip = d['R'], d['hip']; h = K.heading(R); vel = np.gradient(hip[:, [0, 2]], axis=0) * FPS; sp = np.linalg.norm(vel, axis=1); P, leg = K.fk(R, hip); go = np.arctan2(vel[:, 0], vel[:, 1]); fw = np.stack([np.sin(h), np.cos(h)], 1); L = ((P['footL'] - P['hips'])[:, [0, 2]] * fw).sum(1); L = np.convolve(L, np.ones(3) / 3, 'same')
    hit = [i for i in range(60, len(L) - 60) if L[i] > L[i - 1] and L[i] >= L[i + 1] and L[i] == L[max(0, i - 8):i + 9].max() and sp[i] > .12]; Q = K.quat(K.local(np.einsum('nij,nbjk->nbik', K.turn(-h), R))); ms = np.median(sp[hit]) if want is None else want; best = (1e9,)
    for k in range(len(hit) - cycles):
        a, b = hit[k], hit[k + cycles]; n = b - a
        if n < 18 * cycles or n > 75 * cycles: continue
        gaps = np.diff(hit[k:k + cycles + 1]); s = np.linalg.norm(hip[b, [0, 2]] - hip[a, [0, 2]]) / n * FPS; mis = (1 - np.abs((Q[a] * Q[b]).sum(-1))).sum() * 8 + np.abs(hip[a, 1] - hip[b, 1]) * 20; bend = np.abs(h[b] - h[a]) + np.ptp(h[a:b] - np.linspace(h[a], h[b], n)) * .3; c = mis + bend * 3 + abs(s - ms) / ms * 3 + np.ptp(gaps) * .1
        if c < best[0]: best = (c, a, b, s)
    c, a, b, s = best; seg = slice(a, b + 1); n = b - a; t = np.arange(n + 1) / n; dirn = hip[b, [0, 2]] - hip[a, [0, 2]]; run = np.arctan2(*dirn); base = np.linspace(h[a], h[b], n + 1); mean = (h[seg] - base).mean(); face = base + mean; off = (run - face.mean() + np.pi) % (2 * np.pi) - np.pi; off = off if abs(off) < .6 else 0
    R2 = np.einsum('nij,nbjk->nbik', K.turn(-(face + off * 0)), R[seg]); path = hip[a] + t[:, None] * (hip[b] - hip[a]); res = hip[seg] - path; res[:, 1] = hip[seg, 1]; res = np.einsum('nij,nj->ni', K.turn(-face), res); cL, cR = contacts(P, leg, s); q, hp = close(K.quat(K.local(R2)), res); hp[:, [0, 2]] -= hp[:, [0, 2]].mean(0); w = np.arange(n); return dict(q=q, hip=hp, speed=s, loop=True, foot=[spans(cL[a:b]), spans(cR[a:b])], note=f'cost {c:.2f} frames {n}')

def still(f, dur=8, a=3, b=None, fps=15, still_feet=True):
    """A quiet loop: standing or sitting, feet where they are."""
    d = ground(K.load(src(f), FPS, a, b)); R, hip = d['R'], d['hip']; h = K.heading(R); P, leg = K.fk(R, hip); Q = K.quat(K.local(R)); n = int(dur * FPS); mv = sum(np.linalg.norm(np.gradient(P['foot' + s], axis=0), axis=1) for s in 'LR') * FPS; cs = np.r_[0, np.cumsum(mv)]; best = (1e9,)
    n = min(n, len(R) - 2)
    for s in range(0, len(R) - n, 3):
        for e in range(s + int(n * .75), min(s + n, len(R) - 1), 4):
            c = (1 - np.abs((Q[s] * Q[e]).sum(-1))).sum() * 30 + np.linalg.norm(hip[s] - hip[e]) * 12 + (cs[e] - cs[s]) / FPS * (3 if still_feet else 0) - (e - s) / FPS * .02
            if c < best[0]: best = (c, s, e)
    c, s, e = best; m = np.unwrap(h[s:e + 1]).mean(); Rq = np.einsum('ij,nbjk->nbik', K.turn(-m), R[s:e + 1]); hp = (hip[s:e + 1] - [*hip[s:e + 1].mean(0)]) @ K.turn(-m).T; ft = (P['footL'][s:e].mean(0) + P['footR'][s:e].mean(0)) / 2 / leg; mid = (hip[s:e + 1].mean(0) - ft) @ K.turn(-m).T; hp = hp + [mid[0], hip[s:e + 1, 1].mean(), mid[2]]; q, hp = close(K.quat(K.local(Rq)), hp); k = max(1, FPS // fps); return dict(q=q[::k], hip=hp[::k], speed=0, loop=True, fps=fps, foot=[[[0, 1]], [[0, 1]]], note=f'cost {c:.2f} {a + s / FPS:.1f}-{a + e / FPS:.1f}s')

def once(f, a, b, face='start', fps=30):
    """A single action, played once. The hips are kept relative to the feet at the start."""
    d = ground(K.load(src(f), FPS, a, b)); R, hip = d['R'], d['hip']; h = K.heading(R); m = h[0] if face == 'start' else h[-1] if face == 'end' else np.median(h); P, leg = K.fk(R, hip); i = 0 if face != 'end' else -1; ft = (P['footL'][i] + P['footR'][i]) / 2 / leg; T = K.turn(-m); hp = (hip - [ft[0], 0, ft[2]]) @ T.T; cL, cR = contacts(P, leg, .5); k = max(1, FPS // fps); return dict(q=K.quat(K.local(np.einsum('ij,nbjk->nbik', T, R)))[::k], hip=hp[::k], speed=0, loop=False, fps=fps, foot=[spans(cL), spans(cR)], note=f'{len(R)} frames')

LIST = {
  # walks: every named person has their own
  **{'walk_' + n: ('walk', f) for n, f in dict(neutral='Neutral_FW', stick='WalkingStickRight_FW', stiff='Stiff_FW', skip='Skip_FW', rushed='Rushed_FW', proud='Proud_FW', raised='RaisedRightArm_FW', strut='Strutting_FW', graceful='GracefulArms_FW', old='Old_FW', heavy='Heavyset_FW', pockets='HandsInPockets_FW', shoulders='SwingShoulders_FW', bent='BentForward_FW', behind='ArmsBehindBack_FW', back='LeanBack_FW', folded='ArmsFolded_FW', monk='Monk_FW', hips='WiggleHips_FW').items()},
  'run_neutral': ('walk', 'Neutral_FR'), 'run_rushed': ('walk', 'Rushed_FR'), 'run_child': ('walk', 'Elated_FR'),
  **{'idle_' + n: ('still', f) for n, f in dict(neutral='Neutral_ID', stick='WalkingStickRight_ID', stiff='Stiff_ID', behind='ArmsBehindBack_ID', proud='Proud_ID', rushed='Rushed_ID', akimbo='Akimbo_ID', graceful='GracefulArms_ID', raised='RaisedRightArm_ID', strut='Strutting_ID', pockets='HandsInPockets_ID', old='Old_ID', heavy='Heavyset_ID', back='LeanBack_ID', folded='ArmsFolded_ID', monk='Monk_ID', lookup='LookUp_ID', bent='BentForward_ID').items()},
  'wait_teen': ('still', '137_19', 9, 1, 45), 'wait_bus': ('still', '40_10', 9, 2, 50), 'wait_lady': ('still', '137_23', 8, 1, 38), 'wait_strong': ('still', '137_41', 8, 14, 45), 'wait_bus2': ('still', '40_11', 9, 2, 48),
  'sit_down': ('once', '143_18', .55, 1.95, 'end'), 'sit_up': ('once', '143_18', 2.15, 3.05, 'start'), 'sit_down_old': ('once', '114_05', 15.9, 18.6, 'end'), 'sit_up_old': ('once', '114_05', 13.2, 15.4, 'start'),
  'sit_a': ('still', '13_04', 4, 33, 37.8), 'sit_b': ('still', '114_05', 8, 1.2, 6.5), 'sit_c': ('still', '14_30', 4, 14.8, 17.3), 'floor_a': ('still', '82_05', 8, 1, 12), 'floor_down': ('once', '111_12', .7, 6.2, 'start', 15), 'floor_up': ('once', '111_06', 1, 6, 'end', 15),
  'talk_a': ('once', '19_08', 1.0, 6.4, 'mid', 30), 'talk_b': ('once', '19_08', 9.6, 17.0, 'mid', 30), 'talk_c': ('once', '18_08', 9.8, 14.2, 'mid', 30), 'wave': ('once', '113_27', .15, 2.6, 'mid'), 'laugh_a': ('once', '80_44', 1.0, 6.2, 'mid', 30), 'laugh_b': ('once', '79_70', .9, 5.2, 'mid', 30),
  'stairs_up': ('once', '83_34', 3.6, 6.9, 'mid'), 'stairs_ud': ('once', '113_19', .5, 6.2, 'mid'),
}
KIND = dict(walk=walk, still=still, once=once)
if __name__ == '__main__':
    only = sys.argv[1:]; idx, blob, at = {}, [], 0; strips, labels = [], []
    for name, (kind, *a) in LIST.items():
        if only and not any(o in name for o in only): continue
        c = KIND[kind](*a); q = c['q'] * np.where(c['q'][..., 3:] < 0, -1, 1); D = np.concatenate([np.round(np.clip(c['hip'], -3.9, 3.9) * 8192), np.round(q[..., :3].reshape(len(q), -1) * 32767)], 1).astype('<i2'); idx[name] = dict(at=at, n=len(q), fps=c.get('fps', FPS), loop=c['loop'], speed=round(float(c['speed']), 4), foot=c['foot']); blob.append(D.tobytes()); at += D.size
        print(f"{name:14s} {len(q):4d} frames {c['note']:28s} speed {c['speed']:.2f} foot {c['foot']}")
        R = np.zeros((len(q), 22, 3, 3)); x, y, z, w = np.moveaxis(c['q'], -1, 0); M = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(len(q), 22, 3, 3)
        for j, n in enumerate(K.BONES): R[:, j] = M[:, j] if K.PAR[n] is None else R[:, K.BONES.index(K.PAR[n])] @ M[:, j]
        P, _ = K.fk(R, c['hip'])
        for i in np.linspace(0, len(q) - 1, 12).astype(int): strips.append({k: v[i] for k, v in P.items()}); labels.append(f'{name} {i}' if i == 0 else str(i))
    K.strip(strips, '.context/work/people/clips.png', cols=24, size=84, view=.75, labels=labels)
    if not only: open('assets/people/clips.bin', 'wb').write(b''.join(blob)); json.dump(dict(bones=K.BONES, stride=3 + 66, clips=idx), open('assets/people/clips.json', 'w'), separators=(',', ':')); print(len(idx), 'clips', at * 2 // 1024, 'KB')
