# Lumen bestiary art pipeline

Procedural Blender (Eevee) renders -> WebP atlases in `static/bestiary/` (contract: `docs/bestiary-contract.md`).

```sh
# 1. species params (112 ids, seeded, reproducible)
python3 tools/bestiary/make_species.py

# 2. render frames into a scratch dir (Blender 5.x on PATH)
B="blender -b --factory-startup --python-exit-code 1 -P tools/bestiary/build.py --"
$B species /tmp/fr ids=all            # or ids=fish-01,angler-07 ; add maponly / portonly
$B divers  /tmp/fr                    # player + trainer
$B world   /tmp/fr                    # tiles + props (tilesonly / propsonly / only=silt_0,wreck)

# 3. pack (Pillow + numpy in a venv: python3 -m venv v && v/bin/pip install pillow numpy)
v/bin/python tools/bestiary/pack.py /tmp/fr static/bestiary [id,id,...]   # optional id filter
v/bin/python tools/bestiary/pack.py contact /tmp/fr /tmp/contact.png fish-01,angler-07,player
```

Files: `geo.py` geometry/material/render helpers, `plans.py` the 14 body plans + diver, `world.py` tiles,
`props.py` props, `build.py` Blender entry, `pack.py` shadows (baked in Pillow), seamless tiles, atlases, manifest.
Render cost: about 5 s per species (24 renders), so the full 112 take roughly 10 minutes.

## Item sprites (`items.py`, docs/isaac-items.md)

Renders 27 passive + 5 active item sprites and the pedestal (128 px cells, ~8 s total, one Blender process), then packs
`static/bestiary/items.webp` and adds the `items` entry to the manifest (other entries untouched).

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/bestiary/items.py -- render /tmp/items   # optional 3rd arg: id,id
v/bin/python tools/bestiary/items.py pack /tmp/items static/bestiary
v/bin/python tools/bestiary/items.py contact /tmp/items /tmp/items.png
```
