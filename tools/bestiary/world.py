"""Map tiles (64 px) and props (128 px), rendered top-down / tilted in Blender. Dark abyss style."""
import math
import random
from pathlib import Path
import bpy
import numpy as np
from geo import *

PAL = dict(base="#3a342e", belly="#4a443c", accent="#40382f", glow="#8fe8ff")


def col(p, rgb, var=.06, seed=1, grad=None):
    """per-vertex colour (sRGB tuple 0-1), optional vertical gradient (lo_rgb->hi_rgb by z)"""
    r = np.random.RandomState(seed)
    n = len(p.V)
    c = np.tile(np.array(rgb, float), (n, 1))
    if grad is not None:
        z = p.V[:, 2]
        t = np.clip((z - z.min()) / (np.ptp(z) + 1e-6), 0, 1)
        c = mix(np.array(rgb), np.array(grad), t)
    c = c * (1 + var * (r.rand(n, 1) - .5) * 2)
    p.col = lin(np.clip(c, 0, 1))
    return p


def ground_mat(kind, seed=0):
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new
    out = N("ShaderNodeOutputMaterial")
    bs = N("ShaderNodeBsdfPrincipled")
    L(bs.outputs[0], out.inputs[0])
    tc = N("ShaderNodeTexCoord")
    mp = N("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (seed * 3.7, seed * 1.9, 0)
    L(tc.outputs["Object"], mp.inputs[0])

    def noise(scale, detail=6, rough=.55):
        n = N("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        L(mp.outputs[0], n.inputs["Vector"])
        return n

    def ramp(src, stops):
        r = N("ShaderNodeValToRGB")
        for i, (pos, c) in enumerate(stops):
            if i >= len(r.color_ramp.elements):
                r.color_ramp.elements.new(pos)
            r.color_ramp.elements[i].position = pos
            r.color_ramp.elements[i].color = (*c, 1)
        L(src, r.inputs[0])
        return r

    n1, n2 = noise(2.2), noise(14, 8)
    bump = N("ShaderNodeBump")
    bump.inputs["Distance"].default_value = .06
    if kind == "silt":
        r = ramp(n1.outputs["Fac"], [(.3, (.012, .017, .026)), (.6, (.02, .029, .042)), (.82, (.036, .05, .07))])
        w0 = N("ShaderNodeTexWave")
        w0.inputs["Scale"].default_value = 3.5
        w0.inputs["Distortion"].default_value = 4
        L(mp.outputs[0], w0.inputs["Vector"])
        ad = N("ShaderNodeMath")
        ad.operation = "ADD"
        L(n2.outputs["Fac"], ad.inputs[0])
        w0.inputs["Detail"].default_value = 0
        ad.inputs[1].default_value = 0.0
        h = ad.outputs[0]
        bump.inputs["Strength"].default_value = .3
    elif kind == "path":
        r = ramp(n1.outputs["Fac"], [(.3, (.026, .035, .048)), (.7, (.05, .066, .088))])
        w = N("ShaderNodeTexWave")
        w.inputs["Scale"].default_value = 5
        w.inputs["Distortion"].default_value = 3
        w.inputs["Detail"].default_value = 3
        L(mp.outputs[0], w.inputs["Vector"])
        h = n2.outputs["Fac"]
        bump.inputs["Strength"].default_value = .22
    elif kind == "rock":
        v = N("ShaderNodeTexVoronoi")
        v.feature = "DISTANCE_TO_EDGE"
        v.inputs["Scale"].default_value = 3.2 + seed * .5
        L(mp.outputs[0], v.inputs["Vector"])
        r1 = ramp(v.outputs["Distance"], [(0, (.002, .003, .005)), (.1, (.03, .04, .056)), (.5, (.022, .03, .042))])
        r2 = ramp(n1.outputs["Fac"], [(.3, (.9, .9, .9)), (.7, (1.25, 1.25, 1.3))])
        mx = N("ShaderNodeMix")
        mx.data_type = "RGBA"
        mx.blend_type = "MULTIPLY"
        mx.inputs["Factor"].default_value = 1
        L(r1.outputs[0], mx.inputs["A"])
        L(r2.outputs[0], mx.inputs["B"])
        r = mx
        add = N("ShaderNodeMath")
        add.operation = "ADD"
        L(v.outputs["Distance"], add.inputs[0])
        L(n2.outputs["Fac"], add.inputs[1])
        h = add.outputs[0]
        bump.inputs["Strength"].default_value = 1.2
    else:  # rockface: vertical strata
        mp.inputs["Scale"].default_value = (7, 1.2, 1)
        r = ramp(n1.outputs["Fac"], [(.2, (.008, .01, .014)), (.7, (.03, .038, .05))])
        h = n2.outputs["Fac"]
        bump.inputs["Strength"].default_value = 1.0
        g = N("ShaderNodeSeparateXYZ")
        L(tc.outputs["Object"], g.inputs[0])
        gy = N("ShaderNodeMapRange")
        gy.inputs["From Min"].default_value = -1
        gy.inputs["From Max"].default_value = 1
        L(g.outputs["Y"], gy.inputs["Value"])
        gr = ramp(gy.outputs["Result"], [(0, (.25, .25, .3)), (.12, (.7, .72, .8)), (.75, (1.0, 1.0, 1.05)), (.92, (1.4, 1.45, 1.6)), (.97, (5.0, 5.4, 6.2)), (1, (1.2, 1.2, 1.3))])
        mx = N("ShaderNodeMix")
        mx.data_type = "RGBA"
        mx.blend_type = "MULTIPLY"
        mx.inputs["Factor"].default_value = 1
        L(r.outputs[0], mx.inputs["A"])
        L(gr.outputs[0], mx.inputs["B"])
        r = mx
    L(h, bump.inputs["Height"])
    L(r.outputs[0] if hasattr(r, "outputs") and "Color" not in [o.name for o in r.outputs] else r.outputs["Color"] if "Color" in [o.name for o in r.outputs] else r.outputs[0], bs.inputs["Base Color"]) if False else None
    out_sock = r.outputs["Result"] if "Result" in [o.name for o in r.outputs] else r.outputs[0]
    L(out_sock, bs.inputs["Base Color"])
    L(bump.outputs["Normal"], bs.inputs["Normal"])
    wet = kind in ("rock", "rockface")
    bs.inputs["Roughness"].default_value = .32 if wet else .6
    bs.inputs["Coat Weight"].default_value = .7 if wet else .2
    return m


def plane(kind, seed=0, size=2.0):
    me = bpy.data.meshes.new("g")
    h = size / 2
    me.from_pydata([(-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new("ground", me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(ground_mat(kind, seed))
    return o


def tile_lights():
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.06, .11, .17, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = .6
    bpy.context.scene.world = w
    for name, rot, e, c in (("k", (38, 0, 40), 4.2, (.65, .82, 1.0)), ("f", (-30, 0, 200), .5, (.35, .5, .8))):
        d = bpy.data.lights.new(name, "SUN")
        d.energy, d.color, d.angle = e, c, .35
        o = bpy.data.objects.new(name, d)
        bpy.context.scene.collection.objects.link(o)
        o.rotation_euler = [math.radians(a) for a in rot]


def add(parts, name="x", glow=1.3):
    paint(parts, PAL, "none", 5, np.random.RandomState(5))
    for p in parts:
        if p.cat == "body":
            p.cat = "rock"   # matte, no coat/subsurface
    return build_objects(parts, PAL, .5, glow, name)


# --------------------------------------------------------- extras
def kelp(rng, n, tall, lean=.15, spread=.3, direction=None, spent=False):
    ps = []
    for k in range(n):
        a = rng.uniform(0, TAU)
        r0 = rng.uniform(.0, spread)
        bx, by = r0 * math.cos(a), r0 * math.sin(a)
        ln = rng.uniform(1.4, 2.3) * tall * (.35 if spent else 1)
        la = (direction if direction is not None else a) + rng.uniform(-.6, .6)
        lf = rng.uniform(.3, 1.0) * lean * (6 if spent else 1)
        w = rng.uniform(.035, .06)
        sw = rng.uniform(0, TAU)

        def f(u, v, bx=bx, by=by, ln=ln, lf=lf, la=la, w=w, sw=sw):
            s = u
            x = bx + math.cos(la) * lf * ln * s ** 1.6 + .035 * np.sin(s * 6 + sw)
            y = by + math.sin(la) * lf * ln * s ** 1.6 + .035 * np.cos(s * 5 + sw)
            z = ln * s * (1 - .12 * s) * (.12 if spent else 1)
            wd = w * (1 - .75 * s ** 1.5) * (1 + .3 * np.sin(s * 12 + sw)) * (v * 2 - 1)
            return np.stack([x + wd * math.cos(la + 1.57), y + wd * math.sin(la + 1.57), z], -1)
        p = sheet(f, 22, 3)
        t = np.clip(p.V[:, 2] / (p.V[:, 2].max() + 1e-6), 0, 1)
        lo, hi = ((.03, .05, .06), (.08, .12, .13)) if spent else ((.008, .03, .035), (.1, .34, .3))
        p.col = lin(np.clip(mix(np.array(lo), np.array(hi), t ** 1.3) * (1 + .25 * (rng.random() - .5)), 0, 1))
        ps.append(p)
        if not spent and rng.random() < .3:
            ps.append(sphere((bx + math.cos(la) * lf * ln * .3, by + math.sin(la) * lf * ln * .3, ln * .5), .014, 5, cat="glowC"))
    return ps


def coral(rng, kind):
    ps = []
    base = [(.07, .09, .13), (.08, .09, .12), (.07, .11, .14)][kind]
    tip = [(.13, .26, .33), (.16, .2, .27), (.1, .26, .3)][kind]
    if kind == 0:  # branching
        def branch(p, d, ln, r, depth):
            e = p + d * ln
            path = np.stack([np.linspace(p[i], e[i], 6) for i in range(3)], 1)
            c = mix(np.array(base), np.array(tip), 1 - r / .05) if False else base
            t = tube(path, np.linspace(r, r * .75, 6), 6)
            col(t, tip if depth > 1 else base, .1, rng.randrange(1000))
            ps.append(t)
            if depth < 3:
                for _ in range(2):
                    nd = d + np.array([rng.uniform(-.8, .8), rng.uniform(-.8, .8), rng.uniform(-.1, .35)])
                    nd /= np.linalg.norm(nd)
                    branch(e, nd, ln * .72, r * .75, depth + 1)
            else:
                ps.append(col(sphere(e, r * 1.1, 5, cat="body"), tip, .1))
                ps.append(sphere(e + np.array([0, 0, r * .6]), r * .55, 4, cat="glowC"))
        for k in range(3):
            a = k * 2.1 + rng.random()
            branch(np.array([.3 * math.cos(a) * .6, .3 * math.sin(a) * .6, 0]), np.array([math.cos(a) * .35, math.sin(a) * .35, 1]) / 1.1, .4, .06, 0)
    elif kind == 1:  # brain / dome with ridges
        for k in range(3):
            c = np.array([rng.uniform(-.4, .4), rng.uniform(-.4, .4), 0])
            r = rng.uniform(.3, .5)
            p = loft(lambda t, th, r=r, c=c: np.stack([c[0] + r * np.sin(t * 1.6) * np.cos(th) * (1 + .06 * np.sin(th * 9 + t * 14)), c[1] + r * np.sin(t * 1.6) * np.sin(th) * (1 + .06 * np.sin(th * 9 + t * 14)), r * .8 * np.cos(t * 1.6) * (1 + .05 * np.sin(th * 11))], -1), 16, 40)
            ps.append(col(p, base, .15, k, grad=tip))
    else:  # tube / fan corals with glowing rims
        for k in range(9):
            a, r0 = rng.uniform(0, TAU), rng.uniform(.0, .6)
            x, y = r0 * math.cos(a), r0 * math.sin(a)
            h = rng.uniform(.3, .75)
            lean = np.array([rng.uniform(-.1, .1), rng.uniform(-.1, .1)])
            path = np.stack([x + lean[0] * np.linspace(0, 1, 6), y + lean[1] * np.linspace(0, 1, 6), h * np.linspace(0, 1, 6)], 1)
            ps.append(col(tube(path, np.linspace(.055, .075, 6), 8), base, .12, k, grad=tip))
            ps.append(sphere(path[-1] + [0, 0, .01], .06, 6, sc=(1, 1, .35), cat="glowC" if k % 3 == 0 else "body", col=None) if k % 3 == 0 else col(sphere(path[-1], .06, 6, sc=(1, 1, .4)), (.05, .05, .06), .1))
    return ps


def tubeworms(rng):
    ps = []
    for k in range(14):
        a, r0 = rng.uniform(0, TAU), rng.uniform(0, .6)
        x, y = r0 * math.cos(a), r0 * math.sin(a)
        h = rng.uniform(.3, .85)
        lean = rng.uniform(-.25, .25, 2) if False else np.array([rng.uniform(-.25, .25), rng.uniform(-.25, .25)])
        s = np.linspace(0, 1, 8)
        path = np.stack([x + lean[0] * s * h, y + lean[1] * s * h, h * s], 1)
        ps.append(col(tube(path, .04, 7), (.17, .19, .22), .12, k))
        ps.append(col(sphere(path[-1] + [0, 0, .01], .05, 6, sc=(1, 1, .8)), (.42, .05, .07), .1, k + 50))
        ps.append(sphere(path[-1] + [0, 0, .03], .02, 4, cat="glowW"))
    return ps


def bones(rng):
    ps = []
    bone = (.26, .29, .31)
    for k in range(6):
        x = -.6 + k * .24
        s = np.linspace(0, 1, 14)
        r = 0.5 + .14 * math.sin(k / 5 * pi_)
        path = np.stack([x + 0 * s, -.3 + .9 * np.sin(s * 2.2) * 0.35 - .3 * s ** 3 * 0, .08 + r * np.sin(s * pi_ * .9) * .7], 1)
        path[:, 1] = -.5 + r * (1 - np.cos(s * pi_ * .8)) * .9
        ps.append(col(tube(path, .035 * (1 - .5 * s) + .012, 6), bone, .1, k))
        ps.append(col(tube(path * [1, -1, 1] + [0, -.0, 0] if False else path * np.array([1, 1, 1]), .0, 3), bone) if False else col(sphere((x, -.5, .06), .06, 6), bone, .1, k))
    ps.append(col(tube(np.stack([np.linspace(-.7, .7, 12), np.full(12, -.5), np.full(12, .06)], 1), .05, 7), bone, .1, 99))
    ps.append(col(sphere((.95, .45, .1), 1, 10, sc=(.22, .3, .14)), (.25, .28, .3), .1, 5))
    ps.append(col(sphere((.95, .65, .08), 1, 8, sc=(.12, .18, .1)), (.24, .27, .29), .1, 6))
    return ps


pi_ = math.pi


def vent(rng):
    ps = []
    h = 1.1

    def chim(t, th):
        r = (.38 - .22 * t) * (1 + .1 * np.sin(th * 5 + t * 8))
        return np.stack([r * np.cos(th), r * np.sin(th), h * t], -1)
    p = loft(chim, 18, 20)
    ps.append(col(p, (.04, .05, .07), .2, 4, grad=(.09, .1, .12)))
    ps.append(sphere((0, 0, h + .01), 1, 10, sc=(.09, .09, .03), cat="glowW"))
    for k in range(8):
        a = k * .8
        ps.append(sphere((.3 * math.cos(a), .3 * math.sin(a), .1 + .1 * math.sin(k * 3)), .03 + .01 * (k % 3), 5, cat="glowW"))
    for k in range(5):
        a = rng.uniform(0, TAU)
        ps.append(col(sphere((.55 * math.cos(a), .55 * math.sin(a), .04), .1, 6, sc=(1, 1, .6)), (.05, .06, .08), .2, k))
    return ps


def pebbles(rng, n=14, small=False):
    ps = []
    for k in range(n):
        a, r0 = rng.uniform(0, TAU), rng.uniform(0, .85)
        r = rng.uniform(.05, .13) * (.45 if small else 1)
        g = rng.uniform(.1, .22) * (1.3 if small else 1)
        ps.append(col(sphere((r0 * math.cos(a), r0 * math.sin(a), r * .3), 1, 7, sc=(r, r * rng.uniform(.7, 1), r * .6)), (g * .7, g * .85, g), .1, k))
    return ps


def tile_scene(name, rng):
    kind = name.rsplit("_", 1)[0]
    idx = int(name.rsplit("_", 1)[1]) if name[-1].isdigit() else 0
    gk = {"silt": "silt", "path": "path", "rock": "rock", "rockface": "rockface"}.get(kind, "silt")
    if kind in ("silt", "path", "rock", "rockface"):
        plane(gk, idx + {"silt": 0, "path": 10, "rock": 20, "rockface": 30}.get(kind, 0))
    ex = []
    if kind in ("silt", "path"):
        ex = pebbles(rng, [3, 5, 4, 2][idx % 4] if kind == "silt" else 3, small=True)
    elif kind == "kelp":
        cfg = [(14, 1.0, .15, .3, None), (9, 1.2, .1, .22, None), (18, .8, .25, .4, None), (7, 1.05, .3, .2, .8), (12, .95, .2, .3, 3.9), (4, .5, .12, .15, None)][idx]
        ex = kelp(rng, cfg[0], cfg[1], cfg[2], cfg[3], cfg[4])
    if name == "kelp_spent":
        ex = kelp(rng, 16, .7, .12, .35, None, True)
    elif kind == "coral":
        ex = coral(rng, idx)
    elif kind == "tubeworm":
        ex = tubeworms(rng)
    elif kind == "bones":
        ex = bones(rng)
    elif kind == "vent":
        ex = vent(rng)
    elif kind == "pebbles":
        ex = pebbles(rng)
    return ex


TILES = [f"silt_{i}" for i in range(4)] + ["path_0", "path_1"] + [f"rock_{i}" for i in range(4)] + ["rockface_0", "rockface_1"] + \
    [f"kelp_{i}" for i in range(6)] + ["kelp_spent"] + [f"coral_{i}" for i in range(3)] + ["tubeworm_0", "bones_0", "vent_0", "pebbles_0"]
PROPS = "wreck hermit pocket rope clinic sign gate chest dais discover".split()


def run(out, opts):
    out = Path(out)
    which = opts.get("only")
    for kind in ("tiles", "props"):
        if kind == "tiles" and "propsonly" in opts or kind == "props" and "tilesonly" in opts:
            continue
        (out / kind).mkdir(parents=True, exist_ok=True)
        names = TILES if kind == "tiles" else PROPS
        for name in names:
            if which and name not in which.split(","):
                continue
            reset_scene()
            rng = random.Random(hash(name) % 10 ** 6 if False else sum(map(ord, name)) * 31)
            if kind == "tiles":
                setup_render(128, 24)
                ex = tile_scene(name, rng)
                tile_lights()
                ground = name.split("_")[0] in ("silt", "path", "rock", "rockface")
                tl = 0 if ground or name in ("bones_0", "pebbles_0", "kelp_spent") else 35
                tc = camera("t", 2.0, tilt=tl)
                tc.data.shift_y = .3 if tl else 0
                if ex:
                    for p in ex:
                        if p.cat == "body" and p.col is None:
                            p.col = lin(np.ones((len(p.V), 3)) * .3)
                    add(ex, name)
                bpy.context.scene.render.film_transparent = not ground
            else:
                import props
                setup_render(128 * 2, 24)
                ex = props.make(name, rng)
                lights(.75)
                pc = camera("p", 2.6, tilt=35)
                pc.data.shift_y = .1
                add(ex, name, .8)
            render(out / kind / f"{name}.png")
            print(name, flush=True)
