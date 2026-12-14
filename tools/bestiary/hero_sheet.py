"""python hero_sheet.py FRAMES OUT.png  -- hero portraits (frame 0) + jelly reference, 5 columns, on #070d14"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
fr, out = Path(sys.argv[1]), sys.argv[2]
ids = "fish-02 seahorse-02 crab-03 shrimp-03 nautilus-04 octopus-05 angler-06 squid-06 shark-07 eel-08".split()
extra = [(Path(sys.argv[3]), "jelly ref")] if len(sys.argv) > 3 else []
items = [(fr / i / "p_0.png", i) for i in ids] + extra
W = 5
sh = Image.new("RGB", (W * 400, ((len(items) + W - 1) // W) * 420), (7, 13, 20))
d = ImageDraw.Draw(sh)
for k, (p, n) in enumerate(items):
    if not p.exists():
        continue
    im = Image.open(p).convert("RGBA").resize((400, 400), Image.LANCZOS)
    x, y = (k % W) * 400, (k // W) * 420
    bg = Image.new("RGBA", im.size, (7, 13, 20, 255)); bg.alpha_composite(im)
    sh.paste(bg.convert("RGB"), (x, y)); d.text((x + 6, y + 402), n, fill=(150, 190, 210))
sh.save(out)
