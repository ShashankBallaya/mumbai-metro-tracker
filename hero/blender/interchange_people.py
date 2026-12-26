"""Passengers for the 3D interchange views: made from cross-sections in metres, exported as one small .glb.

  blender -b --factory-startup -P hero/blender/interchange_people.py -- <out.glb> [preview.png]

One mesh for each kind of passenger, facing +x, feet at z = 0. No textures. The scene moves the limbs in the shader:
  COLOR_0  the plain colour of the part
  UV u     limb: 0 body, 0.2 left leg, 0.4 right leg, 0.6 left arm, 0.8 right arm, 1.0 skirt
  UV v     dye: 0 fixed, 0.25 top, 0.5 bottom, 0.75 skin, 1 bag (the scene gives each passenger its own colours)
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
DETAIL = float(os.environ.get("DETAIL", "1"))  # more triangles for each part, for a camera that comes close
SKIN, HAIR, SHOE, WHITE, DARK = (0.42, 0.23, 0.13), (0.018, 0.013, 0.012), (0.05, 0.045, 0.045), (0.82, 0.8, 0.76), (0.03, 0.032, 0.04)
DYE = {"fixed": 0.0, "top": 0.25, "bottom": 0.5, "skin": 0.75, "bag": 1.0}


def loft(rings, seg=18):
    """Rings of (centre, radius a, radius b), joined to a closed skin. Each ring stands across the path."""
    bm = bmesh.new()
    c = [Vector(r[0]) for r in rings]
    loops = []
    for i, (p, ra, rb) in enumerate(rings):
        t = (c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized()
        side = Vector((0, 1, 0)) if abs(t.y) < 0.8 else Vector((0, 0, 1))
        a = side.cross(t).normalized()
        b = t.cross(a)
        loops.append([bm.verts.new(c[i] + a * ra * math.cos(k * math.tau / seg) + b * rb * math.sin(k * math.tau / seg)) for k in range(seg)])
    for u, v in zip(loops, loops[1:]):
        for k in range(seg):
            bm.faces.new((u[k], u[(k + 1) % seg], v[(k + 1) % seg], v[k]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ball(c, r):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))
    return bm


def block(c, s, turn=0.0, tilt=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y") @ Matrix.Diagonal((*s, 1)))
    return bm


def folds(co, no, dye):
    """How far cloth lies off the smooth shape: long soft folds that hang, and short ones where a limb bends."""
    x, y, z = co
    hang = noise.noise(Vector((x * 11, y * 11, z * 2.6 + (3 if y > 0 else 9))))
    ridge = 1 - 2 * abs(noise.noise(Vector((x * 8 + z * 5, y * 8 - z * 4, z * 15))))
    if dye == "bottom":
        near = max(math.exp(-((z - 0.49) / 0.09) ** 2), 1.2 * math.exp(-((z - 0.1) / 0.075) ** 2), 0.9 * math.exp(-((z - 0.86) / 0.08) ** 2))
        return 0.0035 * hang + 0.0085 * near * ridge
    arm = abs(y) > 0.2
    near = math.exp(-((z - 1.13) / 0.08) ** 2) if arm else max(math.exp(-((z - 1.0) / 0.09) ** 2), 0.8 * math.exp(-((z - 1.32) / 0.07) ** 2) * min(1, abs(y) / 0.12))
    return 0.0045 * hang + 0.0075 * near * ridge


class Person:
    def __init__(self, name):
        self.name, self.bits = name, []

    def add(self, parts, colour, dye="fixed", limb=0.0, tris=300, voxel=0.011, melt=True, cut=None, smooth=6):
        tris *= DETAIL
        me = bpy.data.meshes.new("t")
        whole = bmesh.new()
        for p in parts:
            m = bpy.data.meshes.new("p")
            p.to_mesh(m)
            whole.from_mesh(m)
            p.free()
        whole.to_mesh(me)
        o = bpy.data.objects.new("t", me)
        bpy.context.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        if melt:
            for kind, kw in (("REMESH", dict(mode="VOXEL", voxel_size=voxel)), ("SMOOTH", dict(iterations=smooth, factor=0.5))):
                k = o.modifiers.new("m", kind)
                for a, b in kw.items():
                    setattr(k, a, b)
        dg = bpy.context.evaluated_depsgraph_get()
        out = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        if cut:
            bm = bmesh.new()
            bm.from_mesh(out)
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if cut(v.co)], context="VERTS")
            bm.to_mesh(out)
        o.modifiers.clear()
        o.data = out
        n = sum(len(p.vertices) - 2 for p in out.polygons)
        if melt and n > tris:
            k = o.modifiers.new("d", "DECIMATE")
            k.ratio = tris / n
            out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            o.modifiers.clear()
            o.data = out
        if DETAIL > 1 and dye in ("top", "bottom"):
            for v, d in [(v, folds(v.co, v.normal, dye)) for v in out.vertices]:
                v.co += v.normal * (max(0.0, d) + (0.002 if dye == "top" else 0))  # outward only, so nothing below shows through
            out.update()
        for p in out.polygons:
            p.use_smooth = melt
        col = out.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
        for uv in list(out.uv_layers):
            out.uv_layers.remove(uv)
        uv = out.uv_layers.new(name="UVMap")
        for l in out.loops:
            v = out.vertices[l.vertex_index].co
            col.data[l.index].color = (*colour, 1)
            uv.data[l.index].uv = (limb(v) if callable(limb) else limb, 1 - DYE[dye])
        self.bits.append(o)
        return self

    def done(self, scale=1.0):
        bpy.ops.object.select_all(action="DESELECT")
        for o in self.bits:
            o.select_set(True)
        bpy.context.view_layer.objects.active = self.bits[0]
        bpy.ops.object.join()
        o = bpy.context.object
        o.name = o.data.name = self.name
        o.data.transform(Matrix.Scale(scale, 4))
        o.data.materials.clear()
        o.data.materials.append(MAT)
        return o


MAT = bpy.data.materials.new("people")
MAT.use_nodes = True
_b = MAT.node_tree.nodes["Principled BSDF"]
_c = MAT.node_tree.nodes.new("ShaderNodeVertexColor")
_c.layer_name = "Color"
MAT.node_tree.links.new(_c.outputs["Color"], _b.inputs["Base Color"])
_b.inputs["Roughness"].default_value = 0.8

LEG = lambda v: 0.2 if v.y > 0 else 0.4


def head(p, hair="short", grey=False, slim=1.0):
    y = 0.95 if slim < 1 else 1
    face = loft([((0.045, 0, 1.468), 0.022, 0.02), ((0.035, 0, 1.482), 0.05, 0.036), ((0.022, 0, 1.51), 0.075, 0.053 * y), ((0.01, 0, 1.55), 0.09, 0.066 * y), ((0.0, 0, 1.6), 0.097, 0.073),
                 ((-0.004, 0, 1.64), 0.096, 0.073), ((-0.008, 0, 1.675), 0.08, 0.062), ((-0.01, 0, 1.695), 0.05, 0.04), ((-0.01, 0, 1.702), 0.015, 0.012)])
    bits = [face, loft([((-0.022, 0, 1.38), 0.06, 0.066 * slim), ((-0.012, 0, 1.44), 0.052, 0.054 * slim), ((-0.002, 0, 1.52), 0.052, 0.052 * slim)]),
            loft([((0.094, 0, 1.6), 0.008, 0.007), ((0.106, 0, 1.572), 0.012, 0.012), ((0.112, 0, 1.556), 0.013, 0.016), ((0.098, 0, 1.546), 0.01, 0.014)]),
            ball((0.092, 0, 1.522), (0.012, 0.022, 0.008))]
    bits += [ball((0.0, s * 0.075, 1.575), (0.018, 0.01, 0.03)) for s in (1, -1)]
    p.add(bits, SKIN, "skin", tris=620, voxel=0.006, smooth=4)
    p.add([ball((0.0885, s * 0.029, 1.588), (0.006, 0.013, 0.006)) for s in (1, -1)] + [ball((0.0935, s * 0.03, 1.608), (0.005, 0.02, 0.0045)) for s in (1, -1)], HAIR, tris=60, melt=True, voxel=0.0035, smooth=1)
    c = (0.35, 0.34, 0.33) if grey else HAIR
    back = 1.52 if hair == "short" else 1.46
    shell = [((-0.022, 0, back), 0.074, 0.058), ((-0.02, 0, 1.56), 0.094, 0.077), ((-0.014, 0, 1.62), 0.105, 0.084), ((-0.012, 0, 1.67), 0.097, 0.078), ((-0.012, 0, 1.705), 0.062, 0.052), ((-0.012, 0, 1.716), 0.02, 0.02)]
    p.add([loft(shell)], c, tris=260, voxel=0.008, smooth=4, cut=lambda v: v.x > 0.035 + max(0, v.z - 1.645) * 1.6 and v.z < 1.672 or v.x > -0.005 and v.z < 1.6)
    if hair == "bun":
        p.add([ball((-0.12, 0, 1.55), (0.045, 0.05, 0.048))], c, tris=90)
    if hair == "long":
        p.add([loft([((-0.075, 0, 1.6), 0.04, 0.07), ((-0.1, 0, 1.48), 0.035, 0.085), ((-0.125, 0, 1.34), 0.03, 0.085), ((-0.13, 0, 1.22), 0.018, 0.06)])], c, tris=160)
    if hair == "tail":
        p.add([loft([((-0.1, 0, 1.64), 0.022, 0.024), ((-0.15, 0, 1.6), 0.03, 0.032), ((-0.155, 0, 1.48), 0.026, 0.032), ((-0.135, 0, 1.36), 0.01, 0.014)])], c, tris=110)
    return p


def arm(p, side, sleeve="half", pose="down", dye="top", colour=(0.3, 0.36, 0.45), swing=False):
    """Shoulder at (0, 0.185, 1.385), elbow at 1.12. A held pose does not swing."""
    s = side
    limb = 0.0 if pose != "down" and not swing else (0.6 if s > 0 else 0.8)
    sh, el = (-0.012, s * 0.178, 1.385), (-0.02, s * 0.232, 1.12)
    wr = {"down": (0.045, s * 0.236, 0.885), "phone": (0.21, s * 0.12, 1.2), "paper": (0.26, s * 0.15, 1.17), "strap": (0.1, s * 0.13, 1.28), "wand": (0.21, s * 0.2, 1.1)}[pose]
    hd = {"down": (0.066, s * 0.232, 0.81), "phone": (0.27, s * 0.07, 1.245), "paper": (0.33, s * 0.16, 1.2), "strap": (0.115, s * 0.1, 1.335), "wand": (0.285, s * 0.19, 1.12)}[pose]
    mid = tuple((a + b) / 2 for a, b in zip(el, wr))
    fore = [loft([(el, 0.036, 0.036), (mid, 0.034, 0.033), (wr, 0.024, 0.021)], 12), loft([(wr, 0.022, 0.02), (tuple(a + (b - a) * 0.5 for a, b in zip(wr, hd)), 0.036, 0.018), (hd, 0.03, 0.017), (tuple(a + (b - a) * 1.45 for a, b in zip(wr, hd)), 0.014, 0.012)], 12)]
    fore.append(ball((wr[0] + 0.03, wr[1] - s * 0.012, wr[2] - (0.045 if pose == "down" else -0.03)), (0.014, 0.012, 0.026)))
    full = sleeve == "full"
    p.add(([] if full else [loft([((-0.018, s * 0.222, 1.2), 0.036, 0.036), (el, 0.037, 0.037)], 12)]) + fore, SKIN, "skin", limb, 210, 0.008, smooth=3)
    up = [ball((-0.012, s * 0.158, 1.374), (0.054, 0.046, 0.044)), loft([((-0.012, s * 0.14, 1.392), 0.046, 0.034), ((-0.012, s * 0.176, 1.365), 0.053, 0.044), ((-0.016, s * 0.206, 1.27), 0.049, 0.043), ((-0.018, s * 0.224, 1.17), 0.052, 0.046)], 14)]
    if full:
        up.append(loft([((-0.016, s * 0.215, 1.25), 0.05, 0.046), (el, 0.046, 0.044), (mid, 0.041, 0.039), (wr, 0.033, 0.03)], 12))
    p.add(up, colour, dye, limb, 260 if full else 170, 0.01, smooth=4)


def shirt(p, colour=(0.3, 0.36, 0.45), dye="top", hem=0.87, slim=1.0, belly=0.0, flare=1.0):
    w = slim
    r = [((0.0, 0, hem), 0.118 * flare, 0.176 * flare), ((0.0, 0, 0.95), 0.116, 0.17), ((0.004 + belly / 2, 0, 1.05), 0.105 + belly, 0.152 * w + belly / 2), ((0.004 + belly / 3, 0, 1.15), 0.11 + belly / 1.5, 0.158 * w),
         ((0.004, 0, 1.26), 0.12, 0.175 * w), ((-0.004, 0, 1.33), 0.114, 0.188 * w), ((-0.01, 0, 1.385), 0.094, 0.18 * w), ((-0.012, 0, 1.415), 0.074, 0.138 * w), ((-0.014, 0, 1.44), 0.066, 0.09), ((-0.01, 0, 1.462), 0.056, 0.06)]
    if hem < 0.8:
        r[1:1] = [((0, 0, 0.78), 0.125 * (1 + flare) / 2, 0.18 * (1 + flare) / 2)]
    p.add([loft(r, 24)], colour, dye, 0.0, 460, 0.012, smooth=5)


def legs(p, colour=(0.06, 0.07, 0.1), dye="bottom", loose=1.0, foot=SHOE):
    parts = [loft([((0, 0, 0.8), 0.1, 0.13), ((0, 0, 0.88), 0.112, 0.168), ((0, 0, 0.98), 0.105, 0.158)], 20)]
    for s in (1, -1):
        parts.append(loft([((0.0, s * 0.08, 0.9), 0.095, 0.082), ((0.004, s * 0.088, 0.76), 0.09, 0.08), ((0.01, s * 0.09, 0.6), 0.074 * loose, 0.066 * loose), ((0.008, s * 0.09, 0.47), 0.06 * loose, 0.056 * loose),
                           ((-0.012, s * 0.092, 0.32), 0.06 * loose, 0.054 * loose), ((-0.018, s * 0.094, 0.16), 0.05 * loose, 0.047 * loose), ((-0.014, s * 0.095, 0.075), 0.052 * loose, 0.046 * loose)], 16))
    p.add(parts, colour, dye, LEG, 640, 0.012, smooth=4)
    p.add([loft([((-0.075, s * 0.096, 0.045), 0.03, 0.028), ((-0.05, s * 0.096, 0.05), 0.048, 0.036), ((0.02, s * 0.097, 0.05), 0.046, 0.038), ((0.09, s * 0.1, 0.036), 0.032, 0.043), ((0.15, s * 0.101, 0.027), 0.024, 0.036), ((0.172, s * 0.1, 0.024), 0.014, 0.02)], 14) for s in (1, -1)], foot, "fixed", LEG, 200, 0.009, smooth=3)


# ---------- the passengers ----------
def commuter():
    p = head(Person("commuter"))
    shirt(p)
    legs(p)
    arm(p, 1)
    arm(p, -1)
    p.add([loft([((-0.19, 0, 0.98), 0.06, 0.12), ((-0.2, 0, 1.05), 0.085, 0.14), ((-0.2, 0, 1.25), 0.085, 0.14), ((-0.18, 0, 1.38), 0.055, 0.11)], 16), ball((-0.27, 0, 1.12), (0.045, 0.1, 0.1))], (0.05, 0.06, 0.09), "bag", tris=260, voxel=0.014)
    p.add([loft([((-0.12, s * 0.1, 1.4), 0.012, 0.024), ((-0.02, s * 0.105, 1.446), 0.012, 0.024), ((0.085, s * 0.11, 1.36), 0.012, 0.024), ((0.128, s * 0.115, 1.24), 0.012, 0.022), ((0.07, s * 0.165, 1.1), 0.012, 0.02), ((-0.1, s * 0.15, 1.04), 0.012, 0.02)], 8) for s in (1, -1)], (0.05, 0.06, 0.09), "bag", tris=170, voxel=0.009, smooth=1)
    return p.done()


def office():
    p = head(Person("office"), grey=True)
    shirt(p, WHITE, belly=0.02)
    legs(p)
    arm(p, 1, "full", colour=WHITE)
    arm(p, -1, "full", "phone", colour=WHITE)
    p.add([block((0.3, -0.06, 1.28), (0.012, 0.075, 0.15), 0, -0.45)], DARK, melt=False)
    p.add([loft([((-0.03, -0.11, 1.45), 0.008, 0.02), ((0.105, -0.01, 1.31), 0.008, 0.02), ((0.12, 0.1, 1.16), 0.008, 0.02), ((0.07, 0.19, 0.99), 0.008, 0.02), ((0.0, 0.225, 0.9), 0.008, 0.02)], 8), block((-0.01, 0.25, 0.8), (0.3, 0.08, 0.22))], (0.09, 0.05, 0.03), tris=170, voxel=0.011, smooth=1)
    return p.done(1.02)


def student():
    p = head(Person("student"), "tail", slim=0.85)
    shirt(p, slim=0.92, hem=0.9)
    legs(p, loose=0.94, foot=WHITE)
    arm(p, 1, "full")
    arm(p, -1, "full", "strap")
    ring = [((0.0 + 0.0 * k, math.cos(k * math.pi / 10) * 0.092, 1.58 + math.sin(k * math.pi / 10) * 0.145), 0.01, 0.012) for k in range(11)]
    p.add([loft(ring, 8)] + [ball((0.0, s * 0.09, 1.575), (0.036, 0.02, 0.042)) for s in (1, -1)], (0.75, 0.2, 0.05), tris=170, voxel=0.008, smooth=1)
    p.add([loft([((-0.18, 0, 1.0), 0.05, 0.1), ((-0.19, 0, 1.1), 0.075, 0.125), ((-0.185, 0, 1.28), 0.07, 0.12), ((-0.17, 0, 1.36), 0.04, 0.08)], 16)], (0.42, 0.3, 0.08), "bag", tris=150, voxel=0.014)
    return p.done(0.95)


def kurta():
    p = head(Person("kurta"), "long", slim=0.85)
    legs(p, (0.7, 0.66, 0.58), "fixed", 0.9, (0.3, 0.16, 0.07))
    shirt(p, hem=0.56, slim=0.9, flare=1.2)
    arm(p, 1)
    arm(p, -1)
    # The dupatta: across the chest, both ends down the back.
    p.add([loft([((-0.15, s * 0.125, 0.92), 0.008, 0.045), ((-0.142, s * 0.12, 1.2), 0.01, 0.05), ((-0.09, s * 0.115, 1.415), 0.014, 0.05), ((0.02, s * 0.105, 1.44), 0.014, 0.046), ((0.115, s * 0.07, 1.33), 0.014, 0.05), ((0.142, 0, 1.27), 0.014, 0.055)], 10) for s in (1, -1)], (0.8, 0.62, 0.2), tris=260, voxel=0.01, smooth=3)
    p.add([loft([((0.02, 0.2, 1.42), 0.008, 0.012), ((0.03, 0.262, 1.2), 0.008, 0.012), ((0.02, 0.28, 0.96), 0.008, 0.012)], 8), block((0.02, 0.3, 0.84), (0.26, 0.09, 0.24))], (0.32, 0.12, 0.08), "bag", tris=130, voxel=0.013, smooth=2)
    return p.done(0.94)


def saree():
    p = head(Person("saree"), "bun", slim=0.88)
    legs(p, SKIN, "skin", 0.8, (0.2, 0.1, 0.05))
    p.add([loft([((0, 0, 0.05), 0.17, 0.2), ((0, 0, 0.25), 0.15, 0.185), ((0.0, 0, 0.55), 0.135, 0.178), ((0, 0, 0.8), 0.14, 0.186), ((0.004, 0, 0.95), 0.125, 0.172), ((0.004, 0, 1.06), 0.108, 0.148)], 24)] + [loft([((0.15, y, 0.05), 0.022, 0.02), ((0.13, y * 0.8, 0.5), 0.014, 0.016), ((0.115, y * 0.5, 1.0), 0.01, 0.012)], 8) for y in (-0.06, -0.02, 0.02, 0.06)], (0.45, 0.06, 0.16), "top", 1.0, 640, 0.013, smooth=4)
    p.add([loft([((0, 0, 0.022), 0.178, 0.208), ((0, 0, 0.085), 0.172, 0.203)], 24)], (0.72, 0.5, 0.12), limb=1.0, melt=False)
    shirt(p, (0.5, 0.36, 0.1), "fixed", hem=0.99, slim=0.9, flare=0.86)
    arm(p, 1, colour=(0.5, 0.36, 0.1), dye="fixed")
    arm(p, -1, colour=(0.5, 0.36, 0.1), dye="fixed")
    # The pallu: from the right hip, over the left shoulder, down the back.
    p.add([loft([((0.06, -0.16, 1.0), 0.02, 0.05), ((0.125, -0.06, 1.13), 0.016, 0.085), ((0.135, 0.05, 1.27), 0.016, 0.09), ((0.06, 0.13, 1.42), 0.018, 0.07), ((-0.06, 0.135, 1.425), 0.018, 0.075), ((-0.135, 0.12, 1.28), 0.014, 0.09), ((-0.15, 0.11, 1.0), 0.012, 0.1), ((-0.165, 0.1, 0.68), 0.01, 0.11)], 14)], (0.45, 0.06, 0.16), "top", tris=360, voxel=0.011, smooth=3)
    return p.done(0.92)


def child():
    p = head(Person("child"))
    shirt(p, (0.8, 0.55, 0.08), "fixed")
    legs(p, (0.05, 0.1, 0.25), "fixed", foot=WHITE)
    arm(p, 1, colour=(0.8, 0.55, 0.08), dye="fixed")
    arm(p, -1, colour=(0.8, 0.55, 0.08), dye="fixed")
    o = p.done(0.68)
    for v in o.data.vertices:  # a child has a larger head
        if v.co.z > 1.0:
            v.co = Vector((0, 0, 1.0)) + (v.co - Vector((0, 0, 1.0))) * 1.22
    return o


def reader():
    p = head(Person("reader"), grey=True)
    shirt(p, hem=0.84, belly=0.03)
    legs(p, loose=1.08)
    arm(p, 1, pose="paper")
    arm(p, -1, pose="paper")
    for s in (1, -1):
        p.add([block((0.385, s * 0.125, 1.22), (0.006, 0.26, 0.38), s * 0.3, -0.25)], (0.83, 0.79, 0.69), melt=False)
        # Ink on the back page: a headline, a picture, columns.
        for z, h, w in ((1.355, 0.04, 0.2), (1.265, 0.08, 0.2), (1.19, 0.01, 0.2), (1.165, 0.01, 0.2), (1.14, 0.01, 0.2), (1.115, 0.01, 0.2)):
            p.add([block((0.39 + (1.22 - z) * -0.255 + 0.0, s * 0.125, z), (0.006, w, h), s * 0.3, -0.25)], (0.1, 0.1, 0.12) if h != 0.08 else (0.75, 0.2, 0.03), melt=False)
    return p.done(0.99)


def dabbawala():
    p = head(Person("dabbawala"))
    shirt(p, WHITE, "fixed", hem=0.68, flare=1.12)
    legs(p, (0.72, 0.7, 0.66), "fixed", 1.1, (0.2, 0.1, 0.05))
    arm(p, 1, colour=WHITE, dye="fixed")
    arm(p, -1, colour=WHITE, dye="fixed")
    p.add([loft([((-0.012, 0, 1.655), 0.106, 0.087), ((-0.012, 0, 1.72), 0.098, 0.074), ((-0.012, 0, 1.745), 0.085, 0.045)], 18)], (0.9, 0.89, 0.86), tris=120, voxel=0.009, smooth=2)
    for s in (1, -1):  # a stack of tiffin boxes in each hand
        p.add([loft([((0.075, s * 0.25, z), 0.075, 0.075), ((0.075, s * 0.25, z + 0.068), 0.075, 0.075)], 14) for z in (0.42, 0.495, 0.57)] + [block((0.075, s * 0.25, 0.7), (0.012, 0.012, 0.16)), block((0.075, s * 0.25, 0.79), (0.13, 0.014, 0.014))], (0.62, 0.63, 0.64), limb=0.6 if s > 0 else 0.8, melt=False)
    return p.done(0.98)


def guard():
    """Checks bags and passengers at the way in. The right arm holds the metal detector, and the scene moves it."""
    khaki = (0.33, 0.24, 0.12)
    p = head(Person("guard"))
    shirt(p, khaki, "fixed", hem=0.93)
    legs(p, khaki, "fixed", foot=DARK)
    arm(p, 1, colour=khaki, dye="fixed")
    arm(p, -1, pose="wand", colour=khaki, dye="fixed", swing=True)
    p.add([loft([((0, 0, 0.93), 0.122, 0.178), ((0, 0, 0.975), 0.121, 0.175)], 24)], (0.09, 0.035, 0.015), tris=120, voxel=0.012, smooth=1)
    p.add([block((0.122, 0, 0.952), (0.012, 0.05, 0.045))], (0.6, 0.42, 0.1), melt=False)
    p.add([block((-0.012, s * 0.15, 1.442), (0.05, 0.1, 0.012)) for s in (1, -1)] + [block((0.118, 0.07, 1.3), (0.012, 0.075, 0.018))], DARK, melt=False)
    p.add([loft([((-0.012, 0, 1.645), 0.108, 0.088), ((-0.012, 0, 1.672), 0.11, 0.089), ((-0.012, -0.012, 1.7), 0.122, 0.106), ((-0.016, -0.02, 1.728), 0.1, 0.09), ((-0.016, -0.02, 1.738), 0.03, 0.03)], 20)], (0.02, 0.03, 0.075), tris=300, voxel=0.009, smooth=2)
    p.add([loft([((0.27, -0.19, 1.12), 0.017, 0.017), ((0.36, -0.188, 1.13), 0.017, 0.017), ((0.39, -0.187, 1.133), 0.034, 0.012), ((0.66, -0.18, 1.16), 0.034, 0.012), ((0.68, -0.18, 1.162), 0.02, 0.008)], 10)], DARK, "fixed", 0.8, tris=130, voxel=0.007, smooth=1)
    return p.done(1.03)


def helmet():
    """For the reader's figure at a link that is not built yet."""
    p = Person("helmet")
    p.add([loft([((-0.01, 0, 1.655), 0.135, 0.108), ((-0.01, 0, 1.672), 0.118, 0.095), ((-0.01, 0, 1.72), 0.108, 0.088), ((-0.01, 0, 1.76), 0.07, 0.056), ((-0.01, 0, 1.772), 0.02, 0.018)], 20), loft([((-0.11, 0, 1.7), 0.012, 0.014), ((-0.01, 0, 1.775), 0.012, 0.014), ((0.09, 0, 1.7), 0.012, 0.014)], 8)], (0.9, 0.6, 0.02), tris=420, voxel=0.009, smooth=2)
    return p.done()


def cat():
    p = Person("cat")
    body = [loft([((-0.1, 0, 0.06), 0.06, 0.07), ((-0.07, 0, 0.13), 0.09, 0.085), ((0.0, 0, 0.22), 0.07, 0.066), ((0.045, 0, 0.3), 0.045, 0.045)], 14), ball((0.075, 0, 0.355), (0.058, 0.05, 0.046)), ball((0.125, 0, 0.342), (0.022, 0.022, 0.016))]
    body += [loft([((0.05, s * 0.035, 0.24), 0.026, 0.024), ((0.07, s * 0.035, 0.1), 0.018, 0.018), ((0.085, s * 0.035, 0.02), 0.024, 0.02)], 10) for s in (1, -1)]
    body += [loft([((0.055, s * 0.033, 0.385), 0.018, 0.02), ((0.05, s * 0.04, 0.432), 0.004, 0.004)], 8) for s in (1, -1)]
    body.append(loft([((-0.14, 0, 0.04), 0.02, 0.02), ((-0.17, 0.09, 0.025), 0.018, 0.018), ((-0.08, 0.16, 0.022), 0.017, 0.017), ((0.04, 0.13, 0.02), 0.012, 0.012)], 10))
    p.add(body, (0.62, 0.27, 0.07), tris=900, voxel=0.007, smooth=3)
    p.add([ball((0.121, s * 0.024, 0.367), (0.008, 0.009, 0.009)) for s in (1, -1)], DARK, tris=60, voxel=0.003, smooth=1)
    return p.done()


made = [f() for f in (commuter, office, student, kurta, saree, child, reader, dabbawala, cat, helmet, guard)]
for o in made:
    print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="MATERIAL", export_animations=False)
if len(args) > 1:
    for i, o in enumerate(made):
        o.location = (0, i * 0.85 - 3.4, 0)
        o.rotation_euler.z = 0.45 if i % 2 else -0.35
    s = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=40)
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    bpy.ops.object.light_add(type="SUN", rotation=(0.6, 0.5, 0))
    bpy.context.object.data.energy = 3
    bpy.ops.object.camera_add(location=(9, 0, 1.7), rotation=(math.radians(85.5), 0, math.radians(90)))
    s.camera = bpy.context.object
    s.camera.data.lens = 42
    s.render.engine = "BLENDER_EEVEE_NEXT"
    s.render.resolution_x, s.render.resolution_y = 1800, 640
    s.render.filepath = args[1]
    bpy.ops.render.render(write_still=True)
