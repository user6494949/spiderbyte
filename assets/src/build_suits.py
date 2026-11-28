# Don's two looks, built on his own body so they fit exactly:
#  - "homemade" (Chapter 1): grey hoodie, joggers, charcoal fabric mask with silver-marker circuits, tape strap, cyan lenses, wrist launchers
#  - "tech" (later in the story): matte charcoal bodysuit, armour panels, glowing cyan seams, hexagon chest emblem, split cyan visor
import bpy, bmesh, sys, os, math, random
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__)); from lib import setup_render, camera, render
OUT = sys.argv[sys.argv.index("--") + 1]; LOOK = sys.argv[sys.argv.index("--") + 2]; os.makedirs(OUT, exist_ok=True)
random.seed(5); rng = np.random.default_rng(5)
sc = bpy.context.scene
don = bpy.data.objects["Don"]

# ---------- joint positions (from MakeHuman joint helper groups) ----------
masks = [m for m in don.modifiers if m.type == "MASK"]
for m in masks: m.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); ev = don.evaluated_get(dg); me = ev.to_mesh()
co = np.array([don.matrix_world @ v.co for v in me.vertices]); ev.to_mesh_clear()
J = {}
for g in don.vertex_groups:
    if g.name.startswith("joint-"):
        idx = [v.index for v in don.data.vertices if any(e.group == g.index for e in v.groups)]
        if idx: J[g.name[6:]] = Vector(co[idx].mean(axis=0))
for m in masks: m.show_viewport = True
print("JOINTS", {k: tuple(round(x, 3) for x in J[k]) for k in ("neck", "head", "l-hand", "l-elbow", "l-knee", "l-ankle", "pelvis") if k in J})

# ---------- a skin-tight copy of Don's body ----------
def body_copy(name, offset, keep):
    hidden = [m for m in don.modifiers if m.type == "MASK" and str(m.vertex_group).startswith("Delete")]
    for m in hidden: m.show_viewport = False        # include body parts MakeHuman hides under clothes
    dg = bpy.context.evaluated_depsgraph_get(); ev = don.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, depsgraph=dg)
    for m in hidden: m.show_viewport = True; o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    o.matrix_world = don.matrix_world.copy()
    bm = bmesh.new(); bm.from_mesh(me)
    kill = [v for v in bm.verts if not keep(o.matrix_world @ v.co)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    for v in bm.verts: v.co += v.normal * offset
    bm.to_mesh(me); bm.free(); me.materials.clear()
    sub = o.modifiers.new("Smooth", "SUBSURF"); sub.levels = 1; sub.render_levels = 1
    return o

neck_z = J["neck"].z; head_z = J["head"].z; pelvis_z = J["pelvis"].z
wrist_x = abs(J["l-hand"].x) - .02; ankle_z = J["l-ankle"].z + .03

# ---------- texture painting in UV space ----------
RES = 2048
def raster(o, shade):
    """Rasterise every triangle of o into UV space; shade(P, N) -> (rgb, rough, emit) arrays per pixel."""
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data
    mw = o.matrix_world
    albedo = np.zeros((RES, RES, 3), np.float32); rough = np.full((RES, RES), .8, np.float32); emit = np.zeros((RES, RES), np.float32)
    filled = np.zeros((RES, RES), bool)
    vco = np.array([mw @ v.co for v in me.vertices]); vno = np.array([(mw.to_3x3() @ v.normal).normalized() for v in me.vertices])
    for tri in me.loop_triangles:
        L = tri.loops; V = tri.vertices
        t = np.array([uv[l].uv for l in L]) * (RES - 1)
        x0, y0 = np.floor(t.min(0)).astype(int); x1, y1 = np.ceil(t.max(0)).astype(int)
        if x1 - x0 > 400 or y1 - y0 > 400: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); px = np.stack([xs.ravel() + .5, ys.ravel() + .5], 1)
        a, b, c = t; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        w0 = ((b[1] - c[1]) * (px[:, 0] - c[0]) + (c[0] - b[0]) * (px[:, 1] - c[1])) / d
        w1 = ((c[1] - a[1]) * (px[:, 0] - c[0]) + (a[0] - c[0]) * (px[:, 1] - c[1])) / d; w2 = 1 - w0 - w1
        inside = (w0 >= -.01) & (w1 >= -.01) & (w2 >= -.01)
        if not inside.any(): continue
        W = np.stack([w0, w1, w2], 1)[inside]; P = W @ vco[list(V)]; Nn = W @ vno[list(V)]
        rgb, r, e = shade(P, Nn)
        X = np.clip(xs.ravel()[inside], 0, RES - 1); Y = np.clip(RES - 1 - ys.ravel()[inside], 0, RES - 1)
        albedo[Y, X] = rgb; rough[Y, X] = r; emit[Y, X] = e; filled[Y, X] = True
    # dilate to hide UV seams
    for _ in range(4):
        for arr in (albedo, rough, emit):
            sh = np.roll(arr, 1, 0); m = ~filled & np.roll(filled, 1, 0); arr[m] = sh[m]
            sh = np.roll(arr, 1, 1); m2 = ~filled & np.roll(filled, 1, 1); arr[m2] = sh[m2]
        filled |= np.roll(filled, 1, 0) | np.roll(filled, 1, 1)
    return albedo, rough, emit

def material(name, albedo, rough, emit, emit_color=(0.18, 0.9, .84), strength=6.0, sheen=0.0):
    paths = {}
    for k, arr in (("albedo", albedo), ("rough", rough), ("emit", emit)):
        img = arr if arr.ndim == 3 else arr[..., None].repeat(3, 2)
        p = os.path.join(OUT, f"{name}_{k}.png"); bi = bpy.data.images.new(f"{name}_{k}", RES, RES, alpha=False)
        if k != "albedo": bi.colorspace_settings.name = "Non-Color"
        v = np.clip(np.flipud(img), 0, 1)
        px = np.ones((RES, RES, 4), np.float32); px[..., :3] = v
        bi.pixels.foreach_set(px.ravel()); bi.filepath_raw = p; bi.file_format = "PNG"
        bi.save(); bpy.data.images.remove(bi); paths[k] = p
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; Lk = m.node_tree.links; b = N["Principled BSDF"]
    def tex(k, nc):
        t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(paths[k]);
        if nc: t.image.colorspace_settings.name = "Non-Color"
        return t
    ta, tr, te = tex("albedo", False), tex("rough", True), tex("emit", True)
    Lk.new(ta.outputs[0], b.inputs["Base Color"]); Lk.new(tr.outputs[0], b.inputs["Roughness"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1
    mix.inputs[7].default_value = (*emit_color, 1); Lk.new(te.outputs[0], mix.inputs[6]); Lk.new(mix.outputs[2], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = strength
    if sheen: b.inputs["Sheen Weight"].default_value = sheen
    return m

def weave(P, base, amp):
    n = (np.sin(P[:, 0] * 2600) * np.sin(P[:, 2] * 2600)) * amp + rng.normal(0, amp * .6, len(P))
    return np.clip(np.array(base)[None] + n[:, None], 0, 1)

def lens_mesh(name, eye, side, w=.034, h=.022, tilt=.35, mat=None, frame_mat=None):
    """Angular lens: a skewed hexagon over the eye, slightly proud of the face."""
    pts = [(-1, -.2), (-.55, .75), (.7, .95), (1, .25), (.6, -.75), (-.6, -.85)]
    bm = bmesh.new(); vs = []
    for (u, v) in pts:
        u2 = u * side; x = eye.x + u2 * w * .5; z = eye.z + v * h * .5 + u2 * side * h * .18
        vs.append(bm.verts.new((x, eye.y - .018 - abs(u) * .004, z)))
    f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]);
    for v in [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.y += .004
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat)
    o.rotation_euler = (0, 0, 0)
    fr = o.modifiers.new("Bevel", "BEVEL"); fr.width = .0015; fr.segments = 2
    return o

glow = bpy.data.materials.new("LensGlow"); glow.use_nodes = True; gb = glow.node_tree.nodes["Principled BSDF"]
gb.inputs["Base Color"].default_value = (.02, .12, .12, 1); gb.inputs["Emission Color"].default_value = (.18, .95, .88, 1); gb.inputs["Emission Strength"].default_value = 8; gb.inputs["Roughness"].default_value = .1
eyeL, eyeR = J["l-eye"], J["r-eye"]

# hide Don's own hair/eyes/brows/lashes when masked
def hide_face_parts(also_clothes=False):
    for o in bpy.data.objects:
        n = o.name.lower()
        if o.type == "MESH" and o is not don and any(k in n for k in ("punkduck", "short0", "afro", "eyebrow", "eyelash", "high-poly")):
            o.hide_render = True
        if also_clothes and o.type == "MESH" and any(k in n for k in ("casualsuit", "shoes")): o.hide_render = True
    hair = bpy.data.objects.get("Don_CurlyHair")
    if hair: hair.hide_render = True

parts = []
if LOOK == "tech":
    hide_face_parts(also_clothes=True)
    suit = body_copy("Suit_Tech", .0035, lambda p: True)
    chest = Vector((0, J["neck"].y - .08, neck_z - .16))
    def shade(P, Nn):
        base = weave(P, (.055, .06, .068), .012); r = np.full(len(P), .62); e = np.zeros(len(P))
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x)
        armour = ((ax > .12) & (z > neck_z - .1) & (z < neck_z + .02)) | ((ax > wrist_x - .24) & (ax < wrist_x - .02) & (z > pelvis_z - .1)) | ((z > ankle_z + .05) & (z < J["l-knee"].z - .03) & (y < J["l-knee"].y))
        base[armour] = base[armour] * .7 + np.array([.03, .033, .04]) ; r[armour] = .32
        glove = ax > wrist_x - .01; boot = z < ankle_z + .02
        base[glove | boot] = (.028, .03, .034); r[glove | boot] = .45
        # cyan seams: limb side lines, torso V-lines, waist ring, collar ring
        limb = (np.abs(y - (J["l-elbow"].y + .0)) < .0035) & (ax > .2)
        leg = (np.abs(np.abs(x) - abs(J["l-knee"].x) - .05) < .003) & (z < pelvis_z)
        vline = (np.abs(ax - (.03 + (neck_z - z) * .45)) < .0032) & (z < neck_z - .02) & (z > pelvis_z + .04) & (y < 0)
        waist = (np.abs(z - (pelvis_z + .04)) < .0035) & (ax < .22)
        collar = (np.abs(z - (neck_z + .005)) < .003)
        # hexagon emblem on the chest
        dx, dz = x - chest.x, z - chest.z; ang = np.arctan2(dz, dx); rr = np.hypot(dx, dz)
        hexr = .042 * np.cos(np.pi / 6) / np.cos((ang % (np.pi / 3)) - np.pi / 6)
        emblem = (y < chest.y + .04) & (np.abs(rr - hexr) < .0035)
        fill = (y < chest.y + .04) & (rr < hexr * .72)
        e[limb | leg | vline | waist | collar | emblem] = 1.0; e[fill] = .35
        base[limb | leg | vline | waist | collar | emblem] = (.05, .2, .2); base[fill] = (.04, .1, .1)
        return base, r, e
    a, r, e = raster(suit, shade); suit.data.materials.append(material("TechSuit", a, r, e))
    # split visor
    for s, eye in ((1, eyeL), (-1, eyeR)): parts.append(lens_mesh(f"Visor_{s}", eye, s, .044, .026, mat=glow))
    parts.append(suit)
else:
    hide_face_parts(also_clothes=True)
    shoes = [o for o in bpy.data.objects if "shoes" in o.name.lower()]
    for o in shoes: o.hide_render = False
    # hoodie (torso + arms to the wrists), loose
    hood = body_copy("Hoodie", .012, lambda p: (p.z < neck_z + .015) and (p.z > pelvis_z - .1) and abs(p.x) < wrist_x)
    def shade_h(P, Nn):
        base = weave(P, (.36, .37, .39), .02); x, z = P[:, 0], P[:, 2]
        cuff = np.abs(np.abs(x) - (wrist_x - .03)) < .03; band = z < pelvis_z - .06
        base[cuff | band] *= .82; base[(np.abs(x) < .1) & (z > pelvis_z) & (z < pelvis_z + .13) & (P[:, 1] < 0)] *= .9  # kangaroo pocket
        return base, np.full(len(P), .95), np.zeros(len(P))
    a, r, e = raster(hood, shade_h); hood.data.materials.append(material("Hoodie", a, r, e, sheen=.5))
    # joggers
    jog = body_copy("Joggers", .009, lambda p: p.z < pelvis_z + .02 and p.z > ankle_z - .01)
    def shade_j(P, Nn):
        base = weave(P, (.11, .115, .13), .012); stripe = np.abs(np.abs(P[:, 0]) - abs(J["l-knee"].x) - .06) < .004
        base[stripe] = (.5, .5, .52)
        return base, np.full(len(P), .92), np.zeros(len(P))
    a, r, e = raster(jog, shade_j); jog.data.materials.append(material("Joggers", a, r, e, sheen=.4))
    # homemade mask: whole head, charcoal fabric with silver-marker circuit doodles and the broken-line logo
    mask = body_copy("Mask_Homemade", .004, lambda p: p.z > neck_z - .005)
    segs = []
    for k in range(22):   # random circuit traces in face-space (x, z), drawn where y is on the front of the head
        x, z = rng.uniform(-.07, .07), rng.uniform(neck_z + .03, head_z + .1); pts = [(x, z)]
        for s in range(4):
            if s % 2: x += rng.uniform(-.03, .03)
            else: z += rng.uniform(-.03, .03)
            pts.append((x, z))
        segs.append(pts)
    def shade_m(P, Nn):
        base = weave(P, (.08, .085, .095), .015); r = np.full(len(P), .9); x, y, z = P[:, 0], P[:, 1], P[:, 2]
        ink = np.zeros(len(P), bool)
        for pts in segs:
            for (ax_, az), (bx, bz) in zip(pts, pts[1:]):
                if ax_ == bx: ink |= (np.abs(x - ax_) < .0008) & (z > min(az, bz)) & (z < max(az, bz))
                else: ink |= (np.abs(z - az) < .0008) & (x > min(ax_, bx)) & (x < max(ax_, bx))
            ex, ez = pts[-1]; ink |= np.abs(np.hypot(x - ex, z - ez) - .003) < .0009
        fh = head_z + .055
        logo = (np.abs(z - fh) < .0022) & (((x > -.032) & (x < -.006)) | ((x > .006) & (x < .032)))
        tapeband = (np.abs(z - (eyeL.z + .006)) < .011) & (Nn[:, 1] > -.05)
        base[tapeband] = (.5, .52, .56); r[tapeband] = .3
        edge = (np.abs(np.abs(z - (eyeL.z + .006)) - .011) < .0012) & (Nn[:, 1] > -.05); base[edge] = (.35, .36, .4)
        front = Nn[:, 1] < -.2
        ink &= front; logo &= front
        base[ink] = (.72, .74, .78); r[ink] = .35; base[logo] = (.78, .8, .84); r[logo] = .3
        return base, r, np.zeros(len(P))
    a, r, e = raster(mask, shade_m); mask.data.materials.append(material("MaskFabric", a, r, e))
    # tape strap at the back + lenses + wrist launchers
    tape = bpy.data.materials.new("Tape"); tape.use_nodes = True; tb = tape.node_tree.nodes["Principled BSDF"]; tb.inputs["Base Color"].default_value = (.55, .57, .6, 1); tb.inputs["Roughness"].default_value = .35; tb.inputs["Metallic"].default_value = .4
    for s, eye in ((1, eyeL), (-1, eyeR)): parts.append(lens_mesh(f"Lens_{s}", eye, s, .038, .024, mat=glow))
    tech = bpy.data.materials.new("Launcher"); tech.use_nodes = True; lb = tech.node_tree.nodes["Principled BSDF"]; lb.inputs["Base Color"].default_value = (.1, .11, .13, 1); lb.inputs["Metallic"].default_value = .85; lb.inputs["Roughness"].default_value = .3
    for s in (1, -1):
        hand = J["l-hand"] if s > 0 else J["r-hand"]; elbow = J["l-elbow"] if s > 0 else J["r-elbow"]
        d = (hand - elbow).normalized(); c = hand - d * .07
        bpy.ops.mesh.primitive_cylinder_add(radius=.042, depth=.075, location=c); cy = bpy.context.active_object; cy.name = f"Launcher_{s}"
        cy.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); cy.data.materials.append(tech); bv = cy.modifiers.new("B", "BEVEL"); bv.width = .004; bv.segments = 3; parts.append(cy)
        bpy.ops.mesh.primitive_cube_add(size=1, location=c + Vector((0, -.04, .0))); st = bpy.context.active_object; st.scale = (.012, .006, .05); st.rotation_euler = cy.rotation_euler; st.data.materials.append(glow); parts.append(st)
    parts += [hood, jog, mask]

# ---------- render: full body + head close-up ----------
setup_render(samples=int(os.environ.get("SAMPLES", 64)), res=(900, 1300), sun_elev=25, sun_rot=210, exposure=-2.0)
for o in [o for o in bpy.data.objects if o.name in ("Key", "Fill", "Rim")]: o.data.energy *= .6
top = head_z + .12
camera((.9, -3.6, top * .55), (0, 0, top * .5), lens=50); render(os.path.join(OUT, f"{LOOK}_body.png"))
sc.render.resolution_x, sc.render.resolution_y = 1000, 1000
camera((.25, -.75, head_z + .04), (0, 0, head_z + .02), lens=70); render(os.path.join(OUT, f"{LOOK}_head.png"))
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"Don_{LOOK}.blend"), compress=True)
print("SAVED", LOOK)
