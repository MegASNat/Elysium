"""Build Elysium's study room in Blender, one scene per style, fully from code.

Run headless from the repo root (see blender/README.md):

    /Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py -- [sketch] [cocoa]
        [--preview]          also render a preview still to blender/renders/
        [--no-bake]          stop after saving the .blend (fast, for layout work)
        [--samples 384]      Cycles samples for the light bake
        [--size 2048]        bake atlas size in pixels

What it does, per style:
  1. models the basic room (bevelled furniture, curved wall, straight pleated curtains, rug, empty shelf)
     with procedural PBR materials (wood grain, floor planks, plaster, gingham, fabric sheen)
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


class Mats:
    def __init__(self, p):
        self.p = p
        self.wood_x = mat_wood("Wood X", p["wood"], p["wood_dark"], "x")
        self.wood_y = mat_wood("Wood Y", p["wood"], p["wood_dark"], "y")
        self.wood_z = mat_wood("Wood Z", p["wood"], p["wood_dark"], "z")
        self.dark_z = mat_wood("Dark wood", p["wood_dark"], shade(p["wood_dark"], 0.6), "z")
        self.planks = mat_planks("Floor planks", p["floor"])
        self.wall = mat_wall("Wall", p)
        self.lining = mat_lining("Wall lining", p.get("lining", "#9a6a43"))
        self.siding = mat_siding("Siding", p.get("siding", "#d8a96a"))
        self.ceilboards = mat_ceiling("Ceiling boards", p.get("ceiling", "#b9875a"))
        self.stone = mat_stone("Stone", p.get("stone", "#8b8378"))
        self.metal = mat_metal_roof("Metal roof", p.get("roof", "#a9adb0"))
        self.grass = mat_plain("Grass", p.get("grass", "#86a55c"), 0.9)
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


# ---------------------------------------------------------------- the cabin shell
#
# The Cabin (decision 0008) is the base design every room style shares: a rectangular wooden
# cabin cut open at the front like a dollhouse. Interior x -3.6..3.6, back wall inner face at
# three z=-4.2, open front at z=+2.0, eave walls 2.7 high, ridge front-to-back at 4.6, exposed
# rafters and ridge beam under a boarded ceiling, a stone foundation and chimney outside and a
# light grey standing-seam metal roof. Nothing is exported outside the window: the app draws
# the outdoors live.

HX = 3.6  # interior half width
YB, YF = 4.2, -2.0  # Blender y of the back wall inner face and of the open front
EAVE, RIDGE = 2.7, 4.6
WALL_T = 0.16  # wall thickness (lining + studs + siding)
ROOF_T = 0.18
OVER_SIDE, OVER_BACK = 0.45, 0.4


def roof_z(x):
    """Inner roof (ceiling) height above x."""
    return RIDGE - (RIDGE - EAVE) * min(1.0, abs(x) / HX)


def face(name, pts, mat, grp, inward, thick=0.0, smooth=False):
    """One flat polygon (Blender coords). `inward` is the direction its front should face."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(q) for q in pts])
    bm.normal_update()
    if f.normal.dot(Vector(inward)) < 0:
        bmesh.ops.reverse_faces(bm, faces=[f])
    o = from_bm(name, bm, mat, grp, smooth=smooth)
    if thick:
        sol = o.modifiers.new("Thickness", "SOLIDIFY")
        sol.thickness, sol.offset = thick, -1.0  # grows away from the front, i.e. outward
    return o


def back_wall_pieces(y):
    """The gable back wall as four polygons around the window opening (x, z pairs)."""
    hw = WIN_W / 2
    return [
        [(-HX, 0), (-hw, 0), (-hw, roof_z(-hw)), (-HX, EAVE)],
        [(hw, 0), (HX, 0), (HX, EAVE), (hw, roof_z(hw))],
        [(-hw, 0), (hw, 0), (hw, WIN_B), (-hw, WIN_B)],
        [(-hw, WIN_T), (hw, WIN_T), (hw, roof_z(hw)), (0, RIDGE), (-hw, roof_z(-hw))],
    ]


CURTAIN_Y = YB - 0.16  # curtains hang just in front of the back wall


def curtain(name, x0, x1, mat, seed):
    """A straight, floor-length panel with soft even pleats, hanging from rings on the rod."""
    rnd = random.Random(seed)
    nx, nz = 120, 48
    top, bottom = 3.18, 0.03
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


def curtain_rod(m, half):
    """Straight brass rod on two wall brackets, with finials and a ring above each pleat."""
    z, y = 3.27, CURTAIN_Y
    o = [cyl("Curtain rod", 0.017, 0.017, 2 * half, (0, y, z), m.brass, 20, rot=[("Y", math.pi / 2)], grp="shell")]
    for s in (-1, 1):
        o.append(sphere("Rod finial", 0.034, (s * (half + 0.03), y, z), m.brass, grp="shell"))
        xb = s * (half - 0.2)
        o.append(cyl("Rod bracket", 0.01, 0.01, YB - y, (xb, (YB + y) / 2, z), m.brass, 12, rot=[("X", math.pi / 2)], grp="shell"))
        o.append(cyl("Bracket plate", 0.03, 0.03, 0.012, (xb, YB - 0.006, z), m.brass, 20, rot=[("X", math.pi / 2)], grp="shell"))
    for x0, x1 in ((-1.8, -1.08), (1.08, 1.8)):
        for k in range(8):
            x = x0 + (x1 - x0) * (k + 0.5) / 8
            ring = cyl("Curtain ring", 0.026, 0.026, 0.008, (x, y, 3.24), m.brass, 16, caps=False, rot=[("Y", math.pi / 2)], grp="shell")
            ring.modifiers.new("Ring", "SOLIDIFY").thickness = 0.006
            o.append(ring)
    return o


def build_shell(m, p):
    objs = []
    ext = WALL_T
    yb_out = YB + ext

    # floor: planks inside, a timber rim along the open front, stone foundation all round outside
    objs.append(face("Floor", [(-HX, YF, 0), (HX, YF, 0), (HX, YB, 0), (-HX, YB, 0)], m.planks, "shell", (0, 0, 1)))
    objs.append(box("Floor rim", (2 * (HX + ext) + 0.08, 0.12, 0.36), (0, YF - 0.06, -0.17), m.dark_z, 0.01, grp="shell"))
    fx, fb = HX + ext + 0.06, yb_out + 0.06
    objs.append(box("Foundation back", (2 * fx, 0.22, 0.42), (0, fb - 0.11, -0.13), m.stone, 0.02, grp="shell"))
    for s in (-1, 1):
        objs.append(box("Foundation side", (0.22, fb - YF, 0.42), (s * (fx - 0.11), (fb + YF) / 2, -0.13), m.stone, 0.02, grp="shell"))
    objs.append(box("Front step", (1.3, 0.38, 0.16), (0, YF - 0.3, -0.22), m.stone, 0.02, grp="shell"))

    # walls: interior board-and-batten lining (its own "walls" mesh, so the app can recolour it)
    # and the honey pine lap siding outside, which also shows as the clean cut edge at the front
    for s in (-1, 1):
        objs.append(face("Side lining", [(s * HX, YF, 0), (s * HX, YB, 0), (s * HX, YB, EAVE), (s * HX, YF, EAVE)], m.lining, "walls", (-s, 0, 0)))
        xo = s * (HX + ext)
        objs.append(face("Side siding", [(xo, YF, -0.05), (xo, yb_out, -0.05), (xo, yb_out, EAVE + 0.02), (xo, YF, EAVE + 0.02)], m.siding, "shell", (s, 0, 0), thick=ext - 0.01))
        # trim boards on the front cut edge of each wall
        objs.append(box("Cut trim", (ext + 0.04, 0.05, EAVE + 0.05), (s * (HX + ext / 2), YF - 0.02, (EAVE - 0.05) / 2), m.wood_z, 0.008, grp="shell"))
    for poly in back_wall_pieces(YB):
        objs.append(face("Back lining", [(x, YB, z) for x, z in poly], m.lining, "walls", (0, -1, 0)))
        objs.append(face("Back siding", [(x * (HX + ext) / HX if abs(x) == HX else x, yb_out, z) for x, z in poly], m.siding, "shell", (0, 1, 0), thick=ext - 0.01))

    # roof: boarded ceiling inside, light grey standing-seam metal outside, fascia and cut trim
    ya, yz = YF, yb_out + OVER_BACK
    run = HX + ext + OVER_SIDE
    drop = (RIDGE - EAVE) * (run / HX)
    for s in (-1, 1):
        objs.append(face("Ceiling", [(0, YF, RIDGE), (0, YB, RIDGE), (s * HX, YB, EAVE), (s * HX, YF, EAVE)], m.ceilboards, "shell", (-s * 0.5, 0, -1)))
        lift = ROOF_T + 0.02
        objs.append(
            face(
                "Roof",
                [(0, ya, RIDGE + lift), (0, yz, RIDGE + lift), (s * run, yz, RIDGE + lift - drop), (s * run, ya, RIDGE + lift - drop)],
                m.metal,
                "shell",
                (s * 0.5, 0, 1),
                thick=ROOF_T,
            )
        )
        # fascia along the eave
        objs.append(box("Fascia", (0.04, yz - ya, 0.22), (s * run, (ya + yz) / 2, RIDGE + lift - drop - 0.06), m.wood_y, 0.006, grp="shell"))
    # metal ridge cap along the top
    objs.append(box("Ridge cap", (0.3, yz - ya, 0.06), (0, (ya + yz) / 2, RIDGE + ROOF_T + 0.04), m.metal, 0.01, grp="shell"))
    # front cut trim and back barge boards along both roof slopes
    for s in (-1, 1):
        L = math.hypot(run, drop)
        ang = math.atan2(drop, run)
        objs.append(box("Roof cut trim", (L + 0.02, 0.04, ROOF_T + 0.06), (s * run / 2, ya - 0.02, RIDGE + 0.11 - drop / 2), m.trim, 0.006, rot=[("Y", s * ang)], grp="shell"))
        objs.append(box("Barge board", (L + 0.02, 0.05, ROOF_T + 0.1), (s * run / 2, yz + 0.02, RIDGE + 0.06 - drop / 2), m.wood_y, 0.006, rot=[("Y", s * ang)], grp="shell"))

    # exposed structure: ridge beam, rafters on both slopes, top plates along the walls
    objs.append(box("Ridge beam", (0.16, YB - YF, 0.26), (0, (YB + YF) / 2, RIDGE - 0.13), m.dark_z, 0.012, grp="shell"))
    L = math.hypot(HX, RIDGE - EAVE)
    ang = math.atan2(RIDGE - EAVE, HX)
    k = 0
    y = YF + 0.25
    while y < YB - 0.1:
        for s in (-1, 1):
            objs.append(box("Rafter", (L, 0.09, 0.16), (s * HX / 2, y, (RIDGE + EAVE) / 2 - 0.09), m.dark_z, 0.01, rot=[("Y", s * ang)], grp="shell"))
        y += 0.8
        k += 1
    for s in (-1, 1):
        objs.append(box("Top plate", (0.16, YB - YF, 0.14), (s * (HX - 0.06), (YB + YF) / 2, EAVE - 0.07), m.dark_z, 0.01, grp="shell"))
        objs.append(box("Corner post", (0.16, 0.16, EAVE), (s * (HX - 0.06), YB - 0.06, EAVE / 2), m.dark_z, 0.01, grp="shell"))
        objs.append(box("Baseboard", (0.03, YB - YF, 0.14), (s * (HX - 0.015), (YB + YF) / 2, 0.07), m.dark_z, 0.004, grp="shell"))
    objs.append(box("Baseboard", (2 * HX, 0.03, 0.14), (0, YB - 0.015, 0.07), m.dark_z, 0.004, grp="shell"))

    # stone chimney on the outside of the back wall, rising past the roof
    cx = 2.3
    objs.append(box("Chimney", (0.9, 0.7, RIDGE + 1.1 + 0.35), (cx, yb_out + 0.35, (RIDGE + 1.1 - 0.35) / 2), m.stone, 0.03, grp="shell"))
    objs.append(box("Chimney cap", (1.0, 0.8, 0.1), (cx, yb_out + 0.35, RIDGE + 1.1), m.stone, 0.02, grp="shell"))

    # window: reveal through the wall, painted frame with small panes, sills inside and out
    yj = YB + ext / 2
    objs += [
        box("Jamb top", (WIN_W, ext, 0.04), (0, yj, WIN_T - 0.02), m.trim, 0.004, grp="shell"),
        box("Jamb L", (0.04, ext, WIN_T - WIN_B), (-WIN_W / 2 + 0.02, yj, (WIN_T + WIN_B) / 2), m.trim, 0.004, grp="shell"),
        box("Jamb R", (0.04, ext, WIN_T - WIN_B), (WIN_W / 2 - 0.02, yj, (WIN_T + WIN_B) / 2), m.trim, 0.004, grp="shell"),
        box("Sill", (WIN_W + 0.3, 0.26, 0.05), (0, YB - 0.08, WIN_B - 0.025), m.wood_x, 0.01, grp="shell"),
        box("Outer sill", (WIN_W + 0.2, 0.16, 0.05), (0, yb_out + 0.06, WIN_B - 0.03), m.wood_x, 0.01, grp="shell"),
        box("Outer trim top", (WIN_W + 0.3, 0.04, 0.12), (0, yb_out + 0.02, WIN_T + 0.06), m.trim, 0.004, grp="shell"),
    ]
    for s in (-1, 1):
        objs.append(box("Outer trim", (0.12, 0.04, WIN_T - WIN_B), (s * (WIN_W / 2 + 0.06), yb_out + 0.02, (WIN_T + WIN_B) / 2), m.trim, 0.004, grp="shell"))
    fy, wc, hw = YB + 0.04, (WIN_T + WIN_B) / 2, WIN_W / 2
    for name, size, at in [
        ("Frame top", (WIN_W + 0.12, 0.08, 0.08), (0, fy - 0.06, WIN_T)),
        ("Frame bottom", (WIN_W + 0.12, 0.08, 0.07), (0, fy - 0.06, WIN_B + 0.02)),
        ("Frame L", (0.08, 0.08, WIN_T - WIN_B), (-hw, fy - 0.06, wc)),
        ("Frame R", (0.08, 0.08, WIN_T - WIN_B), (hw, fy - 0.06, wc)),
    ]:
        objs.append(box(name, size, at, m.paint, 0.008, grp="shell"))
    for x in (-hw / 3, hw / 3):  # two thin vertical bars: three columns of panes
        objs.append(box("Mullion", (0.035, 0.05, WIN_T - WIN_B), (x, fy - 0.05, wc), m.paint, 0.006, grp="shell"))
    for k in range(1, 4):  # three thin horizontal bars: four rows of panes
        objs.append(box("Muntin", (WIN_W, 0.05, 0.035), (0, fy - 0.05, WIN_B + (WIN_T - WIN_B) * k / 4), m.paint, 0.006, grp="shell"))

    # straight curtains on a straight rod (nothing hung on the walls)
    objs.append(curtain("Curtain L", -1.8, -1.08, m.curtain, 1))
    objs.append(curtain("Curtain R", 1.08, 1.8, m.curtain, 2))
    objs += curtain_rod(m, 1.9)

    # bake-only surroundings: a meadow ground for bounce light. Never exported.
    g = face("Bake ground", [(-30, -30, -0.35), (30, -30, -0.35), (30, 30, -0.35), (-30, 30, -0.35)], m.grass, "skip", (0, 0, 1))
    g.visible_camera = False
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


def bookshelf(m, rnd):
    o = [box("Shelf back", (0.87, 0.015, 1.78), (0, 0.152, 0.9), m.dark_z, 0.003)]
    for sx in (-1, 1):
        o.append(box("Shelf side", (0.03, 0.32, 1.8), (sx * 0.435, 0, 0.9), m.wood_z, 0.008))
    levels = [0.05, 0.48, 0.91, 1.34, 1.785]
    for z in levels:
        o.append(box("Shelf", (0.84, 0.32, 0.03), (0, 0, z), m.wood_x, 0.006))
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
    return [cyl("Rug", 1.55, 1.55, 0.015, (0, 0, 0.0075), m.rug, 128, bevel=0.004)]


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
    light("Fill", "AREA", p["fill"][0], p["fill"][1], (0, 0.8, RIDGE - 0.4), aim=(0, 0.1, -1), size=(4.0, 3.0))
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
    cam.location = T(-7.5, 4.0, -10.5)
    cam.rotation_euler = (T(0, 1.6, -2.0) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(RENDER_DIR, f"{style}-outside.jpg")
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
