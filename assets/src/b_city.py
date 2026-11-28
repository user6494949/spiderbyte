# New Harbor building kit (all names and brands made up): council tower, corner shop, pub, office, glass tower, warehouse, Okafor's lab.
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__)); from lib import *
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; WHICH = args[1]; os.makedirs(OUT, exist_ok=True)
random.seed(hash(WHICH) % 999); reset()
root = bpy.data.objects.new(WHICH, None); bpy.context.scene.collection.objects.link(root)

def sign(name, img, w, h, loc, rot=(math.pi / 2, 0, 0), lit=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(TEX, img)); m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"])
    m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = lit; b.inputs["Roughness"].default_value = .4
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name; o.scale = (w, h, 1); o.data.materials.append(m); o.parent = root
    return o

def railing(x0, x1, y, z, h=1.05, parent=root):
    metal = mat_flat("Railing", (.12, .13, .14), .4, .8)
    box("rail_top", (x1 - x0, .05, .05), ((x0 + x1) / 2, y, z + h), metal, parent)
    n = int((x1 - x0) / .12)
    for k in range(n + 1): box("rail_bar", (.02, .02, h), (x0 + k * (x1 - x0) / n, y, z + h / 2), metal, parent)

def flat_roof_kit(cx, cy, w, d, top, props=True):
    felt = mat_tex("roof_felt", 2.0); stone = mat_tex("stone", 3.0)
    box("roof", (w - .1, d - .1, .2), (cx, cy, top + .1), felt, root)
    for (sx, sy, px, py) in [(w, .3, cx, cy - d / 2), (w, .3, cx, cy + d / 2), (.3, d, cx - w / 2, cy), (.3, d, cx + w / 2, cy)]:
        box("parapet", (sx, sy, .9), (px, py, top + .45), stone, root, bevel=.01)
    if props:
        metal = mat_flat("Galv", (.55, .57, .58), .35, .9)
        for k in range(3):
            box("ac_unit", (1.2, .8, .9), (cx - w / 3 + k * 1.6, cy + d / 4, top + .65), metal, root, bevel=.03)
            cyl("ac_fan", .3, .05, (cx - w / 3 + k * 1.6, cy + d / 4, top + 1.12), mat_flat("Dark", (.05, .05, .05), .6), root, verts=20)
        cyl("vent", .25, 1.4, (cx + w / 3, cy - d / 4, top + .9), metal, root, verts=16)

# ---------------- council tower block (14 storeys, balconies, stair core) ----------------
if WHICH == "council_tower":
    FL, NF, W, D = 2.8, 14, 20.0, 14.0
    conc = mat_tex("concrete", 4.0); H = FL * NF
    wall = box("tower", (W, D, H), (0, D / 2, H / 2), conc, root)
    core = box("stair_core", (4.0, 3.0, H + 3.5), (W / 2 - 2.8, D + 1.0, (H + 3.5) / 2), mat_tex("brick_yellow", 2.0), root)
    for f in range(1, NF):
        z = f * FL
        box(f"slab{f}", (W + .2, 1.5, .22), (0, -.75, z), conc, root, bevel=.01)          # balcony slab
        railing(-W / 2, W / 2, -1.45, z + .11, 1.05)
        for k in range(4):
            x = -W / 2 + 2.5 + k * 5.0
            lit = (1, .8, .55) if random.random() < .28 else None
            sash = box(f"win{f}_{k}", (2.4, .08, 1.5), (x, -.02, z + 1.25), glass() if not lit else mat_flat("LitGlass", (.9, .75, .5), .1, emit=lit, emit_strength=2), root)
            box(f"door{f}_{k}", (.9, .08, 2.1), (x + 1.7, -.02, z + 1.05), mat_flat("BalconyDoor", (.75, .78, .8), .4), root)
            if random.random() < .35: box("satdish", (.6, .1, .6), (x - 1.0, -1.2, z + 1.7), mat_flat("Dish", (.85, .85, .85), .4), root, rot=(0.3, 0, .4))
            if random.random() < .25: box("washing", (1.2, .02, .5), (x, -1.3, z + 1.4), mat_flat("Laundry", (random.random(), .5, .7), .9), root)
    box("entrance_canopy", (5, 2.5, .3), (-3, -1.25, 3.0), conc, root)
    box("entrance_door", (2.4, .1, 2.4), (-3, -.05, 1.2), glass(), root)
    flat_roof_kit(0, D / 2, W, D, H)
    cam = ((-32, -38, 8), (0, 6, 18), 30)

# ---------------- corner shop (end of terrace with shopfront) + flat above ----------------
elif WHICH == "corner_shop":
    W, D, H = 7.0, 10.0, 6.6
    brk = mat_tex("brick_london", 2.0, tint=(.72, .66, .62)); stone = mat_tex("stone", 3.0)
    wall = box("shop", (W, D, H), (0, D / 2, H / 2), brk, root)
    cut(wall, (6.2, .5, 3.0), (0, 0, 1.75)); apply_cuts(wall)
    box("stallriser", (6.2, .25, .6), (0, .12, .55), mat_flat("TileGreen", (.08, .22, .16), .25), root, bevel=.01)
    box("shop_glass", (6.0, .04, 2.2), (0, .18, 2.0), glass(), root)
    for k in range(5): box("mullion", (.07, .1, 2.3), (-3 + k * 1.5, .16, 2.0), mat_flat("Aluminium", (.7, .72, .74), .3, .9), root)
    box("fascia", (7.2, .3, .9), (0, -.15, 3.65), mat_flat("Fascia", (.11, .3, .55), .4), root, bevel=.02)
    sign("sign_mos", "sign_mos.png", 6.4, 1.2, (0, -.31, 3.65))
    box("shutter_box", (6.6, .4, .35), (0, -.2, 3.05), mat_flat("Galv", (.55, .57, .58), .35, .9), root)
    # awning
    box("awning", (6.6, 1.6, .06), (0, -.9, 2.95), mat_flat("Awning", (.12, .35, .6), .8), root, rot=(-.32, 0, 0))
    for k, wx in enumerate((-1.8, 1.8)): sash_window(root, wx, 5.0, 1.1, 1.6, 0, name=f"flat{k}")
    for wx in (-1.8, 1.8): pass
    # produce crates out front, ice-cream style A-board, paper rack
    for k in range(4):
        box("crate", (.6, .4, .35), (-2.4 + k * .7, -.6, .45), mat_tex("wood_painted_dark", 1.0, tint=(1.6, 1.4, 1.1)), root, bevel=.01)
        for f in range(6): cyl("fruit", .07, .1, (-2.6 + k * .7 + (f % 3) * .17, -.65 + (f // 3) * .15, .66), mat_flat("Fruit", [(.8, .1, .05), (.95, .7, .05), (.2, .6, .1), (.9, .4, .05)][k], .5), root, verts=10)
    box("aboard", (.6, .05, .9), (2.6, -1.2, .45), mat_flat("Chalk", (.05, .05, .05), .9), root, rot=(.25, 0, 0))
    pitch = math.radians(35); rh = (D / 2) * math.tan(pitch); rl = (D / 2) / math.cos(pitch)
    for s in (-1, 1): box(f"roof{s}", (W + .02, rl + .3, .08), (0, D / 2 + s * (D / 4), H + rh / 2), mat_tex("slate", 2.0), root, rot=(-s * pitch, 0, 0))
    for gx in (-W / 2, W / 2): gable("gable", gx, 0, D, H, rh, .3, brk, root)
    cam = ((-9, -11, 2.4), (0, 2, 3.0), 30)

# ---------------- pub: The Rusty Anchor (green glazed tiles, hanging sign, lamps) ----------------
elif WHICH == "pub":
    W, D, H = 12.0, 12.0, 9.5
    brk = mat_tex("brick_red", 2.0); tile = mat_flat("GlazedTile", (.06, .22, .17), .15)
    wall = box("pub", (W, D, H), (0, D / 2, H / 2), brk, root)
    for x in (-3.6, 0, 3.6): cut(wall, (2.6, .5, 2.6), (x, 0, 1.9))
    for x in (-3.6, 3.6): cut(wall, (1.2, .4, 1.9), (x, 0, 6.2))
    apply_cuts(wall)
    tiles = box("tiles", (W + .1, .2, 3.6), (0, -.1, 1.8), tile, root)
    for x in (-3.6, 0, 3.6): cut(tiles, (2.6, .6, 2.6), (x, 0, 1.9))
    apply_cuts(tiles)
    for x in (-3.6, 0, 3.6):
        box("pub_glass", (2.5, .04, 2.5), (x, .2, 1.9), mat_flat("Amber", (.35, .2, .08), .1, emit=(1, .6, .25), emit_strength=1.2), root)
        for k in (-1, 0, 1): box("bar", (.05, .08, 2.6), (x + k * .8, .16, 1.9), mat_flat("Gold", (.7, .55, .2), .3, 1), root)
    box("fascia", (W + .2, .35, .9), (0, -.2, 4.05), tile, root, bevel=.02)
    sign("sign_anchor", "sign_anchor.png", 8.0, 1.5, (0, -.38, 4.05))
    for x in (-3.6, 3.6): sash_window(root, x, 6.2, 1.15, 1.85, 0, name=f"upper{x}")
    box("bracket", (.08, 1.3, .08), (W / 2 - .6, -.65, 5.0), mat_flat("Iron", (.03, .03, .03), .5, .6), root)
    box("hanging_sign", (.06, .9, 1.1), (W / 2 - .6, -1.1, 4.3), mat_flat("SignBoard", (.1, .25, .2), .6), root, bevel=.02)
    for x in (-5.4, 5.4):
        cyl("lamp", .18, .4, (x, -.35, 3.3), mat_flat("LampGlass", (1, .8, .5), .2, emit=(1, .75, .4), emit_strength=6), root, verts=12)
    for k in range(3):
        box("planter", (1.0, .4, .45), (-3.6 + k * 3.6, -.5, 3.8), mat_flat("Planter", (.05, .05, .05), .6), root)
        for f in range(5): cyl("flower", .12, .2, (-3.95 + k * 3.6 + f * .18, -.5, 4.12), mat_flat("Flowers", [(.8, .1, .3), (.95, .8, .1), (.6, .2, .7)][k], .7), root, verts=8)
    box("bench", (2.0, .5, .08), (-3.6, -1.6, .45), mat_tex("wood_painted_dark", 1.0, tint=(1.8, 1.5, 1.1)), root)
    flat_roof_kit(0, D / 2, W, D, H, props=False)
    for x in (-4, 4): box("chimney", (1.0, 1.2, 2.0), (x, D / 2, H + 1.0), brk, root)
    cam = ((-11, -13, 2.5), (0, 2, 4.0), 30)

# ---------------- Midtown office: Portland stone, cornice, giant order pilasters ----------------
elif WHICH == "office":
    W, D, NF, FL = 30.0, 24.0, 9, 3.6
    stone = mat_tex("stone", 3.0); H = NF * FL + 1.2
    wall = box("office", (W, D, H), (0, D / 2, H / 2), stone, root)
    for f in range(NF):
        for k in range(8): cut(wall, (2.4, .5, 2.3), (-W / 2 + 2.3 + k * 3.65, 0, 1.8 + f * FL + 1.2))
    apply_cuts(wall)
    for f in range(NF):
        for k in range(8):
            x = -W / 2 + 2.3 + k * 3.65; z = 1.8 + f * FL + 1.2
            lit = (1, .92, .8) if random.random() < .35 else None
            box("og", (2.35, .04, 2.25), (x, .18, z), glass() if not lit else mat_flat("LitOffice", (.9, .9, .85), .1, emit=lit, emit_strength=2), root)
            box("transom", (2.35, .06, .05), (x, .15, z + .55), mat_flat("Bronze", (.25, .2, .14), .35, .9), root)
    for k in range(9): box("pilaster", (.7, .35, H - 5), (-W / 2 + .5 + k * 3.65 - .1, -.17, (H - 5) / 2 + 4.5), stone, root, bevel=.02)
    box("plinth", (W + .4, .6, 4.5), (0, -.25, 2.25), mat_tex("stone", 3.0, tint=(.8, .78, .75)), root, bevel=.02)
    box("cornice", (W + 1.2, 1.4, .8), (0, -.3, H - .4), stone, root, bevel=.08)
    box("entrance", (5, .3, 3.6), (0, -.1, 1.9), mat_flat("Bronze", (.25, .2, .14), .35, .9), root)
    box("entrance_glass", (4.4, .1, 3.2), (0, -.22, 1.8), glass(), root)
    for x in (-4, 4): box("flag_pole", (.08, 2.5, .08), (x, -1.2, 5.5), mat_flat("Chrome", (.9, .9, .9), .2, 1), root, rot=(.5, 0, 0))
    flat_roof_kit(0, D / 2, W, D, H)
    cyl("water_tank", 2.0, 3.5, (W / 4, D * .7, H + 2.6), mat_tex("wood_painted_dark", 1.0, tint=(1.5, 1.2, .9)), root, verts=24)
    cam = ((-40, -42, 6), (0, 8, 16), 30)

# ---------------- Downtown glass tower: curtain wall, setbacks, lit crown ----------------
elif WHICH == "glass_tower":
    tiers = [(36, 36, 110), (30, 30, 60), (22, 22, 40)]; z = 0
    gl = mat_flat("CurtainGlass", (.22, .3, .36), .03, .92); mull = mat_flat("Mullion", (.6, .64, .68), .25, .95); spandrel = mat_flat("Spandrel", (.12, .14, .17), .3, .7)
    for i, (w, d, h) in enumerate(tiers):
        box(f"tier{i}", (w, d, h), (0, 0, z + h / 2), gl, root)
        for k in range(int(w / 1.5) + 1):
            for s in (-1, 1):
                box("mull_v", (.12, .25, h), (-w / 2 + k * 1.5, s * d / 2, z + h / 2), mull, root)
                box("mull_v2", (.25, .12, h), (s * w / 2, -d / 2 + k * 1.5, z + h / 2), mull, root)
        for f in range(int(h / 4) + 1):
            for s in (-1, 1):
                box("spandrel", (w + .3, .3, .55), (0, s * d / 2, z + f * 4), spandrel, root)
                box("spandrel2", (.3, d + .3, .55), (s * w / 2, 0, z + f * 4), spandrel, root)
        z += h
        box(f"setback_ledge{i}", (w + .6, d + .6, .6), (0, 0, z), mat_flat("LedgeMetal", (.5, .52, .55), .3, .9), root)
    box("crown", (16, 16, 12), (0, 0, z + 6), mat_flat("CrownFins", (.55, .58, .62), .3, .9), root)
    for k in range(12):
        a = k / 12 * math.tau; box("fin", (.4, 3.5, 14), (math.cos(a) * 9, math.sin(a) * 9, z + 7), mat_flat("Fin", (.6, .62, .65), .25, .95), root, rot=(0, 0, a))
    cyl("spire", .6, 30, (0, 0, z + 27), mat_flat("Spire", (.8, .82, .85), .2, 1), root, verts=16, r2=.08)
    cyl("beacon", .5, .8, (0, 0, z + 42.5), mat_flat("Beacon", (1, .1, .05), .2, emit=(1, .05, .02), emit_strength=20), root)
    box("lobby", (36.4, 36.4, 8), (0, 0, 4), mat_flat("LobbyGlass", (.7, .6, .45), .05, emit=(1, .8, .55), emit_strength=.8), root)
    cam = ((-120, -150, 30), (0, 0, 100), 28)

# ---------------- Docks warehouse ----------------
elif WHICH == "warehouse":
    W, D, H = 36.0, 24.0, 11.0
    corr = mat_tex("corrugated", 2.0); brk = mat_tex("brick_red", 2.0)
    box("plinth_wall", (W, D, 2.5), (0, D / 2, 1.25), brk, root)
    box("cladding", (W - .1, D - .1, H - 2.5), (0, D / 2, 2.5 + (H - 2.5) / 2), corr, root)
    for k in range(3):
        x = -W / 3 + k * W / 3
        box("roller_door", (6.5, .2, 6), (x, -.1, 3), mat_tex("corrugated", 1.0, tint=(.9, .6, .5)), root)
        box("door_frame", (7.0, .3, .3), (x, -.15, 6.1), mat_flat("Yellow", (.9, .7, .05), .5), root)
        box("bollard", (.3, .3, 1), (x - 3.6, -1, .5), mat_flat("Yellow", (.9, .7, .05), .5), root, bevel=.04)
        box("bollard", (.3, .3, 1), (x + 3.6, -1, .5), mat_flat("Yellow", (.9, .7, .05), .5), root, bevel=.04)
    pitch = math.radians(12); rl = (D / 2) / math.cos(pitch); rh = (D / 2) * math.tan(pitch)
    for s in (-1, 1): box("roof", (W + .6, rl + .5, .15), (0, D / 2 + s * D / 4, H + rh / 2), corr, root, rot=(-s * pitch, 0, 0))
    for gx in (-W / 2, W / 2): gable("gable", gx, 0, D, H, rh, .25, corr, root)
    for k in range(6): box("rooflight", (2, rl * .5, .05), (-W / 2 + 3 + k * 6, D / 4, H + rh / 2 + .1), mat_flat("Rooflight", (.6, .7, .7), .2, alpha=.6), root, rot=(pitch, 0, 0))
    box("number_board", (3, .1, 1.5), (W / 2 - 3, -.1, 9), mat_flat("WhiteBoard", (.9, .9, .88), .5), root)
    cam = ((-40, -38, 5), (0, 6, 6), 30)

# ---------------- Ms. Okafor's lab (converted workshop: brick base, steel frame, sawtooth roof, antennas) ----------------
elif WHICH == "okafor_lab":
    W, D, H = 26.0, 20.0, 12.0
    brk = mat_tex("brick_yellow", 2.0); steel = mat_flat("SteelBlack", (.05, .055, .06), .4, .85)
    wall = box("lab", (W, D, H), (0, D / 2, H / 2), brk, root)
    for k in range(5): cut(wall, (3.6, .5, 4.2), (-W / 2 + 3.2 + k * 4.9, 0, 6.6))
    cut(wall, (5, .6, 4), (0, 0, 2.0)); apply_cuts(wall)
    for k in range(5):
        x = -W / 2 + 3.2 + k * 4.9
        box("crit_glass", (3.5, .04, 4.1), (x, .3, 6.6), mat_flat("LabGlass", (.6, .8, .85), .1, emit=(.4, .9, .95), emit_strength=.6) if k % 2 else glass(), root)
        for g in range(1, 4): box("crit_bar_h", (3.5, .06, .05), (x, .27, 6.6 - 2.05 + g * 1.03), steel, root)
        for g in range(1, 3): box("crit_bar_v", (.05, .06, 4.1), (x - 1.75 + g * 1.17, .27, 6.6), steel, root)
    box("workshop_door", (4.8, .1, 3.8), (0, .25, 2.0), mat_tex("corrugated", 1.0, tint=(.3, .35, .4)), root)
    box("fascia", (10, .3, 1.0), (0, -.15, 4.7), steel, root)
    sign("sign_okafor", "sign_okafor.png", 9.4, 1.0, (0, -.31, 4.7), lit=1.2)
    for k in range(4):  # sawtooth north-light roof
        x = -W / 2 + 3.25 + k * 6.5
        box("saw_slope", (6.7, D, .15), (x - .3, D / 2, H + 1.4), mat_tex("slate", 2.0), root, rot=(0, math.radians(-25), 0))
        box("saw_glass", (.1, D, 2.8), (x + 2.95, D / 2, H + 1.4), mat_flat("NorthLight", (.6, .85, .9), .1, emit=(.4, .9, .95), emit_strength=.8), root)
    for k, h in enumerate((14, 9, 18)):  # antennas & dishes Ms. Okafor runs from the roof
        cyl("mast", .12, h, (W / 2 - 3 - k * 3.5, D - 3, H + 3 + h / 2), steel, root, verts=10)
        for r in range(3): box("yagi", (2.2 - r * .4, .06, .06), (W / 2 - 3 - k * 3.5, D - 3, H + 3 + h * (.6 + r * .12)), steel, root)
    box("dish", (2.4, .3, 2.4), (-W / 2 + 4, D - 4, H + 4.5), mat_flat("DishWhite", (.9, .9, .9), .4), root, rot=(.6, 0, .5), bevel=.4)
    box("roof_deck", (W, D, .3), (0, D / 2, H + .15), mat_tex("roof_felt", 2.0), root)
    cam = ((-24, -30, 4.5), (0, 6, 8), 30)

setup_render(samples=int(os.environ.get("SAMPLES", 48)), sun_elev=24, sun_rot=215, exposure=-2.3)
(cl, ct, lens) = cam; camera(cl, ct, lens); render(os.path.join(OUT, f"{WHICH}.png"))
export(root, os.path.join(OUT, f"{WHICH}.glb"), os.path.join(OUT, f"{WHICH}.blend"))
