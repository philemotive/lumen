"""14 body-plan builders + diver. Each: build(sp, rng) -> (parts, anim) ; anim(V, ph, lo, hi) -> V'.
Creatures face +Y, up +Z. Units are arbitrary; build.py normalises to sp['size']."""
import math
import numpy as np
from geo import *

pi = math.pi
N = np.array


def prof(t, p, q):
    return np.maximum(np.sin(pi * np.clip(t, 0, 1) ** p), 0) ** q


class Body:
    def __init__(s, L, W, H, p=.85, q=.7, sag=0.0, zc=0.0):
        s.L, s.W, s.H, s.p, s.q, s.sag, s.zc = L, W, H, p, q, sag, zc

    def w(s, t): return s.W / 2 * prof(t, s.p, s.q)
    def h(s, t): return s.H / 2 * prof(t, s.p, s.q)
    def c(s, t): return s.zc + s.sag * (1 - t) ** 2 * s.H
    def y(s, t): return (np.asarray(t, float) - .5) * s.L
    def top(s, t): return s.c(t) + s.h(t)
    def bot(s, t): return s.c(t) - s.h(t)

    def surf(s, t, th):
        return np.stack([s.w(t) * np.cos(th), s.y(t) + 0 * th, s.c(t) + s.h(t) * np.sin(th)], -1)

    def part(s, nt=44, nth=20, **kw):
        return loft(s.surf, nt, nth, **kw)


def eye_pair(x, y, z, r, rng=None):
    return [sphere((sx * x, y, z), r, 7, cat="eye") for sx in (-1, 1)]


def glow_on(body, sp, rng, scale=1.0, tmin=.12, tmax=.9):
    """glow dots on a Body according to pattern"""
    g = sp["glow"]
    n = g["count"]
    out = []
    r = .016 * body.L * scale * (.8 + .5 * sp["armor"])
    pat = g["pattern"]
    if "lines" in pat or pat == "lines":
        ts = np.linspace(tmin, tmax, max(4, n // 2))
        for th in (-.35, pi + .35, -.9, pi + .9)[: 2 if n < 14 else 4]:
            for t in ts:
                pt = body.surf(np.array(t), np.array(th)) * 1.0
                out.append(sphere(pt, r * (.7 + .3 * math.sin(t * 9)), 5, cat="glow"))
    if "spots" in pat or pat == "lure+spots":
        for _ in range(n):
            t = rng.uniform(tmin, tmax)
            th = rng.choice([-1, 1]) * rng.uniform(.0, 1.1) + (0 if rng.random() < .5 else pi)
            pt = body.surf(np.array(t), np.array(th))
            out.append(sphere(pt, r * rng.uniform(.7, 1.5), 5, cat="glow"))
    if pat == "lure":  # a few dots only
        for t in np.linspace(.3, .8, 5):
            out.append(sphere(body.surf(np.array(t), np.array(-.4)), r * .8, 5, cat="glow"))
    return out


def spines(body, sp, rng, n=None, t0=.2, t1=.85, size=.1, th=pi / 2, lean=.5):
    n = sp["spikes"] if n is None else n
    out = []
    for t in np.linspace(t0, t1, n) if n else []:
        b = body.surf(np.array(t), np.array(th))
        k = size * body.L * (.5 + .5 * sp["armor"]) * (.6 + .8 * math.sin(pi * (t - t0) / (t1 - t0 + 1e-6)))
        d = np.array([0.0, -lean, 1.0]) if abs(math.sin(th)) > .5 else np.array([math.cos(th), -lean, 0.0])
        out.append(cone(b - [0, 0, .0], d, k, .02 * body.L + .01 * k, 5, paint="accent"))
    return out


def side_fin(body, t, span, length, drop=0, sweep=.6, up=0.0, sx=1, droop=.0, **kw):
    """pectoral-like fin rooted at body side at t"""
    z0 = body.c(t) - drop * body.h(t)
    x0 = body.w(t) * .9

    def f(u, v):
        root_y = body.y(t) + (.5 - u) * length * .5
        x = sx * (x0 + v * span)
        y = root_y - v * sweep * length - v * u * length * .3
        z = z0 + v * up * span - droop * v * v * span
        return np.stack([x, y, z], -1)
    return sheet(f, 6, 5, paint="accent", **kw)


def dorsal(body, t0, t1, height, style=0, sweep=.3, **kw):
    def f(u, v):
        t = t0 + (t1 - t0) * u
        if style == 0:
            sh = (1 - u) ** .8 * np.minimum(u * 6, 1)       # sail with front peak
        elif style == 1:
            sh = .5 + .5 * np.sin(u * pi * 7) ** 2 * .6      # ribbon
        elif style == 2:
            sh = np.maximum(np.sin(u * pi * 2) ** 2, .15) * np.sin(u * pi * .98 + .04)
        else:
            sh = np.sin(u * pi) ** .7
        return np.stack([0 * u + 0 * v, body.y(t) - v * sweep * height * sh, body.top(t) * .98 + v * height * sh], -1)
    return sheet(f, 14, 4, paint="accent", **kw)


def tail_fin(body, span, length, fork=.5, vertical=True, upper=1.0, y0=None, **kw):
    y0 = body.y(.02) if y0 is None else y0
    ped = max(float(body.h(.05)), .02)

    def f(u, v):
        a = 2 * u - 1
        y = y0 - v * length * (1 + fork * np.abs(a))
        span_ = ped + v * span
        s = a * span_ * (upper if a > 0 else 1.0) if False else np.where(a > 0, a * span_ * upper, a * span_)
        if vertical:
            return np.stack([0 * u, y, body.c(.02) + s], -1)
        return np.stack([s, y, body.c(.02) + 0 * u], -1)
    return sheet(f, 11, 5, paint="accent", **kw)


def swim(V, ph, lo, hi, amp, axis=0, k=5.0, power=1.4, head_lock=.0):
    L = hi[1] - lo[1]
    u = (V[:, 1] - lo[1]) / L        # 0 tail, 1 nose
    wgt = (1 - u) ** power
    V = V.copy()
    V[:, axis] += amp * L * wgt * np.sin(ph - k * (1 - u))
    return V


# --------------------------------------------------------------------- plans
def fish(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    b = Body(S["len"], S["w"], S["h"], .78 + .2 * rng.random(), .55 + .2 * rng.random())
    parts = [b.part(paint="body")]
    parts.append(cone([0, b.L / 2 - .05, b.c(.97)], [0, 1, 0], S["snout"] * b.L + .05, b.h(.93) * .8, 8))
    parts += eye_pair(b.w(.86) * .85, b.y(.86), b.c(.86) + b.h(.86) * .25, S["eye"] * (1 + A * .3))
    parts.append(tail_fin(b, S["tail"] * b.L * .55, S["tail"] * b.L * (.5 + st * .08), [.6, .1, 1.1, .35][st], True, 1 + (.4 if st == 3 else 0)))
    parts.append(dorsal(b, .3 - .1 * (st == 3), .78, S["dorsal"] * b.L * (.5 + .2 * (st % 2)), [0, 2, 3, 1][st], .5))
    if st in (1, 2):
        parts.append(dorsal(b, .1, .22, S["dorsal"] * b.L * .5, 0, .5))
    for sx in (-1, 1):
        parts.append(side_fin(b, .68, S["pect"] * b.L, S["pect"] * b.L * 1.2, .4, sx=sx, droop=.2))
        parts.append(side_fin(b, .38, S["pect"] * b.L * .6, S["pect"] * b.L * .7, 1.0, sx=sx, droop=.3))
    parts += spines(b, sp, rng, size=.07)
    if A > .55:  # lateral scutes
        for t in np.linspace(.25, .8, 6):
            for sx in (-1, 1):
                parts.append(sphere(b.surf(np.array(t), np.array(0 if sx > 0 else pi)) * [1.0, 1, 1], .03 * b.L * A, 6, sc=(.5, 1.2, 1), paint="accent"))
    parts += glow_on(b, sp, rng)
    return parts, lambda V, ph, lo, hi: swim(V, ph, lo, hi, .07, 0)


def shark(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    b = Body(S["len"], S["w"], S["h"], .72 + .1 * rng.random(), .62)
    parts = [b.part()]
    sn = S["snout"] * b.L
    parts.append(cone([0, b.L / 2 - .06, b.c(.97)], [0, 1, -.1], sn + .06, b.h(.9) * .95, 9))
    if st == 3:  # hammer head
        parts.append(sphere((0, b.y(.93), b.c(.93)), 1, 10, sc=(b.W * 1.45, .1 * b.L, .045 * b.L)))
        parts += eye_pair(b.W * 1.4, b.y(.93), b.c(.93), .028 * b.L)
    else:
        parts += eye_pair(b.w(.86) * .95, b.y(.88), b.c(.88) + b.h(.88) * .15, .022 * b.L)
    parts.append(tail_fin(b, S["tail"] * b.L * .8, S["tail"] * b.L * .9, .6, True, 1.4))
    parts.append(dorsal(b, .45, .62, S["dorsal"] * b.L * (1 + .3 * (st == 2)), 0, .9))
    parts.append(dorsal(b, .12, .2, S["dorsal"] * b.L * .35, 0, .8))
    for sx in (-1, 1):
        parts.append(side_fin(b, .66, S["pect"] * b.L * .8, S["pect"] * b.L * 1.0, .5, sweep=.9, sx=sx, droop=-.1))
        parts.append(side_fin(b, .22, S["pect"] * b.L * .3, S["pect"] * b.L * .35, .8, sx=sx))
    for t in np.linspace(.7, .8, int(S["gill"])):
        for sx in (-1, 1):
            parts.append(sphere(b.surf(np.array(t), np.array(.25 if sx > 0 else pi - .25)), .008 * b.L, 5, sc=(.5, 1, 4), cat="eye"))
    if sp["variant"] >= 4:  # teeth
        for k in np.linspace(-.9, .9, 7):
            parts.append(cone([k * b.w(.9) * .8, b.y(.9) + abs(k) * -.1, b.bot(.92) * .9], [0, .4, -1], .035 * b.L, .008 * b.L, 4, cat="glow" if False else "body", paint="flat"))
    parts += spines(b, sp, rng, size=.05, t0=.3, t1=.45)
    parts += glow_on(b, sp, rng, .8)
    return parts, lambda V, ph, lo, hi: swim(V, ph, lo, hi, .06, 0, 4.5)


def whale(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    H = S["head"]
    b = Body(S["len"], S["w"], S["h"], .6 + .15 * (1 - H), .5)
    parts = [b.part()]
    # lower jaw
    jaw = loft(lambda t, th: np.stack([b.w(.45 + .55 * t) * .8 * np.cos(th), b.y(.45 + .55 * t), b.c(.45 + .55 * t) - b.h(.5) * .55 + b.h(.45 + .55 * t) * .55 * np.sin(th)], -1), 20, 14, paint="body")
    parts.append(jaw)
    if st == 1:
        parts.append(sphere((0, b.y(.8), b.c(.8) + b.h(.8) * .3), 1, 10, sc=(b.W * .45, b.L * .22, b.H * .5)))
    if st == 2:
        parts.append(cone([0, b.L / 2 - .05, b.c(.97)], [0, 1, 0], b.L * .18, b.h(.9) * .35, 8))
    parts += eye_pair(b.w(.78) * .93, b.y(.78), b.c(.78) - b.h(.78) * .1, .025 * b.L)
    for sx in (-1, 1):  # flukes
        parts.append(side_fin(b, .0, b.L * S["fluke"] * .5, b.L * .18, 0, sweep=.5, sx=sx, up=0, droop=.0))
        parts.append(side_fin(b, .66, b.L * S["flip"] * (1.3 if st == 3 else .8) * .5, b.L * .22, .85, sweep=.9, sx=sx, droop=.25))
    parts.append(dorsal(b, .3, .42, S["hump"] * b.L + .03, 0, .8))
    # barnacles / ridges
    for _ in range(int(sp["spikes"] * 2)):
        t, th = rng.uniform(.5, .95), rng.uniform(.2, 2.9)
        parts.append(sphere(b.surf(np.array(t), np.array(th)), .014 * b.L * (1 + A), 5, sc=(1, 1, .6), paint="accent"))
    parts += glow_on(b, sp, rng, 1.2)
    return parts, lambda V, ph, lo, hi: swim(V, ph, lo, hi, .07, 2, 3.2)


def eel(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    n = 90
    s = np.linspace(0, 1, n)                      # 0 tail .. 1 head
    L = S["len"]
    amp = [.2, .12, .28, .16][st] * L * .5
    path = np.stack([amp * np.sin(s * pi * (1.6 + st * .35) + .5) * (1 - s * .6), (s - .5) * L, .03 * np.sin(s * 9)], 1)
    r = S["w"] / 2 * (np.clip(s, 0, 1) ** .55 * (1 - .35 * ss(.85, 1, s)) + .0) * (1 + .3 * ss(.9, .96, s) * S["head"] / 1.4)
    r = np.maximum(r, .004) * np.where(s > .985, .4, 1)
    parts = [tube(path, r, 10, ry=1.1)]
    head = path[-1]
    parts.append(sphere(head + [0, .01, 0], S["w"] * .55 * (S["head"] / 1.4 + .6), 8, sc=(1, 1.7, .9)))
    # jaw
    parts.append(sphere(head + [0, .0, -S["w"] * .3], S["w"] * .4, 7, sc=(1, 1.9, .5), paint="accent"))
    parts += eye_pair(S["w"] * .42, head[1] - .005, head[2] + S["w"] * .22, S["eye"] * .8)
    parts[-2].V += [head[0], 0, 0]
    parts[-1].V += [head[0], 0, 0]
    # dorsal ribbon
    def fn(u, v):
        i = np.clip((u * (n - 4) + 2).astype(int), 0, n - 1)
        p = path[i]
        return np.stack([p[..., 0], p[..., 1] - v * .03, p[..., 2] + r[i] * .8 + v * (S["dorsal"] + .02 + .02 * A) * (0.3 + .7 * u)], -1)
    parts.append(sheet(fn, 60, 3, paint="accent"))
    if sp["variant"] >= 3:  # whiskers
        for sx in (-1, 1):
            parts.append(tube(np.array([[head[0] + sx * S["w"] * .3, head[1] + .02, head[2] - .01], [head[0] + sx * S["w"] * 1.2, head[1] + .12, head[2] - .05], [head[0] + sx * S["w"] * 1.9, head[1] + .2, head[2] - .14]]), [.006, .004, .001], 4, paint="accent"))
    for k in range(sp["spikes"]):
        i = int(n * (.3 + .6 * k / max(1, sp["spikes"])))
        parts.append(cone(path[i] + [0, 0, r[i]], [0, -.5, 1], .05 + .02 * A, .012, 4, paint="accent"))
    # glow along lateral line
    g = sp["glow"]
    for i in range(6, n - 6, max(2, int(60 / g["count"]))):
        for sx in ((-1, 1) if "lines" in g["pattern"] else (rng.choice([-1, 1]),)):
            parts.append(sphere(path[i] + [sx * r[i] * .9, 0, r[i] * .1], .011 + .004 * A, 5, cat="glow"))
    return parts, lambda V, ph, lo, hi: swim(V, ph, lo, hi, .1, 0, 7.0, .6)


def angler(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    b = Body(S["len"], S["w"], S["h"], 1.0 + .15 * rng.random(), .6, zc=0)
    parts = [b.part(paint="body")]
    # jaw and teeth
    W = b.w(.78)
    parts.append(sphere((0, b.y(.82), b.c(.8) - b.h(.8) * .45), 1, 10, sc=(W * .8, b.L * .3 * (1 + S["jaw"] * .3), b.h(.7) * .45), paint="body"))
    nt = 7 + sp["variant"]
    for k in range(nt):
        a = -1.25 + 2.5 * k / (nt - 1)
        px, py = math.sin(a) * W * .72, b.y(.82) + math.cos(a) * b.L * .26 * (1 + S["jaw"] * .3) * .95
        parts.append(cone([px, py, b.c(.8) - b.h(.8) * .22], [0, .3, 1], .05 * b.L * (.6 + A + S["jaw"] * .5), .008 * b.L + .004, 4, paint="flat"))
        parts.append(cone([px, py, b.c(.8) - b.h(.8) * .18], [0, .3, -1], .035 * b.L * (.6 + A), .007 * b.L + .004, 4, paint="flat"))
    parts += eye_pair(b.w(.7) * .85, b.y(.7), b.c(.7) + b.h(.7) * .35, S["eye"] * (1 + .3 * A))
    # lure
    ll = S["lure"] * b.L
    pts = np.array([[0, b.y(.62), b.top(.62) - .02], [0, b.y(.72), b.top(.7) + ll * .5], [0, b.y(.9), b.top(.8) + ll * .75], [0, b.y(1.0) + ll * .3, b.top(.8) + ll * .45]])
    c = smooth_curve(pts, 24)
    parts.append(tube(c, np.linspace(.012, .005, 24), 5, paint="accent"))
    parts.append(sphere(c[-1] + [0, 0, -.02], .035 * b.L * (1 + .3 * st), 8, cat="glow"))
    for k in range(st):  # side lures for higher styles
        parts.append(tube(c[:10] * [1, 1, 1] + [(k + 1) * .04 * (1 if k % 2 else -1), 0, 0], .004, 4, paint="accent"))
    parts.append(tail_fin(b, S["tail"] * b.L * .9, S["tail"] * b.L, .2, True))
    parts.append(dorsal(b, .15, .5, S["fin"] * b.L, 3, .5))
    for sx in (-1, 1):
        parts.append(side_fin(b, .55, S["fin"] * b.L * 1.3, S["fin"] * b.L * 1.1, .2, sx=sx, droop=.3))
    parts += spines(b, sp, rng, size=.1, t0=.2, t1=.6)
    parts += glow_on(b, sp, rng, .9)
    return parts, lambda V, ph, lo, hi: swim(V, ph, lo, hi, .05, 0, 4)


def ray(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    span, L, th_ = S["span"], S["len"], S["thick"]

    def wing(s, a):
        s_ = s * 2 - 1
        k = np.abs(s_)
        yf = .3 * L * (1 - k ** 1.6) - .1 * L * k
        yb = -.36 * L * (1 - k ** 1.3) - .1 * L * k
        y = (yf + yb) / 2 + np.cos(a) * (yf - yb) / 2
        z = th_ * np.sin(a) * (1 - k ** 1.5) ** 1.1 * (1 + .6 * np.exp(-k * k * 30)) * (.5 if st == 1 else 1)
        return np.stack([s_ * span / 2, y, z], -1)
    parts = [loft(wing, 40, 20)]
    # tail
    tl = S["tail"] * L
    tp = np.array([[0, -.3 * L, 0], [0, -.3 * L - tl * .5, -.01], [0, -.3 * L - tl, -.03 + .03 * st]])
    c = curve(tp, 20)
    parts.append(tube(c, np.linspace(.04 + th_ * .1, .004, 20), 6, paint="body"))
    if S["stinger"] > .5 or sp["variant"] > 5:
        parts.append(cone(c[-8] + [0, 0, .02], [0, -1, .15], .12 * L, .014, 4, paint="accent"))
    if st in (1, 3):  # cephalic lobes
        for sx in (-1, 1):
            parts.append(sphere((sx * span * .1, .3 * L, 0), 1, 6, sc=(.05 * span, .14 * L, .02), paint="body"))
    parts += eye_pair(span * .09, .2 * L, th_ * .8, .02 * L + .01)
    for sx in (-1, 1):
        parts.append(sphere((sx * span * .04, .12 * L, th_ * .75), .012, 5, sc=(1, 1.6, .5), cat="eye"))
    for k in range(sp["spikes"]):  # dorsal thorns
        y = -.2 * L + .4 * L * k / max(1, sp["spikes"])
        parts.append(cone([0, y, th_ * .95], [0, -.4, 1], .05 * L * (.6 + A), .014, 4, paint="accent"))
    g = sp["glow"]
    for _ in range(g["count"]):
        s_ = rng.uniform(-.85, .85)
        a = rng.uniform(.2, 1.3)
        p = wing(np.array((s_ + 1) / 2), np.array(a)) * [1, 1, 1.03]
        if "lines" in g["pattern"]:
            p[1] = -.1 * L - abs(s_) * .1 * L  # dotted edge row
            p[2] = th_ * (1 - abs(s_) ** 1.5) * .6
        parts.append(sphere(p, .015, 5, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        x = np.abs(V[:, 0]) / ((hi[0] - lo[0]) / 2)
        V[:, 2] += (hi[0] - lo[0]) * .13 * x ** 1.5 * np.sin(ph - x * 2.0) * (V[:, 1] > lo[1] + (hi[1] - lo[1]) * .0)
        V[:, 2] -= .0
        return V
    return parts, anim


def jelly(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    R, Hh = S["bell_w"], S["bell_h"] * (.6 if S["flat"] > .5 else 1)
    fr = S["frill"] + .02 * A

    def bell(t, th):
        a = t * 1.85
        r = R * np.sin(a) * (1 + fr * np.cos(th * (6 + 2 * st)) * t ** 3)
        z = Hh * np.cos(a) * .9 + Hh * .1 + (t > .9) * 0
        return np.stack([r * np.cos(th), r * np.sin(th), z], -1)
    parts = [loft(bell, 20, 36, cat="trans")]
    rim_z = Hh * math.cos(1.85) * .9 + Hh * .1
    rim_r = R * math.sin(1.85)
    nT = int(S["tent"])
    for k in range(nT):
        a = TAU * k / nT
        ln = S["tlen"] * (.6 + .6 * rng.random())
        s = np.linspace(0, 1, 16)
        p = np.stack([(rim_r * .95 - .05 * s) * np.cos(a) + .03 * np.sin(s * 9 + k), (rim_r * .95) * np.sin(a) + .03 * np.cos(s * 8 + k), rim_z - s * ln], 1)
        parts.append(tube(p, .006 * (1 - s * .6), 4, paint="accent"))
        if sp["glow"]["pattern"] == "spots" and k % 2 == 0:
            parts.append(sphere(p[-1], .016, 5, cat="glow"))
    for k in range(int(S["oral"])):  # oral arms
        a = TAU * k / S["oral"] + .3
        s = np.linspace(0, 1, 18)
        ln = S["tlen"] * (.55 + .2 * st / 3)
        p = np.stack([R * .28 * np.cos(a) * (1 - s * .3) + .05 * np.sin(s * 7 + a), R * .28 * np.sin(a) * (1 - s * .3) + .05 * np.cos(s * 6 + a), rim_z + .06 - s * ln], 1)
        parts.append(tube(p, .035 * (1 - s * .75) + .004, 6, paint="accent"))
    # inner organ
    parts.append(sphere((0, 0, Hh * .45), 1, 8, sc=(R * .35, R * .35, Hh * .22), paint="accent"))
    if "lines" in sp["glow"]["pattern"]:
        for k in range(8 + int(A * 6)):
            a = TAU * k / (8 + int(A * 6))
            for t in np.linspace(.15, .9, 7):
                parts.append(sphere(bell(np.array(t), np.array(a)) * 1.0, .011, 4, cat="glow"))
    else:
        for _ in range(sp["glow"]["count"]):
            t, a = rng.uniform(.2, .95), rng.uniform(0, TAU)
            parts.append(sphere(bell(np.array(t), np.array(a)), .014, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        zc = (hi[2] - lo[2])
        top = V[:, 2] > lo[2] + zc * .55
        w = np.where(top, (V[:, 2] - (lo[2] + zc * .4)) / (zc * .6), 0)
        # bell contraction (pulse), trailing parts follow with a lag
        k = .12 * np.sin(ph)
        V[:, 0] *= 1 - k * (.5 + .5 * np.clip((V[:, 2] - lo[2]) / zc, 0, 1))
        V[:, 1] *= 1 - k * (.5 + .5 * np.clip((V[:, 2] - lo[2]) / zc, 0, 1))
        low = np.clip(1 - (V[:, 2] - lo[2]) / (zc * .6), 0, 1)
        V[:, 0] += .05 * (hi[0] - lo[0]) * low ** 2 * np.sin(ph - 3 * low)
        V[:, 2] += .05 * zc * np.sin(ph - .5) * low
        return V
    return parts, anim


def squid(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    b = Body(S["mantle"], S["w"] * 2.2, S["w"] * 2.0, 1.6, .85)
    parts = [b.part()]
    hz = b.c(1.0)
    parts.append(sphere((0, b.L / 2 + .02, hz), b.W * .33, 8, sc=(1, 1.1, 1)))
    ey = b.W * .36
    parts += eye_pair(ey, b.L / 2 + .01, hz + .01, S["eye"] * 1.4)
    # fins
    for sx in (-1, 1):
        shape = [0, 1, 2, 3][st]

        def f(u, v, sx=sx):
            t = .08 + .45 * u
            x = sx * (b.w(t) * .9 + v * S["fin"] * (1.0 if shape != 1 else .6) * np.sin(pi * u) ** .8)
            return np.stack([x, b.y(t) - v * .05 * (shape == 3), b.c(t) + 0 * u + .01 * v], -1)
        parts.append(sheet(f, 12, 4, paint="accent"))
    # arms and tentacles
    ra = S["armr"] if "armr" in S else .035
    for k in range(8):
        a = TAU * k / 8 + .4
        ln = S["arm"] * (.8 if k % 2 else 1.0)
        s = np.linspace(0, 1, 14)
        r0 = b.W * .22
        p = np.stack([r0 * np.cos(a) * (1 + s * 1.2), b.L / 2 + .05 + s * ln, hz + r0 * np.sin(a) * (1 + s * 1.2) - .12 * s * s * ln], 1)
        parts.append(tube(p, .03 * (1 - s) ** .8 + .004, 5, paint="accent"))
    for sx in (-1, 1):
        s = np.linspace(0, 1, 18)
        ln = S["tentacle"]
        p = np.stack([sx * b.W * .12 * (1 + s * 2), b.L / 2 + .05 + s * ln, hz + .03 * np.sin(s * pi) - .05 * s * s], 1)
        parts.append(tube(p, .012 * np.ones(18) + .025 * (s > .8) * np.sin((s - .8) / .2 * pi), 5, paint="accent"))
    for k in range(sp["spikes"]):
        t = .35 + .5 * k / max(1, sp["spikes"])
        parts.append(cone(b.surf(np.array(t), np.array(pi / 2)), [0, -.4, 1], .05 + .04 * A, .01, 4, paint="accent"))
    parts += glow_on(b, sp, rng, .8, .1, .85)

    def anim(V, ph, lo, hi):
        V = V.copy()
        L = hi[1] - lo[1]
        u = (V[:, 1] - lo[1]) / L
        m = np.clip(1 - u * 1.6, 0, 1)          # mantle region
        V[:, 0] *= 1 - .06 * np.sin(ph) * m
        V[:, 2] *= 1 - .06 * np.sin(ph) * m
        a = np.clip((u - .7) / .3, 0, 1)         # arm region
        V[:, 0] += .05 * L * a ** 2 * np.sin(ph * 1 - 6 * u)
        V[:, 2] += .03 * L * a ** 2 * np.sin(ph - 5 * u + 1)
        return V
    return parts, anim


def octopus(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    hd = S["head"]
    parts = [sphere((0, -hd * .6, hd * .5), 1, 12, sc=(hd, hd * 1.15, hd * S["tall"]))]
    parts += eye_pair(hd * .8, -hd * .15, hd * .75, S["eye"] * 1.3)
    parts[-1].V += 0
    for k in range(8):
        a = TAU * (k + .5) / 8
        sgn = 1 if k % 2 else -1
        s = np.linspace(0, 1, 18)
        ln = S["arm"] * (.85 + .3 * ((k * 7 + sp["seed"]) % 5) / 4)
        ang = a + sgn * S["curl"] * s ** 1.5 * 1.1
        r = .08 + ln * s * (1 - .25 * s)
        z = .0 - .1 * s * (1 - s) * ln + (.22 * ln * s ** 3 if st % 2 == 0 else -.1 * ln * s) - .05 * s
        p = np.stack([r * np.cos(ang), r * np.sin(ang) * .85 + .02, z], 1)
        parts.append(tube(p, S["armr"] * 1.4 * (1 - s) ** .8 + .006, 7, paint="accent" if k % 2 else "body"))
        if sp["glow"]["pattern"] == "spots":
            for j in (.45, .65, .85):
                i = int(j * 17)
                parts.append(sphere(p[i] + [0, 0, S["armr"] * .5], .012, 4, cat="glow"))
    for k in range(sp["spikes"]):
        a = rng.uniform(0, TAU)
        parts.append(cone([hd * .6 * math.cos(a), -hd * .6 + hd * .7 * math.sin(a), hd * .9], [0, 0, 1], .05 * (1 + A), .014, 4, paint="accent"))
    for _ in range(sp["glow"]["count"]):
        th, ph = rng.uniform(0, TAU), rng.uniform(.2, 1.2)
        parts.append(sphere((hd * math.sin(ph) * math.cos(th) * 1.0, -hd * .6 + hd * 1.15 * math.sin(ph) * math.sin(th), hd * .5 + hd * S["tall"] * math.cos(ph)), .014, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        r = np.hypot(V[:, 0], V[:, 1] - .0)
        R = max(hi[0] - lo[0], hi[1] - lo[1]) / 2
        w = np.clip(r / R, 0, 1) ** 1.5
        V[:, 2] += .08 * R * w * np.sin(ph - 4 * w + np.arctan2(V[:, 1], V[:, 0]))
        V[:, 2] += .03 * R * np.sin(ph)
        V[:, 1] *= 1 + .03 * np.sin(ph - 1) * (V[:, 2] > 0)
        return V
    return parts, anim


def crab(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    w, l = S["w"], S["l"]

    def shell(t, th):
        a = t * pi
        r = np.sin(a)
        rr = 1 + .12 * A * np.cos(th * (5 + st))
        return np.stack([w * r * np.cos(th) * rr, l * r * np.sin(th) * (1 + .1 * st * (np.sin(th) > 0)) - .02, .1 * np.cos(a) * (1 - .0) + .02 * np.sin(th * 3) * A], -1)
    parts = [loft(shell, 18, 28)]
    for sx in (-1, 1):
        parts += eye_pair(0, 0, 0, 0.001)[:0]
        sx_ = sx * .09
        parts.append(tube(N([[sx_, l * .85, .08], [sx_ * 1.3, l * .95, .08 + S["stalk"]]]), .012, 5, paint="accent"))
        parts.append(sphere((sx_ * 1.3, l * .95, .08 + S["stalk"] + .01), .022, 6, cat="eye"))
        for k in range(4):  # legs
            y0 = l * (.35 - k * .3)
            x0 = sx * w * .8
            lg = S["leg"] * (.8 + .15 * (k % 2))
            p = smooth_curve(N([[x0, y0, .03], [sx * (w + lg * .25), y0 + .02 - .05 * k * .5, .12 + .03 * k], [sx * (w + lg * .6), y0 - .05 * (k - 1.5), .05], [sx * (w + lg * .8), y0 - .1 * (k - 1.5), -.1]]), 14)
            parts.append(tube(p, np.linspace(.03, .008, 14), 5, paint="body"))
        # claws
        cs = S["claw"]
        arm = smooth_curve(N([[sx * w * .6, l * .6, .03], [sx * (w * .95), l * .85, .06], [sx * (w * .6 + cs * .5), l + cs * .5, .04]]), 12)
        parts.append(tube(arm, np.linspace(.035, .03, 12), 6, paint="body"))
        tip = arm[-1]
        parts.append(sphere(tip + [0, cs * .3, 0], 1, 8, sc=(cs * .32, cs * .5, cs * .22), paint="accent"))
        parts.append(cone(tip + [sx * -cs * .12, cs * .62, 0], [0, 1, 0], cs * .45, cs * .1, 5, paint="accent"))
        parts.append(cone(tip + [sx * cs * .12, cs * .62, 0], [sx * -.2, 1, 0], cs * .4, cs * .09, 5, paint="accent"))
    for k in range(sp["spikes"]):
        a = pi * .2 + (pi * .6) * k / max(1, sp["spikes"] - 1) if sp["spikes"] > 1 else pi / 2
        for sx in (-1, 1):
            parts.append(cone([sx * w * math.cos(a) * .95, l * math.sin(a) * .95, .05], [sx * math.cos(a), math.sin(a), .5], .08 + .05 * A, .016, 4, paint="accent"))
    for _ in range(sp["glow"]["count"]):
        t, th = rng.uniform(.15, .45), rng.uniform(0, TAU)
        parts.append(sphere(shell(np.array(t), np.array(th)) * [1, 1, 1] + [0, 0, .005], .014, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        R = (hi[0] - lo[0]) / 2
        out = np.clip((np.abs(V[:, 0]) - w * .7) / (R - w * .7 + 1e-6), 0, 1)
        V[:, 2] += .05 * R * out * np.sin(ph * 1 + V[:, 1] * 9)
        V[:, 1] += .04 * R * out * np.sin(ph + V[:, 1] * 7 + 1)
        V[:, 2] += .01 * np.sin(ph)
        return V
    return parts, anim


def shrimp(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    L = S["len"]
    n = 60
    s = np.linspace(0, 1, n)          # 0 head .. 1 tail
    cu = S["curl"]
    path = np.stack([0 * s, L * (.5 - s) * (1 - .25 * cu * s), cu * .5 * L * (s * (1 - s)) * 1.2 - .1 * s], 1)
    r = S["h"] / 2 * (1.1 - .75 * s ** .8) * (1 + .1 * np.sin(s * TAU * 6 + 1.0)) * (1 + .35 * np.exp(-s * s * 60))
    r = np.where(s < .02, r * .4, r)
    parts = [tube(path, r, 10, ry=1.15)]
    hd = path[0]
    parts.append(cone(hd + [0, .0, .01], [0, 1, .15], S["rostrum"] * L * .5 + .05, S["h"] * .22, 5, paint="accent"))
    parts += eye_pair(S["h"] * .3, hd[1] + .03, hd[2] + S["h"] * .3, .03)
    tl = path[-1]
    for k, a in enumerate((-.7, -.35, 0, .35, .7)):  # tail fan
        def f(u, v, a=a):
            return np.stack([v * S["tail"] * L * math.sin(a) * .8 + (u - .5) * .04, tl[1] - v * S["tail"] * L * math.cos(a) * .9, tl[2] - .0 * v + .005], -1)
        parts.append(sheet(f, 4, 4, paint="accent"))
    for sx in (-1, 1):  # antennae
        an = smooth_curve(N([[sx * .03, hd[1] + .04, hd[2] + .04], [sx * .12, hd[1] + .25 * S["antenna"] * L * .5, hd[2] + .1], [sx * .35, hd[1] + .5 * S["antenna"] * L * .5, hd[2] - .02 + .1 * sx], [sx * .6, hd[1] + .45 * S["antenna"] * L * .5, hd[2] - .1]]), 16)
        parts.append(tube(an, np.linspace(.01, .003, 16), 4, paint="accent"))
    for i in range(0, 10, 2):  # legs
        j = 6 + i * 2
        for sx in (-1, 1):
            p = path[j] + [0, 0, -r[j] * .6]
            parts.append(tube(N([p, p + [sx * .06, -.02, -.07], p + [sx * .05, -.06, -.17]]), .007, 4, paint="accent"))
    for k in range(sp["spikes"]):
        j = 5 + k * 4
        if j < n - 4:
            parts.append(cone(path[min(j, n - 1)] + [0, 0, r[j]], [0, .6, 1], .05 + .04 * A, .012, 4, paint="accent"))
    for k in range(0, n - 6, max(3, 50 // sp["glow"]["count"])):
        parts.append(sphere(path[k + 3] + [r[k + 3] * .85, 0, -r[k + 3] * .1], .011, 4, cat="glow"))
        parts.append(sphere(path[k + 3] + [-r[k + 3] * .85, 0, -r[k + 3] * .1], .011, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        L_ = hi[1] - lo[1]
        u = np.clip((hi[1] - V[:, 1]) / L_, 0, 1)
        V[:, 2] += .1 * L_ * u ** 2.2 * np.sin(ph)
        V[:, 0] += .04 * L_ * u ** 2 * np.sin(ph - 1.5)
        a = np.clip((V[:, 1] - hi[1] + .3 * L_) / (.3 * L_), 0, 1)
        V[:, 0] += .03 * L_ * a * np.sin(ph * 1 + V[:, 0] * 12)
        return V
    return parts, anim


def nautilus(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    coil = S["coil"]
    n = 70
    s = np.linspace(0, 1, n)
    phi = TAU * coil * s + .6
    k = .17
    rr = S["shell"] * .12 * np.exp(k * phi * 1.2)
    rr = rr / rr[-1] * S["shell"]
    cen = np.stack([0 * s, rr * np.cos(phi), rr * np.sin(phi)], 1)
    rad = rr * (.5 + S["flare"] * .3)
    rad = np.maximum(rad, .01)
    shell = tube(cen, rad, 16, ry=1.0)
    # banding
    th = np.tile(np.linspace(0, TAU, 16, endpoint=False), n)
    ss_ = np.repeat(s, 16)
    band = ss(.4, .7, np.sin(th * 3 + ss_ * 20 * (1 + st)) + .0)
    base, accent = lin(hex2rgb(sp["palette"]["base"])), lin(hex2rgb(sp["palette"]["accent"]))
    belly = lin(hex2rgb(sp["palette"]["belly"]))
    shell.col = mix(mix(accent, base, .4), belly, band * ss(.1, .9, ss_) * .6 + (1 - band) * .0) * (1 - .0)
    shell.col = mix(base, accent, ss(.5, .75, np.sin(ss_ * pi * 14 * (.6 + .2 * st) + np.sin(th) * .5)))
    parts = [shell]
    ap = cen[-1]
    d = N([0, math.cos(phi[-1] + pi / 2), math.sin(phi[-1] + pi / 2)])
    d = N([0, 1.0, -.25]) * 1
    hood = ap + [0, rad[-1] * .6, -rad[-1] * .3]
    parts.append(sphere(hood, 1, 10, sc=(rad[-1] * .7, rad[-1] * .75, rad[-1] * .6), paint="accent"))
    parts += eye_pair(rad[-1] * .55, hood[1] + rad[-1] * .4, hood[2] + .02, .025)
    nT = int(S["tent"])
    for k in range(nT):
        a = TAU * k / nT
        s2 = np.linspace(0, 1, 10)
        base_ = hood + [rad[-1] * .5 * math.cos(a), rad[-1] * .5, rad[-1] * .4 * math.sin(a) - .02]
        ln = S["tlen"] * (.7 + .3 * ((k * 5) % 3) / 2)
        p = np.stack([base_[0] * (1 + s2 * .6), base_[1] + s2 * ln, base_[2] * (1 + s2 * .5) - .1 * s2 * s2], 1)
        parts.append(tube(p, .014 * (1 - s2) + .003, 4, paint="accent"))
    for k in range(sp["spikes"]):
        j = 20 + k * 5
        if j < n:
            parts.append(cone(cen[j] + [0, 0, 0] + (cen[j] - [0, 0, 0]) / (np.linalg.norm(cen[j]) + 1e-6) * rad[j] * .9, [0, cen[j][1], cen[j][2]], .06 + .04 * A, .016, 4, paint="accent"))
    for _ in range(sp["glow"]["count"]):
        j = rng.randrange(8, n)
        a = rng.uniform(0, TAU)
        pt = cen[j] + [rad[j] * math.cos(a) * 0, 0, 0]
        pt = cen[j] + N([rad[j] * math.cos(a), 0, 0]) * 1.0
        pt[0] = rad[j] * math.cos(a) * 1.0
        parts.append(sphere(pt + [0, 0, 0], .013, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        a = np.clip((V[:, 1] - lo[1]) / (hi[1] - lo[1]) - .55, 0, 1)
        V[:, 0] += .05 * (hi[1] - lo[1]) * a * np.sin(ph - 8 * a + V[:, 0] * 9)
        V[:, 2] += .015 * np.sin(ph) + .02 * (hi[1] - lo[1]) * a * np.sin(ph * 1 - 6 * a)
        return V
    return parts, anim


def seahorse(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    sc = S["body"]
    cu = S["curl"]
    ctrl = N([[0, .62 * sc + S["snout"] * .5, .72 * sc], [0, .3 * sc, .64 * sc], [0, .1 * sc, .48 * sc], [0, .05, .2 * sc], [0, -.03, -.05 * sc],
              [0, -.12, -.3 * sc], [0, -.28 * cu, -.5 * sc], [0, -.28 * cu - .12, -.7 * sc], [0, -.1 * cu, -.8 * sc - .05], [0, .02 * cu, -.66 * sc]])
    rads = N([.025, .07, .075, S["belly"] + .04, S["belly"], .07, .05, .035, .022, .012])
    n = 90
    c = smooth_curve(ctrl, n)
    rr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rads)), rads)
    # snout slimmer
    parts = [tube(c, rr, 9, ry=.9)]
    h = c[8]
    parts += eye_pair(.06, c[10][1] + .02, c[10][2] + .02, .02)
    for k in range(2 + st):  # crest
        j = 14 + k * 3
        parts.append(cone(c[j] + [0, 0, .05], [0, -.3, 1], .06 + .06 * S["crest"] * 3 + .03 * A, .014, 4, paint="accent"))
    def fn(u, v):
        i = np.clip((u * 30 + 28).astype(int), 0, n - 1)
        p = c[i]
        return np.stack([0 * u, p[..., 1] - rr[i] * .9 - v * S["fin"] * .8, p[..., 2] + .03 * np.sin(v * 3)], -1)
    parts.append(sheet(fn, 20, 4, paint="accent"))
    for sx in (-1, 1):
        p0 = c[24] + [sx * .06, -.04, .03]
        parts.append(sheet(lambda u, v, sx=sx, p0=p0: np.stack([p0[0] + sx * v * .1, p0[1] - v * .05 + (u - .5) * .07, p0[2] + (u - .5) * .07], -1), 4, 3, paint="accent"))
    for k in range(sp["spikes"] + 3):
        j = 20 + k * 5
        if j < n - 8:
            parts.append(cone(c[j] + [0, -rr[j] * .8, 0], [0, -1, .3], .04 + .03 * A, .012, 4, paint="accent"))
    for k in range(0, 60, max(3, 70 // sp["glow"]["count"])):
        j = 14 + k
        if j < n:
            for sx in (-1, 1):
                parts.append(sphere(c[j] + [sx * rr[j] * .9, 0, 0], .011, 4, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        t = np.clip((lo[2] + (hi[2] - lo[2]) * .35 - V[:, 2]) / ((hi[2] - lo[2]) * .6), 0, 1)
        V[:, 1] += .07 * (hi[2] - lo[2]) * t * np.sin(ph - 3 * t)
        V[:, 1] += .02 * np.sin(ph)
        V[:, 2] += .02 * np.sin(ph * 1)
        return V
    return parts, anim


def urchin(sp, rng):
    S, st, A = sp["shape"], sp["style"], sp["armor"]
    R = S["r"]
    parts = [sphere((0, 0, 0), 1, 14, sc=(R, R, R * S["flat"]))]
    n = int(S["n"]) + sp["variant"] * 4
    g = pi * (3 - math.sqrt(5))
    for i in range(n):
        z = 1 - 2 * (i + .5) / n
        rad = math.sqrt(1 - z * z)
        d = N([rad * math.cos(g * i), rad * math.sin(g * i), z])
        if d[2] < -.45:
            continue
        j = ((i * 2654435761 + sp["seed"]) % 1000) / 1000
        ln = S["spine"] * (.55 + .6 * j) * (1.4 if (st == 1 and i % 5 == 0) else 1) * (.7 if st == 2 and i % 2 else 1)
        base = d * N([R, R, R * S["flat"]]) * .95
        if st == 3:
            ln *= .6
        parts.append(cone(base, d, ln, S["thick"] * (1.4 if st == 1 and i % 5 == 0 else 1), 4, paint="accent" if (i % 3 == 0) else "body"))
        if i % max(3, 14 - sp["variant"]) == 0:
            parts.append(sphere(base + d * ln, .014 + .003 * A, 4, cat="glow"))
    parts += eye_pair(0, 0, 0, .0001)[:0]
    for _ in range(max(0, sp["glow"]["count"] // 3)):
        a, b2 = rng.uniform(0, TAU), rng.uniform(.1, 1.0)
        parts.append(sphere(N([math.sin(b2) * math.cos(a), math.sin(b2) * math.sin(a), math.cos(b2)]) * N([R, R, R * S["flat"]]) * 1.0, .018, 5, cat="glow"))

    def anim(V, ph, lo, hi):
        V = V.copy()
        r = np.linalg.norm(V, axis=1)
        w = np.clip(r / (hi[0]), 0, 1.4) ** 2
        V *= (1 + .04 * np.sin(ph + V[:, 0] * 6 + V[:, 1] * 5) * w)[:, None]
        V[:, 2] += .02 * np.sin(ph)
        return V
    return parts, anim


# ----------------------------------------------------------------- diver
def diver(sp, rng):
    """sp: palette base/accent/glow. Walks facing +Y."""
    pal = sp["palette"]
    suit, accent = pal["base"], pal["accent"]
    parts = []
    # torso
    torso = lambda t, th: np.stack([(.17 - .025 * t) * np.cos(th) * (1 + .08 * np.sin(t * pi)), .11 * np.sin(th) * np.sin(max(1e-3, 1) * 1.0), .55 + .45 * t + 0 * th], -1)
    parts.append(loft(lambda t, th: np.stack([(.19 * np.sin(pi * (.08 + .84 * t)) ** .35 * (1 - .15 * t)) * np.cos(th), .12 * np.sin(pi * (.08 + .84 * t)) ** .35 * np.sin(th), .55 + .42 * t], -1), 12, 12, paint="flat"))
    parts.append(sphere((0, 0, 1.08), 1, 8, sc=(.2, .12, .06), paint="flat"))   # shoulders
    parts.append(sphere((0, 0, 1.2), .105, 9, paint="flat"))                       # hood / head
    parts.append(sphere((0, .045, 1.215), 1, 9, sc=(.088, .06, .068), cat="eye"))   # mask glass
    parts.append(sphere((0, .062, 1.225), 1, 7, sc=(.07, .04, .045), cat="glow"))  # faint cyan reflection
    parts.append(sphere((0, .075, 1.285), .02, 6, cat="glow"))                     # headlamp
    parts.append(tube(N([[0, .04, 1.14], [0, .075, 1.14]]), .052, 8, paint="accent"))
    parts.append(tube(N([[0, -.15, .62], [0, -.15, 1.05]]), .075, 10, paint="accent"))     # tank
    parts.append(sphere((0, -.15, 1.08), .075, 8, paint="accent"))
    parts.append(tube(N([[0, -.15, .58], [0, -.15, .62]]), .06, 8, paint="flat"))
    for sx in (-1, 1):
        parts.append(tube(N([[sx * .21, 0, 1.03], [sx * .27, .03, .85], [sx * .26, .1, .66]]), .045, 7, paint="flat"))   # arm
        parts.append(sphere((sx * .26, .11, .64), .045, 6, paint="accent"))
        parts.append(tube(N([[sx * .09, 0, .6], [sx * .1, 0, .3], [sx * .1, 0, .08]]), [.075, .06, .05], 8, paint="flat"))  # leg
        parts.append(sheet(lambda u, v, sx=sx: np.stack([sx * (.1 + (u - .5) * .14), .0 + v * .3, .03 + 0 * u], -1), 4, 4, paint="accent"))   # fin
        parts.append(sheet(lambda u, v, sx=sx: np.stack([sx * (.1 + (u - .5) * .1), .0 - v * .04, .03 + 0 * u], -1), 2, 2, paint="accent"))
    parts.append(tube(N([[-.12, .0, .62], [.12, .0, .62]]), .02, 6, paint="accent"))  # belt

    def anim(V, ph, lo, hi):
        V = V.copy()
        sgn = np.sign(V[:, 0] + 1e-6)
        leg = np.clip((.62 - V[:, 2]) / .6, 0, 1)
        V[:, 1] += .11 * np.sin(ph) * sgn * leg
        V[:, 2] += .05 * np.clip(np.sin(ph) * sgn, 0, 1) * leg ** 1.5 * (V[:, 2] < .45)
        arm = (np.abs(V[:, 0]) > .17) * np.clip((1.05 - V[:, 2]) / .4, 0, 1)
        V[:, 1] -= .08 * np.sin(ph) * sgn * arm
        V[:, 2] += .02 * np.abs(np.sin(ph))
        return V
    return parts, anim


BUILDERS = dict(fish=fish, angler=angler, eel=eel, ray=ray, jelly=jelly, squid=squid, octopus=octopus, crab=crab,
                shrimp=shrimp, nautilus=nautilus, seahorse=seahorse, urchin=urchin, shark=shark, whale=whale)
