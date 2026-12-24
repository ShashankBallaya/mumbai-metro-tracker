"""Sprites for the hub's "Ride the network" tour: a six-car rake, a station and a viaduct, at night.

The rake follows the BEML-built trains of Lines 2A, 2B and 7 (reference: our own Mankhurd photo,
mankhurd-2026-04-08-c). No logos. An orthographic camera means a sprite can slide along the track and
stay correct, so the page only moves pictures.

  blender -b --factory-startup -P hero/blender/ride_rake.py -- <layer> [samples] [day]
  layers: head mid doors (each also as :mask) station platform viaduct parapet mast city tunnel under psd people
          ferry jetty sea (the Water Metro stop: an electric catamaran after the Kochi Water Metro boats, no logos)
Raw frames go to hero/frames/ride/; hero/ride_sprites.py straightens and packs them.
"""
import json, math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import box, cyl, tube, paint, metal, emissive

args = sys.argv[sys.argv.index("--") + 1:]
LAYER, _, PASS = args[0].partition(":")     # head:mask renders where the line's colour goes
SAMPLES = int(args[1]) if len(args) > 1 else 96
DAY = "day" in args                         # the morning edition: the same things in sunlight
YAW, PITCH = math.radians(32), math.radians(8)
BAY = 12.0
PPM = 816 / (BAY * math.cos(YAW))
ART = os.path.join(kit.OUT, "ride")
OUT = os.path.join(ART, "day") if DAY else ART
os.makedirs(OUT, exist_ok=True)
S = kit.reset(64, 64, SAMPLES)
S.render.film_transparent = True
S.render.use_motion_blur = False
S.render.image_settings.color_mode = "RGBA"
S.view_settings.look = "AgX - Medium High Contrast"
if DAY:
    S.view_settings.exposure = 0.75 if LAYER in ("station", "viaduct", "mast", "jetty") else 0.3
    kit.hdri("kloofendal_48d_partly_cloudy_puresky", 0.34, 120)
    _s = bpy.data.lights.new("sun", "SUN"); _s.energy, _s.angle, _s.color = 2.6, math.radians(2.5), (1.0, 0.86, 0.68)
    _o = bpy.data.objects.new("sun", _s); bpy.context.collection.objects.link(_o)
    _o.rotation_euler = Vector((0.45, 0.8, -0.62)).to_track_quat("-Z", "Y").to_euler()   # low, over the reader's left shoulder
else:
    kit.hdri("qwantani_dusk_2_puresky", 0.07, 200)


def fast_grime(nt, color_socket, amount=0.5, dirt=(0.08, 0.07, 0.05), height=1.2, edge_wear=0.0, wear_color=None):
    """Road dirt low on the body, from height and noise only: kit.grime's AO made each frame take minutes."""
    g = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Position"], sp.inputs[0])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3.0; n.inputs["Detail"].default_value = 8.0
    low = kit._math(nt, "SUBTRACT", 1.0, kit._math(nt, "DIVIDE", sp.outputs["Z"], height + 0.6), clamp=True)
    fac = kit._math(nt, "MULTIPLY", kit._math(nt, "MULTIPLY", low, n.outputs["Fac"]), amount * 1.6, clamp=True)
    fac_in, a, b, out = kit._mixrgb(nt)
    nt.links.new(fac, fac_in); nt.links.new(color_socket, a); b.default_value = (*dirt, 1)
    return out, fac


kit.grime = fast_grime


def wavy(m, strength=0.35):
    """Thin steel skin is never flat: long, soft dents bend what it reflects."""
    nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    c = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.3, 1, 0.35)
    g = nt.nodes.new("ShaderNodeNewGeometry"); nt.links.new(g.outputs["Position"], mp.inputs[0])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.6; n.inputs["Detail"].default_value = 1.0
    nt.links.new(mp.outputs[0], n.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = 0.06
    nt.links.new(n.outputs["Fac"], b.inputs["Height"]); nt.links.new(b.outputs[0], p.inputs["Normal"])
    if "Coat Normal" in p.inputs: nt.links.new(b.outputs[0], p.inputs["Coat Normal"])
    return m

blue = wavy(paint("blue", (0.012, 0.035, 0.26), rough=0.16, clearcoat=1.0, dirt=0.25, edge_wear=0))
# "yellow" is where the livery takes the line's colour: painted neutral here, coloured on the page.
yellow = wavy(paint("yellow", (0.82, 0.82, 0.82), rough=0.22, clearcoat=1.0, dirt=0.25, edge_wear=0))
silver = wavy(metal("silver", (0.7, 0.72, 0.75), rough=0.13, dirt=0.25))
black = paint("black", (0.006, 0.006, 0.008), rough=0.16, clearcoat=0.9, dirt=0.0, edge_wear=0)
rubber = paint("rubber", (0.01, 0.01, 0.011), rough=0.6, dirt=0.1, edge_wear=0)
under = paint("under", (0.03, 0.032, 0.036), rough=0.65, dirt=0.5, edge_wear=0)
roofm = paint("roofm", (0.2, 0.205, 0.21), rough=0.42, dirt=0.4, edge_wear=0)
steel = metal("steel", (0.55, 0.55, 0.56), rough=0.35)
wheel = metal("wheel", (0.32, 0.3, 0.28), rough=0.4)
lining = paint("lining", (0.72, 0.73, 0.72), rough=0.5, dirt=0.0, edge_wear=0)
floorm = paint("floorm", (0.2, 0.22, 0.26), rough=0.35, dirt=0.0, edge_wear=0)
tube_in = emissive("tube_in", (1.0, 0.92, 0.8), 26)
concrete = kit.pbr("concrete", "concrete_floor_worn_001", scale=0.35, tint=(0.62, 0.6, 0.57), dirt=0.3)


def window_glass():
    m = bpy.data.materials.new("window"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader")
    t = nt.nodes.new("ShaderNodeBsdfTransparent"); t.inputs[0].default_value = (0.62, 0.68, 0.74, 1)
    g = nt.nodes.new("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = 0.02
    f = nt.nodes.new("ShaderNodeFresnel"); f.inputs[0].default_value = 1.6
    nt.links.new(f.outputs[0], mix.inputs[0]); nt.links.new(t.outputs[0], mix.inputs[1])
    nt.links.new(g.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
    return m


pane = window_glass()
L, W = 21.6, 1.5                      # car length over ends, half width
FLOOR, SILL, HEAD, CANT, EAVE, TOP = 1.13, 1.86, 2.95, 3.08, 3.38, 3.86
DOOR_W, DOORS = 1.4, [2.7, 8.1, 13.5, 18.9]
HEAD_DOORS = DOORS                   # one door every 5.4 m along the whole rake, as the platform doors need
CAB = 20.1                            # the cab starts here on the head car


def area(loc, size, power, color=(1, 0.95, 0.86), rot=(0, 0, 0)):
    d = bpy.data.lights.new("a", "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y = size
    d.energy, d.color = power * ((0.35 if LAYER == "station" else 0.06) if DAY else 1), color
    o = bpy.data.objects.new("a", d); o.location = loc; o.rotation_euler = rot
    bpy.context.collection.objects.link(o)


def prism(profile, x0, x1, m):
    """A (y, z) outline drawn out along the track."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in profile]; b = [bm.verts.new((x1, y, z)) for y, z in profile]
    n = len(profile)
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(a[::-1]); bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("p"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("p", me); bpy.context.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    return o


def roof_outline():
    pts = [(-W, EAVE)]
    for i in range(25):
        a = math.pi - math.pi * i / 24
        pts.append((W * math.cos(a) * 0.985, EAVE + (TOP - EAVE) * math.sin(a) ** 0.72))
    return pts + [(W, EAVE)]


def side(y, x0, x1, doors, near):
    """One body side: solid bands, with real openings at the doors and windows."""
    s = -1 if near else 1
    def slab(a, b, z0, z1, m, out=0.0, t=0.06):
        box((b - a, t, z1 - z0), ((a + b) / 2, y + s * out, (z0 + z1) / 2), m)
    slab(x0, x1, CANT, EAVE, yellow)
    slab(x0, x1, 0.92, FLOOR, blue)
    edges = [x0] + [e for d in doors for e in (d - DOOR_W / 2, d + DOOR_W / 2)] + [x1]
    for i in range(0, len(edges), 2):
        a, b = edges[i], edges[i + 1]
        slab(a, b, HEAD, CANT, silver)
        slab(a, b, FLOOR, 1.33, yellow)
        slab(a, b, 1.33, SILL, silver)
        # The dark pockets the leaves run in, beside each opening.
        wa, wb = a + (0.42 if i else 0.3), b - (0.42 if i < len(edges) - 2 else 0.3)
        if wb - wa < 0.7:
            slab(a, b, SILL, HEAD, blue); continue
        slab(a, wa, SILL, HEAD, silver); slab(wb, b, SILL, HEAD, silver)
        slab(wa, wb, SILL, HEAD, pane, t=0.012)
        for z in (SILL, HEAD): slab(wa, wb, z - 0.03, z + 0.03, rubber, out=0.012)
        for x in (wa, wb): slab(x - 0.03, x + 0.03, SILL, HEAD, rubber, out=0.012)
    for d in doors:
        slab(d - DOOR_W / 2, d + DOOR_W / 2, HEAD + 0.02, CANT, silver)
        for q in (-1, 1): slab(d + q * (DOOR_W / 2) - 0.045, d + q * (DOOR_W / 2) + 0.045, FLOOR - 0.12, CANT, rubber, out=0.03)
        slab(d - 0.86, d + 0.86, FLOOR - 0.07, FLOOR - 0.01, steel, out=0.05)
        box((0.09, 0.03, 0.09), (d, y + s * 0.045, 3.2), emissive("doorlamp", (1.0, 0.42, 0.05), 5))


def leaf(cx, y):
    """One door leaf, 0.7 m wide, hung outside the body so that it slides over it."""
    w = DOOR_W / 2 - 0.012
    box((w, 0.035, 0.2), (cx, y, FLOOR + 0.1), yellow, bevel=0.004)
    box((w, 0.035, SILL - 0.1 - 1.33), (cx, y, (1.33 + SILL - 0.1) / 2), silver, bevel=0.004)
    box((w, 0.035, CANT - 2.86), (cx, y, (CANT + 2.86) / 2), silver, bevel=0.004)
    for q in (-1, 1): box((0.13, 0.035, 2.86 - SILL + 0.1), (cx + q * (w / 2 - 0.065), y, (2.86 + SILL - 0.1) / 2), silver, bevel=0.004)
    box((w - 0.26, 0.012, 2.86 - SILL + 0.1), (cx, y, (2.86 + SILL - 0.1) / 2), pane)
    for q in (-1, 1): box((0.02, 0.045, CANT - FLOOR), (cx + q * w / 2, y, (CANT + FLOOR) / 2), rubber)


def bogie(x):
    for dx in (-1.15, 1.15):
        for y in (-0.72, 0.72):
            cyl(0.43, 0.13, (x + dx, y, 0.43), wheel, axis="Y", verts=48, bevel=0.015)
            cyl(0.15, 0.3, (x + dx, y * 1.32, 0.43), under, axis="Y")
        cyl(0.08, 1.5, (x + dx, 0, 0.43), wheel, axis="Y")
    for y in (-0.98, 0.98):
        box((3.1, 0.16, 0.2), (x, y, 0.58), under, bevel=0.03)
        box((0.9, 0.2, 0.22), (x, y, 0.42), under, bevel=0.03)
        for q in (-0.3, 0.3): cyl(0.13, 0.3, (x + q, y, 0.78), rubber)


def ring_guard(x):
    cyl(0.38, 0.05, (x, 0, TOP + 0.27), rubber)
    for r_ in (0.12, 0.2, 0.28, 0.36): kit.ring(r_, 0.012, (x, 0, TOP + 0.31), steel, axis="Z")


def car(head=False):
    doors = HEAD_DOORS if head else DOORS
    x1 = CAB if head else L - 0.25
    side(-W, 0.25, x1, doors, True); side(W, 0.25, x1, doors, False)
    prism(roof_outline(), 0.25, x1 + (1.0 if head else 0), roofm)
    for x in [0.25 + 0.6 * i for i in range(int((x1 - 0.4) / 0.6))]:
        tube([(x, -W * 0.96, EAVE + 0.06), (x, -W * 0.8, EAVE + 0.27), (x, -W * 0.4, TOP - 0.03)], 0.022, under)
    box((x1 - 0.25, 2 * W, 0.08), ((x1 + 0.25) / 2, 0, FLOOR - 0.06), floorm)
    box((x1 - 0.25, 2 * W - 0.1, 0.04), ((x1 + 0.25) / 2, 0, 3.12), lining)
    for y in (-0.62, 0.62): box((x1 - 1.0, 0.13, 0.03), ((x1 + 0.25) / 2, y, 3.08), tube_in)
    for x in (0.28, x1 - 0.03): box((0.05, 2 * W - 0.1, 1.9), (x, 0, 2.1), lining)
    # The inside skin of the far wall, with its openings left clear.
    for z0, z1 in ((FLOOR, SILL), (HEAD, 3.12)): box((x1 - 0.3, 0.02, z1 - z0), ((x1 + 0.25) / 2, W - 0.05, (z0 + z1) / 2), lining)
    for d in doors:
        for q in (-1, 1): box((DOOR_W / 2 - 0.02, 0.03, CANT - FLOOR), (d + q * DOOR_W / 4, W - 0.07, (CANT + FLOOR) / 2), steel)
        for q in (-1, 1): box((0.4, 0.02, 0.9), (d + q * DOOR_W / 4, W - 0.095, 2.4), black, bevel=0.03)
        box((1.1, 0.03, 0.16), (d, W - 0.09, 3.0), emissive("routemap", (1.0, 0.75, 0.4), 2.0))
    # Benches, poles and the far wall's lining.
    e = [0.5] + [v for d in doors for v in (d - 0.95, d + 0.95)] + [x1 - 0.2]
    for i in range(0, len(e), 2):
        a, b = e[i], e[i + 1]
        if b - a < 0.8: continue
        for y in (-1.2, 1.2):
            box((b - a, 0.45, 0.06), ((a + b) / 2, y, 1.58), steel, bevel=0.02)
            box((b - a, 0.05, 0.45), ((a + b) / 2, y * 1.17, 1.83), steel, bevel=0.02)
        for x in (a, b):
            for y in (-0.95, 0.95): cyl(0.018, 1.95, (x, y, 2.12), steel)
    for d in doors: cyl(0.018, 1.95, (d, 0, 2.12), steel)
    for y in (-0.7, 0.7): cyl(0.016, x1 - 1, ((x1 + 0.25) / 2, y, 2.95), steel, axis="X")
    # Under the floor and on the roof.
    bogie(3.0); bogie(L - (2.4 if head else 3.4))
    for a, w, h in ((6.4, 2.0, 0.55), (8.9, 1.6, 0.45), (11.4, 2.6, 0.58), (14.0, 1.2, 0.4)):
        box((w, 2.3, h), (a, 0, 0.88 - h / 2), under, bevel=0.03)
        for i in range(int(w / 0.16)): box((0.03, 0.02, h * 0.7), (a - w / 2 + 0.12 + i * 0.16, -1.16, 0.88 - h / 2), rubber)
    for x in ((5.2, 14.2) if head else (5.2, 16.2)):
        box((3.1, 1.9, 0.34), (x, 0, TOP + 0.1), roofm, bevel=0.1, segs=4)
        for q in (-0.8, 0.8): ring_guard(x + q)
        for i in range(12): box((0.05, 0.02, 0.2), (x - 1.2 + i * 0.22, -0.96, TOP + 0.1), rubber)
    if not head:
        # Pantograph, raised.
        x = 10.7
        for y in (-0.45, 0.45):
            tube([(x - 0.9, y, TOP + 0.12), (x + 0.35, y * 0.7, TOP + 0.62), (x - 0.55, y * 0.9, TOP + 1.08)], 0.028, under)
        for q in (-0.12, 0.12): tube([(x - 0.55 + q, -0.85, TOP + 1.0), (x - 0.55 + q, -0.6, TOP + 1.1), (x - 0.55 + q, 0.6, TOP + 1.1), (x - 0.55 + q, 0.85, TOP + 1.0)], 0.02, steel)
        box((2.0, 1.2, 0.1), (x, 0, TOP + 0.06), under, bevel=0.02)
    # Gangway bellows at the coupled ends.
    for x in ([0.0] if head else [0.0, L]):
        for i in range(5): box((0.05, 2.3 - (i % 2) * 0.12, 2.35), (x + (i - 2) * 0.1, 0, 2.12), rubber, bevel=0.02)


def front_material():
    """The cab front, painted flat (hero/ride_sprites.py --front draws it) and projected along the track."""
    m = bpy.data.materials.new("front"); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); cb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(co.outputs["Object"], sp.inputs[0])
    def lin(o, a, b):
        n = nt.nodes.new("ShaderNodeMath"); n.operation = "MULTIPLY_ADD"; n.inputs[1].default_value = a; n.inputs[2].default_value = b
        nt.links.new(o, n.inputs[0]); return n.outputs[0]
    nt.links.new(lin(sp.outputs["Y"], 1 / 3.2, 0.5), cb.inputs[0]); nt.links.new(lin(sp.outputs["Z"], 1 / 3.6, -0.5 / 3.6), cb.inputs[1])
    for name, sock in (("front_col", "Base Color"), ("front_emit", "Emission Color")):
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(ART, name + ".png")); t.extension = "EXTEND"
        nt.links.new(cb.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], p.inputs[sock])
    p.inputs["Emission Strength"].default_value = 6.0
    p.inputs["Roughness"].default_value = 0.2; p.inputs["Coat Weight"].default_value = 0.9; p.inputs["Coat Roughness"].default_value = 0.06
    return m


def nose():
    """The cab: the body's outline drawn forward, then closed by a leaning, slightly bowed front."""
    out = [(-W, 0.72), (-W, 1.5), (-W, 2.2), (-W, 2.8)] + roof_outline() + [(W, 2.8), (W, 2.2), (W, 1.5), (W, 0.72), (0.9, 0.62), (0, 0.6), (-0.9, 0.62)]
    # A finer outline keeps the painted edges straight.
    fine = []
    for (a, b), (c, d) in zip(out, out[1:] + out[:1]):
        for k in range(4): fine.append((a + (c - a) * k / 4, b + (d - b) * k / 4))
    cx = lambda y, z: 22.85 - 0.24 * (y / W) ** 2 - max(0, z - 1.75) ** 1.35 * 0.36 - max(0, 1.25 - z) * 0.22
    bm = bmesh.new(); rings = []
    rings.append([bm.verts.new((CAB, y, z)) for y, z in fine])
    for t in (0.35, 0.7, 0.9):
        k = 1 - 0.05 * t * t
        rings.append([bm.verts.new((CAB + (cx(y, z) - 0.14 - CAB) * t, y * k, z - 0.04 * t * max(0, z - 3))) for y, z in fine])
    for q, back in ((0.94, 0.13), (0.925, 0.05), (0.9, 0.012)) + tuple((0.9 * (1 - i / 14), 0.0) for i in range(1, 14)):
        rings.append([bm.verts.new((cx(y * q, 2 + (z - 2) * q) - back, y * q, 2 + (z - 2) * q)) for y, z in fine])
    n = len(fine)
    mat_i = []
    for r, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])); f.smooth = True
            z = (fine[i][1] + fine[(i + 1) % n][1]) / 2
            f.material_index = 1 if r >= 4 else (3 if z > EAVE else 2 if (r >= 2 and z > 1.0) or z > CANT else 0)
    f = bm.faces.new(rings[-1]); f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("nose"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("nose", me); bpy.context.collection.objects.link(o)
    for m in (blue, front_material(), yellow, roofm): me.materials.append(m)
    # The cab's side door and its window, the coupler and the skirt.
    box((0.72, 0.03, 1.95), (20.6, -W - 0.005, 2.05), blue, bevel=0.02)
    box((0.5, 0.03, 0.8), (20.6, -W - 0.02, 2.5), black, bevel=0.05)
    cyl(0.012, 0.9, (20.17, -W - 0.05, 2.0), steel)
    box((0.7, 0.36, 0.3), (22.95, 0, 0.78), under, bevel=0.03); box((0.12, 0.5, 0.4), (23.3, 0, 0.78), steel, bevel=0.04)
    box((0.12, 0.05, 0.18), (22.25, -W - 0.12, 2.7), black, bevel=0.02)


def to_mask():
    """Everything black, the line-coloured parts white: the page paints through this."""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not out: continue
        e = nt.nodes.new("ShaderNodeEmission"); v = 1.0 if m.name == "yellow" else 0.0
        e.inputs["Color"].default_value = (v, v, v, 1)
        if m.name == "front":
            t = next(n for n in nt.nodes if n.type == "TEX_IMAGE" and "front_col" in n.image.name)
            t.image = bpy.data.images.load(os.path.join(ART, "front_mask.png")); nt.links.new(t.outputs[0], e.inputs["Color"])
        nt.links.new(e.outputs[0], out.inputs["Surface"])
    S.view_settings.view_transform = "Standard"; S.view_settings.look = "None"
    S.cycles.samples = 24; S.cycles.use_denoising = False


def shoot(x0, x1, v0, v1, name, ppm=PPM):
    """Render the window [x0,x1] x [v0,v1] (metres on the straightened picture; see hero/ride_sprites.py)."""
    if PASS == "mask": to_mask(); name += "_mask"
    slope = math.tan(YAW) * math.sin(PITCH)
    lo, hi = v0 - slope * x1, v1 - slope * x0
    w, h = round((x1 - x0) * ppm), round((hi - lo) * ppm)
    d = bpy.data.cameras.new("c"); d.type = "ORTHO"; d.clip_end = 3000
    d.ortho_scale = max(w, h) / ppm
    o = bpy.data.objects.new("c", d); bpy.context.collection.objects.link(o)
    r = Vector((math.cos(YAW), math.sin(YAW), 0)); u = Vector((-math.sin(YAW) * math.sin(PITCH), math.cos(YAW) * math.sin(PITCH), math.cos(PITCH)))
    back = r.cross(u)
    o.matrix_world = Matrix.Translation(r * (x0 + x1) / 2 + u * (lo + hi) / 2 + back * 900) @ Matrix((r, u, back)).transposed().to_4x4()
    S.camera = o; S.render.resolution_x, S.render.resolution_y = w, h
    S.render.filepath = os.path.join(OUT, name + ".png")
    json.dump(dict(x0=x0, x1=x1, v0=v0, v1=v1, lo=lo, hi=hi, ppm=ppm, slope=slope), open(os.path.join(OUT, name + ".json"), "w"))
    bpy.ops.render.render(write_still=True)


def facing_platform():
    """What a passenger's side of the platform puts into the paint: a wall, lit panels, columns, people. Never seen directly."""
    fl = paint("floor_r", (0.3, 0.29, 0.28), rough=0.3, dirt=0.0, edge_wear=0); wl = paint("wall_r", (0.25, 0.24, 0.22), rough=0.8, dirt=0.0, edge_wear=0)
    random.seed(5); before = set(bpy.data.objects)
    box((80, 7, 0.1), (10, -5.4, 1.0), fl); box((80, 0.1, 5), (10, -9, 3.4), wl)
    for i in range(-6, 12):
        x = i * 4.0
        box((0.5, 0.5, 5), (x, -7.6, 3.4), paint("col_r", (0.5, 0.49, 0.46), rough=0.6, dirt=0.0, edge_wear=0))
        if i % 2: box((1.8, 0.05, 1.7), (x + 1.9, -8.9, 2.2), emissive("ad%d" % (i % 3), [(1, 0.55, 0.2), (0.5, 0.75, 1), (1, 0.92, 0.8)][i % 3], 2.6))
        px = x + random.uniform(0.6, 3.4); pc = paint("p%d" % (i % 4), [(0.02, 0.02, 0.03), (0.3, 0.05, 0.03), (0.05, 0.12, 0.2), (0.35, 0.3, 0.2)][i % 4], rough=0.9, dirt=0.0, edge_wear=0)
        kit.sphere(0.24, (px, -6.2, 1.85), pc, scale=(1, 0.7, 2.6)); kit.sphere(0.12, (px, -6.2, 2.62), pc)
    for q in (-3.2, -6.4): box((70, 0.14, 0.04), (10, q, 5.6), emissive("strip_r", (1, 0.94, 0.84), 14))
    for o in set(bpy.data.objects) - before: o.visible_camera = False


def sx(x, y=0): return x * math.cos(YAW) + y * math.sin(YAW)
def platform_lights():
    for i in range(-2, 5): area((i * BAY + 3, -4.6, 5.4), (7.5, 0.3), 260)
    area((10, 6, 6), (60, 2), 500, (0.7, 0.8, 1.0))


if LAYER in ("head", "mid"):
    platform_lights(); facing_platform()
    car(LAYER == "head")
    if LAYER == "head":
        nose()
    shoot(sx(-0.3, -1.6), sx(L + (2.0 if LAYER == "head" else 0.5), 1.6), -0.35, 5.45, LAYER)
elif LAYER == "doors":
    platform_lights(); facing_platform()
    # The lit inside of the car shows through the leaf's own window, so only the leaf is drawn.
    leaf(8.1 - DOOR_W / 4, -W - 0.055); shoot(sx(7.3, -1.6), sx(8.2, -1.5), 0.7, 3.3, "leaf_l")
    for o in [o for o in bpy.data.objects if o.type == "MESH" and o.visible_camera]: bpy.data.objects.remove(o)
    leaf(8.1 + DOOR_W / 4, -W - 0.055); shoot(sx(8.0, -1.6), sx(8.9, -1.5), 0.7, 3.3, "leaf_r")
elif LAYER in ("station", "platform", "viaduct", "parapet", "mast"):
    if not DAY:
        # The dusk sky turns every floor pink: a plain night sky instead.
        nt = S.world.node_tree; bg = nt.nodes["Background"]
        for l in list(bg.inputs["Color"].links): nt.links.remove(l)
        bg.inputs["Color"].default_value = (0.03, 0.045, 0.085, 1); bg.inputs["Strength"].default_value = 1.0
    white = paint("white", (0.7, 0.7, 0.68), rough=0.4, dirt=0.25, edge_wear=0)
    grey = paint("grey", (0.23, 0.25, 0.28), rough=0.4, dirt=0.25, edge_wear=0)
    tac = paint("tac", (0.8, 0.5, 0.03), rough=0.5, dirt=0.3, edge_wear=0)
    lamp = emissive("lamp", (1.0, 0.95, 0.86), 9)
    n = range(-4, 6)
    def track(y):
        for q in (-0.72, 0.72):
            box((BAY * 10, 0.07, 0.14), (BAY, y + q, -0.07), wheel, bevel=0.01)
            for i in range(-40, 60): box((0.3, 0.45, 0.16), (i * 0.75 * 1.0666667 * 0 + i * 0.8, y + q, -0.22), concrete)
    if LAYER in ("station", "viaduct"):
        box((BAY * 10, 13, 0.4), (BAY, 3.2, -0.5), concrete)
        track(0); track(4.4)
    if LAYER == "station":
        platform_lights()
        for i in n: area((i * BAY + 6, 8.4, 5.3), (8, 0.3), 330)
        box((BAY * 10, 5, 1.4), (BAY, 8.8, 0.38), concrete)
        box((BAY * 10, 0.5, 0.06), (BAY, 6.9, 1.1), tac)
        box((BAY * 10, 0.12, 1.5), (BAY, 11.2, 1.8), white)
        for i in n:
            x = i * BAY
            box((0.4, 0.4, 6.2), (x, 10.6, 3.6), grey, bevel=0.04)
            box((0.25, 14, 0.42), (x, 4.2, 6.5), grey, bevel=0.02)
            tube([(x, 10.6, 4.6), (x, 8.2, 6.4)], 0.1, grey)
            for q in range(3):
                xx = x + 2 + q * 4
                box((0.09, 0.12, 2.2), (xx + 1.98, 11.2, 3.6), grey)
            box((2.4, 0.42, 0.07), (x + 4, 9.4, 1.55), steel, bevel=0.02)
            for q in (-0.9, 0.9): box((0.07, 0.35, 0.45), (x + 4 + q, 9.4, 1.3), under)
            box((8.4, 0.16, 0.1), (x + 6, 8.4, 5.45), lamp); box((8.6, 0.3, 0.08), (x + 6, 8.4, 5.54), grey)
            box((1.7, 0.08, 2.0), (x + 8.8, 11.05, 2.5), emissive("ad", (0.95, 0.88, 0.74), 1.1)); box((1.84, 0.06, 2.14), (x + 8.8, 11.1, 2.5), black)
        box((BAY * 10, 0.3, 0.3), (BAY, 11.2, 4.75), grey)
        for y in (3, 5.5, 8, 10): box((BAY * 10, 0.12, 0.16), (BAY, y, 6.75), grey)
        box((BAY * 10, 13, 0.05), (BAY, 6, 6.95), white)
        shoot(0, sx(BAY), -1.0, 9.2, "station")
    elif LAYER == "platform":
        platform_lights()
        fl = paint("granite", (0.3, 0.3, 0.3), rough=0.12, clearcoat=0.5, dirt=0.0, edge_wear=0)
        box((BAY * 10, 9, 0.2), (BAY, -6.3, 0.98), fl)
        box((BAY * 10, 0.28, 0.24), (BAY, -1.9, 0.98), white, bevel=0.01)
        box((BAY * 10, 0.6, 0.02), (BAY, -2.75, 1.085), tac)
        for i in range(-180, 300): box((0.05, 0.56, 0.02), (i * 0.2, -2.75, 1.095), tac)
        for i in range(-30, 60): box((0.012, 7, 0.01), (i * 1.2, -6.6, 1.082), under)
        shoot(0, sx(BAY), -1.6, 1.35, "platform")
    else:
        area((10, -6, 12), (80, 6), 9000, (0.62, 0.72, 1.0)); area((10, 12, 14), (80, 4), 9000, (1.0, 0.72, 0.42))
        if LAYER == "viaduct":
            box((BAY * 10, 0.22, 1.25), (BAY, 8.6, 0.2), concrete, bevel=0.03)
            for i in range(-20, 40): box((0.05, 0.05, 0.5), (i * 3, 8.6, 1.05), steel)
            tube([(-60, 8.6, 1.28), (90, 8.6, 1.28)], 0.025, steel)
            shoot(0, sx(BAY), -1.0, 2.6, "viaduct")
        elif LAYER == "parapet":
            box((BAY * 10, 0.24, 1.7), (BAY, -3.0, -0.2), concrete, bevel=0.03)
            box((BAY * 10, 0.34, 0.1), (BAY, -3.0, 0.68), concrete, bevel=0.02)
            for i in range(-20, 40): box((0.03, 0.02, 1.5), (i * 3, -3.125, -0.2), rubber)
            shoot(0, sx(BAY), -1.6, 0.75, "parapet")
        else:
            box((0.3, 0.3, 7.6), (0, 6.6, 3.6), steel, bevel=0.02)
            for z in range(0, 14): tube([(-0.15, 6.44, z * 0.5), (0.15, 6.44, z * 0.5 + 0.5)], 0.02, steel)
            tube([(0, 6.6, 6.4), (0, 0, 5.75)], 0.045, steel); tube([(0, 6.6, 7.2), (0, 2.6, 6.02)], 0.03, steel)
            for y in (0.3, 4.4): cyl(0.09, 0.45, (0, y, 5.6), paint("ins", (0.25, 0.07, 0.03), rough=0.2, clearcoat=0.8))
            shoot(sx(-0.6, -0.6), sx(0.6, 7), -0.6, 8.2, "mast")
elif LAYER in ("tunnel", "under"):
    nt = S.world.node_tree; bg = nt.nodes["Background"]
    for l in list(bg.inputs["Color"].links): nt.links.remove(l)
    bg.inputs["Color"].default_value = (0.02, 0.022, 0.03, 1); bg.inputs["Strength"].default_value = 0.6
    steel2 = paint("steel2", (0.2, 0.21, 0.22), rough=0.45, dirt=0.3, edge_wear=0)
    lamp = emissive("lamp", (1.0, 0.93, 0.8), 14)
    box((BAY * 10, 4.6, 0.3), (BAY, 0, -0.35), concrete)
    for q in (-0.72, 0.72):
        box((BAY * 10, 0.07, 0.14), (BAY, q, -0.07), wheel, bevel=0.01)
        for i in range(-10, 26): box((0.3, 0.45, 0.16), (i * 0.8, q, -0.2), concrete)
    if LAYER == "tunnel":
        # The far half of a bored tube: rings of precast segments, with their joints and bolt pockets.
        R, zc = 3.05, 2.35
        ring_w = 1.5
        seg = kit.pbr("segment", "concrete_floor_worn_001", scale=0.5, tint=(0.5, 0.5, 0.5), dirt=0.35)
        for i in range(-5, 13):
            x0 = i * ring_w; a0 = 0.35 if i % 2 else 0.0
            for j in range(7):
                a, b = math.radians(-62 + j * 24.5 + a0 * 24.5), math.radians(-62 + (j + 1) * 24.5 + a0 * 24.5)
                pts = [(R * math.cos(a + (b - a) * k / 8 + (0.006 if k == 0 else -0.006 if k == 8 else 0)), zc + R * math.sin(a + (b - a) * k / 8 + (0.006 if k == 0 else -0.006 if k == 8 else 0))) for k in range(9)]
                pts += [((R + 0.3) * math.cos(a + (b - a) * k / 8), zc + (R + 0.3) * math.sin(a + (b - a) * k / 8)) for k in range(8, -1, -1)]
                prism(pts, x0 + 0.012, x0 + ring_w - 0.012, seg)
                m_ = (a + b) / 2
                if math.sin(m_) > -0.4:
                    for q in (0.3, 1.2): box((0.16, 0.06, 0.1), (x0 + q, (R - 0.005) * math.cos(m_), zc + (R - 0.005) * math.sin(m_)), rubber, rot=(m_, 0, 0))
        box((BAY * 10, 0.75, 0.12), (BAY, 2.5, 1.0), steel2)                       # the walkway
        tube([(-60, 2.2, 2.0), (90, 2.2, 2.0)], 0.022, steel)
        for i in range(-20, 40): cyl(0.02, 1.0, (i * 3, 2.2, 1.55), steel)
        for z in (3.1, 3.28, 3.46, 3.9): tube([(-60, 2.88 - max(0, z - 3.2) * 0.25, z), (90, 2.88 - max(0, z - 3.2) * 0.25, z)], 0.045, rubber)
        box((BAY * 10, 0.1, 0.12), (BAY, 0, 5.32), steel2)                         # overhead conductor rail
        for i in range(-3, 7):
            x = i * BAY + 5
            box((1.3, 0.12, 0.14), (x, 2.35, 4.35), lamp); area((x, 1.9, 4.2), (1.3, 0.2), 95, (1, 0.88, 0.7), (math.radians(35), 0, 0))
            box((0.5, 0.05, 0.3), (x + 4, 2.75, 2.7), emissive("exit", (0.05, 0.75, 0.3), 3))
        area((BAY, -3, 3.5), (120, 1), 500, (0.7, 0.8, 1.0), (math.radians(70), 0, 0))
        shoot(0, sx(BAY), -0.9, 6.2, "tunnel")
    else:
        platform_lights()
        tile = paint("tile", (0.62, 0.63, 0.62), rough=0.16, clearcoat=0.6, dirt=0.08, edge_wear=0)
        dark = paint("dark", (0.05, 0.055, 0.065), rough=0.4, dirt=0.2, edge_wear=0)
        ceil = paint("ceil", (0.38, 0.39, 0.4), rough=0.5, dirt=0.1, edge_wear=0)
        box((BAY * 10, 0.2, 1.5), (BAY, 2.75, 0.4), dark)
        for i in range(-30, 60):
            for z, h in ((1.8, 1.16), (3.0, 1.16), (4.2, 1.16)): box((1.98, 0.06, h), (i * 2 + 1, 2.7, z), tile, bevel=0.012)
        box((BAY * 10, 0.1, 9), (BAY, 2.8, 3.4), dark)
        box((BAY * 10, 0.14, 0.1), (BAY, 2.6, 4.95), lamp)
        for i in range(-20, 40): box((0.35, 9, 0.7), (i * 4, -1.7, 6.3), ceil, bevel=0.03)
        box((BAY * 10, 10, 0.2), (BAY, -2, 6.8), dark)
        box((BAY * 10, 0.1, 0.12), (BAY, 0, 5.32), steel2)
        for i in range(-20, 40): box((0.06, 0.06, 0.9), (i * 4, 0, 5.8), steel2)
        for i in range(-3, 7): area((i * BAY + 6, 1.2, 5.6), (10, 0.4), 260)
        shoot(0, sx(BAY), -0.9, 7.6, "under")
elif LAYER == "psd":
    # Platform screen doors: waist high in the open air, full height underground. One module for each train door.
    platform_lights(); facing_platform()
    for o in bpy.data.objects:
        if o.type == "MESH": o.location.z -= 0.0
    base = set(bpy.data.objects); y, P_, open_ = -2.15, 5.4, 1.8
    alu = metal("alu", (0.6, 0.61, 0.63), rough=0.3, dirt=0.1); hd = paint("hd", (0.03, 0.032, 0.036), rough=0.3, clearcoat=0.5, dirt=0.05, edge_wear=0)
    green = emissive("green", (0.1, 1.0, 0.35), 5)
    for kind, top in (("half", 2.42), ("full", 3.45)):
        def wipe():
            for o in list(bpy.data.objects):
                if o not in base: bpy.data.objects.remove(o)
        z0 = 1.08
        for n in range(-2, 4):
            x = n * P_ + 2.7
            for q in (-1, 1):
                c = x + q * (open_ / 2 + (P_ - open_) / 4); w = (P_ - open_) / 2
                box((w, 0.05, 0.24), (c, y, z0 + 0.12), alu); box((w, 0.07, 0.08), (c, y, top - 0.04), hd if kind == "half" else alu)
                box((w - 0.1, 0.012, top - z0 - 0.3), (c, y, (top + z0) / 2 + 0.08), pane)
                box((0.2, 0.2, top - z0 + (0.06 if kind == "half" else 0)), (x + q * (open_ / 2 + 0.1), y, (top + z0) / 2), hd, bevel=0.02)
                box((0.05, 0.02, 0.16), (x + q * (open_ / 2 + 0.1), y - 0.11, top - 0.2), green)
            box((0.07, 0.09, top - z0), (x + P_ / 2, y, (top + z0) / 2), alu, bevel=0.01)
            if kind == "full":
                box((P_, 0.26, 0.42), (x, y, top + 0.2), hd, bevel=0.02); box((1.1, 0.02, 0.07), (x, y - 0.14, top + 0.2), emissive("psdlamp", (1, 0.9, 0.75), 4))
        shoot(sx(0, y), sx(P_, y), 0.55, 3.9 if kind == "full" else 2.7, "psd_" + kind); wipe()
        for side_, q in (("l", -1), ("r", 1)):
            w = open_ / 2 - 0.01; cx = 2.7 + q * open_ / 4; yy = y + 0.07
            box((w, 0.04, 0.2), (cx, yy, z0 + 0.1), alu); box((w, 0.04, 0.09), (cx, yy, top - 0.05), alu)
            for e in (-1, 1): box((0.06, 0.04, top - z0), (cx + e * (w / 2 - 0.03), yy, (top + z0) / 2), alu)
            box((w - 0.1, 0.012, top - z0 - 0.26), (cx, yy, (top + z0) / 2 + 0.06), pane)
            box((0.24, 0.02, 0.24), (cx, yy - 0.03, z0 + 1.0), emissive("sticker", (0.95, 0.55, 0.05), 0.6), bevel=0.01)
            shoot(sx(cx - w / 2 - 0.06, yy), sx(cx + w / 2 + 0.06, yy), 0.55, 3.7 if kind == "full" else 2.6, f"psd_{kind}_{side_}"); wipe()
elif LAYER == "people":
    platform_lights()
    # They face the lit rake: bright edges in front, soft lamp light from above.
    area((0, 3.2, 2.2), (9, 1.6), 150, (1.0, 0.93, 0.82), (math.radians(-90), 0, 0)); area((-3, -7, 4), (4, 3), 45, (0.7, 0.8, 1.0), (math.radians(60), 0, 0))
    def cloth(name, c, rough=0.85):
        return paint(name, c, rough=rough, dirt=0.0, edge_wear=0)
    def body(pts, m, sub=2):
        """A limb or a garment: a chain of (x, y, z, rx, ry) sections, skinned and smoothed."""
        me = bpy.data.meshes.new("b"); me.from_pydata([p[:3] for p in pts], [(i, i + 1) for i in range(len(pts) - 1)], [])
        o = bpy.data.objects.new("b", me); bpy.context.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
        k = o.modifiers.new("skin", "SKIN"); k.use_smooth_shade = True
        for v, p in zip(o.data.skin_vertices[0].data, pts): v.radius = (p[3], p[4])
        o.data.skin_vertices[0].data[0].use_root = True
        s = o.modifiers.new("sub", "SUBSURF"); s.levels = s.render_levels = sub
        o.data.materials.append(m)
        return o
    def human(i, kind, top, low, skin, hair, turn, tall=1.0, bag=None, phone=False, lean=0.0):
        made = set(bpy.data.objects); sk = cloth(f"skin{i}", skin, 0.55); tp = cloth(f"top{i}", top); lw = cloth(f"low{i}", low); hr = cloth(f"hair{i}", hair, 0.45); sh = cloth("shoe", (0.02, 0.018, 0.016), 0.4)
        if kind != "saree": body([(0, 0, 1.02, 0.15, 0.11), (0, 0, 0.86, 0.15, 0.11)], lw)
        for q in (-1, 1):
            st = 0.03 * q + lean
            if kind != "saree":
                body([(q * 0.08, 0, 0.93, 0.095, 0.105), (q * 0.095, 0.012 + st * 0.4, 0.5, 0.066, 0.072), (q * 0.105, st, 0.1, 0.052, 0.056)], lw)
            box((0.09, 0.25, 0.075), (q * 0.105, st + 0.045, 0.04), sh, bevel=0.03, segs=3)
            wrist = (q * 0.09, 0.27, 1.19) if phone else (q * 0.235, 0.06, 0.88)
            elbow = (q * 0.225, 0.0, 1.13)
            body([(q * 0.08, 0, 1.415, 0.07, 0.07), (q * 0.165, 0, 1.39, 0.062, 0.064), (q * 0.205, 0, 1.27, 0.052, 0.055), (*elbow, 0.044, 0.044)], tp)
            body([(*elbow, 0.04, 0.04), (*wrist, 0.028, 0.028)], sk if kind != "long" else tp)
            kit.sphere(0.042, (wrist[0], wrist[1] + 0.02, wrist[2] - 0.05), sk, scale=(0.7, 0.9, 1.3), segs=16)
        if kind == "saree":
            body([(0, 0, 1.0, 0.17, 0.13), (0, 0.01, 0.7, 0.19, 0.15), (0, 0.02, 0.35, 0.185, 0.16), (0, 0.02, 0.06, 0.2, 0.175)], lw)
            body([(0.13, -0.09, 1.44, 0.07, 0.03), (0.06, -0.135, 1.2, 0.085, 0.02), (-0.02, -0.15, 0.85, 0.1, 0.018), (-0.05, -0.17, 0.5, 0.11, 0.015)], lw)
        hem = {"shirt": 0.86, "saree": 1.0, "kurta": 0.52, "long": 0.84}[kind]
        body([(0, 0.0, hem, 0.165 + (0.04 if kind == "kurta" else 0), 0.115 + (0.03 if kind == "kurta" else 0)), (0, 0, 1.02, 0.155, 0.11), (0, -0.008, 1.2, 0.155, 0.108), (0, -0.012, 1.36, 0.175, 0.112), (0, 0, 1.46, 0.09, 0.075)], tp)
        body([(0, 0, 1.44, 0.054, 0.056), (0, 0.012, 1.54, 0.05, 0.054)], sk)
        kit.sphere(0.1, (0, 0.025, 1.62), sk, scale=(0.84, 1.0, 1.24))
        kit.sphere(0.108, (0, 0.002, 1.645), hr, scale=(0.88, 1.02, 1.14))
        if kind in ("saree", "kurta") and i % 2: kit.sphere(0.055, (0, -0.11, 1.62), hr)
        elif kind == "kurta": body([(0, -0.07, 1.68, 0.075, 0.05), (0, -0.115, 1.45, 0.07, 0.035), (0, -0.125, 1.22, 0.035, 0.022)], hr)
        if phone: box((0.075, 0.012, 0.15), (0.0, 0.31, 1.2), emissive("phone", (0.6, 0.78, 1.0), 4), bevel=0.005)
        if bag == "pack": box((0.29, 0.17, 0.42), (0, -0.2, 1.2), cloth(f"bag{i}", (0.05, 0.09, 0.16)), bevel=0.06, segs=4); box((0.2, 0.05, 0.18), (0, -0.295, 1.1), cloth(f"bag{i}b", (0.03, 0.05, 0.1)), bevel=0.02, segs=3)
        if bag == "side": box((0.1, 0.27, 0.23), (0.25, 0, 0.82), cloth(f"bag{i}", (0.22, 0.09, 0.03), 0.5), bevel=0.03, segs=3); tube([(0.24, 0.05, 0.94), (0.16, 0.0, 1.45), (-0.02, -0.1, 1.4), (-0.12, -0.12, 1.3)], 0.012, cloth(f"bag{i}", (0.22, 0.09, 0.03)))
        # One skin for each cloth: joined, remeshed and smoothed, so that sleeves grow out of shoulders.
        for m in (tp, lw, sk, hr):
            part = [o for o in bpy.data.objects if o not in made and o.type == "MESH" and o.data.materials and o.data.materials[0] == m]
            if not part: continue
            bpy.ops.object.select_all(action="DESELECT")
            for o in part: o.select_set(True)
            bpy.context.view_layer.objects.active = part[0]
            bpy.ops.object.convert(target="MESH")
            if len(part) > 1: bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active
            r_ = o.modifiers.new("r", "REMESH"); r_.mode = "VOXEL"; r_.voxel_size = 0.011; r_.use_smooth_shade = True
            s_ = o.modifiers.new("s", "SMOOTH"); s_.factor = 0.5; s_.iterations = 9 if m in (tp, lw) else 3
            if m in (tp, lw):
                tx = bpy.data.textures.new("fold", "CLOUDS"); tx.noise_scale = 0.11; tx.noise_depth = 3
                d_ = o.modifiers.new("d", "DISPLACE"); d_.texture = tx; d_.strength = 0.022; d_.mid_level = 0.5; d_.texture_coords = "GLOBAL"
        mine = [o for o in bpy.data.objects if o not in made]
        rig = Matrix.Translation((0, 0, 1.08)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(tall, 4)
        bpy.context.view_layer.update()
        for o in mine: o.matrix_world = rig @ o.matrix_world
        shoot(-0.5, 0.5, 0.9, 3.05, f"p{i}")
        for o in mine: bpy.data.objects.remove(o)
    B1, B2, B3 = (0.33, 0.18, 0.1), (0.22, 0.11, 0.06), (0.42, 0.25, 0.15); K, G = (0.01, 0.009, 0.009), (0.16, 0.15, 0.14)
    human(0, "shirt", (0.55, 0.6, 0.68), (0.03, 0.035, 0.05), B1, K, 0.25, 1.0, "pack")
    human(1, "kurta", (0.6, 0.1, 0.12), (0.5, 0.42, 0.3), B3, K, -0.3, 0.94, "side")
    human(2, "shirt", (0.05, 0.16, 0.2), (0.16, 0.13, 0.09), B2, K, -0.9, 1.03, None, True)
    human(3, "saree", (0.35, 0.05, 0.16), (0.04, 0.28, 0.24), B1, K, 0.35, 0.92)
    human(4, "long", (0.62, 0.62, 0.6), (0.1, 0.11, 0.13), B1, G, 0.1, 0.98, "side")
    human(5, "shirt", (0.6, 0.36, 0.06), (0.05, 0.08, 0.16), B3, K, 1.0, 1.01, "pack", True)
    human(6, "kurta", (0.1, 0.13, 0.36), (0.6, 0.6, 0.58), B2, K, 0.6, 0.95)
    human(7, "long", (0.03, 0.03, 0.035), (0.06, 0.09, 0.16), B2, K, -0.2, 1.04, None, True)
elif LAYER == "ferry":
    # 24.8 m long, 6.4 m wide, bow towards +x, water at z = 0.
    platform_lights(); area((12, -14, 7), (30, 3), 900, (0.75, 0.84, 1.0), (math.radians(62), 0, 0)); area((30, -5, 5), (3, 5), 420, (1.0, 0.86, 0.68), (0, math.radians(70), 0))
    P = lambda n, c, r=0.3, d=0.15: paint(n, c, rough=r, clearcoat=0.5, dirt=d, edge_wear=0)
    purple = P("purple", (0.17, 0.045, 0.36), 0.32, 0.35); shellm = P("shell", (0.8, 0.81, 0.82), 0.28, 0.12); pink = P("pink", (0.78, 0.02, 0.24)); cab = P("cab", (0.006, 0.075, 0.42)); deckm = P("deck", (0.42, 0.44, 0.45), 0.6, 0.3)
    whitem = P("whitem", (0.78, 0.78, 0.77), 0.35); boot = P("boot", (0.01, 0.035, 0.045), 0.5); orange = P("orange", (0.85, 0.15, 0.01), 0.5); redm = P("red", (0.5, 0.012, 0.012)); blues = [P("w1", (0.22, 0.6, 0.85)), P("w2", (0.02, 0.3, 0.72)), P("w3", (0.006, 0.09, 0.42))]
    HW, DK, X1 = 3.2, 1.12, 24.8
    def cut(o, *tools):
        for t in tools:
            m = o.modifiers.new("cut", "BOOLEAN"); m.operation = "DIFFERENCE"; m.solver = "EXACT"; m.object = t
            t.hide_render = True
        return o
    def rrect(y0, y1, z0, z1, r, n=6, low=0.02):
        pts = []
        for cy, cz, a0, q in ((y1 - r, z1 - r, 0, r), (y0 + r, z1 - r, 90, r), (y0 + low, z0 + low, 180, low), (y1 - low, z0 + low, 270, low)):
            pts += [(cy + q * math.cos(math.radians(a0 + 90 * k / n)), cz + q * math.sin(math.radians(a0 + 90 * k / n))) for k in range(n + 1)]
        return pts
    # The two hulls, the bridge deck between them, and the dark water line.
    for q in (-1, 1):
        y0, y1 = (-HW, -1.75) if q < 0 else (1.75, HW)
        box((X1 - 0.02, y1 - y0, 0.95), (X1 / 2, (y0 + y1) / 2, 0.6), purple, bevel=0.03); box((X1 - 0.06, y1 - y0 - 0.02, 0.5), (X1 / 2, (y0 + y1) / 2, 0.0), boot)
    box((X1 - 0.3, 3.6, 0.3), (X1 / 2 - 0.15, 0, 0.93), purple); box((X1 - 0.5, 3.6, 0.5), (X1 / 2 - 0.6, 0, 0.6), black)
    box((X1 - 0.04, 2 * HW - 0.04, 0.06), (X1 / 2, 0, DK - 0.02), deckm)
    for y in (-HW - 0.02, HW + 0.02): tube([(0.2, y, 0.86), (X1 - 0.5, y, 0.86)], 0.055, purple); box((X1 - 0.1, 0.05, 0.09), (X1 / 2, y, DK + 0.02), purple)
    tube([(X1 - 0.02, -HW, 1.0), (X1 - 0.02, HW, 1.0)], 0.07, purple)
    for x in (2.0, 9.2, 15.6, 21.4):
        cyl(0.17, 0.75, (x, -HW - 0.2, 0.62), rubber, verts=24, bevel=0.05); tube([(x, -HW - 0.18, 0.95), (x, -HW - 0.02, DK + 0.05)], 0.015, steel)
    cu = bpy.data.curves.new("name", "FONT"); cu.body = "WATER METRO"; cu.size = 0.42; cu.extrude = 0.004; cu.space_character = 1.12; cu.font = bpy.data.fonts.load("C:/Windows/Fonts/arialbd.ttf")
    t = bpy.data.objects.new("name", cu); bpy.context.collection.objects.link(t); t.location = (16.3, -HW - 0.012, 0.42); t.rotation_euler = (math.pi / 2, 0, 0); cu.materials.append(whitem)
    # The cabin: a hollow shell with real openings, lit inside.
    A, B_, R_, SIDE = 2.3, 18.3, 3.85, 3.02
    body_ = prism(rrect(-SIDE, SIDE, DK, R_, 0.3), A, B_, shellm); hollow = prism(rrect(-SIDE + 0.09, SIDE - 0.09, DK + 0.05, R_ - 0.12, 0.22), A + 0.1, B_ - 0.1, lining)
    WIN = (9.5, 17.0, 2.02, 3.28); DOOR = (6.3, 8.5, DK + 0.06, 3.3)
    tools = [hollow, box((WIN[1] - WIN[0], 0.8, WIN[3] - WIN[2]), ((WIN[0] + WIN[1]) / 2, -SIDE, (WIN[2] + WIN[3]) / 2), lining, bevel=0.2, segs=6), box((DOOR[1] - DOOR[0], 0.8, DOOR[3] - DOOR[2]), ((DOOR[0] + DOOR[1]) / 2, -SIDE, (DOOR[2] + DOOR[3]) / 2), lining), box((9.5, 0.8, 1.2), (12.5, SIDE, 2.65), lining, bevel=0.2, segs=6), box((3.4, 0.8, 0.6), (11.0, -SIDE, 1.72), lining, bevel=0.15, segs=5)]
    cut(body_, *tools)
    box((7.6, 0.02, 1.95), (13.2, -SIDE + 0.07, 2.4), pane); box((9.7, 0.02, 1.4), (12.5, SIDE - 0.07, 2.65), pane)
    for x in (12.0, 14.5): box((0.05, 0.03, 1.3), (x, -SIDE + 0.05, 2.65), rubber)
    # Inside: floor, seats in rows, lamps, a few heads against the light.
    box((B_ - A - 0.3, 2 * SIDE - 0.3, 0.04), ((A + B_) / 2, 0, DK + 0.08), floorm)
    for y in (-1.5, 1.5): box((B_ - A - 1.6, 0.18, 0.03), ((A + B_) / 2, y, 3.66), tube_in)
    for x in (9.05, 5.7): box((0.05, 2.2, 2.4), (x, 1.8, 2.4), lining)
    seat = P("seat", (0.02, 0.16, 0.4), 0.6, 0)
    random.seed(8)
    for i in range(9):
        x = 9.8 + i * 0.86
        for y in (-2.3, -1.75, 1.75, 2.3):
            box((0.42, 0.48, 0.08), (x, y, 1.62), seat, bevel=0.03); box((0.08, 0.48, 0.6), (x - 0.22, y, 1.92), seat, bevel=0.03)
            if random.random() < 0.4:
                c = P(f"rider{i % 4}", [(0.4, 0.06, 0.05), (0.05, 0.2, 0.3), (0.5, 0.45, 0.35), (0.06, 0.06, 0.09)][i % 4], 0.9, 0)
                kit.sphere(0.2, (x, y, 1.98), c, scale=(0.75, 1.05, 1.5)); kit.sphere(0.105, (x + 0.02, y, 2.42), P("headr", (0.05, 0.03, 0.02), 0.6, 0), scale=(0.95, 0.85, 1.15))
    for x in (6.6, 8.2): cyl(0.022, 2.3, (x, -0.6, 2.3), steel)
    # The blue frame round the door, and the wave that runs along the side.
    for x in (DOOR[0] - 0.09, DOOR[1] + 0.09): box((0.18, 0.1, DOOR[3] - DOOR[2] - 0.6 if x < 7 else 0.5), (x, -SIDE - 0.02, DOOR[2] + 1.35 if x < 7 else DOOR[3] - 0.2), cab, bevel=0.03)
    box((DOOR[1] - DOOR[0] + 0.5, 0.3, 0.17), ((DOOR[0] + DOOR[1]) / 2, -SIDE - 0.1, DOOR[3] + 0.08), cab, bevel=0.06, segs=4)
    def wave(f, m, out):
        for a, b in ((A + 0.02, DOOR[0]), (DOOR[1], B_ - 0.35)):
            n = 60; me = bpy.data.meshes.new("wave"); xs = [a + (b - a) * i / n for i in range(n + 1)]
            top = [min(max(f(x), DK + 0.1), 1.99 if WIN[0] - 0.15 < x < WIN[1] + 0.15 else 3.2) for x in xs]
            hole = lambda x: False
            me.from_pydata([(x, -SIDE - out, DK + 0.06) for x in xs] + [(x, -SIDE - out, z) for x, z in zip(xs, top)], [], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)])
            o = bpy.data.objects.new("wave", me); bpy.context.collection.objects.link(o); me.materials.append(m)
    hump = lambda x, c, w: math.exp(-((x - c) / w) ** 2)
    wave(lambda x: 1.32 + 1.0 * hump(x, 4.0, 1.5) + 0.75 * hump(x, 13.0, 2.0) + 0.95 * hump(x, 17.4, 1.8), blues[0], 0.004)
    wave(lambda x: 1.26 + 0.75 * hump(x, 3.7, 1.5) + 0.52 * hump(x, 12.6, 1.9) + 0.7 * hump(x, 17.5, 1.6), blues[1], 0.008)
    wave(lambda x: 1.2 + 0.48 * hump(x, 3.3, 1.4) + 0.3 * hump(x, 12.1, 1.8) + 0.36 * hump(x, 17.6, 1.4), blues[2], 0.012)
    for i in range(9): box((1.1, 0.02, 0.03), (4.2, -SIDE - 0.01, 2.55 + i * 0.08), P("louvre", (0.6, 0.61, 0.62), 0.4))
    # The pink band leans forward at the foot, over the side and the roof.
    band = prism(rrect(-SIDE - 0.07, SIDE + 0.07, DK, R_ + 0.07, 0.34), 17.3, 18.2, pink)
    for v in band.data.vertices: v.co.x += (R_ - v.co.z) * 0.27
    # The wheelhouse: a blue foot, windows that lean out, and a long blue brow.
    def hull(pts, m, bevel=0.0):
        bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new("hull"); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("hull", me); bpy.context.collection.objects.link(o); me.materials.append(m)
        if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
        return o
    Y = lambda y, *r: [(x, q * y, z) for x, z in r for q in (-1, 1)]
    hull(Y(2.35, (18.2, DK), (20.9, DK), (18.2, 2.75), (21.15, 2.55)) + Y(1.5, (21.5, DK), (21.85, 2.5)), cab, 0.05)
    glassm = P("glassf", (0.012, 0.016, 0.022), 0.05, 0); glow_ = emissive("cabglow", (1.0, 0.72, 0.42), 0.55)
    hull(Y(2.3, (19.0, 2.72), (21.1, 2.55), (18.8, 4.35), (21.65, 4.35)) + Y(1.5, (21.8, 2.5), (22.4, 4.35)), pane)
    box((2.0, 3.2, 0.05), (20.2, 0, 2.62), black); box((0.9, 2.6, 0.45), (21.0, 0, 2.8), rubber, bevel=0.1); box((1.4, 2.2, 0.03), (20.3, 0, 4.28), glow_)
    kit.sphere(0.24, (20.3, -0.5, 3.0), whitem, scale=(0.8, 1.05, 1.5)); kit.sphere(0.12, (20.33, -0.5, 3.52), P("headr", (0.05, 0.03, 0.02), 0.6, 0), scale=(0.95, 0.85, 1.2))
    for (a, b) in (((19.0, -2.33, 2.72), (18.85, -2.33, 4.35)), ((20.1, -2.33, 2.62), (20.25, -2.33, 4.35)), ((21.12, -2.32, 2.55), (21.66, -2.32, 4.35)), ((21.82, -1.5, 2.5), (22.42, -1.5, 4.35)), ((21.82, 0, 2.5), (22.45, 0, 4.35)), ((21.82, 1.5, 2.5), (22.42, 1.5, 4.35)), ((21.12, 2.32, 2.55), (21.66, 2.32, 4.35)), ((19.0, -2.33, 2.72), (21.12, -2.33, 2.55)), ((21.12, -2.33, 2.55), (21.82, -1.5, 2.5)), ((21.82, -1.5, 2.5), (21.82, 1.5, 2.5))): tube([a, b], 0.05, rubber)
    hull(Y(2.55, (18.2, 4.33), (22.2, 4.38), (18.4, 4.6), (22.0, 4.62)) + Y(1.6, (23.1, 4.45), (22.8, 4.62)), cab, 0.05)
    hull(Y(2.5, (18.6, 4.33), (18.6, 4.6)) + Y(2.3, (16.6, R_), (16.7, R_ + 0.04)), cab, 0.03)
    box((0.62, 0.05, 1.75), (18.95 + 0.35, -2.37, DK + 1.0), whitem, bevel=0.05, segs=4); box((0.34, 0.03, 0.6), (19.3, -2.4, 2.45), glassm, bevel=0.08, segs=4)
    # Fore deck: hoops, rails, lifebuoys, the red box, bitts and rope.
    for x in (23.0, 23.5, 24.0, 24.5): 
        for q in (-1, 1): tube([(x + 0.25, q * 3.05, DK), (x + 0.12, q * 3.06, DK + 0.5), (x - 0.12, q * 3.05, DK + 0.85), (x - 0.42, q * 3.0, DK + 1.12)], 0.05, whitem)
    for z in (0.4, 0.75, 1.1):
        for q in (-1, 1): tube([(19.9 if q < 0 else 18.6, q * 3.05, DK + z), (24.75 - z * 0.45, q * 3.05, DK + z)], 0.024, whitem)
        tube([(24.75 - z * 0.45, -3.05, DK + z), (24.75 - z * 0.45, 3.05, DK + z)], 0.024, whitem)
    for x in (19.9, 20.9, 21.9): tube([(x, -3.05, DK), (x, -3.05, DK + 1.1)], 0.028, whitem)
    box((0.9, 0.06, 1.1), (19.42, -3.04, DK + 0.56), cab, bevel=0.02)
    def buoy(x, y, z, ax="Y"):
        ring_ = kit.ring(0.3, 0.085, (x, y, z), orange, axis=ax)
        for a in range(4): box((0.13, 0.19, 0.2), (x + 0.3 * math.cos(math.radians(45 + 90 * a)), y, z + 0.3 * math.sin(math.radians(45 + 90 * a))), whitem, bevel=0.05, rot=(0, -math.radians(45 + 90 * a), 0))
    buoy(22.35, -3.15, DK + 0.72); buoy(1.2, -3.12, DK + 0.72)
    box((0.7, 0.5, 0.75), (22.9, 1.0, DK + 0.45), redm, bevel=0.03); box((0.5, 0.4, 0.5), (23.6, -0.8, DK + 0.28), whitem, bevel=0.03)
    for x, y in ((23.0, -2.3), (23.3, -2.3), (23.0, 2.3), (1.0, -2.3)): cyl(0.07, 0.35, (x, y, DK + 0.18), whitem); cyl(0.1, 0.04, (x, y, DK + 0.36), whitem)
    # Stern: a blue brow over an open deck.
    hull(Y(3.05, (2.35, DK), (1.95, DK), (2.35, R_), (1.35, R_ - 0.1)), cab, 0.05); hull(Y(3.05, (2.4, R_ - 0.25), (2.4, R_ + 0.05), (0.1, R_ - 0.3), (0.2, R_ - 0.42)), cab, 0.05)
    for z in (0.4, 0.75, 1.1): tube([(1.9, -3.05, DK + z), (0.08, -3.05, DK + z), (0.08, 3.05, DK + z)], 0.024, whitem)
    for x in (0.1, 0.9): tube([(x, -3.05, DK), (x, -3.05, DK + 1.1)], 0.028, whitem)
    tube([(0.35, -2.9, DK), (0.35, -2.9, R_ - 0.35)], 0.04, whitem); area((1.0, 0, 3.3), (1, 3), 40)
    # Roof: vents, air conditioning, radar, mast and lamps.
    for x, y in ((4.2, -2.3), (4.2, 2.2), (8.6, -2.3), (8.6, 2.2)): hull([(x + a, y + b, R_ + c) for a, b, c in ((-0.35, -0.2, -0.02), (0.35, -0.2, -0.02), (-0.35, 0.2, -0.02), (0.35, 0.2, -0.02), (-0.3, -0.16, 0.5), (0.0, -0.16, 0.5), (-0.3, 0.16, 0.5), (0.0, 0.16, 0.5))], whitem, 0.04)
    for x in (11.0, 13.4): 
        for y in (-1.3, 1.3):
            box((1.7, 1.2, 0.24), (x, y, R_ + 0.1), whitem, bevel=0.07, segs=4)
            for i in range(7): box((0.06, 0.9, 0.02), (x - 0.5 + i * 0.17, y, R_ + 0.225), rubber)
    cyl(0.04, 0.5, (15.4, -0.6, R_ + 0.25), whitem); cyl(0.26, 0.2, (15.4, -0.6, R_ + 0.56), whitem, bevel=0.07)
    tube([(19.2, 0, 4.6), (19.0, 0, 6.5)], 0.04, whitem); tube([(19.1, -0.7, 5.6), (19.1, 0.7, 5.6)], 0.025, whitem); tube([(19.6, 0.8, 4.6), (19.4, 0.8, 5.9)], 0.014, rubber)
    kit.sphere(0.09, (19.0, 0, 6.55), emissive("mastlamp", (1, 0.95, 0.85), 30)); kit.sphere(0.08, (20.6, -2.6, 4.5), emissive("green", (0.05, 1.0, 0.3), 26))
    for y in (-1.2, 1.2): box((0.16, 0.3, 0.12), (22.75, y, 4.3), emissive("flood", (1, 0.95, 0.85), 16)); 
    area((23.0, 0, 4.2), (0.4, 2.5), 60, (1, 0.93, 0.8))
    shoot(sx(-0.3, -3.5), sx(25.1, 3.3), -0.62, 6.9, "ferry", ppm=64)
    for o in list(bpy.data.objects):
        if o.type in ("MESH", "CURVE", "FONT") and o.visible_camera: bpy.data.objects.remove(o)
    # The folding gate across the door.
    for z in (DK + 0.1, DK + 0.62, DK + 1.15): box((2.1, 0.05, 0.07), (7.4, -SIDE - 0.05, z), cab)
    for i in range(9): box((0.045, 0.04, 1.1), (6.38 + i * 0.255, -SIDE - 0.05, DK + 0.62), cab)
    shoot(sx(6.25, -SIDE), sx(8.55, -SIDE), 0.4, 2.1, "gate", ppm=64)
elif LAYER == "jetty":
    platform_lights(); area((0, -16, 9), (40, 4), 700, (0.7, 0.8, 1.0), (math.radians(55), 0, 0))
    wood = paint("wood", (0.42, 0.13, 0.055), rough=0.45, clearcoat=0.25, dirt=0.25, edge_wear=0); trim = paint("trim", (0.7, 0.7, 0.68), rough=0.4, dirt=0.3, edge_wear=0); fl = paint("float", (0.12, 0.13, 0.14), rough=0.6, dirt=0.5, edge_wear=0)
    J0, J1, N, F = -22.0, 16.4, -3.75, -8.0
    random.seed(3)
    n = 22; w = (N - F) / n
    for i in range(n):
        tone = 1 + random.uniform(-0.14, 0.14); m = paint(f"wood{i % 5}", (0.42 * tone, 0.13 * tone, 0.055 * tone), rough=0.42, clearcoat=0.25, dirt=0.2, edge_wear=0)
        box((J1 - J0, w - 0.018, 0.05), ((J0 + J1) / 2, F + (i + 0.5) * w, 0.74), m)
    for y in (N + 0.06, F - 0.06): box((J1 - J0 + 0.2, 0.14, 0.2), ((J0 + J1) / 2, y, 0.68), trim, bevel=0.02)
    box((0.14, N - F, 0.2), (J1 + 0.05, (N + F) / 2, 0.68), trim, bevel=0.02)
    for x in (-15.6, -9.2, -2.8, 3.6, 10.0): box((0.1, N - F, 0.02), (x, (N + F) / 2, 0.77), trim)
    for i in range(6): box((6.1, N - F - 0.2, 0.6), (J0 + 3.2 + i * 6.4, (N + F) / 2, 0.3), fl, bevel=0.06)
    for x in (-18.5, -6, 6.5, 14.6): 
        cyl(0.09, 0.36, (x, N - 0.35, 0.94), steel); cyl(0.13, 0.05, (x, N - 0.35, 1.12), steel, bevel=0.01)
    for x in (-12.4, 0.4, 13.2):
        cyl(0.05, 3.3, (x, F + 0.4, 2.4), fl); box((0.6, 0.12, 0.07), (x, F + 0.62, 4.05), emissive("postlamp", (1.0, 0.86, 0.62), 22)); area((x, F + 0.8, 3.95), (0.6, 0.2), 60, (1, 0.84, 0.6))
    shoot(sx(J0, F), sx(J1 + 0.2, N), -1.45, 4.3, "jetty", ppm=48)
elif LAYER == "sea":
    # A stretch of night water whose ripples repeat every 48 m, so that it tiles.
    LEN = 48.0; YAW = 0.0                    # seen square on, so the ripples lie level
    nt = S.world.node_tree; bg = nt.nodes["Background"]; bg.inputs["Strength"].default_value = 1.0
    for l in list(bg.inputs["Color"].links): nt.links.remove(l)
    tc = nt.nodes.new("ShaderNodeTexCoord"); sz = nt.nodes.new("ShaderNodeSeparateXYZ"); rp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Generated"], sz.inputs[0]); nt.links.new(sz.outputs[2], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs["Color"])
    ramp = [(0.0, (0.5, 0.64, 0.68, 1)), (0.25, (0.36, 0.52, 0.64, 1)), (0.8, (0.1, 0.22, 0.4, 1))] if DAY else [(0.0, (0.05, 0.075, 0.125, 1)), (0.25, (0.03, 0.045, 0.1, 1)), (0.8, (0.006, 0.012, 0.03, 1))]
    e = rp.color_ramp.elements; e[0].position, e[0].color = ramp[0]; e[1].position, e[1].color = ramp[2]; q_ = e.new(ramp[1][0]); q_.color = ramp[1][1]
    m = bpy.data.materials.new("sea"); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.03, 0.085, 0.09, 1) if DAY else (0.006, 0.02, 0.032, 1); p.inputs["Roughness"].default_value = 0.09; p.inputs["IOR"].default_value = 1.33
    g = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Position"], sp.inputs[0])
    M = lambda op, a, b=0.0: kit._math(nt, op, a, b)
    ang = M("MULTIPLY", sp.outputs[0], 2 * math.pi / LEN); r = LEN / (2 * math.pi)
    h = None
    for scale, amt in ((0.55, 1.0), (1.7, 0.45), (4.5, 0.16)):
        c = nt.nodes.new("ShaderNodeCombineXYZ"); nt.links.new(M("MULTIPLY", M("COSINE", ang), r), c.inputs[0]); nt.links.new(M("MULTIPLY", M("SINE", ang), r), c.inputs[1]); nt.links.new(sp.outputs[1], c.inputs[2])
        q = nt.nodes.new("ShaderNodeTexNoise"); q.inputs["Scale"].default_value = scale; q.inputs["Detail"].default_value = 3.0; nt.links.new(c.outputs[0], q.inputs["Vector"])
        v = M("MULTIPLY", q.outputs["Fac"], amt / scale); h = v if h is None else M("ADD", h, v)
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 1.0; b.inputs["Distance"].default_value = 0.5; nt.links.new(h, b.inputs["Height"]); nt.links.new(b.outputs[0], p.inputs["Normal"])
    box((900, 400, 0.02), (0, 0, 0), m)
    shoot(0, sx(LEN), -4.0, 5.0, "sea", ppm=1632 / sx(LEN))
elif LAYER == "city":
    random.seed(12); area((60, -200, 160), (400, 60), 90000, (0.45, 0.55, 1.0), (math.radians(50), 0, 0))
    P = 260.0
    def tower(name, warm, density):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]
        g = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Position"], sp.inputs[0])
        def M(op, a, b=0.0):
            q = nt.nodes.new("ShaderNodeMath"); q.operation = op
            for k, v in enumerate((a, b)):
                if isinstance(v, (int, float)): q.inputs[k].default_value = v
                else: nt.links.new(v, q.inputs[k])
            return q.outputs[0]
        # P is a whole number of windows, so the light pattern repeats with the buildings.
        h = M("ADD", M("PINGPONG", sp.outputs[0], P), sp.outputs[1]) if False else M("ADD", M("FLOORED_MODULO", sp.outputs[0], P), sp.outputs[1])
        u, v = M("DIVIDE", h, 2.0), M("DIVIDE", sp.outputs[2], 3.0)
        nm = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Normal"], nm.inputs[0])
        cell = nt.nodes.new("ShaderNodeCombineXYZ"); nt.links.new(M("FLOOR", u), cell.inputs[0]); nt.links.new(M("FLOOR", v), cell.inputs[1])
        wn = nt.nodes.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "2D"; nt.links.new(cell.outputs[0], wn.inputs[0])
        fu, fv = M("FRACT", u), M("FRACT", v)
        inside = M("MULTIPLY", M("MULTIPLY", M("GREATER_THAN", fu, 0.22), M("LESS_THAN", fu, 0.78)), M("MULTIPLY", M("GREATER_THAN", fv, 0.3), M("LESS_THAN", fv, 0.8)))
        lit = M("MULTIPLY", M("MULTIPLY", inside, M("LESS_THAN", nm.outputs[2], 0.5)), M("MULTIPLY", M("LESS_THAN", wn.outputs["Value"], density), M("ADD", M("DIVIDE", wn.outputs["Value"], density), 0.12)))
        nt.links.new(M("MULTIPLY", lit, 0.0 if DAY else 1.1), p.inputs["Emission Strength"]); p.inputs["Emission Color"].default_value = (*warm, 1)
        p.inputs["Base Color"].default_value = (0.16, 0.2, 0.3, 1); p.inputs["Roughness"].default_value = 0.9
        if DAY:
            fac, a, b, col = kit._mixrgb(nt); nt.links.new(M("MULTIPLY", inside, M("LESS_THAN", nm.outputs[2], 0.5)), fac)
            a.default_value = (0.4 + 0.25 * warm[0], 0.4 + 0.22 * warm[1], 0.4 + 0.2 * warm[2], 1); b.default_value = (0.1, 0.14, 0.18, 1); nt.links.new(col, p.inputs["Base Color"])
        return m
    ms = [tower("t1", (1.0, 0.62, 0.28), 0.34), tower("t2", (1.0, 0.8, 0.55), 0.24), tower("t3", (0.75, 0.86, 1.0), 0.14)]
    red = emissive("beacon", (1.0, 0.05, 0.02), 8)
    x = 0
    while x < P - 8:
        w = random.choice([9, 12, 16, 22]); d = random.uniform(10, 16)
        h = random.choice([12, 15, 18, 22, 26, 34, 48, 66]) * random.uniform(0.9, 1.1); y = random.uniform(0, 50); m = random.choice(ms)
        for k in (-1, 0, 1):
            box((w, d, h), (x + w / 2 + k * P, y, h / 2), m)
            if h < 40: cyl(1.2, 2, (x + w / 2 + k * P, y, h + 1), ms[2])
            else: tube([(x + w / 2 + k * P, y, h), (x + w / 2 + k * P, y, h + 7)], 0.2, ms[2]); kit.sphere(0.6, (x + w / 2 + k * P, y, h + 7), red, segs=8)
        x += w * random.uniform(0.55, 1.1)
    shoot(0, sx(P), 1, 86, "city", ppm=1536 / sx(P))
