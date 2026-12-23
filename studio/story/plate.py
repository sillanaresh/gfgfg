"""The brass plate the game opens on. Three pictures: dark, bell lit, bell pressed.
bl studio/story/plate.py [draft]"""
import sys, math, os
sys.path.insert(0, 'studio')
import bpy, blkit
from mathutils import Vector
DRAFT = 'draft' in sys.argv
FONTS = os.path.join(blkit.ROOT, '.context/dl/story-fonts')
OUT = os.path.join(blkit.ROOT, '.context/work/story')
sc = blkit.clean(); blkit.gpu(48 if DRAFT else 160)
W, H, D = 2.0, 3.0, .05            # plate, in decimetres or so. Lies in XY, faces +Z

def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree
def link(nt, a, b): nt.links.new(a, b)

def brass():
    m, nt = mat('brass'); N = nt.nodes; b = N['Principled BSDF']
    co = N.new('ShaderNodeTexCoord')
    def noise(scale, stretch=(1, 1, 1), detail=6, rough=.6, dist=0):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; link(nt, co.outputs['Object'], mp.inputs[0])
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
        link(nt, mp.outputs[0], n.inputs['Vector']); return n.outputs['Fac']
    def ramp(src, a, b_, lo=0, hi=1):
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = b_; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi; r.interpolation_type = 'SMOOTHSTEP'; link(nt, src, r.inputs[0]); return r.outputs[0]
    def op(kind, a, b_):
        o = N.new('ShaderNodeMath'); o.operation = kind; o.use_clamp = kind != 'MULTIPLY'
        for k, v in enumerate((a, b_)):
            if isinstance(v, (int, float)): o.inputs[k].default_value = v
            else: link(nt, v, o.inputs[k])
        return o.outputs[0]
    brush = noise(9, (.35, 22, 1), 8, .75)                 # polished side to side with a rag for forty years
    smear = ramp(noise(1.5, (.8, 1.2, 1), 9, .72, .25), .45, .78)
    spots = ramp(noise(26, detail=3), .66, .74)
    # Tarnish sits where the rag cannot reach: letters, screws, the rim.
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .2; ao.samples = 12
    dirt = ramp(ao.outputs['AO'], .97, .45); dirt = op('MULTIPLY', dirt, ramp(noise(7, detail=5), .2, .65, .35, 1))
    old = op('ADD', op('MULTIPLY', smear, .3), op('ADD', dirt, op('MULTIPLY', spots, .5)))
    # Two fingerprints and a thumb: rings, broken up, only in the roughness.
    prints = None
    for (x, y, ang, s) in ((.44, -.86, .5, 1), (-.5, -.55, -.7, .85), (.62, .1, .2, .9)):
        mp = N.new('ShaderNodeMapping'); mp.vector_type = 'TEXTURE'; mp.inputs['Location'].default_value = (x, y, 0); mp.inputs['Rotation'].default_value = (0, 0, ang); mp.inputs['Scale'].default_value = (.12 * s, .17 * s, 1); link(nt, co.outputs['Object'], mp.inputs[0])
        w = N.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.rings_direction = 'Z'; w.inputs['Scale'].default_value = 3.1; w.inputs['Distortion'].default_value = 1.6; w.inputs['Detail'].default_value = 1.2; link(nt, mp.outputs[0], w.inputs['Vector'])
        g = N.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; link(nt, mp.outputs[0], g.inputs[0])
        one = op('MULTIPLY', ramp(w.outputs['Fac'], .35, .65), ramp(g.outputs['Fac'], .02, .5))
        prints = one if prints is None else op('ADD', prints, one)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[6].default_value = (.66, .43, .15, 1); mix.inputs[7].default_value = (.12, .072, .03, 1); link(nt, old, mix.inputs[0]); link(nt, mix.outputs[2], b.inputs['Base Color'])
    rough = op('ADD', op('ADD', .2, op('MULTIPLY', brush, .2)), op('ADD', op('MULTIPLY', old, .32), op('MULTIPLY', prints, .22)))
    link(nt, rough, b.inputs['Roughness']); b.inputs['Metallic'].default_value = 1
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .055; bu.inputs['Distance'].default_value = .02; link(nt, brush, bu.inputs['Height'])
    dents = N.new('ShaderNodeBump'); dents.inputs['Strength'].default_value = .12; dents.inputs['Distance'].default_value = .05; link(nt, noise(2.2, detail=2), dents.inputs['Height']); link(nt, bu.outputs[0], dents.inputs['Normal'])
    bev = N.new('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = .009; link(nt, bev.outputs[0], bu.inputs['Normal'])
    link(nt, dents.outputs[0], b.inputs['Normal'])
    return m

def plain(name, col, rough=.4, metal=0, **kw):
    m, nt = mat(name); b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def enamel():
    """Cream vitreous enamel, crazed and a little yellow at the edge."""
    m, nt = mat('enamel'); N = nt.nodes; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .2
    co = N.new('ShaderNodeTexCoord'); v = N.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 7; link(nt, co.outputs['Object'], v.inputs[0])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.6; n.inputs['Detail'].default_value = 6; link(nt, co.outputs['Object'], n.inputs[0])
    r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = 0; r.inputs[2].default_value = .012; r.inputs[3].default_value = .32; r.inputs[4].default_value = 0; link(nt, v.outputs[0], r.inputs[0])
    r2 = N.new('ShaderNodeMapRange'); r2.inputs[1].default_value = .4; r2.inputs[2].default_value = .72; link(nt, n.outputs['Fac'], r2.inputs[0])
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; link(nt, r.outputs[0], a.inputs[0]); link(nt, r2.outputs[0], a.inputs[1]); a.inputs[2].default_value = 0
    a2 = N.new('ShaderNodeMath'); a2.operation = 'MULTIPLY_ADD'; link(nt, r2.outputs[0], a2.inputs[0]); a2.inputs[1].default_value = .3; link(nt, a.outputs[0], a2.inputs[2])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[6].default_value = (.92, .74, .42, 1); mix.inputs[7].default_value = (.33, .20, .08, 1); link(nt, a2.outputs[0], mix.inputs[0]); link(nt, mix.outputs[2], b.inputs['Base Color'])
    return m

BRASS, BLACK, CREAM = brass(), plain('black', (.006, .005, .005), .28), enamel()
INK = plain('ink', (.012, .01, .01), .35)

def add(me, name, m, z=0):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location.z = z
    if m: o.data.materials.clear(); o.data.materials.append(m)
    return o
def curve(pts, depth, bevel=0, res=4):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2; c.bevel_depth = bevel; c.bevel_resolution = res
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
    for p, (x, y) in zip(s.points, pts): p.co = (x, y, 0, 1)
    return c
def rounded(w, h, r, n=14):
    out = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        out += [(cx + r*math.cos(math.radians(a0 + 90*i/n)), cy + r*math.sin(math.radians(a0 + 90*i/n))) for i in range(n+1)]
    return out
def circle(r, x=0, y=0, n=96): return [(x + r*math.cos(2*math.pi*i/n), y + r*math.sin(2*math.pi*i/n)) for i in range(n)]
def half(r, y, drop=.12, n=64): return [(r*math.cos(math.pi*i/n), y + r*math.sin(math.pi*i/n)) for i in range(n+1)] + [(-r, y - drop), (r, y - drop)]
def text(s, font, size, x, y, depth, spacing=1.0, rot=0):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = bpy.data.fonts.load(os.path.join(FONTS, font)); c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = depth; c.space_character = spacing; c.resolution_u = 10
    o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); o.location = (x, y, 0); o.rotation_euler.z = rot; return o
def mesh_of(o):
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); bpy.data.objects.remove(o); return me
def cut(target, me):
    k = bpy.data.objects.new('cut', me); sc.collection.objects.link(k); k.hide_render = True
    md = target.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.object = k; md.use_self = True; k.display_type = 'WIRE'
def lathe(profile, x, y, m, n=96, name='turned'):
    vs, fs = [], []
    for r, z in profile: vs += [(x + r*math.cos(2*math.pi*i/n), y + r*math.sin(2*math.pi*i/n), z) for i in range(n)]
    for k in range(len(profile)-1):
        for i in range(n): j = (i+1) % n; fs.append((k*n+i, k*n+j, (k+1)*n+j, (k+1)*n+i))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    for p in me.polygons: p.use_smooth = True
    return add(me, name, m)

TOP = D / 2 + .012
plate = add(curve(rounded(W, H, .07), D, .012), 'plate', None); me = mesh_of(plate); plate = add(me, 'plate', BRASS)
back = add(bpy.data.meshes.new('b'), 'back', BLACK); back.data.from_pydata([(-W/2+.05, -H/2+.05, 0), (W/2-.05, -H/2+.05, 0), (W/2-.05, H/2-.05, 0), (-W/2+.05, H/2-.05, 0)], [], [(0, 1, 2, 3)]); back.location.z = TOP - .03

DY, DR = .44, .76                    # dial centre and radius
cut(plate, mesh_of(add(curve(half(DR, DY), 1), 'x', None)))
cut(plate, mesh_of(text('LIFT', 'yatra.ttf', .66, 0, -.02, 1, 1.12)))
cut(plate, mesh_of(text('Ring once.', 'laila-600.ttf', .165, 0, -1.255, 1, 1.06)))
# a scribed line all the way round, a little inside the edge
for a, b in ((.1, .112),):
    ring = bpy.data.meshes.new('ring'); o1, i1 = rounded(W-2*a, H-2*a, .04), rounded(W-2*b, H-2*b, .03); n = len(o1)
    v = [(x, y, z) for z in (-1, 1) for p in (o1, i1) for x, y in p]; f = []
    for i in range(n):
        j = (i+1) % n; f += [(i, j, n+j, n+i), (2*n+i, 3*n+i, 3*n+j, 2*n+j), (i, 2*n+i, 2*n+j, j), (n+i, n+j, 3*n+j, 3*n+i)]
    ring.from_pydata(v, [], f); ring.update(); cut(plate, ring)

face = add(curve(half(DR - .005, DY, .115), .01), 'face', CREAM, TOP - .034)
# rim of the dial, proud of the plate
pts = half(DR + .012, DY, .13); c = curve(pts, 0, .02); c.dimensions = '3D'; c.fill_mode = 'FULL'; c.splines[0].use_cyclic_u = True; rim = add(c, 'rim', BRASS, TOP + .004)
for k, s in enumerate('G123456T'):
    a = math.pi * (1 - (k + .5) / 8); r = DR - .155
    t = text(s, 'yatra.ttf', .2, r*math.cos(a), DY + r*math.sin(a), .0015, rot=(a - math.pi/2) * .85); t.location.z = TOP - .026; t.data.materials.append(INK)
    for q, (r0, r1, w) in enumerate(((DR - .055, DR - .012, .008),)):
        c = curve([(-w, r0), (w, r0), (w, r1), (-w, r1)], .003); o = add(c, 'tick', INK, TOP - .026); o.location.x = 0; o.location.y = DY; o.rotation_euler.z = a - math.pi/2
c = curve([(r*math.cos(a), r*math.sin(a)) for r, seq in ((DR - .3, range(0, 65)), (DR - .306, range(64, -1, -1))) for a in [math.pi*i/64 for i in seq]], .003); o = add(c, 'arc', INK, TOP - .026); o.location.y = DY

for sx, sy, rot in ((-1, 1, .3), (1, 1, 1.35), (-1, -1, 1.1), (1, -1, 1.62)):   # slotted screws, no two at the same angle
    x, y = sx * (W/2 - .165), sy * (H/2 - .165)
    s = lathe([(.0001, .036), (.03, .034), (.052, .024), (.062, .008), (.064, -.02)], x, y, BRASS, 48, 'screw'); s.location.z = TOP
    b = curve([(-.09, -.0085), (.09, -.0085), (.09, .0085), (-.09, .0085)], .05); k = add(b, 'slot', None); k.location = (x, y, TOP + .04); k.rotation_euler.z = rot; cut(s, mesh_of(k)); s.location.z = TOP
    d = lathe([(.0001, 0), (.05, 0)], x, y, BLACK, 24, 'dark'); d.location.z = TOP + .012

PY = -.76                              # the bell push
lathe([(.36, -.02), (.36, .012), (.345, .035), (.318, .048), (.29, .042), (.272, .05), (.258, .085), (.232, .098), (.214, .085), (.208, .02), (.208, -.02)], 0, PY, BRASS, 128, 'collar').location.z = TOP
well = lathe([(.0001, -.015), (.215, -.015)], 0, PY, BLACK, 64, 'well'); well.location.z = TOP
bone, nt = mat('bone'); b = nt.nodes['Principled BSDF']; N = nt.nodes
b.inputs['Base Color'].default_value = (.60, .50, .34, 1); b.inputs['Roughness'].default_value = .32; b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.1, .06, .03)
co = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 7; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 7, 1); link(nt, co.outputs['Object'], mp.inputs[0]); link(nt, mp.outputs[0], n.inputs[0])
cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[0].color = (.52, .40, .22, 1); cr.color_ramp.elements[1].position = .62; cr.color_ramp.elements[1].color = (.74, .60, .38, 1); link(nt, n.outputs['Fac'], cr.inputs[0]); link(nt, cr.outputs[0], b.inputs['Base Color'])
g = N.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; mp2 = N.new('ShaderNodeMapping'); mp2.vector_type = 'TEXTURE'; mp2.inputs['Scale'].default_value = (.3, .3, .3); link(nt, co.outputs['Object'], mp2.inputs[0]); link(nt, mp2.outputs[0], g.inputs[0])
em = N.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; link(nt, g.outputs['Fac'], em.inputs[0]); em.inputs[1].default_value = 0; link(nt, em.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, .5, .16, 1)
button = lathe([(.0001, .128), (.05, .127), (.1, .121), (.145, .109), (.172, .094), (.186, .074), (.19, .05), (.19, -.01)], 0, 0, bone, 128, 'button'); button.location = (0, PY, TOP)

# "Lit by nothing": one low, soft light from above left, and black everywhere else.
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
def area(loc, look, sx, sy, power, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.color = col
    o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
area((-1.9, 3.4, 3.6), (0, .3, 0), 2.6, .8, 46, (1, .86, .68))
area((.5, 1.9, 6.5), (0, .5, 0), 1.6, .5, 19, (1, .84, .62))
area((-.2, .2, 7.5), (0, -.2, 0), 3.2, .22, 7, (1, .86, .66))
area((3.6, -2.2, 2.2), (.4, -.8, 0), .4, 2.4, 6, (.62, .8, 1))
glow = bpy.data.objects.new('glow', bpy.data.lights.new('glow', 'AREA')); glow.data.shape = 'DISK'; glow.data.size = .5; glow.data.energy = 0; glow.data.color = (1, .55, .2); glow.location = (0, PY, TOP + .75); sc.collection.objects.link(glow)

cam = blkit.camera((0, 0, 9), (0, 0, 0), ortho=3.3); cam.rotation_euler = (0, 0, 0); cam.data.sensor_fit = 'VERTICAL'
sc.render.film_transparent = False
RW, RH = (480, 660) if DRAFT else (1200, 1650)
bl = os.path.join(OUT, 'plate'); os.makedirs(bl, exist_ok=True)
def shoot(name):
    blkit.render(os.path.join(bl, name + '.png'), RW, RH)
    sc.view_settings.look = 'None'
shoot('dark')
em.inputs[1].default_value = 3.2; glow.data.energy = 3.4; shoot('lit')
button.location.z = TOP - .075; em.inputs[1].default_value = 5; glow.data.energy = 4.4; shoot('pressed')
