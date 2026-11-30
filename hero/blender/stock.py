"""Detailed rolling stock and track for the hero renders.

Every design here is original and stylized after the general practice of its period, not a copy
of any surviving drawing (PRODUCT.md). Coordinates: +X is forward, Y is across the track, Z is
up; z0 is the rail-head height under the vehicle.
"""

import math
import random

import bmesh
import bpy

from kit import (
    GAUGE,
    array_x,
    box,
    cyl,
    glass,
    join,
    lathe,
    metal,
    origin_to,
    paint,
    ring,
    rocks_collection,
    scatter,
    sphere,
    tube,
    wood,
    emissive,
)

# ---------------------------------------------------------------- mesh tools


def bisect_keep(o, z, keep_above=True):
    """Cut a mesh with a horizontal plane at world z and keep one side (splashers, roofs)."""
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    mw = o.matrix_world
    local_z = (mw.inverted() @ __import__("mathutils").Vector((mw.translation.x, mw.translation.y, z))).z
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, local_z), plane_no=(0, 0, 1), clear_inner=keep_above, clear_outer=not keep_above)
    edges = [e for e in bm.edges if e.is_boundary]
    if edges:
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bm.to_mesh(me)
    bm.free()
    return o


# ---------------------------------------------------------------- parts


def spoked_wheel(r, loc, tyre_m, body_m, spokes=14, width=0.13, crank=0.0, weight=False):
    """Tyre with flange, rim, tapered spokes, boss; optional crank boss and balance weight."""
    x, y, z = loc
    side = 1 if y >= 0 else -1
    # Tyre and flange profile revolved about the axle (local Z then turned to Y).
    prof = [
        (r - 0.07, -width / 2),
        (r, -width / 2),
        (r, width / 2 - 0.03),
        (r + 0.03, width / 2 - 0.015),
        (r + 0.03, width / 2),
        (r - 0.07, width / 2),
        (r - 0.07, -width / 2),
    ]
    if side < 0:
        prof = [(a, -b) for a, b in prof]
    tyre = lathe(prof, loc, tyre_m, axis="Y", steps=64)
    rim = ring(r - 0.09, 0.03, loc, body_m, axis="Y", segs=64)
    boss = cyl(r * 0.2, width + 0.06, loc, body_m, "Y", 24, bevel=0.01)
    parts = [tyre, rim, boss]
    for i in range(spokes):
        a = i * math.tau / spokes
        sp = cyl(0.028, r - 0.12, (0, 0, 0), body_m, "Z", 8, r2=0.02)
        sp.location = (x + math.sin(a) * (r * 0.5 + 0.02), y, z + math.cos(a) * (r * 0.5 + 0.02))
        sp.rotation_euler = (0, a, 0)
        parts.append(sp)
    if weight:
        bw = cyl(r * 0.75, 0.05, loc, body_m, "Y", 48)
        bisect_keep(bw, z + r * 0.35, keep_above=True)
        bw.location.y += side * 0.01
        parts.append(bw)
    if crank:
        parts.append(cyl(0.06, 0.4, (x, y + side * 0.2, z), body_m, "Y", 16))
        parts.append(box((0.14, 0.06, crank + 0.14), (x, y + side * 0.36, z - crank / 2), body_m, 0.02))
        parts.append(cyl(0.065, 0.14, (x, y + side * 0.4, z - crank), body_m, "Y", 16))
    for p in parts:
        bpy.ops.object.select_all(action="DESELECT")
        p.select_set(True)
        bpy.context.view_layer.objects.active = p
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    w = join(parts, "wheel")
    return origin_to(w, loc)


def leaf_spring(x, y, z, length, leaves, m, thick=0.022):
    out = []
    for i in range(leaves):
        L = length * (1 - i * 0.12)
        out.append(box((L, 0.09, thick), (x, y, z - i * (thick + 0.003)), m, 0.004))
    out.append(box((0.12, 0.11, 0.08), (x, y, z - leaves * (thick + 0.003) - 0.02), m, 0.01))
    return out


def buffer(x, y, z, m_stock, m_head, facing=1):
    stock = lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.02), (0.085, 0.06), (0.075, 0.32), (0.0, 0.32)], (x, y, z), m_stock, axis="X")
    if facing < 0:
        stock.rotation_euler = (0, -math.pi / 2, 0)
    head = cyl(0.19, 0.04, (x + facing * 0.34, y, z), m_head, "X", 40, bevel=0.01)
    return [stock, head]


def coupling(x, z, m, facing=1):
    out = [box((0.18, 0.06, 0.08), (x + facing * 0.09, 0, z), m, 0.01)]
    for i in range(3):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.012, location=(x + facing * (0.22 + i * 0.08), 0, z - 0.03 * i), rotation=(math.pi / 2 if i % 2 else 0, 0, 0), major_segments=16, minor_segments=6)
        o = bpy.context.object
        o.scale = (1.5, 1, 1)
        bpy.ops.object.transform_apply(scale=True, rotation=True, location=False)
        o.data.materials.append(m)
        out.append(o)
    return out


# ---------------------------------------------------------------- track


def track(x0, x1, z, y=0.0, rocks_near=None, seed=3):
    """Bullhead rail in cast chairs on timber sleepers, on a ballast shoulder.
    rocks_near = (xa, xb): scatter loose ballast stones only where the camera can see them."""
    L = x1 - x0
    cx = (x0 + x1) / 2
    from kit import pbr

    bal_m = pbr("ballast", "aerial_rocks_02", scale=0.6, bump=1.0, dirt=0.2)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, y, z - 0.18))
    bal = bpy.context.object
    bal.scale = (L, 4.2, 0.36)
    bpy.ops.object.transform_apply(scale=True)
    for v in bal.data.vertices:
        if v.co.z > 0:
            v.co.y *= 0.72
    bal.data.materials.append(bal_m)
    sleeper_m = wood("sleeper", (0.17, 0.12, 0.08), dirt=0.7)
    step = 0.76
    sl = box((0.25, 2.75, 0.13), (x0, y, z + 0.065), sleeper_m, 0.012)
    array_x(sl, int(L / step), step)
    iron = metal("chair", (0.12, 0.11, 0.1), rough=0.7, dirt=0.6)
    rail_m = metal("rail", (0.32, 0.3, 0.28), rough=0.55, dirt=0.5)
    head_m = metal("rail_head", (0.75, 0.74, 0.72), rough=0.18, dirt=0.0)
    out = [bal, sl]
    for s in (-1, 1):
        ry = y + s * GAUGE / 2
        ch = box((0.32, 0.22, 0.13), (x0, ry, z + 0.19), iron, 0.02)
        array_x(ch, int(L / step), step)
        key = box((0.2, 0.05, 0.06), (x0, ry + s * 0.07, z + 0.32), wood("key", (0.25, 0.18, 0.1), 0.5))
        array_x(key, int(L / step), step)
        out += [ch, key]
        # bullhead section: foot, web, head
        out.append(box((L, 0.06, 0.04), (cx, ry, z + 0.27), rail_m, 0.012))
        out.append(box((L, 0.022, 0.07), (cx, ry, z + 0.33), rail_m))
        out.append(box((L, 0.064, 0.045), (cx, ry, z + 0.405), rail_m, 0.012))
        out.append(box((L, 0.05, 0.008), (cx, ry, z + 0.427), head_m))
    if rocks_near:
        xa, xb = rocks_near
        bpy.ops.mesh.primitive_plane_add(size=1, location=((xa + xb) / 2, y, z + 0.005))
        e = bpy.context.object
        e.scale = (xb - xa, 3.6, 1)
        bpy.ops.object.transform_apply(scale=True)
        e.data.materials.append(bal_m)
        col = rocks_collection("ballast_rocks", bal_m, n=8, size=0.05, seed=seed)
        scatter(e, col, int((xb - xa) * 3.6 * 140), size=1.0, size_rand=0.6, seed=seed)
        out.append(e)
    return out


RAIL_TOP_ABOVE_BASE = 0.42  # where a wheel tread sits above the track base in this track build


# ---------------------------------------------------------------- 1850s locomotive


def loco_1850s(x, z_base, livery=(0.07, 0.2, 0.12)):
    """A 2-4-0 tender engine of the 1850s: inside cylinders, outside frames, tall copper-capped
    chimney, brass dome, raised firebox with spring-balance safety valves, weatherboard with
    spectacle windows. Returns (body, wheels, rods) for the rig; z_base is the track base."""
    z0 = z_base + RAIL_TOP_ABOVE_BASE
    green = paint("loco_green", livery, rough=0.35, clearcoat=0.5, dirt=0.35, edge_wear=0.25, wear_color=(0.25, 0.25, 0.22))
    black = paint("loco_black", (0.025, 0.025, 0.025), rough=0.5, dirt=0.25, edge_wear=0.35, wear_color=(0.2, 0.2, 0.19))
    smoke_black = paint("smokebox", (0.02, 0.02, 0.02), rough=0.75, dirt=0.4, edge_wear=0.2)
    brass = metal("brass", (0.85, 0.6, 0.25), rough=0.22, dirt=0.25)
    copper = metal("copper", (0.8, 0.42, 0.25), rough=0.28, dirt=0.3)
    steel = metal("steel", (0.62, 0.62, 0.64), rough=0.3, dirt=0.35)
    red = paint("buffer_beam", (0.42, 0.05, 0.03), rough=0.45, clearcoat=0.3, dirt=0.4)
    tyre = metal("tyre", (0.45, 0.45, 0.46), rough=0.4, dirt=0.5)
    gl = glass()

    fp = z0 + 1.42  # footplate top
    bc = fp + 0.66  # boiler centre
    parts = []
    # Outside frames with axlebox horns, and the footplate with its valance.
    for s in (-1, 1):
        parts.append(box((6.3, 0.05, 0.62), (x + 0.15, s * 1.0, z0 + 1.02), black, 0.01))
        for ax in (2.25, 0.2, -1.9):
            parts.append(box((0.32, 0.12, 0.34), (x + ax, s * 1.05, z0 + (0.55 if ax == 2.25 else 0.84)), black, 0.015))
            parts += leaf_spring(x + ax, s * 1.06, fp - 0.08, 0.9, 7, steel)
    parts.append(box((6.7, 2.55, 0.05), (x + 0.2, 0, fp - 0.025), black, 0.008))
    for s in (-1, 1):
        parts.append(box((6.7, 0.04, 0.2), (x + 0.2, s * 1.27, fp - 0.12), green, 0.006))
    # Splashers over the coupled wheels.
    for ax in (0.2, -1.9):
        for s in (-1, 1):
            sp = cyl(0.94, 0.2, (x + ax, s * 0.84, z0 + 0.84), green, "Y", 64)
            bisect_keep(sp, fp, keep_above=True)
            parts.append(sp)
            parts.append(ring(0.945, 0.018, (x + ax, s * 0.95, z0 + 0.84), brass, "Y", 64))
            bisect_keep(parts[-1], fp + 0.01, keep_above=True)
    # Boiler barrel with lagging bands.
    parts.append(cyl(0.62, 4.1, (x + 0.45, 0, bc), green, "X", 64))
    for bx in (-1.45, -0.4, 0.6, 1.6, 2.45):
        parts.append(ring(0.625, 0.014, (x + bx, 0, bc), brass, "X", 64))
    # Smokebox, door, hinges, dart, wing plates.
    parts.append(cyl(0.67, 0.75, (x + 2.88, 0, bc), smoke_black, "X", 64, bevel=0.01))
    door = lathe([(0.0, 0.0), (0.6, 0.0), (0.6, 0.02), (0.5, 0.07), (0.25, 0.1), (0.0, 0.11)], (x + 3.25, 0, bc), smoke_black, axis="X")
    parts.append(door)
    for hz in (0.3, -0.3):
        parts.append(box((0.04, 0.95, 0.05), (x + 3.31, 0.15, bc + hz), smoke_black, 0.01))
    parts.append(cyl(0.03, 0.18, (x + 3.38, 0, bc), steel, "X", 12))
    parts.append(box((0.04, 0.3, 0.04), (x + 3.45, 0, bc), steel, 0.008))
    # Chimney with copper cap.
    parts.append(lathe([(0.0, 0.0), (0.42, 0.0), (0.33, 0.06), (0.22, 0.2), (0.19, 0.35), (0.18, 1.32), (0.21, 1.38), (0.27, 1.5), (0.28, 1.56), (0.24, 1.58), (0.2, 1.52), (0.0, 1.5)], (x + 2.85, 0, bc + 0.5), smoke_black, axis="Z", steps=48))
    parts.append(ring(0.272, 0.025, (x + 2.85, 0, bc + 0.5 + 1.5), copper, "Z", 48))
    parts.append(lathe([(0.25, 0.0), (0.28, 0.06), (0.28, 0.12), (0.22, 0.12)], (x + 2.85, 0, bc + 0.5 + 1.44), copper, axis="Z", steps=48))
    # Brass dome on the barrel.
    parts.append(lathe([(0.0, 0.0), (0.4, 0.0), (0.33, 0.05), (0.3, 0.12), (0.29, 0.42), (0.25, 0.56), (0.16, 0.66), (0.0, 0.7)], (x + 0.6, 0, bc + 0.5), brass, axis="Z", steps=48))
    # Raised round-top firebox casing, safety valves, whistle.
    fb = box((1.05, 1.38, 1.35), (x - 2.08, 0, bc + 0.12), green, 0.32, segs=6)
    parts.append(fb)
    for s in (-1, 1):
        parts.append(lathe([(0.0, 0.0), (0.07, 0.0), (0.06, 0.3), (0.04, 0.32), (0.0, 0.33)], (x - 2.0, s * 0.18, bc + 0.78), brass, axis="Z", steps=16))
    parts.append(box((0.04, 0.5, 0.03), (x - 2.0, 0, bc + 1.12), brass, 0.005))
    parts.append(lathe([(0.0, 0.0), (0.035, 0.0), (0.03, 0.14), (0.06, 0.18), (0.06, 0.3), (0.0, 0.32)], (x - 2.35, 0.3, bc + 0.78), brass, axis="Z", steps=16))
    # Weatherboard with two spectacle windows, and the cab-side handrails.
    parts.append(box((0.06, 2.4, 1.75), (x - 2.66, 0, fp + 0.86), green, 0.02))
    parts.append(box((0.08, 2.44, 0.06), (x - 2.66, 0, fp + 1.76), brass, 0.01))
    for s in (-1, 1):
        parts.append(cyl(0.17, 0.02, (x - 2.62, s * 0.62, fp + 1.32), gl, "X", 32))
        parts.append(ring(0.18, 0.02, (x - 2.62, s * 0.62, fp + 1.32), brass, "X", 32))
        parts.append(tube([(x + 2.6, s * 0.78, bc + 0.32), (x - 1.5, s * 0.78, bc + 0.32)], 0.014, brass))
        for hx in (2.4, 1.1, -0.2, -1.4):
            parts.append(cyl(0.012, 0.18, (x + hx, s * 0.7, bc + 0.32), steel, "Y", 8))
            parts[-1].rotation_euler = (math.radians(90 + s * 30), 0, 0)
        parts.append(tube([(x - 2.7, s * 1.25, fp), (x - 2.7, s * 1.25, fp + 1.4)], 0.016, brass))
    # Sandboxes, guard irons, buffer beam, buffers, lamp, coupling.
    for s in (-1, 1):
        parts.append(box((0.3, 0.22, 0.32), (x + 1.25, s * 0.85, fp + 0.16), green, 0.03))
        parts.append(box((0.05, 0.05, 0.4), (x + 2.75, s * 0.84, z0 + 0.35), black, 0.01))
    parts.append(box((0.14, 2.6, 0.4), (x + 3.48, 0, z0 + 1.08), red, 0.02))
    for s in (-1, 1):
        parts += buffer(x + 3.55, s * 0.87, z0 + 1.08, black, steel, facing=1)
    parts += coupling(x + 3.55, z0 + 1.0, steel, facing=1)
    lamp_m = paint("lamp", (0.08, 0.08, 0.08), rough=0.5, dirt=0.4)
    parts.append(box((0.24, 0.26, 0.3), (x + 3.3, 0, fp + 0.2), lamp_m, 0.03))
    parts.append(lathe([(0.0, 0.0), (0.09, 0.0), (0.05, 0.12), (0.0, 0.14)], (x + 3.3, 0, fp + 0.35), lamp_m, axis="Z", steps=16))
    parts.append(cyl(0.08, 0.02, (x + 3.43, 0, fp + 0.2), emissive("lamp_lens", (1.0, 0.85, 0.6), 1.5), "X", 24))
    body = join(parts, "loco")

    wheels = []
    for ax, r, cr, wt in ((2.25, 0.56, 0.0, False), (0.2, 0.84, 0.36, True), (-1.9, 0.84, 0.36, True)):
        for s in (-1, 1):
            w = spoked_wheel(r, (x + ax, s * 0.84, z0 + r), tyre, black, spokes=12 if r < 0.7 else 16, crank=cr, weight=wt)
            wheels.append((w, r))
    rods = []
    for s in (-1, 1):
        rod = box((2.1 + 0.3, 0.05, 0.12), (x - 0.85, s * 1.3, z0 + 0.84 - 0.36), steel, 0.02)
        rods.append((rod, (x - 0.85, z0 + 0.84), 0.36))
    return body, wheels, rods


def tender_1850s(x, z_base, livery=(0.07, 0.2, 0.12)):
    """Six-wheel tender: outside frames, springs, flared coping, a heaped coal load."""
    z0 = z_base + RAIL_TOP_ABOVE_BASE
    green = paint("loco_green", livery)
    black = paint("loco_black", (0.025, 0.025, 0.025))
    steel = metal("steel", (0.62, 0.62, 0.64))
    brass = metal("brass", (0.85, 0.6, 0.25))
    red = paint("buffer_beam", (0.42, 0.05, 0.03))
    tyre = metal("tyre", (0.45, 0.45, 0.46))
    fp = z0 + 1.32
    L = 4.7
    parts = []
    for s in (-1, 1):
        parts.append(box((L, 0.05, 0.56), (x, s * 1.0, z0 + 0.95), black, 0.01))
        for ax in (-1.65, 0.0, 1.65):
            parts.append(box((0.3, 0.12, 0.3), (x + ax, s * 1.05, z0 + 0.5), black, 0.015))
            parts += leaf_spring(x + ax, s * 1.06, z0 + 0.98, 0.95, 7, steel)
    parts.append(box((L + 0.1, 2.5, 0.06), (x, 0, fp), black, 0.01))
    parts.append(box((L - 0.1, 2.3, 1.15), (x, 0, fp + 0.6), green, 0.04))
    parts.append(box((L - 0.08, 2.32, 0.035), (x, 0, fp + 1.0), brass, 0.005))
    for s in (-1, 1):
        fl = box((L - 0.1, 0.04, 0.3), (x, s * 1.2, fp + 1.3), green, 0.01, rot=(s * math.radians(-18), 0, 0))
        parts.append(fl)
        parts.append(tube([(x - L / 2 + 0.2, s * 1.18, fp + 0.1), (x - L / 2 + 0.2, s * 1.18, fp + 1.0)], 0.016, brass))
    parts.append(box((0.14, 2.6, 0.38), (x - L / 2 - 0.05, 0, z0 + 1.06), red, 0.02))
    for s in (-1, 1):
        parts += buffer(x - L / 2 - 0.1, s * 0.87, z0 + 1.06, black, steel, facing=-1)
    parts.append(box((0.6, 0.5, 0.35), (x + L / 2 - 0.5, 0.6, fp + 1.32), green, 0.03))
    body = join(parts, "tender")
    # Coal: a heaped base with lumps scattered on it.
    coal_m = paint("coal", (0.02, 0.02, 0.022), rough=0.3, dirt=0.0, edge_wear=0.4, wear_color=(0.12, 0.12, 0.13))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(x + 0.3, 0, fp + 1.1), segments=24, ring_count=12)
    heap = bpy.context.object
    heap.scale = (1.9, 1.05, 0.38)
    bpy.ops.object.transform_apply(scale=True)
    heap.data.materials.append(coal_m)
    col = rocks_collection("coal_lumps", coal_m, n=6, size=0.09, seed=11)
    scatter(heap, col, 2200, size=1.0, size_rand=0.7, seed=4)
    wheels = []
    for ax in (-1.65, 0.0, 1.65):
        for s in (-1, 1):
            w = spoked_wheel(0.5, (x + ax, s * 0.84, z0 + 0.5), tyre, black, spokes=10)
            wheels.append((w, 0.5))
    return [body, heap], wheels


def coach_1850s(x, z_base, length=6.4, tone=(0.3, 0.16, 0.07), compartments=3, seed=0):
    """Four-wheel compartment coach: panelled timber body, droplights, arched roof with oil-lamp
    pots, footboards, solebars, W-irons, springs, buffers and chains."""
    z0 = z_base + RAIL_TOP_ABOVE_BASE
    body_m = wood(f"coach_{tone}", tone, dirt=0.45)
    moulding = wood(f"moulding_{tone}", tuple(c * 0.75 for c in tone), dirt=0.35)
    black = paint("coach_black", (0.03, 0.03, 0.03), rough=0.6, dirt=0.5)
    roof_m = paint("coach_roof", (0.32, 0.3, 0.27), rough=0.85, dirt=0.6, edge_wear=0.0, height=4.0)
    steel = metal("steel", (0.62, 0.62, 0.64))
    brass = metal("brass", (0.85, 0.6, 0.25))
    tyre = metal("tyre", (0.45, 0.45, 0.46))
    gl = glass()
    W = 2.45
    floor = z0 + 1.12
    H = 1.85
    parts = [
        box((length, W, H), (x, 0, floor + H / 2), body_m, 0.03),
        box((length + 0.1, W + 0.06, 0.24), (x, 0, floor - 0.08), black, 0.02),
        box((length + 0.12, W + 0.12, 0.06), (x, 0, floor + H + 0.02), moulding, 0.02),
    ]
    roof = cyl(3.5, length + 0.18, (x, 0, floor + H + 0.06 - 3.5 + 0.25), roof_m, "X", 128)
    bisect_keep(roof, floor + H + 0.06, keep_above=True)
    parts.append(roof)
    cw = length / compartments
    for i in range(compartments):
        c = x - length / 2 + (i + 0.5) * cw
        parts.append(lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.08), (0.1, 0.16), (0.04, 0.2), (0.0, 0.21)], (c, 0, floor + H + 0.36), black, axis="Z", steps=20))
        for s in (-1, 1):
            yy = s * (W / 2 + 0.012)
            # door with droplight, flanked by quarter lights; raised mouldings around each.
            parts.append(box((0.62, 0.025, 1.55), (c, yy, floor + 0.9), moulding, 0.012))
            parts.append(box((0.5, 0.03, 0.55), (c, yy + s * 0.005, floor + 1.32), gl, 0.03))
            parts.append(cyl(0.02, 0.08, (c + 0.24, yy + s * 0.04, floor + 0.95), brass, "Y", 10))
            for q in (-1, 1):
                qx = c + q * (cw / 2 - 0.36)
                parts.append(box((0.42, 0.025, 0.5), (qx, yy, floor + 1.32), moulding, 0.01))
                parts.append(box((0.34, 0.03, 0.42), (qx, yy + s * 0.005, floor + 1.32), gl, 0.025))
                parts.append(box((0.42, 0.025, 0.62), (qx, yy, floor + 0.55), moulding, 0.01))
            parts.append(box((0.04, 0.03, H - 0.12), (x - length / 2 + i * cw, yy, floor + H / 2), moulding, 0.008))
    for s in (-1, 1):
        parts.append(box((length - 0.4, 0.22, 0.04), (x, s * (W / 2 + 0.14), floor - 0.32), wood("footboard", (0.2, 0.14, 0.09), 0.7), 0.005))
        for ax in (-length / 2 + 1.4, length / 2 - 1.4):
            parts.append(box((0.5, 0.05, 0.42), (x + ax, s * 0.98, z0 + 0.72), black, 0.01))
            parts.append(box((0.24, 0.12, 0.26), (x + ax, s * 1.03, z0 + 0.48), black, 0.015))
            parts += leaf_spring(x + ax, s * 1.04, floor - 0.22, 1.1, 6, steel)
    for f in (-1, 1):
        for s in (-1, 1):
            parts += buffer(x + f * (length / 2 + 0.05), s * 0.87, floor - 0.08, black, steel, facing=f)
        parts += coupling(x + f * (length / 2 + 0.05), floor - 0.12, steel, facing=f)
    body = join(parts, "coach")
    wheels = []
    for ax in (-length / 2 + 1.4, length / 2 - 1.4):
        for s in (-1, 1):
            w = spoked_wheel(0.48, (x + ax, s * 0.84, z0 + 0.48), tyre, black, spokes=10)
            wheels.append((w, 0.48))
    return body, wheels


def train_1850s(x_front, z_base, carriages=6, seed=0):
    """Loco, tender and a rake of coaches, front buffer near x_front. Returns (objects, wheels, rods)."""
    rnd = random.Random(seed)
    loco, wheels, rods = loco_1850s(x_front - 3.6, z_base)
    t_objs, t_wheels = tender_1850s(x_front - 3.6 - 6.25, z_base)
    objs = [loco] + t_objs + [w for w, _ in wheels + t_wheels] + [r for r, _, _ in rods]
    wheels = wheels + t_wheels
    cx = x_front - 3.6 - 6.25 - 2.45 - 0.5 - 3.25
    tones = [(0.3, 0.16, 0.07), (0.36, 0.22, 0.11), (0.26, 0.14, 0.07)]
    for i in range(carriages):
        c, cw = coach_1850s(cx, z_base, tone=rnd.choice(tones), seed=i)
        objs += [c] + [w for w, _ in cw]
        wheels += cw
        cx -= 6.4 + 0.75
    return objs, wheels, rods


def steam(chimney_top, length=34, puffs=30, seed=1, color=(0.92, 0.91, 0.88), lean=(1.0, 0.18)):
    """A trail of noise-textured puffs: tight and dense at the chimney, wide and thin downwind."""
    from kit import volume

    rnd = random.Random(seed)
    out = []
    for i in range(puffs):
        t = i / (puffs - 1)
        r = 0.35 + 4.2 * t ** 1.3
        loc = (
            chimney_top[0] - lean[0] * (0.2 + t * length),
            chimney_top[1] + lean[1] * t * length + rnd.uniform(-0.3, 0.3) * t,
            chimney_top[2] + 0.25 + 6.0 * t ** 0.6 + rnd.uniform(-0.2, 0.2),
        )
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=loc)
        o = bpy.context.object
        o.scale = (1.4, 1.0, 0.9)
        o.data.materials.append(volume(f"steam{i}", color, density=2.6 * (1 - t) ** 1.4 + 0.15, noise_scale=1.6 / max(r, 0.6)))
        out.append(o)
    return out
