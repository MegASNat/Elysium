"""Build Elysium's study room in Blender, one scene per style, fully from code.

Run headless from the repo root (see blender/README.md):

    /Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py -- [sketch] [cocoa]
        [--preview]          also render a preview still to blender/renders/
        [--no-bake]          stop after saving the .blend (fast, for layout work)
        [--samples 384]      Cycles samples for the light bake
        [--size 2048]        bake atlas size in pixels

What it does, per style:
  1. models the room (bevelled furniture, curved wall, curtains with folds, plant, books...)
     with procedural PBR materials (wood grain, floor planks, plaster, gingham, fabric sheen)
  2. lights it (sun through the window, warm floor lamp, soft fill, optional fairy lights)
  3. saves the editable scene to blender/rooms/<style>.blend
  4. joins the meshes, unwraps them, and bakes Cycles global illumination, soft shadows,
     ambient occlusion and glow into two texture atlases (shell + props), once with the
     lamp on and once with it off
  5. exports public/models/rooms/<style>.glb (Draco-compressed) + the lamp-off atlases

Coordinates: the app is three.js (Y up, camera at +Z). Blender is Z up. T(x, y, z) converts.
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
from palettes import PALETTES  # noqa: E402

BLEND_DIR = os.path.join(REPO, "blender", "rooms")
RENDER_DIR = os.path.join(REPO, "blender", "renders")
MODEL_DIR = os.path.join(REPO, "public", "models", "rooms")

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default


STYLES = [a for a in argv if a in PALETTES] or list(PALETTES)
PREVIEW = "--preview" in argv
BAKE = "--no-bake" not in argv
SAMPLES = opt("--samples", 384)
SIZE = opt("--size", 2048)

R = 4.2  # room radius (matches the old procedural room)
WALL_H = 3.6
WIN_W, WIN_B, WIN_T = 2.1, 0.95, 3.05  # window width, bottom, top


# ---------------------------------------------------------------- helpers


def T(x, y, z):
    """three.js position -> Blender position."""
    return Vector((x, -z, y))


def face_center(x, z):
    """Yaw that turns an object at three.js (x, z) to face the room centre."""
    return math.atan2(-x, -z)


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0])


def shade(h, k):
    c = lin(h)
    return (c[0] * k, c[1] * k, c[2] * k, 1.0)


def col(c):
    return lin(c) if isinstance(c, str) else c


COLL = None


def finish(name, me, mats, grp, smooth=True, bevel=0.0, segs=3):
    """Mesh -> object, stamping each vertex's local position into the 'pc' attribute.
    Materials read 'pc' as texture coordinates, so wood grain etc. stays put when the
    meshes are later joined for baking."""
    co = [0.0] * (len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    me.attributes.new("pc", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", co)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()
    o = bpy.data.objects.new(name, me)
    COLL.objects.link(o)
    o["grp"] = grp
    if bevel > 0:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, segs, "ANGLE"
        b.angle_limit = math.radians(35)
        b.harden_normals = True
    return o


def from_bm(name, bm, mat, grp="props", **kw):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(name, me, [mat] if not isinstance(mat, list) else mat, grp, **kw)


def xf(bm, scale=None, rot=(), at=(0, 0, 0)):
    if scale:
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    for axis, ang in rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ang, 3, axis))
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)


def box(name, size, at, mat, bevel=0.01, rot=(), grp="props", segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    xf(bm, size, rot, at)
    return from_bm(name, bm, mat, grp, bevel=bevel, segs=segs)


def cyl(name, r1, r2, h, at, mat, seg=24, caps=True, rot=(), grp="props", bevel=0.004):
    """r1 = bottom radius, r2 = top radius; `at` is the centre."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    xf(bm, None, rot, at)
    return from_bm(name, bm, mat, grp, bevel=bevel if caps else 0)


def sphere(name, r, at, mat, scale=(1, 1, 1), rot=(), seg=16, grp="props"):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r)
    xf(bm, scale, rot, at)
    return from_bm(name, bm, mat, grp)


def tube(name, pts, r, mat, grp="props", res=2):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = r, res, True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (q[0], q[1], q[2], 1.0)
    tmp = bpy.data.objects.new(name + "_curve", cu)
    COLL.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    return finish(name, me, [mat], grp)


def empty(name, at):
    o = bpy.data.objects.new(name, None)
    o.location = at
    COLL.objects.link(o)
    o["grp"] = "marker"
    return o


def place(objs, at, rz=0.0, s=1.0):
    m = Matrix.Translation(Vector(at)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Scale(s, 4)
    for o in objs:
        o.matrix_world = m @ o.matrix_world
    return objs


# ---------------------------------------------------------------- materials


def new_mat(name):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None) or nt.nodes.new("ShaderNodeOutputMaterial")
    b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if b is None:
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(b.outputs[0], out.inputs["Surface"])
    return m, nt, b


def put(nt, sock, v):
    if isinstance(v, bpy.types.NodeSocket):
        nt.links.new(v, sock)
    else:
        sock.default_value = v


def coords(nt, scale=None, rot=None, loc=None):
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_type, a.attribute_name = "GEOMETRY", "pc"
    if not (scale or rot or loc):
        return a.outputs["Vector"]
    mp = nt.nodes.new("ShaderNodeMapping")
    nt.links.new(a.outputs["Vector"], mp.inputs["Vector"])
    if scale:
        mp.inputs["Scale"].default_value = scale
    if rot:
        mp.inputs["Rotation"].default_value = rot
    if loc:
        mp.inputs["Location"].default_value = loc
    return mp.outputs["Vector"]


def noise(nt, vec, scale, detail=4.0, rough=0.5, distortion=0.0):
    n = nt.nodes.new("ShaderNodeTexNoise")
    nt.links.new(vec, n.inputs["Vector"])
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    n.inputs["Distortion"].default_value = distortion
    return n.outputs["Fac"]


def ramp(nt, fac, stops, interp="LINEAR"):
    r = nt.nodes.new("ShaderNodeValToRGB")
    put(nt, r.inputs["Fac"], fac)
    cr = r.color_ramp
    cr.interpolation = interp
    cr.elements[0].position, cr.elements[0].color = stops[0][0], col(stops[0][1])
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], col(stops[-1][1])
    for p, c in stops[1:-1]:
        cr.elements.new(p).color = col(c)
    return r.outputs["Color"]


def math_(nt, op, a, b=0.0):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    put(nt, n.inputs[0], a)
    put(nt, n.inputs[1], b)
    return n.outputs[0]


def mix(nt, fac, a, b):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    put(nt, n.inputs["Factor"], fac)
    put(nt, next(s for s in n.inputs if s.identifier == "A_Color"), col(a) if isinstance(a, str) else a)
    put(nt, next(s for s in n.inputs if s.identifier == "B_Color"), col(b) if isinstance(b, str) else b)
    return next(s for s in n.outputs if s.identifier == "Result_Color")


def bump(nt, b, height, strength=0.2, dist=0.01):
    n = nt.nodes.new("ShaderNodeBump")
    n.inputs["Strength"].default_value = strength
    n.inputs["Distance"].default_value = dist
    nt.links.new(height, n.inputs["Height"])
    nt.links.new(n.outputs["Normal"], b.inputs["Normal"])


def sep(nt, vec):
    n = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(vec, n.inputs[0])
    return n.outputs


def mat_plain(name, color, rough=0.6, sheen=0.0, emit=None, strength=0.0, grain=0.0):
    m, nt, b = new_mat(name)
    if grain:
        f = noise(nt, coords(nt), 30.0, 6.0)
        put(nt, b.inputs["Base Color"], mix(nt, math_(nt, "MULTIPLY", f, grain), color, shade(color, 0.8)))
        bump(nt, b, f, 0.08)
    else:
        b.inputs["Base Color"].default_value = col(color)
    b.inputs["Roughness"].default_value = rough
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
    if emit:
        b.inputs["Emission Color"].default_value = col(emit)
        b.inputs["Emission Strength"].default_value = strength
    return m


def mat_wood(name, color, dark, axis="x"):
    m, nt, b = new_mat(name)
    stretch = {"x": (0.35, 9, 9), "y": (9, 0.35, 9), "z": (9, 9, 0.35)}[axis]
    v = coords(nt, scale=stretch)
    f = noise(nt, v, 1.6, 8.0, 0.55, 2.5)
    rings = math_(nt, "FRACT", math_(nt, "MULTIPLY", f, 7.0))
    c = ramp(nt, rings, [(0.0, shade(color, 1.08)), (0.55, color), (1.0, dark)])
    put(nt, b.inputs["Base Color"], c)
    b.inputs["Roughness"].default_value = 0.45
    bump(nt, b, rings, 0.05)
    return m


def mat_planks(name, color):
    m, nt, b = new_mat(name)
    v = coords(nt, rot=(0, 0, 0.3))
    br = nt.nodes.new("ShaderNodeTexBrick")
    nt.links.new(v, br.inputs["Vector"])
    br.offset, br.offset_frequency = 0.5, 1
    br.inputs["Color1"].default_value = col(color)
    br.inputs["Color2"].default_value = shade(color, 0.78)
    br.inputs["Mortar"].default_value = shade(color, 0.35)
    br.inputs["Scale"].default_value = 1.7
    br.inputs["Mortar Size"].default_value = 0.004
    br.inputs["Brick Width"].default_value = 1.4
    br.inputs["Row Height"].default_value = 0.17
    grain = noise(nt, coords(nt, scale=(0.4, 10, 10), rot=(0, 0, 0.3)), 2.0, 8.0, 0.6, 2.0)
    g = math_(nt, "MULTIPLY", math_(nt, "FRACT", math_(nt, "MULTIPLY", grain, 6.0)), 0.18)
    put(nt, b.inputs["Base Color"], mix(nt, g, br.outputs["Color"], shade(color, 0.6)))
    b.inputs["Roughness"].default_value = 0.5
    bump(nt, b, math_(nt, "SUBTRACT", 1.0, br.outputs["Fac"]), 0.4)
    return m


def mat_wall(name, p):
    m, nt, b = new_mat(name)
    v = coords(nt)
    blot = noise(nt, v, 1.2, 6.0, 0.6)
    base = p["wall"]
    if p["wall_finish"] == "stripes":
        g = nt.nodes.new("ShaderNodeTexGradient")
        g.gradient_type = "RADIAL"
        nt.links.new(v, g.inputs["Vector"])
        s = math_(nt, "GREATER_THAN", math_(nt, "FRACT", math_(nt, "MULTIPLY", g.outputs["Fac"], 64.0)), 0.5)
        base = mix(nt, s, p["wall"], p["wall_stripe"])
    c = mix(nt, math_(nt, "MULTIPLY", blot, 0.35), base, shade(p["wall"], 0.82))
    put(nt, b.inputs["Base Color"], c)
    b.inputs["Roughness"].default_value = 0.92
    bump(nt, b, noise(nt, v, 45.0, 4.0), 0.06)
    return m


def mat_panels(name, color):
    m, nt, b = new_mat(name)
    g = nt.nodes.new("ShaderNodeTexGradient")
    g.gradient_type = "RADIAL"
    nt.links.new(coords(nt), g.inputs["Vector"])
    groove = math_(nt, "LESS_THAN", math_(nt, "FRACT", math_(nt, "MULTIPLY", g.outputs["Fac"], 44.0)), 0.035)
    put(nt, b.inputs["Base Color"], mix(nt, groove, color, shade(color, 0.6)))
    b.inputs["Roughness"].default_value = 0.6
    bump(nt, b, math_(nt, "SUBTRACT", 1.0, groove), 0.3)
    return m


def mat_rug(name, center, edge):
    m, nt, b = new_mat(name)
    v = coords(nt)
    vm = nt.nodes.new("ShaderNodeVectorMath")
    vm.operation = "LENGTH"
    nt.links.new(v, vm.inputs[0])
    r = math_(nt, "DIVIDE", vm.outputs["Value"], 1.6)
    c = ramp(
        nt,
        r,
        [(0.0, center), (0.53, edge), (0.575, shade(center, 1.06)), (0.81, edge), (0.906, center), (1.0, center)],
        "CONSTANT",
    )
    fib = noise(nt, v, 160.0, 2.0)
    put(nt, b.inputs["Base Color"], mix(nt, math_(nt, "MULTIPLY", fib, 0.25), c, (0, 0, 0, 1)))
    b.inputs["Roughness"].default_value = 0.95
    b.inputs["Sheen Weight"].default_value = 0.6
    bump(nt, b, fib, 0.25)
    return m


def mat_gingham(name, a, bcol, scale=9.0):
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    sx = math_(nt, "GREATER_THAN", math_(nt, "FRACT", math_(nt, "MULTIPLY", xyz["X"], scale)), 0.5)
    sz = math_(nt, "GREATER_THAN", math_(nt, "FRACT", math_(nt, "MULTIPLY", xyz["Z"], scale)), 0.5)
    sy = math_(nt, "GREATER_THAN", math_(nt, "FRACT", math_(nt, "MULTIPLY", xyz["Y"], scale)), 0.5)
    f = math_(nt, "MULTIPLY", math_(nt, "ADD", math_(nt, "MAXIMUM", sx, sy), sz), 0.5)
    blend = tuple((x + y) / 2 for x, y in zip(lin(a), lin(bcol)))
    put(nt, b.inputs["Base Color"], ramp(nt, f, [(0.0, bcol), (0.25, blend), (0.75, a)], "CONSTANT"))
    b.inputs["Roughness"].default_value = 0.85
    b.inputs["Sheen Weight"].default_value = 0.5
    return m


def mat_canvas(name, colors):
    m, nt, b = new_mat(name)
    v = coords(nt)
    f = noise(nt, v, 3.0, 5.0, 0.6, 1.5)
    put(nt, b.inputs["Base Color"], ramp(nt, f, [(0.3, colors[0]), (0.45, colors[1]), (0.58, colors[2]), (0.7, colors[3])]))
    b.inputs["Roughness"].default_value = 0.9
    return m


def mat_view(name, kind, strength):
    m, nt, b = new_mat(name)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    nt.nodes.remove(b)
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    em.inputs["Strength"].default_value = strength
    v = coords(nt, loc=(0, 0, -2.0))  # centre the view on the window
    xyz = sep(nt, v)
    if kind == "meadow":
        sky = [(0.0, "#fbf0d6"), (0.45, "#d6e8ec"), (1.0, "#a9d3ea")]
        hills = ["#a9c98f", "#86b06f"]
    else:
        sky = [(0.0, "#c28fa8"), (0.35, "#6c5f8f"), (1.0, "#26305a")]
        hills = ["#b9c3dc", "#e8edf6"]
    h = math_(nt, "DIVIDE", math_(nt, "ADD", xyz["Z"], 0.3), 2.0)
    c = ramp(nt, h, sky)
    for i, (base, amp, freq) in enumerate([(-0.28, 0.5, 0.7), (-0.62, 0.35, 1.1)]):
        cx = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(math_(nt, "MULTIPLY", xyz["X"], freq), cx.inputs[0])
        cx.inputs[1].default_value = 3.0 + i * 7
        f = noise(nt, cx.outputs[0], 1.0, 2.0)
        top = math_(nt, "ADD", math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", f, 0.5), amp), base)
        c = mix(nt, math_(nt, "LESS_THAN", xyz["Z"], top), c, hills[i])
    if kind != "meadow":  # snowflakes
        vo = nt.nodes.new("ShaderNodeTexVoronoi")
        nt.links.new(v, vo.inputs["Vector"])
        vo.inputs["Scale"].default_value = 9.0
        c = mix(nt, math_(nt, "LESS_THAN", vo.outputs["Distance"], 0.045), c, "#ffffff")
    nt.links.new(c, em.inputs["Color"])
    return m


def mat_cookie(name):
    m, nt, b = new_mat(name)
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    nt.links.new(coords(nt), vo.inputs["Vector"])
    vo.inputs["Scale"].default_value = 60.0
    chip = math_(nt, "LESS_THAN", vo.outputs["Distance"], 0.18)
    put(nt, b.inputs["Base Color"], mix(nt, chip, "#d8a467", "#4a2a1a"))
    b.inputs["Roughness"].default_value = 0.8
    return m


class Mats:
    def __init__(self, p):
        self.p = p
        self.wood_x = mat_wood("Wood X", p["wood"], p["wood_dark"], "x")
        self.wood_y = mat_wood("Wood Y", p["wood"], p["wood_dark"], "y")
        self.wood_z = mat_wood("Wood Z", p["wood"], p["wood_dark"], "z")
        self.dark_z = mat_wood("Dark wood", p["wood_dark"], shade(p["wood_dark"], 0.6), "z")
        self.planks = mat_planks("Floor planks", p["floor"])
        self.wall = mat_wall("Wall", p)
        self.panels = mat_panels("Wainscot", p["trim"])
        self.trim = mat_plain("Trim", p["trim"], 0.7)
        self.paint = mat_plain("Window paint", p["window_paint"], 0.4)
        self.view = mat_view("Window view", p["view"], 1.25 if p["view"] == "meadow" else 1.1)
        self.rug = mat_rug("Rug", p["rug"], p["rug_edge"])
        kind, a, b = p["curtain"]
        self.curtain = mat_gingham("Curtain", a, b, 9.0) if kind == "gingham" else mat_plain("Curtain", a, 0.85, 0.5, grain=0.6)
        self.cushion = mat_plain("Cushion", p["rug_edge"], 0.9, 0.6, grain=0.4)
        self.books = [mat_plain(f"Book {i}", c, 0.7) for i, c in enumerate(p["books"])]
        self.pages = mat_plain("Pages", "#f3ead6", 0.9)
        self.mugs = [mat_plain(f"Mug {i}", c, 0.3) for i, c in enumerate(p["mug"])]
        self.drink = mat_plain("Drink", p["drink"], 0.2)
        self.pot = mat_plain("Plant pot", p["plant_pot"], 0.75, grain=0.5)
        self.soil = mat_plain("Soil", "#3b2a1e", 1.0, grain=1.0)
        self.leaf = mat_plain("Leaf", p["leaf"], 0.5)
        self.leaf2 = mat_plain("Leaf light", shade(p["leaf"], 1.25), 0.5)
        self.shade = mat_plain("Lamp shade", p["lamp_shade"], 0.8, 0.3, emit=p["lamp_shade"], strength=2.5)
        self.bulb = mat_plain("Bulb", "#fff6e0", 0.2, emit="#ffe2b0", strength=25.0)
        self.brass = mat_plain("Brass", "#b8925a", 0.35)
        self.ceiling = mat_plain("Ceiling", p["trim"], 0.9)
        self.canvas = mat_canvas("Painting", p["canvas"])
        self.paper = mat_plain("Paper", "#f7f1e3", 0.9)
        self.ink = mat_plain("Ink", "#1f2a3a", 0.15)
        self.ceramic = mat_plain("Ceramic", "#f6ead6", 0.3)
        self.cookie = mat_cookie("Cookie")
        self.marsh = mat_plain("Marshmallow", "#fff8f0", 0.7)
        self.tin = mat_plain("Tin", p["books"][0], 0.35)
        self.armchair = mat_plain("Armchair fabric", p.get("armchair", p["rug"]), 0.9, 0.7, grain=0.5)
        self.throw = mat_gingham("Throw", p["curtain"][1], "#f6ead6", 14.0)
        self.wire = mat_plain("Wire", "#2f3a2a", 0.5)
        self.fairy = [mat_plain(f"Fairy {i}", c, 0.3, emit=c, strength=14.0) for i, c in enumerate(["#ffd08a", "#ffb3a0", "#fff1c9"])]


# ---------------------------------------------------------------- the room shell


def arc_surface(name, radius, heights, mat, grp="shell", hole=None, segs=128):
    """Inward-facing curved wall over the back half (Blender +Y). hole=(x_half, z0, z1)."""
    phis = [math.pi * i / segs for i in range(segs + 1)]
    if hole:
        a = math.acos(hole[0] / radius)
        phis = sorted(set(phis + [a, math.pi - a]))
    bm = bmesh.new()
    grid = [[bm.verts.new((radius * math.cos(p), radius * math.sin(p), z)) for z in heights] for p in phis]
    for i in range(len(phis) - 1):
        xm = radius * math.cos((phis[i] + phis[i + 1]) / 2)
        for j in range(len(heights) - 1):
            zm = (heights[j] + heights[j + 1]) / 2
            if hole and abs(xm) < hole[0] and hole[1] < zm < hole[2]:
                continue
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    return from_bm(name, bm, mat, grp)


def arc_points(radius, z, a0=0.0, a1=math.pi, n=96):
    return [(radius * math.cos(a0 + (a1 - a0) * i / n), radius * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)]


def curtain(name, x0, x1, mat, mirror=False):
    """A hanging panel with folds, gathered at a tie-back."""
    nx, nz = 48, 36
    top, bottom, tie = 3.2, 0.86, 1.15
    bm = bmesh.new()
    rows = []
    for j in range(nz + 1):
        z = bottom + (top - bottom) * j / nz
        gather = 1 - 0.45 * math.exp(-(((z - tie) / 0.45) ** 2))
        row = []
        for i in range(nx + 1):
            u = i / nx
            # gather toward the outer edge
            outer = x0 if not mirror else x1
            x = outer + (x0 + (x1 - x0) * u - outer) * gather
            y = 0.035 * math.sin(u * math.pi * 7) * (1.2 - 0.4 * gather)
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    o = from_bm(name, bm, mat, "shell")
    s = o.modifiers.new("Thickness", "SOLIDIFY")
    s.thickness = 0.01
    return o


def build_shell(m, p):
    objs = []
    # round floor platform: plank top + dark wood rim, no bottom
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=128, radius1=R + 0.1, radius2=R + 0.2, depth=0.2)
    xf(bm, at=(0, 0, -0.1))
    for f in list(bm.faces):
        if f.normal.z < -0.5:
            bm.faces.remove(f)
        else:
            f.material_index = 0 if f.normal.z > 0.5 else 1
    objs.append(from_bm("Floor", bm, [m.planks, m.dark_z], "shell", bevel=0.02))

    objs.append(arc_surface("Wall", R, [0, WIN_B, 1.5, 2.0, 2.5, WIN_T, WALL_H], m.wall, "walls", hole=(WIN_W / 2, WIN_B, WIN_T)))
    objs.append(arc_surface("Wainscot", R - 0.03, [0, 0.9], m.panels, "walls"))
    objs.append(tube("Chair rail", arc_points(R - 0.05, 0.9), 0.03, m.wood_x, "shell"))
    objs.append(tube("Crown", arc_points(R - 0.03, WALL_H - 0.02), 0.06, m.wood_x, "shell"))
    objs.append(tube("Base rail", arc_points(R - 0.04, 0.03), 0.035, m.dark_z, "shell"))

    # window: reveal (jambs), painted frame, mullions, sill, and the painted view outside
    yj = R + 0.05
    objs += [
        box("Jamb top", (WIN_W + 0.1, 0.4, 0.05), (0, yj, WIN_T + 0.025), m.trim, 0.005, grp="shell"),
        box("Jamb L", (0.05, 0.4, WIN_T - WIN_B), (-WIN_W / 2 - 0.025, yj, (WIN_T + WIN_B) / 2), m.trim, 0.005, grp="shell"),
        box("Jamb R", (0.05, 0.4, WIN_T - WIN_B), (WIN_W / 2 + 0.025, yj, (WIN_T + WIN_B) / 2), m.trim, 0.005, grp="shell"),
        box("Sill", (WIN_W + 0.36, 0.34, 0.06), (0, R - 0.08, WIN_B - 0.03), m.wood_x, 0.012, grp="shell"),
    ]
    fy, wc = R - 0.06, (WIN_T + WIN_B) / 2
    for name, size, at in [
        ("Frame top", (WIN_W + 0.16, 0.1, 0.09), (0, fy, WIN_T)),
        ("Frame bottom", (WIN_W + 0.16, 0.1, 0.07), (0, fy, WIN_B + 0.02)),
        ("Frame L", (0.08, 0.1, WIN_T - WIN_B), (-WIN_W / 2, fy, wc)),
        ("Frame R", (0.08, 0.1, WIN_T - WIN_B), (WIN_W / 2, fy, wc)),
        ("Mullion", (0.045, 0.06, WIN_T - WIN_B), (0, fy + 0.02, wc)),
        ("Transom", (WIN_W, 0.06, 0.045), (0, fy + 0.02, WIN_B + (WIN_T - WIN_B) * 0.68)),
    ]:
        objs.append(box(name, size, at, m.paint, 0.008, grp="shell"))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
    xf(bm, (2.4, 1.7, 1), [("X", math.pi / 2)], (0, R + 0.8, wc))
    view = from_bm("Window view", bm, m.view, "shell", smooth=False)
    view.visible_shadow = False  # let the sun shine through it
    objs.append(view)

    # curtains on a rod
    objs.append(curtain("Curtain L", -1.75, -1.08, m.curtain))
    objs[-1].location.y = 3.86
    objs.append(curtain("Curtain R", 1.08, 1.75, m.curtain, mirror=True))
    objs[-1].location.y = 3.86
    objs.append(cyl("Curtain rod", 0.018, 0.018, 3.7, (0, 3.83, 3.25), m.brass, 16, rot=[("Y", math.pi / 2)], grp="shell"))
    for s in (-1, 1):
        objs.append(sphere("Rod end", 0.04, (s * 1.86, 3.83, 3.25), m.brass, grp="shell"))
        objs.append(cyl("Tie-back", 0.012, 0.012, 0.36, (s * 1.62, 3.84, 1.15), m.brass, 12, rot=[("Y", math.pi / 2)], grp="shell"))

    # paintings on the curved wall
    for x, y, w, h in [(-1.95, 2.35, 0.55, 0.42), (2.15, 2.55, 0.38, 0.48)]:
        zt = -math.sqrt(R * R - x * x) + 0.03
        parts = [
            box("Frame", (w, 0.035, h), (0, 0, 0), m.dark_z, 0.008),
            box("Painting", (w - 0.08, 0.01, h - 0.08), (0, -0.02, 0), m.canvas, 0.0),
        ]
        for o in parts:
            o["grp"] = "shell"
        objs += place(parts, T(x, y, zt), face_center(x, zt))

    # ceiling: shades the room from the sun (only light through the window). Not exported.
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=64, radius=R + 0.4)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    xf(bm, at=(0, 0, WALL_H + 0.02))
    ceil = from_bm("Ceiling", bm, m.ceiling, "skip", smooth=False)
    ceil.visible_camera = False
    objs.append(ceil)
    return objs


# ---------------------------------------------------------------- furniture (front faces -Y)


def desk(m):
    o = [box("Desk top", (1.4, 0.7, 0.05), (0, 0, 0.795), m.wood_x, 0.012)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(cyl("Desk leg", 0.025, 0.035, 0.77, (sx * 0.62, sy * 0.28, 0.385), m.wood_z, 12))
        o.append(box("Apron", (0.03, 0.56, 0.08), (sx * 0.635, 0, 0.73), m.wood_y, 0.005))
    o.append(box("Apron", (1.24, 0.03, 0.08), (0, 0.31, 0.73), m.wood_x, 0.005))
    o.append(box("Drawer", (0.5, 0.04, 0.13), (0.34, -0.32, 0.705), m.wood_x, 0.01))
    o.append(box("Drawer L", (0.5, 0.04, 0.13), (-0.34, -0.32, 0.705), m.wood_x, 0.01))
    for x in (0.34, -0.34):
        o.append(sphere("Knob", 0.02, (x, -0.35, 0.705), m.brass, seg=12))
    return o


def chair(m):
    o = [
        box("Seat", (0.46, 0.44, 0.045), (0, 0, 0.46), m.wood_x, 0.015),
        box("Seat cushion", (0.41, 0.39, 0.05), (0, 0.01, 0.505), m.cushion, 0.022, segs=4),
        box("Back rail", (0.44, 0.035, 0.09), (0, -0.19, 0.95), m.wood_x, 0.014),
        box("Back rail low", (0.4, 0.03, 0.05), (0, -0.19, 0.62), m.wood_x, 0.01),
    ]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(cyl("Chair leg", 0.017, 0.022, 0.46, (sx * 0.19, sy * 0.18, 0.23), m.wood_z, 10))
        o.append(cyl("Back post", 0.02, 0.02, 0.52, (sx * 0.19, -0.19, 0.73), m.wood_z, 10))
    for x in (-0.09, 0, 0.09):
        o.append(box("Slat", (0.035, 0.02, 0.29), (x, -0.19, 0.78), m.wood_z, 0.006))
    return o


def books_row(m, rnd, x0, x1, z, depth, max_h, prefix="Book"):
    o, x = [], x0
    while x < x1 - 0.03:
        w = rnd.uniform(0.025, 0.055)
        h = rnd.uniform(0.6, 1.0) * max_h
        if rnd.random() < 0.12 and x + 0.12 < x1:  # a leaning book, then a gap
            o.append(box(prefix, (w, depth, h), (x + 0.06, 0, z + h / 2 - 0.02), rnd.choice(m.books), 0.004, rot=[("Y", 0.32)]))
            x += 0.15
            continue
        o.append(box(prefix, (w, depth, h), (x + w / 2, rnd.uniform(-0.02, 0.01), z + h / 2), rnd.choice(m.books), 0.004))
        x += w + 0.004
    return o


def bookshelf(m, rnd):
    o = [box("Shelf back", (0.87, 0.015, 1.78), (0, 0.152, 0.9), m.dark_z, 0.003)]
    for sx in (-1, 1):
        o.append(box("Shelf side", (0.03, 0.32, 1.8), (sx * 0.435, 0, 0.9), m.wood_z, 0.008))
    levels = [0.05, 0.48, 0.91, 1.34, 1.785]
    for z in levels:
        o.append(box("Shelf", (0.84, 0.32, 0.03), (0, 0, z), m.wood_x, 0.006))
    # No books: the shelf starts empty and fills with one book per brave start (added live in the app).
    # a tiny plant and a keepsake box on the second shelf
    o.append(cyl("Small pot", 0.045, 0.06, 0.09, (0.27, 0, 0.54), m.pot, 16))
    for k in range(7):
        a = k * 2.4
        o.append(sphere("Small leaf", 0.03, (0.27 + 0.03 * math.cos(a), 0.03 * math.sin(a), 0.6 + 0.01 * k), m.leaf, (0.8, 1.6, 0.4), [("X", 0.6), ("Z", a)], 10))
    o.append(box("Keepsake box", (0.16, 0.14, 0.09), (0.25, -0.02, 1.4), m.tin, 0.01))
    return o


def floor_lamp(m):
    return [
        cyl("Lamp base", 0.26, 0.22, 0.05, (0, 0, 0.025), m.dark_z, 32),
        cyl("Lamp pole", 0.022, 0.022, 1.56, (0, 0, 0.81), m.brass, 12),
        cyl("Lamp shade", 0.32, 0.18, 0.36, (0, 0, 1.63), m.shade, 48, caps=False),
        sphere("Lamp bulb", 0.05, (0, 0, 1.56), m.bulb),
    ]


def plant(m, rnd):
    o = [
        cyl("Pot", 0.12, 0.17, 0.28, (0, 0, 0.14), m.pot, 32),
        cyl("Pot rim", 0.175, 0.18, 0.035, (0, 0, 0.285), m.pot, 32),
        cyl("Soil", 0.155, 0.155, 0.01, (0, 0, 0.27), m.soil, 24, bevel=0),
    ]
    for i in range(18):
        a = i * 2.39996
        e = 0.35 + 0.9 * (i / 18) + rnd.uniform(-0.1, 0.1)
        ln = rnd.uniform(0.16, 0.3)
        o.append(
            sphere("Leaf", 1.0, (0, ln / 2, 0), m.leaf if i % 3 else m.leaf2, (0.055, ln / 2, 0.01), seg=12)
        )
        bm_obj = o[-1]
        bm_obj.matrix_world = Matrix.Translation((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), 0.28)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(e, 4, "X")
    return o


def rug(m):
    return [cyl("Rug", 1.55, 1.55, 0.015, (0, 0, 0.0075), m.rug, 128, bevel=0.004)]


def book_stack(m, rnd, n):
    o, z = [], 0.0
    for i in range(n):
        h = rnd.uniform(0.03, 0.05)
        w, d = rnd.uniform(0.17, 0.23), rnd.uniform(0.22, 0.28)
        rz = rnd.uniform(-0.18, 0.18)
        o.append(box("Book", (w, d, h), (rnd.uniform(-0.015, 0.015), rnd.uniform(-0.015, 0.015), z + h / 2), rnd.choice(m.books), 0.005, rot=[("Z", rz)]))
        # page block peeking out on the open side
        o.append(box("Pages", (w - 0.012, d - 0.02, h * 0.72), (0, 0, z + h / 2), m.pages, 0.002, rot=[("Z", rz)]))
        o[-1].location.x += 0.008
        z += h
    return o


def mug(m, idx, marshmallows=False):
    c = m.mugs[idx % len(m.mugs)]
    o = [
        cyl("Mug", 0.06, 0.065, 0.15, (0, 0, 0.075), c, 24),
        cyl("Mug band", 0.0655, 0.0665, 0.03, (0, 0, 0.09), m.mugs[(idx + 1) % len(m.mugs)], 24, bevel=0),
        cyl("Drink", 0.058, 0.058, 0.004, (0, 0, 0.14), m.drink, 20, bevel=0),
        tube("Mug handle", [(0.062 + 0.035 * math.cos(t), 0, 0.08 + 0.035 * math.sin(t)) for t in [math.radians(a) for a in range(-80, 81, 10)]], 0.011, c),
        empty("steam", (0, 0, 0.17)),
    ]
    if marshmallows:
        for k in range(3):
            o.append(box("Marshmallow", (0.02, 0.02, 0.018), (0.02 * math.cos(k * 2.1), 0.02 * math.sin(k * 2.1), 0.147), m.marsh, 0.004, rot=[("Z", k)]))
    return o


def ink_and_papers(m, rnd):
    o = []
    for i in range(4):
        o.append(box("Paper", (0.21, 0.297, 0.002), (rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02), 0.001 + i * 0.002), m.paper, 0, rot=[("Z", rnd.uniform(-0.25, 0.25))]))
    o += [
        cyl("Ink bottle", 0.04, 0.036, 0.06, (0.17, 0.1, 0.03), m.ink, 20),
        cyl("Ink neck", 0.018, 0.018, 0.025, (0.17, 0.1, 0.07), m.ink, 16),
        cyl("Ink cap", 0.021, 0.021, 0.015, (0.17, 0.1, 0.09), m.brass, 16),
        cyl("Pen", 0.005, 0.005, 0.17, (-0.02, -0.03, 0.014), m.dark_z, 10, rot=[("Y", math.pi / 2), ("Z", 0.5)]),
    ]
    return o


def cocoa_treats(m, rnd):
    o = [cyl("Plate", 0.15, 0.17, 0.015, (0, 0, 0.0075), m.ceramic, 40)]
    for k in range(4):
        a = k * 1.6 + 0.3
        o.append(cyl("Cookie", 0.045, 0.045, 0.012, (0.07 * math.cos(a), 0.07 * math.sin(a), 0.022 + 0.004 * k), m.cookie, 20, rot=[("X", rnd.uniform(-0.15, 0.15))]))
    o += [
        cyl("Treat tin", 0.07, 0.07, 0.16, (0.25, 0.12, 0.08), m.tin, 28),
        cyl("Tin lid", 0.074, 0.074, 0.025, (0.25, 0.12, 0.17), m.ceramic, 28),
    ]
    return o


def armchair(m):
    """The one-person sofa in the corner. Fabric parts are grouped as "sofa" so the app can recolour them."""
    f = m.armchair
    o = [
        box("Chair base", (0.86, 0.78, 0.3), (0, 0, 0.26), f, 0.06, segs=4, grp="sofa"),
        box("Seat cushion", (0.62, 0.62, 0.13), (0, -0.05, 0.47), f, 0.05, segs=4, grp="sofa"),
        box("Chair back", (0.86, 0.2, 0.62), (0, 0.3, 0.7), f, 0.07, segs=4, grp="sofa"),
        box("Back cushion", (0.6, 0.14, 0.42), (0, 0.17, 0.72), f, 0.06, segs=4, grp="sofa"),
        box("Pillow", (0.3, 0.12, 0.3), (0.18, 0.08, 0.65), m.ceramic, 0.06, rot=[("Z", 0.35), ("Y", 0.2)], segs=4),
        box("Throw top", (0.22, 0.5, 0.02), (-0.39, -0.02, 0.715), m.throw, 0.008),
        box("Throw side", (0.02, 0.5, 0.36), (-0.5, -0.02, 0.54), m.throw, 0.008),
    ]
    for sx in (-1, 1):
        o.append(box("Arm", (0.14, 0.78, 0.3), (sx * 0.39, 0, 0.55), f, 0.06, segs=4, grp="sofa"))
        for sy in (-1, 1):
            o.append(cyl("Chair foot", 0.025, 0.03, 0.1, (sx * 0.35, sy * 0.32, 0.05), m.dark_z, 12))
    return o


def fairy_lights(m):
    pts, bulbs = [], []
    pins = [0.12 * math.pi + i * 0.12 for i in range(int(0.76 * math.pi / 0.12) + 1)]
    r, zt = R - 0.12, WALL_H - 0.22
    for a0, a1 in zip(pins, pins[1:]):
        for k in range(12):
            t = k / 12
            a = a0 + (a1 - a0) * t
            pts.append((r * math.cos(a), r * math.sin(a), zt - 0.11 * 4 * t * (1 - t)))
    o = [tube("Fairy wire", pts, 0.004, m.wire, res=1)]
    for i, p in enumerate(pts[::3]):
        bulbs.append(sphere("Fairy bulb", 0.022, (p[0] * 0.995, p[1] * 0.995, p[2] - 0.03), m.fairy[i % 3], (1, 1, 1.35), seg=10))
    return o + bulbs


def sill_plant(m):
    o = [cyl("Sill pot", 0.06, 0.075, 0.09, (0.62, R - 0.12, WIN_B + 0.045), m.pot, 20)]
    for k in range(8):
        a = k * 0.785
        o.append(sphere("Succulent", 0.03, (0.62 + 0.03 * math.cos(a), R - 0.12 + 0.03 * math.sin(a), WIN_B + 0.11), m.leaf2, (0.7, 1.4, 0.5), [("X", 0.9), ("Z", a + math.pi / 2)], 10))
    for o_ in o:
        o_["grp"] = "shell"
    return o


def build_props(m, p):
    rnd = random.Random(7)
    ex = p["extras"]
    place(rug(m), T(0, 0, -1.4), 0.3)
    place(desk(m), T(0, 0, -3.35))
    place(chair(m), T(0.15, 0, -2.6), -0.15)
    place(bookshelf(m, rnd), T(3.0, 0, -2.55), face_center(3.0, -2.55))
    lamp = place(floor_lamp(m), T(-2.75, 0, -2.55))
    for o in lamp:
        o["grp"] = "lamp"
    place(plant(m, rnd), T(-1.55, 0, -3.45), 0, 1.3)
    sill_plant(m)
    d = T(0, 0.82, -3.35)
    place(book_stack(m, rnd, 4), d + Vector((0.62, 0.05, 0)), 0.2)
    place(mug(m, 0, ex["cocoa_treats"]), d + Vector((0.28, -0.2, 0)))
    if ex["ink_and_papers"]:
        place(ink_and_papers(m, rnd), d + Vector((-0.32, -0.02, 0)), 0.15)
    if ex["cocoa_treats"]:
        place(cocoa_treats(m, rnd), d + Vector((-0.42, 0.02, 0)))
        place(mug(m, 1, True), d + Vector((-0.05, -0.22, 0)))
    # starter room (feature list): one-person sofa in the corner for every style
    place(armchair(m), T(-2.4, 0, -0.9), face_center(-2.4, -0.9))
    if ex["fairy_lights"]:
        fairy_lights(m)


# ---------------------------------------------------------------- lights, render, bake


def light(name, kind, color, energy, at, aim=None, size=None):
    ld = bpy.data.lights.new(name, kind)
    ld.color = col(color)[:3]
    ld.energy = energy
    if kind == "SUN":
        ld.angle = math.radians(2.5)
    if kind == "AREA" and size:
        ld.shape, ld.size, ld.size_y = "RECTANGLE", size[0], size[1]
    if kind == "POINT":
        ld.shadow_soft_size = 0.06
    o = bpy.data.objects.new(name, ld)
    COLL.objects.link(o)
    o.location = at
    if aim is not None:
        o.rotation_euler = Vector(aim).to_track_quat("-Z", "Y").to_euler()
    return o


def setup_scene(p):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        cy.device = "GPU"
    except Exception as e:  # CPU is fine, just slower
        print("GPU unavailable:", e)
    cy.samples = SAMPLES
    cy.sample_clamp_indirect = 4.0
    cy.max_bounces = 6
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.exposure = p["exposure"]
    w = bpy.data.worlds.new("World")
    sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = col(p["world"][0])
    bg.inputs["Strength"].default_value = p["world"][1]

    light("Sun", "SUN", p["sun"][0], p["sun"][1], (0, 8, 6), aim=(0.28, -0.85, -0.5))
    light("Fill", "AREA", p["fill"][0], p["fill"][1], (0, -1.2, 3.35), aim=(0, 0.25, -1), size=(4.5, 2.5))
    lamp_light = light("Lamp light", "POINT", p["lamp"][0], p["lamp"][1], T(-2.75, 1.58, -2.55))
    cam_d = bpy.data.cameras.new("Camera")
    cam_d.sensor_fit, cam_d.angle_y = "VERTICAL", math.radians(45)
    cam = bpy.data.objects.new("Camera", cam_d)
    COLL.objects.link(cam)
    cam.location = T(0, 2.3, 4.6)
    cam.rotation_euler = (T(0, 1.25, -1.8) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    return lamp_light


def render_preview(style):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1200, 750
    sc.cycles.samples, sc.cycles.use_denoising = 48, True
    sc.render.image_settings.file_format = "JPEG"
    sc.render.filepath = os.path.join(RENDER_DIR, f"{style}-preview.jpg")
    bpy.ops.render.render(write_still=True)
    sc.cycles.samples = SAMPLES


def join_group(name, grp):
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.get("grp") == grp]
    deps = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.modifiers:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(deps))
            o.modifiers.clear()
            o.data = me
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    o = objs[0]
    o.name = o.data.name = name
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UV")
    return o


def unwrap(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002)
    bpy.ops.uv.pack_islands(rotate=True, margin=0.003)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(objs, img):
    for o in objs:
        for mt in o.data.materials:
            n = mt.node_tree.nodes.get("BAKE") or mt.node_tree.nodes.new("ShaderNodeTexImage")
            n.name, n.image = "BAKE", img
            mt.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(
        type="COMBINED",
        pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "EMIT"},
        margin=8,
        margin_type="EXTEND",
        use_clear=True,
    )


def save_jpg(img, path):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 88
    img.save_render(path, scene=sc)


def baked_material(name, path):
    m, nt, b = new_mat(name)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path)
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 0.0
    return m


def build(style):
    global COLL
    p = PALETTES[style]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    COLL = bpy.context.scene.collection
    m = Mats(p)
    build_shell(m, p)
    build_props(m, p)
    lamp_light = setup_scene(p)
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{style}.blend"), compress=True)
    print(f"[{style}] saved .blend")
    if PREVIEW:
        os.makedirs(RENDER_DIR, exist_ok=True)
        render_preview(style)
        print(f"[{style}] preview rendered")
    if not BAKE:
        return

    shell, props, lamp = join_group("Shell", "shell"), join_group("Props", "props"), join_group("Lamp", "lamp")
    walls, sofa = join_group("Walls", "walls"), join_group("Sofa", "sofa")
    unwrap([shell, walls])
    unwrap([props, lamp, sofa])
    os.makedirs(MODEL_DIR, exist_ok=True)
    out = {}
    for state in ("on", "off"):
        on = state == "on"
        lamp_light.hide_render = not on
        m.shade.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.5 if on else 0.0
        m.bulb.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 25.0 if on else 0.0
        for part, objs in (("shell", [shell, walls]), ("props", [props, lamp, sofa])):
            img = bpy.data.images.new(f"{style}-{part}-{state}", SIZE, SIZE, alpha=False, float_buffer=True)
            bake(objs, img)
            path = os.path.join(MODEL_DIR, f"{style}-{part}-lamp-{state}.jpg")
            save_jpg(img, path)
            out[(part, state)] = path
            print(f"[{style}] baked {part} lamp {state}")

    for o, part in ((shell, "shell"), (walls, "shell"), (props, "props"), (lamp, "props"), (sofa, "props")):
        o.data.materials.clear()
        o.data.materials.append(baked_material(f"{style}-{part}", out[(part, "on")]))
        o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
        if "pc" in o.data.attributes:
            o.data.attributes.remove(o.data.attributes["pc"])
    bpy.ops.object.select_all(action="DESELECT")
    for i, o in enumerate([x for x in bpy.context.scene.objects if x.get("grp") == "marker"]):
        o.name = f"steam_{i}"
        o.select_set(True)
    for o in (shell, walls, props, lamp, sofa):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(MODEL_DIR, f"{style}.glb"),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_image_format="AUTO",
        export_cameras=False,
        export_lights=False,
    )
    # the GLB carries the lamp-on atlases; the lamp-on jpgs are only needed by the GLB
    for part in ("shell", "props"):
        os.remove(out[(part, "on")])
    print(f"[{style}] exported glb")


for s in STYLES:
    build(s)
