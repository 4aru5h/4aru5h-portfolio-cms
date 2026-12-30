"""Shared pieces: the name as geometry, materials, Cycles setup. World: x right, y up, z towards the viewer, 1 unit = 100 css px."""
import bpy, math
from mathutils import Vector

BOX = (31, -720, 2995, 732)

def glyphs(width):
    """[(is_mint, [outer, hole...])] in world units, centred, y up."""
    import json, os
    k = width / BOX[2]
    return [(g["mint"], [[((x - BOX[0] - BOX[2] / 2) * k, -(y - BOX[1] - BOX[3] / 2) * k) for x, y in c] for c in g["rings"]]) for g in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "outline.json")))]

def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob

def material(name, color, rough=0.6, emit=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = spec
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m

def lin(h):
    h = h.lstrip("#"); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "OPTIX"; p.refresh_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPTIX"
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 4
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
    return sc
