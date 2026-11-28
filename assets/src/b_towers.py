# New Harbor skyscrapers, each individually designed (original architecture), with real glass and furnished office floors.
#  glass_spire    "Harbour Spire": tapering glass tower, diagonal steel exoskeleton, lit crown fins, spire
#  deco_meridian  "Meridian House": stepped limestone Art Deco tower, stone piers, bronze spandrels, lit ziggurat crown
#  twist_lattice  "The Lattice": residential tower, every floor rotated 1.3 degrees, wrap-around balconies, glass balustrades
#  slab_exchange  "Northgate Exchange": dark-glass office slab, vertical fins, double-height sky garden, plant-floor louvres
#  brutal_kestrel "Kestrel Point": raw concrete tower, deep window grid, cantilevered corner pods
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix
os.environ["HQ"] = "1"
sys.path.insert(0, os.path.dirname(__file__)); import lib2
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; WHICH = args[1]; os.makedirs(OUT, exist_ok=True)
lib2.reset(); sc = bpy.context.scene; random.seed(WHICH)

# ---------- materials ----------
def M(): pass
glassc = bpy.data.materials.new("CurtainGlass"); glassc.use_nodes = True; gb = glassc.node_tree.nodes["Principled BSDF"]
gb.inputs["Base Color"].default_value = (.55, .68, .72, 1); gb.inputs["Transmission Weight"].default_value = .82; gb.inputs["Roughness"].default_value = .015; gb.inputs["IOR"].default_value = 1.52; gb.inputs["Metallic"].default_value = .15
darkglass = bpy.data.materials.new("DarkGlass"); darkglass.use_nodes = True; db = darkglass.node_tree.nodes["Principled BSDF"]
db.inputs["Base Color"].default_value = (.12, .15, .17, 1); db.inputs["Transmission Weight"].default_value = .6; db.inputs["Roughness"].default_value = .01; db.inputs["Metallic"].default_value = .35
steel = lib2.paint_mat("SteelGrey", (.42, .45, .48), .28, 1.0, wear=.1, grime=.25)
alu = lib2.paint_mat("Aluminium", (.7, .72, .74), .22, 1.0, grime=.2)
bronze = lib2.paint_mat("Bronze", (.32, .22, .13), .3, 1.0, wear=.2, grime=.3)
limestone = lib2.pbr("plastered_wall_04", 2.5, tint=(1.0, .95, .86), grime=.35, wear=.25, name="Limestone")
concrete = lib2.pbr("concrete_panels", 3.0, grime=.6, wear=.3, name="RawConcrete")
slabedge = lib2.paint_mat("SlabEdge", (.75, .76, .76), .5, grime=.4)
carpet = lib2.paint_mat("Carpet", (.16, .17, .2), .95); ceiling = lib2.paint_mat("Ceiling", (.85, .85, .83), .8)
lightpanel = lib2.emissive("OfficeLight", (1, .96, .88), 6.0); warmlight = lib2.emissive("HomeLight", (1, .72, .42), 3.0)
core_m = lib2.paint_mat("CoreWall", (.62, .6, .57), .8); desk_m = lib2.paint_mat("DeskTop", (.78, .74, .66), .45)
screen_m = lib2.emissive("Monitor", (.55, .7, 1.0), 1.5); chair_m = lib2.paint_mat("OfficeChair", (.05, .05, .06), .6)
plant_m = lib2.paint_mat("Plant", (.08, .28, .07), .7); wood = lib2.pbr("oak_wood_planks", 1.2, name="Oak")
sofa_m = lib2.paint_mat("SofaFabric", (.35, .3, .26), .9); white = lib2.paint_mat("WhitePaint", (.9, .9, .88), .5)
beacon = lib2.emissive("Beacon", (1, .1, .05), 25); crownlight = lib2.emissive("CrownLight", (1, .88, .7), 4.0)
MATS = [glassc, steel, alu, bronze, limestone, concrete, slabedge, carpet, ceiling, lightpanel, core_m, desk_m, screen_m, chair_m, plant_m, darkglass, wood, sofa_m, white, warmlight, crownlight, beacon]
MI = {m.name: i for i, m in enumerate(MATS)}

# ---------- merged-mesh builder ----------
class Kit:
    def __init__(self): self.bm = bmesh.new()
    def box(self, size, loc, mat, rz=0.0, rx=0.0, ry=0.0):
        mtx = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Diagonal((*size, 1))
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=mtx)
        for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = MI[mat.name]
    def cyl(self, r, h, loc, mat, seg=16, r2=None):
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=Matrix.Translation(loc))
        for f in {f for v in res["verts"] for f in v.link_faces}: f.material_index = MI[mat.name]
    def obj(self, name, parent=None):
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        for m in MATS: me.materials.append(m)
        o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
        if parent: o.parent = parent
        return o

root = bpy.data.objects.new(WHICH, None); sc.collection.objects.link(root)

# ---------- furnished interior floor kits (instanced per floor) ----------
def office_kit(w, d, h, name):
    k = Kit(); k.box((w - .2, d - .2, .05), (0, 0, .025), carpet); k.box((w - .2, d - .2, .04), (0, 0, h - .35), ceiling)
    for x in [i * 2.4 - w / 2 + 1.5 for i in range(int((w - 2) / 2.4))]: k.box((.3, d - 3, .03), (x, 0, h - .38), lightpanel)
    k.box((w * .32, d * .32, h - .4), (0, 0, (h - .4) / 2), core_m)
    for row in range(int((d * .34) / 1.8)):
        for col in range(int((w - 3) / 1.7)):
            for side in (-1, 1):
                x = -w / 2 + 1.6 + col * 1.7; y = side * (d * .2 + .9 + row * 1.8)
                if abs(y) > d / 2 - .9: continue
                k.box((1.5, .75, .04), (x, y, .74), desk_m); k.box((.05, .7, .72), (x - .72, y, .37), steel); k.box((.05, .7, .72), (x + .72, y, .37), steel)
                k.box((.55, .03, .34), (x, y + side * .25, .98), screen_m); k.box((.5, .5, .5), (x, y - side * .65, .45), chair_m)
    for i in range(6): k.cyl(.25, .9, (random.uniform(-w / 2 + 1, w / 2 - 1), random.choice([-1, 1]) * (d / 2 - .8), .45), plant_m, 10)
    o = k.obj(name); o.hide_render = True; o.hide_viewport = True
    coll = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(coll); coll.objects.link(o); sc.collection.objects.unlink(o)
    coll.hide_render = False; o.hide_render = False; bpy.context.view_layer.layer_collection.children[name].exclude = True
    return coll

def apartment_kit(r_out, h, name):
    k = Kit(); w = r_out * 1.4
    k.box((w, w, .05), (0, 0, .025), wood); k.box((w, w, .04), (0, 0, h - .3), ceiling)
    k.box((w * .3, w * .3, h - .3), (0, 0, (h - .3) / 2), core_m)
    for a in range(4):
        rot = a * math.pi / 2; c, s = math.cos(rot), math.sin(rot); R = r_out * .5
        k.box((2.2, .9, .45), (c * R - s * 2, s * R + c * 2, .3), sofa_m, rz=rot); k.box((2.2, .2, .45), (c * (R + .45) - s * 2, s * (R + .45) + c * 2, .65), sofa_m, rz=rot)
        k.box((1.0, .6, .4), (c * (R - 1.1) - s * 2, s * (R - 1.1) + c * 2, .2), wood, rz=rot)
        k.box((1.4, .05, .8), (c * (R - 3) + s * 3, s * (R - 3) - c * 3, 1.2), screen_m, rz=rot)
        k.box((.4, .4, .02), (c * (R - .8), s * (R - .8), h - .33), warmlight, rz=rot)
        k.cyl(.3, 1.2, (c * R + s * 3, s * R - c * 3, .6), plant_m, 10)
    o = k.obj(name); coll = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(coll); coll.objects.link(o); sc.collection.objects.unlink(o)
    bpy.context.view_layer.layer_collection.children[name].exclude = True
    return coll

def place(coll, loc, rz=0.0, scale=1.0, parent=root):
    e = bpy.data.objects.new(coll.name + "_inst", None); e.instance_type = "COLLECTION"; e.instance_collection = coll
    e.location = loc; e.rotation_euler = (0, 0, rz); e.scale = (scale,) * 3; sc.collection.objects.link(e); e.parent = parent; return e

def curtain_floor(k, w, d, z, h, glassmat=glassc, mull=1.5, mullmat=alu, spandrel=.9, spandmat=slabedge, inset=0.0):
    """One storey of curtain wall: glass ring, vertical mullions, spandrel band at slab level."""
    for s in (-1, 1):
        k.box((w, .04, h - spandrel), (0, s * (d / 2 - inset), z + spandrel + (h - spandrel) / 2), glassmat)
        k.box((.04, d, h - spandrel), (s * (w / 2 - inset), 0, z + spandrel + (h - spandrel) / 2), glassmat)
        k.box((w + .1, .2, spandrel), (0, s * (d / 2 - inset), z + spandrel / 2), spandmat); k.box((.2, d + .1, spandrel), (s * (w / 2 - inset), 0, z + spandrel / 2), spandmat)
        for i in range(int(w / mull) + 1): k.box((.08, .22, h), (-w / 2 + i * mull, s * (d / 2 - inset + .05), z + h / 2), mullmat)
        for i in range(int(d / mull) + 1): k.box((.22, .08, h), (s * (w / 2 - inset + .05), -d / 2 + i * mull, z + h / 2), mullmat)
    k.box((w - .3, d - .3, .3), (0, 0, z + .15), slabedge)

def lit_floors(n, frac):
    return [random.random() < frac for _ in range(n)]

# ================= the towers =================
if WHICH == "glass_spire":
    FL, NF = 4.0, 52; kit = office_kit(30, 30, FL, "OfficeKit")
    for f in range(NF):
        t = f / NF; w = 34 - 12 * t ** 1.3; z = f * FL
        k = Kit(); curtain_floor(k, w, w, z, FL, mull=1.5, spandrel=.75); k.obj(f"floor{f:02d}", root)
        if random.random() < .72: place(kit, (0, 0, z + .3), scale=w / 34)
    for s in (-1, 1):   # diagonal exoskeleton on every face
        for seg in range(5):
            z0, z1 = seg * 40, seg * 40 + 40; w0 = 34 - 12 * (z0 / 208) ** 1.3 + .6; w1 = 34 - 12 * (z1 / 208) ** 1.3 + .6
            for face in range(4):
                rot = face * math.pi / 2; L = math.hypot(w0, 40); ang = math.atan2(40, w0) * (1 if seg % 2 else -1)
                k = Kit(); k.box((L, .9, .9), (0, 0, 0), steel); o = k.obj("brace", root)
                o.location = (math.cos(rot) * 0 - math.sin(rot) * (w0 / 2 + .4) * s, math.sin(rot) * 0 + math.cos(rot) * (w0 / 2 + .4) * s, (z0 + z1) / 2)
                o.rotation_euler = (0, -ang * s, rot)
    top = NF * FL; k = Kit()
    for i in range(16):
        a = i / 16 * 2 * math.pi; k.box((.5, 3, 18), (math.cos(a) * 10, math.sin(a) * 10, top + 9), alu, rz=a); k.box((.12, 2.6, 17), (math.cos(a) * 9.6, math.sin(a) * 9.6, top + 9), crownlight, rz=a)
    k.cyl(.9, 45, (0, 0, top + 30), steel, 16, .1); k.cyl(.6, 1.0, (0, 0, top + 52.5), beacon, 12)
    k.box((34.6, 34.6, 9), (0, 0, 4.5), glassc); k.box((36, 36, .6), (0, 0, 9.2), steel); k.obj("crown_lobby", root)
    H = top + 55

elif WHICH == "deco_meridian":
    FL = 3.8; tiers = [(40, 30, 22), (32, 24, 14), (22, 18, 10)]; z = 0; kit = office_kit(38, 28, FL, "OfficeKit")
    for ti, (w, d, nf) in enumerate(tiers):
        for f in range(nf):
            zz = z + f * FL; k = Kit()
            for s in (-1, 1):
                k.box((w, .05, FL - 1.0), (0, s * (d / 2 - .5), zz + .5 + (FL - 1.0) / 2), glassc); k.box((.05, d, FL - 1.0), (s * (w / 2 - .5), 0, zz + .5 + (FL - 1.0) / 2), glassc)
                k.box((w, .3, .9), (0, s * (d / 2 - .45), zz + .45), bronze); k.box((.3, d, .9), (s * (w / 2 - .45), 0, zz + .45), bronze)
                for i in range(int(w / 2.5) + 1): k.box((.7, .9, FL), (-w / 2 + i * 2.5, s * d / 2, zz + FL / 2), limestone)
                for i in range(int(d / 2.5) + 1): k.box((.9, .7, FL), (s * w / 2, -d / 2 + i * 2.5, zz + FL / 2), limestone)
            k.box((w - .5, d - .5, .3), (0, 0, zz + .15), slabedge); k.obj(f"t{ti}f{f:02d}", root)
            if random.random() < .7: place(kit, (0, 0, zz + .3), scale=min(w / 40, d / 30))
        z += nf * FL; k = Kit()
        k.box((w + 1.2, d + 1.2, 1.4), (0, 0, z + .7), limestone)        # setback parapet with carved cornice bands
        for j in range(3): k.box((w + 1.6 - j * .3, d + 1.6 - j * .3, .25), (0, 0, z + 1.5 + j * .25), limestone)
        k.obj(f"setback{ti}", root)
    k = Kit()
    for j in range(6):
        sz = 18 - j * 2.8; k.box((sz, sz * .8, 2.6), (0, 0, z + 2.2 + j * 2.6), limestone)
        for s in (-1, 1): k.box((sz * .8, .1, 1.6), (0, s * (sz * .4 + .06), z + 2.2 + j * 2.6), crownlight)
    k.cyl(.5, 16, (0, 0, z + 24), bronze, 12, .05); k.box((44, 34, 7), (0, 0, 3.5), limestone)
    for i in range(5): k.box((3, .1, 5), (-12 + i * 6, -17.05, 3), glassc)
    k.obj("crown_base", root); H = z + 32

elif WHICH == "twist_lattice":
    FL, NF, W = 3.4, 60, 26.0; kit = apartment_kit(W / 2, FL, "AptKit")
    for f in range(NF):
        z = f * FL; rot = math.radians(1.3 * f); k = Kit()
        k.box((W + 4, W + 4, .3), (0, 0, z + .15), white)                        # balcony slab (floor plate)
        for s in (-1, 1):
            k.box((W + 3.8, .03, 1.05), (0, s * (W / 2 + 1.95), z + .82), glassc); k.box((.03, W + 3.8, 1.05), (s * (W / 2 + 1.95), 0, z + .82), glassc)  # glass balustrade
            k.box((W + 3.9, .06, .05), (0, s * (W / 2 + 1.95), z + 1.36), alu); k.box((.06, W + 3.9, .05), (s * (W / 2 + 1.95), 0, z + 1.36), alu)
            k.box((W, .05, FL - .3), (0, s * W / 2, z + .3 + (FL - .3) / 2), glassc); k.box((.05, W, FL - .3), (s * W / 2, 0, z + .3 + (FL - .3) / 2), glassc)
            for i in range(9): k.box((.12, .14, FL - .3), (-W / 2 + i * W / 8, s * W / 2, z + .3 + (FL - .3) / 2), alu); k.box((.14, .12, FL - .3), (s * W / 2, -W / 2 + i * W / 8, z + .3 + (FL - .3) / 2), alu)
        o = k.obj(f"floor{f:02d}", root); o.rotation_euler = (0, 0, rot)
        if random.random() < .6: place(kit, (0, 0, z + .3), rz=rot)
    k = Kit(); k.box((W + 4, W + 4, 1.2), (0, 0, NF * FL + .6), white); k.cyl(4, 6, (5, 5, NF * FL + 4.2), alu, 24); k.obj("roof", root)
    o = bpy.data.objects[ "roof" ]; o.rotation_euler = (0, 0, math.radians(1.3 * NF)); H = NF * FL + 8

elif WHICH == "slab_exchange":
    FL, NF, W, D = 3.8, 46, 50.0, 22.0; kit = office_kit(48, 20, FL, "OfficeKit")
    for f in range(NF):
        z = f * FL; k = Kit()
        if f in (30, 31):    # double-height sky garden: set-back glass, trees on the terrace
            if f == 30:
                k.box((W - 6, D - 6, FL * 2), (0, 0, z + FL), glassc); k.box((W, D, .4), (0, 0, z + .2), wood)
                for i in range(10): k.cyl(.15, 2.5, (-W / 2 + 3 + i * 5, -D / 2 + 1.5, z + 1.6), wood, 8); k.cyl(1.6, 3.2, (-W / 2 + 3 + i * 5, -D / 2 + 1.5, z + 4.0), plant_m, 12, .2)
            k.obj(f"sky{f}", root); continue
        if f in (15, 45):    # plant floor: louvres
            for s in (-1, 1):
                for j in range(8): k.box((W, .12, .2), (0, s * D / 2, z + .3 + j * .45), steel, rx=.6)
            k.obj(f"plant{f}", root); continue
        curtain_floor(k, W, D, z, FL, glassmat=darkglass, mull=1.5, mullmat=steel, spandrel=.6, spandmat=darkglass)
        for s in (-1, 1):
            for i in range(int(W / 3) + 1): k.box((.12, 1.1, FL), (-W / 2 + i * 3, s * (D / 2 + .55), z + FL / 2), alu)   # deep vertical fins
        k.obj(f"floor{f:02d}", root)
        if random.random() < .75: place(kit, (0, 0, z + .3))
    k = Kit(); k.box((W + 1, D + 1, 3), (0, 0, NF * FL + 1.5), steel); k.box((W + 2, D + 4, 10), (0, 0, 5), glassc); k.box((W + 3, D + 5, .5), (0, 0, 10.2), steel)
    k.obj("crown_podium", root); H = NF * FL + 4

elif WHICH == "brutal_kestrel":
    FL, NF, W = 3.3, 32, 26.0; kit = apartment_kit(W / 2, FL, "AptKit")
    for f in range(NF):
        z = f * FL; k = Kit()
        k.box((W, W, FL), (0, 0, z + FL / 2), concrete)
        for s in (-1, 1):
            for i in range(6):
                x = -W / 2 + 2.6 + i * 4.15
                k.box((3.0, .06, 1.8), (x, s * (W / 2 + .02), z + 1.65), glassc); k.box((.06, 3.0, 1.8), (s * (W / 2 + .02), x, z + 1.65), glassc)
                k.box((3.6, .9, .3), (x, s * (W / 2 + .45), z + .6), concrete); k.box((.9, 3.6, .3), (s * (W / 2 + .45), x, z + .6), concrete)   # deep sills
                k.box((.5, .9, FL), (x - 2.05, s * (W / 2 + .45), z + FL / 2), concrete); k.box((.9, .5, FL), (s * (W / 2 + .45), x - 2.05, z + FL / 2), concrete)
        if f % 4 == 2:   # cantilevered corner pods
            for (sx, sy) in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
                k.box((5, 5, FL * 2), (sx * (W / 2 + 1.5), sy * (W / 2 + 1.5), z + FL), concrete)
                k.box((4.9, .06, 1.6), (sx * (W / 2 + 1.5), sy * (W / 2 + 4.03), z + FL * .6), glassc)
        k.obj(f"floor{f:02d}", root)
        if random.random() < .55: place(kit, (0, 0, z + .1))
    k = Kit(); k.box((W + 2, W + 2, 1.5), (0, 0, NF * FL + .75), concrete)
    for i in range(3): k.box((6, 4, 4), (-8 + i * 8, 4, NF * FL + 3.5), concrete)
    k.obj("roof", root); H = NF * FL + 6

# ---------- scene ----------
lib2.hdri_world(os.environ.get("HDRI", "belfast_sunset"), strength=1.0, rot=math.radians(150), exposure=float(os.environ.get("EXPO", 0)), samples=int(os.environ.get("SAMPLES", 64)), res=(1200, 1800))
bpy.ops.mesh.primitive_plane_add(size=600); g = bpy.context.active_object; g.data.materials.append(lib2.pbr("concrete_pavement_02", 2.0, grime=.2))
sc.render.filepath = os.path.join(OUT, f"{WHICH}_full.png")
lib2.look((-H * .55, -H * 1.1, H * .28), (0, 0, H * .45), lens=35); bpy.ops.render.render(write_still=True)
sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
lib2.look((-14, -42, 1.7), (2, 0, 30), lens=20); sc.render.filepath = os.path.join(OUT, f"{WHICH}_street.png"); bpy.ops.render.render(write_still=True)
lib2.look((-30, -45, 60), (0, 0, 58), lens=60); sc.render.filepath = os.path.join(OUT, f"{WHICH}_detail.png"); bpy.ops.render.render(write_still=True)
print("RENDERED", WHICH, round(H))
# game export: exterior shell only (the game shows interiors through "interior mapping" windows, as big open-world games do)
bpy.ops.object.select_all(action="DESELECT")
for o in root.children:
    if o.type == "MESH": o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{WHICH}.glb"), use_selection=True, export_apply=True, export_format="GLB")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{WHICH}.blend"), compress=True); print("SAVED", WHICH)
