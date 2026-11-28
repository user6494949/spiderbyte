# High-detail vehicles (original designs, no real badges): black cab, double-decker bus, hatchback.
# Bodies are lofted from cross-sections and subdivided for smooth surfaces; real glass; detailed wheels; interiors; clear-coat paint with wear.
import bpy, bmesh, sys, os, math, random
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__)); from lib2 import *
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; WHICH = args[1]; os.makedirs(OUT, exist_ok=True); reset(); sc = bpy.context.scene
random.seed(4)

def link(o, parent):
    sc.collection.objects.link(o); o.parent = parent; return o

def loft(name, sections, n=24, power=4.0, mat=None, parent=None, subd=2, cap=True):
    """sections: list of (y, half_width, z_bottom, z_top, power). Builds a superellipse tube along Y, subdivided."""
    bm = bmesh.new(); rings = []
    for (y, hw, zb, zt, pw) in sections:
        ring = []; zc = (zb + zt) / 2; hz = (zt - zb) / 2
        for k in range(n):
            a = 2 * math.pi * k / n; c, s = math.cos(a), math.sin(a)
            x = hw * math.copysign(abs(c) ** (2 / pw), c); z = zc + hz * math.copysign(abs(s) ** (2 / pw), s)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    if cap: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    if subd: s = o.modifiers.new("Subd", "SUBSURF"); s.levels = s.render_levels = subd
    for p in me.polygons: p.use_smooth = True
    return link(o, parent) if parent else (sc.collection.objects.link(o) or o)

def part(name, prim, mat, parent, loc, scale=(1, 1, 1), rot=(0, 0, 0), bevel=0.0, **kw):
    getattr(bpy.ops.mesh, f"primitive_{prim}_add")(location=loc, rotation=rot, **kw); o = bpy.context.active_object; o.name = name
    o.scale = tuple(v / 2 for v in scale) if prim == "cube" else scale     # Blender's default cube is 2 m across
    o.data.materials.append(mat); o.parent = parent
    if bevel: b = o.modifiers.new("Bevel", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    for p in o.data.polygons: p.use_smooth = True
    return o

tyre = paint_mat("TyreRubber", (.018, .018, .02), .78, grime=.6); rim_m = paint_mat("AlloyRim", (.62, .63, .65), .25, 1.0, wear=.3, grime=.5)
disc = paint_mat("BrakeDisc", (.35, .33, .32), .45, 1.0, grime=.7); chrome = paint_mat("Chrome", (.93, .93, .94), .06, 1.0, scratch=.3)
blackp = paint_mat("BlackTrim", (.015, .015, .017), .55, grime=.4); seal = paint_mat("RubberSeal", (.01, .01, .01), .7)
glass = real_glass("AutoGlass", (.85, .9, .88), .005, dirt=.05); lens_m = real_glass("LampLens", (1, 1, 1), .0)
seat_m = pbr("leather_red_03", .4, tint=(.15, .15, .17), name="SeatLeather"); dash_m = paint_mat("Dash", (.03, .03, .035), .6)

ARCHES = []
def arches(objs, wheels, r):
    for (x, y) in wheels:
        bpy.ops.mesh.primitive_cylinder_add(radius=r + .06, depth=3.0, location=(0, y, r), rotation=(0, math.pi / 2, 0), vertices=48); c = bpy.context.active_object; c.hide_render = True; c.display_type = "WIRE"; ARCHES.append(c)
        for o in objs:
            m = o.modifiers.new("Arch", "BOOLEAN"); m.object = c; m.operation = "DIFFERENCE"; m.solver = "EXACT"
        break_ = None
    for o in objs:   # inner arch liners
        pass

def wheel(parent, x, y, r=.33, w=.22, spokes=5):
    sgn = 1 if x > 0 else -1; wroot = bpy.data.objects.new("Wheel", None); link(wroot, parent); wroot.location = (x, y, r)
    t = part("Tyre", "torus", tyre, wroot, (0, 0, 0), rot=(0, math.pi / 2, 0), major_radius=r - w * .28, minor_radius=w * .45, major_segments=64, minor_segments=20)
    t.scale = (1, 1, 1.25)
    tread = t.modifiers.new("Tread", "DISPLACE"); tx = bpy.data.textures.new("tread", "STUCCI"); tx.noise_scale = .02; tread.texture = tx; tread.strength = .004
    part("RimBarrel", "cylinder", rim_m, wroot, (0, 0, 0), rot=(0, math.pi / 2, 0), radius=r * .66, depth=w * .8, vertices=48, end_fill_type="NOTHING")
    part("RimFace", "cylinder", paint_mat("RimShadow", (.04, .04, .045), .5), wroot, (-sgn * w * .1, 0, 0), rot=(0, math.pi / 2, 0), radius=r * .64, depth=.01, vertices=48)
    part("RimLip", "torus", chrome, wroot, (sgn * w * .36, 0, 0), rot=(0, math.pi / 2, 0), major_radius=r * .66, minor_radius=.008, major_segments=48)
    part("Disc", "cylinder", disc, wroot, (-sgn * .02, 0, 0), rot=(0, math.pi / 2, 0), radius=r * .52, depth=.025, vertices=40)
    part("Caliper", "cube", paint_mat("Caliper", (.25, .02, .02), .4), wroot, (-sgn * .01, .0, r * .42), scale=(.03, .07, .035), bevel=.008)
    for k in range(spokes):
        a = 2 * math.pi * k / spokes
        part("Spoke", "cube", rim_m, wroot, (sgn * w * .3, math.sin(a) * r * .33, math.cos(a) * r * .33), scale=(.018, .035, r * .3), rot=(-a, 0, 0), bevel=.006)
    part("Hub", "cylinder", chrome, wroot, (sgn * w * .34, 0, 0), rot=(0, math.pi / 2, 0), radius=r * .12, depth=.03, vertices=32)
    for k in range(5):
        a = 2 * math.pi * k / 5; part("Nut", "cylinder", chrome, wroot, (sgn * w * .36, math.sin(a) * r * .07, math.cos(a) * r * .07), rot=(0, math.pi / 2, 0), radius=.009, depth=.02, vertices=6)
    return wroot

def lamp(parent, loc, size, color=(1, .97, .9), emit=0.0, kind="head"):
    part(f"{kind}_housing", "cube", blackp, parent, (loc[0], loc[1] - size[1] * .3, loc[2]), scale=(size[0], size[1] * .6, size[2]), bevel=.01)
    part(f"{kind}_reflector", "uv_sphere", chrome, parent, (loc[0], loc[1] + size[1] * .2, loc[2]), scale=(size[0] * .45, size[1] * .3, size[2] * .45), segments=24, ring_count=12)
    part(f"{kind}_bulb", "uv_sphere", emissive(f"{kind}_bulb", color, emit) if emit else paint_mat(f"{kind}_bulbOff", color, .2), parent, (loc[0], loc[1] + size[1] * .3, loc[2]), scale=(.015, .015, .015))
    part(f"{kind}_lens", "cube", lens_m if kind == "head" else real_glass(f"{kind}_lens", color, .02), parent, (loc[0], loc[1] + size[1] * .55, loc[2]), scale=(size[0] * 1.02, .01, size[2] * 1.02), bevel=.006)

def plate(parent, loc, front=True, text="NH24 BYT"):
    import tempfile
    part("PlateBack", "cube", blackp, parent, loc, scale=(.53, .012, .13), bevel=.004)
    m = bpy.data.materials.new("Plate_" + ("F" if front else "R")); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = ((.95, .95, .93, 1) if front else (.95, .78, .05, 1)); b.inputs["Roughness"].default_value = .3
    part("Plate", "cube", m, parent, (loc[0], loc[1] + (.008 if front else -.008), loc[2]), scale=(.52, .004, .11))
    # characters as dark raised strips (no real registration)
    for k, ch in enumerate(text.replace(" ", "")):
        part("PlateChar", "cube", paint_mat("PlateInk", (.02, .02, .02), .4), parent, (loc[0] - .21 + k * .06 + (.03 if k > 3 else 0), loc[1] + (.012 if front else -.012), loc[2]), scale=(.04, .003, .075))

def interior(parent, y_front, y_back, width, floor_z, seat_rows=2):
    for r in range(seat_rows):
        y = y_front - .55 - r * .85
        for s in ((-1, 1) if r == 0 else (0,)):
            x = s * width * .25; w = width * .42 if r == 0 else width * .86
            part("SeatBase", "cube", seat_m, parent, (x, y, floor_z + .3), scale=(w, .5, .14), bevel=.04)
            part("SeatBack", "cube", seat_m, parent, (x, y - .27, floor_z + .65), scale=(w, .12, .6), rot=(-.18, 0, 0), bevel=.04)
            part("Headrest", "cube", seat_m, parent, (x, y - .33, floor_z + 1.03), scale=(w * .45, .1, .16), bevel=.03)
    part("Dash", "cube", dash_m, parent, (0, y_front - .05, floor_z + .62), scale=(width * .96, .35, .25), bevel=.04)
    sw = part("SteeringWheel", "torus", blackp, parent, (width * .25, y_front - .3, floor_z + .78), rot=(math.radians(65), 0, 0), major_radius=.17, minor_radius=.018)
    part("Column", "cylinder", blackp, parent, (width * .25, y_front - .2, floor_z + .72), rot=(math.radians(65), 0, 0), radius=.03, depth=.25)
    part("Floor", "cube", paint_mat("Carpet", (.05, .05, .055), .95), parent, (0, (y_front + y_back) / 2, floor_z + .02), scale=(width * .95, y_front - y_back, .03))

root = bpy.data.objects.new(WHICH, None); sc.collection.objects.link(root)

if WHICH == "cab":
    body_m = paint_mat("CabPaint", (.006, .006, .007), .22, .4, clearcoat=1.0, wear=.15, grime=.35, scratch=.4)
    L = 4.58
    secs = [(-L / 2, .80, .32, .95, 3), (-L / 2 + .12, .9, .25, 1.05, 4), (-1.2, .93, .22, 1.08, 4.5), (0, .94, .22, 1.08, 4.5), (1.3, .93, .22, 1.04, 4.5),
            (L / 2 - .25, .9, .26, .98, 4), (L / 2 - .05, .82, .32, .88, 3)]
    loft("Body", secs, 32, mat=body_m, parent=root)
    cab = [(-1.75, .74, 1.0, 1.62, 6), (-1.55, .78, 1.0, 1.76, 10), (-.2, .8, 1.0, 1.8, 12), (.7, .8, 1.0, 1.78, 12), (1.0, .78, 1.0, 1.6, 9), (1.3, .74, 1.0, 1.1, 5)]
    loft("Greenhouse", cab, 32, mat=glass, parent=root)
    loft("Roof", [(-1.62, .75, 1.73, 1.8, 10), (-.2, .79, 1.76, 1.84, 14), (.78, .78, 1.75, 1.82, 14), (.95, .74, 1.66, 1.73, 8)], 24, mat=body_m, parent=root)
    for y, zt, w_ in ((-1.6, 1.74, .16), (-.35, 1.8, .1), (.9, 1.6, .09)):   # pillars sized to the glasshouse
        for s in (-1, 1): part("Pillar", "cube", body_m, root, (s * .775, y, (1.02 + zt) / 2), scale=(.035, w_, zt - 1.02), bevel=.015)
    for s in (-1, 1):
        part("DoorLine", "cube", seal, root, (s * .945, -.35, .68), scale=(.004, .004, .8)); part("DoorLine2", "cube", seal, root, (s * .945, .75, .68), scale=(.004, .004, .8))
        part("Handle", "cube", chrome, root, (s * .955, .55, .92), scale=(.012, .15, .03), bevel=.008)
        part("Mirror", "cube", body_m, root, (s * .99, 1.05, 1.12), scale=(.12, .08, .1), bevel=.03); part("MirrorGlass", "cube", chrome, root, (s * .99, 1.01, 1.12), scale=(.1, .005, .08))
        part("SideSkirt", "cube", blackp, root, (s * .93, 0, .3), scale=(.02, 2.6, .07), bevel=.01)
    part("Grille", "cube", chrome, root, (0, L / 2 - .02, .62), scale=(.72, .03, .28), bevel=.02)
    for k in range(7): part("GrilleBar", "cube", blackp, root, (0, L / 2 - .005, .52 + k * .035), scale=(.7, .01, .012))
    for s in (-1, 1):
        lamp(root, (s * .62, L / 2 - .12, .78), (.17, .16, .17), emit=0, kind="head")
        lamp(root, (s * .7, -L / 2 + .06, .8), (.12, .06, .22), color=(.8, .05, .03), kind="tail")
    part("BumperF", "cube", blackp, root, (0, L / 2 + .03, .42), scale=(1.78, .14, .16), bevel=.04); part("BumperR", "cube", blackp, root, (0, -L / 2 - .03, .45), scale=(1.78, .14, .16), bevel=.04)
    plate(root, (0, L / 2 + .11, .42), True, "NH14 CAB"); plate(root, (0, -L / 2 - .11, .7), False, "NH14 CAB")
    part("TaxiSign", "cube", emissive("TaxiSign", (1, .65, .08), 3.0), root, (0, .75, 1.88), scale=(.48, .16, .12), bevel=.03)
    part("TaxiSignBase", "cube", blackp, root, (0, .75, 1.83), scale=(.52, .2, .03))
    interior(root, 1.05, -1.6, 1.5, .32, seat_rows=2)
    arches([o for o in root.children if o.name.startswith("Body")], [(0, 1.45), (0, -1.45)], .34)
    part("Partition", "cube", real_glass("Partition", (.9, .9, .9), .02), root, (0, .05, 1.2), scale=(1.45, .02, .7))
    for x, y in ((-.8, 1.45), (.8, 1.45), (-.8, -1.45), (.8, -1.45)): wheel(root, x, y, .34, .21)
    for k in range(2): part("Exhaust", "cylinder", chrome, root, (.5, -L / 2 - .05, .28), rot=(math.pi / 2, 0, 0), radius=.035, depth=.12)
    cam = ((4.6, 6.4, 1.35), (0, .1, .75), 45)

elif WHICH == "bus":
    red = paint_mat("BusRed", (.55, .015, .015), .3, .1, clearcoat=.6, wear=.2, grime=.45, scratch=.3)
    L = 10.6
    loft("LowerDeck", [(-L / 2, 1.25, .35, 2.45, 8), (-L / 2 + .2, 1.27, .32, 2.48, 10), (L / 2 - .25, 1.27, .32, 2.48, 10), (L / 2, 1.22, .38, 2.4, 8)], 24, mat=red, parent=root)
    loft("UpperDeck", [(-L / 2 + .05, 1.24, 2.45, 4.28, 8), (-L / 2 + .3, 1.27, 2.45, 4.38, 9), (L / 2 - .5, 1.27, 2.45, 4.38, 9), (L / 2 - .1, 1.2, 2.45, 4.15, 7)], 24, mat=red, parent=root)
    for z, h in ((1.75, .85), (3.45, .82)):
        for s in (-1, 1):
            part("WindowBand", "cube", glass, root, (s * 1.272, 0, z), scale=(.02, L - .9, h))
            for k in range(9): part("WinPillar", "cube", red, root, (s * 1.282, -L / 2 + .9 + k * 1.1, z), scale=(.025, .09, h + .02), bevel=.01)
            part("WinSeal", "cube", seal, root, (s * 1.285, 0, z + h / 2 + .01), scale=(.01, L - .9, .02)); part("WinSeal2", "cube", seal, root, (s * 1.285, 0, z - h / 2 - .01), scale=(.01, L - .9, .02))
    part("Windscreen", "cube", glass, root, (0, L / 2 + .002, 1.72), scale=(2.3, .02, 1.05)); part("UpperScreen", "cube", glass, root, (0, L / 2 - .24, 3.45), scale=(2.25, .02, .95))
    part("DestBlind", "cube", emissive("DestLED", (1, .62, .08), 2.5), root, (0, L / 2 + .02, 2.62), scale=(1.7, .02, .3))
    part("Stripe", "cube", paint_mat("BusGold", (.85, .62, .12), .35, .6), root, (0, 0, 2.45), scale=(2.56, L + .02, .09))
    part("Roof", "cube", paint_mat("BusRoof", (.75, .74, .72), .55, grime=.6), root, (0, 0, 4.38), scale=(2.4, L - .7, .06), bevel=.03)
    for k in range(2): part("Door", "cube", glass, root, (1.274, L / 2 - 1.2 - k * 4.6, 1.3), scale=(.02, 1.15, 1.9))
    for k in range(2): part("DoorFrame", "cube", seal, root, (1.28, L / 2 - 1.2 - k * 4.6, 1.3), scale=(.01, 1.2, 1.95))
    for s in (-1, 1):
        lamp(root, (s * .9, L / 2 + .02, .82), (.25, .1, .16), kind="head")
        lamp(root, (s * 1.1, -L / 2 - .02, .95), (.14, .06, .3), color=(.8, .05, .03), kind="tail")
        part("Mirror", "cube", blackp, root, (s * 1.45, L / 2 - .2, 2.3), scale=(.08, .1, .35), bevel=.02); part("MirrorArm", "cube", blackp, root, (s * 1.35, L / 2 - .2, 2.55), scale=(.25, .03, .03))
    part("BumperF", "cube", blackp, root, (0, L / 2 + .06, .5), scale=(2.5, .14, .3), bevel=.04); part("BumperR", "cube", blackp, root, (0, -L / 2 - .06, .5), scale=(2.5, .14, .3), bevel=.04)
    plate(root, (0, L / 2 + .14, .55), True, "NH22 BUS"); plate(root, (0, -L / 2 - .14, .9), False, "NH22 BUS")
    part("Grille", "cube", blackp, root, (0, -L / 2 - .01, 1.6), scale=(1.8, .02, .5))
    for k in range(12): part("Slat", "cube", chrome, root, (0, -L / 2 - .02, 1.4 + k * .04), scale=(1.75, .01, .012))
    # seats visible through the glass, both decks
    for deck, z in ((0, .4), (1, 2.5)):
        for r in range(9):
            for s in (-1, 1):
                y = L / 2 - 1.6 - r * 1.0
                part("BusSeat", "cube", pbr("fabric_pattern_05", .3, tint=(.4, .2, .5)), root, (s * .65, y, z + .45), scale=(.85, .45, .12), bevel=.03)
                part("BusSeatBack", "cube", pbr("fabric_pattern_05", .3, tint=(.4, .2, .5)), root, (s * .65, y - .22, z + .8), scale=(.85, .08, .6), bevel=.03)
        part("Deck", "cube", pbr("rubber_tiles", .5), root, (0, 0, z + .05), scale=(2.4, L - .4, .05))
        for k in range(5): part("Pole", "cylinder", paint_mat("PoleYellow", (.85, .62, .05), .3), root, (.12, L / 2 - 1.2 - k * 2.0, z + 1.0), radius=.02, depth=2.0 if deck == 0 else 1.8)
    arches([o for o in root.children if o.name.startswith("LowerDeck")], [(0, 3.4), (0, -3.0)], .5)
    for x, y in ((-1.1, 3.4), (1.1, 3.4), (-1.1, -3.0), (1.1, -3.0)): wheel(root, x, y, .5, .3, spokes=8)
    cam = ((7.5, 13, 2.2), (0, 0, 2.0), 40)

elif WHICH == "hatchback":
    body_m = paint_mat("HatchPaint", (.05, .12, .26), .2, .5, clearcoat=1.0, wear=.1, grime=.3, scratch=.35)
    L = 4.1
    loft("Body", [(-L / 2, .82, .32, .92, 3), (-L / 2 + .15, .88, .26, 1.0, 4), (-.8, .9, .24, 1.02, 4.5), (.6, .9, .24, 1.0, 4.5), (1.5, .88, .28, .9, 4), (L / 2, .78, .36, .72, 3)], 32, mat=body_m, parent=root)
    loft("Greenhouse", [(-1.95, .7, .98, 1.42, 3), (-1.75, .75, .98, 1.5, 4), (-.4, .78, .98, 1.52, 5), (.35, .78, .98, 1.48, 5), (.9, .74, .98, 1.05, 3)], 32, mat=glass, parent=root)
    loft("Roof", [(-1.75, .7, 1.46, 1.52, 4), (-.4, .74, 1.48, 1.55, 6), (.3, .73, 1.46, 1.52, 5)], 24, mat=body_m, parent=root)
    for y, h in ((-1.8, .45), (-.25, .5), (.55, .4)):
        for s in (-1, 1): part("Pillar", "cube", body_m, root, (s * .755, y, 1.22), scale=(.04, .12, h), bevel=.02)
    for s in (-1, 1):
        part("Handle", "cube", chrome, root, (s * .905, .1, .92), scale=(.012, .14, .03), bevel=.008); part("DoorLine", "cube", seal, root, (s * .905, -.35, .65), scale=(.004, .004, .7))
        part("Mirror", "cube", body_m, root, (s * .95, .62, 1.08), scale=(.1, .08, .09), bevel=.03)
        lamp(root, (s * .6, L / 2 - .1, .78), (.22, .14, .1), kind="head"); lamp(root, (s * .68, -L / 2 + .04, .9), (.18, .06, .14), color=(.8, .05, .03), kind="tail")
    part("BumperF", "cube", blackp, root, (0, L / 2 + .02, .42), scale=(1.72, .14, .2), bevel=.05); part("BumperR", "cube", blackp, root, (0, -L / 2 - .02, .45), scale=(1.72, .14, .2), bevel=.05)
    part("Grille", "cube", blackp, root, (0, L / 2 + .005, .58), scale=(.9, .02, .16), bevel=.02)
    plate(root, (0, L / 2 + .1, .42), True, "NH19 DON"); plate(root, (0, -L / 2 - .1, .62), False, "NH19 DON")
    interior(root, .7, -1.7, 1.45, .28, 2)
    arches([o for o in root.children if o.name.startswith("Body")], [(0, 1.3), (0, -1.3)], .32)
    for x, y in ((-.8, 1.3), (.8, 1.3), (-.8, -1.3), (.8, -1.3)): wheel(root, x, y, .32, .2, 6)
    cam = ((3.8, 5.2, 1.3), (0, 0, .7), 50)

# scene: scanned road + kerb + pavement, HDRI daylight
hdri_world("kloofendal_48d_partly_cloudy_puresky", strength=1.0, rot=math.radians(60), samples=int(os.environ.get("SAMPLES", 128)), res=(1800, 1100))
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); g = bpy.context.active_object; g.data.materials.append(pbr("asphalt_02", 2.5, grime=.15))
bpy.ops.mesh.primitive_cube_add(size=1, location=(-3.2, 0, .07)); k = bpy.context.active_object; k.scale = (.3, 60, .14); k.data.materials.append(pbr("granite_tile", 1.0, grime=.5))
bpy.ops.mesh.primitive_cube_add(size=1, location=(-6.4, 0, .07)); p = bpy.context.active_object; p.scale = (6, 60, .14); p.data.materials.append(pbr("concrete_pavement_02", 1.5, grime=.3))
for y in range(-20, 21, 6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.4, y, .003)); ln = bpy.context.active_object; ln.scale = (.12, 2.0, .005); ln.data.materials.append(paint_mat("RoadPaint", (.85, .85, .82), .6, grime=.4))
(cl, ct, lens) = cam; look(cl, ct, lens, dof=8)
sc.render.filepath = os.path.join(OUT, f"{WHICH}.png"); bpy.ops.render.render(write_still=True); print("RENDERED", WHICH)
bpy.ops.object.select_all(action="DESELECT")
for o in [root] + list(root.children_recursive): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{WHICH}.glb"), use_selection=True, export_apply=True, export_format="GLB")
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{WHICH}.blend"), compress=True); print("SAVED", WHICH)
