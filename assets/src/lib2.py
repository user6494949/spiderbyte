# High-quality pipeline: HDRI lighting, scanned PBR materials (Poly Haven CC0), real glass, wear and grime.
import bpy, os, math, glob
from mathutils import Vector
PH = "/home/user/tools/ph"

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def hdri_world(name="belfast_sunset", strength=1.0, rot=0.0, exposure=0.0, samples=128, res=(1600, 1000)):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 12; sc.cycles.transparent_max_bounces = 32; sc.cycles.glossy_bounces = 6; sc.cycles.transmission_bounces = 12
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = exposure
    w = bpy.data.worlds.new("World"); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links
    env = N.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(f"{PH}/hdri/{name}.hdr")
    mp = N.new("ShaderNodeMapping"); tc = N.new("ShaderNodeTexCoord"); mp.inputs["Rotation"].default_value[2] = rot
    L.new(tc.outputs["Generated"], mp.inputs[0]); L.new(mp.outputs[0], env.inputs[0]); L.new(env.outputs[0], N["Background"].inputs[0]); N["Background"].inputs[1].default_value = strength

def pbr(tex, scale=1.0, tint=None, wear=0.0, grime=0.0, rough_add=0.0, metal=0.0, disp=0.0, name=None):
    """Scanned material. scale = metres per texture tile (box-projected, world-scaled). wear: edge wear amount; grime: dirt from the ground up and in crevices."""
    m = bpy.data.materials.new(name or tex); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N["Principled BSDF"]; b.inputs["Metallic"].default_value = metal
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / scale,) * 3
    L.new(tc.outputs["Object"], mp.inputs[0])
    d = f"{PH}/tex/{tex}"
    def img(fn, nc):
        p = next(iter(glob.glob(f"{d}/{fn}.*")), None)
        if not p: return None
        t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(p, check_existing=True); t.projection = "BOX"; t.projection_blend = .25
        if nc: t.image.colorspace_settings.name = "Non-Color"
        L.new(mp.outputs[0], t.inputs[0]); return t
    dif, rgh, nor, ao = img("diff", False), img("rough", True), img("nor", True), img("ao", True)
    if dif is None:          # some scanned fabrics ship without a colour map: use a flat base colour
        rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (*(tint or (.5, .5, .5)), 1); col = rgb.outputs[0]; tint = None
    else:
        col = dif.outputs["Color"]
    if tint:
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1; mx.inputs[7].default_value = (*tint, 1)
        L.new(col, mx.inputs[6]); col = mx.outputs[2]
    if ao:
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = .8
        L.new(col, mx.inputs[6]); L.new(ao.outputs["Color"], mx.inputs[7]); col = mx.outputs[2]
    rough = rgh.outputs["Color"] if rgh else None
    if grime > 0:   # dirt: bottom-up gradient + cavities (ambient occlusion), broken up by noise
        geo = N.new("ShaderNodeNewGeometry"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Position"], sep.inputs[0])
        grad = N.new("ShaderNodeMapRange"); grad.inputs["From Min"].default_value = 0; grad.inputs["From Max"].default_value = 1.2; grad.inputs["To Min"].default_value = 1; grad.inputs["To Max"].default_value = 0
        L.new(sep.outputs["Z"], grad.inputs["Value"])
        aon = N.new("ShaderNodeAmbientOcclusion"); aon.inputs["Distance"].default_value = .25; inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1
        L.new(aon.outputs["AO"], inv.inputs[1])
        nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.5; nz.inputs["Detail"].default_value = 8
        add = N.new("ShaderNodeMath"); add.operation = "MAXIMUM"; L.new(grad.outputs[0], add.inputs[0]); L.new(inv.outputs[0], add.inputs[1])
        mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; L.new(add.outputs[0], mul.inputs[0]); L.new(nz.outputs["Fac"], mul.inputs[1])
        amt = N.new("ShaderNodeMath"); amt.operation = "MULTIPLY"; amt.inputs[1].default_value = grime * 1.6; amt.use_clamp = True; L.new(mul.outputs[0], amt.inputs[0])
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[7].default_value = (.06, .05, .04, 1); L.new(amt.outputs[0], mx.inputs["Factor"]); L.new(col, mx.inputs[6]); col = mx.outputs[2]
        if rough is not None:
            rm = N.new("ShaderNodeMix"); rm.data_type = "FLOAT"; rm.inputs[3].default_value = .95; L.new(amt.outputs[0], rm.inputs["Factor"]); L.new(rough, rm.inputs[2]); rough = rm.outputs[0]
    if wear > 0:    # worn edges: convex edges (bevel-normal difference) reveal lighter, rougher under-material
        bev = N.new("ShaderNodeBevel"); bev.inputs["Radius"].default_value = .012; geo2 = N.new("ShaderNodeNewGeometry")
        dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo2.outputs["Normal"], dot.inputs[1])
        edge = N.new("ShaderNodeMapRange"); edge.inputs["From Min"].default_value = .995; edge.inputs["From Max"].default_value = .94; L.new(dot.outputs["Value"], edge.inputs["Value"])
        nz2 = N.new("ShaderNodeTexNoise"); nz2.inputs["Scale"].default_value = 40; nz2.inputs["Detail"].default_value = 10
        ew = N.new("ShaderNodeMath"); ew.operation = "MULTIPLY"; L.new(edge.outputs[0], ew.inputs[0]); L.new(nz2.outputs["Fac"], ew.inputs[1])
        ew2 = N.new("ShaderNodeMath"); ew2.operation = "MULTIPLY"; ew2.inputs[1].default_value = wear * 2.4; ew2.use_clamp = True; L.new(ew.outputs[0], ew2.inputs[0])
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[7].default_value = (.55, .53, .5, 1) if metal < .5 else (.75, .75, .76, 1)
        L.new(ew2.outputs[0], mx.inputs["Factor"]); L.new(col, mx.inputs[6]); col = mx.outputs[2]
    L.new(col, b.inputs["Base Color"])
    if rough is not None:
        if rough_add:
            ra = N.new("ShaderNodeMath"); ra.operation = "ADD"; ra.inputs[1].default_value = rough_add; ra.use_clamp = True; L.new(rough, ra.inputs[0]); rough = ra.outputs[0]
        L.new(rough, b.inputs["Roughness"])
    if nor:
        nm = N.new("ShaderNodeNormalMap"); L.new(nor.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs[0], b.inputs["Normal"])
    return m

def paint_mat(name, color, rough=.35, metal=0.0, clearcoat=0.0, wear=0.0, grime=0.0, scratch=0.0):
    """Painted / coated surfaces with micro roughness variation, optional clearcoat (car paint), edge wear and grime."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = clearcoat; b.inputs["Coat Roughness"].default_value = .04
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60; nz.inputs["Detail"].default_value = 6
    rr = N.new("ShaderNodeMapRange"); rr.inputs["To Min"].default_value = rough * .8; rr.inputs["To Max"].default_value = rough * 1.25; L.new(nz.outputs["Fac"], rr.inputs["Value"])
    col_node = N.new("ShaderNodeRGB"); col_node.outputs[0].default_value = (*color, 1); col = col_node.outputs[0]; rough_out = rr.outputs[0]
    if scratch > 0:
        wv = N.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.inputs["Scale"].default_value = 90; wv.inputs["Distortion"].default_value = 30; wv.inputs["Detail"].default_value = 4
        sr = N.new("ShaderNodeMapRange"); sr.inputs["From Min"].default_value = .96; sr.inputs["From Max"].default_value = 1; L.new(wv.outputs["Fac"], sr.inputs["Value"])
        sm = N.new("ShaderNodeMath"); sm.operation = "MULTIPLY"; sm.inputs[1].default_value = scratch; L.new(sr.outputs[0], sm.inputs[0])
        rm = N.new("ShaderNodeMix"); rm.data_type = "FLOAT"; rm.inputs[3].default_value = .6; L.new(sm.outputs[0], rm.inputs["Factor"]); L.new(rough_out, rm.inputs[2]); rough_out = rm.outputs[0]
    m2 = pbr.__wrapped__ if hasattr(pbr, "__wrapped__") else None
    if wear > 0 or grime > 0:
        geo = N.new("ShaderNodeNewGeometry"); bev = N.new("ShaderNodeBevel"); bev.inputs["Radius"].default_value = .01
        dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs["Normal"], dot.inputs[1])
        edge = N.new("ShaderNodeMapRange"); edge.inputs["From Min"].default_value = .995; edge.inputs["From Max"].default_value = .93; L.new(dot.outputs["Value"], edge.inputs["Value"])
        n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 35; n2.inputs["Detail"].default_value = 10
        e2 = N.new("ShaderNodeMath"); e2.operation = "MULTIPLY"; L.new(edge.outputs[0], e2.inputs[0]); L.new(n2.outputs["Fac"], e2.inputs[1])
        e3 = N.new("ShaderNodeMath"); e3.operation = "MULTIPLY"; e3.inputs[1].default_value = wear * 2.2; e3.use_clamp = True; L.new(e2.outputs[0], e3.inputs[0])
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[7].default_value = (.45, .45, .46, 1); L.new(e3.outputs[0], mx.inputs["Factor"]); L.new(col, mx.inputs[6]); col = mx.outputs[2]
        aon = N.new("ShaderNodeAmbientOcclusion"); aon.inputs["Distance"].default_value = .15; inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1; L.new(aon.outputs["AO"], inv.inputs[1])
        n3 = N.new("ShaderNodeTexNoise"); n3.inputs["Scale"].default_value = 6; n3.inputs["Detail"].default_value = 8
        g1 = N.new("ShaderNodeMath"); g1.operation = "MULTIPLY"; L.new(inv.outputs[0], g1.inputs[0]); L.new(n3.outputs["Fac"], g1.inputs[1])
        g2 = N.new("ShaderNodeMath"); g2.operation = "MULTIPLY"; g2.inputs[1].default_value = grime * 2.5; g2.use_clamp = True; L.new(g1.outputs[0], g2.inputs[0])
        mx2 = N.new("ShaderNodeMix"); mx2.data_type = "RGBA"; mx2.inputs[7].default_value = (.05, .045, .035, 1); L.new(g2.outputs[0], mx2.inputs["Factor"]); L.new(col, mx2.inputs[6]); col = mx2.outputs[2]
    L.new(col, b.inputs["Base Color"]); L.new(rough_out, b.inputs["Roughness"])
    return m

def real_glass(name="Glass", tint=(.92, .96, .95), rough=.01, dirt=.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*tint, 1); b.inputs["Transmission Weight"].default_value = 1.0; b.inputs["IOR"].default_value = 1.52
    b.inputs["Roughness"].default_value = rough
    if dirt:
        N = m.node_tree.nodes; L = m.node_tree.links; nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 25; nz.inputs["Detail"].default_value = 10
        mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = .45; mr.inputs["From Max"].default_value = .75; mr.inputs["To Min"].default_value = rough; mr.inputs["To Max"].default_value = rough + dirt
        L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Roughness"])
    return m

def emissive(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = strength; return m

def append_model(name):
    """Append every object from a Poly Haven model .blend; returns an empty parent."""
    p = next(iter(glob.glob(f"{PH}/models/{name}/*.blend")))
    with bpy.data.libraries.load(p, link=False) as (src, dst): dst.objects = src.objects
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root)
    for o in dst.objects:
        if o is None: continue
        bpy.context.scene.collection.objects.link(o)
        if o.parent is None: o.parent = root
    return root

def look(cam_loc, target, lens=50, dof=None):
    sc = bpy.context.scene; cd = bpy.data.cameras.new("Cam"); c = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(c); sc.camera = c
    c.location = cam_loc; c.rotation_euler = (Vector(target) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler(); cd.lens = lens
    if dof: cd.dof.use_dof = True; cd.dof.focus_distance = (Vector(target) - Vector(cam_loc)).length; cd.dof.aperture_fstop = dof
    return c

def bounds(root):
    pts = [o.matrix_world @ Vector(v) for o in [root] + list(root.children_recursive) if o.type == "MESH" for v in o.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
