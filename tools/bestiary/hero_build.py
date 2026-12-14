"""Render hero creatures with Cycles. Called from build.py (mode 'heroes')."""
import math
import time
from pathlib import Path
import bpy
import numpy as np
from geo import reset_scene, camera, TAU
import hero_lib as HL
import heroes

DIRS = {"d": 180, "l": 90, "r": -90, "u": 0}


def project(V, yaw, tilt):
    a = math.radians(yaw)
    x = V[:, 0] * math.cos(a) - V[:, 1] * math.sin(a)
    y = V[:, 0] * math.sin(a) + V[:, 1] * math.cos(a)
    t = math.radians(tilt)
    return x, y * math.cos(t) + V[:, 2] * math.sin(t)


def render_hero(sid, out, opts):
    reset_scene()
    h = heroes.HEROES[sid]()
    objs = HL.build(h["parts"], h["st"], sid)
    anim = h["anim"]
    pts = np.vstack([anim(V0, ph, T0) for (o, V0, T0) in objs.values() for ph in (0, math.pi / 2, math.pi, 3 * math.pi / 2)])
    lo, hi = pts.min(0), pts.max(0)
    c = (lo + hi) / 2
    ext = hi - lo
    s = min(1.55, h["size"]) / max(ext[0], ext[1], .8 * ext[2])
    root = bpy.data.objects.new("root", None)
    bpy.context.scene.collection.objects.link(root)
    for (o, _, _) in objs.values():
        o.parent = root
    extra = [((np.array(p) - c) * s, col, pw * s * s * 4) for (p, col, pw) in h["lights"]]
    HL.hero_lights(root, extra)
    d = Path(out) / sid
    d.mkdir(parents=True, exist_ok=True)
    test = "test" in opts
    samples = int(opts.get("samples", 64))
    if "portonly" not in opts:
        HL.setup_cycles(192, int(opts.get("msamples", 40)))
        cam = camera("m", 1.7, tilt=35)
        for dn, rot in DIRS.items():
            root.rotation_euler = (0, 0, math.radians(rot))
            for f in range(4):
                HL.apply(objs, lambda V, T: anim(V, TAU * f / 4, T), c, s)
                HL.bpy.context.scene.render.filepath = str(d / f"m_{dn}_{f}.png")
                bpy.ops.render.render(write_still=True)
                if test:
                    break
            if test:
                break
        bpy.data.objects.remove(cam)
    if "maponly" not in opts:
        res = int(opts.get("res", 512))
        HL.setup_cycles(res, samples)
        yaw, tilt = h["yaw"], h["tilt"]
        P = np.vstack([(anim(V0, ph, T0) - c) * s for (o, V0, T0) in objs.values() for ph in (0, math.pi / 2, math.pi, 3 * math.pi / 2)])
        px, py = project(P, yaw, tilt)
        cx, cy = (px.max() + px.min()) / 2, (py.max() + py.min()) / 2
        sc = max(px.max() - px.min(), py.max() - py.min()) * 1.14
        cam = camera("p", sc, tilt=tilt)
        cam.data.shift_x, cam.data.shift_y = cx / sc, cy / sc
        root.rotation_euler = (0, 0, math.radians(yaw))
        for f in range(1 if test else 16):
            HL.apply(objs, lambda V, T: anim(V, TAU * f / 16, T), c, s)
            bpy.context.scene.render.filepath = str(d / f"p_{f}.png")
            bpy.ops.render.render(write_still=True)


def run(out, opts):
    ids = list(heroes.HEROES) if opts.get("ids", "all") == "all" else opts["ids"].split(",")
    t0 = time.time()
    for sid in ids:
        render_hero(sid, out, opts)
        print(f"HERO {sid} {time.time() - t0:.0f}s", flush=True)
