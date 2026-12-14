"""Find z-fighting in a built room: faces of different objects that lie in the same plane
(within 2 mm), face the same way and overlap by more than 1 cm². Those flicker in the app.

    /Applications/Blender.app/Contents/MacOS/Blender -b blender/rooms/cabin.blend -P blender/scripts/check_overlaps.py

Run it on the saved .blend (before the meshes are joined). Exits 1 if anything is found.
"""

import sys
from collections import defaultdict

import bpy
from mathutils import Vector

TOL, MIN_AREA = 0.002, 1e-4


def tris():
    deps = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.get("grp") in ("skip", "marker"):
            continue
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        mw = o.matrix_world
        for t in me.loop_triangles:
            p = [mw @ me.vertices[i].co for i in t.vertices]
            n = (p[1] - p[0]).cross(p[2] - p[0])
            if n.length < 1e-9:
                continue
            n.normalize()
            out.append((o.name, p, n, n.dot(p[0])))
        ev.to_mesh_clear()
    return out


def clip(poly, a, b):
    """Keep the part of poly on the left of a->b (2D)."""
    res = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        sp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
        sq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])
        if sp >= 0:
            res.append(p)
        if (sp >= 0) != (sq >= 0):
            t = sp / (sp - sq)
            res.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return res


def area(poly):
    return 0.5 * sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))


def overlap(t1, t2, n):
    u = n.orthogonal().normalized()
    v = n.cross(u)
    a = [(p.dot(u), p.dot(v)) for p in t1]
    b = [(p.dot(u), p.dot(v)) for p in t2]
    if area(a) < 0:
        a.reverse()
    if area(b) < 0:
        b.reverse()
    poly = b
    for i in range(3):
        poly = clip(poly, a[i], a[(i + 1) % 3])
        if len(poly) < 3:
            return 0.0
    return abs(area(poly))


def main():
    ts = tris()
    buckets = defaultdict(list)
    for i, (name, p, n, d) in enumerate(ts):
        key = (round(n.x * 200), round(n.y * 200), round(n.z * 200), round(d / TOL))
        buckets[key].append(i)
    found = defaultdict(float)
    seen = set()
    for key, idx in buckets.items():
        # neighbours in plane offset catch pairs that straddle a bucket edge
        cand = list(idx)
        for dd in (-1, 1):
            cand += buckets.get((key[0], key[1], key[2], key[3] + dd), [])
        for i in idx:
            ni, pi, nn, di = ts[i][0], ts[i][1], ts[i][2], ts[i][3]
            lo = [min(c[k] for c in pi) for k in range(3)]
            hi = [max(c[k] for c in pi) for k in range(3)]
            for j in cand:
                if j <= i or (i, j) in seen:
                    continue
                nj, pj, nm, dj = ts[j]
                if nj == ni or nn.dot(nm) < 0.9995 or abs(di - dj) > TOL:
                    continue
                if any(max(c[k] for c in pj) < lo[k] - TOL or min(c[k] for c in pj) > hi[k] + TOL for k in range(3)):
                    continue
                seen.add((i, j))
                a = overlap(pi, pj, nn)
                if a > 0:
                    found[tuple(sorted((ni, nj)))] += a
    bad = {k: v for k, v in found.items() if v > MIN_AREA}
    for (a, b), v in sorted(bad.items(), key=lambda kv: -kv[1]):
        print(f"OVERLAP {a} <-> {b}: {v * 1e4:.1f} cm²")
    print(f"[overlaps] {len(ts)} triangles checked, {len(bad)} overlapping pairs")
    sys.exit(1 if bad else 0)


main()
