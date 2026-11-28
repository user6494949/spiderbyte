# Generates tileable PBR-style textures (albedo + roughness + normal) for New Harbor.
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
OUT = sys.argv[1] if len(sys.argv) > 1 else "tex"; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(42)

def save(name, rgb, rough, height):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_albedo.png")
    Image.fromarray(np.clip(rough * 255, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_rough.png")
    h = height.astype(np.float32); dx = np.roll(h, -1, 1) - np.roll(h, 1, 1); dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    n = np.dstack([-dx * 2.0, dy * 2.0, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save(f"{OUT}/{name}_normal.png")
    print("tex", name)

def fbm(sz, scale, octaves=5):
    out = np.zeros((sz, sz)); amp = 1
    for o in range(octaves):
        n = max(2, int(scale * 2 ** o)); g = rng.random((n, n))
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((sz, sz), Image.BICUBIC)
        out += np.asarray(img) / 255 * amp; amp *= .5
    return out / out.max()

S = 1024
# London stock brick, Flemish-ish bond, worn mortar (1024px = 2.0m x 2.0m)
def brick(name, base, var, mortar=(176, 168, 152), soot=0.0):
    rgb = np.zeros((S, S, 3)); rough = np.full((S, S), .85); h = np.zeros((S, S))
    bh, bw, m = 32, 110, 5
    noise = fbm(S, 8)
    for row in range(S // bh):
        off = (row % 2) * bw // 2
        for col in range(-1, S // bw + 2):
            x0, y0 = col * bw + off, row * bh
            c = np.array(base) + rng.normal(0, var, 3) + (rng.random() < .08) * rng.normal(-25, 10, 3)
            ys, xs = slice(y0 + m // 2, y0 + bh - m // 2), slice(max(0, x0 + m // 2), min(S, x0 + bw - m // 2))
            if xs.start >= xs.stop: continue
            rgb[ys, xs] = c; h[ys, xs] = 1 + rng.random() * .2; rough[ys, xs] = .78 + rng.random() * .1
    mort = h == 0; rgb[mort] = mortar; h = Image.fromarray((h * 120).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)); h = np.asarray(h) / 120
    grit = rng.normal(0, 9, (S, S, 1)); rgb = rgb + grit + (noise[..., None] - .5) * 30
    rgb = rgb * (1 - soot * (fbm(S, 3)[..., None] ** 2))
    save(name, rgb, rough, h + noise * .15)
brick("brick_london", (150, 98, 70), 14, soot=.35)
brick("brick_yellow", (186, 160, 112), 12, (190, 184, 170), .3)
brick("brick_red", (140, 58, 44), 12, (170, 160, 150), .2)

# Welsh slate roof tiles (1024 = 2m)
rgb = np.zeros((S, S, 3)); h = np.zeros((S, S)); rough = np.full((S, S), .55)
for r in range(S // 48):
    off = (r % 2) * 40
    for c in range(-1, S // 80 + 2):
        v = rng.normal(0, 6); x0 = c * 80 + off; y0 = r * 48
        xs = slice(max(0, x0 + 2), min(S, x0 + 78)); ys = slice(y0, y0 + 46)
        if xs.start >= xs.stop: continue
        rgb[ys, xs] = (68 + v, 72 + v, 80 + v); h[ys, xs] = np.linspace(0, 1, 46)[:, None]; rough[ys, xs] = .45 + rng.random() * .2
rgb += rng.normal(0, 5, (S, S, 1)) + (fbm(S, 6)[..., None] - .5) * 18
save("slate", rgb, rough, h)

# precast concrete panels (council towers) 1024 = 4m
n = fbm(S, 6); rgb = np.dstack([n * 40 + 140] * 3) + rng.normal(0, 6, (S, S, 1)); rgb[..., 2] -= 4
h = n * .3; rough = np.full((S, S), .9)
for k in range(0, S, 256): rgb[k:k + 4] = 105; rgb[:, k:k + 4] = 105; h[k:k + 4] = -1; h[:, k:k + 4] = -1
stain = fbm(S, 2)[..., None]; rgb *= 1 - .25 * stain ** 3
save("concrete", rgb, rough, h)

# Portland stone ashlar (1024 = 3m)
rgb = np.zeros((S, S, 3)); h = np.zeros((S, S)); n = fbm(S, 10)
for r in range(S // 128):
    off = (r % 2) * 128
    for c in range(-1, S // 256 + 2):
        v = rng.normal(0, 5); xs = slice(max(0, c * 256 + off + 3), min(S, c * 256 + off + 253)); ys = slice(r * 128 + 3, r * 128 + 125)
        if xs.start >= xs.stop: continue
        rgb[ys, xs] = (214 + v, 206 + v, 188 + v); h[ys, xs] = 1
rgb[h == 0] = (170, 162, 146); rgb += (n[..., None] - .5) * 26 + rng.normal(0, 4, (S, S, 1))
save("stone", rgb, np.full((S, S), .75) - n * .1, h * .6 + n * .2)

# corrugated metal (warehouses) 1024 = 2m
x = np.linspace(0, 2 * np.pi * 26, S); prof = (np.sin(x) * .5 + .5)[None, :].repeat(S, 0)
rgb = np.dstack([prof * 22 + 92, prof * 22 + 106, prof * 22 + 112]) + (fbm(S, 5)[..., None] - .5) * 30
rust = fbm(S, 4) ** 4; rgb[..., 0] += rust * 90; rgb[..., 1] += rust * 30
save("corrugated", rgb, .35 + rust * .5, prof)

# asphalt, paving slabs, painted render, wood, tarmac roof felt
n = fbm(S, 40); rgb = np.dstack([n * 30 + 40] * 3) + rng.normal(0, 12, (S, S, 1))
save("asphalt", rgb, np.full((S, S), .9) - n * .1, n)
rgb = np.zeros((S, S, 3)); h = np.zeros((S, S))
for r in range(0, S, 200):
    for c in range(0, S, 200):
        v = rng.normal(0, 7); rgb[r + 3:r + 197, c + 3:c + 197] = (156 + v, 152 + v, 146 + v); h[r + 3:r + 197, c + 3:c + 197] = 1
rgb[h == 0] = 90; rgb += (fbm(S, 12)[..., None] - .5) * 24 + rng.normal(0, 5, (S, S, 1))
save("paving", rgb, np.full((S, S), .85), h)
n = fbm(S, 8); rgb = np.dstack([n * 14 + 226, n * 14 + 222, n * 14 + 212]) + rng.normal(0, 3, (S, S, 1))
save("render_white", rgb, np.full((S, S), .8), n * .2)
x = np.linspace(0, 40, S); grain = (np.sin(x[None, :] * 3 + fbm(S, 3) * 6) * .5 + .5)
rgb = np.dstack([grain * 30 + 60, grain * 18 + 34, grain * 10 + 22])
save("wood_painted_dark", rgb, np.full((S, S), .6), grain * .3)
n = fbm(S, 30); rgb = np.dstack([n * 20 + 45] * 3)
save("roof_felt", rgb, np.full((S, S), .95), n)
print("done")
