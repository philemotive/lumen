"""128 px props: built from simple lofts/tubes. make(name, rng) -> parts (all within ~1.7 BU footprint)."""
import math
import numpy as np
from geo import *
from world import col

pi = math.pi
WOOD, WOOD2, STONE, BRASS, ROPE = (.08, .095, .115), (.14, .165, .2), (.11, .14, .18), (.12, .13, .16), (.14, .16, .18)


def rock(c, r, sc, seed, color=STONE):
    rs = np.random.RandomState(seed)
    ph = rs.rand(4) * 6
    p = loft(lambda t, th: np.stack([c[0] + r * sc[0] * np.sin(t * pi) * np.cos(th) * (1 + .15 * np.sin(th * 3 + ph[0] + t * 4)),
                                     c[1] + r * sc[1] * np.sin(t * pi) * np.sin(th) * (1 + .15 * np.sin(th * 4 + ph[1])),
                                     c[2] + r * sc[2] * np.cos(t * pi) * (1 + .08 * np.sin(th * 5 + ph[2]))], -1), 12, 22, cat="rock")
    return col(p, color, .25, seed, grad=tuple(np.array(color) * 1.4))


def box(c, s, color, seed=0, cat="body"):
    x, y, z = s
    V = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    V = np.array(V) + c
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    p = Part(V, F, cat=cat)
    return col(p, color, .1, seed)


def plank_wall(a, b, z0, z1, thick, n, color, seed):
    ps = []
    for i in range(n):
        t = z0 + (z1 - z0) * i / n
        h = (z1 - z0) / n * .92
        ps.append(box(((a + b) / 2) * 0 + np.array([0, 0, t + h / 2]), (thick, abs(b - a) / 2, h / 2), np.array(color) * (.85 + .3 * ((i * 7 + seed) % 5) / 4), seed + i))
    return ps


def make(name, rng):
    return globals()["p_" + name](rng)


def p_wreck(rng):
    """broken ship hull lying on its side: open planked bowl, exposed ribs, snapped mast"""
    ps = []
    L, W, H = 1.7, .6, .45

    def hull(u, v):
        t = .02 + .96 * u
        r = np.sin(pi * t) ** .6
        a = v * pi
        x = W * r * np.cos(a)
        y = (t - .5) * L + .1 * np.clip(t - .7, 0, 1) ** 2 * 3
        z = H * (.7 - r * np.sin(a)) + .25 * np.clip(.35 - t, 0, 1) * 0
        # broken, uneven top rim
        rim = .06 * np.sin(u * 17 + v * 3) * (v < .06) + .04 * np.sin(u * 9) * (v > .94)
        return np.stack([x, y, z - rim * 0 + rim], -1)
    h = sheet(hull, 40, 22, cat="body")
    h.col = lin(np.clip(np.tile(WOOD, (len(h.V), 1)) * (.7 + .5 * (np.sin(h.V[:, 1] * 52) > -.55)[:, None]) * (.8 + .5 * np.clip((h.V[:, 2] + .3) / .8, 0, 1))[:, None], 0, 1))
    ps.append(h)
    for k in range(10):
        if k in (3, 7):
            continue
        t = .1 + k * .085
        r = math.sin(pi * (.02 + .96 * t)) ** .6
        s = np.linspace(0, pi, 14)
        cut = rng.uniform(.5, .95)
        s = s[: max(4, int(14 * cut))]
        for sx in (-1, 1):
            path = np.stack([sx * W * r * 1.04 * np.cos(s), np.full(len(s), (t - .5) * L), H * (.7 - r * 1.04 * np.sin(s))], 1)
            ps.append(col(tube(path, .024, 5), (.1, .12, .15), .15, k))
    for z in (.1, .25):   # deck beams
        for y in np.linspace(-.55, .55, 6):
            ps.append(col(box(np.array([0, y, z]), (.4 - .12 * abs(y), .03, .022), WOOD2, abs(int(y * 10))), WOOD2, .2, 4))
    ps.append(col(tube(np.array([[.1, .1, .15], [.2, .15, .8], [.55, .2, 1.1]]), [.06, .045, .03], 6), (.1, .12, .15), .2, 1))
    ps.append(col(tube(np.array([[.35, .17, .95], [.8, .4, .6], [1.0, .6, .25]]), .02, 5), ROPE, .1, 2))
    for k in range(22):   # barnacles / growth
        a, t = rng.uniform(0, pi), rng.uniform(.1, .9)
        r = math.sin(pi * (.02 + .96 * t)) ** .6
        ps.append(col(sphere((W * r * math.cos(a) * rng.choice([-1, 1]), (t - .5) * L, H * (.7 - r * math.sin(a))), .016 + .014 * rng.random(), 5), (.2, .23, .25), .2, k))
    ps.append(sphere((0, .1, .3), .03, 6, cat="glowC"))
    ps.append(rock((-.8, -.6, 0), .3, (1, 1, .5), 4))
    ps.append(rock((.85, .5, 0), .22, (1, 1, .5), 6))
    ang = math.radians(32)   # roll the hull on its side so the open bowl reads
    ca, sa = math.cos(ang), math.sin(ang)
    for q in ps[:-2]:
        x, z = q.V[:, 0].copy(), q.V[:, 2].copy()
        q.V[:, 0], q.V[:, 2] = x * ca - z * sa, x * sa + z * ca + .25
    return ps

def p_hermit(rng):
    ps = []
    import plans
    sp = dict(shape=dict(w=.34, l=.26, claw=.3, leg=.5, eye=.05, stalk=.14), style=1, armor=.3, spikes=0, glow=dict(pattern="spots", count=6, intensity=2), variant=3, seed=5)
    cp, _ = plans.crab(sp, rng)
    ps += [p for p in cp if p.cat != "glow"]
    for p in ps:
        if p.cat == "body":
            col(p, (.2, .15, .12) if p.paint == "body" else (.28, .17, .12), .2, 3)
    for p in ps:
        p.V = p.V * 1.2 + [0, .15, 0]
    # spiral shell on the back
    s = np.linspace(0, 1, 40)
    phi = s * 2.2 * TAU
    r = .09 + .22 * s
    path = np.stack([.1 * np.cos(phi) * (1 - s * .7), -.1 + .55 * s * 1.0 * (-1 if False else 1) * 0 + .12 * np.sin(phi), .12 + .75 * (1 - s) * .0 + .5 * (1 - s) ** 1.0 - .05], 1)
    ctrl = np.stack([.0 + .42 * (1 - s) * np.cos(phi), -.25 + .42 * (1 - s) * np.sin(phi) * .6, .1 + .65 * (1 - s)], 1)
    sh = tube(ctrl, .03 + .22 * s ** .8, 12)
    ss_ = np.repeat(s, 12)
    th = np.tile(np.linspace(0, TAU, 12, endpoint=False), 40)
    base, acc = np.array(lin(np.array([.27, .22, .18]))), np.array(lin(np.array([.14, .1, .09])))
    sh.col = mix(base, acc, ss(.4, .8, np.sin(ss_ * 40 + th)))
    ps.append(sh)
    ps.append(sphere((0, -.1, .55), .05, 6, cat="glowC"))
    return ps


def p_pocket(rng):
    """rock crevice with a trapped glowing air bubble"""
    ps = [rock((-.45, .05, 0), .6, (.9, 1.0, 1.1), 7), rock((.5, .05, 0), .58, (.9, 1.0, 1.0), 8), rock((0, .55, 0), .45, (1.2, .8, .9), 9)]
    ps.append(col(sphere((0, -.25, .25), 1, 9, sc=(.1, .22, .5)), (.004, .005, .007), 0, 1))     # dark crack
    ps.append(sphere((0, -.2, .35), .17, 12, cat="trans", col=None))
    ps[-1].col = lin(np.tile([.25, .55, .65], (len(ps[-1].V), 1)))
    ps.append(sphere((0, -.2, .35), .07, 8, cat="glowC"))
    for k in range(4):
        ps.append(sphere((.0 + .05 * k, -.18, .62 + .12 * k), .03 - .005 * k, 6, cat="trans"))
        ps[-1].col = lin(np.tile([.25, .55, .65], (len(ps[-1].V), 1)))
    for k in range(7):
        a = rng.uniform(pi * 1.05, pi * 1.95)
        ps.append(col(sphere((.9 * math.cos(a), .75 * math.sin(a), .08), .08 + .04 * rng.random(), 6, sc=(1, 1, .7)), (.09, .11, .14), .2, k))
    return ps

def p_rope(rng):
    ps = []
    s = np.linspace(0, 1, 90)
    phi = s * 3.5 * TAU
    r = .22 + .5 * s
    path = np.stack([r * np.cos(phi) * (1 - .0), r * np.sin(phi), .04 + .06 * np.sin(phi * .5) + .09 * s * 0 + .035 * (s * 3.5 % 1) ], 1)
    ps.append(col(tube(path, .042, 7), ROPE, .25, 3, grad=(.38, .3, .2)))
    ps.append(col(tube(np.array([[0, 0, .0], [0, 0, .5]]), .07, 8), (.12, .09, .07), .1, 2))
    ps.append(col(sphere((0, 0, .53), .1, 8), (.2, .18, .16), .1, 3))
    # loose end trailing
    e = np.stack([.72 + .5 * np.linspace(0, 1, 14), -.2 - .3 * np.sin(np.linspace(0, 3, 14)), .04 * np.ones(14)], 1)
    ps.append(col(tube(e, .038, 6), ROPE, .25, 5))
    ps.append(rock((-.7, .6, 0), .2, (1, 1, .6), 5))
    return ps


def p_clinic(rng):
    ps = [col(loft(lambda t, th: np.stack([.75 * np.cos(th) * (1 + .05 * np.sin(th * 5)), .75 * np.sin(th), .12 * t], -1), 3, 24, cat="rock"), STONE, .2, 1)]
    ps.append(col(loft(lambda t, th: np.stack([.7 * np.cos(th) * (1 - t * .12), .7 * np.sin(th) * (1 - t * .12), .12 + .1 * t], -1), 3, 24, cat="rock"), (.12, .13, .15), .1, 2))
    # dome
    ps.append(loft(lambda t, th: np.stack([.55 * np.sin(t * 1.57) * np.cos(th), .55 * np.sin(t * 1.57) * np.sin(th), .22 + .55 * np.cos(t * 1.57)], -1), 12, 28, cat="trans", col=None))
    ps[-1].col = lin(np.tile(np.array([.12, .3, .34]), (len(ps[-1].V), 1)))
    ps.append(sphere((0, 0, .5), .16, 10, cat="glowC"))
    for sc in ((.34, .07, .07), (.07, .34, .07)):   # cross
        ps.append(sphere((0, 0, .98), 1, 8, sc=(sc[0], sc[1], .06), cat="glowC"))
    for k in range(6):
        a = k * TAU / 6
        ps.append(col(box(np.array([.72 * math.cos(a), .72 * math.sin(a), .12]), (.05, .05, .1), STONE, k), (.14, .15, .17), .1, k))
        ps.append(sphere((.72 * math.cos(a), .72 * math.sin(a), .24), .03, 5, cat="glowC"))
    return ps


def p_sign(rng):
    ps = [col(tube(np.array([[0, 0, 0], [0, 0, 1.0], [.02, 0, 1.3]]), [.07, .065, .06], 8), WOOD, .25, 2, grad=WOOD2)]
    ps.append(col(box(np.array([.0, -.05, 1.05]), (.5, .035, .2), WOOD2, 4), (.26, .19, .13), .2, 3))
    ps.append(col(box(np.array([.0, -.09, 1.05]), (.38, .01, .1), (.1, .09, .08), 5), (.1, .09, .08), .1, 6))
    ps.append(sphere((-.2, -.105, 1.05), .03, 5, cat="glowC"))
    ps.append(sphere((.2, -.105, 1.05), .03, 5, cat="glowC"))
    ps.append(rock((.0, 0, .0), .3, (1, 1, .35), 3))
    for k in range(4):
        p = np.array([[.07, 0, .05 + .06 * k], [.3 + .1 * k, .1, .2 + .1 * k], [.5 + .1 * k, .0, .3 + .12 * k]])
        ps.append(col(tube(p, .018, 4), (.08, .2, .15), .2, k))
    return ps


def p_gate(rng):
    ps = []
    for sx in (-1, 1):
        s = np.linspace(0, 1, 14)
        path = np.stack([sx * (.75 - .05 * s + .05 * np.sin(s * 6)), 0 * s, 1.35 * s], 1)
        ps.append(col(tube(path, .13 * (1 - .4 * s) + .03, 8), (.24, .23, .2), .2, 3, grad=(.32, .3, .26)))
        ps.append(rock((sx * .8, 0, 0), .22, (1, 1, .5), 2 + int(sx)))
    a = np.linspace(0, pi, 24)
    arc = np.stack([.72 * np.cos(a), 0 * a, 1.3 + .3 * np.sin(a)], 1)
    ps.append(col(tube(arc, .06 + .02 * np.sin(a * 5), 8), (.22, .22, .2), .2, 4))
    for k in range(9):
        t = (k + .5) / 9 * pi
        ps.append(sphere((.72 * math.cos(t), -.08, 1.3 + .3 * math.sin(t)), .03, 5, cat="glowC"))
    ps.append(tube(np.array([[0, 0, 1.58], [0, 0, 1.2]]), .008, 4, col=lin(np.tile([.1, .1, .1], (8, 1)))))
    ps.append(sphere((0, 0, 1.15), .07, 7, cat="glowC"))
    return ps


def p_chest(rng):
    """sunken iron-bound chest, half silted in, lid ajar"""
    iron = (.07, .08, .1)
    ps = [col(box(np.array([0, 0, .2]), (.55, .35, .2), WOOD, 1), WOOD, .25, 1)]
    l = loft(lambda t, th: np.stack([(np.clip(t, 0, 1) - .5) * 1.1 + 0 * th, .35 * np.cos(th * .5), .4 + .3 * np.sin(th * .5)], -1), 3, 16, cat="body")
    ps.append(col(l, WOOD2, .25, 2))
    for x in (-.42, -.14, .14, .42):
        ps.append(col(box(np.array([x, 0, .5]), (.045, .37, .025), iron, 3), iron, .1, 4))
        ps.append(col(box(np.array([x, -.35, .22]), (.045, .02, .2), iron, 3), iron, .1, 4))
    ps.append(col(box(np.array([0, -.37, .3]), (.06, .02, .07), (.16, .18, .2), 5), (.16, .18, .2), .1, 5))
    ps.append(sphere((0, -.4, .3), .018, 5, cat="glowC"))
    ps.append(sphere((0, 0, .45), 1, 8, sc=(.45, .26, .02), cat="glowC"))   # glint through the gap
    ps.append(rock((.0, -.25, 0), .55, (1.4, .5, .3), 3))
    ps.append(rock((.6, .3, 0), .25, (1, 1, .5), 4))
    for k in range(6):
        a = rng.uniform(0, TAU)
        ps.append(col(sphere((.6 * math.cos(a), .45 * math.sin(a), .5 if k < 3 else .02), .02, 5), (.12, .14, .17), .2, k))
    return ps

def p_dais(rng):
    ps = []
    for i, (r, h) in enumerate(((.85, .1), (.72, .2), (.6, .27))):
        ps.append(col(loft(lambda t, th, r=r, h=h: np.stack([r * np.cos(th) * (1 - .03 * t), r * np.sin(th), h * (t if True else 0)], -1), 3, 40, cat="rock"), (.17, .18, .2), .2, i, grad=(.2, .21, .24)))
        ps.append(col(loft(lambda t, th, r=r, h=h: np.stack([r * t * np.cos(th), r * t * np.sin(th), h + 0 * th], -1), 3, 40, cat="rock"), (.17, .18, .2), .2, i + 5))
    ps.append(loft(lambda t, th: np.stack([(.46 + .02 * t) * np.cos(th), (.46 + .02 * t) * np.sin(th), .28 + 0 * th], -1), 2, 60, cat="glowC"))
    ps[-1].V[:, 2] += 0
    ps.append(sphere((0, 0, .29), 1, 10, sc=(.12, .12, .03), cat="glowC"))
    for k in range(8):
        a = k * TAU / 8
        ps.append(sphere((.66 * math.cos(a), .66 * math.sin(a), .2), .03, 5, cat="glowC"))
    return ps


def p_discover(rng):
    ps = [rock((0, 0, 0), .65, (1, 1, .45), 11), rock((.5, .45, 0), .25, (1, 1, .6), 12)]
    for k in range(7):
        a = k * TAU / 7 + rng.random()
        r0 = .2 + .12 * (k % 2)
        h = .5 + .5 * rng.random() * (1.4 if k == 0 else 1)
        lean = (.25 + .2 * rng.random())
        base = np.array([r0 * math.cos(a) * (0 if k == 0 else 1), r0 * math.sin(a) * (0 if k == 0 else 1), .12])
        d = np.array([math.cos(a) * lean, math.sin(a) * lean, 1.0])
        d /= np.linalg.norm(d)
        ps.append(cone(base, d, h, .07 + .03 * rng.random(), 6, cat="glowC"))
        ps.append(cone(base + d * h, d, .08, .045, 6, cat="glowC"))
    return ps
