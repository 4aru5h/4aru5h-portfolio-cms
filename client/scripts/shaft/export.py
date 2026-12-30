"""Bakes -> what the site loads: grey webp light maps, quads as 24-byte rows, the towers' outlines."""
import sys, os, json, struct, zlib, numpy as np
from PIL import Image
import shaft
from shaft import LIT, STRIP, DOORS, BEAM, SPEC, L
from scipy.ndimage import gaussian_filter
here = os.path.dirname(os.path.abspath(__file__))
dest = sys.argv[1]; SRC = sys.argv[2]; only = sys.argv[3:] or list(SPEC)
os.makedirs(dest, exist_ok=True)
AX = {(1, 0, 0): 0, (-1, 0, 0): 1, (0, 1, 0): 2, (0, -1, 0): 3, (0, 0, 1): 4, (0, 0, -1): 5}
def axis(v):
    m = max(range(3), key=lambda i: abs(v[i])); s = [0, 0, 0]; s[m] = 1 if v[m] > 0 else -1
    return AX[tuple(s)], abs(v[m])
U = 1600
def picture(grey, name, quality):
    """AVIF is under half the size. The webp is for browsers too old to read it."""
    im = Image.fromarray(grey, "L")
    im.save(os.path.join(dest, name + ".avif"), "AVIF", quality=quality, speed=1, subsampling="4:0:0")
    im.save(os.path.join(dest, name + ".webp"), quality=74, method=6)
SMALL = dict(tall=0.09, wide=0.3)
for aspect in only:
    P = SPEC[aspect]; TW, TH = P["size"]
    info = dict(W=P["W"], H=P["H"], D=P["D"], L=L, size=[TW, TH], parts={}, towers=None)
    for part in ("crown", "deep"):
        quads = [q for q in shaft.build(aspect, part) if q["n"][2] > -0.5]
        solid = [q for q in quads if q["kind"] not in (LIT, STRIP)]; glow = [q for q in quads if q["kind"] in (LIT, STRIP)]
        dens, rects = shaft.pack([q["dim"] for q in solid], TW, TH)
        rows = b""
        # Drawn in this order: what stands out furthest first, since it hides the most; then the walls themselves; then what
        # is too small to see from far above; beams last, because some rings leave them out.
        hx, hy = (P["W"] + shaft.GAP) / 2, (P["H"] + shaft.GAP) / 2
        def order(i):
            q = solid[i]; cx, cy = (q["o"][a] + q["u"][a] / 2 + q["v"][a] / 2 for a in (0, 1)); a = q["dim"][0] * q["dim"][1]
            group = 3 if q["kind"] == BEAM else 1 if q["kind"] == shaft.BACK else 2 if a < SMALL[aspect] else 0
            return group, -min(hx - abs(cx), hy - abs(cy))
        seq = sorted(range(len(solid)), key=order); large = sum(order(i)[0] < 2 for i in seq)
        solid, rects = [solid[i] for i in seq], [rects[i] for i in seq]
        for i, q in enumerate(solid + glow):
            au, lu = axis(q["u"]); av, lv = axis(q["v"]); an, _ = axis(q["n"])
            r = rects[i] if i < len(solid) else (0, 0, 0, 0)
            rows += struct.pack("<8h4H", *[round(c * U) for c in q["o"]], round(lu * U), round(lv * U), au | av << 3 | an << 6, q["kind"], q["grid"][0] | q["grid"][1] << 8, *r)
        open(os.path.join(dest, f"{aspect}-{part}.bin"), "wb").write(rows)
        scale = {}
        for name in ("sky", "deep", "lamps"):
            a = np.load(os.path.join(here, SRC, f"{aspect}-{part}-walls-{name}.npy"))
            # take the last of the grain out, chart by chart, so light never bleeds from one face to another
            for (x, y, w, h) in rects:
                c = a[y:y + h, x:x + w]
                if min(w, h) > 3: a[y:y + h, x:x + w] = gaussian_filter(c, (0.55 if name == "sky" and part == "crown" else 1.1), mode="nearest")
                e = a[y:y + h, x:x + w]; a[max(0, y - 1), x:x + w] = e[0]; a[min(TH - 1, y + h), x:x + w] = e[-1]; a[y:y + h, max(0, x - 1)] = e[:, 0]; a[y:y + h, min(TW - 1, x + w)] = e[:, -1]
            s = float(np.percentile(a[a > 0], 99.6)) if (a > 0).any() else 1.0
            if s < 0.01:  # nothing of this light gets here: say so, and ship no picture of it
                scale[name] = 0
                if os.path.exists(gone := os.path.join(dest, f"{aspect}-{part}-{name}.webp")): os.remove(gone)
                continue
            g = np.clip(a / s, 0, 1) ** 0.5
            picture((g * 255 + 0.5).astype(np.uint8), f"{aspect}-{part}-{name}", dict(sky=52, deep=46, lamps=42)[name])
            scale[name] = round(s, 4)
        info["parts"][part] = dict(solid=len(solid), large=large, beams=sum(q["kind"] == BEAM for q in solid), glow=len(glow), scale=scale)
    meta = json.load(open(os.path.join(here, SRC, f"{aspect}-crown.json")))
    rgb = []; ts = []
    for name in ("sky", "deep", "lamps"):
        a = np.load(os.path.join(here, SRC, f"{aspect}-crown-towers-{name}.npy")); a = gaussian_filter(a, (2.2, 0.8)); s = float(np.percentile(a[a > 0], 99.6)); ts.append(round(s, 4))
        rgb.append((np.clip(a / s, 0, 1) ** 0.5 * 255 + 0.5).astype(np.uint8))
    picture(np.vstack(rgb), f"{aspect}-towers", 52)
    info["towers"] = dict(scale=ts, top=-0.55, glyphs=[dict(mint=g["digit"], pts=[[c for p in k["pts"] for c in p] for k in g["contours"]], u=[k["u"] for k in g["contours"]], cap=[c for v in g["verts"] for c in v], tri=[i for t in g["tris"] for i in t]) for g in meta["letters"]])
    json.dump(info, open(os.path.join(dest, f"{aspect}.json"), "w"), separators=(",", ":"))
    fs = sorted(f for f in os.listdir(dest) if f.startswith(aspect))
    print(aspect, sum(os.path.getsize(os.path.join(dest, f)) for f in fs) // 1024, "KB;", ", ".join(f"{f} {os.path.getsize(os.path.join(dest, f)) // 1024}" for f in fs), "| bins gz", sum(len(zlib.compress(open(os.path.join(dest, f), "rb").read(), 9)) for f in fs if f.endswith((".bin", ".json"))) // 1024)
