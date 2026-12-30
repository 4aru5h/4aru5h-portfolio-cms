"""Traces the light in the shaft once, so a phone only has to look it up. The site itself never runs this.

  blender -b --factory-startup --python bake.py -- tall crown 384     (also: tall deep, wide crown, wide deep; 2 to 6 minutes each)
  python export.py ../../src/fall/baked out                           (needs numpy, scipy, pillow)

shaft.py decides where every block stands; change it and all four have to be baked again. outline.json is the name's outline.
"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, shaft
from shaft import BLOCK, DOORS, LIT, STRIP, BEAM, BACK, L, SPEC, GAP
a = sys.argv[sys.argv.index("--") + 1:]
aspect, part, spp = a[0], a[1], int(a[2])
P = SPEC[aspect]; W, H, D = P["W"], P["H"], P["D"]; TW, TH = P["size"]
sc = reset(); sc.cycles.use_denoising = False; sc.cycles.samples = spp
sc.cycles.diffuse_bounces = 5; sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 6
t0 = time.time()
quads = shaft.build(aspect, part)
see = [q for q in quads if q["n"][2] > -0.5 and q["kind"] not in (LIT, STRIP)]
dens, rects = shaft.pack([q["dim"] for q in see], TW, TH)

def bakeable(name, w, h):
    img = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True)
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.5, 0.5, 0.5, 1); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0
    t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img; m.node_tree.nodes.active = t
    return img, m
def quadmesh(name, qs, mats, uv=None):
    n = len(qs); V = np.empty((n * 4, 3))
    for i, q in enumerate(qs):
        o, u, v = np.array(q["o"]), np.array(q["u"]), np.array(q["v"])
        V[i * 4:i * 4 + 4] = o, o + u, o + u + v, o + v
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], [(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3) if np.dot(np.cross(q["u"], q["v"]), q["n"]) > 0 else (i * 4, i * 4 + 3, i * 4 + 2, i * 4 + 1) for i, q in enumerate(qs)]); me.update()
    for m in mats: me.materials.append(m)
    if len(mats) > 1: me.polygons.foreach_set("material_index", [1 if q["kind"] in (LIT, STRIP) else 0 for q in qs])
    if uv is not None:
        lay = me.uv_layers.new(name="uv"); lay.data.foreach_set("uv", uv[[l.vertex_index for l in me.loops]].ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob
img, bm = bakeable("light", TW, TH)
uv = np.empty((len(see) * 4, 2))
for i, (x, y, w, h) in enumerate(rects):
    x0, x1, y0, y1 = (x + 0.5) / TW, (x + w - 0.5) / TW, (y + 0.5) / TH, (y + h - 0.5) / TH
    uv[i * 4:i * 4 + 4] = (x0, y0), (x1, y0), (x1, y1), (x0, y1)
grey = material("grey", (0.5, 0.5, 0.5), 1, spec=0); lamp = material("lamp", (1, 1, 1), emit=0)
target = quadmesh("target", see, [bm], uv)
rest = quadmesh("rest", [q for q in quads if not (q["n"][2] > -0.5 and q["kind"] not in (LIT, STRIP))], [grey, lamp])
others = shaft.build(aspect, "deep")
for off in ((-L, -2 * L) if part == "crown" else (L, -L)):
    o = quadmesh("copy", others, [grey, lamp]); o.location.z = off

meta = dict(density=dens, letters=[])
timg = None
if part == "crown":
    top = -0.55; k = (D - top) / D; vy = P["vpy"] * H
    name_y = (P["namey"] * H - vy) * k + vy
    G = glyphs(W * P["name"] * k)
    LW, LH = 1024, 256
    total = 0; charts = []
    for digit, cs in G:
        for c in cs:
            per = [0.0]
            for p, q in zip(c, c[1:] + c[:1]): per.append(per[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
            charts.append(per); total += per[-1]
    px = (LW - 4 * len(charts)) / total
    timg, tm = bakeable("towers", LW, LH)
    V, F, UV, x, ci = [], [], [], 2.0, 0
    long = L + top
    low = material("low", (0.5, 0.5, 0.5), 1, spec=0)
    for digit, cs in G:
        g = dict(digit=digit, contours=[], tris=[])
        cu = bpy.data.curves.new("g", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.resolution_u = 1
        for c in cs:
            per = charts[ci]; ci += 1
            sp = cu.splines.new("POLY"); sp.points.add(len(c) - 1); sp.use_cyclic_u = True
            for p, (px_, py_) in zip(sp.points, c): p.co = (px_, py_ + name_y, top, 1)
            g["contours"].append(dict(pts=[[round(px_, 4), round(py_ + name_y, 4)] for px_, py_ in c], u=[round((x + d * px) / LW, 5) for d in per]))
            m = len(c)
            ccw = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(c, c[1:] + c[:1])) > 0
            out = ccw != (c is not cs[0])
            for i in range(m):
                (ax, ay), (bx, by) = c[i], c[(i + 1) % m]
                s = len(V)
                V += [(ax, ay + name_y, top), (bx, by + name_y, top), (bx, by + name_y, -L), (ax, ay + name_y, -L)]
                F.append((s + 3, s + 2, s + 1, s) if out else (s, s + 1, s + 2, s + 3))
                u0, u1 = (x + per[i] * px) / LW, (x + per[i + 1] * px) / LW
                UV += [(u0, 1 - 0.5 / LH), (u1, 1 - 0.5 / LH), (u1, 0.5 / LH), (u0, 0.5 / LH)]
            lowv = [(q[0], q[1] + name_y, z) for q in c for z in (-L, -46)]
            mesh("low", lowv, [(i * 2, ((i + 1) % m) * 2, ((i + 1) % m) * 2 + 1, i * 2 + 1) for i in range(m)], low)
            x += per[-1] * px + 4
        cu.materials.append(material("cap", (0.7, 0.7, 0.7), 1, spec=0))
        ob = bpy.data.objects.new("cap", cu); bpy.context.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); me.calc_loop_triangles()
        g["verts"] = [[round(v.co.x, 4), round(v.co.y, 4)] for v in me.vertices]; g["tris"] = [list(t.vertices) for t in me.loop_triangles]
        meta["letters"].append(g)
    me = bpy.data.meshes.new("towers"); me.from_pydata(V, [], F); me.update(); me.materials.append(tm)
    lay = me.uv_layers.new(name="uv"); lay.data.foreach_set("uv", np.array(UV)[[l.vertex_index for l in me.loops]].ravel())
    towers = bpy.data.objects.new("towers", me); bpy.context.collection.objects.link(towers)

# ---- lights, one group at a time
nt = sc.world.node_tree; bg = nt.nodes["Background"]; bg.inputs[0].default_value = (1, 1, 1, 1)
tc, sep, mr = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeMapRange")
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], mr.inputs["Value"]); nt.links.new(mr.outputs[0], bg.inputs[1])
def axial(lo, hi, power): mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value, mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = lo, hi, 0, power
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); bpy.context.collection.objects.link(sun)
sun.data.angle = 0.02; sun.rotation_euler = Vector(P["sun"]).to_track_quat("-Z", "Y").to_euler()
floor = None
if part == "crown":
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -3 * L), scale=(W + 1, H + 1, 1)); floor = bpy.context.object
    fm = material("deep", (1, 1, 1), emit=0); floor.data.materials.append(fm)
def group(name):
    sun.data.energy = 0; axial(0, 1, 0); lamp.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0
    if floor: fm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0
    if name == "sky":
        if part == "crown": sun.data.energy = 3.2; axial(-0.02, 0.4, 0.5)
        else: axial(0.93, 0.985, 60)
    elif name == "deep":
        if part == "crown": fm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 30
        else: axial(-0.93, -0.985, 60)
    else: lamp.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 10
def bake(ob, image, tag, name):
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=2, margin_type="EXTEND", use_clear=True)
    buf = np.empty(image.size[0] * image.size[1] * 4, np.float32); image.pixels.foreach_get(buf)
    np.save(os.path.join(os.path.dirname(__file__), "out", f"{aspect}-{part}-{tag}-{name}.npy"), buf.reshape(image.size[1], image.size[0], 4)[..., 0])
os.makedirs(os.path.join(os.path.dirname(__file__), "out"), exist_ok=True)
for name in ("sky", "deep", "lamps"):
    group(name); t1 = time.time(); bake(target, img, "walls", name)
    if part == "crown": bake(towers, timg, "towers", name)
    print("BAKED", aspect, part, name, round(time.time() - t1, 1), "s", flush=True)
json.dump(meta, open(os.path.join(os.path.dirname(__file__), "out", f"{aspect}-{part}.json"), "w"))
print("TOTAL", round(time.time() - t0, 1), "density", round(dens, 1))
