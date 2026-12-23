"""Shared helpers for every Blender script. Blender is Z up, -Y is towards the viewer; the exporter turns it into the
game's Y up, +Z towards the viewer. So game (x, y, z) is Blender (x, -z, y)."""
import bpy, math, os
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    return bpy.context.scene

def pos(x, y, z):
    """Game coordinates to Blender coordinates."""
    return Vector((x, -z, y))

def gpu(samples=64, denoise=True):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = denoise
    return sc

def append(path, want=lambda name: True):
    """Bring objects in from a .blend without running anything inside it."""
    with bpy.data.libraries.load(path) as (a, b): b.objects = [o for o in a.objects if want(o)]
    for o in b.objects:
        if o: bpy.context.scene.collection.objects.link(o)
    return [o for o in b.objects if o]

def camera(at, look, fov=30, ortho=None):
    sc = bpy.context.scene
    cam = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
    cam.location = at; cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(fov)
    if ortho: cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho
    sc.camera = cam
    return cam

def studio_light(strength=1.0):
    """Soft window from the left, weak warm fill, grey room. Good for judging form."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.32, .36, .4, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6 * strength
    for name, loc, size, power, col in (('key', (-2.6, -3, 3.2), 1.6, 220, (1, .95, .88)), ('rim', (2.4, 2.6, 2.8), 1.0, 140, (.8, .9, 1))):
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA')); l.data.size = size; l.data.energy = power * strength; l.data.color = col
        l.location = loc; l.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)

def render(path, w=900, h=900):
    sc = bpy.context.scene
    path = path if os.path.isabs(path) else os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

def export(path, objects=None, **kw):
    path = path if os.path.isabs(path) else os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if objects is not None:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects: o.select_set(True)
    a = dict(filepath=path, export_format='GLB', use_selection=objects is not None, export_apply=True, export_yup=True, export_extras=True, export_animations=False)
    a.update(kw); bpy.ops.export_scene.gltf(**a)
