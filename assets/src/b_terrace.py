# Northside terrace: a row of 4 two-storey London houses with bay windows, sash windows, slate roof, chimneys.
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__)); from lib import *
OUT = sys.argv[sys.argv.index("--") + 1]; os.makedirs(OUT, exist_ok=True)
random.seed(3); reset()
root = bpy.data.objects.new("Terrace_Northside", None); bpy.context.scene.collection.objects.link(root)
W, D, H = 5.2, 9.0, 6.4          # each house: 5.2 m wide, two storeys
brickm = mat_tex("brick_london", 2.0, tint=(.72, .66, .62)); slate = mat_tex("slate", 2.0); stone = mat_tex("stone", 3.0); render_w = mat_tex("render_white", 2.0)
doors = [(.06, .16, .1), (.45, .06, .08), (.05, .09, .25), (.12, .12, .12)]
for i in range(4):
    x0 = i * W; cx = x0 + W / 2
    wall = box(f"House{i}_walls", (W, D, H), (cx, D / 2, H / 2), brickm, root)
    dx = x0 + W * .78
    cut(wall, (1.1, .6, 2.85), (dx, .0, .3 + 1.42))                       # front door opening
    for wx in (x0 + W * .3, x0 + W * .72): cut(wall, (1.07, .36, 1.77), (wx, .0, 4.7))   # sash window openings, 18 cm reveal
    apply_cuts(wall)
    # party wall pier + stucco string course and plinth
    box(f"House{i}_pier", (.3, .12, H), (x0, -.06, H / 2), brickm, root)
    box(f"House{i}_course", (W, .1, .18), (cx, -.05, 3.25), render_w, root, bevel=.01)
    box(f"House{i}_plinth", (W, .08, .45), (cx, -.04, .22), mat_tex("render_white", 2.0, tint=(.75, .75, .73)), root)
    # ground-floor canted bay window
    bx = x0 + W * .32
    box(f"House{i}_baybase", (2.2, .9, .7), (bx, -.45, .35), render_w, root, bevel=.02)
    for k, (ox, rot) in enumerate([(-.95, -.6), (0, 0), (.95, .6)]):
        pane = box(f"House{i}_bayglass{k}", (.85 if k == 1 else .6, .04, 1.55), (bx + ox, -.8 if k == 1 else -.55, 1.55), glass(), root, rot=(0, 0, rot))
    box(f"House{i}_bayroof", (2.4, 1.0, .22), (bx, -.5, 2.45), mat_flat("Lead", (.35, .37, .4), .5, .3), root, bevel=.03)
    for ox in (-1.05, -.35, .35, 1.05): box(f"House{i}_baymull", (.08, .08, 1.6), (bx + ox, -.75 if abs(ox) < .5 else -.5, 1.55), mat_flat("WindowFrame", (.95, .94, .9), .45), root)
    # door
    door(root, x0 + W * .78, 0, color=doors[i % 4], name=f"House{i}_door")
    # first-floor sash windows
    for k, wx in enumerate((x0 + W * .3, x0 + W * .72)):
        lit = (1, .75, .45) if random.random() < .3 else None
        sash_window(root, wx, 4.7, 1.05, 1.75, 0, glow=lit, name=f"House{i}_w{k}")
    # slate roof (pitched), ridge, gutter, downpipe
    pitch = math.radians(35); rl = (D / 2) / math.cos(pitch); rh = (D / 2) * math.tan(pitch)
    for s in (-1, 1):
        box(f"House{i}_roof{s}", (W + .02, rl + .3, .08), (cx, D / 2 + s * (D / 4), H + rh / 2), slate, root, rot=(-s * pitch, 0, 0))
    box(f"House{i}_ridge", (W, .25, .18), (cx, D / 2, H + rh + .02), mat_flat("RidgeTile", (.3, .18, .13), .8), root)
    box(f"House{i}_gutter", (W, .14, .1), (cx, -.15, H + .02), mat_flat("BlackPaint", (.03, .03, .03), .35), root)
    cyl(f"House{i}_downpipe", .045, H, (x0 + .2, -.12, H / 2), mat_flat("BlackPaint", (.03, .03, .03), .35), root, verts=10)
    # chimney stack on the party wall with clay pots
    if i % 2 == 0:
        box(f"House{i}_chimney", (.9, 1.4, 1.6), (x0, D / 2 - .2, H + rh + .5), brickm, root)
        box(f"House{i}_chimcap", (1.0, 1.5, .12), (x0, D / 2 - .2, H + rh + 1.36), stone, root, bevel=.01)
        for p in (-.3, 0, .3): cyl(f"House{i}_pot", .11, .45, (x0 + p * .9, D / 2 - .2, H + rh + 1.65), mat_flat("Terracotta", (.55, .27, .15), .7), root, verts=12, r2=.08)
    # front garden wall with coping
    box(f"House{i}_gwall", (W - .1, .25, .7), (cx, -2.2, .35), brickm, root)
    box(f"House{i}_gcope", (W, .32, .08), (cx, -2.2, .74), stone, root, bevel=.01)
    box(f"House{i}_bin", (.6, .7, 1.05), (x0 + W * .55, -1.6, .52), mat_flat("WheelieBin", (.08, .2, .1), .5), root, bevel=.03)
for gx in (0, 4 * W): gable(f"Gable{gx}", gx, 0, D, H, rh, .3, brickm, root)
# render preview
setup_render(samples=int(os.environ.get("SAMPLES", 64)), sun_elev=22, sun_rot=210, exposure=-2.3)
camera((-6, -14, 3.2), (9, 2, 4.2), lens=28)
render(os.path.join(OUT, "terrace.png"))
export(root, os.path.join(OUT, "terrace.glb"), os.path.join(OUT, "terrace.blend"))
