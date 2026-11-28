# Builds Don with MPFB using MakeHuman's own targets and the CC0 system asset pack,
# exactly as the MPFB buttons do, then renders portraits with Cycles.
import bpy, os, sys, math, json
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/don"
CFG = json.loads(argv[1]) if len(argv) > 1 else {}
os.makedirs(OUT, exist_ok=True)

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.ui.model import _modelsubpanels as MS

DATA = LocationService.get_user_data()

# clear the default scene
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---- body: 15-year-old boy, slim, fair skin ----
macro = {"gender": 1.0, "age": CFG.get("age", 0.277), "muscle": 0.42, "weight": 0.44, "proportions": 0.5, "height": CFG.get("height", 0.68),
         "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.04, "caucasian": 0.92, "african": 0.04}}
basemesh = HumanService.create_human(macro_detail_dict=macro)
basemesh.name = "Don"

# ---- face: MakeHuman's own sculpted targets (same as dragging the sliders) ----
cats = {}
for section, sec in MS._sections.items():
    for c in sec["categories"]:
        cats[c["name"]] = (str(section), c)
FACE = {
    "head-round": 0.35, "head-oval": 0.25, "head-fat-decr-incr": 0.12, "head-square": 0.0,   # round-oval head
    "cheek-volume-decr-incr": 0.35, "cheek-bones-decr-incr": -0.25,                          # full, youthful cheeks
    "chin-bones-decr-incr": -0.3, "chin-prominent-decr-incr": -0.15, "chin-width-decr-incr": -0.05,  # soft jaw, rounded chin
    "eye-trans-in-out": 0.12, "eye-scale-decr-incr": 0.08, "eye-height2-decr-incr": -0.05,     # almond, slightly wide-set
    "eyebrows-angle-down-up": 0.12,                                                           # gentle arch
    "nose-hump-decr-incr": -0.25, "nose-point-width-decr-incr": 0.12, "nose-volume-decr-incr": -0.05,  # straight bridge, rounded tip
    "mouth-upperlip-volume-decr-incr": -0.1, "mouth-lowerlip-volume-decr-incr": 0.15,         # upper lip slightly thinner
    "ear-rot-backward-forward": -0.1,                                                         # ears close to the head
    "mouth-angles-down-up": 0.9, "mouth-upperlip-middle-down-up": 0.38, "mouth-laugh-lines-in-out": 0.35, "mouth-upperlip-height-decr-incr": 0.15,  # relaxed friendly smile
    "mouth-scale-horiz-decr-incr": 0.08, "cheek-trans-down-up": 0.12,
}
FACE.update(CFG.get("face", {}))
applied = []
for name, val in FACE.items():
    if name not in cats or abs(val) < 1e-4:
        continue
    section, cat = cats[name]
    sides = ["left", "right"] if cat.get("has_left_and_right") else ["unsided"]
    for sd in sides:
        if "opposites" in cat and not cat["opposites"].get("positive-" + sd):
            continue
        MS._set_modifier_value(bpy.context.scene, basemesh, section, cat, val, side=sd)
    applied.append(name)
print("FACE TARGETS APPLIED:", applied)

# ---- skin, eyes, brows, lashes, teeth, hair from the pack ----
def P(*a): return os.path.join(DATA, *a)
HumanService.set_character_skin(P("skins", "young_caucasian_male", "young_caucasian_male.mhmat"), basemesh, skin_type="ENHANCED_SSS", material_instances=False)
for typ, path in [("Eyes", P("eyes", "high-poly", "high-poly.mhclo")),
                  ("Eyebrows", P("eyebrows", CFG.get("brows", "eyebrow010"), CFG.get("brows", "eyebrow010") + ".mhclo")),
                  ("Eyelashes", P("eyelashes", "eyelashes01", "eyelashes01.mhclo")),
                  ("Teeth", P("teeth", "teeth_base", "teeth_base.mhclo")),
                  ("Hair", P("hair", CFG.get("hair", "short02"), CFG.get("hair", "short02") + ".mhclo")),
                  ("Clothes", P("clothes", CFG.get("clothes", "male_casualsuit06"), CFG.get("clothes", "male_casualsuit06") + ".mhclo")),
                  ("Clothes", P("clothes", "shoes05", "shoes05.mhclo"))]:
    if not os.path.exists(path):
        print("MISSING", path); continue
    bpy.context.view_layer.objects.active = basemesh
    HumanService.add_mhclo_asset(path, basemesh, asset_type=typ, subdiv_levels=1, material_type="PROCEDURAL_EYES" if typ == "Eyes" else "MAKESKIN",
                                 set_up_rigging=False, interpolate_weights=False, import_subrig=False, import_weights=False)
    print("ADDED", typ, os.path.basename(path))

# ---- colour tweaks: dark-brown eyes and near-black brown hair with caramel tint ----
eyes_obj = [o for o in bpy.data.objects if "high-poly" in o.name.lower() or ("eye" in o.name.lower() and "brow" not in o.name.lower() and "lash" not in o.name.lower())]
brown = P("eyes", "materials", "brown_eye.png")
for o in eyes_obj:
    for slot in o.material_slots:
        m = slot.material
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and os.path.exists(brown):
                    print("EYE TEXTURE", n.image.name, "-> brown_eye.png")
                    n.image = bpy.data.images.load(brown, check_existing=True)
for o in (bpy.data.objects if CFG.get("darken_hair") else []):
    low = o.name.lower()
    if "hair" in low or "afro" in low or "short0" in low:
        for slot in o.material_slots:
            m = slot.material
            if m and m.use_nodes:
                for n in m.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        n.inputs["Base Color"].default_value = (0.045, 0.026, 0.016, 1)
                        n.inputs["Roughness"].default_value = 0.55
                    if n.type == "TEX_IMAGE" and n.image:
                        # darken the texture towards near-black brown while keeping strand detail
                        mix = m.node_tree.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
                        mix.inputs["Factor"].default_value = 1.0
                        mix.inputs[7].default_value = (0.32, 0.2, 0.13, 1)
                        for link in list(n.outputs["Color"].links):
                            to = link.to_socket; m.node_tree.links.remove(link)
                            m.node_tree.links.new(n.outputs["Color"], mix.inputs[6]); m.node_tree.links.new(mix.outputs[2], to)

# optional haircut: trim the pack hairstyle to medium length (delete strands below a height, keep the fringe)
if CFG.get("trim"):
    import bmesh as _bm
    dg = bpy.context.evaluated_depsgraph_get(); ev = basemesh.evaluated_get(dg); me = ev.to_mesh()
    _top = max((basemesh.matrix_world @ v.co).z for v in me.vertices); ev.to_mesh_clear()
    for o in list(bpy.data.objects):
        if CFG.get("hair", "") in o.name and o.type == "MESH":
            for md in list(o.modifiers):
                if md.type in ("MASK",): continue
            bm = _bm.new(); bm.from_mesh(o.data)
            cut_back = _top - CFG["trim"]; cut_front = _top - CFG.get("trim_front", 0.1)
            kill = [v for v in bm.verts if (o.matrix_world @ v.co).z < (cut_front if (o.matrix_world @ v.co).y < -0.04 else cut_back)]
            _bm.ops.delete(bm, geom=kill, context="VERTS"); bm.to_mesh(o.data); bm.free(); o.data.update()
            print("TRIMMED", o.name, len(kill), "verts")
HAIR_TINT = CFG.get("hair_tint", [0.2, 0.125, 0.08])
for o in bpy.data.objects:
    if any(k in o.name.lower() for k in ("short0", "afro", "hair", "bob", "long0")):
        for slot in o.material_slots:
            m = slot.material
            if m and m.use_nodes and "diffuseIntensity" in m.node_tree.nodes:
                n = m.node_tree.nodes["diffuseIntensity"]; n.blend_type = "MULTIPLY"; n.inputs["Fac"].default_value = 1.0
                n.inputs["Color1"].default_value = (*HAIR_TINT, 1); print("HAIR TINTED", o.name)
# dark brown / deep hazel irises on MPFB's procedural eye
for o in bpy.data.objects:
    for slot in o.material_slots:
        m = slot.material
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "GROUP" and n.node_tree and n.node_tree.name.startswith("EnhancedEye"):
                    n.inputs["IrisMajorColor"].default_value = (0.085, 0.042, 0.016, 1)
                    n.inputs["IrisMinorColor"].default_value = (0.16, 0.10, 0.035, 1)
                    n.inputs["IrisSection4Color"].default_value = (0.02, 0.012, 0.008, 1)
                    print("EYES: dark brown / hazel")
# save an MPFB character file the user can load on their own Mac
HumanService.serialize_to_json_file(basemesh, os.path.join(OUT, "Don.json"), save_clothes=True); print("SAVED Don.json")
# ---- realistic curly hair: Blender's own hair tools (Generate, Curl, Clump, Frizz, Noise) ----
if CFG.get("curly", True):
    lib = bpy.utils.system_resource('DATAFILES') + '/assets/geometry_nodes/procedural_hair_node_assets.blend'
    need = ['Generate Hair Curves', 'Curl Hair Curves', 'Frizz Hair Curves', 'Clump Hair Curves', 'Hair Curves Noise', 'Set Hair Curve Profile']
    with bpy.data.libraries.load(lib) as (src, dst): dst.node_groups = [n for n in src.node_groups if n in need]
    shell = next(o for o in bpy.data.objects if "short0" in o.name.lower() or "afro" in o.name.lower())
    # hair base cap underneath the strands, dark so no scalp shows through
    for slot in shell.material_slots:
        m = slot.material
        if m and "diffuseIntensity" in m.node_tree.nodes:
            m.node_tree.nodes["diffuseIntensity"].inputs["Color1"].default_value = (0.06, 0.035, 0.022, 1)
    vg = shell.vertex_groups.new(name="hairmask")
    tz = max((shell.matrix_world @ v.co).z for v in shell.data.vertices)
    for v in shell.data.vertices:
        w = shell.matrix_world @ v.co; wt = 1.0
        if w.z < tz - CFG.get("mask_front_z", 0.075) and w.y < -0.03: wt = 0.0      # forehead/face area
        elif w.z < tz - 0.13: wt = 0.35                                              # lower sides and back: shorter, sparser
        vg.add([v.index], wt, "REPLACE")
    scene = bpy.context.scene
    cdata = bpy.data.hair_curves.new("Don_CurlyHair")
    hair = bpy.data.objects.new("Don_CurlyHair", cdata); scene.collection.objects.link(hair)
    cdata.surface = shell
    if shell.data.uv_layers: cdata.surface_uv_map = shell.data.uv_layers[0].name
    def add(name, **vals):
        ng = bpy.data.node_groups[name]; m = hair.modifiers.new(name, "NODES"); m.node_group = ng
        for it in ng.interface.items_tree:
            if getattr(it, "in_out", None) == "INPUT" and it.name in vals:
                v = vals[it.name]
                if it.socket_type == "NodeSocketGeometry": continue
                try: m[it.identifier] = v
                except Exception as e: print("cannot set", name, it.name, e)
        return m
    hm = bpy.data.materials.new("DonHair")
    add('Generate Hair Curves', Surface=shell, **{"Hair Material": hm, "Hair Length": CFG.get("hair_len", 0.085), "Control Points": 20,
        "Density": CFG.get("hair_density", 45000.0), "Seed": 7})
    gmod = hair.modifiers["Generate Hair Curves"]
    for it in gmod.node_group.interface.items_tree:
        if getattr(it, "in_out", None) == "INPUT" and it.name == "Density Mask":
            gmod[it.identifier + "_use_attribute"] = True; gmod[it.identifier + "_attribute_name"] = "hairmask"
    # gravity + comb: bend strands down and a little forward along their length (Blender geometry nodes)
    gv = bpy.data.node_groups.new("DonHairGravity", "GeometryNodeTree")
    gv.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    gv.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    gi = gv.nodes.new("NodeGroupInput"); go = gv.nodes.new("NodeGroupOutput"); sp = gv.nodes.new("GeometryNodeSetPosition")
    par = gv.nodes.new("GeometryNodeSplineParameter"); pw = gv.nodes.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 1.6
    vec = gv.nodes.new("ShaderNodeVectorMath"); vec.operation = "SCALE"; vec.inputs[0].default_value = CFG.get("gravity", (0.0, -0.018, -0.04))
    gv.links.new(par.outputs["Factor"], pw.inputs[0]); gv.links.new(pw.outputs[0], vec.inputs["Scale"])
    gv.links.new(gi.outputs[0], sp.inputs["Geometry"]); gv.links.new(vec.outputs[0], sp.inputs["Offset"]); gv.links.new(sp.outputs[0], go.inputs[0])
    gm = hair.modifiers.new("Gravity", "NODES"); gm.node_group = gv
    add('Curl Hair Curves', **{"Existing Guide Map": False, "Guide Distance": CFG.get("curl_gd", 0.004), "Curl Start": 0.1, "Radius": CFG.get("curl_r", 0.013),
        "Frequency": CFG.get("curl_f", 2.4), "Random Offset": 1.0, "Factor End": 1.25, "Subdivision": 2})
    add('Clump Hair Curves', **{"Existing Guide Map": False, "Guide Distance": CFG.get("clump_d", 0.006), "Factor": CFG.get("clump", 0.25), "Shape": 0.6, "Tip Spread": 0.006})
    add('Frizz Hair Curves', Distance=CFG.get("frizz", 0.0008), **{"Cumulative Offset": False})
    add('Hair Curves Noise', Distance=CFG.get("noise", 0.016), Scale=3.0, **{"Cumulative Offset": False})
    add('Set Hair Curve Profile', Radius=0.0002)
    hm.use_nodes = True; hn = hm.node_tree.nodes; hn.clear()
    hb = hn.new("ShaderNodeBsdfHairPrincipled"); ho = hn.new("ShaderNodeOutputMaterial"); hm.node_tree.links.new(hb.outputs[0], ho.inputs["Surface"])
    hb.parametrization = "MELANIN"
    hb.inputs["Melanin"].default_value = CFG.get("melanin", 0.93); hb.inputs["Melanin Redness"].default_value = 0.3
    hb.inputs["Roughness"].default_value = 0.45; hb.inputs["Random Color"].default_value = 0.2; hb.inputs["Random Roughness"].default_value = 0.2
    cdata.materials.append(hm)
    # the modifier set-material input (if any) is not needed: the curves object carries the material
    print("CURLY HAIR built with Blender hair nodes")
# ---- lighting + world ----
scene = bpy.context.scene
world = bpy.data.worlds.new("World"); scene.world = world; world.use_nodes = True
wn = world.node_tree.nodes; bg = wn["Background"]; sky = wn.new("ShaderNodeTexSky")
try: sky.sky_type = "NISHITA"; sky.sun_elevation = math.radians(12); sky.sun_rotation = math.radians(200)
except Exception: pass
world.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 0.22
def area(name, loc, energy, size, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.energy = energy; d.size = size; d.color = color
    o = bpy.data.objects.new(name, d); scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.5)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
area("Key", (-1.2, -1.6, 2.0), 75, 1.2, (1, .88, .78))
area("Fill", (1.4, -1.3, 1.6), 22, 1.6, (.88, .92, 1))
area("Rim", (0.4, 1.6, 2.1), 60, 0.8, (1, .86, .72))

# ---- camera + render ----
cam_d = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cam_d); scene.collection.objects.link(cam); scene.camera = cam
scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.samples = CFG.get("samples", 96); scene.cycles.use_denoising = True; scene.cycles.transparent_max_bounces = 128; scene.cycles.max_bounces = 16
scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"; scene.view_settings.exposure = CFG.get("exposure", -1.05)
# find the head height from the mesh
dg = bpy.context.evaluated_depsgraph_get(); ev = basemesh.evaluated_get(dg); me = ev.to_mesh()
pts = [basemesh.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
top = max(p.z for p in pts)
front = min(p.y for p in pts if p.z > top - 0.25)
head = Vector((0, front + 0.09, top - 0.12)); print("HEAD", tuple(round(x, 3) for x in head), "TOP", round(top, 3))
def shot(name, offset, lens, res, target=None):
    t = target or head
    cam.location = t + Vector(offset); cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_d.lens = lens; scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = os.path.join(OUT, CFG.get("prefix", "") + name); bpy.ops.render.render(write_still=True); print("RENDERED", name)
for s in CFG.get("shots", ["face", "three_quarter", "body"]):
    if s == "face": shot("don_face.png", (0, -0.85, 0.02), 85, (900, 1100))
    if s == "three_quarter": shot("don_three_quarter.png", (-0.55, -0.65, 0.04), 85, (900, 1100))
    if s == "body": shot("don_body.png", (0.4, -3.4, -0.55), 50, (800, 1200), target=Vector((0, 0, top * 0.52)))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "Don.blend"), compress=True)
print("SAVED", os.path.join(OUT, "Don.blend"), "height_m", round(top, 3))
