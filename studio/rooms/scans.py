"""Turns the downloaded Poly Haven models into light props that share atlas pages.
  bl studio/rooms/scans.py meshes [name…]   reduce each model, cache it in .context/work/rooms/scan/<key>.npz
  bl studio/rooms/scans.py atlas            pack the textures into pages, write scans.json and tex/scan*.png"""
import sys, os, json, math, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORK = os.path.join(ROOT, '.context/work/rooms'); DL = os.path.join(ROOT, '.context/dl')

# key: (model, triangles, tile size or list per material in gltf order (0 drops that material), [words an object name must contain], [words that drop it])
S = {}
def s(model, tris, tile, key=None, only=None, drop=()): S[key or model] = (model, tris, tile if isinstance(tile, list) else [tile] * 6, only, drop)
for a in '''ArmChair_01 2400 512|Sofa_01 2600 512|sofa_02 2600 512|ClassicConsole_01 2000 256|ClassicNightstand_01 1200 256|GothicCommode_01 1800 512|Rockingchair_01 2200 512
WoodenTable_03 1700 512|WoodenTable_01 900 256|chinese_armchair 2000 512|chinese_cabinet 3000 512|chinese_console_table 1600 256|chinese_screen_panels 780 512|chinese_stool 900 256
chinese_tea_table 1200 256|folding_wooden_stool 1100 256|gallinera_chair 2000 512|metal_office_desk 2200 512|metal_stool_02 1100 256|old_bed_frame 3600 512|painted_wooden_bench 630 512
painted_wooden_cabinet 1500 512|painted_wooden_cabinet_02 966 512|painted_wooden_chair_01 724 256|painted_wooden_chair_02 1200 256|painted_wooden_nightstand 470 256|painted_wooden_shelves 524 256
painted_wooden_stool 676 256|painted_wooden_table 600 512|round_wooden_table_01 1700 512|round_wooden_table_02 1200 256|side_table_tall_01 1100 256|small_wooden_table_01 900 256
vintage_day_bed 2600 512|vintage_wooden_drawer_01 1900 512|wooden_bookshelf_worn 1500 512|wooden_ladder 1500 256|wooden_stool_01 900 256|worn_metal_rack 1700 512|wheelchair_01 4200 512
vintage_crutches_01 900 128|antique_ceramic_vase_01 700 256|baseball_01 260 128|bench_vice_01 900 256|vintage_binocular 1100 128|brass_pot_01 900 256|brass_pot_02 800 256|brass_vase_01 900 128
brass_vase_02 800 128|can_rusted 400 128|cardboard_box_01 700 256|carved_wooden_elephant 700 128|clipboard 300 128|concrete_cat_statue 900 128|cross_pein_hammer 400 128|dirty_football 900 256
horse_statue_01 1100 128|jug_01 700 128|lemon 200 64|marble_bust_01 1500 256|medical_box 900 256|metal_jerrycan_green 1100 256|metal_jug 700 256|metal_toolbox 1400 256|oil_tin 400 128
ornate_mirror_01 1200 256|adjustable_wrench 700 128|pipe_wrench 700 128|screwdriver 300 64|rusted_hacksaw 600 128|small_oil_can_01 800 128|planter_pot_clay 400 128|rubber_duck_toy 500 128
small_lpg_tank 1300 256|throw_pillows_01 1100 256|vintage_hand_drill 900 128|watering_can_metal_01 900 256|wicker_basket_01 1000 256|wicker_basket_02 1300 256|wooden_bucket_01 900 256
wooden_crate_01 1300 256|wooden_crate_02 1200 256|wooden_cutting_board 250 128|wooden_spoon 300 64|yellow_onion 250 64|side_table_01 600 128'''.replace('\n', '|').split('|'):
    n, t, z = a.split(); s(n, int(t), int(z))
s('vintage_grandfather_clock_01', 2600, [512, 0], only=['Body']); s('vintage_cabinet_01', 5200, [512, 256, 0])
s('CashRegister_01', 2200, [256, 0]); s('Camera_01', 2000, [0, 128, 64, 256], only=['Camera_01'], drop=['strap']); s('Chandelier_01', 3600, [256, 128])
s('Lantern_01', 1800, [256, 0]); s('Television_01', 900, 256); s('television_02', 900, 256); s('mantel_clock_01', 1500, [256, 0], drop=['glass']); s('alarm_clock_01', 1500, [256, 0], drop=['hand'])
s('vintage_telephone_wall_clock', 1800, [0, 256]); s('wall_clock', 900, [128, 0], drop=['hand']); s('vintage_pocket_watch', 900, [0, 128, 0], drop=['hand'])
s('book_encyclopedia_set_01', 900, [256, 64]); s('brass_candleholders', 1300, [64, 0, 128, 64, 128], key='candelabra', only=['holder_02']); s('brass_candleholders', 500, [64, 0, 128, 64, 128], key='candlestick', only=['holder_01'])
s('brass_goblets', 400, [128, 0, 0], key='goblet', only=['goblet_01']); s('desk_lamp_arm_01', 1500, [256, 64])
s('fancy_picture_frame_01', 500, [128, 0], drop=['canvas']); s('fancy_picture_frame_02', 1500, [256, 0], drop=['canvas']); s('hanging_picture_frame_03', 900, [128, 0, 0], drop=['glass'])
s('pot_enamel_01', 900, 128); s('potted_plant_02', 900, [256, 0], key='pot_big', drop=['leaves', 'dirt']); s('retro_multimeter', 900, [128, 0], drop=['cables', 'needle'])
for k, w in (('teapot', ['teapot_01']), ('teacup', ['cup_small_01']), ('saucer', ['saucer_circular_03']), ('sugar', ['sugar_cup_01']), ('teaplate', ['plate_large_circular_03'])): s('tea_set_01', {'teapot': 900, 'teacup': 300}.get(k, 200), 256, key=k, only=w)
s('vintage_microscope', 1800, [256, 0]); s('vintage_oil_lamp', 1100, [0, 256, 0], drop=['flame', 'lamp_glass']); s('vintage_radio_transceiver', 1500, [256, 0], drop=['cable', 'antenna', 'microphone', 'morse', 'speaker'])
s('vintage_suitcase', 1000, [256, 0], key='suitcase_a', only=['_01_']); s('vintage_suitcase', 1000, [0, 256], key='suitcase_b', only=['_02_'])
s('vintage_flashlight', 700, [128, 0]); s('filmstrip_projector_8mm', 3000, [256, 0], drop=['cable', 'schuko', 'connector']); s('magnifying_glass_01', 400, [64, 0])
LEAF = {'plant_big': ('potted_plant_02', 3200, ['leaves']), 'plant_low': ('calathea_orbifolia_01', 1800, ['01_a']), 'plant_mid': ('calathea_orbifolia_01', 1300, ['01_b'])}

def reduce(key, model, tris, keepmat, only, drop):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{DL}/ph_{model}/{model}.gltf', import_shading='NORMALS')
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not (only and not any(w in o.name for w in only)) and not any(w in o.name for w in drop)]
    assert obs, key
    gl = json.load(open(f'{DL}/ph_{model}/{model}.gltf')); names = [m['name'] for m in gl['materials']]
    for o in obs:
        if 'custom_normal' in o.data.attributes: o.data.attributes.remove(o.data.attributes['custom_normal'])
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if o.data.shape_keys: o.shape_key_clear()
    me = o.data
    # drop the faces of materials we do not keep
    idx = {i: next(j for j, n in enumerate(names) if n == m.name.split('.')[0] or m.name.startswith(n)) for i, m in enumerate(me.materials)}
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keepmat[idx[f.material_index]]], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces); n0 = len(bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(max(v.co) for v in bm.verts) * 1e-5)
    bm.to_mesh(me); bm.free()
    n = len(me.polygons)
    if n > tris * 1.05:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d'); me = o.data
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
    nl = len(me.loops); lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); mi = np.array([idx[i] for i in mi])
    P = co[lv][:, [0, 2, 1]] * [1, 1, -1]; N = cn[:, [0, 2, 1]] * [1, 1, -1]; UV = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
    if model in ('Chandelier_01',): P = P / 100
    # tiles are not repeated: bring each triangle back into 0..1
    t = UV.reshape(-1, 3, 2); fl = np.floor(t.mean(1) + 1e-4); t = t - fl[:, None]; over = float((np.abs(t - .5) > .52).mean()); UV = np.clip(t.reshape(-1, 2), 0, 1)
    lo, hi = P.min(0), P.max(0); P -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
    M = np.repeat(mi, 3); key4 = np.round(np.concatenate([P * 4000, N * 60, UV * 4096, M[:, None]], 1)).astype(np.int64)
    _, first, inv = np.unique(key4, axis=0, return_index=True, return_inverse=True)
    F = inv.reshape(-1, 3); fm = mi
    os.makedirs(WORK + '/scan', exist_ok=True)
    np.savez_compressed(f'{WORK}/scan/{key}.npz', P=P[first].astype(np.float32), N=N[first].astype(np.float32), UV=UV[first].astype(np.float32), F=F.astype(np.int32), M=M[first].astype(np.int32))
    print(f'{key}: {n0} -> {len(F)} tris, {len(first)} verts, size {np.round(hi - lo, 3)}, uv outside {over:.3f}', flush=True)

def meshes(want):
    import time; t = time.time()
    for k, (m, tris, tile, only, drop) in S.items():
        if want and k not in want: continue
        if not want and os.path.exists(f'{WORK}/scan/{k}.npz'): continue
        if time.time() - t > 200: print('more to do'); return
        reduce(k, m, tris, tile, only, drop)
    for k, (m, tris, only) in LEAF.items():
        if (want and k not in want) or (not want and os.path.exists(f'{WORK}/scan/{k}.npz')): continue
        gl = json.load(open(f'{DL}/ph_{m}/{m}.gltf')); reduce(k, m, tris, [1] * len(gl['materials']), only, ())

def atlas():
    from PIL import Image
    tiles = {}; want = set(json.load(open(WORK + '/used.json'))); global S, LEAF; S = {k: v for k, v in S.items() if k in want}
    half = lambda z: max(64, z // 2) if z else 0
    for k, (m, tris, tile, only, drop) in S.items():
        used = set(np.load(f'{WORK}/scan/{k}.npz')['M'].tolist())
        for i in used: tiles[(m, i)] = max(tiles.get((m, i), 0), half(tile[i]))
    PAGE = 2048; pages = []; where = {}
    order = sorted(tiles.items(), key=lambda a: (-a[1], a[0]))
    # powers of two in descending order fill quadrants exactly
    total = 0
    for (mk, z) in order:
        n = total // (PAGE * PAGE); r = (total % (PAGE * PAGE)) // (z * z)
        x = y = 0; b = 0; q = r
        while q: x |= (q & 1) << b; y |= ((q >> 1) & 1) << b; q >>= 2; b += 1
        where[mk] = (n, x * z, y * z, z); total += z * z
    n = (total - 1) // (PAGE * PAGE) + 1; print('pages', n, 'fill', round(total / PAGE / PAGE, 2))
    last = PAGE  # the last page may be half height
    fill = total % (PAGE * PAGE) / (PAGE * PAGE); H = [PAGE] * n
    if 0 < fill <= .5: H[-1] = PAGE // 2      # quadrants 0 and 1 are the top half
    if 0 < fill <= .25: H[-1] = PAGE // 2
    col = [Image.new('RGB', (PAGE, h), (90, 80, 70)) for h in H]; orm = [Image.new('RGB', (PAGE // 2, h // 2), (255, 180, 0)) for h in H]; nor = [Image.new('RGB', (PAGE // 2, h // 2), (128, 128, 255)) for h in H]
    for (m, i), (pg, x, y, z) in where.items():
        g = json.load(open(f'{DL}/ph_{m}/{m}.gltf')); mt = g['materials'][i]; pbr = mt.get('pbrMetallicRoughness', {})
        def img(t): return Image.open(f'{DL}/ph_{m}/' + g['images'][g['textures'][t['index']]['source']]['uri']).convert('RGB') if t else None
        c, a, no = img(pbr.get('baseColorTexture')), img(pbr.get('metallicRoughnessTexture')), img(mt.get('normalTexture'))
        if c: col[pg].paste(c.resize((z, z), Image.LANCZOS), (x, y))
        else: col[pg].paste(tuple(int(255 * v ** (1 / 2.2)) for v in pbr.get('baseColorFactor', [.6, .6, .6])[:3]), (x, y, x + z, y + z))
        if a: orm[pg].paste(a.resize((z // 2, z // 2), Image.LANCZOS), (x // 2, y // 2))
        else: orm[pg].paste((255, int(255 * pbr.get('roughnessFactor', .7)), int(255 * pbr.get('metallicFactor', 0))), (x // 2, y // 2, (x + z) // 2, (y + z) // 2))
        if no: nor[pg].paste(no.resize((z // 2, z // 2), Image.LANCZOS), (x // 2, y // 2))
    os.makedirs(WORK + '/tex', exist_ok=True)
    for p in range(n): col[p].save(f'{WORK}/tex/scan{p + 1}_col.png'); orm[p].save(f'{WORK}/tex/scan{p + 1}_orm.png'); nor[p].save(f'{WORK}/tex/scan{p + 1}_nor.png')
    # leaves keep their cut-out in one small page of their own
    L = Image.new('RGBA', (1024, 512)); lw = {}
    for j, m in enumerate(dict.fromkeys(v[0] for v in LEAF.values())):
        g = json.load(open(f'{DL}/ph_{m}/{m}.gltf')); mt = next(x for x in g['materials'] if x.get('alphaMode', 'OPAQUE') != 'OPAQUE'); t = g['images'][g['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']
        L.paste(Image.open(f'{DL}/ph_{m}/{t}').convert('RGBA').resize((512, 512), Image.LANCZOS), (512 * j, 0)); lw[m] = 512 * j
    L.save(f'{WORK}/tex/leaf_col.png')
    out = {'pages': [[PAGE, h] for h in H], 'tiles': {}, 'leaf': {k: lw[v[0]] for k, v in LEAF.items()}}
    for k, (m, *_) in S.items(): out['tiles'][k] = {str(i): where[(m, i)] for i in set(np.load(f'{WORK}/scan/{k}.npz')['M'].tolist())}
    json.dump(out, open(WORK + '/scans.json', 'w'))

if __name__ == '__main__':
    if sys.argv[1] == 'meshes': meshes(sys.argv[2:])
    else: atlas()
