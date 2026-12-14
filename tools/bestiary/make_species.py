"""Generate species.json (112 ids) deterministically. python3 tools/bestiary/make_species.py"""
import colorsys, json, random
from pathlib import Path

PLANS = "fish angler eel ray jelly squid octopus crab shrimp nautilus seahorse urchin shark whale".split()

# per plan: size range (v1..v8), base hue range, sat, glow hue list, and shape ranges {name: (lo, hi)} (random per id)
P = {
 "fish":     dict(size=(.8, 1.3), hue=(.52, .62), glow=[.5, .45, .85, .12], s=dict(len=(1.0, 1.7), h=(.25, .55), w=(.14, .3), tail=(.2, .45), dorsal=(.1, .45), pect=(.1, .3), eye=(.04, .09), snout=(0, .2))),
 "angler":   dict(size=(.8, 1.45), hue=(.55, .72), glow=[.13, .48, .9, .3], s=dict(len=(.8, 1.2), h=(.55, .9), w=(.5, .8), jaw=(.3, .6), lure=(.4, 1.0), tail=(.15, .3), eye=(.05, .1), fin=(.2, .4))),
 "eel":      dict(size=(1.1, 1.8), hue=(.4, .55), glow=[.45, .33, .85, .1], s=dict(len=(1.8, 2.8), w=(.12, .2), h=(.1, .18), head=(1.1, 1.8), dorsal=(.0, .12), eye=(.03, .06))),
 "ray":      dict(size=(.9, 1.7), hue=(.5, .65), glow=[.5, .6, .15, .85], s=dict(span=(.9, 1.3), len=(.6, 1.0), tail=(.7, 1.6), thick=(.1, .2), lobe=(0, .3), stinger=(0, 1))),
 "jelly":    dict(size=(.8, 1.5), hue=(.5, .85), glow=[.5, .85, .6, .1], s=dict(bell_w=(.35, .55), bell_h=(.25, .6), tent=(5, 14), tlen=(.5, 1.0), oral=(2, 5), flat=(0, 1), frill=(0, .1))),
 "squid":    dict(size=(.9, 1.7), hue=(.0, .08), glow=[.5, .85, .1, .33], s=dict(mantle=(.8, 1.3), w=(.14, .22), fin=(.2, .5), arm=(.35, .7), tentacle=(.8, 1.4), eye=(.05, .09))),
 "octopus":  dict(size=(.9, 1.6), hue=(.0, .1), glow=[.55, .85, .12, .4], s=dict(head=(.28, .4), arm=(.7, 1.2), armr=(.05, .09), curl=(.2, 1.0), eye=(.05, .09), tall=(.9, 1.5))),
 "crab":     dict(size=(.8, 1.5), hue=(.02, .08), glow=[.08, .5, .85, .33], s=dict(w=(.4, .6), l=(.3, .5), claw=(.2, .5), leg=(.5, .9), eye=(.04, .08), stalk=(.05, .2))),
 "shrimp":   dict(size=(.8, 1.4), hue=(.02, .1), glow=[.5, .1, .85, .33], s=dict(len=(.9, 1.4), h=(.18, .28), tail=(.3, .5), antenna=(.7, 1.6), rostrum=(.1, .5), curl=(.3, .9))),
 "nautilus": dict(size=(.8, 1.4), hue=(.07, .13), glow=[.12, .5, .85, .33], s=dict(shell=(.38, .55), coil=(.5, 1.3), tent=(8, 20), tlen=(.3, .6), flare=(.0, .3))),
 "seahorse": dict(size=(.8, 1.4), hue=(.08, .2), glow=[.12, .5, .85, .9], s=dict(body=(.75, 1.15), snout=(.25, .5), crest=(.1, .35), curl=(.5, 1.2), belly=(.08, .15), fin=(.1, .25))),
 "urchin":   dict(size=(.8, 1.4), hue=(.7, .9), glow=[.85, .5, .1, .33], s=dict(r=(.3, .45), spine=(.35, .8), n=(60, 130), flat=(.7, 1.0), thick=(.012, .03))),
 "shark":    dict(size=(1.1, 1.75), hue=(.55, .62), glow=[.5, .33, .85, .1], s=dict(len=(1.4, 2.0), h=(.2, .32), w=(.2, .32), dorsal=(.25, .5), pect=(.3, .6), snout=(.2, .5), tail=(.3, .6), gill=(3, 5))),
 "whale":    dict(size=(1.4, 1.9), hue=(.55, .68), glow=[.5, .85, .1, .33], s=dict(len=(1.5, 2.2), h=(.3, .5), w=(.3, .5), head=(.7, 1.0), fluke=(.45, .8), flip=(.3, .6), hump=(0, .12), jaw=(0, 1))),
}
PATTERNS = {"fish": ["lines", "spots"], "angler": ["lure", "lure+spots"], "eel": ["lines", "spots"], "ray": ["spots", "lines"],
            "jelly": ["spots", "lines"], "squid": ["spots", "lines"], "octopus": ["spots"], "crab": ["spots", "lines"],
            "shrimp": ["spots", "lines"], "nautilus": ["spots", "lines"], "seahorse": ["spots", "lines"], "urchin": ["spots"],
            "shark": ["lines", "spots"], "whale": ["spots", "lines"]}
MARK = ["none", "bands", "dorsal", "spots"]


def hexc(h, s, v):
    r, g, b = colorsys.hsv_to_rgb(h % 1, max(0, min(1, s)), max(0, min(1, v)))
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def lerp(a, b, t):
    return a + (b - a) * t


def main():
    rng = random.Random(20260101)
    out = {}
    for pi, plan in enumerate(PLANS):
        d = P[plan]
        for v in range(1, 9):
            t = (v - 1) / 7
            sid = f"{plan}-{v:02d}"
            # shuffle which end of each range a variant gets so silhouettes differ, not just scale
            shape = {}
            for k, (lo, hi) in d["s"].items():
                x = lo + (hi - lo) * rng.random()
                shape[k] = round(x, 3) if isinstance(lo, float) or isinstance(hi, float) else int(x)
            hue = lerp(*d["hue"], rng.random()) + (v % 3) * .015
            val = lerp(.42, .2, t) * rng.uniform(.9, 1.1)
            sat = lerp(.14, .4, rng.random())
            base = hexc(hue, sat, val)
            belly = hexc(hue + .02, sat * .5, min(1, val * 1.55 + .05))
            ah = hue + rng.choice([-.12, -.06, .06, .12, .5])
            accent = hexc(ah, rng.uniform(.12, .32), val * rng.uniform(.8, 1.15))
            gh = d["glow"][(v - 1 + pi) % len(d["glow"])] + rng.uniform(-.03, .03)
            glow = hexc(gh, rng.uniform(.5, .85), 1.0)
            pats = PATTERNS[plan]
            pat = pats[(v + pi) % len(pats)]
            if plan == "angler" and v < 3:
                pat = "lure"
            out[sid] = dict(
                plan=plan, variant=v, style=(v - 1) % 4,
                size=round(lerp(*d["size"], t) * rng.uniform(.93, 1.07), 3),
                shape=shape,
                armor=round(lerp(0, 1, t) ** 1.2, 3),          # spikes / plates / ridges scale
                spikes=int(round(lerp(0, 9, t) + rng.uniform(-1, 1))) if v > 2 else 0,
                palette=dict(base=base, belly=belly, accent=accent, glow=glow),
                marking=MARK[(v + pi) % 4] if v > 1 else "none",
                glow=dict(pattern=pat, intensity=round(lerp(1.2, 4.0, t), 2), count=int(lerp(6, 26, t))),
                roughness=round(rng.uniform(.28, .5), 2),
                seed=rng.randrange(1, 10 ** 6),
            )
    path = Path(__file__).with_name("species.json")
    path.write_text(json.dumps(out, indent=1))
    print("wrote", len(out), "species ->", path)


if __name__ == "__main__":
    main()
