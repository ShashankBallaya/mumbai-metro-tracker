"""Shared kit for the hero renders: Cycles setup, CC0 PBR materials with grime, and mesh helpers.

Textures and HDRIs come from Poly Haven (CC0) in hero/assets/ (gitignored, local only).
Materials use box projection on object coordinates, so no mesh needs UVs; relief comes from
the displacement map as bump, which works without tangents.
"""

import math
import os
import random

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.normpath(os.path.join(HERE, "..", "assets"))
OUT = os.path.normpath(os.path.join(HERE, "..", "frames"))
GAUGE = 1.676  # broad gauge, metres
RAIL_TOP = 0.42  # rail head above the track base (stock.track)
FPS = 24


# ---------------------------------------------------------------- scene


def reset(w=1920, h=1080, samples=160):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    used = []
    for backend in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type != "CPU"
            used = list(dict.fromkeys(d.name for d in prefs.devices if d.use))
            if used:
                s.cycles.device = "GPU"
                break
        except TypeError:
            continue
    if used:
        print(f"[render] Blender {bpy.app.version_string}, Cycles on {prefs.compute_device_type}: {', '.join(used)}")
    else:
        print(f"[render] Blender {bpy.app.version_string}, WARNING: no GPU found, Cycles falls back to the CPU (very slow)")
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.max_bounces = 8
    s.cycles.volume_bounces = 1
    s.cycles.volume_step_rate = 4.0
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.fps = FPS
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.75
    s.render.motion_blur_position = "START"
    s.view_settings.view_transform = "AgX"
    s.render.image_settings.file_format = "PNG"
    return s


def hdri(name, strength=1.0, rotate_deg=0.0, sun_strength=None):
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(os.path.join(ASSETS, f"{name}.hdr"))
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(rotate_deg))
    nt.links.new(coord.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    bg = nt.nodes["Background"]
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    return w


def sun(rot_deg, energy, color=(1, 1, 1), angle=1.0):
    d = bpy.data.lights.new("sun", "SUN")
    d.energy = energy
    d.color = color
    d.angle = math.radians(angle)
    o = bpy.data.objects.new("sun", d)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = [math.radians(a) for a in rot_deg]
    return o


# ---------------------------------------------------------------- materials

_mats = {}


def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def _link(nt, a, b):
    nt.links.new(a, b)


def _math(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _mixrgb(nt, blend="MIX"):
    """A colour mix node as (fac, a, b, out) sockets: the legacy MixRGB where it exists, else the Mix node."""
    try:
        n = nt.nodes.new("ShaderNodeMixRGB")
        n.blend_type = blend
        return n.inputs["Fac"], n.inputs["Color1"], n.inputs["Color2"], n.outputs["Color"]
    except RuntimeError:
        n = nt.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        n.blend_type = blend
        return n.inputs[0], n.inputs[6], n.inputs[7], n.outputs[2]


def fcurves(idblock):
    """The F-curves animating an ID, on Blender 4.x (action.fcurves) and 5.x (slotted actions)."""
    ad = getattr(idblock, "animation_data", None)
    if not ad or not ad.action:
        return []
    act = ad.action
    try:
        return list(act.fcurves)
    except AttributeError:
        pass
    try:
        from bpy_extras import anim_utils

        bag = anim_utils.action_get_channelbag_for_slot(act, ad.action_slot)
        return list(bag.fcurves) if bag else []
    except (ImportError, AttributeError):
        return [fc for layer in act.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]


def _mix(nt, fac, a, b):
    f_in, a_in, b_in, out = _mixrgb(nt)
    for sock, v in ((f_in, fac), (a_in, a), (b_in, b)):
        if isinstance(v, (tuple, list)):
            sock.default_value = (*v[:3], 1) if len(v) == 3 else v
        elif isinstance(v, (int, float)):
            sock.default_value = v
        else:
            nt.links.new(v, sock)
    return out


def grime(nt, color_socket, amount=0.5, dirt=(0.08, 0.07, 0.05), height=1.2, edge_wear=0.0, wear_color=None):
    """Darken crevices (AO) and the lower body (road dirt thrown up), lighten worn edges (pointiness)."""
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.35
    cavity = _math(nt, "SUBTRACT", 1.0, ao.outputs["AO"])
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    _link(nt, geo.outputs["Position"], sep.inputs["Vector"])
    low = _math(nt, "SUBTRACT", 1.0, _math(nt, "DIVIDE", sep.outputs["Z"], height), clamp=True)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.0
    noise.inputs["Detail"].default_value = 8.0
    _link(nt, geo.outputs["Position"], noise.inputs["Vector"])
    streak = _math(nt, "MULTIPLY", low, noise.outputs["Fac"])
    fac = _math(nt, "MULTIPLY", _math(nt, "ADD", _math(nt, "MULTIPLY", cavity, 1.6), streak), amount, clamp=True)
    out = _mix(nt, fac, color_socket, dirt)
    if edge_wear:
        edge = _math(nt, "MULTIPLY", _math(nt, "SUBTRACT", geo.outputs["Pointiness"], 0.52), 12.0, clamp=True)
        out = _mix(nt, _math(nt, "MULTIPLY", edge, edge_wear), out, wear_color or (0.5, 0.48, 0.44))
    return out, fac


def paint(name, color, rough=0.45, metal=0.0, clearcoat=0.0, dirt=0.45, edge_wear=0.3, wear_color=None, rough_var=0.15, height=1.2):
    """Painted metal or varnished wood: base colour, roughness breakup, grime and edge wear."""
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    rgb = nt.nodes.new("ShaderNodeRGB")
    rgb.outputs[0].default_value = (*color, 1)
    col, dirt_fac = grime(nt, rgb.outputs[0], dirt, height=height, edge_wear=edge_wear, wear_color=wear_color)
    _link(nt, col, p.inputs["Base Color"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 14.0
    n.inputs["Detail"].default_value = 6.0
    r = _math(nt, "ADD", rough, _math(nt, "MULTIPLY", _math(nt, "SUBTRACT", n.outputs["Fac"], 0.5), rough_var))
    r = _math(nt, "ADD", r, _math(nt, "MULTIPLY", dirt_fac, 0.4), clamp=True)
    _link(nt, r, p.inputs["Roughness"])
    p.inputs["Metallic"].default_value = metal
    if clearcoat:
        p.inputs["Coat Weight"].default_value = clearcoat
        p.inputs["Coat Roughness"].default_value = 0.25
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.002
    _link(nt, n.outputs["Fac"], bump.inputs["Height"])
    _link(nt, bump.outputs["Normal"], p.inputs["Normal"])
    _mats[name] = m
    return m


def metal(name, color, rough=0.35, dirt=0.3):
    return paint(name, color, rough=rough, metal=1.0, dirt=dirt, edge_wear=0.0)


def emissive(name, color, strength):
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Emission Color"].default_value = (*color, 1)
    p.inputs["Emission Strength"].default_value = strength
    _mats[name] = m
    return m


def glass(name="glass", tint=(0.02, 0.025, 0.03)):
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    p.inputs["Base Color"].default_value = (*tint, 1)
    p.inputs["Roughness"].default_value = 0.04
    p.inputs["Specular IOR Level"].default_value = 0.8
    _mats[name] = m
    return m


def pbr(name, folder, scale=1.0, bump=0.6, tint=None, rough_mul=1.0, dirt=0.0, blend=0.25, dirt_height=1.2, sat=1.0):
    """Poly Haven texture set with box projection on object coordinates (metres x scale)."""
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    _link(nt, coord.outputs["Object"], mp.inputs["Vector"])

    def tex(kind, non_color):
        path = None
        for ext in ("jpg", "png"):
            cand = os.path.join(ASSETS, folder, f"{kind}.{ext}")
            if os.path.exists(cand):
                path = cand
        if not path:
            return None
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(path, check_existing=True)
        if non_color:
            t.image.colorspace_settings.name = "Non-Color"
        t.projection = "BOX"
        t.projection_blend = blend
        _link(nt, mp.outputs["Vector"], t.inputs["Vector"])
        return t

    d = tex("Diffuse", False)
    col = d.outputs["Color"]
    if sat != 1.0:
        hs = nt.nodes.new("ShaderNodeHueSaturation")
        hs.inputs["Saturation"].default_value = sat
        nt.links.new(col, hs.inputs["Color"])
        col = hs.outputs["Color"]
    if tint:
        col = _multiply_color(nt, col, tint)
    if dirt:
        col, _ = grime(nt, col, dirt, height=dirt_height)
    _link(nt, col, p.inputs["Base Color"])
    r = tex("Rough", True)
    if r:
        _link(nt, _math(nt, "MULTIPLY", r.outputs["Color"], rough_mul, clamp=True), p.inputs["Roughness"])
    h = tex("Displacement", True)
    if h:
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.02 / max(scale, 0.01)
        _link(nt, h.outputs["Color"], b.inputs["Height"])
        _link(nt, b.outputs["Normal"], p.inputs["Normal"])
    _mats[name] = m
    return m


def _multiply_color(nt, col, tint):
    f_in, a_in, b_in, out = _mixrgb(nt, "MULTIPLY")
    f_in.default_value = 1.0
    nt.links.new(col, a_in)
    b_in.default_value = (*tint, 1)
    return out


def wood(name, color=(0.3, 0.17, 0.08), dirt=0.4):
    """Varnished timber: wave-texture grain, coat, grime."""
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.6, 6.0, 6.0)
    _link(nt, coord.outputs["Object"], mp.inputs["Vector"])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 2.0
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 4.0
    _link(nt, mp.outputs["Vector"], wave.inputs["Vector"])
    col = _mix(nt, _math(nt, "MULTIPLY", wave.outputs["Fac"], 0.5), color, tuple(c * 0.6 for c in color))
    col, _ = grime(nt, col, dirt, edge_wear=0.25, wear_color=tuple(min(1, c * 1.6) for c in color))
    _link(nt, col, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.42
    p.inputs["Coat Weight"].default_value = 0.4
    p.inputs["Coat Roughness"].default_value = 0.3
    _mats[name] = m
    return m


def volume(name, color=(0.9, 0.9, 0.88), density=1.0, noise_scale=1.2, falloff=True):
    """Steam: noise-driven density with a spherical falloff, so a puff has soft, ragged edges."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    v = nt.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Color"].default_value = (*color, 1)
    v.inputs["Anisotropy"].default_value = 0.3
    v.inputs["Absorption Color"].default_value = (1, 1, 1, 1)  # scatter only: steam reads white, not soot
    coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.65
    _link(nt, coord.outputs["Object"], noise.inputs["Vector"])
    dens = _math(nt, "MULTIPLY", _math(nt, "SUBTRACT", noise.outputs["Fac"], 0.42), 4.0, clamp=True)
    if falloff:
        vm = nt.nodes.new("ShaderNodeVectorMath")
        vm.operation = "LENGTH"
        gen = nt.nodes.new("ShaderNodeVectorMath")
        gen.operation = "SUBTRACT"
        _link(nt, coord.outputs["Generated"], gen.inputs[0])
        gen.inputs[1].default_value = (0.5, 0.5, 0.5)
        _link(nt, gen.outputs["Vector"], vm.inputs[0])
        edge = _math(nt, "SUBTRACT", 1.0, _math(nt, "MULTIPLY", vm.outputs["Value"], 2.0), clamp=True)
        dens = _math(nt, "MULTIPLY", dens, _math(nt, "POWER", edge, 0.8))
    _link(nt, _math(nt, "MULTIPLY", dens, density), v.inputs["Density"])
    _link(nt, v.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
    return m


def water(name="water", color=(0.06, 0.07, 0.06), wave_scale=0.6, rough=0.04):
    if name in _mats:
        return _mats[name]
    m, nt, p = _nodes(name)
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (wave_scale * 0.25, wave_scale, 1)
    _link(nt, coord.outputs["Object"], mp.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.0
    n.inputs["Detail"].default_value = 8.0
    _link(nt, mp.outputs["Vector"], n.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.12
    _link(nt, n.outputs["Fac"], b.inputs["Height"])
    _link(nt, b.outputs["Normal"], p.inputs["Normal"])
    _mats[name] = m
    return m


# ---------------------------------------------------------------- meshes


def _finish(o, m, bevel=0.0, segs=2, smooth=False):
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if m:
        o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segs
        b.limit_method = "ANGLE"
        b.harden_normals = False
    if smooth:
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
        except (AttributeError, RuntimeError):
            bpy.ops.object.shade_smooth()
    return o


def box(size, loc, m, bevel=0.0, rot=(0, 0, 0), segs=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return _finish(o, m, bevel, segs, smooth=bevel > 0)


def cyl(r, depth, loc, m, axis="Z", verts=32, r2=None, bevel=0.0, rot_extra=None):
    rot = {"X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0), "Z": (0, 0, 0)}[axis]
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    return _finish(bpy.context.object, m, bevel, smooth=True)


def ring(r, minor, loc, m, axis="X", segs=48):
    rot = {"X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0), "Z": (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=minor, location=loc, rotation=rot, major_segments=segs, minor_segments=8)
    return _finish(bpy.context.object, m, smooth=True)


def sphere(r, loc, m, scale=(1, 1, 1), segs=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=segs // 2)
    o = bpy.context.object
    o.scale = scale
    return _finish(o, m, smooth=True)


def lathe(profile, loc, m, axis="Z", steps=40):
    """Revolve a (radius, height) profile around an axis: chimneys, domes, buffers, lamps."""
    import bmesh

    me = bpy.data.meshes.new("lathe")
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    for a, b in zip(verts, verts[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], angle=math.tau, steps=steps, axis=(0, 0, 1), cent=(0, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("lathe", me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    o.rotation_euler = {"X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0), "Z": (0, 0, 0)}[axis]
    o.location = loc
    return _finish(o, m, smooth=True)


def tube(points, r, m, verts=10):
    """A pipe or handrail through points."""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, c in zip(sp.points, points):
        p.co = (*c, 1)
    o = bpy.data.objects.new("tube", cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


def origin_to(o, loc):
    bpy.context.scene.cursor.location = loc
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


def array_x(o, count, step):
    a = o.modifiers.new("arr", "ARRAY")
    a.count = count
    a.use_relative_offset = False
    a.use_constant_offset = True
    a.constant_offset_displace = (step, 0, 0)
    return o


def rocks_collection(name, mat_, n=6, size=0.06, seed=1):
    """A few low-poly rock variants to scatter as ballast or bank stones."""
    rnd = random.Random(seed)
    col = bpy.data.collections.new(name)
    for i in range(n):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=size, location=(0, 0, -50))
        o = bpy.context.object
        o.scale = (rnd.uniform(0.7, 1.3), rnd.uniform(0.6, 1.1), rnd.uniform(0.4, 0.8))
        d = o.modifiers.new("d", "DISPLACE")
        t = bpy.data.textures.new(f"{name}{i}", "VORONOI")
        t.noise_scale = size * 2.5
        d.texture = t
        d.strength = size * 0.5
        _finish(o, mat_)
        bpy.context.collection.objects.unlink(o)
        col.objects.link(o)
    bpy.context.scene.collection.children.link(col)
    bpy.context.view_layer.layer_collection.children[col.name].exclude = True
    return col


def scatter(target, col, count, size=1.0, size_rand=0.5, seed=1, show_emitter=True):
    ps = target.modifiers.new("scatter", "PARTICLE_SYSTEM").particle_system
    st = ps.settings
    st.type = "HAIR"
    st.use_advanced_hair = True
    st.count = count
    st.hair_length = 1.0
    st.render_type = "COLLECTION"
    st.instance_collection = col
    st.use_collection_pick_random = True
    st.particle_size = size
    st.size_random = size_rand
    st.use_rotations = True
    st.rotation_mode = "NOR"
    st.phase_factor_random = 2.0
    st.rotation_factor_random = 1.0
    ps.seed = seed
    st.emit_from = "FACE"
    st.use_emit_random = True
    target.show_instancer_for_render = show_emitter
    return ps


def rig_at(loc=(0, 0, 0)):
    rig = bpy.data.objects.new("rig", None)
    bpy.context.collection.objects.link(rig)
    rig.location = loc
    return rig


def parent(children, rig):
    for c in children:
        mw = c.matrix_world.copy()
        c.parent = rig
        c.matrix_world = mw


def drive(rig, speed_ms, wheels, rods=()):
    """Rig moves one frame's worth; wheels roll to match. Linear keys so motion blur is even."""
    s = bpy.context.scene
    s.frame_start, s.frame_end = 1, 2
    d = speed_ms / FPS
    x0 = rig.location.x
    for f, x in ((1, x0), (2, x0 + d)):
        rig.location.x = x
        rig.keyframe_insert("location", index=0, frame=f)
    for w, r in wheels:
        base = w.rotation_euler[1]
        for f, a in ((1, base), (2, base + d / r)):
            w.rotation_euler[1] = a
            w.keyframe_insert("rotation_euler", index=1, frame=f)
    for o in [rig] + [w for w, _ in wheels]:
        for fc in fcurves(o):
            fc.extrapolation = "LINEAR"
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"
    s.frame_set(1)


def camera(rig, rel_loc, rel_target, lens=85, fstop=0.0, focus=None, sensor=36, follow=True):
    c = bpy.data.cameras.new("cam")
    c.lens = lens
    c.sensor_width = sensor
    c.clip_start = 0.1
    c.clip_end = 8000
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    base = rig.location
    loc = [base[i] + rel_loc[i] for i in range(3)]
    tgt = [base[i] + rel_target[i] for i in range(3)]
    o.location = loc
    dv = [tgt[i] - loc[i] for i in range(3)]
    yaw = math.atan2(dv[1], dv[0])
    pitch = math.atan2(dv[2], math.hypot(dv[0], dv[1]))
    o.rotation_euler = (math.pi / 2 + pitch, 0, yaw - math.pi / 2)
    if fstop:
        c.dof.use_dof = True
        c.dof.aperture_fstop = fstop
        c.dof.focus_distance = focus or math.dist(loc, tgt)
    if follow:
        parent([o], rig)
    bpy.context.scene.camera = o
    return o
