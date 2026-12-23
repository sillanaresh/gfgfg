"""Bakes the building's light. One command, safe to rerun:
     bl studio/building/bake.py [0 1 .. 7 ext facade] [--only day,back,open,sun,lampL,lampW,lampE,geo] [--spp 256] [--encode]
Each light map gets its own passes, kept as numpy files in .context/work/building/bake, then `encode` packs them:
  day   rgb   the sky through the windows, with colour bouncing off floors and walls
  lamp  r g b landing lamps, west flat, east flat
  aux   r g b light through the cut-open front, the part of the day that comes from behind, the sun's bounce"""
import json, math, os, pickle, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import numpy as np, plan as B, layers as LY
W = B.ROOT + '/.context/work/building'; NP = W + '/bake'; OUT = B.ROOT + '/assets/building/light'; os.makedirs(NP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
PASSES = ['day', 'back', 'open', 'sun', 'lampL', 'lampW', 'lampE', 'geo']; ALL = [str(f) for f in range(8)] + ['ext', 'facade']
GLASS = ('glass', 'frost', 'stained')
def arg(k, d): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
def size_of(a): return 1024
albedo = np.array([l[2] for l in LY.LAYERS]); means = {}

def setup():
    import bpy, blkit
    blkit.clean(); sc = blkit.gpu(int(arg('--spp', 192)), False); sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5; sc.cycles.transparent_max_bounces = 16; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 6
    return bpy, sc

def mesh(bpy, name, m, mat):
    me = bpy.data.meshes.new(name); P = m['P']; n, t = len(P), len(m['idx']); me.vertices.add(n); me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype('f4').ravel()); me.loops.add(t * 3); me.polygons.add(t)
    idx = m['idx'].ravel(); me.loops.foreach_set('vertex_index', idx.astype('i4')); me.polygons.foreach_set('loop_start', np.arange(0, t * 3, 3, dtype='i4')); me.update()
    if 'luv' in m: uv = me.uv_layers.new(name='light'); uv.data.foreach_set('uv', m['luv'][idx].astype('f4').ravel())
    lay = np.minimum(m['layer'], len(albedo) - 1); glow = m['layer'] >= 40; col = np.clip(m['tint'] * np.where(glow[:, None], .7, 1) * np.maximum(albedo[lay] if len(albedo) else 1, 0), 0, .9)
    at = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[col, np.ones(n)].astype('f4').ravel())
    me.polygons.foreach_set('use_smooth', np.zeros(t, bool)); me.validate(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(mat); return ob

def parts(m):
    """Splits off what shines, so a globe does not shut in its own lamp."""
    g = m['layer'][m['idx'][:, 0]] >= 40
    return [(m if not g.any() else {**m, 'idx': m['idx'][~g]}, False)] + ([({**m, 'idx': m['idx'][g]}, True)] if g.any() else [])
def unseen(o): [setattr(o, v, False) for v in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow', 'visible_volume_scatter')]

def material(bpy, name, image=None, clear=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; s = nt.nodes.new('ShaderNodeBsdfTransparent' if clear else 'ShaderNodeBsdfDiffuse'); nt.links.new(a.outputs[0], s.inputs[0]); nt.links.new(s.outputs[0], out.inputs[0])
    if image: t = nt.nodes.new('ShaderNodeTexImage'); t.image = image; nt.nodes.active = t; t.select = True
    return m

def world(bpy, sc, kind):
    """kind: all, back, front, none. Sky a little brighter overhead, as under cloud."""
    w = bpy.data.worlds.new(kind); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1)
    if kind == 'none': bg.inputs[1].default_value = 0; return
    g = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Generated'], s.inputs[0])
    def math_(op, a, b): n = nt.nodes.new('ShaderNodeMath'); n.operation = op; [nt.links.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return n.outputs[0]
    up = math_('ADD', math_('MULTIPLY', math_('MAXIMUM', s.outputs[2], 0.0), .3), .85); lit = math_('GREATER_THAN', s.outputs[2], -.02) if kind != 'front' else 1.0; v = math_('MULTIPLY', up, lit)
    if kind == 'back': v = math_('MULTIPLY', v, math_('GREATER_THAN', s.outputs[1], 0.0))
    if kind == 'front': v = math_('MULTIPLY', v, math_('LESS_THAN', s.outputs[1], 0.0))
    nt.links.new(v, bg.inputs[1])

def lamp_objects(bpy, f, room):
    """Where the lamps hang. The rooms team's own lamps, from their manifest, win over the default."""
    out = []
    if room == 'landing':
        for g in (f - 1, f, f + 1):
            if not 0 <= g < 8: continue
            for x, y, z, kind, p in B.lamps(g): out.append((x, B.FLOOR_Y[g] + y - (.12 if kind != 'tube' else .05), z, p, .55 if kind == 'tube' else .09, kind))
            s = B.stair_lamp(g)
            if s: out.append((s[0], B.FLOOR_Y[g] + s[1], s[2] + .1, s[4], .06, 'bulkhead'))
    else:
        import rooms
        mine = rooms.lamps(f, room) or ([B.room_lamp(f, room)] if B.room_lamp(f, room) else [])
        for x, y, z, kind, p in mine: out.append((x, B.FLOOR_Y[f] + y, z, p, .1, kind))
    obs = []
    for i, (x, y, z, p, r, kind) in enumerate(out):
        l = bpy.data.lights.new('lamp', 'AREA' if kind == 'tube' else 'POINT'); l.energy = p * 100
        if kind == 'tube': l.shape = 'RECTANGLE'; l.size, l.size_y = 1.15, .05; l.spread = math.pi
        else: l.shadow_soft_size = r
        o = bpy.data.objects.new('lamp', l); o.location = (x, -z, y); bpy.context.scene.collection.objects.link(o); obs.append(o)
    return obs

def bake(names, passes):
    bpy, sc = setup(); model = pickle.load(open(W + '/model.pkl', 'rb')); img = {}; obs = {}; plain = material(bpy, 'plain'); clear = material(bpy, 'clear', clear=True)
    import rooms
    for key, m in list(model.items()) + rooms.models():
        a, g = str(key[0]), key[1]
        if g in ('glass', 'frost') or g.startswith('wed'): continue
        if a == 'doors': continue
        for q, shines in parts(m):
            o = mesh(bpy, f'{a}/{g}', q, clear if g == 'stained' else plain); obs[(a, g + ('*' if shines else ''))] = o
            if shines or g.startswith('decal'): unseen(o)
    ground = bpy.data.meshes.new('ground'); ground.from_pydata([(-60, -80, -.47), (60, -80, -.47), (60, -.3, -.47), (-60, -.3, -.47), (-60, 6.6, -1), (60, 6.6, -1), (60, 60, -1), (-60, 60, -1)], [], [(0, 1, 2, 3), (4, 5, 6, 7)]); gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.2, .2, .19, 1); gm.node_tree.nodes['Principled BSDF'].inputs[1].default_value = 0; ground.materials.append(gm); sc.collection.objects.link(bpy.data.objects.new('ground', ground))
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = math.pi; sun.data.angle = .02
    from mathutils import Vector
    sun.rotation_euler = Vector((-.30, -.82, .48)).to_track_quat('Z', 'Y').to_euler()
    facade = [o for (a, g), o in obs.items() if a == 'facade']
    for a in names:
        S = size_of(a); mine = [o for (b, g), o in obs.items() if b == a and g not in GLASS]
        if not mine: continue
        im = bpy.data.images.new('bake', S, S, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; m = material(bpy, 'bake', im)
        for o in mine: o.data.materials[0] = m
        for ps in passes:
            t = time.time(); lamps = []; world(bpy, sc, {'day': 'all', 'back': 'back', 'open': 'front'}.get(ps, 'none')); filt = {'DIRECT', 'INDIRECT'}
            for o in facade: o.hide_render = ps == 'open'
            if a == 'facade' and ps == 'open': continue
            if ps == 'sun': sc.collection.objects.link(sun); filt = {'INDIRECT'}
            if ps.startswith('lamp'):
                room = {'L': 'landing', 'W': 'west', 'E': 'east'}[ps[-1]]
                if a in ('ext', 'facade'): lamps = [l for f in range(8) for l in lamp_objects(bpy, f, room)] if room == 'landing' else []
                else: lamps = lamp_objects(bpy, int(a), room)
                if not lamps: np.save(f'{NP}/{a}-{ps}.npy', np.zeros((S, S, 3), 'f4')); continue
            bpy.ops.object.select_all(action='DESELECT')
            for o in mine: o.hide_render = False; o.select_set(True)
            bpy.context.view_layer.objects.active = mine[0]; keep = sc.cycles.samples; b = sc.render.bake; b.margin = 3; b.margin_type = 'EXTEND'; b.use_clear = True
            if ps == 'geo':
                sc.cycles.samples = 1; geo(bpy, m, 'position'); bpy.ops.object.bake(type='EMIT'); A = read(im, S); geo(bpy, m, 'normal'); bpy.ops.object.bake(type='EMIT'); N = read(im, S); np.save(f'{NP}/{a}-geo.npy', np.concatenate([A, N], -1)); geo(bpy, m, None)
            else:
                sc.cycles.samples = keep * (2 if ps in ('day', 'back') else 1); bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt); np.save(f'{NP}/{a}-{ps}.npy', read(im, S))
            sc.cycles.samples = keep
            for l in lamps: bpy.data.objects.remove(l)
            if ps == 'sun': sc.collection.objects.unlink(sun)
            print(f'{a:7} {ps:6} {time.time() - t:5.1f}s', flush=True)
        for o in facade: o.hide_render = False
        for o in mine: o.data.materials[0] = plain
        bpy.data.images.remove(im)
def read(im, S): a = np.empty(S * S * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(S, S, 4)[::-1, :, :3].copy()
def geo(bpy, m, what):
    nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    if what is None: nt.links.new(next(n for n in nt.nodes if n.type == 'BSDF_DIFFUSE').outputs[0], out.inputs[0]); return
    e = nt.nodes.get('geo') or nt.nodes.new('ShaderNodeEmission'); e.name = 'geo'; g = nt.nodes.get('g') or nt.nodes.new('ShaderNodeNewGeometry'); g.name = 'g'; mp = nt.nodes.get('m') or nt.nodes.new('ShaderNodeVectorMath'); mp.name = 'm'; mp.operation = 'MULTIPLY_ADD'; k, o = ((.01,) * 3, (.5,) * 3) if what == 'position' else ((.5,) * 3, (.5,) * 3); mp.inputs[1].default_value = k; mp.inputs[2].default_value = o
    nt.links.new(g.outputs['Position' if what == 'position' else 'True Normal'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], out.inputs[0])

def denoise(files):
    """Intel's denoiser through the compositor, one picture at a time."""
    import bpy, blkit
    for path in files:
        a = np.load(path); S = a.shape[0]
        if a.max() <= 0: np.save(path.replace('.npy', '-d.npy'), a); continue
        blkit.clean(); sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = S; sc.render.resolution_percentage = 100; im = bpy.data.images.new('n', S, S, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((S, S, 1), 'f4')], -1).astype('f4').ravel()); im.update(); f = W + '/tmp-n.exr'; im.filepath_raw = f; im.file_format = 'OPEN_EXR'; im.save()
        sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear(); i = nt.nodes.new('CompositorNodeImage'); i.image = bpy.data.images.load(f); i.image.colorspace_settings.name = 'Non-Color'; d = nt.nodes.new('CompositorNodeDenoise'); c = nt.nodes.new('CompositorNodeComposite'); nt.links.new(i.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], c.inputs[0])
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; o = W + '/tmp-d.exr'; sc.render.filepath = o; bpy.ops.render.render(write_still=True)
        r = bpy.data.images.load(o); r.colorspace_settings.name = 'Non-Color'; q = np.empty(S * S * 4, 'f4'); r.pixels.foreach_get(q); np.save(path.replace('.npy', '-d.npy'), q.reshape(S, S, 4)[::-1, :, :3])

def encode(names):
    from PIL import Image
    import wear
    bj = B.ROOT + '/assets/building/bake.json'; man = json.load(open(bj)) if os.path.exists(bj) else dict(maps={}); lum = lambda a: a @ np.array([.2126, .7152, .0722]); tot = 0
    def get(a, p):
        for s in ('-d', ''):
            f = f'{NP}/{a}-{p}{s}.npy'
            if os.path.exists(f): return np.maximum(np.load(f), 0)
        return np.zeros((size_of(a),) * 2 + (3,), 'f4')
    def put(a, k, img, q): f = f'{OUT}/{a}-{k}.webp'; Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, method=6); return os.path.getsize(f)
    for a in names:
        if not os.path.exists(f'{NP}/{a}-day.npy'): continue
        day = get(a, 'day'); s = put(a, 'day', np.sqrt(day), 86); s += put(a, 'lamp', np.sqrt(np.stack([lum(get(a, 'lamp' + c)) for c in 'LWE'], -1) / 4), 86); s += put(a, 'aux', np.sqrt(np.stack([lum(get(a, p)) for p in ('open', 'back', 'sun')], -1)), 84); k = ['day', 'lamp', 'aux']
        if os.path.exists(f'{NP}/{a}-geo.npy'): s += put(a, 'wear', wear.paint(a, np.load(f'{NP}/{a}-geo.npy'), day), 72); k.append('wear')
        man['maps'][a] = k; tot += s; print(f'{a:7} {s // 1024} KB   day {lum(day).mean():.3f} lamp {lum(get(a, "lampL")).mean():.3f} open {lum(get(a, "open")).mean():.3f} sun {lum(get(a, "sun")).mean():.4f}')
    json.dump(man, open(bj, 'w'), separators=(',', ':')); print('total', tot // 1024, 'KB')

if __name__ == '__main__':
    names = [n for n in sys.argv[1:] if n in ALL] or ALL; ps = arg('--only', None); ps = ps.split(',') if ps else PASSES
    if '--encode' not in sys.argv: bake(names, ps); denoise([f'{NP}/{a}-{p}.npy' for a in names for p in ps if p != 'geo' and os.path.exists(f'{NP}/{a}-{p}.npy')])
    encode(names)
