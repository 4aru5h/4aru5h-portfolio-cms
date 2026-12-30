"""The shaft as quads. Everything is a rectangle standing on one of four walls, so it can be unwrapped exactly and rebuilt in the browser."""
import random, math

BLOCK, DOORS, LIT, STRIP, BEAM, BACK = range(6)

def split(r, rng, out, least, depth=0):
    x, y, w, h = r
    if max(w, h) < least or (depth > 2 and rng.random() < 0.12): out.append(r); return
    if w > h * 1.2 or (h <= w * 1.2 and rng.random() < 0.5):
        t = rng.choice((0.25, 0.33, 0.5, 0.5, 0.66, 0.75)) * w
        split((x, y, t, h), rng, out, least, depth + 1); split((x + t, y, w - t, h), rng, out, least, depth + 1)
    else:
        t = rng.choice((0.25, 0.33, 0.5, 0.5, 0.66, 0.75)) * h
        split((x, y, w, t), rng, out, least, depth + 1); split((x, y + t, w, h - t), rng, out, least, depth + 1)

def doors_grid(w, h): return max(2, round(w / 0.19)), max(2, round(h / 0.3))

def wall_boxes(width, L, rng, storeys, least, k, first):
    """Boxes (x, y, w, h, z, kind) on a wall `width` across and L deep; y runs down the shaft, z is how far it stands out."""
    out = []
    spans = [(0.0, storeys[0][0])] if first else []
    for (a, t, z), nxt in zip(storeys, storeys[1:] + [(L + 0.6, 0, 0)]):
        spans.append((a + t, nxt[0]))
        out.append((0, a, width, t, z, BLOCK))
        if z > 0.2 and rng.random() < 0.75:   # a lamp under the ledge, in broken lengths
            x = 0.3
            while x < width - 0.5:
                w = min(rng.choice((0.7, 1.4, 2.4)), width - 0.3 - x)
                if rng.random() < 0.62: out.append((x, a + t + 0.05, w, 0.035, 0.05, STRIP))
                x += w + 0.25
    for a, b in spans:
        leaves, x = [], 0.0
        while x < width - 1e-6:
            w = min(width - x, rng.choice((0.8, 1.1, 1.3, 1.9, 2.6)) * k)
            if width - x - w < 0.6: w = width - x
            split((x, a, w, b - a), rng, leaves, least)
            x += w
        for x0, y0, w, h in leaves:
            z = rng.choice((0.0, 0.0, 0.04, 0.08, 0.14, 0.22, 0.34)) * k
            r = rng.random()
            if r < 0.09: z = rng.uniform(0.5, 0.86) * k
            elif r < 0.17: z = rng.uniform(0.34, 0.5) * k
            # nothing may stand in front of the name, which hangs just inside the hole
            if first and y0 < 1.7: z = min(z, 0.05)
            g = 0.014
            kind = DOORS if w > 0.42 and h > 0.5 and rng.random() < 0.5 else BLOCK
            W, H = w - 2 * g, h - 2 * g
            out.append((x0 + g, y0 + g, W, H, z, kind))
            if kind == DOORS:
                n, m = doors_grid(W, H)
                cw, ch = W / n, H / m
                busy = rng.choice((0.0, 0.03, 0.05, 0.12))
                for i in range(n):
                    for j in range(m):
                        if rng.random() < busy: out.append((x0 + g + (i + 0.2) * cw, y0 + g + (j + 0.17) * ch, cw * 0.6, ch * 0.66, z + 0.004, LIT))
            elif max(W, H) > 0.9 and rng.random() < 0.2:
                s = 0.035
                if W > H: out.append((x0 + w * 0.12, y0 + h / 2 - s / 2, w * 0.76, s, z + 0.004, STRIP))
                else: out.append((x0 + w / 2 - s / 2, y0 + h * 0.12, s, h * 0.76, z + 0.004, STRIP))
    return out

def ring(W, H, L, seed, storeys, beams=3, least=1.5, k=1.0, clear=0.0, first=False):
    """Quads: origin, edge u, edge v, normal, kind, grid, dim. z = 0 is the ring's top, -L its bottom. No beam in the first `clear` units."""
    rng = random.Random(seed)
    hx, hy = W / 2, H / 2
    walls = [
        (W, lambda x, y, z: (-hx + x, hy - z, -y), (0, -1, 0)),
        (W, lambda x, y, z: (hx - x, -hy + z, -y), (0, 1, 0)),
        (H, lambda x, y, z: (-hx + z, -hy + x, -y), (1, 0, 0)),
        (H, lambda x, y, z: (hx - z, hy - x, -y), (-1, 0, 0)),
    ]
    quads = []
    sub = lambda a, b: tuple(p - q for p, q in zip(a, b))
    neg = lambda v: tuple(-c for c in v)
    def add(o, u, v, n, kind, dim, grid=(1, 1)): quads.append(dict(o=o, u=u, v=v, n=n, kind=kind, grid=grid, dim=dim))
    for width, place, n in walls:
        b = -0.03
        add(place(0, 0, b), sub(place(width, 0, b), place(0, 0, b)), sub(place(0, L, b), place(0, 0, b)), n, BACK, (width, L))
        nx, ny = sub(place(1, 0, 0), place(0, 0, 0)), sub(place(0, 1, 0), place(0, 0, 0))
        for x, y, w, h, z, kind in wall_boxes(width, L, rng, storeys, least, k, first):
            a = place(x, y, z)
            add(a, sub(place(x + w, y, z), a), sub(place(x, y + h, z), a), n, kind, (w, h), doors_grid(w, h) if kind == DOORS else (1, 1))
            if kind in (LIT, STRIP) or z < 0.012: continue
            d = z - b
            add(place(x, y, b), sub(place(x + w, y, b), place(x, y, b)), sub(place(x, y, z), place(x, y, b)), neg(ny), BLOCK, (w, d))
            add(place(x, y + h, z), sub(place(x + w, y + h, z), place(x, y + h, z)), sub(place(x, y + h, b), place(x, y + h, z)), ny, BLOCK, (w, d))
            add(place(x, y, b), sub(place(x, y, z), place(x, y, b)), sub(place(x, y + h, b), place(x, y, b)), neg(nx), BLOCK, (d, h))
            add(place(x + w, y, z), sub(place(x + w, y, b), place(x + w, y, z)), sub(place(x + w, y + h, z), place(x + w, y, z)), nx, BLOCK, (d, h))
    for i in range(beams):
        z = -clear - (L - clear) * (i + 0.2 + 0.6 * rng.random()) / beams
        t, d = (0.08 + 0.16 * rng.random()) * k, (0.16 + 0.3 * rng.random()) * k
        across = rng.random() < (0.72 if H > W else 0.35)
        c = (rng.random() - 0.5) * (H if across else W) * 0.84
        if across: x0, y0, z0, x1, y1, z1 = -hx, c - t / 2, z - d, hx, c + t / 2, z
        else: x0, y0, z0, x1, y1, z1 = c - t / 2, -hy, z - d, c + t / 2, hy, z
        sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
        add((x0, y0, z1), (sx, 0, 0), (0, sy, 0), (0, 0, 1), BEAM, (sx, sy))
        add((x0, y1, z0), (sx, 0, 0), (0, -sy, 0), (0, 0, -1), BEAM, (sx, sy))
        if across:
            add((x0, y0, z0), (sx, 0, 0), (0, 0, sz), (0, -1, 0), BEAM, (sx, sz)); add((x1, y1, z0), (-sx, 0, 0), (0, 0, sz), (0, 1, 0), BEAM, (sx, sz))
        else:
            add((x0, y1, z0), (0, -sy, 0), (0, 0, sz), (-1, 0, 0), BEAM, (sy, sz)); add((x1, y0, z0), (0, sy, 0), (0, 0, sz), (1, 0, 0), BEAM, (sy, sz))
    return quads

L = 16.8
GAP = 0.25
SPEC = dict(
    tall=dict(W=3.9, H=8.44, D=5.6, vpy=-0.27, name=0.93, namey=0.2, k=0.8, least=1.15, beams=3, size=(2048, 1024), sun=(0.34, -0.7, -1)),
    wide=dict(W=14.4, H=9.0, D=8.6, vpy=-0.3, name=0.88, namey=0.13, k=1.15, least=1.9, beams=4, size=(2048, 2048), sun=(0.5, -0.55, -1)),
)
CROWN = [(2.3, 0.2, 0.24), (6.0, 0.3, 0.3), (9.6, 0.14, 0.18), (13.6, 0.26, 0.3)]
DEEP = [(0.6, 0.24, 0.3), (4.4, 0.12, 0.16), (7.2, 0.32, 0.34), (11.8, 0.16, 0.24), (14.6, 0.1, 0.14)]
def build(aspect, part):
    s = SPEC[aspect]
    st = [(a, t * s["k"], z * s["k"]) for a, t, z in (CROWN if part == "crown" else DEEP)]
    return ring(s["W"] + GAP, s["H"] + GAP, L, 41 if part == "crown" else 17, st, s["beams"] - (part == "crown"), s["least"], s["k"], 7.0 if part == "crown" else 0.0, part == "crown")

def pack(rects, W, H):
    """Shelf packing at the largest density that fits. rects: [(w, h)] in units. Returns density, [(x, y, w, h)] in texels."""
    def attempt(dens):
        px = [(max(2, math.ceil(w * dens) + 1), max(2, math.ceil(h * dens) + 1)) for w, h in rects]
        order = sorted(range(len(px)), key=lambda i: (-px[i][1], -px[i][0]))
        out = [None] * len(px); x = y = shelf = 0; pad = 2
        for i in order:
            w, h = px[i]
            if w + pad > W: return None
            if x + w + pad > W: x, y, shelf = 0, y + shelf, 0
            if shelf == 0: shelf = h + pad
            if y + h + pad > H: return None
            out[i] = (x + 1, y + 1, w, h); x += w + pad
        return out
    lo, hi = 1.0, 200.0
    for _ in range(22):
        mid = (lo + hi) / 2
        if attempt(mid): lo = mid
        else: hi = mid
    return lo, attempt(lo)
if __name__ == "__main__":
    for a in SPEC:
        for p in ("crown", "deep"):
            q = build(a, p)
            see = [r for r in q if r["n"][2] > -0.5]
            baked = [r["dim"] for r in see if r["kind"] not in (LIT, STRIP)]
            print(a, p, "quads", len(q), "seen", len(see), "baked", len(baked), "area", round(sum(w * h for w, h in baked)), "lit", sum(r["kind"] == LIT for r in q), "strips", sum(r["kind"] == STRIP for r in q), "density", round(pack(baked, *SPEC[a]["size"])[0], 1))
