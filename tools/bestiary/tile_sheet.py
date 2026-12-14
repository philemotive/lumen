"""python tile_sheet.py ATLAS_DIR OUT.png : tiles (2x, over a mid floor), 3x2 repeats, props"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
d = Path(sys.argv[1]); m = json.load(open(d / "manifest.json"))
T = Image.open(d / m["tiles"]["sheet"]).convert("RGBA"); P = Image.open(d / m["props"]["sheet"]).convert("RGBA")
def tile(n): x, y = m["tiles"]["names"][n]; return T.crop((x, y, x + 64, y + 64))
def prop(n): x, y = m["props"]["names"][n]; return P.crop((x, y, x + 128, y + 128))
floor = tile("silt_0")
sh = Image.new("RGBA", (1300, 1010), (7, 13, 20, 255)); dr = ImageDraw.Draw(sh)
names = list(m["tiles"]["names"])
for i, n in enumerate(names):
    x, y = (i % 9) * 140 + 6, (i // 9) * 140 + 6
    bg = Image.new("RGBA", (64, 64)); [bg.paste(floor, (0, 0))]
    bg.alpha_composite(tile(n)); sh.paste(bg.resize((128, 128), Image.NEAREST), (x, y)); dr.text((x, y + 129), n, fill=(150, 190, 210))
y0 = 3 * 140 + 10
for k, n in enumerate(["silt_1", "path_0", "rock_0", "rockface_0"]):
    rp = Image.new("RGBA", (192, 128))
    for i in range(3):
        for j in range(2): rp.paste(tile(n), (i * 64, j * 64))
    sh.paste(rp, (6 + k * 200, y0)); dr.text((6 + k * 200, y0 + 130), n + " x3", fill=(150, 190, 210))
y1 = y0 + 150
for i, n in enumerate(m["props"]["names"]):
    x, y = (i % 10) * 128 + 6, y1 + (i // 10) * 150
    bg = Image.new("RGBA", (128, 128)); bg.paste(floor.resize((128, 128))); bg.alpha_composite(prop(n))
    sh.paste(bg, (x, y)); dr.text((x, y + 130), n, fill=(150, 190, 210))
sh.convert("RGB").save(sys.argv[2])
