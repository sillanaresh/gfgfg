"""Downloads the CC0 models and textures the rooms use. python3 -I fetch.py   (plain Python, no Blender)"""
import json, os, sys, urllib.request, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DL = os.path.join(ROOT, '.context/dl')
UA = {'User-Agent': 'asset-fetch/1.0'}
MODELS = '''ArmChair_01 CashRegister_01 Camera_01 Chandelier_01 Chandelier_03 ClassicConsole_01 ClassicNightstand_01 GothicCommode_01 Lantern_01
Rockingchair_01 SchoolChair_01 SchoolDesk_01 Sofa_01 Television_01 WoodenTable_01 WoodenTable_03 adjustable_wrench alarm_clock_01 antique_ceramic_vase_01 baseball_01
bench_vice_01 binoculars book_encyclopedia_set_01 decorative_book_set_01 boombox brass_candleholders brass_diya_lantern brass_goblets brass_pan_01 brass_pot_01 brass_pot_02
brass_vase_01 brass_vase_02 can_rusted cardboard_box_01 carved_wooden_elephant ceiling_fan ceramic_vase_01 ceramic_vase_02 chess_set chinese_armchair chinese_cabinet
chinese_console_table chinese_screen_panels chinese_stool chinese_tea_table circuit_board clipboard cross_pein_hammer desk_lamp_arm_01 dining_chair_02 dirty_football drawer_cabinet
fancy_picture_frame_01 fancy_picture_frame_02 filmstrip_projector_8mm folding_wooden_stool gallinera_chair hanging_picture_frame_01 hanging_picture_frame_02 hanging_picture_frame_03
horse_statue_01 industrial_wall_lamp jug_01 lemon magnifying_glass_01 mantel_clock_01 marble_bust_01 medical_box metal_jerrycan_green metal_jug metal_office_desk metal_stool_01 metal_stool_02
metal_toolbox oil_tin old_bed_frame ornate_mirror_01 painted_wooden_bench painted_wooden_cabinet painted_wooden_cabinet_02 painted_wooden_chair_01 painted_wooden_chair_02
painted_wooden_nightstand painted_wooden_shelves painted_wooden_stool painted_wooden_table pipe_wrench planter_pot_clay pliers pot_enamel_01 potted_plant_01 potted_plant_02 potted_plant_04
retro_multimeter round_spectacles round_wooden_table_01 round_wooden_table_02 rubber_duck_toy rusted_hacksaw screwdriver screwdrivers_02 side_table_01 side_table_tall_01 small_lpg_tank small_oil_can_01
small_wooden_table_01 sofa_02 steel_frame_shelves_01 tea_set_01 television_02 throw_pillows_01 vintage_cabinet_01 vintage_crutches_01 vintage_day_bed vintage_electric_kettle vintage_flashlight
vintage_grandfather_clock_01 vintage_hand_drill vintage_microscope vintage_oil_lamp vintage_pocket_watch vintage_radio_transceiver vintage_suitcase vintage_telephone_wall_clock vintage_wooden_drawer_01 wall_clock
watering_can_metal_01 wheelchair_01 wicker_basket_01 wicker_basket_02 wooden_bookshelf_worn wooden_bowl_01 wooden_broom wooden_bucket_01 wooden_candlestick wooden_crate_01 wooden_crate_02 wooden_cutting_board
wooden_display_shelves_01 wooden_ladder wooden_ladder_02 wooden_spoon wooden_stool_01 worn_metal_rack yellow_onion calathea_orbifolia_01 anthurium_botany_01 tire_pump vintage_binocular concrete_cat_statue'''.split()
TEX = '''teak_veneer rosewood_veneer1 old_wooden_floor_02 wood_table_worn worn_planks black_painted_planks marble_01 rusty_metal_04 metal_plate_02 brown_leather hessian_230 rough_linen
cotton_jersey crepe_satin floral_jacquard terry_cloth wood_cabinet_worn_long raw_plank_wall painted_concrete worn_plaster_wall plywood blue_metal_plate dirty_carpet denim_fabric gingham_check quatrefoil_jacquard_fabric
rusty_painted_metal distressed_painted_planks tatami_mat stretch_poplin velour_velvet wool_boucle clay_floor_001 walnut_veneer smooth_concrete_floor'''.split()

def get(url, path):
    if os.path.exists(path) and os.path.getsize(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for go in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            open(path + '.part', 'wb').write(data); os.replace(path + '.part', path); return
        except Exception as e: err = e
    print('FAILED', url, err, flush=True)

def files(name): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + name, headers=UA), timeout=60))

def model(name):
    d = os.path.join(DL, 'ph_' + name)
    try: g = files(name)['gltf']['1k']['gltf']
    except Exception as e: print('no', name, e, flush=True); return
    get(g['url'], os.path.join(d, name + '.gltf'))
    for rel, f in g['include'].items():
        assert '..' not in rel
        get(f['url'], os.path.join(d, rel))

def texture(name):
    d = os.path.join(DL, 'pht_' + name)
    try: f = files(name)
    except Exception as e: print('no', name, e, flush=True); return
    for kind, out in (('Diffuse', 'diff'), ('diffuse', 'diff'), ('Rough', 'rough'), ('nor_gl', 'nor'), ('Metal', 'metal'), ('col_1', 'diff'), ('coll1', 'diff')):
        if kind in f and '1k' in f[kind]: get(f[kind]['1k']['jpg']['url'], os.path.join(d, out + '.jpg'))
    if not os.path.exists(os.path.join(d, 'diff.jpg')): print('no diffuse', name, [k for k in f], flush=True)

if __name__ == '__main__':
    with cf.ThreadPoolExecutor(6) as ex: list(ex.map(model, MODELS)); list(ex.map(texture, TEX))
    print('done')
