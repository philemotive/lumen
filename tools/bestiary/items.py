"""Item sprites (docs/isaac-items.md). Two stages:
  blender -b --factory-startup --python-exit-code 1 -P tools/bestiary/items.py -- render OUTDIR [ids,...]
  python3 tools/bestiary/items.py pack OUTDIR static/bestiary          (Pillow + numpy; adds glow halo, atlas, manifest)
  python3 tools/bestiary/items.py contact OUTDIR contact.png
"""
import json
import math
import sys
from pathlib import Path

IDS = ("organ lure shell slack remora diver bloom scales ink fang crown eye heart siren moon rhythm lens clover "
       "magnet twin glass ballast combo oracle leech compass abyss jet flare anchor pearlbomb kelpwrap pedestal").split()
CELL, COLS = 128, 6


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


# ======================= Blender side =======================
def blender_main(out, only):
    import bpy
    from mathutils import Vector
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import geo
    OBJ = []

    def M(col, rough=.5, metal=0, emit=None, es=4, alpha=1, coat=0):
        m = bpy.data.materials.new("m")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        I = b.inputs
        I["Base Color"].default_value = (*lin(col), 1)
        I["Roughness"].default_value = rough
        I["Metallic"].default_value = metal
        I["Coat Weight"].default_value = coat
        I["Coat Roughness"].default_value = .1
        if emit:
            I["Emission Color"].default_value = (*lin(emit), 1)
            I["Emission Strength"].default_value = es
        if alpha < 1:
            I["Alpha"].default_value = alpha
            m.surface_render_method = "BLENDED"
        return m

    def G(col, es=5):
        return M("#000000", emit=col, es=es)

    def fin(o, loc, sc, rot, m):
        o.location = loc
        o.scale = sc if hasattr(sc, "__len__") else (sc, sc, sc)
        o.rotation_euler = [math.radians(a) for a in rot]
        o.data.materials.append(m)
        for p in o.data.polygons:
            p.use_smooth = True
        OBJ.append(o)
        return o

    def S(loc, sc, m, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=24, ring_count=14)
        return fin(bpy.context.object, loc, sc, rot, m)

    def C(loc, sc, m, rot=(0, 0, 0)):  # sc = (r, r, halfheight)
        bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=2, vertices=28)
        return fin(bpy.context.object, loc, sc, rot, m)

    def K(loc, sc, m, rot=(0, 0, 0), r2=0):  # cone/frustum, base z=-1 tip z=+1
        bpy.ops.mesh.primitive_cone_add(radius1=1, radius2=r2, depth=2, vertices=28)
        return fin(bpy.context.object, loc, sc, rot, m)

    def B(loc, sc, m, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=2)
        return fin(bpy.context.object, loc, sc, rot, m)

    def T(loc, R, r, m, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=36, minor_segments=12)
        return fin(bpy.context.object, loc, 1, rot, m)

    def rod(p0, p1, r, m, kind="C", r2=0):
        a, b = Vector(p0), Vector(p1)
        d = b - a
        q = d.to_track_quat("Z", "Y")
        e = [math.degrees(x) for x in q.to_euler()]
        f = C if kind == "C" else K
        if kind == "C":
            return f((a + b) / 2, (r, r, d.length / 2), m, e)
        return f((a + b) / 2, (r, r, d.length / 2), m, e, r2=r2)

    def chain(pts, rad, m):
        n = len(pts)
        for i, p in enumerate(pts):
            S(p, rad[i] if hasattr(rad, "__len__") else rad, m)

    def path(f, n):
        return [f(i / (n - 1)) for i in range(n)]

    def rock(loc, sc, m, seed=1, amt=.25, sub=2):
        import random
        rnd = random.Random(seed)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
        o = bpy.context.object
        for v in o.data.vertices:
            v.co *= 1 + rnd.uniform(-amt, amt)
        o = fin(o, loc, sc, (0, 0, 0), m)
        for p in o.data.polygons:
            p.use_smooth = False
        return o

    ANG = math.radians(50)

    def FP(x, y, off=0):
        """point in the camera-facing plane through the origin (x right, y up-in-image); off along the view normal"""
        return Vector((x, -y * 0 + (y * math.cos(ANG)) - off * math.sin(ANG), y * math.sin(ANG) + off * math.cos(ANG)))

    def bubble(loc, r):
        return S(loc, r, M("#9fd8ff", rough=.03, alpha=.16, coat=1))

    # ---------- the items; each returns the glow colour ----------
    def organ():
        gl = G("#46d8ff", 6)
        C((0, 0, 0), (.62, .62, .85), M("#9fd0e8", rough=.04, alpha=.22, coat=1))
        C((0, 0, .95), (.68, .68, .16), M("#3a3f45", .4, .8))
        C((0, 0, -.9), (.66, .66, .12), M("#3a3f45", .4, .8))
        for z, r in ((-.45, .36), (-.05, .42), (.35, .34)):
            S((0, 0, z), (r, r * .95, .2), gl)
        S((0, 0, 0), (.3, .3, .8), M("#1a6a88", .3, emit="#2ab8e8", es=2))
        for a in (0, 90, 180, 270):
            T((0, 0, 0.45 - a / 900), .42, .035, G("#d8f8ff", 8), (0, 0, 0))
        pts = [(-.3, -.1, -.6), (.2, -.2, -.25), (-.2, -.25, .05), (.25, -.3, .35), (-.1, -.3, .7)]
        for i in range(4):
            rod(pts[i], pts[i + 1], .045, G("#ffffff", 10))
        return "#46d8ff"

    def lure():
        pts = path(lambda t: (-.9 + 1.5 * t, 0, -.8 + 1.9 * math.sin(t * 1.5) ** 1.2 + .1 * t), 22)
        chain(pts, [.15 - .06 * i / 21 for i in range(22)], M("#24303a", .35, coat=.5))
        for i in range(0, 21, 4):
            K(pts[i], .06, M("#303c46"), (0, 0, 0))
        top = pts[-1]
        end = (top[0] + .2, 0, top[2] - .15)
        rod(top, end, .035, M("#24303a"))
        S((end[0] + .05, 0, end[2] - .22), .3, G("#ffe45c", 8))
        S((end[0] + .05, 0, end[2] - .22), .42, M("#fff2a0", alpha=.15, emit="#ffe45c", es=1.5))
        S((-.8, 0, -.8), (.55, .5, .35), M("#1c242c", .3, coat=.6))
        for x in (-1, -.8, -.6):
            K((x - .02, -.38, -.62), (.06, .06, .16), M("#e8f0f0", .2), (0, 0, 0))
        return "#ffe45c"

    def shell():
        n = 64
        pts = [FP(math.cos(t * 8.0) * (.06 + .85 * t), math.sin(t * 8.0) * (.06 + .85 * t)) for t in (i / (n - 1) for i in range(n))]
        rr = [.07 + .3 * (i / (n - 1)) for i in range(n)]
        chain(pts, rr, M("#e0d0aa", .35, coat=.6))
        for i in range(6, n, 6):
            S(pts[i] + Vector((0, -rr[i] * .8, rr[i] * .6)), rr[i] * .35, G("#58b8ff", 6))
        S(pts[-1] + Vector((0, -.05, .0)), rr[-1] * .8, G("#58b8ff", 4))
        return "#58b8ff"
    def slack():
        gl = M("#bfe0f0", .05, alpha=.28, coat=1)
        K((0, 0, .5), (.55, .55, .5), gl, (180, 0, 0), r2=.08)
        K((0, 0, -.5), (.55, .55, .5), gl, (0, 0, 0), r2=.08)
        K((0, 0, -.72), (.4, .4, .25), G("#ffb840", 3.5), (0, 0, 0), r2=.05)
        K((0, 0, .72), (.18, .18, .3), G("#ffb840", 3.5), (180, 0, 0), r2=.05)
        rod((0, 0, .45), (0, 0, -.2), .025, G("#ffd070", 6))
        for z in (1.05, -1.05):
            C((0, 0, z), (.7, .7, .08), M("#5a4630", .5, .2))
        for a in (0, 120, 240):
            x, y = .6 * math.cos(math.radians(a)), .6 * math.sin(math.radians(a))
            C((x, y, 0), (.05, .05, 1.0), M("#5a4630", .5, .2))
        for p0, p1 in (((-.3, -.5, .6), (.05, -.55, .05)), ((.05, -.55, .05), (-.15, -.55, -.4))):
            rod(p0, p1, .02, G("#e8fcff", 10))
        return "#ffb840"

    def remora():
        gr = M("#6c7880", .35, coat=.6)
        S((0, 0, 0), (1.0, .38, .32), gr)
        S((.75, 0, -.03), (.42, .3, .26), gr)
        K((-1.25, 0, 0), (.5, .04, .5), gr, (0, 90, 0), r2=.2)
        K((-1.4, 0, 0), (.1, .03, .55), gr, (0, 70, 0))
        K((.1, 0, -.42), (.18, .03, .25), gr, (180, 0, 0))
        S((.95, -.2, .08), .09, G("#a8f0ff", 8))
        S((.0, 0, .45), (.7, .26, .06), M("#2a3238", .5))
        for x in range(-4, 5):
            B((x * .15, 0, .53), (.02, .24, .02), G("#7ad0e0", 3))
        S((-.3, -.34, 0), (.5, .02, .15), M("#8aa0a8", .3, emit="#7ad0e0", es=.8))
        return "#7ad0e0"

    def diver():
        sh = M("#55505a", .5, coat=.3)
        S((0, 0, -.2), (1, .85, .28), sh)
        for i in range(7):
            a = math.radians(-150 + i * 50 / 1)
            T((0, 0, -.2), 1.0, 0.0, sh)
        S((0, 0, -.05), (.85, .7, .1), M("#d09a9a", .4, coat=.5))
        lid = S((0, .45, .5), (1, .85, .26), sh, (-50, 0, 0))
        for i in range(-3, 4):
            rod((i * .25, .15, .35), (i * .2, .7, .8), .015, M("#3a363e"))
        S((0, -.05, .22), .36, M("#fff8f0", .08, coat=1, emit="#d8f0ff", es=2.2))
        S((-.1, -.2, .42), .08, G("#ffffff", 10))
        return "#c8e8ff"

    def bloom():
        C((0, 0, -.5), (.09, .09, .7), M("#2a5a4a", .5))
        S((0, 0, -.1), (.3, .3, .06), M("#2a5a4a"))
        for i in range(8):
            a = i * 45
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            S((ca * .5, sa * .5, .55), (.42, .17, .1), M("#ff6ab8", .4, emit="#ff4aa0", es=1.4), (-25 * 0, 30, a - 90 + 90))
        for i in range(8):
            a = i * 45 + 22
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            S((ca * .34, sa * .34, .68), (.32, .14, .09), M("#ffa0d8", .4, emit="#ff7ac0", es=1.2), (0, 20, a))
        S((0, 0, .8), .26, G("#fff0a0", 9))
        for i in range(5):
            a = math.radians(i * 72)
            S((.36 * math.cos(a), .36 * math.sin(a), .85), .06, G("#ffd8ff", 8))
        return "#ff6ab8"

    def scales():
        for i in range(5):
            a = math.radians(-64 + i * 32)
            d = Vector((math.sin(a), 0, math.cos(a)))
            P = FP(d.x * .62, d.z * .62 - .5)
            S(P, (.27, .05, .66), M("#cfe0ea", .12, .9, emit="#7fe8ff", es=.6), (50 * 0, math.degrees(-a), 0))
            S(FP(d.x * 1.05, d.z * 1.05 - .5) + Vector((0, -.07, 0)), (.14, .03, .16), G("#8ff0ff", 3), (0, math.degrees(-a), 0))
            for k in (.35, .6, .85):
                S(FP(d.x * k, d.z * k - .5) + Vector((0, -.08 - .01 * i, 0)), .04, G("#ffffff", 6))
        S(FP(0, -.5), (.2, .14, .14), M("#2a323a", .3, .8))
        return "#8ff0ff"
    def ink():
        k = M("#0b0b12", .1, coat=1)
        S((0, 0, -.2), (.8, .75, .7), k)
        K((0, 0, .55), (.3, .3, .5), k, (0, 0, 0), r2=.05)
        S((0, 0, 1.0), .12, k)
        for i in range(5):
            a = i * 72
            pts = path(lambda t: (math.cos(math.radians(a)) * (.45 + .4 * t) + .1 * math.sin(t * 6), math.sin(math.radians(a)) * (.45 + .4 * t),
                                  -.7 - .35 * t), 10)
            chain(pts, [.14 * (1 - i2 / 12) for i2 in range(10)], M("#1a0f30", .2, emit="#6a2ad0", es=1.2))
        S((-.2, -.55, 0), (.3, .12, .26), G("#9a5aff", 5))
        S((.35, -.45, -.4), .1, G("#c090ff", 6))
        S((-.45, -.35, -.55), .07, G("#c090ff", 6))
        return "#8a4aff"

    def fang():
        gl = M("#d8f0f8", .04, alpha=.55, coat=1, emit="#58e8ff", es=.5)
        rod((-.5, 0, -1), (.0, 0, .0), .3, gl, "K", r2=.2)
        K((.0, 0, .15), (.2, .2, .6), gl, (0, 40, 0), r2=0)
        rod((-.5, 0, -.9), (.05, 0, .35), .08, G("#58e8ff", 7))
        S((-.55, 0, -1.05), (.45, .38, .25), M("#7a3a4a", .35, coat=.6))
        for x in (-.8, -.3):
            K((x, -.1, -1.0), (.06, .06, .18), M("#e8e0d8"), (0, 0, 0))
        return "#58e8ff"

    def crown():
        co = M("#c01830", .4, coat=.5)
        C((0, 0, -.5), (.85, .85, .22), co)
        T((0, 0, -.28), .85, .06, M("#e8c060", .3, .9))
        for i in range(8):
            a = math.radians(i * 45)
            h = 1.0 if i % 2 == 0 else .6
            x, y = .8 * math.cos(a), .8 * math.sin(a)
            K((x, y, -.2 + h / 2), (.14, .14, h / 2 + .1), co, (0, 0, 0), r2=.05)
            if i % 2 == 0:
                K((x * 1.15, y * 1.15, .1 + h * .2), (.07, .07, .22), co, (0, 0, 0), r2=.03)
            S((x, y, -.2 + h + .12), .1, G("#ff8a30", 8))
        for i in range(0, 8, 2):
            a = math.radians(i * 45)
            S((.85 * math.cos(a) * 1, .85 * math.sin(a) - 0.0, -.52), .1, G("#ffd070", 6))
        return "#ff8a30"

    def eye():
        S((0, 0, -.35), (1.1, 1.0, .55), M("#2a2e34", .75))
        for i, (x, y, r) in enumerate(((-.8, .1, .35), (.7, .2, .3), (0, .75, .4), (.0, -.8, .26), (-.5, -.6, .25), (.6, -.55, .22))):
            rock((x, y, -.1), (r, r, r * .9), M("#323840", .8), i + 3, .3)
        T((0, -.02, .12), .72, .12, M("#1c2026", .7), (-18, 0, 0))
        S((0, -.02, .18), .68, M("#d8f4ff", .1, emit="#4ad8ff", es=1.2, coat=1))
        n = Vector((0, -.45, .85)).normalized()
        S(n * .66 + Vector((0, -.02, .18)), (.28, .1, .28), M("#021018", .05, emit="#02b0d8", es=.4), (-30, 0, 0))
        S(n * .66 + Vector((0, -.02, .18)) + Vector((0, -.05, .04)), (.14, .06, .14), M("#000000", .05), (-30, 0, 0))
        S((-.18, -.45, .62), .06, G("#ffffff", 12))
        return "#4ad8ff"

    def heart():
        h = M("#6a1634", .25, coat=.9, emit="#a01040", es=1.0)
        S((-.32, 0, -.1), (.62, .55, .7), h, (0, 20, 0))
        S((.32, 0, -.1), (.58, .5, .65), h, (0, -20, 0))
        K((0, 0, -.65), (.5, .42, .55), h, (180, 0, 0), r2=.05)
        for x, a in ((-.38, -25), (.15, 12), (.5, 28)):
            C((x, -.05, .75), (.15, .15, .45), M("#8a2040", .25, coat=.8), (0, a, 0))
        S((-.12, -.15, .95), .2, G("#ff2a50", 5)) if False else None
        for p, r in (((-.45, -.5, .25), .1), ((-.1, -.6, -.1), .08), ((.35, -.55, .1), .1), ((.1, -.62, -.5), .07), ((-.3, -.55, -.4), .07)):
            S(p, r, G("#ff3a58", 9))
        S((0, -.3, .0), .3, G("#ff2a50", 4))
        return "#ff2a50"
    def siren():
        pts = path(lambda t: (math.cos(t * 7.5) * (.08 + .5 * t) - .1, 0, math.sin(t * 7.5) * (.08 + .5 * t) - .1), 40)
        chain(pts, [.07 + .24 * (i / 39) for i in range(40)], M("#f0c8b0", .3, coat=.8))
        S((.45, -.25, -.3), (.5, .3, .35), M("#f0c8b0", .3, coat=.8), (0, 0, 20))
        S((.55, -.5, -.3), (.34, .12, .22), G("#ff8ad0", 5), (0, 0, 20))
        for x, z, s in ((-.9, .7, 1), (-.35, 1.0, .8), (.9, .5, .9)):
            S((x, -.2, z), (.17 * s, .12 * s, .12 * s), G("#9af0ff", 8), (0, 0, 25))
            rod((x + .13 * s, -.2, z + .03), (x + .13 * s, -.2, z + .5 * s), .03 * s, G("#9af0ff", 8))
            B((x + .26 * s, -.2, z + .5 * s), (.12 * s, .02, .04), G("#9af0ff", 8), (0, 30, 0))
        return "#9af0ff"

    def moon():
        bubble((0, 0, 0), 1.1)
        S((0, 0, .15), (.65, .65, .45), M("#dcd4ff", .2, alpha=.7, emit="#b8a8ff", es=1.3))
        S((0, 0, .1), (.35, .35, .22), G("#e8dcff", 5))
        T((0, 0, .08), .5, .03, G("#ffffff", 5))
        for i in range(6):
            a = math.radians(i * 60)
            pts = path(lambda t: (.35 * math.cos(a) * (1 + .3 * t) + .08 * math.sin(t * 7), .35 * math.sin(a), -.1 - .65 * t), 8)
            chain(pts, [.06 * (1 - i2 / 11) for i2 in range(8)], M("#cfc4ff", .3, emit="#a090ff", es=1))
        S((-.4, -.5, .5), .1, M("#ffffff", alpha=.5, emit="#ffffff", es=2))
        return "#b8a8ff"

    def rhythm():
        n = Vector((0, -math.sin(ANG), math.cos(ANG)))
        C(FP(0, 0, -.05), (.98, .98, .08), M("#6a5a38", .3, .9), (50, 0, 0))
        T(FP(0, 0, 0), .98, .08, M("#9a8450", .3, .9), (50, 0, 0))
        m = 56
        for i in range(m):
            t = i / (m - 1)
            r = .12 + .66 * t
            S(FP(r * math.cos(t * 12), r * math.sin(t * 12), .1), .05 + .05 * t, G("#58e8d0", 7))
        T(FP(0, 1.1), .2, .05, M("#9a8450", .3, .9), (50, 0, 0))
        return "#58e8d0"
    def lens():
        C((0, 0, 0), (.95, .95, .09), M("#9ad0e0", .03, alpha=.35, coat=1), (90 - 40, 0, 0))
        T((0, 0, 0), .98, .1, M("#2a3036", .4, .8), (50, 0, 0))
        rot = math.radians(-40)
        for (x, z, ln, ang) in ((.0, .0, .9, 30), (.1, -.1, .65, -40), (-.1, .1, .6, 100), (.25, .15, .45, 160)):
            c = (x, z * math.cos(rot), z * math.sin(-rot) * 0 + z)
            B((x, -.12 + .05 * z, z * .85 + .0), (ln * .5, .02, .028), G("#8ff0ff", 8), (50, 0, ang))
        S((-.4, -.35, .5), (.25, .02, .1), M("#ffffff", alpha=.35, emit="#ffffff", es=1), (50, 0, 35))
        return "#8ff0ff"

    def clover():
        pts = path(lambda t: (.5 * math.sin(t * 2.5) * t, .0, -1.0 + 1.0 * t), 12)
        chain(pts, .06, M("#1c5a30", .5))
        gr = M("#2a9a50", .4, coat=.5, emit="#40e070", es=.5)
        for i in range(4):
            a = i * 90 + 45
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            ox, oz = ca * .0, 0
            for sgn in (-1, 1):
                b = math.radians(a + sgn * 22)
                S((math.cos(b) * .38, math.sin(b) * .38 * .75 - .0, .05 + .0), (.34, .27, .06), gr, (0, 0, math.degrees(b)))
            K((math.cos(math.radians(a)) * .22, math.sin(math.radians(a)) * .22 * .75, .05), (.1, .1, .14), gr, (0, 0, 0))
            rod((0, 0, .12), (ca * .6, sa * .5, .12), .025, G("#b8ffd0", 5))
        S((0, 0, .15), .09, G("#fff8a0", 9))
        return "#40e070"

    def magnet():
        rk = M("#59626c", .35, .5)
        n = 14
        pts = [(math.cos(math.pi * (i / (n - 1))) * .8, 0, -math.sin(math.pi * (i / (n - 1))) * .9 + .1) for i in range(n)]
        chain(pts, .27, rk)
        for sgn, c in ((-1, "#ff4a58"), (1, "#4a8aff")):
            S((sgn * -.8 if False else -sgn * .8, 0, .3), (.3, .3, .26), G(c, 6))
        import random
        r = random.Random(4)
        for i in range(40):
            sgn = r.choice((-1, 1))
            p = (sgn * .8 + r.uniform(-.35, .35), r.uniform(-.3, .1), .3 + r.uniform(.15, .5))
            K(p, (.03, .03, .12 + .08 * r.random()), M("#9aa2aa", .3, 1), (r.uniform(-30, 30), r.uniform(-30, 30), r.uniform(0, 360)))
        for sgn in (-1, 1):
            S((sgn * .8, -.1, .95), .06, G("#a8d8ff", 8))
        return "#7aa8ff"
    def twin():
        bubble((0, 0, 0), 1.15)
        for x, z, c, d in ((-.35, .25, "#ff9a40", 1), (.35, -.25, "#40d8ff", -1)):
            fb = M(c, .3, coat=.6, emit=c, es=.9)
            S((x, 0, z), (.42, .2, .25), fb)
            K((x - d * .5, 0, z), (.22, .03, .25), fb, (0, 90 * d, 0), r2=.05)
            K((x, 0, z + .24), (.12, .03, .14), fb, (0, 0, 0))
            S((x + d * .22, -.17, z + .06), .07, G("#ffffff", 10))
        S((-.5, -.55, .7), .07, M("#ffffff", alpha=.4, emit="#ffffff", es=1.5))
        return "#ffb060"

    def glass():
        gl = M("#cfeaf6", .03, alpha=.5, coat=1, emit="#58e0ff", es=.5)
        a, b = (-.9, 0, -.9), (.55, 0, .55)
        rod(a, b, .1, gl)
        rod((.55, 0, .55), (.95, 0, .95), .2, gl, "K", r2=.0)
        rod((.1, 0, .1), (.6, 0, .8), .1, gl, "K", r2=0) if False else None
        for sgn in (-1, 1):
            rod((.5, 0, .5), (.5 + sgn * .3 + .1, 0, .5 - sgn * .3 + .1), .09, gl, "K", r2=0)
        rod((-.85, 0, -.85), (.5, 0, .5), .035, G("#58e0ff", 8))
        for t in (.1, .4, .7):
            p = (-.9 + 1.45 * t, -.1, -.9 + 1.45 * t)
            B(p, (.14, .02, .02), G("#ffffff", 9), (0, 0, 0) if False else (0, 45, 0))
        C((-.95, 0, -.95), (.18, .18, .06), M("#2a3036", .4, .8), (0, 45, 0))
        return "#58e0ff"

    def ballast():
        ru = M("#6a3a22", .85, .3)
        K((0, 0, -.1), (.9, .7, .8), ru, (0, 0, 0), r2=.55)
        T((0, 0, .85), .3, .08, ru, (0, 0, 0))
        C((0, 0, -.92), (.95, .75, .06), M("#4a2a1a", .85, .3))
        for z in (-.3, .25):
            T((0, 0, z), .9 - (z + .1) * .35, .04, M("#8a4a28", .8, .4), (0, 0, 0)) if False else None
        for x in (-.55, .1, .5):
            S((x, -.55, -.1 + x * .1), (.12, .03, .08), G("#ff8a30", 5))
        for i in range(3):
            rock((-.5 + i * .5, -.58, .3), (.12, .04, .08), M("#9a5a30", .9), i, .3, 1)
        B((0, -.6, -.35), (.3, .02, .11), G("#ff8a30", 3))
        return "#ff8a30"

    def combo():
        bar = M("#4a5058", .55, .7)
        n = 6
        for i in range(n):
            t = i / (n - 1)
            p = (-1 + 2 * t, -.3 * math.sin(t * 5) * .0 + .0, .5 * math.sin(t * 6.0) - .0)
            ang = math.degrees(math.atan2(.5 * 6 * math.cos(t * 6) / 2, 1)) if False else 20 * math.cos(t * 6) * 3
            T(p, .3, .07, bar, (90 * (i % 2), 0 if i % 2 else 90, 0) if False else ((0, 0, ang) if i % 2 == 0 else (90, 0, ang)))
        import random
        r = random.Random(7)
        for i in range(22):
            t = r.random()
            p = (-1 + 2 * t + r.uniform(-.1, .1), r.uniform(-.25, .0), .5 * math.sin(t * 6.0) + r.uniform(-.22, .25))
            S(p, .06 + .05 * r.random(), M("#d8d0bc", .8))
        for t in (.1, .45, .8):
            S((-1 + 2 * t, -.3, .5 * math.sin(t * 6) + .1), .075, G("#4af0d8", 8))
        return "#4af0d8"

    def oracle():
        for a in (0, 120, 240):
            ar = math.radians(a)
            rod((math.cos(ar) * .8, math.sin(ar) * .8, -.75), (math.cos(ar) * .5, math.sin(ar) * .5, .0), .07, M("#3a3438", .4, .8))
        S((0, 0, .1), .72, M("#f4eaf6", .06, coat=1, emit="#b890ff", es=.5))
        for i, (rr, w) in enumerate(((.74, 0), (.72, 60), (.73, 120))):
            T((0, 0, .1), rr, .028, G("#c8a0ff", 5), (w, w * .5, i * 30))
        n = Vector((0, -.5, .6)).normalized()
        c = n * .7 + Vector((0, 0, .1))
        S(c, (.34, .12, .34), M("#f0f8ff", .05, emit="#e0b8ff", es=2), (-37, 0, 0))
        S(c + n * .05, (.21, .09, .21), G("#8a4aff", 8), (-37, 0, 0))
        S(c + n * .09, (.09, .06, .09), M("#000000", .05), (-37, 0, 0))
        return "#b890ff"

    def leech():
        m = 36
        pts = [(math.cos(t * 3.0 - 1.6) * -1.0, -.15 * math.sin(t * 6), math.sin(t * 3.0 - 1.6) * .8 + .5) for t in (i / (m - 1) for i in range(m))]
        rr = [.1 + .34 * math.sin(math.pi * (.06 + .88 * i / (m - 1))) ** .6 for i in range(m)]
        chain(pts, rr, M("#1c1a22", .12, coat=1, emit="#201030", es=.4))
        for i in range(2, m - 2, 3):
            p = pts[i]
            S((p[0], p[1] - rr[i] * .3, p[2] + rr[i] * .85), (.09, .1, .06), G("#ff3a2a", 8))
        S(pts[-1], (rr[-1] * 1.3), M("#3a1418", .2, coat=1))
        S((pts[-1][0] + .0, pts[-1][1] - .12, pts[-1][2] + .05), .07, G("#ff6a50", 9))
        return "#ff3a2a"
    def compass():
        br = M("#b08a38", .25, .95)
        n = Vector((0, -math.sin(ANG), math.cos(ANG)))
        rd = math.degrees(ANG)
        C(FP(0, 0, -.1), (.92, .92, .2), br, (rd, 0, 0))
        C(FP(0, 0, .12), (.78, .78, .02), M("#0a1a22", .3, emit="#0a3a4a", es=.8), (rd, 0, 0))
        T(FP(0, 0, .14), .8, .07, br, (rd, 0, 0))
        for i in range(8):
            a = math.radians(i * 45)
            S(FP(math.cos(a) * .66, math.sin(a) * .66, .16), .045 if i % 2 else .07, G("#58e0ff", 7))
        rod(FP(0, -.55, .2), FP(0, .55, .2), .12, G("#ff3a3a", 7), "K", r2=0) if False else None
        rod(FP(-.0, 0, .2), FP(.38, .5, .2), .1, G("#ff4a4a", 8), "K", r2=0)
        rod(FP(0, 0, .2), FP(-.38, -.5, .2), .1, M("#d8f0ff", .3, emit="#aaddff", es=1.5), "K", r2=0)
        S(FP(0, 0, .22), .09, br)
        T(FP(0, 1.15, 0), .26, .07, br, (rd, 0, 0))
        return "#58e0ff"
    def abyss():
        st = M("#0a0a0e", .5, coat=.5)
        rock((0, 0, 0), (.85, .5, 1.1), st, 11, .1)
        K((0, 0, .95), (.5, .3, .5), st, (0, 0, 0), r2=.05)
        gl = G("#ff3a20", 9)
        y = -.5
        T((0, y, .1), .38, .05, gl, (90, 0, 0))
        B((0, y, .1), (.045, .045, .7), gl, (0, 0, 0))
        B((0, y, .35), (.28, .045, .045), gl, (0, 0, 0))
        rod((0, y, .1), (.3, y, -.4), .04, gl)
        rod((0, y, .1), (-.3, y, -.4), .04, gl)
        S((0, y, .1), .08, G("#ffd0a0", 10))
        return "#ff3a20"

    def jet():
        sq = M("#d8503a", .3, coat=.6, emit="#a02010", es=.5)
        K((0, 0, .1), (.55, .5, 1.2), sq, (-50, 0, 0), r2=.05)
        for sgn in (-1, 1):
            S((sgn * .55, .35, .85), (.35, .08, .5), sq, (-40, sgn * 25, 0))
        S((0, 0, -.2), (.45, .45, .4), sq)
        for i in range(8):
            a = math.radians(i * 45)
            pts = path(lambda t: (math.cos(a) * (.2 + .4 * t) + (.1 * math.sin(t * 5 + i)), -.1 - .7 * t, -.4 - .45 * t * (1 + .3 * math.sin(a))), 7)
            chain(pts, [.07 * (1 - k / 9) for k in range(7)], sq)
        for sgn in (-1, 1):
            S((sgn * .28, -.38, -.15), .15, M("#ffffff", .1, emit="#80f0ff", es=3))
            S((sgn * .28, -.5, -.15), .07, M("#000000", .05))
        for i, (x, z, r) in enumerate(((.0, .95, .12), (.2, 1.25, .08), (-.15, 1.4, .06))):
            S((x, .6 + i * .2, z), r, G("#80f0ff", 6))
        K((0, .5, .95), (.3, .08, .4), G("#80f0ff", 3), (-50, 0, 0), r2=.9) if False else None
        return "#80f0ff"

    def flare():
        rod((-.6, 0, -.9), (.15, 0, .3), .22, M("#b01818", .35, coat=.5))
        for t in (.25, .5):
            p = (-.6 + .75 * t, -.2, -.9 + 1.2 * t)
            T((-.6 + .75 * t, 0, -.9 + 1.2 * t), .22, .035, M("#e8e0c8", .4), (0, 32, 0))
        rod((.1, 0, .25), (.25, 0, .5), .15, M("#3a3a3a", .5))
        c = (.25, 0, .6)
        S(c, .26, G("#fff6c0", 12))
        for i in range(10):
            a = math.radians(i * 36 + 10)
            ln = .55 if i % 2 == 0 else .35
            rod(c, (c[0] + math.cos(a) * ln * 1.5, -.05, c[2] + math.sin(a) * ln * 1.5), .07, G("#ffb040", 9), "K", r2=0) if False else \
                rod(c, (c[0] + math.cos(a) * ln * 1.4, -.05, c[2] + math.sin(a) * ln * 1.4), .09, G("#ffb040", 9), "K", r2=0)
        for p in ((.9, -.1, .2), (-.3, -.1, 1.05), (.5, -.1, 1.1)):
            S(p, .06, G("#ffe080", 10))
        return "#ffb040"

    def anchor():
        ir = M("#75848f", .4, .8, coat=.2)
        rod((0, 0, -.95), (0, 0, .75), .11, ir)
        T((0, 0, .95), .22, .07, ir, (90, 0, 0))
        rod((-.55, 0, .55), (.55, 0, .55), .09, ir)
        arc = path(lambda t: (math.sin((t - .5) * 2.8) * 1.0, 0, -.8 + (1 - math.cos((t - .5) * 2.8)) * 1.1), 22)
        chain(arc, .12, ir)
        for sgn in (-1, 1):
            e = arc[0] if sgn < 0 else arc[-1]
            K((e[0] + sgn * .1, 0, e[2] + .2), (.26, .07, .4), ir, (0, -sgn * 40, 0), r2=.0)
        T((0, 0, .95), .22, .03, G("#40e0ff", 9), (90, 0, 0))
        for z in (.1, -.35, -.7):
            S((0, -.12, z), .08, G("#40e0ff", 8))
        return "#40e0ff"
    def pearlbomb():
        S((0, 0, -.1), .85, M("#f6f0ff", .05, coat=1, emit="#c8b8ff", es=.7))
        T((0, 0, .6), .38, .08, M("#2a2e34", .4, .9), (0, 0, 0))
        C((0, 0, .75), (.3, .3, .1), M("#2a2e34", .4, .9))
        pts = path(lambda t: (.0 + .45 * t, 0, .85 + .5 * math.sin(t * 2.4) ), 12)
        chain(pts, .045, M("#6a5238", .8))
        e = pts[-1]
        S(e, .16, G("#ffb030", 12))
        for i in range(6):
            a = math.radians(i * 60)
            S((e[0] + math.cos(a) * .24, e[1], e[2] + math.sin(a) * .24), .04, G("#ffe080", 12))
        for a, b in (((-.5, -.6, .1), (-.2, -.78, -.4)), ((.4, -.6, -.1), (.3, -.7, -.5))):
            rod(a, b, .03, G("#ff8a30", 8))
        return "#ffb030"

    def kelpwrap():
        kl = M("#3a5a22", .5, coat=.4, emit="#6a8a20", es=.3)
        n = 70
        pts = path(lambda t: (math.cos(t * 17) * .55, math.sin(t * 17) * .55 * .8, -.9 + 1.8 * t), n)
        chain(pts, [.1] * n, kl)
        for i in range(0, n, 7):
            p = pts[i]
            rod(p, (p[0] * 1.5, p[1] * 1.5, p[2] + .1), .035, kl)
            S((p[0] * 1.5, p[1] * 1.5, p[2] + .1), .12, G("#9aff5a", 6))
        end = pts[-1]
        chain(path(lambda t: (end[0] + .5 * t, end[1] + .2 * math.sin(t * 6), end[2] + .3 * t * t), 8), .08, kl)
        S((-.0, 0, 0), (.0001, .0001, .0001), kl)
        return "#9aff5a"

    def pedestal():
        st = M("#4a525a", .85)
        C((0, 0, -.85), (1.0, 1.0, .18), M("#3a4048", .9))
        C((0, 0, -.45), (.72, .72, .3), st)
        K((0, 0, .1), (.55, .55, .3), st, (0, 0, 0), r2=.8) if False else C((0, 0, .1), (.5, .5, .35), st)
        C((0, 0, .55), (.95, .95, .12), M("#565e66", .8))
        T((0, 0, .68), .62, .028, G("#4ad0e0", 5), (0, 0, 0))
        T((0, 0, .68), .38, .02, G("#4ad0e0", 4), (0, 0, 0))
        for i in range(12):
            a = math.radians(i * 30)
            B((math.cos(a) * .5, math.sin(a) * .5, .68), (.025, .09, .015), G("#4ad0e0", 4), (0, 0, i * 30 + 90 - 0))
        T((0, 0, -.66), .73, .02, G("#4ad0e0", 2), (0, 0, 0))
        for p in ((.9, -.5, -.85), (-.7, -.7, -.7)):
            rock(p, (.2, .15, .1), M("#2a3036", .9), 3, .25, 1)
        return "#4ad0e0"

    FN = {k: v for k, v in locals().items() if k in IDS}
    ids = only or IDS

    geo.reset_scene()
    sc = geo.setup_render(256, samples=16)
    geo.lights(1.0)
    ang = math.radians(50)
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    co.rotation_euler = (ang, 0, 0)
    right = Vector((1, 0, 0))
    up = Vector((0, math.cos(ang), math.sin(ang)))
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    gj = out / "glow.json"
    glows = json.loads(gj.read_text()) if gj.exists() else {}
    import time
    t0 = time.time()
    for iid in ids:
        del OBJ[:]
        before = set(bpy.data.objects)
        col = FN[iid]()
        mx, my = [], []
        for o in OBJ:
            for c in o.bound_box:
                p = o.matrix_world @ Vector(c)
                mx.append(p.dot(right))
                my.append(p.dot(up))
        cx, cy = (min(mx) + max(mx)) / 2, (min(my) + max(my)) / 2
        tgt = right * cx + up * cy
        co.location = tgt + Vector((0, -20 * math.sin(ang), 20 * math.cos(ang)))
        cam.ortho_scale = max(max(mx) - min(mx), max(my) - min(my)) * 1.28
        cam.clip_end = 100
        ld = bpy.data.lights.new("g", "POINT")
        ld.color = lin(col)
        ld.energy = 120
        ld.shadow_soft_size = .5
        lo = bpy.data.objects.new("g", ld)
        sc.collection.objects.link(lo)
        lo.location = (0, -1.6, 1.4)
        geo.render(out / f"{iid}.png")
        bpy.data.objects.remove(lo)
        for o in list(bpy.data.objects):
            if o not in before:
                bpy.data.objects.remove(o)
        glows[iid] = col
        print("item", iid, round(time.time() - t0, 1), flush=True)
    gj.write_text(json.dumps(glows))


# ======================= Pillow side =======================
def load(out, iid):
    from PIL import Image, ImageFilter
    import numpy as np
    im = Image.open(Path(out) / f"{iid}.png").convert("RGBA").resize((CELL, CELL), Image.LANCZOS)
    glows = json.loads((Path(out) / "glow.json").read_text())
    g = np.array([int(glows[iid][i:i + 2], 16) for i in (1, 3, 5)], float) / 255
    a = np.asarray(im).astype(float) / 255
    rgb, al = a[..., :3], a[..., 3:]
    lum = rgb.max(-1, keepdims=True)
    sat = lum - rgb.min(-1, keepdims=True)
    hot = np.clip((lum - .55) * 2.5, 0, 1) * np.clip(sat * 3 + .3, 0, 1) * al
    hl = Image.fromarray((np.clip(hot[..., 0], 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(5))
    h = np.asarray(hl).astype(float)[..., None] / 255 * .75
    halo_rgb = g[None, None, :]
    # halo under the sprite, sprite over it
    ha = np.clip(h, 0, 1)
    oa = al + ha * (1 - al)
    orgb = (rgb * al + halo_rgb * ha * (1 - al)) / np.maximum(oa, 1e-4)
    res = np.concatenate([orgb, oa], -1)
    return Image.fromarray((np.clip(res, 0, 1) * 255).astype("uint8"), "RGBA")


def pack(out, static):
    from PIL import Image
    n = len(IDS)
    rows = (n + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    names = {}
    for i, iid in enumerate(IDS):
        x, y = (i % COLS) * CELL, (i // COLS) * CELL
        sheet.alpha_composite(load(out, iid), (x, y))
        names[iid] = [x, y]
    static = Path(static)
    sheet.save(static / "items.webp", quality=88, method=6)
    mp = static / "manifest.json"
    m = json.loads(mp.read_text())  # re-read right before writing
    m["items"] = {"cell": CELL, "sheet": "items.webp", "names": names}
    mp.write_text(json.dumps(m, indent=1))
    print("items.webp", sheet.size, (static / "items.webp").stat().st_size, "bytes")


def contact(out, png):
    from PIL import Image, ImageDraw, ImageFont
    cols, s = 7, 160
    rows = (len(IDS) + cols - 1) // cols
    im = Image.new("RGBA", (cols * s, rows * (s + 18)), (7, 13, 20, 255))
    d = ImageDraw.Draw(im)
    for i, iid in enumerate(IDS):
        x, y = (i % cols) * s, (i // cols) * (s + 18)
        sp = load(out, iid).resize((s, s), Image.LANCZOS)
        im.alpha_composite(sp, (x, y))
        d.text((x + 6, y + s), iid, fill=(170, 200, 220, 255))
    im.convert("RGB").save(png)


if __name__ == "__main__":
    if "--" in sys.argv and "bpy" in sys.modules or "-P" in sys.argv:
        a = sys.argv[sys.argv.index("--") + 1:]
        if a[0] == "render":
            blender_main(a[1], a[2].split(",") if len(a) > 2 else None)
    else:
        a = sys.argv[1:]
        if a[0] == "pack":
            pack(a[1], a[2])
        elif a[0] == "contact":
            contact(a[1], a[2])
