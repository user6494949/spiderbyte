# Shared Blender helpers for New Harbor assets: materials from image textures, modelled windows/doors, rendering, export.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
TEX = os.path.join(os.path.dirname(__file__), "tex")
_MATS = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _MATS.clear()

def mat_tex(name, tile=2.0, tint=(1, 1, 1), metal=0.0, rough_mul=1.0):
    """PBR material from generated textures; UV scale = metres per tile."""
    key = (name, tint, metal, rough_mul)
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(f"{name}"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N["Principled BSDF"]; b.inputs["Metallic"].default_value = metal
    def img(kind, non_color=False):
        p = os.path.join(TEX, f"{name}_{kind}.png"); t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(p, check_existing=True)
        if non_color: t.image.colorspace_settings.name = "Non-Color"
        return t
    a = img("albedo"); r = img("rough", True); n = img("normal", True)
    if tint != (1, 1, 1):
        mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1
        mix.inputs[7].default_value = (*tint, 1); L.new(a.outputs["Color"], mix.inputs[6]); L.new(mix.outputs[2], b.inputs["Base Color"])
    else: L.new(a.outputs["Color"], b.inputs["Base Color"])
    if rough_mul != 1.0:
        mm = N.new("ShaderNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = rough_mul; L.new(r.outputs["Color"], mm.inputs[0]); L.new(mm.outputs[0], b.inputs["Roughness"])
    else: L.new(r.outputs["Color"], b.inputs["Roughness"])
    nm = N.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = .8; L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs[0], b.inputs["Normal"])
    m["tile"] = tile; _MATS[key] = m; return m

def mat_flat(name, color, rough=.5, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0, transmission=0.0):
    key = (name, color, rough, metal, emit, alpha, transmission)
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    if transmission: b.inputs["Transmission Weight"].default_value = transmission
    m["tile"] = 1.0; _MATS[key] = m; return m

def glass(): return mat_flat("Glass", (.16, .19, .22), rough=.04, metal=.85)

def new_obj(name, bm, mat=None, parent=None, coll=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    if parent: o.parent = parent
    return o

def box(name, size, loc, mat=None, parent=None, bevel=0.0, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = new_obj(name, bm, mat, parent); o.location = loc; o.rotation_euler = rot
    if bevel > 0:
        md = o.modifiers.new("Bevel", "BEVEL"); md.width = bevel; md.segments = 2; md.limit_method = "ANGLE"
    box_uv(o); return o

def cyl(name, r, h, loc, mat=None, parent=None, verts=16, rot=(0, 0, 0), r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = new_obj(name, bm, mat, parent); o.location = loc; o.rotation_euler = rot; box_uv(o); return o

def box_uv(o):
    """World-scale box projection UVs, so textures keep real-world size."""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data; tile = me.materials[0]["tile"] if me.materials and "tile" in me.materials[0] else 2.0
    mw = o.matrix_world.copy() if o.parent is None else Matrix.Translation(o.location)
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; w = Vector((co.x * o.scale.x, co.y * o.scale.y, co.z * o.scale.z)) + o.location
            u, v = ((w.y, w.z) if ax == 0 else (w.x, w.z) if ax == 1 else (w.x, w.y))
            uv[li].uv = (u / tile, v / tile)

def sash_window(parent, x, z, w, h, face_y, depth=.18, frame=(.95, .94, .9), glow=None, name="Win"):
    """Victorian double-hung sash: reveal, frame, two sashes with glazing bars, stone sill, lintel. Wall faces -Y at face_y."""
    fm = mat_flat("WindowFrame", frame, .45); gm = glass(); sm = mat_tex("stone", 3.0)
    y = face_y
    y = face_y + depth - .06   # set back inside the reveal
    t = .06
    for (sx, sz, px, pz) in [(w, t, x, z + h / 2 - t / 2), (w, t, x, z - h / 2 + t / 2), (t, h, x - w / 2 + t / 2, z), (t, h, x + w / 2 - t / 2, z)]:
        box(f"{name}_frame", (sx, .1, sz), (px, y + .03, pz), fm, parent, bevel=.008)
    box(f"{name}_meeting", (w, .08, .05), (x, y + .02, z), fm, parent, bevel=.006)
    g = box(f"{name}_glass", (w - .1, .02, h - .1), (x, y + .07, z), gm if glow is None else mat_flat("LitGlass", (.9, .75, .5), .1, emit=glow, emit_strength=2.5), parent)
    for k in (-1, 1):  # glazing bars: 2-over-2
        box(f"{name}_bar", (.025, .05, h / 2 - .06), (x, y + .04, z + k * h / 4), fm, parent)
    box(f"{name}_sill", (w + .18, depth + .1, .07), (x, face_y + depth / 2 - .08, z - h / 2 - .035), sm, parent, bevel=.01)
    box(f"{name}_lintel", (w + .16, .06, .16), (x, face_y - .02, z + h / 2 + .08), sm, parent, bevel=.008)
    box(f"{name}_blind", (w - .12, .01, h * .35), (x, y + .12, z + h * .3), mat_flat("Blind", (.85, .82, .74), .9), parent)

def door(parent, x, face_y, w=1.0, h=2.25, color=(.06, .16, .1), name="Door"):
    dm = mat_flat("DoorPaint", color, .35); fm = mat_flat("WindowFrame", (.95, .94, .9), .45); brass = mat_flat("Brass", (.8, .62, .3), .3, 1.0)
    box(f"{name}_leaf", (w, .06, h), (x, face_y + .26, h / 2 + .3), dm, parent, bevel=.01)
    for row in range(3):  # four-panel door mouldings
        for c in (-1, 1):
            box(f"{name}_panel", (w * .36, .02, h * .22), (x + c * w * .22, face_y + .225, .3 + h * (.2 + row * .27)), dm, parent, bevel=.006)
    box(f"{name}_fan", (w, .05, .42), (x, face_y + .24, h + .3 + .26), glass(), parent)
    box(f"{name}_fanframe", (w + .06, .07, .05), (x, face_y + .22, h + .3 + .02), fm, parent)
    cyl(f"{name}_knob", .035, .05, (x, face_y + .2, h * .55 + .3), brass, parent, rot=(math.pi / 2, 0, 0))
    box(f"{name}_letterbox", (.26, .02, .06), (x, face_y + .22, h * .45 + .3), brass, parent)
    for s in range(2): box(f"{name}_step", (w + .4 - s * .12, .35 - s * .1, .15), (x, face_y - .16 + s * .1, .075 + s * .15), mat_tex("stone", 3.0), parent, bevel=.01)

def setup_render(samples=64, res=(1600, 1000), sun_elev=18, sun_rot=200, strength=1.0, exposure=0.0):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = exposure
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes["Background"]
    sky = nt.nodes.new("ShaderNodeTexSky"); sky.sky_type = "NISHITA"; sky.sun_elevation = math.radians(sun_elev); sky.sun_rotation = math.radians(sun_rot)
    nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    sun = bpy.data.lights.new("Sun", "SUN"); sun.energy = 3.5 * strength; sun.angle = math.radians(1.5); so = bpy.data.objects.new("Sun", sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - sun_elev), 0, math.radians(sun_rot + 90))
    ground = box("Ground", (200, 200, .1), (0, 0, -.05), mat_tex("paving", 2.0))

def camera(loc, target, lens=35):
    sc = bpy.context.scene; cd = bpy.data.cameras.new("Cam"); c = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(c); sc.camera = c
    c.location = loc; c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); cd.lens = lens; return c

def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True); print("RENDERED", path)

def export(root, path_glb, path_blend=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in [root] + list(root.children_recursive): o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path_glb, use_selection=True, export_apply=True, export_format="GLB")
    if path_blend: bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=path_blend, compress=True)
    print("EXPORTED", path_glb)

def cut(target, size, loc):
    """Boolean a real opening (reveal) into a wall."""
    c = box("cutter", size, loc); c.display_type = "WIRE"; c.hide_render = True
    m = target.modifiers.new("Cut", "BOOLEAN"); m.object = c; m.operation = "DIFFERENCE"; m.solver = "EXACT"
    return c

def apply_cuts(target):
    bpy.context.view_layer.objects.active = target
    for m in list(target.modifiers):
        if m.type == "BOOLEAN":
            c = m.object; bpy.ops.object.modifier_apply(modifier=m.name); bpy.data.objects.remove(c)
    box_uv(target)

def gable(name, x, y0, y1, z0, rise, thick, mat, parent=None):
    """Triangular gable wall in the YZ plane at x (closes a pitched roof end)."""
    bm = bmesh.new(); ym = (y0 + y1) / 2
    pts = [(y0, z0), (y1, z0), (ym, z0 + rise)]
    vs = [bm.verts.new((x - thick / 2, py, pz)) for py, pz in pts] + [bm.verts.new((x + thick / 2, py, pz)) for py, pz in pts]
    bm.faces.new(vs[:3]); bm.faces.new(vs[3:][::-1])
    for a in range(3):
        b = (a + 1) % 3; bm.faces.new((vs[a], vs[b], vs[b + 3], vs[a + 3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_obj(name, bm, mat, parent); box_uv(o); return o

# ---------------- HQ mode: scanned Poly Haven materials, real glass, HDRI light ----------------
if os.environ.get("HQ") == "1":
    import lib2
    _SCAN = {"brick_london": ("brick_wall_10", .35), "brick_yellow": ("brick_wall_13", .3), "brick_red": ("painted_worn_brick", .35),
             "slate": ("roof_slates_02", .25), "concrete": ("concrete_panels", .45), "stone": ("plastered_wall_04", .3),
             "corrugated": ("corrugated_iron_02", .4), "asphalt": ("asphalt_02", .15), "paving": ("concrete_pavement_02", .3),
             "render_white": ("white_stucco_02", .35), "wood_painted_dark": ("brown_planks_05", .2), "roof_felt": ("concrete_slab_wall", .5)}
    _SCALE = {"brick_wall_10": 2.2, "brick_wall_13": 2.2, "painted_worn_brick": 2.2, "roof_slates_02": 2.0, "concrete_panels": 3.0, "plastered_wall_04": 2.5,
              "corrugated_iron_02": 2.0, "asphalt_02": 3.0, "concrete_pavement_02": 2.0, "white_stucco_02": 2.0, "brown_planks_05": 1.5, "concrete_slab_wall": 3.0}
    def mat_tex(name, tile=2.0, tint=(1, 1, 1), metal=0.0, rough_mul=1.0):
        key = ("HQ", name, tint)
        if key in _MATS: return _MATS[key]
        scan, grime = _SCAN.get(name, ("concrete_panels", .3)); t = tint if tint != (1, 1, 1) else None
        m = lib2.pbr(scan, _SCALE.get(scan, 2.0), tint=t, grime=grime, wear=.2, metal=metal, name=f"{name}_scan"); m["tile"] = tile; _MATS[key] = m; return m
    def glass(): 
        key = ("HQ", "glass")
        if key not in _MATS: m = lib2.real_glass("WindowGlass", (.9, .94, .93), .004, dirt=.08); m["tile"] = 1.0; _MATS[key] = m
        return _MATS[key]
    _orig_sash = sash_window
    def sash_window(parent, x, z, w, h, face_y, depth=.18, frame=(.95, .94, .9), glow=None, name="Win"):
        _orig_sash(parent, x, z, w, h, face_y, depth, frame, None, name)
        # the room behind the glass: lit or dark interior, a curtain edge, so the glass reads as glass
        room = mat_flat("RoomLit" if glow else "RoomDark", (.9, .62, .32) if glow else (.035, .032, .03), .9, emit=(1, .68, .35) if glow else None, emit_strength=1.6 if glow else 0)
        box(f"{name}_room", (w - .1, .02, h - .1), (x, face_y + depth + .25, z), room, parent)
        box(f"{name}_curtain", (w * .22, .03, h - .14), (x - w * .34, face_y + depth + .1, z), mat_flat("Curtain", (.55, .5, .42), .95), parent)
    def setup_render(samples=64, res=(1600, 1000), sun_elev=18, sun_rot=200, strength=1.0, exposure=0.0):
        lib2.hdri_world(os.environ.get("HDRI", "german_town_street"), strength=1.0, rot=math.radians(sun_rot), exposure=float(os.environ.get("EXPO", 0)), samples=samples, res=res)
        box("Ground", (200, 200, .1), (0, 0, -.05), mat_tex("paving", 2.0))
