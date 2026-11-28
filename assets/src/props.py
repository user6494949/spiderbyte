# New Harbor props (original designs, made-up liveries). Each prop is its own root empty -> exported as its own GLB.
import bpy, sys, os, math, random
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__)); from lib import *
OUT = sys.argv[sys.argv.index("--") + 1]; os.makedirs(OUT, exist_ok=True); reset(); random.seed(8); sc = bpy.context.scene
PROPS = {}
def prop(name):
    r = bpy.data.objects.new(name, None); sc.collection.objects.link(r); PROPS[name] = r; return r
paint = lambda n, c, r=.25, m=.0: mat_flat(n, c, r, m)
chrome = mat_flat("Chrome", (.92, .92, .92), .12, 1.0); rubber = mat_flat("Rubber", (.02, .02, .02), .8)
glassm = glass(); black = paint("BlackGloss", (.01, .01, .012), .15)
def wheel(r, x, y, z, w=.28, rad=.42):
    cyl("tyre", rad, w, (x, y, z), rubber, r, verts=28, rot=(0, math.pi / 2, 0))
    cyl("hub", rad * .55, w + .02, (x, y, z), mat_flat("Alloy", (.7, .72, .74), .3, .9), r, verts=24, rot=(0, math.pi / 2, 0))

# ---- red double-decker bus (New Harbor Transit livery, original design) ----
r = prop("Bus_DoubleDecker"); red = paint("BusRed", (.62, .03, .03), .3)
box("lower", (2.55, 10.6, 2.05), (0, 0, 1.45), red, r, bevel=.12); box("upper", (2.55, 10.4, 1.95), (0, -.1, 3.45), red, r, bevel=.18)
box("roof", (2.45, 10.2, .12), (0, -.1, 4.45), paint("BusRoof", (.85, .85, .85), .5), r, bevel=.05)
for z in (1.95, 3.55):
    for s in (-1, 1): box("winband", (.04, 9.6, .85 if z > 3 else .9), (s * 1.28, -.1, z), glassm, r)
box("windscreen", (2.3, .05, 1.05), (0, 5.31, 1.9), glassm, r); box("upper_screen", (2.3, .05, 1.0), (0, 5.11, 3.55), glassm, r)
box("dest_blind", (1.6, .06, .32), (0, 5.33, 2.62), paint("DestLED", (1, .65, .1), .3, 0), r)
box("stripe", (2.57, 10.62, .12), (0, 0, 2.5), paint("BusStripe", (.95, .8, .15), .4), r)
box("doors", (.05, 1.2, 1.9), (1.29, 3.6, 1.35), glassm, r); box("doors2", (.05, 1.2, 1.9), (1.29, -.5, 1.35), glassm, r)
box("bumper_f", (2.5, .2, .35), (0, 5.35, .55), black, r, bevel=.05); box("bumper_r", (2.5, .2, .35), (0, -5.35, .55), black, r, bevel=.05)
for s in (-1, 1): cyl("headlamp", .13, .05, (s * .9, 5.36, .9), mat_flat("Lamp", (1, 1, .9), .1, emit=(1, .95, .8), emit_strength=3), r, rot=(math.pi / 2, 0, 0))
for (x, y) in ((-1.15, 3.6), (1.15, 3.6), (-1.15, -3.2), (1.15, -3.2)): wheel(r, x, y, .5, .3, .5)
for s in (-1, 1): box("mirror", (.1, .25, .35), (s * 1.45, 5.0, 2.4), black, r)
# ---- black cab (generic London-style hackney, no badges) ----
r = prop("Cab_Black"); cabp = paint("CabBlack", (.01, .01, .012), .12, .3)
box("body", (1.9, 4.6, .85), (0, 0, .78), cabp, r, bevel=.18); box("cabin", (1.75, 2.7, .8), (0, -.25, 1.55), cabp, r, bevel=.22)
for s in (-1, 1): box("sidewin", (.04, 2.4, .5), (s * .88, -.25, 1.58), glassm, r)
box("windscreen", (1.6, .05, .62), (0, 1.12, 1.5), glassm, r, rot=(-.5, 0, 0)); box("rearscreen", (1.5, .05, .5), (0, -1.62, 1.55), glassm, r, rot=(.4, 0, 0))
box("taxi_light", (.55, .2, .14), (0, .9, 2.0), mat_flat("TaxiLight", (1, .7, .1), .2, emit=(1, .65, .1), emit_strength=4), r, bevel=.03)
box("grille", (1.0, .05, .35), (0, 2.31, .75), chrome, r, bevel=.02)
for s in (-1, 1): cyl("lamp", .1, .05, (s * .65, 2.31, .82), mat_flat("Lamp", (1, 1, .9), .1, emit=(1, .95, .8), emit_strength=3), r, rot=(math.pi / 2, 0, 0))
for (x, y) in ((-.85, 1.45), (.85, 1.45), (-.85, -1.45), (.85, -1.45)): wheel(r, x, y, .38, .24, .37)
# ---- family hatchback ----
r = prop("Car_Hatchback"); cp = paint("CarBlue", (.06, .14, .3), .18, .4)
box("body", (1.8, 4.1, .75), (0, 0, .7), cp, r, bevel=.2); box("cabin", (1.62, 2.2, .68), (0, -.35, 1.35), cp, r, bevel=.22)
for s in (-1, 1): box("sidewin", (.04, 2.0, .45), (s * .82, -.35, 1.38), glassm, r)
box("windscreen", (1.5, .05, .62), (0, .85, 1.3), glassm, r, rot=(-.7, 0, 0))
for (x, y) in ((-.82, 1.3), (.82, 1.3), (-.82, -1.3), (.82, -1.3)): wheel(r, x, y, .34, .22, .33)
box("plate_f", (.52, .02, .12), (0, 2.06, .55), paint("PlateWhite", (.95, .95, .95), .4), r); box("plate_r", (.52, .02, .12), (0, -2.06, .62), paint("PlateYellow", (.95, .8, .1), .4), r)
# ---- street lamp (tall column, swan neck) ----
r = prop("StreetLamp"); grey = paint("LampGrey", (.2, .22, .24), .5, .6)
cyl("base", .18, .6, (0, 0, .3), grey, r, verts=16); cyl("column", .08, 7.5, (0, 0, 4.1), grey, r, verts=16, r2=.06)
box("arm", (.08, 1.2, .08), (0, .55, 7.8), grey, r, rot=(.2, 0, 0)); box("head", (.35, .7, .15), (0, 1.15, 7.85), grey, r, bevel=.05)
box("light", (.28, .55, .03), (0, 1.15, 7.77), mat_flat("Sodium", (1, .75, .4), .2, emit=(1, .7, .35), emit_strength=8), r)
# ---- belisha beacon (zebra crossing) ----
r = prop("BelishaBeacon")
for k in range(8): cyl("pole", .055, .35, (0, 0, .18 + k * .35), paint("PoleBlack" if k % 2 else "PoleWhite", (.02, .02, .02) if k % 2 else (.95, .95, .95), .4), r, verts=12)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.18, location=(0, 0, 3.05)); s_ = bpy.context.active_object; s_.parent = r
s_.data.materials.append(mat_flat("Belisha", (1, .55, .05), .3, emit=(1, .5, .05), emit_strength=4))
# ---- bus stop shelter ----
r = prop("BusShelter"); fr = paint("ShelterFrame", (.15, .16, .18), .4, .8)
for x in (-1.6, 1.6):
    for y in (-.6, .6): box("post", (.08, .08, 2.5), (x, y, 1.25), fr, r)
box("roof", (3.6, 1.6, .1), (0, 0, 2.55), fr, r, bevel=.03); box("back", (3.2, .03, 2.0), (0, .6, 1.3), mat_flat("ShelterGlass", (.8, .85, .9), .05, alpha=.25), r)
box("ad_panel", (1.2, .1, 1.8), (1.6, 0, 1.3), mat_flat("AdLight", (.9, .95, 1), .3, emit=(.9, .95, 1), emit_strength=1.5), r)
box("seat", (1.4, .3, .05), (-.6, .4, .55), fr, r); box("sign", (.6, .04, .6), (-1.6, -.62, 2.9), paint("StopSign", (.75, .05, .05), .4), r)
# ---- bench, bins, skip, phone box ----
r = prop("Bench"); wood = mat_tex("wood_painted_dark", 1.0, tint=(1.8, 1.4, 1.0))
for k in range(3): box("slat", (1.8, .12, .04), (0, -.18 + k * .14, .45), wood, r, bevel=.01)
for k in range(2): box("back", (1.8, .04, .12), (0, .24, .65 + k * .16), wood, r, bevel=.01)
for x in (-.8, .8): box("leg", (.06, .5, .45), (x, 0, .23), mat_flat("Iron", (.03, .03, .03), .5, .6), r)
r = prop("Bin_Street"); cyl("bin", .3, .9, (0, 0, .45), paint("BinGreen", (.06, .2, .1), .5), r, verts=24); cyl("lid", .32, .08, (0, 0, .94), paint("BinGreen", (.06, .2, .1), .5), r, verts=24)
r = prop("Skip"); box("skip", (3.6, 1.7, 1.1), (0, 0, .6), paint("SkipYellow", (.85, .62, .05), .6, .3), r, bevel=.05)
for k in range(6): box("rubble", (random.uniform(.3, .9), random.uniform(.2, .6), random.uniform(.1, .4)), (random.uniform(-1.4, 1.4), random.uniform(-.5, .5), 1.1), mat_tex("brick_london", 1.0), r, rot=(random.random(), random.random(), random.random()))
r = prop("PhoneBox"); pr = paint("BoxRed", (.6, .03, .03), .3)
box("box", (1.0, 1.0, 2.5), (0, 0, 1.25), pr, r, bevel=.04); box("crown", (1.1, 1.1, .3), (0, 0, 2.62), pr, r, bevel=.06)
for a in range(4):
    v = Vector((0, -.51, 0)); v.rotate(Vector((0, 0, 1)).to_track_quat("Z", "Y")); ang = a * math.pi / 2
    box("panes", (.75, .02, 1.6), (math.sin(ang) * .51, -math.cos(ang) * .51, 1.25), mat_flat("BoxGlass", (.75, .8, .8), .1, alpha=.5), r, rot=(0, 0, ang))
    box("header", (.8, .02, .16), (math.sin(ang) * .515, -math.cos(ang) * .515, 2.25), mat_flat("HeaderLit", (.95, .95, .9), .3, emit=(1, 1, .95), emit_strength=2), r, rot=(0, 0, ang))
# ---- market stall ----
r = prop("MarketStall")
for x in (-1.5, 1.5):
    for y in (-.8, .8): cyl("pole", .03, 2.4, (x, y, 1.2), mat_flat("Galv", (.55, .57, .58), .35, .9), r, verts=8)
box("table", (3.0, 1.4, .06), (0, 0, .85), wood, r); box("cloth", (3.05, 1.45, .5), (0, 0, .6), paint("StallCloth", (.1, .3, .55), .9), r)
for k in range(6): box("awning", (.5, 1.9, .03), (-1.25 + k * .5, 0, 2.45), paint(f"Awning{k%2}", (.85, .1, .1) if k % 2 else (.95, .95, .95), .8), r, rot=(.15, 0, 0))
for k in range(30): cyl("fruit", .06, .1, (random.uniform(-1.3, 1.3), random.uniform(-.55, .55), .95), paint(f"Fruit{k%4}", [(.8, .1, .05), (.95, .7, .05), (.2, .6, .1), (.9, .4, .05)][k % 4], .5), r, verts=10)
# ---- rooftop kit: AC unit, water tank, antenna ----
r = prop("Roof_ACUnit"); g = mat_flat("Galv", (.55, .57, .58), .35, .9)
box("unit", (1.3, .9, 1.0), (0, 0, .5), g, r, bevel=.03); cyl("fan", .34, .06, (0, 0, 1.03), black, r, verts=28)
for k in range(8): box("grill", (1.25, .02, .02), (0, -.46, .15 + k * .1), g, r)
r = prop("Roof_WaterTank"); cyl("tank", 1.6, 3.2, (0, 0, 2.6), wood, r, verts=32); bpy.ops.mesh.primitive_cone_add(radius1=1.7, depth=.6, location=(0, 0, 4.5)); c = bpy.context.active_object; c.parent = r; c.data.materials.append(paint("TankRoof", (.15, .15, .15), .6))
for (x, y) in ((-1, -1), (1, -1), (-1, 1), (1, 1)): box("leg", (.15, .15, 1.0), (x, y, .5), mat_flat("Iron", (.03, .03, .03), .5, .6), r)
for k in range(3): cyl("hoop", 1.63, .06, (0, 0, 1.4 + k * 1.1), mat_flat("Iron", (.03, .03, .03), .5, .6), r, verts=32)
r = prop("Roof_Antenna"); cyl("mast", .05, 6, (0, 0, 3), g, r, verts=10)
for k in range(4): box("yagi", (1.4 - k * .25, .04, .04), (0, 0, 3.5 + k * .55), g, r)
# ---- Glitch drone (Wraithline) ----
r = prop("Drone_Glitch"); dk = paint("DroneBody", (.03, .035, .04), .25, .8); trim = paint("DroneTrim", (.2, .22, .25), .35, .9)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.55, location=(0, 0, 1.5), segments=48, ring_count=24); body = bpy.context.active_object; body.scale = (1, 1.2, .62); body.parent = r; body.data.materials.append(dk)
for a in range(4):
    ang = a * math.pi / 2 + math.pi / 4; cx, cy = math.cos(ang) * 1.05, math.sin(ang) * 1.05
    box("arm", (.95, .1, .07), (cx / 2, cy / 2, 1.6), trim, r, rot=(0, 0, ang)); cyl("motor", .1, .16, (cx, cy, 1.65), trim, r, verts=16)
    cyl("prop_disc", .42, .01, (cx, cy, 1.75), mat_flat("PropBlur", (.4, .4, .4), .5, alpha=.25), r, verts=32)
    cyl("guard", .46, .05, (cx, cy, 1.72), trim, r, verts=32)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.16, location=(0, .62, 1.47)); eye = bpy.context.active_object; eye.parent = r
eye.data.materials.append(mat_flat("DroneEye", (.3, .02, .02), .1, emit=(1, .15, .08), emit_strength=8))
for s in (-1, 1): box("logo_dash", (.18, .02, .04), (s * .13, .1, 1.85), mat_flat("LogoWhite", (.9, .9, .9), .4), r)   # Wraithline broken line
box("gun", (.08, .35, .08), (0, .55, 1.25), trim, r)
# ---- the Warden (heavy enforcer drone) ----
r = prop("Drone_Warden"); armour = paint("WardenArmour", (.06, .065, .07), .35, .85)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.4, location=(0, 0, 3), segments=48, ring_count=24); wb = bpy.context.active_object; wb.scale = (1.1, 1.3, .7); wb.parent = r; wb.data.materials.append(armour)
for s in (-1, 1):
    box("plate", (1.0, 2.4, .9), (s * 1.45, 0, 3.0), armour, r, bevel=.15); box("cannon", (.3, 1.4, .3), (s * 1.3, 1.6, 2.5), trim, r, bevel=.05)
    cyl("muzzle", .2, .1, (s * 1.3, 2.32, 2.5), mat_flat("MuzzleGlow", (.4, .05, .02), .2, emit=(1, .2, .05), emit_strength=6), r, rot=(math.pi / 2, 0, 0))
for a in range(6):
    ang = a * math.pi / 3; cx, cy = math.cos(ang) * 2.5, math.sin(ang) * 2.5
    box("arm", (2.3, .2, .15), (cx / 2, cy / 2, 3.4), trim, r, rot=(0, 0, ang)); cyl("rotor", .75, .02, (cx, cy, 3.6), mat_flat("PropBlur", (.4, .4, .4), .5, alpha=.25), r, verts=32)
    cyl("guard", .8, .08, (cx, cy, 3.55), trim, r, verts=32)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.45, location=(0, .95, 2.65)); core = bpy.context.active_object; core.parent = r
core.data.materials.append(mat_flat("WardenCore", (.4, .02, .02), .1, emit=(1, .1, .05), emit_strength=10))
for s in (-1, 1): box("logo_dash", (.45, .03, .1), (s * .32, .2, 3.95), mat_flat("LogoWhite", (.9, .9, .9), .4), r)
# ---- the Harbor Key drive (with marker writing) ----
r = prop("HarborKey"); box("drive", (.12, .07, .018), (0, 0, .5), paint("DriveBlack", (.03, .03, .035), .3, .6), r, bevel=.004)
box("usb", (.025, .018, .008), (.072, 0, .5), chrome, r); box("label", (.08, .045, .001), (-.005, 0, .5095), paint("TapeLabel", (.85, .83, .75), .7), r)
box("led", (.006, .006, .002), (.05, .025, .51), mat_flat("DriveLED", (.1, .8, .3), .2, emit=(.1, 1, .3), emit_strength=5), r)
# ---- Don's wrist launcher ----
r = prop("WristLauncher"); tech = paint("LauncherBody", (.06, .065, .075), .3, .85)
cyl("band", .045, .07, (0, 0, .5), tech, r, verts=40, rot=(0, math.pi / 2, 0)); box("module", (.06, .05, .03), (0, 0, .55), tech, r, bevel=.006)
box("nozzle", (.02, .02, .05), (.035, 0, .55), trim, r, rot=(0, math.pi / 2, 0)); box("glow", (.04, .006, .004), (0, -.026, .555), mat_flat("CyanGlow", (.05, .5, .48), .2, emit=(.18, .9, .84), emit_strength=6), r)
# ---- Lina's family lock-up shutter ----
r = prop("Lockup_Shutter"); box("frame", (3.4, .3, 3.0), (0, 0, 1.5), mat_tex("brick_london", 2.0, tint=(.72, .66, .62)), r)
box("shutter", (2.8, .06, 2.4), (0, -.18, 1.25), mat_tex("corrugated", 1.0, tint=(.6, .65, .7)), r); box("handle", (.3, .05, .04), (0, -.23, .25), chrome, r)
box("graffiti", (1.2, .01, .5), (.5, -.215, 1.6), mat_flat("Tag", (.1, .6, .9), .5), r, rot=(0, .1, 0))

# ---- layout, render, export each prop ----
names = list(PROPS); cols = 6; sx, sy = 13.0, 14.0
for i, n in enumerate(names):
    PROPS[n].location = ((i % cols) * sx - sx * 2.5, (i // cols) * sy, 0)
small = {"HarborKey": 22, "WristLauncher": 22, "BelishaBeacon": 2.2, "Bin_Street": 3, "Bench": 2.6, "Roof_ACUnit": 2.6}
for n, k in small.items(): PROPS[n].scale = (k, k, k)
setup_render(samples=int(os.environ.get("SAMPLES", 48)), res=(2000, 1200), sun_elev=28, sun_rot=210, exposure=-2.3)
camera((-28, -40, 34), (2, 18, 1), lens=28); render(os.path.join(OUT, "props_overview.png"))
camera((-10, -14, 6), (-8, 3, 2), lens=40); render(os.path.join(OUT, "props_vehicles.png"))
for n in names:
    rt = PROPS[n]; loc, scl = rt.location.copy(), rt.scale.copy(); rt.location = (0, 0, 0); rt.scale = (1, 1, 1)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [rt] + list(rt.children_recursive): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{n}.glb"), use_selection=True, export_apply=True, export_format="GLB")
    rt.location, rt.scale = loc, scl
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "props.blend"), compress=True); print("DONE", len(names), "props")
