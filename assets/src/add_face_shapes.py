# Adds blink + facial expression + lip-sync shape keys (MakeHuman CC0 faceunits01/visemes01) to a character .blend,
# including matching shape keys on eyelashes, eyebrows and teeth so they move with the face. Exports GLB with morph targets.
import bpy, os, sys, numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; NAME = args[1]; os.makedirs(OUT, exist_ok=True)
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
DATA = LocationService.get_user_data()
b = next(o for o in bpy.data.objects if ObjectService.object_is_basemesh(o))
fu = sorted(f[:-7] for f in os.listdir(os.path.join(DATA, "targets", "faceunits")) if f.endswith(".target"))
vi = sorted(f[:-7] for f in os.listdir(os.path.join(DATA, "targets", "visemes")) if f.endswith(".target"))
for folder, names in (("faceunits", fu), ("visemes", vi)):
    for n in names:
        if not TargetService.has_target(b, n):
            TargetService.load_target(b, os.path.join(DATA, "targets", folder, n + ".target"), weight=0.0, name=n)
print("BODY SHAPES", len(fu), "faceunits +", len(vi), "visemes")
# shapes that also move the eyelashes / brows / teeth
FOLLOW = ["eyeBlinkLeft", "eyeBlinkRight", "eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight", "browInnerUp", "browDownLeft", "browDownRight",
          "browOuterUpLeft", "browOuterUpRight", "jawOpen", "mouthSmileLeft", "mouthSmileRight"] + vi
proxies = [o for o in bpy.data.objects if o.type == "MESH" and o is not b and any(k in o.name.lower() for k in ("eyelash", "eyebrow", "teeth"))]
keys = b.data.shape_keys.key_blocks
for p in proxies:
    base = np.array([v.co[:] for v in p.data.vertices])
    if not p.data.shape_keys: p.shape_key_add(name="Basis", from_mix=False)
    for n in FOLLOW:
        if n not in keys: continue
        keys[n].value = 1.0; bpy.context.view_layer.update()
        ClothesService.fit_clothes_to_human(p, b, set_parent=False)
        moved = np.array([v.co[:] for v in p.data.vertices])
        sk = p.shape_key_add(name=n, from_mix=False)
        for i, c in enumerate(moved): sk.data[i].co = c
        for i, c in enumerate(base): p.data.vertices[i].co = c
        keys[n].value = 0.0
    p.data.update()
print("PROXY SHAPES on", [p.name for p in proxies])
# quick check renders: neutral, blink, talking "ah", smile
sc = bpy.context.scene; sc.cycles.samples = int(os.environ.get("SAMPLES", 24))
dg = bpy.context.evaluated_depsgraph_get(); ev = b.evaluated_get(dg); me = ev.to_mesh(); pts = [b.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
top = max(p.z for p in pts); front = min(p.y for p in pts if p.z > top - .25); head = Vector((0, front + .09, top - .12))
if sc.camera:
    sc.camera.location = head + Vector((0, -.75, .02)); sc.camera.rotation_euler = (head - sc.camera.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera.data.lens = 85; sc.render.resolution_x, sc.render.resolution_y = 700, 820
def setk(d):
    for k in keys: k_ = k.name
    for o in [b] + proxies:
        if o.data.shape_keys:
            for k in o.data.shape_keys.key_blocks:
                if k.name in d: k.value = d[k.name]
                elif k.name in FOLLOW or k.name in fu or k.name in vi: k.value = 0.0
for label, d in (("neutral", {}), ("blink", {"eyeBlinkLeft": 1, "eyeBlinkRight": 1}), ("ah", {"aa_ah_ax_01": 1}), ("smile", {"mouthSmileLeft": .8, "mouthSmileRight": .8, "jawOpen": .15})):
    setk(d)
    if sc.camera and os.environ.get("RENDER", "1") == "1":
        sc.render.filepath = os.path.join(OUT, f"{NAME}_{label}.png"); bpy.ops.render.render(write_still=True)
setk({})
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{NAME}_faces.blend"), compress=True)
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    if o.type in ("MESH", "CURVES") and not o.hide_render: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{NAME}.glb"), use_selection=True, export_apply=False, export_format="GLB", export_morph=True, export_morph_normal=False)
print("EXPORTED", NAME)
