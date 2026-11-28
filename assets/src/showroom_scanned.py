# Lighting test: Poly Haven scanned props on scanned paving under a real Belfast sunset sky.
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(__file__)); from lib2 import *
OUT = sys.argv[sys.argv.index("--") + 1]; os.makedirs(OUT, exist_ok=True); reset()
hdri_world("belfast_sunset", strength=1.0, rot=math.radians(140), exposure=0, samples=int(os.environ.get("SAMPLES", 96)), res=(1800, 1000))
bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.active_object; g.data.materials.append(pbr("concrete_pavement_02", 1.5, grime=.25))
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1.6, .075)); k = bpy.context.active_object; k.scale = (30, .3, .15); k.data.materials.append(pbr("granite_tile", 1.0, grime=.4))
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 16.75, .0)); r = bpy.context.active_object; r.scale = (1, 1, 1); r.data.materials.append(pbr("asphalt_02", 2.0, grime=.1))
items = ["painted_wooden_bench", "metal_trash_can", "utility_box_01", "planter_box_01", "street_lamp_01", "trashbag", "plastic_crate_01", "barrel_03", "power_box_01"]
x = -6.5
for name in items:
    root = append_model(name); mn, mx = bounds(root); w = mx.x - mn.x
    root.location.x = x - mn.x; root.location.y = -.3 - (mn.y + mx.y) / 2; x += w + .7
look((-.5, -9.5, 1.7), (0, 0, .9), lens=32, dof=5.6)
bpy.context.scene.render.filepath = os.path.join(OUT, "scanned_props_sunset.png"); bpy.ops.render.render(write_still=True); print("RENDERED")
