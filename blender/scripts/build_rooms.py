"""Build Elysium's study room in Blender, one scene per style, fully from code.

Run headless from the repo root (see blender/README.md):

    /Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py -- [cabin] [parisian]
        [--preview]          also render a preview still to blender/renders/
        [--no-bake]          stop after saving the .blend (fast, for layout work)
        [--samples 384]      Cycles samples for the light bake
        [--size 2048]        bake atlas size in pixels

What it does, per style:
  1. models the house shell for the style (the Cabin, or the Parisian apartment on the same
     footprint) and the basic room (bevelled furniture, straight pleated curtains, rug, empty
     shelf) with procedural PBR materials (wood grain, planks, herringbone parquet, limestone,
     zinc, toile, fabric sheen). Every piece is a closed solid with no shared face planes;
     check_overlaps.py proves it on the saved .blend
  2. lights it (sun through the window, warm floor lamp, soft fill)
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

WIN_W, WIN_B, WIN_T = 2.1, 0.95, 3.05  # window width, bottom, top
GLOW = {"fairy": 30.0, "flame": 40.0, "wax": 0.6}  # emission strengths of the warm extras, lamp on
GLOW_LIGHTS = []  # small warm point lights for the extras, off with the lamp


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
    c = col(h)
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
    v = coords(nt, rot=(0, 0, math.pi / 2))  # boards run front to back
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
    grain = noise(nt, coords(nt, scale=(10, 0.4, 10)), 2.0, 8.0, 0.6, 2.0)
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


def mat_lining(name, color):
    """Interior board-and-batten: vertical boards with narrow raised battens and soft grain."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    u = math_(nt, "DIVIDE", math_(nt, "ADD", xyz["X"], xyz["Y"]), 0.26)
    f = math_(nt, "FRACT", u)
    bat = math_(nt, "LESS_THAN", f, 0.12)
    edge = math_(nt, "LESS_THAN", math_(nt, "ABSOLUTE", math_(nt, "SUBTRACT", f, 0.13)), 0.012)
    grain = noise(nt, coords(nt, scale=(9, 9, 0.35)), 1.8, 8.0, 0.6, 2.0)
    g = math_(nt, "MULTIPLY", math_(nt, "FRACT", math_(nt, "MULTIPLY", grain, 5.0)), 0.16)
    base = mix(nt, g, color, shade(color, 0.72))
    c = mix(nt, bat, base, shade(color, 1.2))
    put(nt, b.inputs["Base Color"], mix(nt, edge, c, shade(color, 0.45)))
    b.inputs["Roughness"].default_value = 0.6
    bump(nt, b, math_(nt, "SUBTRACT", bat, math_(nt, "MULTIPLY", edge, 0.5)), 0.8)
    return m


def mat_siding(name, color):
    """Outside: honey pine lap siding, horizontal boards with a shadow line under each lap."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    lap = math_(nt, "FRACT", math_(nt, "DIVIDE", xyz["Z"], 0.21))
    c = ramp(nt, lap, [(0.0, shade(color, 0.55)), (0.08, shade(color, 0.85)), (0.25, color), (1.0, shade(color, 1.08))])
    grain = noise(nt, coords(nt, scale=(0.35, 0.35, 9)), 1.8, 8.0, 0.6, 2.0)
    c = mix(nt, math_(nt, "MULTIPLY", math_(nt, "FRACT", math_(nt, "MULTIPLY", grain, 5.0)), 0.14), c, shade(color, 0.7))
    put(nt, b.inputs["Base Color"], c)
    b.inputs["Roughness"].default_value = 0.65
    bump(nt, b, lap, 0.3)
    return m


def mat_ceiling(name, color):
    """Ceiling boards running along the ridge, with thin dark joints."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    j = math_(nt, "LESS_THAN", math_(nt, "FRACT", math_(nt, "DIVIDE", xyz["X"], 0.16)), 0.05)
    grain = noise(nt, coords(nt, scale=(9, 0.35, 9)), 1.8, 8.0, 0.6, 2.0)
    c = mix(nt, math_(nt, "MULTIPLY", math_(nt, "FRACT", math_(nt, "MULTIPLY", grain, 5.0)), 0.18), color, shade(color, 0.7))
    put(nt, b.inputs["Base Color"], mix(nt, j, c, shade(color, 0.4)))
    b.inputs["Roughness"].default_value = 0.6
    bump(nt, b, math_(nt, "SUBTRACT", 1.0, j), 0.2)
    return m


def mat_stone(name, color):
    """Fieldstone: rounded stones of varied grey-brown, set in pale mortar."""
    m, nt, b = new_mat(name)
    v = coords(nt)
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    vo.feature = "DISTANCE_TO_EDGE"
    nt.links.new(v, vo.inputs["Vector"])
    vo.inputs["Scale"].default_value = 5.5
    vc = nt.nodes.new("ShaderNodeTexVoronoi")
    nt.links.new(v, vc.inputs["Vector"])
    vc.inputs["Scale"].default_value = 5.5
    tone = sep(nt, vc.outputs["Color"])["X"]
    stone = ramp(nt, tone, [(0.0, shade(color, 0.7)), (0.5, color), (1.0, shade(color, 1.25))])
    rough = noise(nt, v, 18.0, 6.0)
    stone = mix(nt, math_(nt, "MULTIPLY", rough, 0.3), stone, shade(color, 0.6))
    mortar = math_(nt, "LESS_THAN", vo.outputs["Distance"], 0.035)
    put(nt, b.inputs["Base Color"], mix(nt, mortar, stone, "#a59c8c"))
    b.inputs["Roughness"].default_value = 0.85
    bump(nt, b, math_(nt, "ADD", math_(nt, "SUBTRACT", 1.0, mortar), math_(nt, "MULTIPLY", rough, 0.3)), 0.6)
    return m


def mat_metal_roof(name, color):
    """Light grey standing-seam metal: raised seams every 45 cm running down the slope."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    f = math_(nt, "FRACT", math_(nt, "DIVIDE", xyz["Y"], 0.45))
    seam = math_(nt, "LESS_THAN", f, 0.06)
    shadow = math_(nt, "LESS_THAN", math_(nt, "ABSOLUTE", math_(nt, "SUBTRACT", f, 0.075)), 0.02)
    c = mix(nt, seam, color, shade(color, 1.3))
    put(nt, b.inputs["Base Color"], mix(nt, shadow, c, shade(color, 0.7)))
    b.inputs["Metallic"].default_value = 0.6
    b.inputs["Roughness"].default_value = 0.42
    bump(nt, b, seam, 0.5)
    return m


def comb(nt, x, y, z=0.0):
    n = nt.nodes.new("ShaderNodeCombineXYZ")
    for i, v in enumerate((x, y, z)):
        put(nt, n.inputs[i], v)
    return n.outputs[0]


def white(nt, vec):
    n = nt.nodes.new("ShaderNodeTexWhiteNoise")
    n.noise_dimensions = "3D"
    nt.links.new(vec, n.inputs["Vector"])
    return n.outputs["Value"]


def mat_herringbone(name, color, w=0.075, n=5):
    """Herringbone oak parquet: planks w wide and n*w long laid at right angles, the zigzag
    running front to back, each plank its own tone, with fine dark joints and long grain."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    k = 0.70710678 / w
    u = math_(nt, "MULTIPLY", math_(nt, "ADD", xyz["X"], xyz["Y"]), k)
    v = math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", xyz["Y"], xyz["X"]), k)
    j = math_(nt, "FLOOR", v)
    t = math_(nt, "DIVIDE", math_(nt, "SUBTRACT", u, j), 2 * n)
    ft = math_(nt, "FRACT", t)
    in_h = math_(nt, "LESS_THAN", ft, 0.5)
    # horizontal planks: local (lu along, lv across)
    lu = math_(nt, "MULTIPLY", ft, 2 * n)
    lv = math_(nt, "SUBTRACT", v, j)
    d_h = math_(nt, "MINIMUM", math_(nt, "MINIMUM", lv, math_(nt, "SUBTRACT", 1.0, lv)), math_(nt, "MINIMUM", lu, math_(nt, "SUBTRACT", n, lu)))
    # vertical planks
    i = math_(nt, "FLOOR", u)
    t2 = math_(nt, "DIVIDE", math_(nt, "SUBTRACT", math_(nt, "SUBTRACT", v, 1.0), i), 2 * n)
    ft2 = math_(nt, "FRACT", t2)
    lu2 = math_(nt, "SUBTRACT", u, i)
    lv2 = math_(nt, "MULTIPLY", ft2, 2 * n)
    d_v = math_(nt, "MINIMUM", math_(nt, "MINIMUM", lu2, math_(nt, "SUBTRACT", 1.0, lu2)), math_(nt, "MINIMUM", lv2, math_(nt, "SUBTRACT", n, lv2)))
    d = math_(nt, "ADD", d_v, math_(nt, "MULTIPLY", in_h, math_(nt, "SUBTRACT", d_h, d_v)))
    joint = math_(nt, "LESS_THAN", d, 0.035)
    id_a = math_(nt, "ADD", i, math_(nt, "MULTIPLY", in_h, math_(nt, "SUBTRACT", j, i)))
    fl_t, fl_t2 = math_(nt, "FLOOR", t), math_(nt, "FLOOR", t2)
    id_b = math_(nt, "ADD", fl_t2, math_(nt, "MULTIPLY", in_h, math_(nt, "SUBTRACT", fl_t, fl_t2)))
    h = white(nt, comb(nt, id_a, id_b, math_(nt, "MULTIPLY", in_h, 7.3)))
    tone = ramp(nt, h, [(0.0, shade(color, 0.8)), (0.45, color), (1.0, shade(color, 1.16))])
    g_h = noise(nt, comb(nt, math_(nt, "MULTIPLY", u, 0.18), math_(nt, "MULTIPLY", v, 7.0), math_(nt, "MULTIPLY", h, 40.0)), 1.0, 6.0, 0.6, 1.5)
    g_v = noise(nt, comb(nt, math_(nt, "MULTIPLY", u, 7.0), math_(nt, "MULTIPLY", v, 0.18), math_(nt, "MULTIPLY", h, 40.0)), 1.0, 6.0, 0.6, 1.5)
    g = math_(nt, "ADD", g_v, math_(nt, "MULTIPLY", in_h, math_(nt, "SUBTRACT", g_h, g_v)))
    rings = math_(nt, "MULTIPLY", math_(nt, "FRACT", math_(nt, "MULTIPLY", g, 6.0)), 0.22)
    c = mix(nt, rings, tone, shade(color, 0.62))
    put(nt, b.inputs["Base Color"], mix(nt, joint, c, shade(color, 0.32)))
    b.inputs["Roughness"].default_value = 0.38
    bump(nt, b, math_(nt, "SUBTRACT", 1.0, joint), 0.35)
    return m


def mat_ashlar(name, color):
    """Cream Paris limestone in courses of dressed blocks, with fine pale joints."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    zc = math_(nt, "DIVIDE", xyz["Z"], 0.44)
    row = math_(nt, "FLOOR", zc)
    hj = math_(nt, "LESS_THAN", math_(nt, "FRACT", zc), 0.03)
    uu = math_(nt, "ADD", math_(nt, "DIVIDE", math_(nt, "ADD", xyz["X"], xyz["Y"]), 0.95), math_(nt, "MULTIPLY", row, 0.5))
    vj = math_(nt, "LESS_THAN", math_(nt, "FRACT", uu), 0.012)
    joint = math_(nt, "MAXIMUM", hj, vj)
    blk = white(nt, comb(nt, math_(nt, "FLOOR", uu), row, 3.1))
    tone = ramp(nt, blk, [(0.0, shade(color, 0.93)), (1.0, shade(color, 1.05))])
    mott = noise(nt, coords(nt), 6.0, 6.0, 0.65)
    c = mix(nt, math_(nt, "MULTIPLY", mott, 0.25), tone, shade(color, 0.82))
    put(nt, b.inputs["Base Color"], mix(nt, math_(nt, "MULTIPLY", joint, 0.7), c, shade(color, 0.78)))
    b.inputs["Roughness"].default_value = 0.85
    bump(nt, b, math_(nt, "ADD", math_(nt, "SUBTRACT", 1.0, joint), math_(nt, "MULTIPLY", mott, 0.15)), 0.35)
    return m


def mat_zinc(name, color):
    """Blue-grey zinc with standing seams running down every slope, and a soft patina."""
    m, nt, b = new_mat(name)
    xyz = sep(nt, coords(nt))
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    nrm = sep(nt, geo.outputs["Normal"])
    sx = math_(nt, "LESS_THAN", math_(nt, "FRACT", math_(nt, "DIVIDE", xyz["X"], 0.43)), 0.05)
    sy = math_(nt, "LESS_THAN", math_(nt, "FRACT", math_(nt, "DIVIDE", xyz["Y"], 0.43)), 0.05)
    use_x = math_(nt, "GREATER_THAN", math_(nt, "ABSOLUTE", nrm["Y"]), math_(nt, "ABSOLUTE", nrm["X"]))
    seam = math_(nt, "ADD", sy, math_(nt, "MULTIPLY", use_x, math_(nt, "SUBTRACT", sx, sy)))
    pat = noise(nt, coords(nt), 2.5, 5.0, 0.6)
    c = mix(nt, math_(nt, "MULTIPLY", pat, 0.35), color, shade(color, 1.18))
    put(nt, b.inputs["Base Color"], mix(nt, seam, c, shade(color, 1.25)))
    b.inputs["Metallic"].default_value = 0.5
    b.inputs["Roughness"].default_value = 0.45
    bump(nt, b, seam, 0.5)
    return m


def mat_toile(name, base, motif):
    """Soft sage linen with a small scattered sprig pattern in cream (a quiet toile)."""
    m, nt, b = new_mat(name)
    v = coords(nt)
    warp = noise(nt, v, 3.0, 2.0)
    vw = nt.nodes.new("ShaderNodeVectorMath")
    vw.operation = "ADD"
    nt.links.new(v, vw.inputs[0])
    put(nt, vw.inputs[1], comb(nt, math_(nt, "MULTIPLY", warp, 0.05), math_(nt, "MULTIPLY", warp, 0.03), 0.0))
    dots = []
    for sc, r in ((9.0, 0.16), (17.0, 0.12)):
        vo = nt.nodes.new("ShaderNodeTexVoronoi")
        nt.links.new(vw.outputs[0], vo.inputs["Vector"])
        vo.inputs["Scale"].default_value = sc
        dots.append(math_(nt, "LESS_THAN", vo.outputs["Distance"], r))
    motif_f = math_(nt, "MAXIMUM", dots[0], math_(nt, "MULTIPLY", dots[1], 0.7))
    weave = noise(nt, coords(nt, scale=(300, 300, 300)), 1.0, 2.0)
    c = mix(nt, math_(nt, "MULTIPLY", weave, 0.12), base, shade(base, 0.85))
    put(nt, b.inputs["Base Color"], mix(nt, math_(nt, "MULTIPLY", motif_f, 0.85), c, motif))
    b.inputs["Roughness"].default_value = 0.85
    b.inputs["Sheen Weight"].default_value = 0.5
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
        lc = p.get("lining", "#9a6a43")
        if p.get("lining_kind") == "oak":
            self.lining = mat_wood("Oak boiserie", lc, shade(lc, 0.74), "z")
        else:
            self.lining = mat_lining("Wall lining", lc)
        self.siding = mat_siding("Siding", p.get("siding", "#d8a96a"))
        self.ceilboards = mat_ceiling("Ceiling boards", p.get("ceiling", "#b9875a"))
        self.stone = mat_stone("Stone", p.get("stone", "#8b8378"))
        self.metal = mat_metal_roof("Metal roof", p.get("roof", "#a9adb0"))
        self.grass = mat_plain("Grass", p.get("grass", "#86a55c"), 0.9)
        self.parquet = mat_herringbone("Parquet", p["floor"]) if p.get("floor_kind") == "herringbone" else self.planks
        self.plaster = mat_plain("Plaster", p.get("ceiling", p["trim"]), 0.85)
        stone = p.get("stone", "#e2d6bd")
        self.limestone = mat_ashlar("Limestone", stone)
        self.stone_trim = mat_plain("Stone trim", shade(stone, 1.04), 0.75, grain=0.4)
        roof = p.get("roof", "#7f8c96")
        self.zinc = mat_zinc("Zinc", roof)
        self.zinc_dark = mat_plain("Zinc roll", shade(roof, 0.82), 0.4)
        self.glass = mat_plain("Dark glass", "#2a333b", 0.12)
        self.door = mat_plain("Street door", "#2f4a3f", 0.4)
        self.iron = mat_plain("Wrought iron", "#26282a", 0.45)
        self.geranium = mat_plain("Geranium", "#cf2230", 0.55, 0.3)
        self.geranium2 = mat_plain("Geranium deep", "#a3121e", 0.55, 0.3)
        self.geranium_leaf = mat_plain("Geranium leaf", "#4d7838", 0.6)
        self.box_paint = mat_plain("Window box", "#3f5b4a", 0.5)
        self.terracotta = mat_plain("Terracotta", "#b8653f", 0.8, grain=0.4)
        self.pavement = mat_plain("Pavement", "#9a958c", 0.9)
        self.panels = mat_panels("Wainscot", p["trim"])
        self.trim = mat_plain("Trim", p["trim"], 0.7)
        self.paint = mat_plain("Window paint", p["window_paint"], 0.4)
        self.view = mat_view("Window view", p["view"], 1.25 if p["view"] == "meadow" else 1.1)
        self.rug = mat_rug("Rug", p["rug"], p["rug_edge"])
        kind, a, b = p["curtain"]
        if kind == "gingham":
            self.curtain = mat_gingham("Curtain", a, b, 9.0)
        elif kind == "toile":
            self.curtain = mat_toile("Curtain", a, b)
        else:
            self.curtain = mat_plain("Curtain", a, 0.85, 0.5, grain=0.6)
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
        # warm glowing extras (string lights, lantern candles): bright enough for the app's bloom
        self.fairy = mat_plain("Fairy bulb", "#fff3d6", 0.3, emit="#ffc977", strength=GLOW["fairy"])
        self.flame = mat_plain("Candle flame", "#fff2cc", 0.3, emit="#ffb35c", strength=GLOW["flame"])
        self.wax = mat_plain("Candle wax", "#f4e7cf", 0.6, sheen=0.2, emit="#ffcf8f", strength=GLOW["wax"])
        self.wire = mat_plain("Fairy wire", "#3b3a2c", 0.5)
        self.iron = mat_plain("Lantern iron", "#3a2f27", 0.45)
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


# ---------------------------------------------------------------- shared shell geometry
#
# Every house shares one footprint so the app's layout works for all of them: interior x
# -3.6..3.6, back wall inner face at three z=-4.2, open dollhouse front at three z=+2.0, back
# window centred on x=0 and 2.1 wide. Nothing is built outside the window: the app draws the
# outdoors live.
#
# No flicker: every piece is a closed solid, and no two pieces share a face plane facing the
# same way. Pieces either butt (touching faces point at each other) or sit at least 3 mm apart.
# blender/scripts/check_overlaps.py proves it after each build.

HX = 3.6  # interior half width
YB, YF = 4.2, -2.0  # Blender y of the back wall inner face and of the open front
FRAME_T = 0.04  # the painted trim on the dollhouse cut, in front of y=YF
EXT = "ext"  # objects marked with this get less atlas space (seen from far away)


def to3(axis, u, v, a):
    if axis == "y":
        return (u, a, v)  # polygons in (x, z) on the plane y = a
    if axis == "x":
        return (a, u, v)  # polygons in (y, z) on the plane x = a
    return (u, v, a)  # polygons in (x, y) on the plane z = a


def _polys(bm, polys, axis, a):
    vs, faces = {}, []
    for poly in polys:
        vv = []
        for u, v in poly:
            k = (round(u, 5), round(v, 5))
            if k not in vs:
                vs[k] = bm.verts.new(to3(axis, u, v, a))
            if not vv or vv[-1] is not vs[k]:
                vv.append(vs[k])
        if vv[0] is vv[-1]:
            vv.pop()
        faces.append(bm.faces.new(vv))
    return faces


def solid(name, polys, axis, a0, a1, mat, grp="shell", bevel=0.0, ext=False):
    """A closed solid: flat polygons (touching ones share exact corners) on the plane
    axis=a0, pushed out to axis=a1."""
    bm = bmesh.new()
    faces = _polys(bm, polys, axis, a0)
    r = bmesh.ops.extrude_face_region(bm, geom=faces)
    d = Vector(to3(axis, 0, 0, a1)) - Vector(to3(axis, 0, 0, a0))
    bmesh.ops.translate(bm, vec=d, verts=[e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm, mat, grp, smooth=False, bevel=bevel, segs=2)
    o[EXT] = ext
    return o


def sheet(name, polys, axis, a, mat, grp, facing, ext=False):
    """Flat polygons on one plane, all facing `facing` (a lining, a floor)."""
    bm = bmesh.new()
    faces = _polys(bm, polys, axis, a)
    for f in faces:
        f.normal_update()
        if f.normal.dot(Vector(facing)) < 0:
            f.normal_flip()
    o = from_bm(name, bm, mat, grp, smooth=False)
    o[EXT] = ext
    return o


def ring(x0, z0, x1, z1, a0, b0, a1, b1, open_bottom=False):
    """A picture-frame band between an outer and an inner rectangle, as mitred polygons."""
    p = [
        [(x1, z0), (x1, z1), (a1, b1), (a1, b0)],
        [(x1, z1), (x0, z1), (a0, b1), (a1, b1)],
        [(x0, z1), (x0, z0), (a0, b0), (a0, b1)],
    ]
    if not open_bottom:
        p.append([(x0, z0), (x1, z0), (a1, b0), (a0, b0)])
    return p


def run_profile(name, path, profile, mat, grp="shell", ext=False, bevel=0.0):
    """Sweep a closed profile [(d, z)] along a plan path [(x, y)], d measured to the right of
    the direction of travel (into the room for the interior path). Corners are mitred, so a
    skirting or cornice is one seamless piece."""
    P = [Vector((x, y)) for x, y in path]
    n = []
    for i in range(len(P) - 1):
        t = (P[i + 1] - P[i]).normalized()
        n.append(Vector((t.y, -t.x)))
    off = []
    for i in range(len(P)):
        if i == 0:
            off.append(n[0])
        elif i == len(P) - 1:
            off.append(n[-1])
        else:
            a, b = n[i - 1], n[i]
            off.append((a + b) / (1 + a.dot(b)))
    bm = bmesh.new()
    rows = [[bm.verts.new((P[i].x + d * off[i].x, P[i].y + d * off[i].y, z)) for d, z in profile] for i in range(len(P))]
    K = len(profile)
    for i in range(len(P) - 1):
        for k in range(K):
            bm.faces.new((rows[i][k], rows[i][(k + 1) % K], rows[i + 1][(k + 1) % K], rows[i + 1][k]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm, mat, grp, smooth=False, bevel=bevel, segs=2)
    o[EXT] = ext
    return o


ROOM_PATH = [(-HX, YF), (-HX, YB), (HX, YB), (HX, YF)]  # along the inside of the walls


def window_hole_polys(x0, x1, z0, z1, hw, wb, wt, top):
    """A wall from x0..x1, z0..top(x), with a window hole |x|<hw, wb<z<wt (in x, z)."""
    return [
        [(x0, z0), (-hw, z0), (-hw, wb), (-hw, wt), (-hw, top(-hw)), (x0, top(x0))],
        [(-hw, z0), (hw, z0), (hw, wb), (-hw, wb)],
        [(hw, z0), (x1, z0), (x1, top(x1)), (hw, top(hw)), (hw, wt), (hw, wb)],
        [(-hw, wt), (hw, wt), (hw, top(hw))] + ([(0, top(0))] if top(0) != top(hw) else []) + [(-hw, top(-hw))],
    ]


CURTAIN_Y = YB - 0.16  # curtains hang just in front of the back wall


def curtain(name, x0, x1, mat, seed, top=3.18):
    """A straight, floor-length panel with soft even pleats, hanging from rings on the rod."""
    rnd = random.Random(seed)
    nx, nz = 120, 48
    bottom = 0.03
    pleats = 7
    phase = rnd.uniform(0, math.pi)
    bm = bmesh.new()
    rows = []
    for j in range(nz + 1):
        t = j / nz  # 0 at the hem, 1 at the top
        z = bottom + (top - bottom) * t
        depth = 0.03 + 0.012 * (1 - t)  # crisp pleats at the rings, relaxed at the hem
        row = []
        for i in range(nx + 1):
            u = i / nx
            row.append(bm.verts.new((x0 + (x1 - x0) * u, CURTAIN_Y + depth * math.sin(u * math.pi * 2 * pleats + phase), z)))
        rows.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    o = from_bm(name, bm, mat, "shell")
    sol = o.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness, sol.offset, sol.use_even_offset = 0.012, 0.0, True
    return o


def curtain_rod(m, half, z=3.27):
    """Straight brass rod on two wall brackets, with finials and a ring above each pleat."""
    y = CURTAIN_Y
    o = [cyl("Curtain rod", 0.017, 0.017, 2 * half, (0, y, z), m.brass, 20, rot=[("Y", math.pi / 2)], grp="shell")]
    for s in (-1, 1):
        o.append(sphere("Rod finial", 0.034, (s * (half + 0.03), y, z), m.brass, grp="shell"))
        xb = s * (half - 0.2)
        o.append(cyl("Rod bracket", 0.01, 0.01, YB - y - 0.012, (xb, (YB - 0.012 + y) / 2, z), m.brass, 12, rot=[("X", math.pi / 2)], grp="shell"))
        o.append(cyl("Bracket plate", 0.03, 0.03, 0.012, (xb, YB - 0.006, z), m.brass, 20, rot=[("X", math.pi / 2)], grp="shell"))
    for x0, x1 in ((-1.8, -1.08), (1.08, 1.8)):
        for k in range(8):
            x = x0 + (x1 - x0) * (k + 0.5) / 8
            r = cyl("Curtain ring", 0.026, 0.026, 0.008, (x, y, z - 0.03), m.brass, 16, caps=False, rot=[("Y", math.pi / 2)], grp="shell")
            r.modifiers.new("Ring", "SOLIDIFY").thickness = 0.006
            o.append(r)
    return o


def mark_ext(objs):
    for o in objs:
        o[EXT] = True
    return objs


# ---------------------------------------------------------------- the Cabin
#
# The Cabin (decision 0008): a rectangular wooden cabin cut open at the front like a dollhouse.
# Eave walls 2.7 high, ridge front-to-back at 4.6, exposed rafters and ridge beam under a
# boarded ceiling, a stone foundation and chimney, honey pine siding, a standing-seam roof.

EAVE, RIDGE = 2.7, 4.6
WALL_T = 0.16
OVER_SIDE, OVER_BACK = 0.45, 0.4
def roof_z(x):
    """Ceiling height above x (the underside of the ceiling boards)."""
    return RIDGE - (RIDGE - EAVE) / HX * abs(x)


def build_cabin_shell(m, p):
    k = (RIDGE - EAVE) / HX
    ceil = roof_z
    zb = lambda x: ceil(x) + 0.05  # underside of the roof deck (2 cm above the ceiling boards)
    TV = 0.2  # roof deck thickness, measured vertically
    zt = lambda x: zb(x) + TV
    xo, ybo = HX + WALL_T, YB + WALL_T
    xr, yz = xo + OVER_SIDE, ybo + OVER_BACK
    hw = WIN_W / 2
    xF = xo + 0.08
    objs = []

    # floor and the fieldstone foundation (a U under the walls; its open front is behind the trim)
    objs.append(sheet("Floor", [[(-HX, YF), (HX, YF), (HX, YB), (-HX, YB)]], "z", 0.0, m.planks, "shell", (0, 0, 1)))
    fx, fb, ix, iy = xo + 0.06, ybo + 0.06, HX - 0.1, YB - 0.1
    objs.append(solid("Foundation", [
        [(-fx, YF), (-ix, YF), (-ix, iy), (-fx, fb)],
        [(-fx, fb), (-ix, iy), (ix, iy), (fx, fb)],
        [(fx, fb), (ix, iy), (ix, YF), (fx, YF)],
    ], "z", -0.35, -0.02, m.stone, ext=True))
    objs.append(box("Front step", (1.3, 0.38, 0.16), (0, YF - 0.3, -0.22), m.stone, 0.02, grp="shell"))

    # inside: board-and-batten lining (the recolourable Walls mesh)
    for s in (-1, 1):
        objs.append(sheet("Side lining", [[(YF, 0), (YB, 0), (YB, EAVE), (YF, EAVE)]], "x", s * HX, m.lining, "walls", (-s, 0, 0)))
    objs.append(sheet("Back lining", window_hole_polys(-HX, HX, 0, 0, hw, WIN_B, WIN_T, ceil), "y", YB, m.lining, "walls", (0, -1, 0)))

    # outside: honey pine lap siding, 1 cm behind the lining, tucked under the roof deck
    for s in (-1, 1):
        objs.append(solid("Side siding", [[(s * (HX + 0.01), -0.02), (s * xo, -0.02), (s * xo, zb(xo)), (s * (HX + 0.01), zb(HX + 0.01))]],
                          "y", YF, YB + 0.01, m.siding, ext=True))
    objs.append(solid("Back siding", window_hole_polys(-xo, xo, -0.02, -0.02, hw, WIN_B, WIN_T, zb), "y", YB + 0.01, ybo, m.siding, ext=True))
    # corner boards where the siding turns
    for s in (-1, 1):
        objs.append(solid("Corner board", [[(s * (xo - 0.02), ybo + 0.025), (s * (xo + 0.025), ybo + 0.025), (s * (xo + 0.025), ybo - 0.1), (s * (xo - 0.02), ybo - 0.1)]],
                          "z", 0.0, zb(xo + 0.025) - 0.01, m.trim, ext=True))

    # ceiling boards: one closed chevron slab, 3 cm thick
    objs.append(solid("Ceiling", [
        [(-HX, EAVE), (0, RIDGE), (0, RIDGE + 0.03), (-HX, EAVE + 0.03)],
        [(HX, EAVE), (0, RIDGE), (0, RIDGE + 0.03), (HX, EAVE + 0.03)],
    ], "y", YF, YB, m.ceilboards))

    # roof: one closed chevron deck of standing-seam metal, a ridge cap riding on top, fascia
    # boards along the eaves and a barge board closing the back
    objs.append(solid("Roof", [
        [(-xr, zb(xr)), (0, zb(0)), (0, zt(0)), (-xr, zt(xr))],
        [(xr, zb(xr)), (0, zb(0)), (0, zt(0)), (xr, zt(xr))],
    ], "y", YF, yz, m.metal, ext=True))
    objs.append(solid("Ridge cap", [
        [(-0.22, zt(0.22) + 0.004), (0, zt(0) + 0.004), (0, zt(0) + 0.03), (-0.22, zt(0.22) + 0.03)],
        [(0.22, zt(0.22) + 0.004), (0, zt(0) + 0.004), (0, zt(0) + 0.03), (0.22, zt(0.22) + 0.03)],
    ], "y", YF, yz, m.metal, ext=True))
    for s in (-1, 1):
        objs.append(solid("Fascia", [[(s * xr, zb(xr) - 0.06), (s * (xr + 0.04), zb(xr) - 0.06), (s * (xr + 0.04), zt(xr) + 0.02), (s * xr, zt(xr) + 0.02)]],
                          "y", YF, yz, m.wood_y, ext=True))
    xb = xr + 0.06
    objs.append(solid("Barge board", [
        [(-xb, zb(xb) - 0.08), (0, zb(0) - 0.08), (0, zt(0) + 0.06), (-xb, zt(xb) + 0.06)],
        [(xb, zb(xb) - 0.08), (0, zb(0) - 0.08), (0, zt(0) + 0.06), (xb, zt(xb) + 0.06)],
    ], "y", yz, yz + 0.04, m.wood_y, ext=True))

    # the painted trim on the dollhouse cut: one piece covering every cut end
    objs.append(solid("Front trim", [
        [(-xF, -0.35), (xF, -0.35), (xF, 0), (HX, 0), (-HX, 0), (-xF, 0)],
        [(-xF, 0), (-HX, 0), (-HX, EAVE), (-xF, zb(xF))],
        [(xF, 0), (HX, 0), (HX, EAVE), (xF, zb(xF))],
        [(-xF, zb(xF)), (-HX, EAVE), (0, RIDGE), (0, zt(0) + 0.06), (-xb, zt(xb) + 0.06), (-xb, zb(xr) - 0.08)],
        [(xF, zb(xF)), (HX, EAVE), (0, RIDGE), (0, zt(0) + 0.06), (xb, zt(xb) + 0.06), (xb, zb(xr) - 0.08)],
    ], "y", YF - FRAME_T, YF, m.trim, ext=True))

    # exposed structure: ridge beam, rafters (butting the beam and the top plates), corner posts
    objs.append(box("Ridge beam", (0.16, YB - YF, 0.255), (0, (YB + YF) / 2, RIDGE - 0.045 - 0.1275), m.dark_z, 0.012, grp="shell"))
    a, b = 0.08, HX - 0.16
    y = YF + 0.25
    while y < YB - 0.1:
        objs.append(solid("Rafters", [
            [(s * a, ceil(a) - 0.01), (s * b, ceil(b) - 0.01), (s * b, ceil(b) - 0.17), (s * a, ceil(a) - 0.17)] for s in (-1, 1)
        ], "y", y - 0.045, y + 0.045, m.dark_z, bevel=0.008))
        y += 0.8
    for s in (-1, 1):
        objs.append(box("Top plate", (0.16, YB - YF, 0.16), (s * (HX - 0.08), (YB + YF) / 2, EAVE - 0.08), m.dark_z, 0.01, grp="shell"))
        objs.append(box("Corner post", (0.14, 0.14, EAVE - 0.16), (s * (HX - 0.07), YB - 0.07, (EAVE - 0.16) / 2), m.dark_z, 0.01, grp="shell"))
        objs.append(box("Baseboard", (0.03, YB - 0.14 - YF, 0.14), (s * (HX - 0.015), (YB - 0.14 + YF) / 2, 0.07), m.dark_z, 0.004, grp="shell"))
    objs.append(box("Baseboard", (2 * (HX - 0.14), 0.03, 0.14), (0, YB - 0.015, 0.07), m.dark_z, 0.004, grp="shell"))

    # stone chimney outside the back wall, rising past the roof
    cx = 2.3
    objs.append(box("Chimney", (0.9, 0.7, RIDGE + 1.43), (cx, ybo + 0.35, (RIDGE + 1.1 - 0.33) / 2), m.stone, 0.03, grp="shell"))
    objs.append(box("Chimney cap", (1.0, 0.8, 0.1), (cx, ybo + 0.35, RIDGE + 1.1), m.stone, 0.02, grp="shell"))
    mark_ext(objs[-2:])

    # window: a painted reveal through the wall, frame with small panes, sills inside and out
    objs.append(solid("Window reveal", ring(-hw, WIN_B, hw, WIN_T, -hw + 0.03, WIN_B + 0.03, hw - 0.03, WIN_T - 0.03), "y", YB, ybo, m.trim))
    objs.append(box("Sill", (WIN_W + 0.3, 0.21, 0.05), (0, YB - 0.105, WIN_B - 0.025), m.wood_x, 0.01, grp="shell"))
    objs.append(box("Outer sill", (WIN_W + 0.2, 0.16, 0.05), (0, ybo + 0.06, WIN_B - 0.03), m.wood_x, 0.01, grp="shell"))
    objs.append(solid("Outer trim", ring(-hw - 0.12, WIN_B, hw + 0.12, WIN_T + 0.12, -hw, WIN_B, hw, WIN_T, open_bottom=True), "y", ybo, ybo + 0.04, m.trim, ext=True))
    objs.append(solid("Window frame", ring(-hw - 0.06, WIN_B - 0.015, hw + 0.06, WIN_T + 0.04, -hw + 0.02, WIN_B + 0.055, hw - 0.02, WIN_T - 0.04),
                      "y", YB - 0.06, YB + 0.02, m.paint, bevel=0.006))
    wc = (WIN_T + WIN_B) / 2
    for x in (-hw / 3, hw / 3):  # two thin vertical bars: three columns of panes
        objs.append(box("Mullion", (0.035, 0.05, WIN_T - WIN_B - 0.02), (x, YB - 0.01, wc), m.paint, 0.006, grp="shell"))
    for j in range(1, 4):  # three thin horizontal bars: four rows of panes
        objs.append(box("Muntin", (WIN_W - 0.02, 0.044, 0.035), (0, YB - 0.01, WIN_B + (WIN_T - WIN_B) * j / 4), m.paint, 0.006, grp="shell"))

    # straight curtains on a straight rod (nothing hung on the walls)
    objs.append(curtain("Curtain L", -1.8, -1.08, m.curtain, 1))
    objs.append(curtain("Curtain R", 1.08, 1.8, m.curtain, 2))
    objs += curtain_rod(m, 1.9)

    # bake-only surroundings: a meadow ground for bounce light. Never exported.
    g = sheet("Bake ground", [[(-30, -30), (30, -30), (30, 30), (-30, 30)]], "z", -0.35, m.grass, "skip", (0, 0, 1))
    g.visible_camera = False
    return objs


# ---------------------------------------------------------------- the Parisian apartment
#
# The top floor of a Haussmann building, after Meg's photo: honey-oak boiserie with raised
# mouldings, herringbone parquet, a pale ceiling with a plaster cornice and a ceiling rose, a
# tall French window with a wrought-iron rail and red geraniums outside. Outside: cream
# limestone down to the street, stone string courses and cornice, a blue-grey zinc mansard
# roof with two dormers.

P_CEIL = 3.4
P_T = 0.35  # stone wall thickness
P_STREET = -7.0  # two storeys below the apartment
P_TOP = 3.9  # top of the stone cornice, where the mansard starts
P_WB, P_WT = 0.35, 3.0  # French window sill and top
MANS_IN1, MANS_H1 = 0.55, 2.3  # steep lower slope (brisis): inset and height
MANS_IN2, MANS_H2 = 2.1, 2.8  # shallow upper slope (terrasson)


def boiserie(m, objs):
    """Raised moulding frames with a flat raised field inside each, on every wall."""

    def panel(axis, plane, inward, u0, u1, z0, z1):
        fw, proud = 0.055, 0.028
        a1 = plane + inward * proud
        objs.append(solid("Panel moulding", ring(u0, z0, u1, z1, u0 + fw, z0 + fw, u1 - fw, z1 - fw), axis, plane, a1, m.lining, "walls", bevel=0.012))
        g = 0.035
        objs.append(solid("Panel field", [[(u0 + fw + g, z0 + fw + g), (u1 - fw - g, z0 + fw + g), (u1 - fw - g, z1 - fw - g), (u0 + fw + g, z1 - fw - g)]],
                          axis, plane, plane + inward * 0.01, m.lining, "walls", bevel=0.006))

    rows = [(0.3, 0.74), (1.06, 2.96)]
    # side walls: five bays from the front to the back corner
    y0, y1, gap, n = YF + 0.16, YB - 0.16, 0.18, 5
    w = (y1 - y0 - gap * (n - 1)) / n
    for s in (-1, 1):
        for i in range(n):
            u0 = y0 + i * (w + gap)
            for z0, z1 in rows:
                panel("x", s * HX, -s, u0, u0 + w, z0, z1)
    # back wall: two bays each side of the window casing
    for s in (-1, 1):
        x0, x1 = 1.32, HX - 0.16
        w = (x1 - x0 - gap) / 2
        for i in range(2):
            a = x0 + i * (w + gap)
            u0, u1 = (a, a + w) if s > 0 else (-a - w, -a)
            for z0, z1 in rows:
                panel("y", YB, -1, u0, u1, z0, z1)


def window_leaf(m, objs, x0, x1, z0, z1, y0):
    """One casement of the French window: a slim painted frame with four tall panes."""
    st, rail_b = 0.06, 0.12
    objs.append(solid("Casement", ring(x0, z0, x1, z1, x0 + st, z0 + rail_b, x1 - st, z1 - st), "y", y0, y0 + 0.05, m.paint, bevel=0.005))
    iz0, iz1 = z0 + rail_b, z1 - st
    for j in range(1, 4):
        z = iz0 + (iz1 - iz0) * j / 4
        objs.append(box("Glazing bar", (x1 - x0 - 2 * st, 0.03, 0.028), ((x0 + x1) / 2, y0 + 0.025, z), m.paint, 0.004, grp="shell"))


def geraniums(m, rnd, x0, x1, y, z):
    """Red geraniums in a window box: leafy mounds with round red flower heads on stems."""
    o = []
    n = 7
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n + rnd.uniform(-0.04, 0.04)
        for k in range(3):
            o.append(sphere("Geranium leaf", 0.07, (x + rnd.uniform(-0.06, 0.06), y + rnd.uniform(-0.04, 0.04), z + 0.04 + rnd.uniform(0, 0.04)),
                            m.geranium_leaf, scale=(1.0, 0.8, 0.45), rot=[("Z", rnd.uniform(0, 6.28)), ("X", rnd.uniform(-0.3, 0.3))], seg=10, grp="shell"))
        h = z + rnd.uniform(0.2, 0.32)
        hx, hy = x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03)
        o.append(cyl("Geranium stem", 0.004, 0.004, h - z, (hx, hy, (h + z) / 2), m.geranium_leaf, 6, grp="shell"))
        for f in range(9):
            a, r = rnd.uniform(0, 2 * math.pi), rnd.uniform(0, 0.045)
            o.append(sphere("Geranium flower", rnd.uniform(0.016, 0.022), (hx + r * math.cos(a), hy + r * math.sin(a), h + rnd.uniform(-0.02, 0.03)),
                            m.geranium if f % 3 else m.geranium2, rot=[("Z", rnd.uniform(0, 6.28)), ("X", rnd.uniform(0, 6.28))], seg=8, grp="shell"))
    return o


def iron_rail(m, objs, x0, x1, y_wall, y_rail, zb, zt, bar=0.1, rings=True):
    """A slim wrought-iron rail: top and bottom rails returning to the wall, bars, and rings."""
    for z in (zb, zt):
        objs.append(tube("Rail", [(x0, y_wall, z), (x0, y_rail, z), (x1, y_rail, z), (x1, y_wall, z)], 0.012, m.iron, grp="shell"))
    n = max(2, round((x1 - x0) / bar))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        objs.append(cyl("Rail bar", 0.007, 0.007, zt - zb, (x, y_rail, (zb + zt) / 2), m.iron, 8, grp="shell"))
        if rings and i < n and i % 2 == 0:
            cxm, zm, r = x + (x1 - x0) / n / 2, (zb + zt) / 2, min(0.045, (x1 - x0) / n / 2 - 0.006)
            pts = [(cxm + r * math.cos(t * math.pi / 8), y_rail, zm + r * math.sin(t * math.pi / 8)) for t in range(17)]
            objs.append(tube("Rail scroll", pts, 0.005, m.iron, grp="shell"))


def facade_window(m, objs, cx, w, z0, z1, y, rail=False, door=False):
    """A lower-floor window (or the street door) on the facade: frame, glass, glazing bars."""
    if door:
        z0 += 0.01
    objs.append(box("Door panel" if door else "Glass", (w, 0.03, z1 - z0), (cx, y - 0.003, (z0 + z1) / 2), m.door if door else m.glass, 0.004, grp="shell"))
    objs.append(solid("Facade frame", ring(cx - w / 2 - 0.09, z0 - (0 if door else 0.09), cx + w / 2 + 0.09, z1 + 0.14, cx - w / 2, z0, cx + w / 2, z1, open_bottom=door),
                      "y", y - 0.02, y + 0.05, m.stone_trim, bevel=0.01))
    if not door:
        objs.append(box("Facade stile", (0.05, 0.03, z1 - z0 - 0.01), (cx, y + 0.025, (z0 + z1) / 2), m.paint, 0.004, grp="shell"))
        for j in (1, 2):
            objs.append(box("Facade bar", (w, 0.02, 0.035), (cx, y + 0.025, z0 + (z1 - z0) * j / 3), m.paint, 0.004, grp="shell"))
    if rail:
        iron_rail(m, objs, cx - w / 2 - 0.05, cx + w / 2 + 0.05, y + 0.05, y + 0.22, z0 + 0.02, z0 + 0.95, rings=False)


def build_parisian_shell(m, p):
    xo, ybo = HX + P_T, YB + P_T
    hw = WIN_W / 2
    objs = []
    rnd = random.Random(31)
    flat = lambda z: (lambda x: z)

    # floor, ceiling and rose
    objs.append(sheet("Floor", [[(-HX, YF), (HX, YF), (HX, YB), (-HX, YB)]], "z", 0.0, m.parquet, "shell", (0, 0, 1)))
    objs.append(solid("Ceiling", [[(-HX, YF), (HX, YF), (HX, YB), (-HX, YB)]], "z", P_CEIL, P_CEIL + 0.05, m.plaster))
    cy = (YF + YB) / 2
    for r, z0, z1 in ((0.46, P_CEIL - 0.02, P_CEIL), (0.34, P_CEIL - 0.05, P_CEIL - 0.01), (0.2, P_CEIL - 0.09, P_CEIL - 0.04), (0.08, P_CEIL - 0.14, P_CEIL - 0.08)):
        objs.append(cyl("Ceiling rose", r, r * 0.96, z1 - z0, (0, cy, (z0 + z1) / 2), m.plaster, 64, bevel=0.012))

    # walls inside: oak boiserie lining (the recolourable Walls mesh), mouldings, skirting, dado
    for s in (-1, 1):
        objs.append(sheet("Side lining", [[(YF, 0), (YB, 0), (YB, P_CEIL), (YF, P_CEIL)]], "x", s * HX, m.lining, "walls", (-s, 0, 0)))
    objs.append(sheet("Back lining", window_hole_polys(-HX, HX, 0, 0, hw, P_WB, P_WT, flat(P_CEIL)), "y", YB, m.lining, "walls", (0, -1, 0)))
    boiserie(m, objs)
    objs.append(run_profile("Skirting", ROOM_PATH, [(0, 0), (0.024, 0), (0.024, 0.14), (0.017, 0.16), (0.009, 0.175), (0, 0.18)], m.lining, "walls"))
    dado = [(0, 0.86), (0.016, 0.866), (0.026, 0.885), (0.026, 0.9), (0.016, 0.915), (0, 0.92)]
    objs.append(run_profile("Dado rail", [(-HX, YF), (-HX, YB), (-1.22, YB)], dado, m.lining, "walls"))
    objs.append(run_profile("Dado rail", [(1.22, YB), (HX, YB), (HX, YF)], dado, m.lining, "walls"))
    objs.append(run_profile("Cornice", ROOM_PATH, [
        (0, P_CEIL), (0.21, P_CEIL), (0.21, P_CEIL - 0.015), (0.17, P_CEIL - 0.03), (0.13, P_CEIL - 0.065), (0.09, P_CEIL - 0.1),
        (0.06, P_CEIL - 0.13), (0.045, P_CEIL - 0.165), (0.025, P_CEIL - 0.19), (0, P_CEIL - 0.21),
    ], m.plaster))

    # the French window: casing, painted reveal, inner sill, two casements and a brass crémone
    objs.append(solid("Window casing", ring(-hw - 0.13, 0.004, hw + 0.13, P_WT + 0.13, -hw, 0.004, hw, P_WT, open_bottom=True), "y", YB - 0.035, YB - 0.003, m.lining, "walls", bevel=0.01))
    objs.append(solid("Window reveal", ring(-hw, P_WB, hw, P_WT, -hw + 0.03, P_WB + 0.03, hw - 0.03, P_WT - 0.03), "y", YB, ybo, m.paint))
    objs.append(box("Sill", (WIN_W + 0.08, 0.042, 0.04), (0, YB - 0.029, P_WB - 0.02), m.wood_x, 0.008, grp="shell"))
    fi = hw - 0.03
    objs.append(solid("Window frame", ring(-fi, P_WB + 0.03, fi, P_WT - 0.03, -fi + 0.05, P_WB + 0.08, fi - 0.05, P_WT - 0.08), "y", YB + 0.02, YB + 0.1, m.paint, bevel=0.005))
    li = fi - 0.05
    window_leaf(m, objs, -li, 0, P_WB + 0.08, P_WT - 0.08, YB + 0.035)
    window_leaf(m, objs, 0, li, P_WB + 0.08, P_WT - 0.08, YB + 0.035)
    objs.append(cyl("Cremone", 0.009, 0.009, P_WT - P_WB - 0.4, (0, YB + 0.02, (P_WT + P_WB) / 2), m.brass, 12, grp="shell"))
    objs.append(box("Cremone handle", (0.03, 0.03, 0.16), (0, YB + 0.0, 1.12), m.brass, 0.008, grp="shell"))

    # curtains: soft sage toile, straight and pleated like the Cabin's
    objs.append(curtain("Curtain L", -1.8, -1.08, m.curtain, 1, top=3.03))
    objs.append(curtain("Curtain R", 1.08, 1.8, m.curtain, 2, top=3.03))
    objs += curtain_rod(m, 1.9, z=3.1)

    # outside the window: stone balcony ledge, wrought-iron rail, a window box of geraniums
    objs.append(box("Balcony ledge", (WIN_W + 0.6, 0.42, 0.1), (0, ybo + 0.19, P_WB - 0.1), m.stone, 0.015, grp="shell"))
    iron_rail(m, objs, -hw - 0.22, hw + 0.22, ybo, ybo + 0.36, P_WB - 0.04, 1.05)
    objs.append(box("Window box", (1.5, 0.17, 0.17), (0, ybo + 0.17, P_WB - 0.05 + 0.085), m.box_paint, 0.012, grp="shell"))
    objs.append(box("Window box soil", (1.44, 0.13, 0.02), (0, ybo + 0.17, P_WB - 0.05 + 0.155), m.soil, 0.004, grp="shell"))
    objs += geraniums(m, rnd, -0.68, 0.68, ybo + 0.17, P_WB + 0.1)

    # stone walls: cream limestone from the street to the cornice, 1 cm behind the lining
    for s in (-1, 1):
        objs.append(solid("Stone wall", [[(s * (HX + 0.01), P_STREET), (s * xo, P_STREET), (s * xo, P_TOP), (s * (HX + 0.01), P_TOP)]], "y", YF, YB + 0.01, m.limestone, ext=True))
    objs.append(solid("Stone wall", window_hole_polys(-xo, xo, P_STREET, P_STREET, hw, P_WB, P_WT, flat(P_TOP)), "y", YB + 0.01, ybo, m.limestone, ext=True))
    outer = [(-xo, YF), (-xo, ybo), (xo, ybo), (xo, YF)]
    band = lambda z: [(0, z), (-0.06, z), (-0.09, z + 0.04), (-0.09, z + 0.13), (-0.06, z + 0.16), (0, z + 0.16)]
    objs.append(run_profile("String course", outer, band(-0.34), m.limestone, ext=True))
    objs.append(run_profile("String course", outer, band(-3.7), m.limestone, ext=True))
    objs.append(run_profile("Stone cornice", outer, [
        (0, 3.42), (-0.05, 3.46), (-0.08, 3.52), (-0.1, 3.6), (-0.16, 3.63), (-0.22, 3.68), (-0.27, 3.74), (-0.3, 3.8), (-0.3, 3.86), (-0.27, P_TOP), (0, P_TOP),
    ], m.limestone, ext=True))

    # lower floors on the street side: tall windows with iron rails, the street door, shop windows
    n0 = len(objs)
    for cx in (-2.4, 0.0, 2.4):
        facade_window(m, objs, cx, 1.2, -2.95, -0.75, ybo, rail=True)
    facade_window(m, objs, 0.0, 1.5, P_STREET, -4.35, ybo, door=True)
    for cx in (-2.4, 2.4):
        facade_window(m, objs, cx, 1.6, -6.55, -4.35, ybo)
    mark_ext(objs[n0:])

    # zinc mansard: steep lower slope, shallow top, open front behind the trim, a roll at the break
    bm = bmesh.new()
    rings = []
    for inset, h in ((0.0, 0.0), (MANS_IN1, MANS_H1), (MANS_IN2, MANS_H2)):
        x, yb_, z = xo - inset, ybo - inset, P_TOP + h
        rings.append([bm.verts.new(v) for v in ((-x, YF, z), (-x, yb_, z), (x, yb_, z), (x, YF, z))])
    for i in range(2):
        a, b = rings[i], rings[i + 1]
        for j in range(3):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[2])
    bm.faces.new((rings[0][3], rings[1][3], rings[2][3], rings[2][0], rings[1][0], rings[0][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    objs.append(from_bm("Mansard", bm, m.zinc, "shell", smooth=False))
    objs[-1][EXT] = True
    x1, y1, z1 = xo - MANS_IN1, ybo - MANS_IN1, P_TOP + MANS_H1
    objs.append(tube("Mansard roll", [(-x1, YF + 0.004, z1), (-x1, y1, z1), (x1, y1, z1), (x1, YF + 0.004, z1)], 0.045, m.zinc_dark, grp="shell"))
    objs[-1][EXT] = True

    # two dormers on the street-side slope
    for dx in (-1.9, 1.9):
        yfr = ybo - 0.12
        zb0 = P_TOP + MANS_H1 * 0.12 / MANS_IN1 - 0.05
        body = [(dx - 0.55, zb0), (dx + 0.55, zb0), (dx + 0.55, P_TOP + 1.95), (dx, P_TOP + 2.3), (dx - 0.55, P_TOP + 1.95)]
        objs.append(solid("Dormer", [body], "y", ybo - 1.0, yfr, m.limestone, ext=True))
        rz = lambda x: P_TOP + 2.3 + 0.005 - (0.35 / 0.55) * abs(x - dx)
        objs.append(solid("Dormer roof", [
            [(dx - 0.67, rz(dx - 0.67)), (dx, rz(dx)), (dx, rz(dx) + 0.07), (dx - 0.67, rz(dx - 0.67) + 0.07)],
            [(dx + 0.67, rz(dx + 0.67)), (dx, rz(dx)), (dx, rz(dx) + 0.07), (dx + 0.67, rz(dx + 0.67) + 0.07)],
        ], "y", ybo - 1.0, yfr + 0.08, m.zinc, ext=True))
        wz0, wz1 = P_TOP + 0.6, P_TOP + 1.75
        objs.append(box("Dormer glass", (0.62, 0.03, wz1 - wz0), (dx, yfr + 0.005, (wz0 + wz1) / 2), m.glass, 0.004, grp="shell"))
        objs.append(solid("Dormer frame", ring(dx - 0.39, wz0 - 0.06, dx + 0.39, wz1 + 0.07, dx - 0.31, wz0, dx + 0.31, wz1), "y", yfr, yfr + 0.045, m.paint, bevel=0.006, ext=True))
        objs.append(box("Dormer stile", (0.035, 0.024, wz1 - wz0 - 0.01), (dx, yfr + 0.022, (wz0 + wz1) / 2), m.paint, 0.004, grp="shell"))
        objs.append(box("Dormer bar", (0.62, 0.016, 0.03), (dx, yfr + 0.022, (wz0 + wz1) / 2), m.paint, 0.004, grp="shell"))

    # a chimney stack with terracotta pots on the top of the roof
    cxs, cys = -2.2, 0.9
    objs.append(box("Chimney", (1.0, 0.45, 1.7), (cxs, cys, P_TOP + MANS_H2 + 0.25), m.limestone, 0.02, grp="shell"))
    objs.append(box("Chimney cap", (1.08, 0.53, 0.08), (cxs, cys, P_TOP + MANS_H2 + 1.12), m.limestone, 0.015, grp="shell"))
    for i in range(3):
        objs.append(cyl("Chimney pot", 0.085, 0.07, 0.32, (cxs - 0.3 + 0.3 * i, cys, P_TOP + MANS_H2 + 1.32), m.terracotta, 16, grp="shell"))
    mark_ext(objs[-5:])

    # the painted trim on the dollhouse cut, down to the street and up over the mansard
    xF = xo + 0.03
    m1x, m1z = xo - MANS_IN1 + 0.06, P_TOP + MANS_H1 + 0.07
    m2x, m2z = xo - MANS_IN2 + 0.03, P_TOP + MANS_H2 + 0.04
    objs.append(solid("Front trim", [
        [(-xF, P_STREET), (xF, P_STREET), (xF, 0), (HX, 0), (-HX, 0), (-xF, 0)],
        [(-xF, 0), (-HX, 0), (-HX, P_CEIL), (-HX, P_TOP), (-xF, P_TOP)],
        [(xF, 0), (HX, 0), (HX, P_CEIL), (HX, P_TOP), (xF, P_TOP)],
        [(-HX, P_CEIL), (HX, P_CEIL), (HX, P_TOP), (xF, P_TOP), (m1x, m1z), (m2x, m2z), (-m2x, m2z), (-m1x, m1z), (-xF, P_TOP), (-HX, P_TOP)],
    ], "y", YF - FRAME_T, YF, m.trim, ext=True))

    # bake-only surroundings: the street for bounce light. Never exported.
    g = sheet("Bake ground", [[(-40, -40), (40, -40), (40, 40), (-40, 40)]], "z", P_STREET, m.pavement, "skip", (0, 0, 1))
    g.visible_camera = False
    return objs


SHELLS = {"parisian": build_parisian_shell}


def build_shell(m, p, style):
    return SHELLS.get(style, build_cabin_shell)(m, p)


# ---------------------------------------------------------------- furniture (front faces -Y)


def desk(m):
    o = [box("Desk top", (1.4, 0.7, 0.05), (0, 0, 0.795), m.wood_x, 0.012)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(cyl("Desk leg", 0.025, 0.035, 0.77, (sx * 0.62, sy * 0.28, 0.385), m.wood_z, 12))
        o.append(box("Apron", (0.03, 0.56, 0.075), (sx * 0.635, 0, 0.7275), m.wood_y, 0.005))
    o.append(box("Apron", (1.24, 0.03, 0.075), (0, 0.31, 0.7275), m.wood_x, 0.005))
    o.append(box("Drawer", (0.5, 0.04, 0.13), (0.34, -0.32, 0.705), m.wood_x, 0.01))
    o.append(box("Drawer L", (0.5, 0.04, 0.13), (-0.34, -0.32, 0.705), m.wood_x, 0.01))
    for x in (0.34, -0.34):
        o.append(sphere("Knob", 0.02, (x, -0.35, 0.705), m.brass, seg=12))
    return o


def chair(m):
    o = [
        box("Seat", (0.46, 0.44, 0.045), (0, 0, 0.46), m.wood_x, 0.015),
        box("Seat cushion", (0.41, 0.39, 0.05), (0, 0.01, 0.505), m.cushion, 0.022, segs=4),
        box("Back rail", (0.44, 0.03, 0.09), (0, -0.19, 0.95), m.wood_x, 0.014),
        box("Back rail low", (0.4, 0.03, 0.05), (0, -0.19, 0.62), m.wood_x, 0.01),
    ]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(cyl("Chair leg", 0.017, 0.022, 0.46, (sx * 0.19, sy * 0.18, 0.23), m.wood_z, 10))
        o.append(cyl("Back post", 0.02, 0.02, 0.515, (sx * 0.19, -0.19, 0.7175), m.wood_z, 10))
    for x in (-0.09, 0, 0.09):
        o.append(box("Slat", (0.035, 0.02, 0.29), (x, -0.19, 0.78), m.wood_z, 0.006))
    return o


def bookshelf(m, rnd):
    # sides run full height; boards and back fit between them, boards stop at the back
    o = [box("Shelf back", (0.84, 0.015, 1.765), (0, 0.1525, 0.9175), m.dark_z, 0.003)]
    for sx in (-1, 1):
        o.append(box("Shelf side", (0.03, 0.32, 1.8), (sx * 0.435, 0, 0.9), m.wood_z, 0.008))
    levels = [0.05, 0.48, 0.91, 1.34, 1.785]
    for z in levels:
        o.append(box("Shelf", (0.84, 0.305, 0.03), (0, -0.0075, z), m.wood_x, 0.006))
    # No books: the shelf starts empty and fills with one book per brave start (added live in the app).
    return o


def floor_lamp(m):
    return [
        cyl("Lamp base", 0.26, 0.22, 0.05, (0, 0, 0.025), m.dark_z, 32),
        cyl("Lamp pole", 0.022, 0.022, 1.56, (0, 0, 0.81), m.brass, 12),
        cyl("Lamp shade", 0.32, 0.18, 0.36, (0, 0, 1.63), m.shade, 48, caps=False),
        sphere("Lamp bulb", 0.05, (0, 0, 1.56), m.bulb),
    ]


def rug(m):
    return [cyl("Rug", 1.55, 1.55, 0.015, (0, 0, 0.0105), m.rug, 128, bevel=0.004)]


def armchair(m):
    """The one-person sofa in the corner. Fabric parts are grouped as "sofa" so the app can recolour them."""
    f = m.armchair
    o = [
        box("Chair base", (0.86, 0.78, 0.3), (0, 0, 0.26), f, 0.06, segs=4, grp="sofa"),
        box("Seat cushion", (0.62, 0.62, 0.13), (0, -0.05, 0.47), f, 0.05, segs=4, grp="sofa"),
        box("Chair back", (0.86, 0.2, 0.62), (0, 0.3, 0.7), f, 0.07, segs=4, grp="sofa"),
        box("Back cushion", (0.6, 0.14, 0.42), (0, 0.17, 0.72), f, 0.06, segs=4, grp="sofa"),
    ]
    for sx in (-1, 1):
        o.append(box("Arm", (0.14, 0.78, 0.3), (sx * 0.39, 0, 0.55), f, 0.06, segs=4, grp="sofa"))
        for sy in (-1, 1):
            o.append(cyl("Chair foot", 0.025, 0.03, 0.1, (sx * 0.35, sy * 0.32, 0.05), m.dark_z, 12))
    return o


SHELF_SCALE = 1.35


def string_lights(m, name, anchors, sag, lights=3, step=0.2):
    """Warm fairy lights: a thin wire hanging in scallops between wall anchors, with a small
    glowing bulb every `step` metres and a few soft point lights so the glow lands on the walls.
    anchors: Blender (x, y, z) points; the room side (for the lights) is towards the centre."""
    pts = []
    for a, b in zip(anchors, anchors[1:]):
        a, b = Vector(a), Vector(b)
        n = max(6, int((b - a).length / 0.05))
        for k in range(n + (b == Vector(anchors[-1]))):
            t = k / n
            pts.append(a.lerp(b, t) - Vector((0, 0, sag * 4 * t * (1 - t))))
    o = [tube(name + " wire", pts, 0.004, m.wire)]
    dist, last = 0.0, pts[0]
    for q in pts[1:]:
        dist += (q - last).length
        last = q
        if dist >= step:
            dist = 0.0
            o.append(sphere(name + " bulb", 0.02, q - Vector((0, 0, 0.026)), m.fairy, scale=(1, 1, 1.35), seg=10))
    for k in range(lights):
        q = pts[int((k + 0.5) / lights * (len(pts) - 1))]
        inward = Vector((-q.x, 1.0 - q.y, 0)).normalized() * 0.15
        GLOW_LIGHTS.append(light(name + " glow", "POINT", "#ffc46b", 5.0, q + inward - Vector((0, 0, 0.05))))
    return o


def lantern(m):
    """A small iron lantern on the floor with a glowing candle inside (local coords, base at 0)."""
    o = [cyl("Lantern base", 0.1, 0.1, 0.03, (0, 0, 0.015), m.iron, 4, rot=[("Z", math.pi / 4)])]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(cyl("Lantern post", 0.007, 0.007, 0.24, (sx * 0.058, sy * 0.058, 0.15), m.iron, 8))
    o.append(cyl("Lantern roof", 0.105, 0.015, 0.08, (0, 0, 0.31), m.iron, 4, rot=[("Z", math.pi / 4)]))
    o.append(cyl("Lantern knob", 0.015, 0.015, 0.03, (0, 0, 0.365), m.iron, 10))
    o.append(cyl("Candle", 0.032, 0.032, 0.1, (0, 0, 0.08), m.wax, 20))
    o.append(sphere("Flame", 0.014, (0, 0, 0.153), m.flame, scale=(1, 1, 2.0), seg=10))
    return o


def warm_extras(m, style):
    """The warm, magical touches: fairy lights along the walls and two candle lanterns."""
    x = HX - 0.07
    if style == "parisian":
        zl, zr, sag_l, sag_r = 2.95, 2.95, 0.16, 0.16  # under the cornice
    else:
        zl, zr, sag_l, sag_r = 2.58, 2.64, 0.14, 0.1  # under the eaves
    ys = [-1.7, -0.3, 1.1, 2.5, 3.9]
    string_lights(m, "Fairy L", [(-x, y, zl) for y in ys], sag_l)
    string_lights(m, "Fairy R", [(x, y, zr) for y in ys], sag_r)
    if style == "cabin":
        # a swag up under the gable, following the roof line above the curtain rod
        xs = [-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0]
        string_lights(m, "Fairy gable", [(xx, YB - 0.06, roof_z(xx) - 0.24) for xx in xs], 0.1, lights=4)
    for at in (T(-3.2, 0, 0.35), T(3.15, 0, -0.85)):
        place(lantern(m), at)
        GLOW_LIGHTS.append(light("Lantern glow", "POINT", "#ffb45c", 6.0, Vector(at) + Vector((0, 0, 0.16))))


def build_props(m, p):
    """The basic room every style shares: rug, desk, chair, empty bookshelf, one-person sofa
    in the corner and a floor lamp. Nothing on the desk or walls: the app adds the live things
    (desk clock, books, tree), and later the user adds her own decorations."""
    rnd = random.Random(7)
    place(rug(m), T(0, 0, -1.4), 0.3)
    place(desk(m), T(0, 0, -3.35))
    place(chair(m), T(0.15, 0, -2.6), -0.15)
    # the bookshelf is 1.35x larger than before and stands against the right wall, facing -x
    place(bookshelf(m, rnd), T(3.3, 0, -2.0), -math.pi / 2, SHELF_SCALE)
    place(armchair(m), T(-2.6, 0, -0.6), face_center(-2.6, -0.6))
    lamp = place(floor_lamp(m), T(-3.0, 0, -2.6))
    for o in lamp:
        o["grp"] = "lamp"
    warm_extras(m, p["style"])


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


def setup_scene(p, style):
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
    fz = P_CEIL - 0.4 if style == "parisian" else RIDGE - 0.4
    light("Fill", "AREA", p["fill"][0], p["fill"][1], (0, 0.8, fz), aim=(0, 0.1, -1), size=(4.0, 3.0))
    lamp_light = light("Lamp light", "POINT", p["lamp"][0], p["lamp"][1], T(-3.0, 1.58, -2.6))
    cam_d = bpy.data.cameras.new("Camera")
    cam_d.sensor_fit, cam_d.angle_y = "VERTICAL", math.radians(45)
    cam = bpy.data.objects.new("Camera", cam_d)
    COLL.objects.link(cam)
    # the dollhouse view: the whole cabin from in front of its open side
    cam.location = T(0, 2.6, 8.6)
    cam.rotation_euler = (T(0, 1.6, -1.2) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    return lamp_light


def render_preview(style):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1200, 750
    sc.cycles.samples, sc.cycles.use_denoising = 48, True
    sc.render.image_settings.file_format = "JPEG"
    sc.render.filepath = os.path.join(RENDER_DIR, f"{style}-preview.jpg")
    bpy.ops.render.render(write_still=True)
    # and one from outside, back left, to check the siding, stone, chimney and roof
    cam = sc.camera
    keep = cam.location.copy(), cam.rotation_euler.copy()
    shots = {"outside": (T(-7.5, 4.0, -10.5), T(0, 1.6, -2.0))}
    if style == "parisian":
        shots = {"outside": (T(-10.5, 1.5, -16.0), T(0, -1.2, -3.0)), "front": (T(0, -0.8, 18.5), T(0, -0.8, -1.0))}
    for shot, (at, look) in shots.items():
        cam.location = at
        cam.rotation_euler = (look - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(RENDER_DIR, f"{style}-{shot}.jpg")
        bpy.ops.render.render(write_still=True)
    cam.location, cam.rotation_euler = keep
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


def tag_ext():
    """Stamp each face with whether its object is exterior (seen from afar), before joining."""
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            if o.modifiers:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
                o.modifiers.clear()
                o.data = me
            a = o.data.attributes.new(EXT, "INT", "FACE")
            a.data.foreach_set("value", [1 if o.get(EXT) else 0] * len(o.data.polygons))


def shrink_ext_islands(o, f=0.35):
    """Exterior UV islands get a third of the texels, so the inside stays crisp."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uvl = bm.loops.layers.uv.active
    ext = bm.faces.layers.int.get(EXT)
    if ext is None:
        bm.free()
        return
    bm.faces.ensure_lookup_table()
    parent = list(range(len(bm.faces)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        f1, f2 = e.link_faces
        uv1 = {l.vert: l[uvl].uv for l in f1.loops if l.vert in e.verts}
        uv2 = {l.vert: l[uvl].uv for l in f2.loops if l.vert in e.verts}
        if all((uv1[v] - uv2[v]).length < 1e-6 for v in e.verts):
            parent[find(f1.index)] = find(f2.index)
    islands = {}
    for fc in bm.faces:
        islands.setdefault(find(fc.index), []).append(fc)
    for faces in islands.values():
        if sum(fc[ext] for fc in faces) * 2 < len(faces):
            continue
        uvs = [l[uvl].uv for fc in faces for l in fc.loops]
        cx = sum(u.x for u in uvs) / len(uvs)
        cy = sum(u.y for u in uvs) / len(uvs)
        for fc in faces:
            for l in fc.loops:
                uv = l[uvl].uv
                l[uvl].uv = (cx + (uv.x - cx) * f, cy + (uv.y - cy) * f)
    bm.to_mesh(o.data)
    bm.free()


def unwrap(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:
        shrink_ext_islands(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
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
    p = dict(PALETTES[style], style=style)
    GLOW_LIGHTS.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    COLL = bpy.context.scene.collection
    m = Mats(p)
    build_shell(m, p, style)
    build_props(m, p)
    lamp_light = setup_scene(p, style)
    os.makedirs(BLEND_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{style}.blend"), compress=True)
    print(f"[{style}] saved .blend")
    if PREVIEW:
        os.makedirs(RENDER_DIR, exist_ok=True)
        render_preview(style)
        print(f"[{style}] preview rendered")
    if not BAKE:
        return

    tag_ext()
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
        for mt, k in ((m.fairy, "fairy"), (m.flame, "flame"), (m.wax, "wax")):
            mt.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = GLOW[k] if on else 0.0
        for g in GLOW_LIGHTS:
            g.hide_render = not on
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
        for attr in ("pc", EXT):
            if attr in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[attr])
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
