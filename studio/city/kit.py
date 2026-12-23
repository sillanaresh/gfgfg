"""Modelling kit for the street. Everything is built from curves and solids, coloured per face through the material name
("#rrggbb|kind|part"), shaded by ray-cast occlusion and shipped as vertex colours: no textures, one draw call per kind of thing.
Local axes here: x forward, y left, z up. The exporter makes that x forward, y up, z right."""
import sys, os, math, random
sys.path.insert(0, 'studio')
import bpy, bmesh, blkit
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

KIND = dict(matte=0, paint=1, glass=2, chrome=3, head=4, tail=5, amber=6, rubber=7, glow=8, cloth=9, umbrella=10, leaf=11, bloom=12, metal=13, wall=14, sign=15, lamp=16, wood=17, stone=18, skin=19, bark=20, water=21)
FONT = '.context/dl/city_fonts/Limelight-Regular.ttf'

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]

def mat(colour, kind='matte', part=0):
    name = f'{colour}|{KIND[kind]}|{part}'
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name); m.diffuse_color = (*srgb(colour), 1)
    return m

def obj(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    return o

def loft(name, rings, m, cap=True, closed=True):
    """Rings of the same length joined into a tube."""
    n = len(rings[0]); V = [v for r in rings for v in r]; F = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n; F.append((i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j))
    if cap: F += [tuple(range(n))[::-1], tuple(range((len(rings)-1)*n, len(rings)*n))]
    return obj(name, V, F, m)

def box(sx, sy, sz, at, m, bevel=0, seg=1, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5)
    if rot: bmesh.ops.rotate(bm, matrix=Matrix.Rotation(rot[0], 3, rot[1]), verts=bm.verts, cent=(0, 0, 0))
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new('box', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = seg > 1
    return o

def cyl(r, h, at, m, axis='Z', seg=16, r2=None, smooth=True, caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == 'Y': bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-math.pi/2, 3, 'X'), verts=bm.verts, cent=(0, 0, 0))
    if axis == 'X': bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi/2, 3, 'Y'), verts=bm.verts, cent=(0, 0, 0))
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    me = bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new('cyl', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = smooth and len(p.vertices) == 4
    return o

def ball(r, at, m, seg=12, rings=8, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); bmesh.ops.scale(bm, vec=scale, verts=bm.verts); bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new('ball', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    return o

def tube(points, r, m, seg=6, closed=False):
    """A pipe along a polyline."""
    P = [Vector(p) for p in points]; rings = []; up = Vector((0, 0, 1)); n = len(P)
    rr = r if hasattr(r, '__len__') else [r] * n
    for i, p in enumerate(P):
        a = P[(i-1) % n] if (closed or i > 0) else p; b = P[(i+1) % n] if (closed or i < n-1) else p
        t = (b - a).normalized(); u = t.cross(up) if abs(t.dot(up)) < .95 else t.cross(Vector((1, 0, 0))); u.normalize(); v = u.cross(t)
        rings.append([p + (u * math.cos(k*2*math.pi/seg) + v * math.sin(k*2*math.pi/seg)) * rr[i] for k in range(seg)])
    if closed: rings.append(rings[0])
    return loft('tube', rings, m, cap=not closed)

def prism(poly, axis, a, b, m):
    """A flat outline pushed from a to b along an axis. Outline points are the other two coordinates in x, y, z order."""
    n = len(poly)
    mk = {'Y': lambda p, t: (p[0], t, p[1]), 'X': lambda p, t: (t, p[0], p[1]), 'Z': lambda p, t: (p[0], p[1], t)}[axis]
    V = [mk(p, a) for p in poly] + [mk(p, b) for p in poly]
    F = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [(i, (i+1) % n, (i+1) % n + n, i + n) for i in range(n)]
    return obj('prism', V, F, m, smooth=False)

def rounded(poly, r, seg=3):
    """Rounds the corners of an outline."""
    out = []; n = len(poly)
    for i in range(n):
        p, a, b = (Vector(poly[i]), Vector(poly[i-1]), Vector(poly[(i+1) % n]))
        rr = r[i] if hasattr(r, '__len__') else r
        da, db = (a - p), (b - p); q = min(rr, da.length * .48, db.length * .48)
        s, e = p + da.normalized() * q, p + db.normalized() * q
        for k in range(seg + 1): t = k / seg; out.append(tuple((1-t)**2 * s + 2*t*(1-t) * p + t*t * e))
    return out

def grow(poly, d):
    """Pushes an outline outwards by d (convex-ish outlines)."""
    n = len(poly); P = [Vector(p) for p in poly]; area = sum(P[i].x*P[(i+1) % n].y - P[(i+1) % n].x*P[i].y for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        t = (P[(i+1) % n] - P[i-1]); t = t.normalized() if t.length > 1e-9 else Vector((1, 0)); out.append((P[i].x + t.y * d * s, P[i].y - t.x * d * s))
    return out

def boolean(o, cutters, op='DIFFERENCE', keep=False):
    for c in cutters if isinstance(cutters, (list, tuple)) else [cutters]:
        md = o.modifiers.new('b', 'BOOLEAN'); md.operation = op; md.object = c; md.solver = 'EXACT'
        try: md.material_mode = 'TRANSFER'
        except Exception: pass
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=md.name)
        if not keep: bpy.data.objects.remove(c, do_unlink=True)
    return o

def union(objs):
    a = objs[0]
    for b in objs[1:]: boolean(a, b, 'UNION')
    return a

def mirror_y(o):
    """A copy on the other side of the car."""
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
    bm = bmesh.new(); bm.from_mesh(c.data)
    for v in bm.verts: v.co.y = -v.co.y
    bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(c.data); bm.free(); return c

def move(o, v=(0, 0, 0), rot=None, scale=None):
    M = Matrix.Translation(v)
    if rot: M = M @ Matrix.Rotation(rot[0], 4, rot[1])
    if scale: M = M @ Matrix.Diagonal((*scale, 1))
    o.data.transform(M); return o

def text(s, size, at, m, facing='-Y', depth=0, font=FONT, res=2, align='CENTER', width=None):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.resolution_u = res; cu.extrude = depth
    cu.font = bpy.data.fonts.load(os.path.abspath(font), check_existing=True)
    t = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t); bpy.data.objects.remove(t, do_unlink=True)
    me.materials.clear(); me.materials.append(m)
    o = bpy.data.objects.new('text', me); bpy.context.scene.collection.objects.link(o)
    if width and me.vertices:
        w = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices); k = width / w; me.transform(Matrix.Diagonal((k, k, 1, 1)))
    R = {'-Y': Matrix.Rotation(math.pi/2, 4, 'X'), 'Y': Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(math.pi/2, 4, 'X'), 'X': Matrix.Rotation(math.pi/2, 4, 'Z') @ Matrix.Rotation(math.pi/2, 4, 'X'), '-X': Matrix.Rotation(-math.pi/2, 4, 'Z') @ Matrix.Rotation(math.pi/2, 4, 'X')}[facing]
    me.transform(Matrix.Translation(at) @ R); return o

def spline(keys):
    """A smooth curve through (x, value) keys that does not overshoot."""
    from scipy.interpolate import PchipInterpolator
    k = sorted(keys); return PchipInterpolator([a for a, _ in k], [b for _, b in k])

def join(objs, name):
    objs = [o for o in objs if o and o.data and len(o.data.polygons)]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

def fan(n):
    """Directions over a hemisphere, evenly."""
    g = math.pi * (3 - math.sqrt(5)); return [Vector((math.sqrt(1 - z*z) * math.cos(i*g), math.sqrt(1 - z*z) * math.sin(i*g), z)) for i in range(n) for z in [((i + .5) / n) ** .5]]

def finish(o, rays=40, reach=1.4, ground=True, angle=38, floor=.12, extra=None, jitter=.0, flex=None):
    """Triangulates, sets normals, bakes occlusion and packs colour, kind and part into the vertices."""
    me = o.data; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    me.update(); bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); D = fan(rays); rnd = random.Random(4)
    cn = me.corner_normals; cache = {}; col = np.zeros((len(me.loops), 4), np.float32); uv = np.zeros((len(me.loops), 2), np.float32)
    info = [(srgb(m.name.split('|')[0]), int(m.name.split('|')[1]), int(m.name.split('|')[2].split('.')[0])) for m in me.materials]
    for p in me.polygons:
        c, kind, part = info[p.material_index]
        for li in p.loop_indices:
            v = me.loops[li].vertex_index; n = cn[li].vector; key = (v, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in cache:
                P = me.vertices[v].co + n * .012 + p.normal * .004; q = n.to_track_quat('Z', 'Y'); a = 0
                for d in D:
                    w = q @ d; hit = bvh.ray_cast(P, w, reach)
                    if hit[0] is not None: a += (1 - hit[3] / reach) ** .6 if hit[3] is not None else 1
                    elif ground and w.z < -1e-3 and P.z / -w.z < reach: a += .75 * (1 - (P.z / -w.z) / reach)
                cache[key] = max(floor, 1 - a / rays)
            k = 1 + (rnd.random() - .5) * jitter
            col[li] = [math.sqrt(max(0, min(1, x * k))) for x in c] + [cache[key]]; uv[li] = [(kind + .5) / 32, (part + .5) / 32]
    if me.color_attributes: 
        for a in list(me.color_attributes): me.color_attributes.remove(a)
    a = me.color_attributes.new('Col', 'BYTE_COLOR' if False else 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', col.ravel())
    for u in list(me.uv_layers): me.uv_layers.remove(u)
    me.uv_layers.new(name='tag').data.foreach_set('uv', np.column_stack([uv[:, 0], uv[:, 1]]).ravel().astype(np.float32))
    if flex is not None:
        w = np.zeros((len(me.loops), 2), np.float32)
        for l in me.loops: w[l.index] = flex(me.vertices[l.vertex_index].co)
        me.uv_layers.new(name='flex').data.foreach_set('uv', w.ravel())
    me.materials.clear(); m = bpy.data.materials.get('one') or bpy.data.materials.new('one'); me.materials.append(m)
    for p in me.polygons: p.material_index = 0
    print(f'{o.name}: {len(me.polygons)} triangles', flush=True); return o

def ship(path, objs):
    blkit.export(path, objs, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_normals=True, export_materials='PLACEHOLDER', export_texcoords=True)

def preview(path, objs, at, look, fov=30, w=1100, h=700, samples=48):
    """A quick Cycles look using the vertex colours."""
    sc = blkit.gpu(samples); m = bpy.data.materials.get('one') or bpy.data.materials.new('one'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
    g = nt.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value = 2; nt.links.new(a.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], b.inputs['Base Color']); nt.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Roughness'].default_value = .3
    blkit.camera(at, look, fov); blkit.render(path, w, h)

def stage():
    sc = blkit.clean(); return sc
