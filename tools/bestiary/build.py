"""Blender entry point.
  blender -b --factory-startup --python-exit-code 1 -P tools/bestiary/build.py -- species OUT ids=a,b|all [maponly] [portonly]
  blender -b ... -P build.py -- divers OUT
  blender -b ... -P build.py -- world OUT   (tiles + props; see world.py)
Frames land in OUT/<id>/m_<dir>_<f>.png (192 px, packed to 96) and OUT/<id>/p_<f>.png (384 px).
"""
import json
import math
import random
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
import numpy as np
from geo import *
import plans

DIRS = {"d": 180, "l": 90, "r": -90, "u": 0}
MAP_RES, PORT_RES, ORTHO = 192, 384, 1.7


def normalise(parts, size, fixed_scale=None):
    allv = np.vstack([p.V for p in parts])
    lo, hi = allv.min(0), allv.max(0)
    ext = hi - lo
    s = fixed_scale or size / max(ext[0], ext[1], .8 * ext[2])
    c = (lo + hi) / 2
    c[2] = (lo[2] + hi[2]) / 2 if fixed_scale is None else 0
    if fixed_scale:
        c = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + ext[2] / 2 - .0])
    for p in parts:
        p.V = (p.V - c) * s
    allv = np.vstack([p.V for p in parts])
    return allv.min(0), allv.max(0)


def project(V, yaw, tilt):
    a = math.radians(yaw)
    x = V[:, 0] * math.cos(a) - V[:, 1] * math.sin(a)
    y = V[:, 0] * math.sin(a) + V[:, 1] * math.cos(a)
    t = math.radians(tilt)
    return x, y * math.cos(t) + V[:, 2] * math.sin(t)


def clear_frame():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def render_one(sid, sp, out, builder, do_map=True, do_port=True, fixed_scale=None):
    reset_scene()
    rng = random.Random(sp["seed"])
    parts, anim = builder(sp, rng)
    lo, hi = normalise(parts, max(.95, min(1.55, sp["size"] * .9 + .45)), fixed_scale)
    paint(parts, sp["palette"], sp.get("marking", "none"), sp["seed"], np.random.RandomState(sp["seed"]))
    objs = build_objects(parts, sp["palette"], sp["roughness"], sp["glow"]["intensity"], sid)
    root = bpy.data.objects.new("root", None)
    bpy.context.scene.collection.objects.link(root)
    for o, _ in objs.values():
        o.parent = root
    lights()
    d = Path(out) / sid
    d.mkdir(parents=True, exist_ok=True)
    nfm = 4
    if do_map:
        setup_render(MAP_RES)
        cam = camera("map", ORTHO, tilt=35)
        for dn, rot in DIRS.items():
            root.rotation_euler = (0, 0, math.radians(rot))
            for f in range(nfm):
                ph = TAU * f / nfm
                set_coords(objs, lambda V: anim(V, ph, lo, hi))
                render(d / f"m_{dn}_{f}.png")
        bpy.data.objects.remove(cam)
    if do_port:
        setup_render(PORT_RES, 20)
        yaw, tilt = -120, 72
        pts = np.vstack([anim(objs[c][1], ph, lo, hi) for c in objs for ph in (0, math.pi)])
        px, py = project(pts, yaw, tilt)
        cx, cy = (px.max() + px.min()) / 2, (py.max() + py.min()) / 2
        sc = max(px.max() - px.min(), py.max() - py.min()) * 1.12
        cam = camera("port", sc, tilt=tilt)
        cam.data.shift_x, cam.data.shift_y = cx / sc, cy / sc
        root.rotation_euler = (0, 0, math.radians(yaw))
        for f in range(8):
            ph = TAU * f / 8
            set_coords(objs, lambda V: anim(V, ph, lo, hi))
            render(d / f"p_{f}.png")


def main(argv):
    mode, out = argv[0], argv[1]
    opts = dict(a.split("=", 1) if "=" in a else (a, 1) for a in argv[2:])
    species = json.loads((HERE / "species.json").read_text())
    t0 = time.time()
    if mode == "species":
        ids = list(species) if opts.get("ids", "all") == "all" else opts["ids"].split(",")
        for i, sid in enumerate(ids):
            sp = species[sid]
            render_one(sid, sp, out, plans.BUILDERS[sp["plan"]], "portonly" not in opts, "maponly" not in opts)
            print(f"[{i + 1}/{len(ids)}] {sid} {time.time() - t0:.0f}s", flush=True)
    elif mode == "divers":
        for sid, base, accent, glow in (("player", "#2a3b49", "#4f6b7c", "#8fe8ff"), ("trainer", "#3d2b30", "#a0572f", "#ffb35a")):
            sp = dict(plan="diver", seed=7, size=0, roughness=.45, glow=dict(intensity=3.0), palette=dict(base=base, belly=base, accent=accent, glow=glow))
            render_one(sid, sp, out, plans.diver, True, False, fixed_scale=1.12)
            print(sid, flush=True)
    elif mode == "heroes":
        import hero_build
        hero_build.run(out, opts)
    elif mode == "world":
        import world
        world.run(out, opts)
    print("done", f"{time.time() - t0:.0f}s")


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:])
