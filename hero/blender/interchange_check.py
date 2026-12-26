"""The way in at a station, for the 3D interchange views: bag scanner, metal detector, ticket gate. Metres, one small .glb.

  blender -b --factory-startup -P hero/blender/interchange_check.py -- <out.glb> [preview.png]

Objects (x = the way a passenger walks, z = up, origin on the floor):
  scanner   belt from x = 0 to 3.9, with the X-ray tunnel from 0.9 to 2.6
  frame     walk-through metal detector, 0.76 m clear
  desk      the screen of the person who reads the X-ray picture
  gate      one ticket gate cabinet, 1.7 m long, centred
  flap      one red fan of a gate, on the +y side; the scene slides it
  bag       a backpack that lies on the belt; the scene colours it
The gates follow news photos of Line 3 (steel cabinets, red fans, green arrow). Sizes are usual ones, not measured.
"""
import math
import os
import sys

import bmesh
import bpy

args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    for k, v in (("Base Color", (*color, 1)), ("Roughness", rough), ("Metallic", metal), ("Alpha", alpha)):
        b.inputs[k].default_value = v
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m


STEEL = mat("steel", (0.55, 0.56, 0.58), 0.3, 0.85)
SHELL = mat("shell", (0.6, 0.62, 0.63), 0.5)
DARK = mat("dark", (0.035, 0.038, 0.045), 0.45, 0.3)
RUBBER = mat("rubber", (0.012, 0.012, 0.014), 0.55)
BLUE = mat("panel", (0.05, 0.12, 0.24), 0.45)
YELLOW = mat("yellow", (0.92, 0.56, 0.02), 0.5)
LAMP = mat("lamp", (0.1, 0.8, 0.3), 0.4)
SCREEN = mat("screen", (0.2, 0.62, 0.8), 0.3)
RED = mat("flap", (0.78, 0.02, 0.03), 0.25, 0.0, 0.88)
BAG = mat("bag", (0.8, 0.8, 0.8), 0.8)


def box(size, loc, m, bevel=0.0, tilt=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, tilt, 0))
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        k = o.modifiers.new("b", "BEVEL")
        k.width, k.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(m)
    return o


def rod(a, length, r, m, axis="Y", verts=10):
    rot = {"Y": (math.pi / 2, 0, 0), "X": (0, math.pi / 2, 0), "Z": (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=a, rotation=rot)
    o = bpy.context.object
    o.data.materials.append(m)
    return o


def prism(pts, y0, y1, m, axis="y", bevel=0.0):
    """A closed outline in the x-z plane (or the y-z plane), pushed from y0 to y1."""
    bm = bmesh.new()
    at = (lambda u, z, d: (u, d, z)) if axis == "y" else (lambda u, z, d: (d, u, z))
    a, b = ([bm.verts.new(at(u, z, d)) for u, z in pts] for d in (y0, y1))
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[i], b[i], b[j], a[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("prism")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("prism", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(m)
    if bevel:
        bpy.context.view_layer.objects.active = o
        k = o.modifiers.new("b", "BEVEL")
        k.width, k.segments, k.limit_method = bevel, 2, "ANGLE"
        bpy.ops.object.modifier_apply(modifier="b")
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    return o


# ---------------------------------------------------------------- bag scanner: the belt is 0.66 m high
B = 0.66
p = [box((1.7, 0.96, 1.16), (1.75, 0, 0.86), SHELL, 0.05), box((1.6, 0.86, 0.2), (1.75, 0, 0.18), DARK)]
for s in (-1, 1):
    p.append(box((1.3, 0.015, 0.5), (1.75, s * 0.482, 0.62), BLUE, 0.004))
    p.append(box((0.34, 0.016, 0.06), (1.35, s * 0.484, 1.2), YELLOW))
    # The mouth of the tunnel, and the lead strips that hang in it.
    p.append(box((0.02, 0.72, 0.56), (1.75 + s * 0.855, 0, B + 0.28), RUBBER))
    for i in range(8):
        p.append(box((0.012, 0.082, 0.5), (1.75 + s * (0.872 + 0.006 * (i % 2)), -0.315 + i * 0.09, B + 0.29), DARK))
    p.append(box((0.03, 0.8, 0.045), (1.75 + s * 0.865, 0, B + 0.58), STEEL))
    p.append(box((0.03, 0.1, 0.05), (1.75 + s * 0.868, 0.37, 1.32), LAMP))
p.append(box((0.94, 0.62, 0.02), (0.44, 0, B - 0.012), RUBBER))
p.append(rod((0.0, 0, B - 0.045), 0.62, 0.045, RUBBER))
for i in range(11):
    p.append(rod((2.72 + i * 0.112, 0, B - 0.035), 0.62, 0.034, STEEL))
for x0, x1 in ((-0.03, 0.9), (2.6, 3.92)):
    for s in (-1, 1):
        p.append(box((x1 - x0, 0.045, 0.14), ((x0 + x1) / 2, s * 0.345, B - 0.03), STEEL, 0.01))
        x = x0 + 0.1 if x0 < 1 else x1 - 0.1
        p.append(box((0.055, 0.055, B - 0.1), (x, s * 0.345, (B - 0.1) / 2), STEEL))
        p.append(box((0.1, 0.1, 0.02), (x, s * 0.345, 0.01), DARK))
p.append(box((0.04, 0.72, 0.16), (3.93, 0, B + 0.03), STEEL, 0.01))
p.append(rod((2.35, 0.28, 1.5), 0.12, 0.045, LAMP, "Z"))
join(p, "scanner")

# ---------------------------------------------------------------- walk-through metal detector
p = []
for s in (-1, 1):
    p.append(box((0.52, 0.085, 2.12), (0, s * 0.425, 1.07), SHELL, 0.02))
    p.append(box((0.4, 0.09, 1.74), (0, s * 0.425, 1.06), BLUE, 0.01))
    p.append(box((0.6, 0.15, 0.04), (0, s * 0.425, 0.02), DARK, 0.01))
    for i in range(9):
        p.append(box((0.012, 0.03, 0.09), (0.262, s * 0.425, 0.32 + i * 0.19), LAMP))
p.append(box((0.52, 0.94, 0.3), (0, 0, 2.2), SHELL, 0.03))
for s in (-1, 1):
    p.append(box((0.012, 0.42, 0.13), (s * 0.262, 0, 2.2), RUBBER))
    p.append(box((0.014, 0.16, 0.05), (s * 0.264, -0.08, 2.2), LAMP))
join(p, "frame")

# ---------------------------------------------------------------- the X-ray reader's desk, screen towards +y
p = [box((0.95, 0.5, 0.04), (0, 0, 0.92), STEEL, 0.01), box((0.86, 0.4, 0.88), (0, 0, 0.45), BLUE, 0.02), box((0.06, 0.06, 0.2), (0, -0.08, 1.04), DARK)]
p += [box((0.66, 0.05, 0.4), (0, -0.08, 1.3), DARK, 0.015), box((0.6, 0.01, 0.34), (0, -0.05, 1.3), SCREEN), box((0.44, 0.16, 0.025), (0, 0.14, 0.955), DARK)]
p += [box((0.2, 0.008, 0.13), (-0.12, -0.043, 1.28), YELLOW), box((0.13, 0.008, 0.1), (0.14, -0.043, 1.33), LAMP)]
join(p, "desk")

# ---------------------------------------------------------------- ticket gate: 1.0 m from one cabinet to the next
W = 0.14
side = [(-0.85, 0.05), (0.85, 0.05), (0.85, 0.76), (0.6, 0.985), (-0.6, 0.985), (-0.85, 0.76)]
p = [prism(side, -W, W, STEEL, bevel=0.018), box((1.62, 0.25, 0.06), (0, 0, 0.03), DARK)]
p.append(box((1.0, 0.2, 0.012), (0, 0, 0.99), DARK, 0.004))
sl = math.atan2(0.225, 0.25)
for s in (-1, 1):
    # On the slope: the reader. On the end: the arrow that says which gate to take.
    p.append(box((0.26, 0.21, 0.02), (s * 0.732, 0, 0.88), DARK, 0.005, s * sl))
    p.append(box((0.15, 0.13, 0.012), (s * 0.737, 0, 0.893), SCREEN, 0.0, s * sl))
    p.append(box((0.008, 0.18, 0.18), (s * 0.853, 0, 0.6), RUBBER))
    p.append(prism([(-0.055, 0.63), (0.0, 0.55), (0.055, 0.63), (0.02, 0.63), (0.02, 0.665), (-0.02, 0.665), (-0.02, 0.63)], s * 0.855, s * 0.862, LAMP, "x"))
    p.append(box((1.3, 0.006, 0.012), (0, s * (W + 0.002), 0.74), DARK))
    p.append(box((0.06, 0.008, 0.62), (0, s * (W + 0.003), 0.62), RUBBER))
join(p, "gate")
arc = [(0.1 + 0.37 * math.cos(a), 0.62 + 0.4 * math.sin(a)) for a in [math.radians(-46 + i * 92 / 10) for i in range(11)]]
join([prism([(0.1, 0.55)] + arc + [(0.1, 0.69)], -0.012, 0.012, RED, "x")], "flap")

# ---------------------------------------------------------------- a backpack, lying flat, 0 at the belt
join([box((0.44, 0.3, 0.17), (0, 0, 0.09), BAG, 0.06), box((0.24, 0.24, 0.07), (-0.05, 0, 0.19), BAG, 0.03), box((0.012, 0.2, 0.02), (0.16, 0, 0.18), DARK)], "bag")

tris = {o.name: sum(len(q.vertices) - 2 for q in o.data.polygons) for o in bpy.data.objects}
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", export_texcoords=False, export_apply=True, export_yup=True)
print("CHECK", os.path.getsize(args[0]) // 1024, "KB", tris)
if len(args) > 1:
    o = bpy.data.objects
    o["frame"].location = (1.2, -1, 0)
    o["bag"].location = (0.3, 0, B)
    o["desk"].location = (1.7, 1.3, 0)
    o["gate"].location, o["flap"].location = (6.2, -1.5, 0), (6.2, -1.5, 0)
    g2 = o["gate"].copy(); g2.location = (6.2, -0.5, 0); bpy.context.collection.objects.link(g2)
    f2 = o["flap"].copy(); f2.location = (6.2, -0.5, 0); f2.rotation_euler.z = math.pi; bpy.context.collection.objects.link(f2)
    s = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=40)
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(0.7, -0.5, 0))
    bpy.context.object.data.energy = 2.5
    bpy.ops.object.empty_add(location=(3.2, -0.4, 0.8))
    aim = bpy.context.object
    bpy.ops.object.camera_add(location=(-2.6, -6.2, 3.1))
    s.camera = bpy.context.object
    k = s.camera.constraints.new("TRACK_TO")
    k.target = aim
    s.camera.data.lens = 36
    s.render.engine = "BLENDER_EEVEE_NEXT"
    s.render.resolution_x, s.render.resolution_y = 1500, 800
    s.render.filepath = args[1]
    bpy.ops.render.render(write_still=True)
