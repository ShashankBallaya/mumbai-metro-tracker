"""Station parts for the 3D interchange views: real sizes in metres, exported as one small .glb.

  blender -b -P hero/blender/interchange_kit.py -- <out.glb> [preview.png]

Objects (x = along, z = up, origin at the foot or the platform floor):
  esc_body   30 degree escalator, 7 m rise over 13 m, two glass sides, without the steps
  esc_step   one step; the scene repeats it and moves it
  stairs     granite steps, 7 m rise over 13 m, steel rails and glass
  rail       1 m of glass railing
  psd_door   one door bay of a chest-high platform screen door, 4 m wide, 1.8 m opening
  psd_leaf   one sliding leaf, 0.92 m
  psd_fill   1 m of fixed glass between two bays
Drawn after MMRDA's video of Dahisar (E), 6 April 2026. The look is from the video; the sizes are usual ones.
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import tube  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
RISE, RUN, SL = 7.0, 13.0, math.tan(math.radians(30))
A = (RUN - RISE / SL) / 2  # where the slope starts


def mat(name, color, rough, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m


STEEL = mat("steel", (0.55, 0.56, 0.58), 0.32, 0.85)
DARK = mat("dark", (0.035, 0.038, 0.045), 0.45, 0.3)
RUBBER = mat("rubber", (0.012, 0.012, 0.014), 0.55)
TREAD = mat("tread", (0.17, 0.175, 0.185), 0.4, 0.7)
GLASS = mat("glass", (0.55, 0.68, 0.7), 0.08, 0.0, 0.24)
YELLOW = mat("yellow", (0.92, 0.56, 0.02), 0.5)
GRANITE = mat("granite", (0.36, 0.34, 0.32), 0.65)
GREEN = mat("lamp", (0.1, 0.8, 0.3), 0.4)


def box(size, loc, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return o


def prism(pts, y0, y1, m):
    """A closed outline in the x-z plane, pushed from y0 to y1."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for x, z in pts]
    b = [bm.verts.new((x, y1, z)) for x, z in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    n = len(pts)
    for i in range(n):
        bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    me = bpy.data.meshes.new("prism")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("prism", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(m)
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


def line(z, e0=0.0, e1=0.0):
    """The step line, lifted by z: foot landing, slope, top landing. Bends are rounded."""
    out = [(-e0, z)]
    for cx, cz, s in ((A, 0, 1), (RUN - A, RISE, -1)):
        for k in range(-3, 4):
            t = k / 3 * 0.9
            slope = max(0, t) * SL if s > 0 else min(0, t) * SL
            ease = (0.9 - abs(t)) ** 2 / 3.6 * SL * s
            out.append((cx + t, cz + slope + ease + z))
    return out + [(RUN + e1, RISE + z)]


# ---------------------------------------------------------------- escalator
E = 1.25  # how far the sides run past the foot and the top
parts = []
for s in (-1, 1):
    y = s * 0.62
    lo, hi = line(0.16, E, E), line(0.92, E - 0.1, E - 0.1)
    # Skirt beside the steps, the steel deck on it, the outer cladding.
    parts.append(prism([(-E, 0)] + line(0.16, E, E) + [(RUN + E, RISE)] + line(-0.25)[::-1][:-1], s * 0.52, s * 0.55, STEEL))
    parts.append(prism(line(0.21, E, E) + line(0.14, E, E)[::-1], s * 0.5, s * 0.8, STEEL))
    parts.append(prism([(-E, 0)] + line(0.15, E, E) + [(RUN + E, RISE), (RUN, RISE - 0.75)] + [(A + 1.35, 0)], s * 0.76, s * 0.8, DARK))
    # Glass with round ends, and the black handrail that goes round them.
    r = 0.36
    def arc(cx, cz, a0, a1, rad, n=9):
        return [(cx + rad * math.cos(a0 + (a1 - a0) * i / n), cz + rad * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    top = arc(-E + 0.1, 0.56, -math.pi / 2, -3 * math.pi / 2, r) + line(0.92, 0, 0)[1:-1] + arc(RUN + E - 0.1, RISE + 0.56, math.pi / 2, -math.pi / 2, r)
    parts.append(prism(top + line(0.2, 0, 0)[::-1][1:-1], y - 0.006, y + 0.006, GLASS))
    parts.append(tube([(x, y, z + (0.02 if i > 9 else 0)) for i, (x, z) in enumerate(top)], 0.042, RUBBER, verts=8))
    parts.append(prism([(-0.4, 0.02), (0.1, 0.02), (0.1, 0.06), (-0.4, 0.06)], s * 0.505, s * 0.519, GREEN))
parts.append(prism([(A + 0.4, 0)] + [(RUN, RISE - 0.35), (RUN, RISE - 0.8), (A + 1.45, 0)], -0.76, 0.76, DARK))
for x0, x1, z in ((-E, -0.25, 0), (RUN + 0.25, RUN + E, RISE)):
    parts.append(box((x1 - x0, 1.02, 0.03), ((x0 + x1) / 2, 0, z + 0.02), STEEL))
    parts.append(box((0.12, 1.02, 0.035), (x1 if z == 0 else x0, 0, z + 0.025), YELLOW))
join(parts, "esc_body")

step = [box((0.4, 1.0, 0.02), (0, 0, -0.02), DARK), box((0.02, 1.0, 0.24), (-0.19, 0, -0.13), DARK)]
N = 17
for i in range(N):
    yy = -0.5 + (i + 0.5) / N
    step.append(box((0.4, 0.028, 0.022), (0, yy, -0.002), TREAD))
    step.append(box((0.018, 0.028, 0.23), (-0.205, yy, -0.125), TREAD))
for s in (-1, 1):
    step.append(box((0.4, 0.045, 0.026), (0, s * 0.475, 0), YELLOW))
step.append(box((0.035, 1.0, 0.026), (-0.185, 0, 0), YELLOW))
join(step, "esc_step")


# ---------------------------------------------------------------- stairs and railing
def railing(p0, p1, y, posts):
    (x0, z0), (x1, z1) = p0, p1
    o = []
    for h, r, m in ((1.02, 0.03, STEEL), (0.62, 0.02, STEEL)):
        o.append(tube([(x0, y, z0 + h), (x1, y, z1 + h)], r, m, verts=8))
    for i in range(posts + 1):
        t = i / posts
        x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
        o.append(tube([(x, y, z), (x, y, z + 1.02)], 0.026, STEEL, verts=6))
    o.append(prism([(x0, z0 + 0.12), (x1, z1 + 0.12), (x1, z1 + 0.56), (x0, z0 + 0.56)], y - 0.006, y + 0.006, GLASS))
    return o


n = 42
st = []
for i in range(n):
    x, z = RUN * (i + 0.5) / n, RISE * (i + 1) / n
    st.append(box((RUN / n + 0.02, 1.6, 0.17), (x, 0, z - 0.085), GRANITE))
    st.append(box((0.04, 1.6, 0.012), (x - RUN / n / 2 + 0.03, 0, z + 0.004), DARK))
st.append(prism([(0.1, 0), (RUN, RISE - 0.16), (RUN, RISE - 0.55), (0.95, 0)], -0.78, 0.78, GRANITE))
for s in (-1, 1):
    st += railing((0, 0.05), (RUN, RISE), s * 0.82, 8)
join(st, "stairs")
join(railing((0, 0), (1, 0), 0, 1), "rail")


# ---------------------------------------------------------------- platform screen doors
H = 1.5
d = []
for q in (-1, 1):
    # The housing beside the opening: the leaf slides into it.
    d.append(box((0.24, 0.24, H), (q * 1.04, 0, H / 2), DARK))
    d.append(box((0.03, 0.25, H - 0.2), (q * 0.915, 0, H / 2), YELLOW))
    d.append(box((0.84, 0.16, 0.34), (q * 1.58, 0, 0.17), STEEL))
    d.append(box((0.84, 0.16, 0.09), (q * 1.58, 0, H - 0.045), DARK))
    d.append(box((0.84, 0.014, H - 0.43), (q * 1.58, 0, H / 2 + 0.125), GLASS))
    d.append(box((0.06, 0.18, H), (q * 1.97, 0, H / 2), STEEL))
    for y in (-0.125, 0.125):
        d.append(box((0.05, 0.012, 0.2), (q * 1.04, y, H - 0.2), GREEN))
d.append(box((1.84, 0.2, 0.02), (0, 0, 0.01), STEEL))
join(d, "psd_door")
join([
    box((0.92, 0.05, 0.22), (0, 0, 0.13), STEEL), box((0.92, 0.05, 0.08), (0, 0, H - 0.08), DARK),
    box((0.05, 0.05, H - 0.08), (-0.435, 0, H / 2), STEEL), box((0.05, 0.05, H - 0.08), (0.435, 0, H / 2), STEEL),
    box((0.82, 0.012, H - 0.36), (0, 0, H / 2 + 0.06), GLASS), box((0.2, 0.02, 0.2), (0, 0, 0.98), YELLOW),
], "psd_leaf")
join([
    box((1, 0.14, 0.3), (0.5, 0, 0.15), STEEL), box((1, 0.1, 0.07), (0.5, 0, H - 0.035), STEEL),
    box((1, 0.012, H - 0.37), (0.5, 0, H / 2 + 0.115), GLASS),
], "psd_fill")

tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects}
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", export_texcoords=False, export_apply=True, export_yup=True)
print("KIT", os.path.getsize(args[0]) // 1024, "KB", tris)
