# Builds one MakeHuman character with MPFB from a JSON spec, renders a thumbnail and exports a game-ready GLB.
import bpy, os, sys, json, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; SPEC = json.loads(args[1]); os.makedirs(OUT, exist_ok=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.ui.model import _modelsubpanels as MS
DATA = LocationService.get_user_data(); P = lambda *a: os.path.join(DATA, *a)
bpy.ops.wm.read_factory_settings(use_empty=True)
name = SPEC["name"]
race = SPEC.get("race", {"caucasian": 1, "african": 0, "asian": 0})
macro = {"gender": SPEC["gender"], "age": SPEC["age"], "muscle": SPEC.get("muscle", .5), "weight": SPEC.get("weight", .5), "proportions": .5,
         "height": SPEC.get("height", .5), "cupsize": .5, "firmness": .5, "race": race}
b = HumanService.create_human(macro_detail_dict=macro); b.name = name
cats = {c["name"]: (str(s), c) for s, sec in MS._sections.items() for c in sec["categories"]}
for tname, val in SPEC.get("face", {}).items():
    if tname not in cats: continue
    s, c = cats[tname]
    for sd in (["left", "right"] if c.get("has_left_and_right") else ["unsided"]):
        if "opposites" in c and not c["opposites"].get("positive-" + sd): continue
        MS._set_modifier_value(bpy.context.scene, b, s, c, val, side=sd)
HumanService.set_character_skin(P("skins", SPEC["skin"], SPEC["skin"] + ".mhmat"), b, skin_type=SPEC.get("skin_type", "GAMEENGINE"), material_instances=False)
def add(kind, folder, item):
    f = P(folder, item, item + ".mhclo")
    if not os.path.exists(f):
        alt = [x for x in os.listdir(P(folder, item)) if x.endswith(".mhclo")] if os.path.isdir(P(folder, item)) else []
        if not alt: print("MISSING", f); return
        f = P(folder, item, alt[0])
    bpy.context.view_layer.objects.active = b
    HumanService.add_mhclo_asset(f, b, asset_type=kind, subdiv_levels=0, material_type="PROCEDURAL_EYES" if kind == "Eyes" else "MAKESKIN",
                                 set_up_rigging=False, interpolate_weights=False, import_subrig=False, import_weights=False)
add("Eyes", "eyes", "low-poly"); add("Eyebrows", "eyebrows", SPEC.get("brows", "eyebrow001")); add("Eyelashes", "eyelashes", "eyelashes01")
add("Teeth", "teeth", "teeth_base")
if SPEC.get("hair"): add("Hair", "hair", SPEC["hair"])
for c in SPEC.get("clothes", []): add("Clothes", "clothes", c)
# eye colour + hair tint
for o in bpy.data.objects:
    for sl in o.material_slots:
        m = sl.material
        if not (m and m.use_nodes): continue
        for n in m.node_tree.nodes:
            if n.type == "GROUP" and n.node_tree and n.node_tree.name.startswith("EnhancedEye") and SPEC.get("iris"):
                n.inputs["IrisMajorColor"].default_value = (*SPEC["iris"], 1); n.inputs["IrisMinorColor"].default_value = (*[c * 1.6 for c in SPEC["iris"]], 1)
        if SPEC.get("hair") and SPEC["hair"] in o.name and "diffuseIntensity" in m.node_tree.nodes and SPEC.get("hair_tint"):
            d = m.node_tree.nodes["diffuseIntensity"]; d.blend_type = "MULTIPLY"; d.inputs["Fac"].default_value = 1; d.inputs["Color1"].default_value = (*SPEC["hair_tint"], 1)
# per-character clothing colours, so a crowd built from a few outfits still looks varied
import random as _r; _r.seed(SPEC["name"])
for o in bpy.data.objects:
    if o.type != "MESH" or not any(c in o.name for c in SPEC.get("clothes", [])) or "shoes" in o.name: continue
    tint = SPEC.get("cloth_tint") or _r.choice([(1, 1, 1), (.35, .35, .38), (.9, .35, .3), (.3, .55, .35), (.95, .85, .4), (.45, .3, .6), (.2, .25, .45), (.6, .45, .3), (.15, .15, .15)])
    for sl in o.material_slots:
        m = sl.material
        if m and m.use_nodes and "diffuseIntensity" in m.node_tree.nodes:
            d = m.node_tree.nodes["diffuseIntensity"]; d.blend_type = "MULTIPLY"; d.inputs["Fac"].default_value = 1; d.inputs["Color1"].default_value = (*tint, 1)
# thumbnail render
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = int(os.environ.get("SAMPLES", 24)); sc.cycles.use_denoising = True
sc.cycles.transparent_max_bounces = 64; sc.view_settings.view_transform = "AgX"; sc.view_settings.exposure = -.6
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .6, .7, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .9
for nm, loc, e in (("Key", (-1.5, -2.5, 2.4), 260), ("Fill", (2, -2, 1.6), 90), ("Rim", (0, 2.5, 2.5), 160)):
    l = bpy.data.lights.new(nm, "AREA"); l.energy = e; l.size = 1.5; o = bpy.data.objects.new(nm, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
dg = bpy.context.evaluated_depsgraph_get(); ev = b.evaluated_get(dg); me = ev.to_mesh(); top = max((b.matrix_world @ v.co).z for v in me.vertices); ev.to_mesh_clear()
cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (.9, -3.6, top * .55); cam.rotation_euler = (Vector((0, 0, top * .5)) - cam.location).to_track_quat("-Z", "Y").to_euler(); cd.lens = 50
sc.render.resolution_x, sc.render.resolution_y = 480, 800; sc.render.film_transparent = False
sc.render.filepath = os.path.join(OUT, name + ".png"); bpy.ops.render.render(write_still=True)
if os.environ.get("SAVE_BLEND"): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + ".blend"))
# export GLB (character + all attached assets)
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    if o.type == "MESH": o.select_set(True)
bpy.context.view_layer.objects.active = b
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), use_selection=True, export_apply=True, export_format="GLB", export_morph=True)
print("DONE", name, round(top, 2))
