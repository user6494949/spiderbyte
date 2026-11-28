# Pear Phone 3D model (original design): rounded aluminium frame, glass front showing the UI, cracked corner,
# matte "Northside teal" back with a pear logo, vertical pill camera bump with two lenses + flash.
import bpy, bmesh, sys, os, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__)); from lib import reset, setup_render, camera, render, mat_flat
OUT = sys.argv[sys.argv.index("--") + 1]; reset(); sc = bpy.context.scene
W, H, T, R = .0715, .1475, .0082, .0105          # metres: 71.5 x 147.5 x 8.2 mm, corner radius
root = bpy.data.objects.new("PearPhone", None); sc.collection.objects.link(root)

def rounded_slab(name, w, h, t, r, z0=0, mat=None, seg=10, bevel=0.0):
    bm = bmesh.new(); pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]; f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, t), verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.parent = root
    if mat: me.materials.append(mat)
    if bevel:
        bv = o.modifiers.new("Bevel", "BEVEL"); bv.width = bevel; bv.segments = 4; bv.limit_method = "ANGLE"
    me.uv_layers.new(name="UVMap")
    for poly in me.polygons:                      # planar UVs for front/back faces
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; me.uv_layers[0].data[li].uv = (co.x / w + .5, co.y / h + .5)
    return o

def img_mat(name, path, emit=0.0, rough=.1, metal=0.0, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(path); m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"])
    if emit: m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    if alpha: m.node_tree.links.new(t.outputs[1], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; return m

alu = mat_flat("Aluminium", (.62, .66, .66), .28, 1.0)
back = mat_flat("BackGlass_Teal", (.035, .11, .11), .45, .0)
black = mat_flat("Bezel", (.005, .005, .006), .2)
frame = rounded_slab("Frame", W, H, T, R, mat=alu, bevel=.0012)
rounded_slab("Back", W - .0012, H - .0012, .0006, R - .0006, z0=-.0001, mat=back)
rounded_slab("Bezel", W - .0016, H - .0016, .0004, R - .0008, z0=T - .0001, mat=black)
ui = os.path.join(OUT, "ui_home.png")
scr = rounded_slab("Screen", W - .0046, H - .0046, .0003, R - .0021, z0=T + .0002, mat=img_mat("ScreenUI", ui, emit=.9, rough=.05))
# screen uses the UI image across its face: remap UVs so the whole screenshot fits
me = scr.data
for poly in me.polygons:
    for li in poly.loop_indices:
        co = me.vertices[me.loops[li].vertex_index].co; me.uv_layers[0].data[li].uv = (co.x / (W - .0046) + .5, co.y / (H - .0046) + .5)
# front glass cover (clear, glossy)
glass = mat_flat("CoverGlass", (.9, .92, .95), .02, alpha=.015)
rounded_slab("CoverGlass", W - .0015, H - .0015, .0005, R - .0007, z0=T + .0005, mat=glass)
# side buttons
for (y, h, side) in ((.036, .016, -1), (.012, .022, -1), (-.014, .022, -1), (.022, .03, 1)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(side * (W / 2 + .0004), y, T / 2)); b = bpy.context.active_object
    b.scale = (.0012, h, .0028); b.data.materials.append(alu); b.parent = root
    bv = b.modifiers.new("B", "BEVEL"); bv.width = .0005; bv.segments = 3
# camera bar: a full-width visor strip across the top of the back with three lenses and a flash (Pear Phone signature)
bar = rounded_slab("CameraBar", W - .006, .016, .0013, .006, z0=-.0013, mat=mat_flat("BarGlass", (.02, .03, .035), .12, .2), bevel=.0005)
bar.location = (0, H / 2 - .016, 0)
for k, x in enumerate((-.021, -.008, .005)):
    bpy.ops.mesh.primitive_cylinder_add(radius=.0052, depth=.0016, location=(x, H / 2 - .016, -.0018), vertices=48)
    ring = bpy.context.active_object; ring.data.materials.append(alu); ring.parent = root
    bpy.ops.mesh.primitive_cylinder_add(radius=.0038, depth=.0006, location=(x, H / 2 - .016, -.0027), vertices=48)
    lens = bpy.context.active_object; lens.data.materials.append(mat_flat("Lens", (.01, .02, .04), .02, .3)); lens.parent = root
bpy.ops.mesh.primitive_cylinder_add(radius=.0016, depth=.0004, location=(.019, H / 2 - .016, -.0016), vertices=24)
fl = bpy.context.active_object; fl.data.materials.append(mat_flat("Flash", (1, .92, .7), .3, emit=(1, .9, .7), emit_strength=.5)); fl.parent = root
bpy.ops.mesh.primitive_cube_add(size=1, location=(.0255, H / 2 - .016, -.0015)); acc = bpy.context.active_object; acc.scale = (.003, .0012, .0003)
acc.data.materials.append(mat_flat("BarAccent", (.05, .5, .48), .3, emit=(.18, .9, .84), emit_strength=1.0)); acc.parent = root
# pear logo on the back (cut-out shape from a curve)
cu = bpy.data.curves.new("PearLogo", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; sp = cu.splines.new("BEZIER")
pear = [(0, .011), (.006, .007), (.007, -.002), (0, -.011), (-.007, -.002), (-.006, .007)]
sp.bezier_points.add(len(pear) - 1)
for bp, (x, y) in zip(sp.bezier_points, pear): bp.co = (x, y, 0); bp.handle_left_type = bp.handle_right_type = "AUTO"
sp.use_cyclic_u = True; cu.extrude = .00008
lo = bpy.data.objects.new("PearLogo", cu); sc.collection.objects.link(lo); lo.parent = root; lo.location = (0, .005, -.0003); lo.rotation_euler = (0, math.pi, 0)
cu.materials.append(mat_flat("LogoMirror", (.85, .9, .88), .08, 1.0))
bpy.ops.mesh.primitive_cube_add(size=1, location=(.0016, .0168, -.0003)); leaf = bpy.context.active_object; leaf.scale = (.0045, .0022, .00016); leaf.rotation_euler = (0, 0, .6)
leaf.data.materials.append(mat_flat("LogoMirror", (.85, .9, .88), .08, 1.0)); leaf.parent = root
# crack in the top-right corner of the glass (thin raised lines)
crack = mat_flat("Crack", (.95, .97, 1), .1, alpha=.7)
for (a, b) in [((.0355, .072), (.023, .06)), ((.023, .06), (.027, .052)), ((.027, .052), (.016, .046)), ((.023, .06), (.013, .065)), ((.027, .052), (.0355, .049))]:
    a, b = Vector((*a, T + .0011)), Vector((*b, T + .0011)); d = b - a
    bpy.ops.mesh.primitive_cube_add(size=1, location=(a + b) / 2); c = bpy.context.active_object; c.scale = (d.length, .00018, .00005)
    c.rotation_euler = (0, 0, math.atan2(d.y, d.x)); c.data.materials.append(crack); c.parent = root
# render front and back
setup_render(samples=int(os.environ.get("SAMPLES", 64)), res=(1200, 1200), sun_elev=35, sun_rot=150, exposure=-2.4)
bpy.data.objects["Ground"].hide_render = True
w = sc.world.node_tree.nodes; w["Background"].inputs[1].default_value = .45
root.rotation_euler = (math.radians(68), 0, math.radians(-18)); root.location = (0, 0, .1)
camera((0.02, -.32, .23), (0, 0, .1), lens=85); render(os.path.join(OUT, "pearphone_front.png"))
root.rotation_euler = (math.radians(-68), math.pi, math.radians(-15))
camera((0.02, -.32, .23), (0, 0, .1), lens=85); render(os.path.join(OUT, "pearphone_back.png"))
root.rotation_euler = (0, 0, 0); root.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
for o in [root] + list(root.children_recursive): o.select_set(True)
bpy.ops.object.convert(target="MESH") if False else None
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "pearphone.glb"), use_selection=True, export_apply=True, export_format="GLB")
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "pearphone.blend"), compress=True); print("DONE phone")
