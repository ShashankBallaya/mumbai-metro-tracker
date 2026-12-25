"""The ride page's train as a light 3D model for the interchange views.

It runs the train part of ride_rake.py itself (car, cab, door leaf) with plain materials and simpler shapes,
so there is one design of the train and not two.

  blender -b --factory-startup -P hero/blender/interchange_train.py -- <out.glb>

Objects (x along the track, z = 0 at the rail head): car_mid, car_head, cab_front (has the picture
coordinates for front_col.png), leaf (one door leaf, centred on x and y).
"""
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
cache = {}


def mat(name, color, rough=0.4, metal=0.0, alpha=1.0, glow=0.0):
    if name in cache or color is None:
        return cache[name]
    m = cache[name] = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if glow:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = glow
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m


dark = mat("dark", (0.02, 0.021, 0.024), 0.55)
g = {
    "math": math, "bpy": bpy, "bmesh": bmesh, "LAYER": "head", "DAY": True, "kit": kit,
    "blue": mat("blue", (0.012, 0.035, 0.26), 0.25), "yellow": mat("livery", (0.82, 0.82, 0.82), 0.3),
    "silver": mat("silver", (0.62, 0.64, 0.67), 0.3, 0.8), "black": dark, "rubber": dark, "under": dark, "wheel": dark,
    "roofm": mat("roof", (0.36, 0.365, 0.37), 0.5), "steel": mat("trim", (0.4, 0.4, 0.42), 0.4, 0.4),
    "lining": mat("lining", (0.72, 0.73, 0.72), 0.6), "floorm": mat("lining", None), "pane": mat("pane", (0.1, 0.14, 0.18), 0.08, 0.0, 0.5),
    "tube_in": mat("lit", (1.0, 0.86, 0.66), 0.5, glow=1.0), "emissive": lambda *a: mat("lit", None),
}


def box(size, loc, m, bevel=0.0, rot=(0, 0, 0), segs=2):
    if max(size) < 0.12 and m is dark or (min(size) <= 0.03 and size[0] < 0.06 and size[2] < 0.5):
        return  # louvres and small parts that nobody sees at this size
    sx, sy, sz = (s / 2 for s in size)
    v = [(loc[0] + a * sx, loc[1] + b * sy, loc[2] + c * sz) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    me = bpy.data.meshes.new("b")
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    o = bpy.data.objects.new("b", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(m)
    return o


def cyl(r, depth, loc, m, axis="Z", verts=32, r2=None, bevel=0.0, rot_extra=None):
    if r < 0.02:
        return box((depth if axis == "X" else 0.03, 0.03, depth if axis == "Z" else 0.03), loc, m)
    rot = {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=20 if r > 0.3 else 6)
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(m)
    return o


def tube(pts, r, m, verts=10):
    if len(pts) == 3 and pts[0][0] == pts[1][0]:
        return  # the thin roof ribs
    for a, b in zip(pts, pts[1:]):
        o = kit.tube([a, b], r, m)
        d = o.modifiers.new("d", "DECIMATE")
        d.ratio = 0.4


kit.ring = lambda *a, **k: None
kit.tube = kit.tube
g.update(box=box, cyl=cyl, tube=tube)
src = open(os.path.join(HERE, "ride_rake.py"), encoding="utf8").read()
src = src[src.index("L, W = 21.6"):src.index("def to_mask()")]
for a, b in (("range(25)", "range(13)"), ("* i / 24", "* i / 12"), ("for k in range(4): fine", "for k in range(2): fine"), ("* k / 4", "* k / 2"), ("i / 14), 0.0) for i in range(1, 14)", "i / 5), 0.0) for i in range(1, 5)")):
    assert a in src, a
    src = src.replace(a, b)
exec(compile(src, "ride_rake.py", "exec"), g)
front = mat("front", (1, 1, 1), 0.25)
g["front_material"] = lambda: front


def join(name, keep=()):
    objs = [o for o in bpy.data.objects if o.type == "MESH" and o.name not in keep]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


g["car"](False)
join("car_mid")
g["car"](True)
g["nose"]()
n = next(o for o in bpy.data.objects if o.name.startswith("nose"))
uv = n.data.uv_layers.new(name="front")
for l in n.data.loops:
    v = n.data.vertices[l.vertex_index].co
    uv.data[l.index].uv = (v.y / 3.2 + 0.5, (v.z - 0.5) / 3.6)
bpy.ops.object.select_all(action="DESELECT")
n.select_set(True)
bpy.context.view_layer.objects.active = n
bpy.ops.mesh.separate(type="MATERIAL")
for o in list(bpy.context.selected_objects):
    if o.data.materials[0].name == "front":
        o.name = o.data.name = "cab_front"
    else:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
join("car_head", ("car_mid", "cab_front"))
g["leaf"](0, 0)
join("leaf", ("car_mid", "cab_front", "car_head"))
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects}
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("TRAIN", os.path.getsize(out) // 1024, "KB", tris)
