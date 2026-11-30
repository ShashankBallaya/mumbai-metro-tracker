"""Hub key art, Line 12: the viaduct rising along Kalyan-Shilphata Road at dusk, the Taloja hills behind.

True to the line's stage (MMRDA, 31 Aug 2026): piers stand along the road median, U-girders sit on only
the nearest spans (18.75% erected), the far piers are still bare or end in rebar. No train: the line is
not open. An illustration, not a record of a real view.

Run from the repo root:
  blender -b --factory-startup -P hero/blender/keyart_line12.py -- [--proof] [--layers]
--proof renders one composite at 1280x720 and 64 samples. --layers renders the parallax layers
(back, mid, front) as transparent PNGs at 2400x1350 for the hub.
"""

import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

import kit  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PROOF = "--proof" in ARGS
LAYERS = "--layers" in ARGS
OUT = os.path.join(kit.OUT, "keyart", "line-12")
rnd = random.Random(12)

W, H, SAMPLES = (1280, 720, 64) if PROOF else (2400, 1350, 192)
s = kit.reset(W, H, SAMPLES)
s.render.use_motion_blur = False
# Blue hour, backlit: a dim dusk sky, a low warm sun ahead of the camera, so the viaduct reads as a silhouette
# against the glow and the street lamps carry the foreground.
kit.hdri("qwantani_dusk_2_puresky", strength=0.32, rotate_deg=196)
kit.sun((88.5, 0, 200), 3.5, color=(1.0, 0.5, 0.26), angle=3.0)
s.view_settings.look = "AgX - Punchy"
s.view_settings.exposure = 0.35

COLS = {}


def col(name):
    if name not in COLS:
        c = bpy.data.collections.new(name)
        s.collection.children.link(c)
        COLS[name] = c
    return COLS[name]


def put(o, name):
    for c in o.users_collection:
        c.objects.unlink(o)
    col(name).objects.link(o)
    return o



def boxes(items, m, layer, name="batch", bevel=0.0):
    """Many boxes as one mesh: items are (size, loc). Far faster than one object each."""
    import bmesh

    bm = bmesh.new()
    for size, loc in items:
        r = bmesh.ops.create_cube(bm, size=1.0)
        for v in r["verts"]:
            v.co.x = v.co.x * size[0] + loc[0]
            v.co.y = v.co.y * size[1] + loc[1]
            v.co.z = v.co.z * size[2] + loc[2]
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    col(layer).objects.link(o)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = 1
    return o


# ---------------------------------------------------------------- materials
concrete = kit.pbr("concrete", "concrete_floor_worn_001", scale=0.35, bump=0.4, tint=(0.92, 0.9, 0.86), dirt=0.35, dirt_height=3.0)
fresh = kit.pbr("concrete_fresh", "concrete_floor_worn_001", scale=0.35, bump=0.3, tint=(1.0, 0.98, 0.95), dirt=0.12)
asphalt = kit.pbr("asphalt", "aerial_rocks_02", scale=0.25, bump=0.25, tint=(0.16, 0.16, 0.17), sat=0.2, rough_mul=1.1)
kerb = kit.paint("kerb", (0.55, 0.53, 0.5), rough=0.8, dirt=0.5)
stripe = kit.paint("stripe", (0.85, 0.84, 0.8), rough=0.6, dirt=0.3, edge_wear=0.0)
sheet = kit.paint("barricade", (0.62, 0.64, 0.66), rough=0.38, metal=0.7, dirt=0.55, height=2.0)
band = kit.paint("barricade_band", (0.84, 0.33, 0.06), rough=0.5, dirt=0.4)
steel = kit.metal("steel", (0.32, 0.3, 0.28), rough=0.5, dirt=0.5)
rebar = kit.metal("rebar", (0.28, 0.16, 0.1), rough=0.7, dirt=0.2)
sodium = kit.emissive("sodium", (1.0, 0.62, 0.3), 38.0)
hill_mat = kit.pbr("hill", "rocky_trail", scale=0.004, bump=0.2, tint=(0.36, 0.34, 0.32), sat=0.5, rough_mul=1.0)


def window_mat():
    """Concrete blocks with a random scatter of lit windows."""
    m = bpy.data.materials.new("blocks")
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.13, 0.12, 0.12, 1)
    p.inputs["Roughness"].default_value = 0.85
    coord = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.95
    brick.inputs["Brick Width"].default_value = 3.2
    brick.inputs["Row Height"].default_value = 3.1
    brick.offset = 0.0
    nt.links.new(coord.outputs["Object"], brick.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexWhiteNoise")
    noise.noise_dimensions = "3D"
    snap = nt.nodes.new("ShaderNodeVectorMath")
    snap.operation = "SNAP"
    snap.inputs[1].default_value = (3.2, 3.2, 3.1)
    nt.links.new(coord.outputs["Object"], snap.inputs[0])
    nt.links.new(snap.outputs[0], noise.inputs["Vector"])
    lit = nt.nodes.new("ShaderNodeMath")
    lit.operation = "GREATER_THAN"
    lit.inputs[1].default_value = 0.8
    nt.links.new(noise.outputs["Value"], lit.inputs[0])
    win = nt.nodes.new("ShaderNodeMath")
    win.operation = "SUBTRACT"
    win.inputs[0].default_value = 1.0
    nt.links.new(brick.outputs["Fac"], win.inputs[1])
    on = nt.nodes.new("ShaderNodeMath")
    on.operation = "MULTIPLY"
    nt.links.new(lit.outputs[0], on.inputs[0])
    nt.links.new(win.outputs[0], on.inputs[1])
    p.inputs["Emission Color"].default_value = (1.0, 0.78, 0.52, 1)
    gain = nt.nodes.new("ShaderNodeMath")
    gain.operation = "MULTIPLY"
    gain.inputs[1].default_value = 3.0
    nt.links.new(on.outputs[0], gain.inputs[0])
    nt.links.new(gain.outputs[0], p.inputs["Emission Strength"])
    return m


blocks = window_mat()

# ---------------------------------------------------------------- the road (along +Y)
ROAD_HALF = 14.0
LEN = 1400.0
put(kit.box((ROAD_HALF * 2 + 16, LEN, 0.2), (0, LEN / 2 - 40, -0.1), asphalt), "front")
# median kerb and lane marks
put(kit.box((3.2, LEN, 0.3), (0, LEN / 2 - 40, 0.15), kerb), "mid")
marks = {"front": [], "mid": []}
for side in (-1, 1):
    for x in (5.2, 9.3):
        for y in range(-30, int(LEN) - 60, 12):
            marks["front" if y < 60 else "mid"].append(((0.15, 3.0, 0.02), (side * x, y, 0.01)))
    put(kit.box((0.4, LEN, 0.25), (side * (ROAD_HALF + 0.2), LEN / 2 - 40, 0.12), kerb), "mid")
for layer, items in marks.items():
    boxes(items, stripe, layer, f"marks_{layer}")

# ---------------------------------------------------------------- the viaduct along the median
SPAN = 28.0
DECK = 12.6
N_PIERS = 34
GIRDER_SPANS = 4  # spans that carry U-girders (nearest first)


def pier(y, stage):
    o = kit.cyl(1.0, DECK - 1.8 if stage != "rebar" else DECK - 5.5, (0, y, (DECK - 1.8) / 2 if stage != "rebar" else (DECK - 5.5) / 2), concrete, verts=40)
    o.scale = (1.35, 1.0, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    put(o, "mid")
    if stage == "rebar":
        top = DECK - 5.5
        bars = [((0.05, 0.05, 3.2), (math.cos(i / 18 * math.tau) * 1.2, y + math.sin(i / 18 * math.tau) * 0.85, top + 1.6)) for i in range(18)]
        boxes(bars, rebar, "mid", f"rebar{int(y)}")
        return
    # the pier cap: a hammerhead, wider at the top
    cap = kit.box((9.6, 2.4, 1.8), (0, y, DECK - 0.9), fresh if stage == "new" else concrete, bevel=0.04)
    put(cap, "mid")
    put(kit.box((5.0, 2.2, 0.9), (0, y, DECK - 2.1), concrete, bevel=0.04), "mid")


def u_girder(x, y0, y1):
    length = y1 - y0
    yc = (y0 + y1) / 2
    put(kit.box((3.9, length, 0.35), (x, yc, DECK + 0.18), fresh, bevel=0.02), "mid")
    for dx in (-1.85, 1.85):
        put(kit.box((0.28, length, 1.75), (x + dx, yc, DECK + 0.95), fresh, bevel=0.02), "mid")
        put(kit.box((0.75, length, 0.22), (x + dx * 1.07, yc, DECK + 1.75), fresh), "mid")


for i in range(N_PIERS):
    y = 22 + i * SPAN
    stage = "new" if i < 9 else ("bare" if i < 24 else "rebar")
    if i in (25, 27, 29, 31):
        stage = "bare"
    pier(y, stage)
for i in range(GIRDER_SPANS):
    y0, y1 = 22 + i * SPAN + 1.2, 22 + (i + 1) * SPAN - 1.2
    u_girder(-2.15, y0, y1)
    if i < GIRDER_SPANS - 1:
        u_girder(2.15, y0, y1)

# ---------------------------------------------------------------- barricades along the median
sheets = {"front": [], "mid": []}
bands = {"front": [], "mid": []}
posts = {"front": [], "mid": []}
for y in range(-10, 900, 2):
    layer = "front" if y < 18 else "mid"
    for side in (-1, 1):
        sheets[layer].append(((0.04, 1.96, 2.2), (side * 2.6, y + 1, 1.25)))
        bands[layer].append(((0.05, 1.96, 0.28), (side * 2.62, y + 1, 1.95)))
        if y % 6 == 0:
            posts[layer].append(((0.08, 0.08, 2.4), (side * 2.55, y, 1.2)))
for layer in ("front", "mid"):
    boxes(sheets[layer], sheet, layer, f"sheets_{layer}")
    boxes(bands[layer], band, layer, f"bands_{layer}")
    boxes(posts[layer], steel, layer, f"posts_{layer}")

# ---------------------------------------------------------------- street lights, both kerbs
poles = {"front": [], "mid": []}
heads = {"front": [], "mid": []}
for y in range(-6, 1200, 36):
    layer = "front" if y < 20 else "mid"
    for side in (-1, 1):
        poles[layer].append(((0.22, 0.22, 10.5), (side * (ROAD_HALF + 0.8), y, 5.25)))
        poles[layer].append(((3.2, 0.12, 0.12), (side * (ROAD_HALF - 0.8), y, 10.4)))
        heads[layer].append(((0.9, 0.38, 0.14), (side * (ROAD_HALF - 2.2), y, 10.28)))
        if y < 700:
            lamp = bpy.data.lights.new(f"lamp{y}{side}", "POINT")
            lamp.energy = 2200
            lamp.color = (1.0, 0.62, 0.32)
            lamp.shadow_soft_size = 0.4
            lo = bpy.data.objects.new(lamp.name, lamp)
            lo.location = (side * (ROAD_HALF - 2.2), y, 9.9)
            col(layer).objects.link(lo)
for layer in ("front", "mid"):
    boxes(poles[layer], steel, layer, f"poles_{layer}")
    boxes(heads[layer], sodium, layer, f"heads_{layer}")

# ---------------------------------------------------------------- long-exposure light trails
head = kit.emissive("headlights", (1.0, 0.93, 0.8), 14.0)
tail = kit.emissive("taillights", (1.0, 0.08, 0.04), 18.0)
for side, m in ((-1, tail), (1, head)):
    for lane in (4.0, 7.5, 11.2):
        y = rnd.uniform(-60, 20)
        while y < 1100:
            run = rnd.uniform(40, 220)
            z = 0.75 if m is head else 0.95
            put(kit.tube([(side * lane + rnd.uniform(-0.3, 0.3), y, z), (side * lane, y + run, z)], 0.045, m), "front" if y < 40 else "mid")
            y += run + rnd.uniform(10, 120)

# ---------------------------------------------------------------- buildings behind the kerbs
# Low shops near the road (2 to 4 storeys), towers set back in the haze; rooftop water tanks and parapets
# break the box tops, as on every building along the road.
towers, tanks, parapets = [], [], []
for side in (-1, 1):
    for band, (x0, hs, step) in enumerate(((ROAD_HALF + 9, [7, 10, 13], (8, 14)), (ROAD_HALF + 60, [24, 33, 45, 60, 72], (10, 30)))):
        y = 30.0 if band == 0 else 60.0
        while y < 1300:
            w = rnd.uniform(*((14, 24) if band == 0 else (20, 36)))
            d = rnd.uniform(*((10, 16) if band == 0 else (16, 26)))
            h = rnd.choice(hs)
            x = side * (x0 + d / 2 + rnd.uniform(0, 6 if band == 0 else 40))
            yc = y + w / 2
            towers.append(((d, w, h), (x, yc, h / 2)))
            parapets.append(((d + 0.3, w + 0.3, 1.1), (x, yc, h + 0.55)))
            for _ in range(rnd.randint(1, 3)):
                tanks.append(((2.2, 2.2, 1.8), (x + rnd.uniform(-d / 3, d / 3), yc + rnd.uniform(-w / 3, w / 3), h + 1.4)))
            y += w + rnd.uniform(*step)
boxes(towers, blocks, "mid", "towers")
boxes(parapets, kit.paint("parapet", (0.2, 0.19, 0.18), rough=0.9, dirt=0.6), "mid", "parapets")
boxes(tanks, kit.paint("tank", (0.08, 0.08, 0.08), rough=0.6, dirt=0.3), "mid", "tanks")

# Roadside trees: clumps of rough spheres along both footpaths, dark against the lamps.
leaf = kit.paint("leaves", (0.03, 0.06, 0.03), rough=0.9, dirt=0.0, edge_wear=0.0)
trunk = kit.paint("trunk", (0.06, 0.05, 0.04), rough=0.9)
crowns, trunks = [], []
for side in (-1, 1):
    y = rnd.uniform(-20, 10)
    while y < 900:
        x = side * (ROAD_HALF + 4.0 + rnd.uniform(0, 2.5))
        r = rnd.uniform(2.8, 4.6)
        trunks.append(((0.4, 0.4, 4.5), (x, y, 2.25)))
        for _ in range(5):
            crowns.append((r * rnd.uniform(0.6, 1.0), (x + rnd.uniform(-1.6, 1.6), y + rnd.uniform(-1.6, 1.6), 5.2 + rnd.uniform(0, 2.4))))
        y += rnd.uniform(14, 30)
boxes(trunks, trunk, "mid", "trunks")
import bmesh  # noqa: E402

bm = bmesh.new()
for r, c in crowns:
    g = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    for v in g["verts"]:
        v.co.x += c[0] + rnd.uniform(-0.25, 0.25) * r
        v.co.y += c[1] + rnd.uniform(-0.25, 0.25) * r
        v.co.z = v.co.z * 0.8 + c[2]
me = bpy.data.meshes.new("crowns")
bm.to_mesh(me)
bm.free()
for poly in me.polygons:
    poly.use_smooth = True
crown_o = bpy.data.objects.new("crowns", me)
crown_o.data.materials.append(leaf)
lumpy = crown_o.modifiers.new("lumpy", "DISPLACE")
lt = bpy.data.textures.new("foliage", "VORONOI")
lt.noise_scale = 0.9
lumpy.texture = lt
lumpy.texture_coords = "GLOBAL"
lumpy.strength = 0.9
col("mid").objects.link(crown_o)

# Land everywhere around the road, so nothing floats.
put(kit.box((6000, 6000, 0.2), (0, 1500, -0.15), kit.pbr("land", "coast_sand_rocks_02", scale=0.08, bump=0.2, tint=(0.28, 0.25, 0.22), sat=0.6)), "mid")

# ---------------------------------------------------------------- the Taloja hills (back layer)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=260, y_subdivisions=60, size=1, location=(0, 4600, 0))
hills = bpy.context.object
hills.scale = (9000, 2200, 1)
bpy.ops.object.transform_apply(scale=True)
tex = bpy.data.textures.new("ridge", "CLOUDS")
tex.noise_scale = 0.55
tex.noise_depth = 2
dsp = hills.modifiers.new("ridge", "DISPLACE")
dsp.texture = tex
dsp.texture_coords = "GLOBAL"
dsp.strength = 420
dsp.mid_level = 0.3
sm = hills.modifiers.new("soft", "SMOOTH")
sm.iterations = 12
sm.factor = 0.8
hills.data.materials.append(hill_mat)
put(hills, "back")

# aerial haze: a thin volume between the road and the hills
haze = kit.box((9000, 3600, 900), (0, 2200, 420), kit.volume("haze", color=(0.98, 0.72, 0.6), density=0.0011, noise_scale=0.0, falloff=False))
put(haze, "back")

# ---------------------------------------------------------------- camera: kerb height, long lens
rig = kit.rig_at((0, 0, 0))
# From a footbridge over the road: a long lens stacks the piers into one receding row.
cam = kit.camera(rig, (9.0, -95.0, 7.0), (-1.0, 600.0, 11.0), lens=90, follow=False)
put(cam, "front")


# ---------------------------------------------------------------- render
# A soft glow round the lamps and trails, as a lens gives at dusk.
s.use_nodes = True
nt = s.node_tree
rl = nt.nodes.get("Render Layers") or nt.nodes.new("CompositorNodeRLayers")
comp = nt.nodes.get("Composite") or nt.nodes.new("CompositorNodeComposite")
glare = nt.nodes.new("CompositorNodeGlare")
glare.glare_type = "FOG_GLOW"
glare.quality = "HIGH"
try:
    glare.threshold = 1.2
    glare.size = 8
except AttributeError:
    pass
nt.links.new(rl.outputs["Image"], glare.inputs["Image"])
nt.links.new(glare.outputs["Image"], comp.inputs["Image"])

def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[render] wrote", path)


if LAYERS:
    # Each layer renders on its own with the nearer layers as holdouts, so edges stay exact.
    s.render.film_transparent = True
    order = ["back", "mid", "front"]
    vl = s.view_layers[0]
    for i, name in enumerate(order):
        for j, other in enumerate(order):
            lc = vl.layer_collection.children[other]
            lc.exclude = False
            lc.holdout = j > i
            lc.indirect_only = j < i
        if name == "back":
            s.render.film_transparent = False
        else:
            s.render.film_transparent = True
        render(os.path.join(OUT, f"{name}.png"))
else:
    render(os.path.join(OUT, "proof.png" if PROOF else "full.png"))
