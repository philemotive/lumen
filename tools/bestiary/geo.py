"""Geometry + material + render helpers (run inside Blender). Creatures face +Y, up is +Z."""
import colorsys
import math
import bpy
import numpy as np

TAU = 2 * math.pi
CATS = ("body", "glow", "glowW", "glowC", "eye", "trans", "rock")
GLOWS = {"glowW": (.85, .22, .05), "glowC": (.35, .85, 1.0)}


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lin(c):  # sRGB -> linear
    c = np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return a * (1 - t) + b * t


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Part:
    """cat: material category. col: per-vertex rgb (sRGB) or None -> painted later; paint: 'body'|'accent'|'flat'"""
    def __init__(self, V, F, cat="body", paint="body", col=None):
        self.V = np.asarray(V, float).reshape(-1, 3)
        self.F = np.asarray(F, int)
        self.cat, self.paint, self.col = cat, paint, col


def grid_faces(nu, nv, wrap_v=False):
    F = []
    nvv = nv if wrap_v else nv - 1
    for i in range(nu - 1):
        for j in range(nvv):
            j2 = (j + 1) % nv
            F.append((i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j2, i * nv + j2))
    return F


def sheet(fn, nu=8, nv=4, **kw):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    P = np.asarray(fn(u, v))
    return Part(P.reshape(-1, 3), grid_faces(nu, nv), **kw)


def loft(fn, nt=36, nth=18, **kw):
    """fn(t, th)->xyz, th wraps. poles are degenerate; welded later by merge."""
    t, th = np.meshgrid(np.linspace(0, 1, nt), np.linspace(0, TAU, nth, endpoint=False), indexing="ij")
    P = np.asarray(fn(t, th))
    return Part(P.reshape(-1, 3), grid_faces(nt, nth, True), **kw)


def tube(path, radius, nth=7, ry=None, **kw):
    """path (n,3), radius (n,) or scalar; optional ry z-scale of the ellipse. Closed by shrinking ends if radius->0."""
    path = np.asarray(path, float)
    n = len(path)
    radius = np.broadcast_to(np.asarray(radius, float), (n,))
    T = np.gradient(path, axis=0)
    nT = np.linalg.norm(T, axis=1)[:, None]
    T = np.where(nT < 1e-7, np.array([0, 1.0, 0]), T / (nT + 1e-9))
    ref = np.array([0, 0, 1.0])
    N = np.cross(T, ref)
    bad = np.linalg.norm(N, axis=1) < 1e-3
    N[bad] = np.cross(T[bad], np.array([1.0, 0, 0]))
    N /= np.linalg.norm(N, axis=1)[:, None]
    B = np.cross(T, N)
    th = np.linspace(0, TAU, nth, endpoint=False)
    s = 1.0 if ry is None else ry
    P = path[:, None, :] + radius[:, None, None] * (np.cos(th)[None, :, None] * N[:, None, :] + s * np.sin(th)[None, :, None] * B[:, None, :])
    return Part(P.reshape(-1, 3), grid_faces(n, nth, True), **kw)


def sphere(c, r, ns=8, sc=(1, 1, 1), **kw):
    r_ = r if np.ndim(r) else (r, r, r)
    f = lambda t, th: np.stack([np.sin(math.pi * t) * np.cos(th), np.sin(math.pi * t) * np.sin(th), np.cos(math.pi * t) + 0 * th], -1)
    p = loft(lambda t, th: np.asarray(c) + f(t, th) * np.asarray(r_) * np.asarray(sc), ns, ns * 2 - 2, **kw)
    return p


def cone(base, d, length, r, ns=5, **kw):
    base, d = np.asarray(base, float), np.asarray(d, float)
    d = d / (np.linalg.norm(d) + 1e-9)
    a = np.cross(d, [0, 0, 1.0])
    if np.linalg.norm(a) < 1e-3:
        a = np.cross(d, [1.0, 0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(d, a)
    th = np.linspace(0, TAU, ns, endpoint=False)
    ring = base + r * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b)
    V = np.vstack([ring, base + d * length, base])
    F = [(i, (i + 1) % ns, ns) for i in range(ns)] + [((i + 1) % ns, i, ns + 1) for i in range(ns)]
    return Part(V, F, **kw)


def merge(parts):
    V, F = [], []
    o = 0
    for p in parts:
        V.append(p.V)
        F += [tuple(np.array(f) + o) for f in p.F]
        o += len(p.V)
    return np.vstack(V), F


def curve(ctrl, n):
    """smooth catmull-ish interpolation through control points -> (n,3)"""
    ctrl = np.asarray(ctrl, float)
    s = np.linspace(0, 1, len(ctrl))
    t = np.linspace(0, 1, n)
    return np.stack([np.interp(t, s, ctrl[:, k]) for k in range(3)], 1)


def smooth_curve(ctrl, n):
    c = curve(ctrl, n)
    k = max(3, n // 8) | 1
    ker = np.hanning(k + 2)[1:-1]
    ker /= ker.sum()
    out = c.copy()
    for a in range(3):
        pad = np.pad(c[:, a], k // 2, mode="edge")
        out[:, a] = np.convolve(pad, ker, "valid")
    return out


# ---------------- painting ----------------
def paint(creature_parts, pal, marking, seed, rng):
    base, belly, accent = (lin(hex2rgb(pal[k])) for k in ("base", "belly", "accent"))
    bp = [p for p in creature_parts if p.cat in ("body", "trans")]
    if not bp:
        return
    allv = np.vstack([p.V for p in bp])
    lo, hi = allv.min(0), allv.max(0)
    ext = np.maximum(hi - lo, 1e-6)
    ph = rng.random(6) * 6
    for p in creature_parts:
        if p.cat not in ("body", "trans"):
            continue
        V = p.V
        u = (V[:, 1] - lo[1]) / ext[1]
        w = (V[:, 2] - lo[2]) / ext[2]
        x = (V[:, 0] - (lo[0] + hi[0]) / 2) / ext[0] * 2
        nz = np.random.RandomState(seed).rand(len(V)) * 0.04
        if p.col is not None:
            continue  # custom colour, already linear
        if p.paint == "accent":
            c = np.broadcast_to(accent, V.shape).copy()
            c = mix(c, base, .5)
        elif p.paint == "flat":
            c = np.broadcast_to(base, V.shape).copy()
        else:
            c = mix(base, belly, ss(.5, .12, w))
            if marking == "bands":
                m = ss(.55, .8, np.sin(u * TAU * (3 + seed % 4) + ph[0])) * ss(.85, .35, w + 0 * u)
                c = mix(c, accent, m * .85)
            elif marking == "dorsal":
                m = ss(.35, .08, np.abs(x)) * ss(.55, .8, w)
                c = mix(c, accent, m * .85)
            elif marking == "spots":
                m = ss(.55, .75, np.sin(V[:, 0] * 9 + ph[1]) * np.sin(V[:, 1] * 8 + ph[2]) * np.sin(V[:, 2] * 9 + ph[3]) * 2.2) * ss(.1, .6, w)
                c = mix(c, accent, m * .85)
        p.col = np.clip(c * (1 + nz[:, None] - .02), 0, 1)


# ---------------- Blender objects ----------------
_mats = {}


def make_mat(name, kind, pal=None, rough=.4, glow_i=2.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs[0])
    I = bs.inputs
    if kind in ("body", "trans", "rock"):
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = "col"
        nt.links.new(at.outputs["Color"], I["Base Color"])
        I["Roughness"].default_value = rough
        I["Subsurface Weight"].default_value = .25 if kind != "rock" else 0
        I["Subsurface Radius"].default_value = (.3, .2, .15)
        I["Coat Weight"].default_value = .55 if kind != "rock" else .12
        I["Coat Roughness"].default_value = .12
        I["Specular IOR Level"].default_value = .5
        if kind == "trans":
            I["Alpha"].default_value = .62
            m.surface_render_method = "BLENDED"
            I["Emission Color"].default_value = (*lin(hex2rgb(pal["glow"])), 1)
            I["Emission Strength"].default_value = .12
    elif kind.startswith("glow"):
        I["Base Color"].default_value = (0, 0, 0, 1)
        I["Emission Color"].default_value = (*(GLOWS[kind] if kind in GLOWS else lin(hex2rgb(pal["glow"]))), 1)
        I["Emission Strength"].default_value = glow_i
    elif kind == "eye":
        I["Base Color"].default_value = (.01, .012, .015, 1)
        I["Roughness"].default_value = .05
        I["Coat Weight"].default_value = 1
        I["Emission Color"].default_value = (*lin(hex2rgb(pal["glow"])), 1)
        I["Emission Strength"].default_value = .06
    return m


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(res, samples=14, engine="BLENDER_EEVEE"):
    s = bpy.context.scene
    s.render.engine = engine
    s.render.resolution_x = s.render.resolution_y = res
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.eevee.taa_render_samples = samples
    s.render.filter_size = 1.2
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = -.15
    return s


def lights(strength=1.0, key=(.78, .88, 1.0)):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (.12, .2, .28, 1)
    bg.inputs[1].default_value = .9 * strength
    bpy.context.scene.world = w

    def sun(name, rot, e, col, ang):
        d = bpy.data.lights.new(name, "SUN")
        d.energy, d.color, d.angle = e, col, ang
        o = bpy.data.objects.new(name, d)
        bpy.context.scene.collection.objects.link(o)
        o.rotation_euler = [math.radians(a) for a in rot]
    sun("key", (30, 10, -20), 4.2 * strength, key, .5)      # headlamp from above, slightly toward the camera
    sun("rim", (-60, 0, 160), 1.4 * strength, (.35, .75, .8), .6)
    sun("fill", (70, 0, 60), .8 * strength, (.55, .65, .9), 1.0)


def camera(kind, ortho, tilt=35, elev=15):
    c = bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = ortho
    o = bpy.data.objects.new("cam", c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    a = math.radians(tilt)
    o.rotation_euler = (a, 0, 0)
    D = 20
    o.location = (0, -D * math.sin(a), D * math.cos(a))
    return o


def weld(V, F, col):
    key = np.round(V * 2e4).astype(np.int64)
    _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    F2 = []
    for f in F:
        g = [inv[i] for i in f]
        h = []
        for i in g:
            if i not in h:
                h.append(i)
        if len(h) >= 3:
            F2.append(tuple(int(i) for i in h))
    return V[idx], F2, col[idx]


def build_objects(parts, pal, rough, glow_i, name="c"):
    """one bpy object per category, returns dict cat -> (obj, base coords)"""
    objs = {}
    for cat in CATS:
        ps = [p for p in parts if p.cat == cat]
        if not ps:
            continue
        V, F = merge(ps)
        col = np.vstack([p.col if p.col is not None else np.ones((len(p.V), 3)) * .5 for p in ps])
        V, F, col = weld(V, F, col)[:3]
        me = bpy.data.meshes.new(f"{name}-{cat}")
        me.from_pydata(V.tolist(), [], [tuple(int(i) for i in f) for f in F])
        me.update()
        try:
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        except Exception:
            pass
        if cat in ("body", "trans", "rock"):
            ca = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
            cc = np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32)
            ca.data.foreach_set("color", cc.ravel())
        kind = cat
        mat = make_mat(f"{name}-{cat}", kind, pal, rough, glow_i)
        me.materials.append(mat)
        o = bpy.data.objects.new(f"{name}-{cat}", me)
        bpy.context.scene.collection.objects.link(o)
        objs[cat] = (o, V.copy())
    return objs


def set_coords(objs, fn):
    for cat, (o, V0) in objs.items():
        me = o.data
        me.vertices.foreach_set("co", fn(V0).astype(np.float32).ravel())
        me.update()


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
