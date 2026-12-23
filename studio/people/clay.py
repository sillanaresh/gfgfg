"""Quick clay portraits of the sculpt alone.  bl studio/people/clay.py kittu apparao"""
import sys; sys.path.insert(0, 'studio')
import bpy, blkit, numpy as np, os
from mathutils import Vector
from people import sculpt as S, faces, rig
def mat(name, col, rough=.5, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.01, .004, .002)
    return m
def obj(name, V, F, m): me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); return o
def eyeball(c, r, m, look=(0, -1, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=c); o = bpy.context.object; o.data.materials.append(m['w']); o.data.materials.append(m['i']); o.data.materials.append(m['p'])
    for p in o.data.polygons: p.use_smooth = True; a = p.center.normalized().dot(Vector(look)); p.material_index = 2 if a > .975 else 1 if a > .868 else 0
    return o
if __name__ == '__main__':
    out = '.context/work/people/r'; files = []
    for who in sys.argv[1:]:
        blkit.clean(); blkit.gpu(20); blkit.studio_light(); s = faces.PEOPLE[who](); V = s.P + s.fine[:, None] * S.M.normals(s.P, S.F2) / 1000
        obj('b', V, S.F2, mat('skin', (.20, .105, .06), .48, .15)); m = dict(w=mat('w', (.7, .66, .6), .15), i=mat('i', (.035, .015, .008), .1), p=mat('p', (.002, .002, .002), .05))
        for a in 'LR': eyeball(s.eye[a], s.er[a] * .985, m)
        z = (s.eye['L'][2] + s.eye['R'][2]) / 2 - .02
        for l, b in zip([l for l in bpy.data.objects if l.type == 'LIGHT'], [(-1.0, -1.5, .7), (1.2, 1.2, .6)]): l.location = (b[0], b[1], z + b[2]); l.rotation_euler = (Vector((0, 0, z)) - l.location).to_track_quat('-Z', 'Y').to_euler(); l.data.energy = 42
        c = (0, -.04, z)
        for k, at in enumerate([(0, -1.25, z), (.85, -.92, z + .03), (1.25, -.04, z), (-.6, -1.05, z + .1)]): blkit.camera(at, c, 15.5); f = f'{out}/clay-{who}{k}.png'; blkit.render(f, 520, 620); files.append(f)
        blkit.camera((1.2, -4.2, 1.1), (0, 0, .84), 25); f = f'{out}/clay-{who}4.png'; blkit.render(f, 520, 620); files.append(f)
        print(who, 'height', V[:, 2].max().round(3))
    os.system('.context/bin/sheet .context/work/people/clay.jpg 5 400 ' + ' '.join(files))
