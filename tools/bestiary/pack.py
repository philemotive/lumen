"""Pack rendered frames into WebP atlases + manifest.json (needs Pillow + numpy; see README).
  python pack.py FRAMES_DIR OUT_DIR [id,id,...]      pack (optionally only those species)
  python pack.py contact FRAMES_DIR OUT.png id,id    labelled contact sheet
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np

HERE = Path(__file__).resolve().parent
DIRS = ["d", "l", "r", "u"]
MAP, PORT, TILE, PROP = 96, 384, 64, 128
BG = (7, 13, 20, 255)


def shadowed(img, size=MAP, dy=6):
    """downscale to cell size and bake a soft contact shadow beneath"""
    im = img.resize((size, size), Image.LANCZOS)
    a = np.asarray(im.split()[3]).astype(float)
    ys = np.where(a.max(1) > 25)[0]
    if len(ys) == 0:
        return im
    h = max(6, int((ys.max() - ys.min()) * .4))
    sh = Image.fromarray(a.astype("uint8")).resize((size, h), Image.BILINEAR)
    canvas = Image.new("L", (size, size), 0)
    canvas.paste(sh, (0, int(min(size - h, ys.max() - h * .6 + dy))))
    canvas = canvas.filter(ImageFilter.GaussianBlur(3.5)).point(lambda v: int(v * .55))
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste((2, 6, 10, 255), (0, 0), canvas)
    out.alpha_composite(im)
    return out


def map_block(fr, sid):
    d = Path(fr) / sid
    m = Image.new("RGBA", (MAP * 4, MAP * 4))
    for r, dn in enumerate(DIRS):
        for f in range(4):
            m.paste(shadowed(Image.open(d / f"m_{dn}_{f}.png").convert("RGBA")), (f * MAP, r * MAP))
    return m


def n_frames(fr, sid):
    return 16 if (Path(fr) / sid / "p_15.png").exists() else 8


def port_block(fr, sid):
    """8 frames in a row (384 px) or, for heroes, 16 frames of 512 px in 8 columns x 2 rows"""
    nf = n_frames(fr, sid)
    if nf == 8:
        p = Image.new("RGBA", (PORT * 8, PORT))
        for f in range(8):
            p.paste(Image.open(Path(fr) / sid / f"p_{f}.png").convert("RGBA"), (f * PORT, 0))
        return p
    p = Image.new("RGBA", (512 * 8, 1024))
    for f in range(16):
        p.paste(Image.open(Path(fr) / sid / f"p_{f}.png").convert("RGBA").resize((512, 512), Image.LANCZOS), ((f % 8) * 512, (f // 8) * 512))
    return p


def pack_blocks(blocks, bw, bh, name, out, limit=4096):
    per_row = limit // bw
    cap = per_row * (limit // bh)
    res = {}
    for s0 in range(0, len(blocks), cap):
        chunk = blocks[s0:s0 + cap]
        nrows = (len(chunk) + per_row - 1) // per_row
        sh = Image.new("RGBA", (min(per_row, len(chunk)) * bw, nrows * bh))
        fn = f"{name}-{s0 // cap}.webp"
        for i, (k, im) in enumerate(chunk):
            x, y = (i % per_row) * bw, (i // per_row) * bh
            sh.paste(im, (x, y))
            res[k] = (fn, x, y)
        sh.save(out / fn, "WEBP", quality=82, method=6)
    return res


SEAMLESS = ("silt", "path", "rock", "rockface")


def seamless(im, vertical=True):
    """make a tile wrap on both axes: cross-fade with a half-shifted copy (soft window)"""
    a = np.asarray(im.convert("RGB")).astype(float)
    n = a.shape[0]
    x = np.linspace(-1, 1, n)
    w1 = np.clip(1 - np.abs(x) ** 2, 0, 1)
    w = np.sqrt(np.outer(w1, w1))[..., None] if vertical else np.tile(w1[None, :, None], (n, 1, 1))
    sh = np.roll(np.roll(a, n // 2, 0), n // 2, 1) if vertical else np.roll(a, n // 2, 1)
    mean = a.mean((0, 1))
    out = a * w + sh * (1 - w)
    # restore contrast lost in the blend
    out = mean + (out - mean) * (1 + .25 * (1 - w))
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8")).convert("RGBA")


def grid_sheet(items, cell, name, out, cols):
    rows = (len(items) + cols - 1) // cols
    sh = Image.new("RGBA", (cols * cell, rows * cell))
    names = {}
    for i, (k, im) in enumerate(items):
        x, y = (i % cols) * cell, (i // cols) * cell
        sh.paste(im if im.size == (cell, cell) else im.resize((cell, cell), Image.LANCZOS), (x, y))
        names[k] = [x, y]
    sh.save(out / name, "WEBP", quality=88, method=6)
    return names


def main(fr, out, only=None):
    fr, out = Path(fr), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for f in out.glob("*.webp"):
        f.unlink()
    species = json.loads((HERE / "species.json").read_text())
    ids = [i for i in species if (fr / i / "p_7.png").exists() and (not only or i in only)]
    heroes = [i for i in ids if n_frames(fr, i) == 16]
    ids = [i for i in ids if i not in heroes]
    man = dict(version=1, map=dict(cell=MAP, dirs=DIRS, frames=4), portrait=dict(cell=PORT, frames=8), species={})
    mp = pack_blocks([(s, map_block(fr, s)) for s in ids], MAP * 4, MAP * 4, "map", out)
    pp = pack_blocks([(s, port_block(fr, s)) for s in ids], PORT * 8, PORT, "portrait", out)
    for s in ids:
        man["species"][s] = dict(map=dict(sheet=mp[s][0], x=mp[s][1], y=mp[s][2]), portrait=dict(sheet=pp[s][0], x=pp[s][1], y=pp[s][2]))
    if heroes:
        hm = pack_blocks([(s, map_block(fr, s)) for s in heroes], MAP * 4, MAP * 4, "hero-map", out)
        hp = pack_blocks([(s, port_block(fr, s)) for s in heroes], 4096, 1024, "hero-portrait", out)
        for s in heroes:
            man["species"][s] = dict(map=dict(sheet=hm[s][0], x=hm[s][1], y=hm[s][2]),
                                     portrait=dict(sheet=hp[s][0], x=hp[s][1], y=hp[s][2], cell=512, frames=16, cols=8))
    ds = [k for k in ("player", "trainer") if (fr / k / "m_d_0.png").exists()]
    man["divers"] = {}
    if ds:
        sh = Image.new("RGBA", (MAP * 4 * len(ds), MAP * 4))
        for i, k in enumerate(ds):
            sh.paste(map_block(fr, k), (i * MAP * 4, 0))
            man["divers"][k] = dict(sheet="divers.webp", x=i * MAP * 4, y=0)
        sh.save(out / "divers.webp", "WEBP", quality=85, method=6)
    for kind, cell, cols in (("tiles", TILE, 8), ("props", PROP, 5)):
        d = fr / kind
        if d.exists() and list(d.glob("*.png")):
            items = []
            for p in sorted(d.glob("*.png")):
                im = Image.open(p).convert("RGBA")
                if kind == "tiles" and p.stem.rsplit("_", 1)[0] in SEAMLESS:
                    im = seamless(im, not p.stem.startswith("rockface"))
                items.append((p.stem, im))
            man[kind] = dict(sheet=f"{kind}.webp", cell=cell, names=grid_sheet(items, cell, f"{kind}.webp", out, cols))
    (out / "manifest.json").write_text(json.dumps(man, indent=1))
    print("packed", len(ids) + len(heroes), "species,", f"{sum(f.stat().st_size for f in out.iterdir()) / 1e6:.1f} MB")


def contact(fr, png, ids):
    fr = Path(fr)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 11)
    except Exception:
        font = ImageFont.load_default()
    cells = []
    for sid in ids:
        if not (fr / sid / "m_d_0.png").exists():
            continue
        im = Image.new("RGBA", (200, 400), BG)
        if (fr / sid / "p_0.png").exists():
            im.alpha_composite(Image.open(fr / sid / "p_0.png").convert("RGBA").resize((200, 200), Image.LANCZOS), (0, 0))
        else:
            im.alpha_composite(shadowed(Image.open(fr / sid / "m_d_1.png").convert("RGBA"), 192), (4, 4))
        for k, dn in enumerate(DIRS):
            im.alpha_composite(shadowed(Image.open(fr / sid / f"m_{dn}_{k % 4}.png").convert("RGBA")), ((k % 2) * 100, 205 + (k // 2) * 96))
        ImageDraw.Draw(im).text((4, 388), sid, fill=(150, 190, 210, 255), font=font)
        cells.append(im)
    cols = 7
    rows = (len(cells) + cols - 1) // cols
    extra = [(k, c, sorted((fr / k).glob("*.png"))) for k, c in (("tiles", 64), ("props", 128)) if (fr / k).exists()]
    W = cols * 200
    H = rows * 400 + 10
    for _, c, fl in extra:
        per = (W - 8) // (c + 10)
        H += ((len(fl) + per - 1) // per) * (c + 22)
    sheet = Image.new("RGBA", (W, H), BG)
    for i, c in enumerate(cells):
        sheet.paste(c, ((i % cols) * 200, (i // cols) * 400))
    y = rows * 400 + 10
    dr = ImageDraw.Draw(sheet)
    for k, c, fl in extra:
        x = 4
        for f in fl:
            if x + c > W:
                x, y = 4, y + c + 22
            sheet.alpha_composite(Image.open(f).convert("RGBA").resize((c, c), Image.LANCZOS), (x, y))
            dr.text((x, y + c + 3), f.stem[:12], fill=(150, 190, 210, 255), font=font)
            x += c + 10
        y += c + 22
    # divers
    sheet.convert("RGB").save(png)
    print("contact", png, sheet.size)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "contact":
        contact(a[1], a[2], a[3].split(","))
    else:
        main(a[0], a[1], set(a[2].split(",")) if len(a) > 2 else None)
