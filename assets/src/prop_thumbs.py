import bpy, os, sys, math
from mathutils import Vector
OUT = sys.argv[sys.argv.index("--") + 1]; sc = bpy.context.scene
roots = [o for o in bpy.data.objects if o.type == "EMPTY" and o.parent is None]
sc.render.resolution_x, sc.render.resolution_y = 520, 420; sc.cycles.samples = 24
for r in roots:
    for o in roots:
        for c in [o] + list(o.children_recursive): c.hide_render = (o is not r)
    pts = [c.matrix_world @ Vector(v) for c in r.children_recursive if c.type == "MESH" for v in c.bound_box]
    if not pts: continue
    mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
    ctr = (mn + mx) / 2; size = max((mx - mn).length, .2)
    cam = sc.camera; cam.location = ctr + Vector((-.75, -1.1, .55)).normalized() * size * 1.35; cam.data.lens = 45
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.clip_start = size * .01
    sc.render.filepath = os.path.join(OUT, f"thumb_{r.name}.png"); bpy.ops.render.render(write_still=True)
print("THUMBS", len(roots))
