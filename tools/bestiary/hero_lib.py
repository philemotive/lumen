"""Hero pipeline: Cycles materials, tagged parts, spines, helpers (inside Blender)."""
import math
import numpy as np
import bpy
from geo import smooth_curve, Part, loft, sheet, tube, sphere, cone, grid_faces, lin, hex2rgb, mix, ss, TAU, merge

pi = math.pi
N_ = np.array


def rgb(h):
    return N_(hex2rgb(h)) if isinstance(h, str) else N_(h, float)


def setcol(p, col, tag=None):
    """col: rgb sRGB tuple/array(Nx3)/callable(V)->rgb. returns part"""
    c = col(p.V) if callable(col) else col
    c = np.broadcast_to(np.asarray(c, float), p.V.shape)
    p.col = lin(np.clip(c, 0, 1))
    if tag is not None:
        p.tag = tag
    return p


def tag(p, t):
    p.tag = t
    return p


def P(cat, V, F, col=None, t=0):
    p = Part(V, F, cat=cat)
    p.tag = t
    if col is not None:
        setcol(p, col)
    return p


class Spine:
    """elliptical tube along a path; th=0 -> +N(side), pi/2 -> up"""
    def __init__(s, path, rx, rz, ref=(0, 0, 1.0), flipN=False):
        s.path = np.asarray(path, float)
        n = len(s.path)
        s.n = n
        s.rx = np.broadcast_to(np.asarray(rx, float), (n,)).copy()
        s.rz = np.broadcast_to(np.asarray(rz, float), (n,)).copy()
        T = np.gradient(s.path, axis=0)
        T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
        N = np.cross(T, np.asarray(ref, float))
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
        B = np.cross(N, T)
        if flipN:
            N = -N
        s.T, s.N, s.B = T, N, B

    def _i(s, a, x):
        i = np.clip(np.asarray(x, float), 0, 1) * (s.n - 1)
        i0 = np.clip(np.floor(i).astype(int), 0, s.n - 2)
        f = (i - i0)
        f = f[..., None] if np.ndim(a) > 1 else f
        return a[i0] * (1 - f) + a[i0 + 1] * f

    def pt(s, x, th, k=1.0, off=0.0):
        x, th = np.asarray(x, float), np.asarray(th, float)
        c, N, B = s._i(s.path, x), s._i(s.N, x), s._i(s.B, x)
        rx, rz = s._i(s.rx, x)[..., None], s._i(s.rz, x)[..., None]
        k = np.asarray(k, float)
        k = k[..., None] if k.ndim else k
        return c + (rx * k + off) * np.cos(th)[..., None] * N + (rz * k + off) * np.sin(th)[..., None] * B

    def out(s, x, th):
        x, th = np.asarray(x, float), np.asarray(th, float)
        v = np.cos(th)[..., None] * s._i(s.N, x) / (s._i(s.rx, x)[..., None] + 1e-6) + np.sin(th)[..., None] * s._i(s.B, x) / (s._i(s.rz, x)[..., None] + 1e-6)
        return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)

    def ctr(s, x):
        return s._i(s.path, x)

    def part(s, cat="skin", nth=28, col=None, t=0, mod=None):
        n = s.n
        x, th = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, TAU, nth, endpoint=False), indexing="ij")
        V = s.pt(x, th)
        if mod is not None:
            V = s.pt(x, th, k=mod(x, th))
        p = P(cat, V.reshape(-1, 3), grid_faces(n, nth, True), t=t)
        if col is not None:
            c = col(x.ravel(), th.ravel()) if callable(col) else col
            p.col = lin(np.clip(np.broadcast_to(np.asarray(c, float), p.V.shape), 0, 1))
        return p


def tube_t(path, r, cat="skin", nth=7, col=None, t=0, ry=1.0):
    p = tube(path, r, nth, ry=ry, cat=cat)
    p.tag = t
    if col is not None:
        setcol(p, col)
    return p


def ball(c, r, cat="skin", ns=9, sc=(1, 1, 1), col=None, t=0):
    p = sphere(c, r, ns, sc=sc, cat=cat)
    p.tag = t
    if col is not None:
        setcol(p, col)
    return p


def spike(base, d, ln, r, cat="skin", col=None, t=0, ns=5):
    p = cone(base, d, ln, r, ns, cat=cat)
    p.tag = t
    if col is not None:
        setcol(p, col)
    return p


def curved_spike(base, d, ln, r, bend, cat="tooth", col=None, t=0, ns=5):
    """tapered, curved tooth/claw: bends toward `bend` vector"""
    d = N_(d, float) / np.linalg.norm(d)
    s = np.linspace(0, 1, 6)
    path = base + d * ln * s[:, None] + N_(bend, float) * ln * (s ** 2)[:, None]
    return tube_t(path, r * (1 - s) ** .8 + .0006, cat, ns, col, t)


def tangent_frame(d):
    d = N_(d, float) / np.linalg.norm(d)
    a = np.cross(d, [0, 0, 1.0])
    if np.linalg.norm(a) < 1e-3:
        a = np.cross(d, [1.0, 0, 0])
    a /= np.linalg.norm(a)
    return a, np.cross(d, a), d


def eye(c, r, d, iris, pupil_r=.35, t=0, ring=None):
    """ball + emissive-ish iris cap + glass cornea"""
    e1, e2, d = tangent_frame(d)
    c = N_(c, float)
    out = [ball(c, r, "skin", 10, col=(.01, .01, .012), t=t)]

    def cap(rr, amax, cat, colf=None):
        a, ph = np.meshgrid(np.linspace(0, amax, 9), np.linspace(0, TAU, 24, endpoint=False), indexing="ij")
        V = c + rr * (np.cos(a)[..., None] * d + np.sin(a)[..., None] * (np.cos(ph)[..., None] * e1 + np.sin(ph)[..., None] * e2))
        p = P(cat, V.reshape(-1, 3), grid_faces(9, 24, True), t=t)
        if colf is not None:
            p.col = lin(np.clip(colf(a.ravel()), 0, 1))
        return p
    ir = rgb(iris)

    def icol(a):
        u = a / 1.0
        pup = ss(pupil_r * .8, pupil_r, u)
        rim = 1 - ss(.55, .95, u) * .8
        g = (ir[None, :] * (.4 + .9 * rim[:, None])) * pup[:, None]
        return g + (1 - pup[:, None]) * 0.0
    out.append(cap(r * 1.003, 1.0, "iris", icol))
    out.append(cap(r * 1.07, 1.25, "glass", lambda a: np.ones((len(a), 3)) * .9))
    return out


def halo(c, r, color, n=4, t=0, grow=1.55):
    out = []
    for k in range(n):
        p = sphere(c, r * grow ** k, 8, cat="halo")
        p.tag = t
        p.col = lin(np.tile(np.clip(rgb(color) * (1 / (1 + k * .15)), 0, 1), (len(p.V), 1)))
        out.append(p)
    return out


def glow_dot(c, r, color, t=0, halos=2, hr=1.7):
    p = ball(c, r, "glow", 7, col=color, t=t)
    return [p] + (halo(c, r * hr, color, halos, t) if halos else [])


def fin(fn, nu=10, nv=4, col=None, cat="mem", rays=0, ray_col=None, t=0, ray_r=.0035):
    p = sheet(fn, nu, nv, cat=cat)
    p.tag = t
    if col is not None:
        if callable(col):
            p.col = lin(np.clip(col(p.V, p), 0, 1)) if False else lin(np.clip(col(p.V), 0, 1))
        else:
            setcol(p, col)
    out = [p]
    for k in range(rays):
        u = (k + .5) / rays
        pts = fn(np.full(10, u), np.linspace(0, 1, 10))
        out.append(tube_t(pts, np.linspace(ray_r, ray_r * .4, 10), "skin", 4, ray_col if ray_col is not None else (.3, .3, .3), t))
    return out


# --------------------------------------------------------------- materials
def N(nt, kind):
    return nt.nodes.new(kind)


def make_mat(cat, st):
    m = bpy.data.materials.new(cat)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    L = nt.links.new
    out = N(nt, "ShaderNodeOutputMaterial")
    bs = N(nt, "ShaderNodeBsdfPrincipled")
    I = bs.inputs
    col = N(nt, "ShaderNodeAttribute")
    col.attribute_name = "col"
    rest = N(nt, "ShaderNodeAttribute")
    rest.attribute_name = "rest"
    mp = N(nt, "ShaderNodeMapping")
    L(rest.outputs["Color"], mp.inputs[0])
    final = bs.outputs[0]

    def bump(scale, strength, dist=.02):
        vo = N(nt, "ShaderNodeTexVoronoi")
        vo.inputs["Scale"].default_value = scale
        L(mp.outputs[0], vo.inputs["Vector"])
        no = N(nt, "ShaderNodeTexNoise")
        no.inputs["Scale"].default_value = scale * .35
        no.inputs["Detail"].default_value = 6
        L(mp.outputs[0], no.inputs["Vector"])
        mx = N(nt, "ShaderNodeMix")
        mx.inputs["Factor"].default_value = .5
        L(vo.outputs["Distance"], mx.inputs["A"])
        L(no.outputs["Fac"], mx.inputs["B"])
        bp = N(nt, "ShaderNodeBump")
        bp.inputs["Strength"].default_value = strength
        bp.inputs["Distance"].default_value = dist
        L(mx.outputs["Result"], bp.inputs["Height"])
        L(bp.outputs["Normal"], I["Normal"])

    if cat in ("skin", "shell", "tooth"):
        L(col.outputs["Color"], I["Base Color"])
        I["Roughness"].default_value = st.get("rough", .4) if cat == "skin" else (.22 if cat == "shell" else .25)
        I["Subsurface Weight"].default_value = st.get("sss", .3) if cat == "skin" else (.1 if cat == "shell" else .5)
        I["Subsurface Radius"].default_value = (1.0, .45, .3)
        I["Subsurface Scale"].default_value = st.get("sss_scale", .05)
        I["Coat Weight"].default_value = st.get("coat", .4) if cat == "skin" else 1.0
        I["Coat Roughness"].default_value = .15
        if cat == "skin":
            bump(st.get("bump_scale", 70), st.get("bump", .25))
            I["Metallic"].default_value = st.get("metal", 0)
            I["Sheen Weight"].default_value = st.get("sheen", 0)
        if cat == "shell":
            bump(40, .12)
            I["Sheen Weight"].default_value = .6
            I["Thin Film Thickness"].default_value = 450
            I["Thin Film IOR"].default_value = 1.4
        if cat == "tooth":
            I["Transmission Weight"].default_value = .45
    elif cat == "mem":
        L(col.outputs["Color"], I["Base Color"])
        I["Roughness"].default_value = .35
        I["Subsurface Weight"].default_value = .6
        I["Subsurface Radius"].default_value = (1, .5, .4)
        I["Subsurface Scale"].default_value = .03
        I["Coat Weight"].default_value = .3
        I["Emission Color"].default_value = (0, 0, 0, 1)
        L(col.outputs["Color"], I["Emission Color"])
        I["Emission Strength"].default_value = st.get("mem_emit", .06)
        tr = N(nt, "ShaderNodeBsdfTransparent")
        mixs = N(nt, "ShaderNodeMixShader")
        mixs.inputs["Fac"].default_value = st.get("mem_op", .5)
        L(tr.outputs[0], mixs.inputs[1])
        L(bs.outputs[0], mixs.inputs[2])
        final = mixs.outputs[0]
        bump(120, .1, .01)
    elif cat in ("glow", "halo", "iris"):
        em = N(nt, "ShaderNodeEmission")
        L(col.outputs["Color"], em.inputs["Color"])
        em.inputs["Strength"].default_value = {"glow": st.get("glow", 9), "halo": st.get("halo", .9), "iris": st.get("iris", 1.3)}[cat]
        final = em.outputs[0]
        if cat == "halo":
            # soft rim-falloff: transparent in the middle layers add up, mostly invisible edge
            tr = N(nt, "ShaderNodeBsdfTransparent")
            gi = N(nt, "ShaderNodeNewGeometry")
            dt = N(nt, "ShaderNodeVectorMath")
            dt.operation = "DOT_PRODUCT"
            L(gi.outputs["Normal"], dt.inputs[0])
            L(gi.outputs["Incoming"], dt.inputs[1])
            ab = N(nt, "ShaderNodeMath")
            ab.operation = "ABSOLUTE"
            L(dt.outputs["Value"], ab.inputs[0])
            pw = N(nt, "ShaderNodeMath")
            pw.operation = "POWER"
            pw.inputs[1].default_value = 2.2
            L(ab.outputs[0], pw.inputs[0])
            sc = N(nt, "ShaderNodeMath")
            sc.operation = "MULTIPLY"
            sc.inputs[1].default_value = st.get("halo_a", .22)
            L(pw.outputs[0], sc.inputs[0])
            mixs = N(nt, "ShaderNodeMixShader")
            L(sc.outputs[0], mixs.inputs["Fac"])
            L(tr.outputs[0], mixs.inputs[1])
            L(em.outputs[0], mixs.inputs[2])
            final = mixs.outputs[0]
            m.use_backface_culling = False
    elif cat == "glass":
        I["Base Color"].default_value = (1, 1, 1, 1)
        I["Roughness"].default_value = .02
        I["Transmission Weight"].default_value = 1.0
        I["IOR"].default_value = 1.38
    L(final, out.inputs[0])
    return m


def weld(V, F, col, rest_tag):
    key = np.concatenate([np.round(V * 2e4), rest_tag[:, None] * 7.0], 1).astype(np.int64)
    _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    F2 = []
    for f in F:
        g = []
        for i in f:
            j = int(inv[i])
            if j not in g:
                g.append(j)
        if len(g) >= 3:
            F2.append(tuple(g))
    return V[idx], F2, col[idx], rest_tag[idx]


HCATS = ("skin", "shell", "tooth", "mem", "glow", "halo", "iris", "glass")


def build(parts, st, name="h"):
    objs = {}
    for cat in HCATS:
        ps = [p for p in parts if p.cat == cat]
        if not ps:
            continue
        V, F = merge(ps)
        col = np.vstack([p.col if getattr(p, "col", None) is not None else np.ones((len(p.V), 3)) * .3 for p in ps])
        tg = np.concatenate([getattr(p, "tagv", None) if getattr(p, "tagv", None) is not None else np.full(len(p.V), float(getattr(p, "tag", 0))) for p in ps])
        V, F, col, tg = weld(V, F, col, tg)
        me = bpy.data.meshes.new(f"{name}-{cat}")
        me.from_pydata(V.tolist(), [], F)
        me.update()
        try:
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        except Exception:
            pass
        for an, data in (("col", col), ("rest", V)):
            ca = me.color_attributes.new(an, "FLOAT_COLOR", "POINT")
            ca.data.foreach_set("color", np.concatenate([data, np.ones((len(data), 1))], 1).astype(np.float32).ravel())
        me.materials.append(make_mat(cat, st))
        o = bpy.data.objects.new(f"{name}-{cat}", me)
        bpy.context.scene.collection.objects.link(o)
        objs[cat] = (o, V.copy(), tg)
    return objs


def apply(objs, fn, c, s):
    for cat, (o, V0, T0) in objs.items():
        V = (fn(V0, T0) - c) * s
        o.data.vertices.foreach_set("co", V.astype(np.float32).ravel())
        o.data.update()


def setup_cycles(res, samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    cy = s.cycles
    cy.samples = samples
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.max_bounces = 6
    cy.transmission_bounces = 4
    cy.transparent_max_bounces = 12
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences
        pr.compute_device_type = "METAL"
        pr.get_devices()
        for d in pr.devices:
            d.use = True
        cy.device = "GPU"
    except Exception as e:
        print("no gpu", e)
    s.render.resolution_x = s.render.resolution_y = res
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = 0.0
    s.render.filter_size = 1.0


def hero_lights(root, extra=(), key=1.0):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (.02, .05, .08, 1)
    bg.inputs[1].default_value = 1.0
    bpy.context.scene.world = w

    def area(name, loc, target, e, color, size):
        d = bpy.data.lights.new(name, "AREA")
        d.energy, d.color, d.size = e, color, size
        o = bpy.data.objects.new(name, d)
        bpy.context.scene.collection.objects.link(o)
        o.location = loc
        v = N_(target) - N_(loc)
        o.rotation_euler = _look(v)
        return o
    area("key", (0, -1.5, 4.5), (0, 0, 0), 330 * key, (.75, .87, 1.0), 4.0)      # headlamp from above
    area("rim1", (-3.2, 2.6, 1.6), (0, 0, 0), 420, (.35, .8, .9), 2.0)            # teal rim
    area("rim2", (3.2, 2.2, 1.2), (0, 0, 0), 260, (.45, .55, 1.0), 2.0)           # blue rim
    area("fill", (0, -4, 1.0), (0, 0, 0), 55, (.5, .65, .9), 4.0)
    for (pos, color, power) in extra:
        d = bpy.data.lights.new("pl", "POINT")
        d.energy, d.color, d.shadow_soft_size = power, color, .03
        o = bpy.data.objects.new("pl", d)
        bpy.context.scene.collection.objects.link(o)
        o.location = pos
        o.parent = root


def _look(v):
    v = N_(v, float)
    v /= np.linalg.norm(v)
    # camera/light looks down -Z; build rotation euler aligning -Z to v
    import mathutils
    return mathutils.Vector(v).to_track_quat("-Z", "Y").to_euler()
