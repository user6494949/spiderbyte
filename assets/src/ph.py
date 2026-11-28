# Poly Haven (CC0) downloader: models (.blend + textures), PBR textures, HDRIs.  usage: python3 ph.py model|tex|hdri id [id...]
import json, os, sys, urllib.request
ROOT = "/home/user/tools/ph"; UA = {"User-Agent": "spiderbyte-asset-fetch/1.0"}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
def save(url, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    data = get(url); open(path, "wb").write(data)
def files(i): return json.loads(get(f"https://api.polyhaven.com/files/{i}"))
kind, ids = sys.argv[1], sys.argv[2:]; RES = os.environ.get("RES", "2k")
for i in ids:
    try:
        f = files(i)
        if kind == "model":
            b = f["blend"][RES]["blend"]; base = os.path.join(ROOT, "models", i)
            save(b["url"], os.path.join(base, os.path.basename(b["url"])))
            for rel, inc in b.get("include", {}).items(): save(inc["url"], os.path.join(base, rel))
            print("model", i)
        elif kind == "tex":
            base = os.path.join(ROOT, "tex", i)
            for key, short in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("AO", "ao"), ("Displacement", "disp")):
                if key not in f: continue
                fm = f[key][RES]; fmt = "jpg" if "jpg" in fm else "png" if "png" in fm else list(fm)[0]
                save(fm[fmt]["url"], os.path.join(base, f"{short}.{fmt}"))
            print("tex", i)
        elif kind == "hdri":
            h = f["hdri"][RES]["hdr"]; save(h["url"], os.path.join(ROOT, "hdri", f"{i}.hdr")); print("hdri", i)
    except Exception as e:
        print("FAIL", i, e)
