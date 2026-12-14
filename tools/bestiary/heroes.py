"""10 hand-crafted hero creatures. Each builder(rng) -> dict(parts, anim(V,ph,T), lights, size, yaw, tilt, st)."""
import math
import random
import numpy as np
from geo import ss, mix, TAU
from hero_lib import *

pi = math.pi
A = np.array
rnd = random.Random(7)


def interp(keys, vals, s):
    return np.interp(s, keys, vals)


def wave(V, ph, y0, y1, amp, k=5.0, power=1.4, axis=0):
    sn = np.clip((V[:, 1] - y0) / (y1 - y0), 0, 1)
    V[:, axis] += amp * (1 - sn) ** power * np.sin(ph - k * (1 - sn))
    return V


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def leaf_fn(base, d, side, ln, wd, droop=.0, curl=0.0):
    base, d, side = A(base, float), unit(d), unit(side)

    def f(u, v):
        w = (v * 2 - 1)
        u_ = u[..., None]
        sh = (np.sin(pi * np.clip(u, 0, 1) ** .8) * (1 - .25 * u))[..., None]
        return base + d * ln * u_ + side * wd * w[..., None] * sh + A([0, 0, -1.0]) * droop * ln * (u ** 2)[..., None] + side * curl * ln * (u ** 2)[..., None]
    return f


def mirror_th(th):
    return pi - th


# =========================================================== 1 lanternfish
def lanternfish():
    n = 110
    s = np.linspace(0, 1, n)
    path = np.stack([0 * s, (s - .5), 0.015 * np.sin(s * 5)], 1)
    prof = np.sin(pi * np.clip(s, 0, 1) ** .8) ** .55
    ped = .28 + .72 * ss(0, .42, s)
    rz = .13 * prof * ped
    rx = .078 * prof * ped
    sp = Spine(path, rx, rz)

    def colf(x, th):
        t = (np.sin(th) + 1) / 2
        back, flank, belly = A([.05, .09, .14]), A([.46, .55, .62]), A([.72, .78, .8])
        c = mix(belly, flank, ss(.05, .38, t))
        c = mix(c, back, ss(.55, .88, t))
        return c * (1 + .06 * np.sin(x * 150 + th * 9))[..., None]
    parts = [sp.part("skin", 30, colf)]
    parts[0].tag = 0
    # eyes
    for sg in (1, -1):
        th = .55 if sg > 0 else pi - .55
        c = sp.pt(.87, th, .8)
        parts += eye(c, .046, sp.out(.87, th), (.25, .75, .8), .38)
    # mouth slit, teeth, gill cover
    for th in (-.12, pi + .12):
        xs = np.linspace(.985, .8, 14)
        parts.append(tube_t(sp.pt(xs, np.full(14, th), 1.01), .0045, "skin", 4, (.02, .02, .025)))
        for x in np.linspace(.96, .84, 9):
            parts.append(spike(sp.pt(x, th, 1.0), sp.out(x, th) * .3 + A([0, 0, 1.0]) * .0, .014, .0035, "tooth", (.85, .85, .8)))
    for sg in (0, pi):
        th = np.linspace(-.6, 1.6, 18) if sg == 0 else pi - np.linspace(-.6, 1.6, 18)
        parts.append(tube_t(sp.pt(np.full(18, .77), th, 1.03), .006, "skin", 5, (.7, .78, .8)))
    # photophores
    gc = (.35, 1.0, .85)
    for th in (-1.1, pi + 1.1):
        for x in np.linspace(.3, .86, 11):
            parts += glow_dot(sp.pt(x, th, 1.0), .0105, gc, 0, 2, 2.4)
    for th in (-.55, pi + .55):
        for x in np.linspace(.35, .78, 6):
            parts += glow_dot(sp.pt(x, th, 1.0), .008, gc, 0, 1, 2.2)
    for x, th in ((.89, -.9), (.9, -.5), (.84, -1.3)):
        for t2 in (th, pi - th):
            parts += glow_dot(sp.pt(x, t2, 1.0), .012, (.5, 1, 1), 0, 2)
    parts += glow_dot(sp.pt(.1, pi / 2, 1.0), .022, (.6, .35, 1.0), 0, 2, 2.4)
    parts += glow_dot(sp.pt(.1, -pi / 2, 1.0), .018, (.6, .35, 1.0), 0, 2, 2.4)
    # fins
    memc = (.22, .3, .36)
    rayc = (.35, .42, .46)

    def on(x0, x1, th, h, sweep, up):
        def f(u, v):
            x = x0 + (x1 - x0) * u
            b = sp.pt(x, np.full_like(u, th), 1.0)
            hh = h * np.sin(pi * np.clip(u, 0, 1) ** .75) ** .8 * (1 - .15 * u) if False else h * (1 - u * .6) * np.minimum(u * 4 + .2, 1)
            return b + A([0, 0, up]) * (v * hh)[..., None] + A([0, -1, 0]) * (v * sweep * hh)[..., None]
        return f
    parts += fin(on(.42, .62, pi / 2, .13, .8, 1), 12, 4, memc, rays=7, ray_col=rayc)
    parts += fin(on(.13, .2, pi / 2, .04, .6, 1), 5, 3, memc)                      # adipose
    parts += fin(on(.2, .42, -pi / 2, .075, .8, -1), 12, 4, memc, rays=6, ray_col=rayc)  # anal
    parts += fin(on(.45, .55, -pi / 2, .07, .6, -1), 5, 3, memc, rays=3, ray_col=rayc)   # pelvic

    for sg in (1, -1):
        def pect(u, v, sg=sg):
            r0 = sp.pt(.72, -.35 if sg > 0 else pi + .35, 1.0)
            return r0 + A([sg * .17 * 1, -.0, -.05]) * v[..., None] + A([0, -1, 0]) * ((.045 + .05 * v) * (u - .5) * 2 * 1.0 - .05 * v)[..., None]
        parts += fin(pect, 6, 4, memc, rays=5, ray_col=rayc, t=3)

    def caudal(u, v):
        a = 2 * u - 1
        y0 = path[3, 1]
        return np.stack([0 * u, y0 - v * (.2 + .12 * np.abs(a)) - .0, a * (.03 + v * .2)], -1)
    parts += fin(caudal, 12, 5, memc, rays=9, ray_col=rayc)

    def anim(V, ph, T):
        V = V.copy()
        wave(V, ph, -.62, .5, .08, 5.0, 1.3, 0)
        m = T == 3
        V[m, 0] += np.sign(V[m, 0]) * .018 * np.sin(ph * 2)
        V[:, 2] += .012 * np.sin(ph)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.55, yaw=-125, tilt=72,
                st=dict(sheen=.6, metal=.35, rough=.28, bump=.12, bump_scale=140, sss=.15, mem_op=.55))


# ======================================================= 2 leafy seadragon
def seadragon():
    n = 140
    s = np.linspace(0, 1, n)
    z = .07 * np.sin(s * pi * 2.2 + .4) + .16 * np.clip(1 - s / .14, 0, 1) ** 2 - .03 * ss(.85, 1, s)
    path = np.stack([.035 * np.sin(s * pi * 3), (s - .5) * 1.2, z], 1)
    r = interp([0, .1, .3, .5, .62, .75, .84, .9, .97, 1.0], [.004, .012, .028, .05, .058, .046, .03, .022, .011, .004], s)
    sp = Spine(path, r * .95, r * 1.1)

    def colf(x, th):
        t = (np.sin(th) + 1) / 2
        band = ss(.3, .7, np.sin(x * 44 + 1.0))
        base = mix(A([.34, .27, .08]), A([.52, .34, .09]), band[..., None] if False else band)
        c = mix(base, A([.18, .15, .07]), ss(.6, 1, t) * .7)
        c = mix(c, A([.55, .45, .2]), ss(.45, 0, t) * .6)
        return c
    mod = lambda x, th: 1 + .07 * np.sin(x * 70) * ss(.1, .3, x) + .05 * np.cos(th * 2) * ss(.2, .6, x)
    parts = [sp.part("skin", 22, colf, mod=mod)]
    # bony ridges/spines
    for x in np.linspace(.2, .85, 22):
        for th in (pi / 2,):
            parts.append(spike(sp.pt(x, th, 1.0), A([0, -.4, 1.0]), .022 + .015 * rnd.random(), .006, "skin", (.5, .36, .12)))
    # eyes + snout mouth
    for sg in (1, -1):
        th = .5 if sg > 0 else pi - .5
        parts += eye(sp.pt(.915, th, .9), .019, sp.out(.915, th), (.9, .6, .15), .4)
    parts.append(ball(sp.ctr(1.0) + A([0, .006, 0]), .007, "skin", 5, col=(.5, .35, .12)))
    # leaves
    lights = []
    k = 0
    xs = np.linspace(.13, .9, 24)
    for i, x in enumerate(xs):
        for th0, cnt in ((pi / 2 + (.5 if i % 2 else -.5), 1), (-pi / 2 + (.55 if i % 2 else -.55), 1), ((0.0 if i % 2 else pi), 1 if .25 < x < .8 else 0)):
            if not cnt:
                continue
            base = sp.pt(x, th0, 1.0)
            o = sp.out(x, th0)
            d = unit(o * .8 + A([0, -.55, 0]) + A([rnd.uniform(-.2, .2), 0, rnd.uniform(-.1, .2)]))
            ref = unit(A([rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)]))
            side = np.cross(d, ref)
            ln = (.11 + .16 * rnd.random()) * (1 - .5 * abs(x - .5)) * (1.25 if th0 < 0 else 1)
            f = leaf_fn(base, d, side, ln, ln * .38, droop=.25 if o[2] < 0 else .0, curl=.05)
            u_, v_ = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 5), indexing="ij")

            def colr(V, base=base, ln=ln, d=d):
                u = np.clip(((V - base) @ d) / ln, 0, 1)[:, None]
                return mix(A([.33, .27, .08]) + 0 * V, A([.46, .52, .15]) + 0 * V, u[:, 0]) * (1 - .0) + 0 * V
            p = fin(f, 9, 5, colr, "mem", 0, t=10 + k)
            parts += p
            parts.append(tube_t(f(np.linspace(0, 1, 9), np.full(9, .5)), np.linspace(.0045, .0015, 9), "skin", 4, (.5, .4, .12), 10 + k))
            for sgn in (-.45, .45):
                parts.append(tube_t(f(np.linspace(.1, .8, 7), np.full(7, .5 + sgn * (1 - np.linspace(.1, .8, 7)))), .0012, "skin", 3, (.55, .45, .15), 10 + k))
            parts.append(tube_t(np.stack([base, f(np.array([0.0]), np.array([.5]))[0]]), .004, "skin", 4, (.4, .32, .1), 10 + k))
            k += 1
    # dorsal fin (fast flutter) + pectorals
    def dfin(u, v):
        x = .52 + .17 * u
        return sp.pt(x, np.full_like(u, pi / 2), 1.0) + A([0, -.015, .06]) * v[..., None] * (np.sin(pi * u) ** .6)[..., None]
    parts += fin(dfin, 14, 3, (.55, .5, .35), "mem", 8, (.5, .4, .2), t=2)
    for sg in (1, -1):
        def pf(u, v, sg=sg):
            b = sp.pt(.78, 0.0 if sg > 0 else pi, 1.0)
            return b + A([sg * .05, -.02, .02]) * v[..., None] + A([0, -.02, .0]) * (u - .5)[..., None] * 2
        parts += fin(pf, 5, 4, (.55, .5, .35), "mem", 4, (.5, .4, .2), t=2)

    px, pz = path[:, 0], path[:, 2]
    ys = path[:, 1]

    def anim(V, ph, T):
        V = V.copy()
        sn = np.clip((V[:, 1] + .6) / 1.2, 0, 1)
        d = np.hypot(V[:, 0] - np.interp(V[:, 1], ys, px), V[:, 2] - np.interp(V[:, 1], ys, pz))
        w = np.clip((d - .02) / .1, 0, 1)
        leaf = T >= 10
        V[leaf, 2] += (.02 * w * np.sin(ph * 1 + T * 1.7 + V[:, 1] * 6))[leaf]
        V[leaf, 0] += (.015 * w * np.sin(ph * 1 + T * 2.3))[leaf]
        V[:, 0] += .03 * np.sin(ph - 4.5 * sn) * (1 - .4 * sn)
        V[:, 2] += .015 * np.sin(ph - 3 * sn)
        m = T == 2
        V[m, 0] += .01 * np.sin(ph * 4 + V[m, 1] * 40)
        return V
    return dict(parts=parts, anim=anim, lights=lights, size=1.6, yaw=-100, tilt=76,
                st=dict(sss=.4, bump=.3, bump_scale=90, rough=.45, sss_scale=.03, mem_op=.45, mem_emit=.14))


# ============================================================ 3 spider crab
def spidercrab():
    parts = []
    base = A([.42, .17, .1])

    def shell(t, th):
        a = t * pi
        r = np.sin(a)
        w = .2 * (1 - .25 * np.cos(th - pi / 2 * 0) ** 0) * (1 + .18 * np.sin(th) * -1 * 0)
        x = .2 * r * np.cos(th) * (1 + .15 * np.sin(th))
        y = .26 * r * np.sin(th) - (.04 if True else 0) + .06 * np.sin(th) ** 3 * r
        zz = .13 * np.cos(a) * (.75 + .25 * r) + .02 * np.sin(th * 7) * r * .3
        return np.stack([x, y, zz], -1)
    c = loft(shell, 28, 44, cat="skin")
    setcol(c, lambda V: mix(A([.3, .11, .07]) + 0 * V, A([.5, .25, .15]) + 0 * V, np.clip((V[:, 2] + .13) / .26, 0, 1)) * (.9 + .2 * np.random.RandomState(1).rand(len(V), 1)))
    parts.append(c)
    # tubercles
    rs = np.random.RandomState(3)
    for _ in range(70):
        t, th = rs.uniform(.05, .45), rs.uniform(0, TAU)
        p = shell(np.array(t), np.array(th))
        nrm = unit(A([p[0] / .2, p[1] / .26, p[2] / .13]))
        parts.append(spike(p - nrm * .004, nrm, .02 + .02 * rs.rand(), .008 + .005 * rs.rand(), "skin", (.55, .3, .2)))
    # rostrum horns + eyes
    for sg in (-1, 1):
        parts.append(curved_spike(A([sg * .03, .24, .06]), A([sg * .15, 1, .25]), .15, .02, A([0, 0, .15]), "skin", (.6, .35, .22)))
        parts += eye(A([sg * .07, .2, .1]), .016, A([sg * .5, 1, .7]), (.8, .6, .2), .45)
        parts.append(tube_t(A([[sg * .07, .19, .08], [sg * .07, .2, .1]]), .01, "skin", 5, (.5, .25, .15)))
    # legs
    leg_t = []
    angs = [(38, 1.0), (72, 1.25), (108, 1.3), (140, 1.1)]
    for k, (a_deg, lf) in enumerate(angs):
        for sg in (-1, 1):
            a = math.radians(a_deg)
            dirv = A([sg * math.sin(a), math.cos(a), 0])
            att = A([sg * .17 * math.sin(a), .2 * math.cos(a) * .9 - .03, .0])
            L = .78 * lf
            ctrl = [att, att + dirv * .1 + A([0, 0, .12]), att + dirv * .3 * lf + A([0, 0, .25]), att + dirv * L * .62 + A([0, 0, .12]), att + dirv * L * .85 + A([0, 0, -.1]), att + dirv * L * 1.0 + A([0, -.0, -.28])]
            path = smooth_curve(A(ctrl), 40)
            sr = np.linspace(.03, .007, 40) * (1 + .5 * np.exp(-((np.linspace(0, 1, 40) - .3) ** 2) * 40))
            tg = 1 + k * 2 + (0 if sg > 0 else 1)

            def lc(V, path=path):
                u = np.clip(((V[:, 2] - .0) / .3), 0, 1)
                ring = ss(.55, .75, np.sin(np.linalg.norm(V - path[0], axis=1) * 30))
                return mix(A([.38, .15, .09]) + 0 * V, A([.62, .38, .25]) + 0 * V, ring) 
            parts.append(setcol(tube_t(path, sr, "skin", 8, None, tg), lc))
            for j in (13, 24):
                parts.append(ball(path[j], sr[j] * 1.5, "skin", 7, col=(.55, .3, .2), t=tg))
            for j in (6, 9, 12, 16, 19):
                parts.append(spike(path[j] + A([0, 0, sr[j] * .8]), A([0, 0, 1]) + dirv * .3, .025, .006, "skin", (.6, .4, .28), tg))
    # chelipeds
    for sg in (-1, 1):
        att = A([sg * .15, .2, .0])
        ctrl = [att, att + A([sg * .1, .12, .1]), att + A([sg * .3, .3, .16]), att + A([sg * .42, .5, .1])]
        path = smooth_curve(A(ctrl), 26)
        tg = 9 if sg > 0 else 10
        parts.append(setcol(tube_t(path, np.linspace(.035, .03, 26), "skin", 9, None, tg), (.48, .22, .13)))
        tip = path[-1]
        d = unit(path[-1] - path[-4])
        parts.append(ball(tip + d * .06, .055, "skin", 9, sc=(.7, 1.3, .7), col=(.52, .26, .17), t=tg))
        for sx in (-1, 1):
            parts.append(curved_spike(tip + d * .1 + A([sx * .02, 0, 0]), d, .17, .028, A([-sx * .06, .0, 0]), "skin", (.6, .34, .22), tg))
            for q in range(5):
                parts.append(spike(tip + d * (.12 + .02 * q) + A([sx * .0, 0, 0]) + A([-sx * .01, 0, 0]), A([-sx * 1, 0, 0]) * .8 + d * .2, .012, .004, "tooth", (.85, .8, .72), tg))
    # photophore speckles (faint)
    for _ in range(14):
        t, th = rs.uniform(.1, .4), rs.uniform(0, TAU)
        parts += glow_dot(shell(np.array(t), np.array(th)) * 1.0, .007, (.3, .7, .9), 0, 1)

    def anim(V, ph, T):
        V = V.copy()
        r = np.hypot(V[:, 0], V[:, 1] - 0)
        for tg in range(1, 9):
            m = T == tg
            if not m.any():
                continue
            k = (tg - 1) // 2
            phs = ph + (k * 1.6 + (tg % 2) * pi)
            w = np.clip((r[m] - .18) / .5, 0, 1)
            V[m, 2] += .08 * w * np.clip(np.sin(phs), -.2, 1)
            V[m, 1] += .06 * w * np.sin(phs - 1.0)
        for tg, sg in ((9, 1), (10, -1)):
            m = T == tg
            w = np.clip((r[m] - .2) / .4, 0, 1)
            V[m, 0] += sg * .03 * w * np.sin(ph * 1 + tg)
            V[m, 1] += .04 * w * np.sin(ph + tg * 1.3)
        V[:, 2] += .012 * np.sin(ph * 2)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.7, yaw=-130, tilt=62,
                st=dict(sss=.2, bump=.55, bump_scale=60, rough=.4, coat=.25))


# ================================================================ 4 shrimp
def shrimp():
    n = 130
    s = np.linspace(0, 1, n)           # head -> tail
    cu = .3
    path = np.stack([0 * s, .55 - 1.0 * s * (1 - .1 * s), .22 * np.sin(pi * np.clip(s * 1.05, 0, 1)) ** 1.2 - .12 * s ** 2], 1)
    seg = np.where(s > .38, (s * 12) % 1.0, 0)
    plate = 1 + .16 * np.sin(pi * np.clip(seg * 1.0, 0, 1)) ** .5 * (s > .38)
    r = interp([0, .03, .12, .3, .4, .55, .8, .95, 1], [.004, .045, .08, .085, .07, .055, .035, .02, .008], s) * plate
    sp = Spine(path, r * .9, r * 1.12, flipN=True)

    def colf(x, th):
        t = (np.sin(th) + 1) / 2
        return mix(A([.45, .2, .17]), A([.68, .22, .12]), ss(.2, .9, t)) * (1 + .15 * np.sin(x * 12 * 2 * pi * 1.0)[..., None]) if False else mix(A([.45, .2, .17]), A([.7, .22, .12]), ss(.2, .9, t))
    parts = [sp.part("skin", 26, colf)]
    nrm_up = A([0, 0, 1.0])
    # rostrum
    hp = sp.ctr(0.0)
    parts.append(curved_spike(hp + A([0, .0, .05]), A([0, 1, .25]), .28, .022, A([0, 0, .1]), "skin", (.65, .25, .15)))
    for k in range(6):
        parts.append(spike(hp + A([0, .03 + .04 * k, .08 + .02 * k]), A([0, .3, 1.0]), .02, .005, "skin", (.7, .3, .2)))
    # eyes (large, stalked)
    for sg in (-1, 1):
        base = sp.pt(.03, 0.0 if sg > 0 else pi, 1.0) + A([0, .01, .04])
        parts.append(tube_t(A([base, base + A([sg * .05, .05, .03])]), .014, "skin", 6, (.5, .2, .15)))
        parts += eye(base + A([sg * .06, .06, .035]), .035, A([sg * .5, 1, .3]), (.2, .9, .8), .35)
    # antennae
    for sg in (-1, 1):
        for L, w in ((1.1, .008), (.7, .006)):
            ctrl = [hp + A([sg * .03, .02, .02]), hp + A([sg * .12, .25, .12]), hp + A([sg * .35 * L, .5 * L, .1]), hp + A([sg * .6 * L, .9 * L, -.05])]
            parts.append(tube_t(smooth_curve(A(ctrl), 26), np.linspace(w, w * .3, 26), "skin", 4, (.7, .3, .2), 3))
    # legs (pereopods) and pleopods
    for k in range(5):
        x = .12 + k * .05
        for sg in (-1, 1):
            b = sp.pt(x, -.9 if sg > 0 else pi + .9, 1.0)
            parts.append(tube_t(A([b, b + A([sg * .05, .03, -.06]), b + A([sg * .08, .05, -.17])]), np.linspace(.01, .004, 3), "skin", 4, (.7, .3, .2), 4))
    for k in range(5):
        x = .42 + k * .09
        for sg in (-1, 1):
            b = sp.pt(x, -1.1 if sg > 0 else pi + 1.1, 1.0)

            def pf(u, v, b=b, sg=sg):
                return b + A([sg * .05, .0, -.05]) * v[..., None] + A([0, .05, 0]) * (u - .5)[..., None] * (np.sin(pi * v) ** .5 + .3)[..., None]
            parts += fin(pf, 5, 4, (.7, .3, .25), "mem", 0, t=5 + k)
    # tail fan
    tl = sp.ctr(1.0)
    for a in (-.9, -.45, 0, .45, .9):
        def uf(u, v, a=a):
            return tl + A([math.sin(a), -math.cos(a) * .9, .0]) * (.03 + .25 * v)[..., None] + A([math.cos(a), math.sin(a), 0]) * ((u - .5) * (.03 + .09 * v))[..., None] + A([0, 0, -.005])
        parts += fin(uf, 4, 6, (.75, .25, .2), "mem", 3, (.8, .3, .2), t=2)
    # photophores along belly
    gc = (.3, .85, 1.0)
    for x in np.linspace(.1, .9, 18):
        for th in (-pi / 2 + .5, -pi / 2 - .5):
            parts += glow_dot(sp.pt(x, th, 1.0), .0085, gc, 0, 2, 2.4)
    # glow cloud
    cl = np.random.RandomState(4)
    for i in range(34):
        d = unit(A([cl.uniform(-.7, .7), 1.0, cl.uniform(-.4, .5)]))
        pos = hp + A([0, .1, .0]) + d * cl.uniform(.12, .55)
        parts += glow_dot(pos, .008 + .01 * cl.rand(), (.3, .95, .9), 7, 2, 3.0)

    def anim(V, ph, T):
        V = V.copy()
        sn = np.clip((.55 - V[:, 1]) / 1.0, 0, 1)
        V[:, 2] += .07 * sn ** 2 * np.sin(ph) * 1.0
        V[:, 0] += .03 * sn ** 1.5 * np.sin(ph - 1.5)
        m = (T >= 5) & (T < 10)
        V[m, 1] += .035 * np.sin(ph * 1 - (T[m] - 5) * 1.1)
        V[m, 2] += .02 * np.sin(ph - (T[m] - 5) * 1.1 + 1)
        m = T == 3
        V[m, 0] += .04 * np.sin(ph - V[m, 1] * 6) * np.clip(V[m, 1] - .5, 0, 1)
        m = T == 7
        V[m, 1] += .06 * np.sin(ph + V[m, 0] * 9)
        V[m, 2] += .04 * np.sin(ph * 1 + V[m, 1] * 7)
        m = T == 2
        V[m, 0] += .02 * np.sin(ph + 1)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.6, yaw=-115, tilt=70,
                st=dict(sss=.65, sss_scale=.08, bump=.18, bump_scale=110, rough=.3, mem_op=.45, mem_emit=.15))


# ============================================================== 5 nautilus
def nautilus():
    parts = []
    n = 150
    turns = 2.1
    pe = -pi / 2
    phi = np.linspace(pe - turns * TAU, pe, n)
    k = math.log(2.9) / TAU
    rr = .075 * np.exp(k * (phi - phi[0]))
    rr = rr / rr[-1] * .42
    cen = np.stack([0 * phi, rr * np.cos(phi), rr * np.sin(phi) + .0], 1)
    rho = rr * .9 * np.clip(np.linspace(0, 1, n) * 6, .2, 1)
    sp = Spine(cen, rho, rho * .62, ref=(1.0, 0, 0))
    # N = cross(T, x) lies in yz plane, B = x direction: rx -> in-plane, rz -> width x

    def colf(x, th):
        # th: 0 -> N side, B side = lateral. stripes on outer side
        stripe = ss(.35, .65, np.sin(x * 190 + 2.2 * np.sin(th * 1.0) + 3 * np.sin(x * 9)))
        outer = ss(-.2, .6, np.sin(th + pi / 2 * 0) * 0 + np.cos(th))
        cream, brown = A([.82, .74, .6]), A([.45, .22, .1])
        c = mix(cream, brown, stripe * outer * ss(.1, .4, x))
        return c
    mod = lambda x, th: 1 + .012 * np.sin(x * 340) + .05 * np.exp(-((th - pi) ** 2) * 2) * 0
    sh = sp.part("shell", 40, colf, mod=mod)
    parts.append(sh)
    # aperture rim + nacre interior
    ap = cen[-1]
    parts.append(ball(ap, rho[-1] * .8, "skin", 10, sc=(.62 / .8 * .8, .35, .85), col=(.18, .06, .05)))
    # hood and body
    d_out = unit(cen[-1] - cen[-2])
    hood = ap + d_out * rho[-1] * .5
    parts.append(ball(hood, 1, "skin", 12, sc=(rho[-1] * .6, rho[-1] * .75, rho[-1] * .6), col=(.55, .22, .14)))
    parts.append(ball(hood + A([0, .0, .06]), 1, "skin", 10, sc=(rho[-1] * .5, rho[-1] * .6, rho[-1] * .3), col=(.4, .15, .1)))
    for sg in (-1, 1):
        parts += eye(hood + A([sg * rho[-1] * .5, rho[-1] * .35, .0]), .03, A([sg, .6, 0]), (.35, .5, .5), .5)
    # tentacles (cirri)
    right = A([1, 0, 0])
    up = unit(np.cross(d_out, right))
    for i in range(44):
        a = TAU * i / 44
        ring = right * math.cos(a) * rho[-1] * .5 + up * math.sin(a) * rho[-1] * .45
        b = hood + d_out * rho[-1] * .45 + ring
        ln = .32 + .22 * ((i * 7) % 5) / 4
        pts = []
        for q in np.linspace(0, 1, 16):
            pts.append(b + d_out * ln * q + ring * 1.6 * q + A([0, 0, -.1]) * q * q * ln * 2.0)
        parts.append(tube_t(A(pts), np.linspace(.012, .003, 16), "skin", 5, mix(A([.8, .5, .35]), A([.55, .25, .18]), (i % 2)), 1 + i))
    # funnel
    parts.append(tube_t(A([hood + A([0, 0, -.1]), hood + d_out * .1 + A([0, .0, -.13])]), .028, "skin", 8, (.5, .2, .15)))

    def anim(V, ph, T):
        V = V.copy()
        m = T >= 1
        if m.any():
            idx = T[m] - 1
            q = np.clip(np.linalg.norm(V[m] - hood, axis=1) / .5, 0, 1)
            V[m, 0] += .05 * q * np.sin(ph - idx * .7 - q * 4)
            V[m, 2] += .07 * q * np.sin(ph * 1 - idx * .5 + 1.0 - q * 3)
            V[m, 1] += .03 * q * np.sin(ph - idx * .3)
        V[:, 2] += .015 * np.sin(ph)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.5, yaw=-30, tilt=78,
                st=dict(sss=.3, bump=.3, bump_scale=50, rough=.5))


# =========================================================== 6 dumbo octopus
def dumbo():
    parts = []
    pale = A([.66, .46, .56])
    # mantle
    def mantle(t, th):
        a = t * pi
        r = np.sin(a)
        return np.stack([.2 * r * np.cos(th), -.08 + .32 * np.sin(th) * r * 0.0 + .3 * np.cos(a) * -.0 - .12 * np.cos(a) + 0 * th + .05 * r * np.sin(th), .26 * r * np.sin(th) + .0 * th - .0 * np.cos(a)], -1)
    # build ellipsoid mantle in a simpler way
    mn = loft(lambda t, th: np.stack([.21 * np.sin(pi * t) * np.cos(th) * (1 + .05 * np.sin(th * 3)), -.1 + .3 * (.5 - t) * -1 * 1.0 + 0 * th, .22 * np.sin(pi * t) * np.sin(th) + .02], -1), 30, 32, cat="skin")
    setcol(mn, lambda V: mix(pale + 0 * V, A([.78, .6, .68]) + 0 * V, np.clip((V[:, 2] + .2) / .4, 0, 1)) * (1 + .06 * np.sin(V[:, 0] * 90) * np.sin(V[:, 1] * 80))[:, None])
    parts.append(mn)
    # head bulge and eyes
    parts.append(ball(A([0, .12, .02]), 1, "skin", 12, sc=(.17, .16, .15), col=pale))
    for sg in (-1, 1):
        parts += eye(A([sg * .13, .17, .05]), .045, A([sg * .8, .5, .5]), (.1, .2, .5), .5)
    # chromatophore dots
    rs = np.random.RandomState(2)
    for _ in range(60):
        th, t = rs.uniform(0, TAU), rs.uniform(.1, .9)
        V = A([.21 * math.sin(pi * t) * math.cos(th), -.1 - .3 * (.5 - t) * 1.0 * -1 * 0 + (-.3 * (.5 - t) * -1) * 0 + (t - .5) * .3 * -1 * -1 * 0, .22 * math.sin(pi * t) * math.sin(th) + .02])
        V[1] = -.1 + .3 * (.5 - t) * -1 + .0
        parts.append(ball(V * 1.0, .007 + .006 * rs.rand(), "skin", 5, col=(.62, .22, .3)))
    # ears
    for sg in (-1, 1):
        base = A([sg * .17, -.02, .07])

        def ear(u, v, sg=sg, base=base):
            # u along attach edge (0..1 front->back), v outward
            a = (u - .5) * 2
            ext = 0
            return base + A([sg * 1, 0, 0]) * (v * .3)[..., None] + A([0, -1, 0]) * (a * (.12 + .16 * np.sin(pi * (v * .85 + .1)) ** .8) + 0 * u)[..., None] + A([0, 0, 1]) * (v * .08)[..., None] + A([0, -.1, 0]) * (v ** 2)[..., None] * 0.5
        parts += fin(ear, 14, 8, lambda V: mix(A([.7, .5, .6]) + 0 * V, A([.85, .68, .76]) + 0 * V, np.clip(np.linalg.norm(V - base, axis=1) / .25, 0, 1)), "mem", 7, (.75, .55, .65), t=1 if sg > 0 else 2, ray_r=.004)
    # arms with web and suckers
    arms = []
    for i in range(8):
        a = TAU * (i + .5) / 8
        b = A([.09 * math.cos(a), .24, .07 * math.sin(a) - .03])
        ln = .42
        pts = []
        for q in np.linspace(0, 1, 22):
            pts.append(b + A([math.cos(a) * .22 * q ** 1.2, .9 * ln * q, math.sin(a) * .16 * q - .1 * q * q + .06 * q ** 3 * (1 if math.sin(a) > -.3 else 0)]))
        arms.append(A(pts))
        parts.append(tube_t(A(pts), np.linspace(.045, .005, 22), "skin", 8, pale, 20 + i))
        for q in range(2, 20):
            c = A(pts[q])
            outv = unit(A([0, 0, -1.0]) + A([math.cos(a), 0, math.sin(a)]) * .5)
            for sgn in (-1, 1):
                parts.append(ball(c + outv * .02 + A([sgn * .008, 0, 0]), .007 * (1 - q / 26), "skin", 5, col=(.9, .78, .82), t=20 + i))
    for i in range(8):
        a0, a1 = arms[i], arms[(i + 1) % 8]

        def web(u, v, a0=a0, a1=a1):
            idx = np.clip((u * 14).astype(int), 0, 21)
            p0, p1 = a0[idx], a1[idx]
            sag = (np.sin(pi * v) * .015)[..., None]
            return p0 * (1 - v)[..., None] + p1 * v[..., None] + A([0, 0, -1]) * sag
        parts += fin(web, 14, 5, (.7, .52, .6), "mem", 0, t=20 + i)

    def anim(V, ph, T):
        V = V.copy()
        for tg, sg in ((1, 1), (2, -1)):
            m = T == tg
            if m.any():
                d = np.abs(V[m, 0]) - .17
                V[m, 2] += .09 * np.clip(d / .2, 0, 1) * np.sin(ph) * 1.0
                V[m, 0] += sg * .0
        m = T >= 20
        if m.any():
            idx = T[m] - 20
            q = np.clip((V[m, 1] - .24) / .4, 0, 1)
            V[m, 2] += .035 * q * np.sin(ph - idx * .8 - q * 2.5)
            V[m, 0] += .02 * q * np.sin(ph - idx * .8 + 1.5)
        V[:, 2] += .02 * np.sin(ph - .5)
        V[:, 1] *= 1 + .01 * np.sin(ph)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.5, yaw=-100, tilt=62,
                st=dict(sss=.7, sss_scale=.1, bump=.15, bump_scale=100, rough=.35, coat=.5, mem_op=.5, mem_emit=.15))


# ======================================================== 7 black seadevil
def seadevil():
    parts = []
    dark = A([.1, .1, .13])
    # body
    def body(t, th):
        a = t * pi
        r = np.sin(a) ** .8
        y = (.5 - t) * -.62 * 1.0 + .0
        return np.stack([.27 * r * np.cos(th), (t - .5) * .62 + 0 * th, .29 * r * np.sin(th) - .0], -1)
    b = loft(lambda t, th: np.stack([.27 * np.sin(pi * t) ** .85 * np.cos(th) * (1 + .03 * np.sin(th * 5)), (t - .5) * .62 + 0 * th, .29 * np.sin(pi * t) ** .85 * np.sin(th)], -1), 40, 36, cat="skin")
    setcol(b, lambda V: mix(dark + 0 * V, A([.17, .17, .22]) + 0 * V, np.clip((V[:, 2] + .3) / .6, 0, 1)) * (.9 + .2 * np.random.RandomState(1).rand(len(V), 1)))
    parts.append(b)
    # tail peduncle + fins
    parts.append(tube_t(A([[0, -.28, 0], [0, -.5, .0], [0, -.62, .0]]), [.11, .05, .022], "skin", 12, dark, 0))
    def caud(u, v):
        a = 2 * u - 1
        return np.stack([0 * u, -.6 - v * .2 * (1 - .3 * np.abs(a)), a * (.02 + v * .13)], -1)
    parts += fin(caud, 10, 5, (.16, .16, .2), "mem", 7, (.25, .25, .3), t=3)
    for sg in (1, -1):
        def pf(u, v, sg=sg):
            return A([sg * .24, .03, -.06]) + A([sg * .1, -.06, -.02]) * v[..., None] + A([0, -.08, .0]) * (u - .5)[..., None] * 2
        parts += fin(pf, 6, 4, (.18, .18, .22), "mem", 5, (.25, .25, .3), t=3)
    def dfin(u, v):
        return np.stack([0 * u, -.25 - .2 * u, .22 - .12 * u + v * .13 * np.sin(pi * u)], -1)
    parts += fin(dfin, 8, 3, (.16, .16, .2), "mem", 5, (.25, .25, .3), t=3)
    # jaws
    hinge = A([0, .02, -.12])
    mouth = ball(A([0, .22, -.02]), 1, "skin", 12, sc=(.2, .24, .13), col=(.12, .02, .03), t=1)
    parts.append(mouth)
    low = loft(lambda t, th: np.stack([.2 * np.sin(pi * t * .9 + .1) * np.cos(th) * (1 - .15 * t), .02 + .5 * t * 1.0, -.12 - .02 * np.sin(pi * t) + .06 * np.sin(th) * np.sin(pi * t * .9 + .1)], -1), 20, 20, cat="skin")
    setcol(low, dark)
    low.tag = 1
    parts.append(low)
    tr = np.random.RandomState(5)
    for i in range(18):
        a = -1.25 + 2.5 * i / 17
        L1 = .07 + .09 * tr.rand() + .04 * (1 - abs(a) / 1.25)
        px, py = .24 * math.sin(a) * .95, .12 + .38 * math.cos(a) * .9 * .8 + .02
        # lower row
        parts.append(curved_spike(A([px, py - .03, -.115]), A([0, .1, 1]), L1, .0085, A([0, .5 * L1 * 0 + .02, 0]), "tooth", (.9, .9, .85), 1))
        parts.append(curved_spike(A([px * .98, py, .06]), A([0, .1, -1]), L1 * .9, .0085, A([0, .02, 0]), "tooth", (.9, .9, .85), 0))
    # eyes (tiny)
    for sg in (-1, 1):
        parts += eye(A([sg * .16, .16, .17]), .02, A([sg * .7, .5, .6]), (.2, .8, 1), .35)
    # lure
    rod = smooth_curve(A([[0, .17, .27], [0, .26, .46], [0, .46, .56], [0, .6, .46]]), 30)
    parts.append(tube_t(rod, np.linspace(.011, .005, 30), "skin", 6, (.45, .45, .5), 2))
    esca = rod[-1] + A([0, .0, -.03])
    parts += glow_dot(esca, .028, (.6, 1.0, .95), 2, 4, 2.3)
    for k in range(7):
        a = TAU * k / 7
        parts.append(tube_t(A([esca, esca + A([math.cos(a) * .03, math.sin(a) * .03 - .0, -.05 - .03 * (k % 2)])]), .003, "skin", 4, (.8, 1, .95), 2))
        parts += glow_dot(esca + A([math.cos(a) * .03, math.sin(a) * .03, -.055 - .03 * (k % 2)]), .006, (.7, 1, 1), 2, 1)
    # belly photophores
    for x in np.linspace(-.2, .2, 9):
        for sg in (-1, 1):
            parts += glow_dot(A([sg * .16, x, -.2]), .007, (.3, .9, 1), 0, 1)
    lights = [(esca, (.5, 1, .95), 3.5)]

    def anim(V, ph, T):
        V = V.copy()
        m = T == 1
        if m.any():
            ang = .16 + .14 * np.sin(ph)
            y, z = V[m, 1] - hinge[1], V[m, 2] - hinge[2]
            V[m, 1] = hinge[1] + y * math.cos(ang) + z * math.sin(ang) * 1.0
            V[m, 2] = hinge[2] - y * math.sin(ang) + z * math.cos(ang)
        m = T == 2
        if m.any():
            q = np.clip((V[m, 1] - .17) / .4, 0, 1)
            V[m, 0] += .05 * q * np.sin(ph - 1.0)
            V[m, 1] += .03 * q * np.sin(ph + .5)
        wave(V, ph, -.82, -.2, .05, 4.0, 1.0, 0) if False else None
        mm = V[:, 1] < -.2
        sn = np.clip((V[:, 1] + .82) / .6, 0, 1)
        V[mm, 0] += (.06 * (1 - sn) ** 1.4 * np.sin(ph - 3 * (1 - sn)))[mm]
        m = T == 3
        V[m, 0] += np.sign(V[m, 0]) * .012 * np.sin(ph * 2)
        V[:, 2] += .012 * np.sin(ph)
        return V
    return dict(parts=parts, anim=anim, lights=lights, size=1.5, yaw=-135, tilt=68,
                st=dict(sss=.1, bump=.6, bump_scale=55, rough=.55, coat=.3, mem_op=.5, mem_emit=.05, glow=18))


# ========================================================= 8 vampire squid
def vampire():
    parts = []
    red = A([.2, .03, .05])
    body = loft(lambda t, th: np.stack([.17 * np.sin(pi * t) ** .8 * np.cos(th), -.12 - .24 * (1 - t) * 0 + (t - .5) * .42 + 0 * th, .17 * np.sin(pi * t) ** .8 * np.sin(th)], -1), 30, 30, cat="skin")
    setcol(body, lambda V: mix(A([.14, .02, .04]) + 0 * V, A([.3, .06, .08]) + 0 * V, np.clip((V[:, 2] + .17) / .34, 0, 1)))
    parts.append(body)
    head = ball(A([0, .17, 0]), 1, "skin", 12, sc=(.17, .14, .14), col=(.22, .04, .06))
    parts.append(head)
    for sg in (-1, 1):
        parts += eye(A([sg * .14, .2, .03]), .058, A([sg * .8, .5, .4]), (.15, .4, .9), .5)
    arms = []
    for i in range(8):
        a = TAU * (i + .5) / 8
        b = A([.07 * math.cos(a), .3, .06 * math.sin(a)])
        pts = []
        for q in np.linspace(0, 1, 26):
            pts.append(b + A([math.cos(a) * .34 * q ** 1.1, .7 * q - .05 * q * q, math.sin(a) * .26 * q ** 1.1 - .0 * q]))
        arms.append(A(pts))
        parts.append(tube_t(A(pts), np.linspace(.045, .006, 26), "skin", 8, (.24, .05, .07), 20 + i))
        for q in range(4, 25, 2):  # cirri
            c = A(pts[q])
            for sgn in (-1, 1):
                parts.append(curved_spike(c, A([-math.sin(a) * sgn * .4, .2, math.cos(a) * sgn * .4]) * 0 + unit(A([math.cos(a), 0, math.sin(a)]) * -1 + A([sgn * .5, .2, 0])), .05, .0035, A([0, .02, 0]), "skin", (.5, .35, .35), 20 + i, 4))
        parts += glow_dot(A(pts[-1]), .008, (.5, .8, 1.0), 20 + i, 2, 2.6)
    for i in range(8):
        a0, a1 = arms[i], arms[(i + 1) % 8]

        def web(u, v, a0=a0, a1=a1):
            idx = np.clip((u * 18).astype(int), 0, 25)
            p0, p1 = a0[idx], a1[idx]
            sag = (np.sin(pi * v) * .02)[..., None]
            return p0 * (1 - v)[..., None] + p1 * v[..., None] + A([0, 0, -1.0]) * sag
        parts += fin(web, 16, 5, (.3, .07, .1), "mem", 0, t=20 + i)
    for sg in (-1, 1):
        def fn(u, v, sg=sg):
            a = (u - .5) * 2
            return A([sg * .13, -.12, .12]) + A([sg, 0, .5]) * (v * .26)[..., None] + A([0, -1, 0]) * (a * (.08 + .1 * np.sin(pi * v * .9 + .15)))[..., None] + A([0, -.05, 0]) * (v ** 2)[..., None]
        parts += fin(fn, 14, 8, lambda V: np.tile(A([.25, .05, .08]), (len(V), 1)), "mem", 6, (.3, .06, .1), t=1 if sg > 0 else 2)
        parts += glow_dot(A([sg * .14, -.1, .1]), .016, (.8, .95, 1.0), 0, 3, 2.4)
    for sg in (-1, 1):
        pts = smooth_curve(A([[sg * .05, .0, -.1], [sg * .2, -.2, -.2], [sg * .35, -.5, -.1], [sg * .3, -.8, .1]]), 24)
        parts.append(tube_t(pts, np.linspace(.008, .003, 24), "skin", 4, (.45, .3, .3), 30))

    def anim(V, ph, T):
        V = V.copy()
        for tg, sg in ((1, 1), (2, -1)):
            m = T == tg
            d = np.clip((np.abs(V[m, 0]) - .12) / .25, 0, 1)
            V[m, 2] += .1 * d * np.sin(ph)
        m = T >= 20
        if m.any() :
            idx = (T[m] - 20) % 100
            q = np.clip((V[m, 1] - .3) / .55, 0, 1)
            V[m, 2] += .035 * q * np.sin(ph - idx * .8 - q * 2) 
            V[m, 0] += .025 * q * np.sin(ph - idx * .8 + 1.2)
            V[m, 0] *= 1 + .06 * np.sin(ph) * q
        m = T == 30
        V[m, 0] += .05 * np.sin(ph - V[m, 1] * 4) * np.clip(-V[m, 1], 0, 1)
        V[:, 2] += .012 * np.sin(ph + 1)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.6, yaw=-55, tilt=58,
                st=dict(sss=.5, sss_scale=.05, bump=.25, bump_scale=80, rough=.4, coat=.5, mem_op=.85, mem_emit=.1))


# ========================================================== 9 goblin shark
def goblin():
    n = 120
    s = np.linspace(0, 1, n)
    path = np.stack([0 * s, (s - .5) * 1.2, 0 * s], 1)
    prof = np.sin(pi * np.clip(s, 0, 1) ** .72) ** .6
    rz = .15 * prof * (.3 + .7 * ss(0, .35, s))
    rx = .14 * prof * (.3 + .7 * ss(0, .35, s))
    # rostrum: flatten the front 16%
    fl = 1 - .93 * ss(.8, .9, s)
    rz = rz * fl + 0.0
    rz[s > .9] = np.maximum(rz[s > .9], .006)
    rx = np.where(s > .9, .14 * np.sin(pi * np.clip(s, 0, 1) ** .72) ** .6 * (1 + .6 * ss(.9, .97, s)) * (1 - ss(.97, 1, s)) + .0, rx)
    sp = Spine(path, rx, rz)
    skin = lambda x, th: mix(A([.45, .3, .31]), A([.72, .54, .55]), ss(-.2, .9, np.sin(th))[..., None] if False else ss(-.2, .9, np.sin(th))) * (1 + .05 * np.sin(x * 60 + th * 7))[..., None]
    parts = [sp.part("skin", 34, skin)]
    for sg in (1, -1):
        th = .15 if sg > 0 else pi - .15
        parts += eye(sp.pt(.815, th, .95), .028, sp.out(.815, th), (.15, .15, .2), .5)
    # ampullae dots on rostrum
    ar = np.random.RandomState(1)
    for _ in range(50):
        x, th = ar.uniform(.86, .98), ar.choice([pi / 2, -pi / 2]) + ar.uniform(-.1, .1)
        if th != 0:
            parts.append(ball(sp.pt(x, th, 1.02), .004, "skin", 4, col=(.2, .1, .12)))
    # gill slits
    for k in range(5):
        x = .66 + .022 * k
        for sg in (0, pi):
            th = np.linspace(-.2, 1.0, 10) if sg == 0 else pi - np.linspace(-.2, 1.0, 10)
            parts.append(tube_t(sp.pt(np.full(10, x), th, 1.0), .0035, "skin", 4, (.25, .12, .13)))
    # jaw assembly (tag 1)
    jaw_c = A([0, .35, -.1])
    up = ball(A([0, .38, -.075]), 1, "skin", 10, sc=(.1, .17, .035), col=(.55, .3, .3), t=1)
    parts.append(up)
    low = ball(A([0, .33, -.12]), 1, "skin", 10, sc=(.085, .15, .03), col=(.5, .28, .28), t=1)
    parts.append(low)
    for i in range(14):
        a = -1.1 + 2.2 * i / 13
        for row, z0, dz in ((0, -.065, -1), (1, -.125, 1)):
            L = .07 + .045 * (1 - abs(a) / 1.1) + (.0 if row else .02)
            px = .085 * math.sin(a)
            py = .38 + .14 * math.cos(a) + (.03 if not row else -.02)
            parts.append(curved_spike(A([px, py, z0]), A([0, .4, dz]), L, .008, A([0, -.03 if dz < 0 else .0, 0]), "tooth", (.92, .88, .8), 1))
    # fins (opaque skin)
    fcol = lambda V: np.tile(A([.55, .38, .4]), (len(V), 1))

    def sfin(x0, x1, th, h, sweep, up_, rays=0):
        def f(u, v):
            x = x0 + (x1 - x0) * u
            b = sp.pt(x, np.full_like(u, th), 1.0)
            hh = h * (1 - u * .5) * np.minimum(u * 4 + .15, 1) * (1 - .2 * v)
            return b + A([0, 0, up_]) * (v * hh)[..., None] + A([0, -1, 0]) * (v * sweep * hh)[..., None]
        return f
    parts += fin(sfin(.38, .52, pi / 2, .17, .6, 1), 12, 5, fcol, "skin", 0)
    parts += fin(sfin(.18, .26, pi / 2, .09, .6, 1), 8, 4, fcol, "skin", 0)
    parts += fin(sfin(.18, .28, -pi / 2, .09, .6, -1), 8, 4, fcol, "skin", 0)
    parts += fin(sfin(.4, .48, -pi / 2, .08, .6, -1), 6, 4, fcol, "skin", 0)
    for sg in (1, -1):
        def pf(u, v, sg=sg):
            b = sp.pt(.64, -.3 if sg > 0 else pi + .3, 1.0)
            return b + A([sg * .2, -.03, -.05]) * v[..., None] + A([0, -.12, 0]) * (((u - .5) * 2) * (1 - .3 * v) - v * .4)[..., None] * .8
        parts += fin(pf, 8, 5, fcol, "skin", 0)

    def caud(u, v):
        a = 2 * u - 1
        up_ = np.where(a > 0, 1.0, .35)
        return np.stack([0 * u, path[2, 1] - v * (.15 + .1 * np.abs(a)) - np.abs(a) * v * .1 * 0 - (a > 0) * v * .22, a * up_ * (.025 + v * .22) * np.where(a > 0, 1.2, .8)], -1)
    parts += fin(caud, 14, 6, fcol, "skin", 0)

    def anim(V, ph, T):
        V = V.copy()
        wave(V, ph, -.62, .6, .09, 4.6, 1.3, 0)
        m = T == 1
        if m.any():
            k = .5 + .5 * np.sin(ph - .6)
            V[m, 1] += .07 * k
            V[m, 2] -= .035 * k * np.clip((V[m, 1] - .2) / .3, 0, 1) * 1.5
        V[:, 2] += .01 * np.sin(ph)
        return V
    return dict(parts=parts, anim=anim, lights=[], size=1.7, yaw=-125, tilt=68,
                st=dict(sss=.55, sss_scale=.08, bump=.2, bump_scale=90, rough=.4, coat=.35))


# ============================================================ 10 gulper eel
def gulper():
    n = 160
    s = np.linspace(0, 1, n)          # tail 0 -> head 1
    L = 2.0
    path = np.stack([.4 * np.sin(s * 2 * pi * 1.15 + .6) * (.3 + .7 * s), (s - .5) * L * .78, .0 * s], 1)
    r = interp([0, .1, .5, .8, .9, .96, 1.0], [.002, .006, .022, .04, .06, .06, .01], s)
    r = np.where(s > .97, r * (1 - (s - .97) / .03 * .9), r)
    sp = Spine(path, r, r * 1.0)
    skin = lambda x, th: mix(A([.12, .1, .14]), A([.22, .16, .22]), ss(-.3, .9, np.sin(th)))
    parts = [sp.part("skin", 16, skin)]
    head = sp.ctr(1.0)
    tdir = unit(path[-1] - path[-4])
    # jaw bars
    hx = path[-1]
    upper = smooth_curve(A([hx + A([0, -.12, .03]), hx + A([0, .1, .05]), hx + A([0, .45, .03]), hx + A([0, .8, -.02])]), 24)
    parts.append(tube_t(upper, np.linspace(.035, .016, 24), "skin", 8, (.3, .25, .28), 0))
    lowc = smooth_curve(A([hx + A([0, -.12, -.03]), hx + A([0, .1, -.1]), hx + A([0, .45, -.14]), hx + A([0, .8, -.1])]), 24)
    parts.append(tube_t(lowc, np.linspace(.03, .014, 24), "skin", 8, (.28, .22, .26), 1))
    hinge = hx + A([0, -.12, -.0])
    # pouch membrane (both sides) tag 2+v
    for sg in (-1, 1):
        def pouch(u, v, sg=sg):
            idx = (u * 23).astype(int)
            idx = np.clip(idx, 0, 23)
            p0, p1 = upper[idx], lowc[idx]
            base = p0 * (1 - v)[..., None] + p1 * v[..., None]
            bulge = (np.sin(pi * v) ** .8 * (.1 + .24 * np.sin(pi * np.clip(u, 0, 1) * .9 + .1)))[..., None]
            return base + A([sg, 0, 0]) * (bulge + .03)
        p = sheet(pouch, 24, 10, cat="mem")
        # tag by v: vertices ordered (i over u, j over v)
        vv = np.tile(np.linspace(0, 1, 10), 24)
        p.tag = 0
        p.tagv = 2 + vv
        setcol(p, lambda V: np.tile(A([.3, .12, .22]), (len(V), 1)))
        parts.append(p)
        # veins
        for k in range(9):
            vcur = (k + .5) / 9
            pts = pouch(np.linspace(0, 1, 18), np.full(18, vcur))
            q = tube_t(pts, .0025, "skin", 3, (.55, .2, .3), 2 + vcur)
            parts.append(q)
    for i in range(22):
        f = i / 21
        parts.append(spike(upper[int(f * 22)] + A([0, 0, -.012]), A([0, .1, -1]), .03, .004, "tooth", (.9, .9, .85), 0))
        parts.append(spike(lowc[int(f * 22)] + A([0, 0, .012]), A([0, .1, 1]), .03, .004, "tooth", (.9, .9, .85), 1))
    for sg in (-1, 1):
        parts += eye(hx + A([sg * .045, .1, .055]), .012, A([sg, .5, 1]), (.8, .9, 1), .4)
    # tail whip + light organ
    tip = path[0]
    parts += glow_dot(tip + A([0, -.0, 0]), .022, (1.0, .35, .5), 9, 4, 2.6)
    for k in range(5):
        a = TAU * k / 5
        parts.append(tube_t(A([tip, tip + A([math.cos(a) * .03, -.04 - .02 * k, math.sin(a) * .03])]), .003, "skin", 3, (1, .5, .6), 9))
        parts += glow_dot(tip + A([math.cos(a) * .03, -.04 - .02 * k, math.sin(a) * .03]), .006, (1, .45, .6), 9, 1)
    # fin ribbon + lateral photophores
    def dfin(u, v):
        x = .15 + .75 * u
        return sp.pt(x, np.full_like(u, pi / 2), 1.0) + A([0, 0, .03]) * v[..., None] * 1.0
    parts += fin(dfin, 60, 2, (.25, .15, .25), "mem", 0, t=0)
    for x in np.linspace(.2, .9, 24):
        parts += glow_dot(sp.pt(x, -.2, 1.0), .005, (1, .45, .6), 0, 1)
    lights = [(tip, (1.0, .35, .5), 1.5)]

    def anim(V, ph, T):
        V = V.copy()
        sn = np.clip((V[:, 1] - V[:, 1].min()) / (V[:, 1].max() - V[:, 1].min() + 1e-6), 0, 1)
        sn = np.clip((V[:, 1] + .8) / 1.6, 0, 1)
        V[:, 0] += .09 * (1 - sn) ** 1.3 * np.sin(ph - 5 * (1 - sn))
        ang = .4 + .2 * np.sin(ph)
        w = np.where(T == 1, 1.0, np.where((T >= 2) & (T <= 3), T - 2, 0.0))
        # rotate about hinge (x axis) by ang*w
        m = w > 0
        y, z = V[m, 1] - hinge[1], V[m, 2] - hinge[2]
        a = ang * w[m]
        V[m, 1] = hinge[1] + y * np.cos(a) + z * np.sin(a)
        V[m, 2] = hinge[2] - y * np.sin(a) + z * np.cos(a)
        m = T == 9
        V[m, 0] += .03 * np.sin(ph * 2 + V[m, 1] * 3)
        return V
    return dict(parts=parts, anim=anim, lights=lights, size=1.6, yaw=-95, tilt=62,
                st=dict(sss=.2, bump=.25, bump_scale=70, rough=.4, coat=.4, mem_op=.35, mem_emit=.12))


HEROES = {"fish-02": lanternfish, "seahorse-02": seadragon, "crab-03": spidercrab, "shrimp-03": shrimp, "nautilus-04": nautilus,
          "octopus-05": dumbo, "angler-06": seadevil, "squid-06": vampire, "shark-07": goblin, "eel-08": gulper}
