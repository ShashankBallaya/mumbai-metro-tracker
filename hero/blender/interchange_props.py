"""Furniture for the close-up walk of the 3D interchange views: real sizes in metres, every edge rounded.

  blender -b --factory-startup -P hero/blender/interchange_props.py -- <out.glb> [preview.png]

  prop_bench  a steel beam bench with three shaped, punched seats
  prop_bins   two litter bins with swing lids on one steel frame
  prop_plant  a concrete planter with a leafy plant
"""
import math
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(12)


def mat(name, color, rough, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    m.use_backface_culling = False
    return m


STEEL, DARK, HOLE = mat("p_steel", (0.5, 0.52, 0.54), 0.34, 0.9), mat("p_dark", (0.03, 0.032, 0.036), 0.5), mat("p_hole", (0.012, 0.012, 0.014), 0.8)
BLUE, GREEN, POT, SOIL = mat("p_blue", (0.02, 0.11, 0.3), 0.42), mat("p_green", (0.02, 0.17, 0.06), 0.42), mat("p_pot", (0.3, 0.29, 0.27), 0.88), mat("p_soil", (0.03, 0.02, 0.013), 1.0)
LEAF = [mat(f"leaf{i}", c, 0.42) for i, c in enumerate([(0.035, 0.11, 0.022), (0.055, 0.15, 0.03), (0.085, 0.19, 0.045), (0.025, 0.08, 0.025)])]


def add(bm, m, smooth=True, bevel=0.0, segs=2):
    me = bpy.data.meshes.new("t")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new("t", me)
    bpy.context.collection.objects.link(o)
    if bevel:
        k = o.modifiers.new("b", "BEVEL")
        k.width, k.segments, k.limit_method, k.harden_normals = bevel, segs, "ANGLE", True
    for p in me.polygons:
        p.use_smooth = smooth
    return o


def block(size, loc, m, bevel=0.006, rot=None, taper=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        s = taper if v.co.z < 0 else 1
        v.co = Vector((v.co.x * size[0] * s, v.co.y * size[1] * s, v.co.z * size[2]))
    bm.transform(Matrix.Translation(loc) @ (rot or Matrix.Identity(4)))
    return add(bm, m, True, bevel, 3)


def rod(a, b, r, m, n=14):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return add(bm, m, True, r * 0.2, 1)


def sheet(path, width, x, m, thick=0.004):
    """A bent steel sheet: a path in (y, z), as wide as the seat."""
    bm = bmesh.new()
    n = 8
    rows = [[bm.verts.new((x + width * (k / n - 0.5), y, z + 0.012 * (2 * k / n - 1) ** 4)) for k in range(n + 1)] for y, z in path]
    for a, b in zip(rows, rows[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    o = add(bm, m)
    k = o.modifiers.new("s", "SOLIDIFY")
    k.thickness = thick
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        for k in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=k.name)
    bpy.ops.object.join()
    bpy.context.object.name = bpy.context.object.data.name = name


# ---------------------------------------------------------------- the bench: 1.86 m, seats 0.45 m high
d = [block((1.8, 0.07, 0.05), (0, 0.02, 0.36), DARK, 0.008)]
path = [(-0.235, 0.418), (-0.228, 0.436), (-0.2, 0.446), (-0.1, 0.438), (0.02, 0.428), (0.12, 0.426), (0.175, 0.436), (0.205, 0.47), (0.225, 0.54), (0.252, 0.66), (0.278, 0.78), (0.292, 0.835), (0.302, 0.845)]
for i in (-1, 0, 1):
    x = i * 0.6
    d.append(sheet(path, 0.54, x, STEEL))
    # The rows of punched holes in the seat and the back.
    bm = bmesh.new()
    for r in range(8):
        for c in range(13):
            for y0, z0, tilt in ((-0.15 + r * 0.034, 0, 0), (0, 0.53 + r * 0.034, 1)):
                px = x + (c - 6) * 0.034 + (0.017 if r % 2 else 0)
                if abs(px - x) > 0.225:
                    continue
                if tilt:
                    y = 0.2215 + (z0 - 0.53) * 0.228
                    M = Matrix.Translation((px, y - 0.0035, z0)) @ Matrix.Rotation(math.radians(77), 4, "X")
                else:
                    z = 0.4455 - (y0 + 0.2) * 0.072 if y0 < 0.1 else 0.43
                    M = Matrix.Translation((px, y0, z)) @ Matrix.Rotation(math.radians(-4), 4, "X")
                bmesh.ops.create_circle(bm, cap_ends=True, segments=8, radius=0.0065, matrix=M)
    d.append(add(bm, HOLE, False))
    d.append(block((0.05, 0.3, 0.02), (x, 0.02, 0.4), DARK, 0.004))
for x in (-0.9, -0.3, 0.3, 0.9):  # arm rests
    pts = [(x, -0.2, 0.44), (x, -0.215, 0.6), (x, -0.19, 0.635), (x, 0.17, 0.655), (x, 0.235, 0.64)]
    d += [rod(a, b, 0.012, STEEL, 10) for a, b in zip(pts, pts[1:])]
for x in (-0.66, 0.66):
    d += [block((0.06, 0.06, 0.33), (x, 0.02, 0.185), STEEL, 0.008), block((0.07, 0.52, 0.03), (x, 0.02, 0.022), STEEL, 0.01)]
    d += [rod((x, y, 0), (x, y, 0.012), 0.026, DARK) for y in (-0.2, 0.24)]
join(d, "prop_bench")

# ---------------------------------------------------------------- the bins: 0.86 m high
d = [rod((x, 0, 0), (x, 0, 1.0), 0.02, STEEL) for x in (-0.5, 0, 0.5)] + [rod((-0.5, 0, 0.985), (0.5, 0, 0.985), 0.02, STEEL)] + [rod((x, 0, 0), (x, 0, 0.012), 0.06, STEEL, 20) for x in (-0.5, 0, 0.5)]
for x, c in ((-0.25, BLUE), (0.25, GREEN)):
    d.append(block((0.4, 0.34, 0.56), (x, 0, 0.46), c, 0.035, taper=0.86))
    d.append(block((0.425, 0.365, 0.05), (x, 0, 0.755), c, 0.018))
    bm = bmesh.new()  # the round lid with its swing flap
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.18, radius2=0.18, depth=0.4, matrix=Matrix.Translation((x, 0, 0.77)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.772), plane_no=(0, 0, 1), clear_inner=True)
    d.append(add(bm, c, True, 0.012, 2))
    d.append(block((0.3, 0.012, 0.13), (x, -0.142, 0.875), DARK, 0.004, Matrix.Rotation(math.radians(-42), 4, "X")))
    d.append(block((0.2, 0.004, 0.2), (x, -0.166, 0.5), STEEL, 0.001, Matrix.Rotation(math.radians(-4.5), 4, "X")))
join(d, "prop_bins")

# ---------------------------------------------------------------- the planter: 0.9 x 0.5 m, plant up to 1.5 m
d = [block((0.9, 0.5, 0.46), (0, 0, 0.25), POT, 0.018, taper=0.9), block((0.94, 0.54, 0.05), (0, 0, 0.475), POT, 0.012), block((0.84, 0.44, 0.01), (0, 0, 0.503), SOIL, 0.0)]


def leaf(root, az, up, length, width, droop, m):
    bm = bmesh.new()
    n, rows, p, a = 7, [], Vector(root), up
    side = Vector((-math.sin(az), math.cos(az), 0))
    for i in range(n + 1):
        t = i / n
        w = width * math.sin(math.pi * min(1, 0.08 + t * 0.92)) ** 0.8 * (1 - 0.25 * t)
        fwd = Vector((math.cos(az) * math.cos(a), math.sin(az) * math.cos(a), math.sin(a)))
        lift = fwd.cross(side) * -1
        rows.append([bm.verts.new(p + side * w * s + lift * abs(s) * w * 0.35 + Vector((0, 0, 0.12 * w * math.sin(t * 19 + s * 2)))) for s in (-1, -0.5, 0, 0.5, 1)])
        p = p + fwd * length / n
        a -= droop / n
    for u, v in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((u[k], u[k + 1], v[k + 1], v[k]))
    return add(bm, m)


for s in range(15):
    a, r = random.random() * math.tau, math.sqrt(random.random())
    foot = Vector((math.cos(a) * r * 0.33, math.sin(a) * r * 0.15, 0.5))
    h, lean = random.uniform(0.3, 0.72), random.uniform(0.05, 0.22)
    tip = foot + Vector((math.cos(a) * lean, math.sin(a) * lean, h))
    d.append(rod(foot, tip, 0.006, LEAF[3], 6))
    for k in range(9):
        t = 0.3 + 0.7 * k / 8
        az = a + k * 2.4 + random.uniform(-0.3, 0.3)
        d.append(leaf(foot.lerp(tip, t), az, random.uniform(0.35, 0.95) if t < 0.95 else 1.2, random.uniform(0.2, 0.34), random.uniform(0.035, 0.058), random.uniform(0.9, 1.7), random.choice(LEAF[:3] + [LEAF[1]])))
join(d, "prop_plant")

print("PROPS", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects})
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", export_texcoords=False, export_apply=True, export_yup=True)
if len(args) > 1:
    for i, n in enumerate(("prop_bench", "prop_bins", "prop_plant")):
        bpy.data.objects[n].location = ((i - 1) * 1.7, 0, 0)
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(mat("floor", (0.18, 0.18, 0.18), 0.5))
    s = bpy.context.scene
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.66, 0.72, 1)
    bpy.ops.object.light_add(type="AREA", location=(-1, -3, 4), rotation=(0.6, 0, -0.2))
    bpy.context.object.data.energy, bpy.context.object.data.size = 200, 3
    bpy.ops.object.camera_add(location=(0.3, -5.2, 1.9), rotation=(math.radians(76), 0, math.radians(3)))
    s.camera, s.camera.data.lens = bpy.context.object, 38
    s.render.engine, s.cycles.samples, s.cycles.use_denoising = "CYCLES", 32, True
    s.render.resolution_x, s.render.resolution_y, s.view_settings.view_transform = 1500, 620, "AgX"
    s.render.filepath = args[1]
    bpy.ops.render.render(write_still=True)
