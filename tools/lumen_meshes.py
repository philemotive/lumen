"""Build Lumen's swimming meshes. Run with Blender in background mode.

    blender -b --factory-startup --python-exit-code 1 -P tools/lumen_meshes.py

Pass -- /path/to/creatures.blend to also save an editable studio scene.
Open that file with blender -b and pass -- --from-scene to export mesh edits.
The game animates these rest poses, including the free edges of the oral arms,
in its vertex shader. One packed vertex buffer serves all the animals.
"""
import math
import random
import struct
import sys
from math import cos, sin, pi
from pathlib import Path

import bpy


TAU = 2 * pi
OUT = Path(__file__).resolve().parents[1] / "static" / "lumen.bin"
parts = []


def part(name, color, offset=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    parts.append((material, offset, [], [], []))


def grid(cols, rows, point, seed=0):
    """Parametric patch. U and V are local coordinates for light and motion."""
    _, _, verts, faces, params = parts[-1]
    for j in range(rows + 1):
        for i in range(cols + 1):
            u, v = i / cols, j / rows
            x, y, z = point(u, v)
            a = len(verts)
            verts.append((x, -z, y))  # Blender is Z-up
            params.append((seed, u, v))
            if i and j:
                faces.append((a - cols - 2, a - 1, a, a - cols - 1))


def lens(x, y, z, width, height, depth, seed=0):
    def point(u, v):
        t, a = TAU * (u - .5), pi * (.002 + .996 * v)
        return x + width * sin(a) * sin(t), y + height * cos(a), z + depth * sin(a) * cos(t)
    grid(16, 10, point, seed)


def jelly():
    rng = random.Random(712)
    part("Shell jelly | fishing filaments", (.93, .26, .32))
    for i in range(34):
        a = TAU * i / 34
        length = rng.uniform(1.4, 3.68)
        phase = rng.random()

        def thread(u, v):
            t = a + .2 * sin(v * 8 + a)
            y = v * length
            r = (.86 - .26 * v + .12 * sin(y * 6 + a) * v)
            return (r * sin(t) + (u - .5) * .009, .075 - y, r * cos(t))
        grid(1, 68, thread, phase)

    part("Shell jelly | oral arms", (1, .41, .18))
    for i in range(7):
        a = TAU * i / 7
        length = rng.uniform(1.45, 2.6)

        def frill(u, v):
            k = 2 * u - 1
            y = length * v
            b = a + y * 4 + .54 * sin(y * 8 + a)
            fold = y * 32 + 2.6 * sin(y * 11 + a) + k * 1.8
            span = (.176 - .15 * v) * k * (1 + .26 * sin(fold))
            radial = .32 + .115 * sin(b) + .05 * sin(b * 2)
            return (radial * sin(a) + span * cos(b),
                    .1 - y + .04 * k * k * cos(fold),
                    radial * cos(a) + span * sin(b))
        grid(6, 94, frill, i / 7)

    part("Shell jelly | light organs", (1, .72, .15))
    lens(0, .22, 0, .49, .31, .49)
    for i in range(12):
        a = i * TAU / 12
        lens(.45 * sin(a), .16, .45 * cos(a), .126, .26 if i % 2 else .21, .126, i / 12)

    part("Shell jelly | fluted bell", (1, .164, .25))

    def bell(u, v):
        t = TAU * (u - .5)
        r = sin(v * 1.71) * (1 + .016 * v * cos(12 * t) + .018 * v**7 * cos(36 * t))
        y = .91 * cos(v * 1.71) + .124 + v**7 * (.053 * sin(12 * t) + .017 * cos(36 * t))
        return r * sin(t), y, r * cos(t)
    grid(180, 39, bell)


def ray():
    part("Modal ray | pectoral fins", (.05, .6, .72), 3)

    def foil(u, v):
        s = 2 * v - 1
        k = abs(s)
        a = TAU * u
        # A raised spine blends into the razor-thin tips of the wings.
        front = .38 - .18 * sin(k * pi) + .022 * k
        back = -.58 * (1 - k)**1.35 + .402 * k**5
        x = (front + back + cos(a) * (front - back)) * .5
        z = (.115 * math.exp(-k*k * 21) + .046 * (1 - k)) * sin(a)
        return x, s, z
    grid(40, 74, foil)

    part("Modal ray | cephalic lobes and tail", (.24, .93, .89), 3)
    for side in (-1, 1):
        def lobe(u, v):
            r = .044 * (1 - .9 * v)
            return (.28 + .32 * v, side * (.14 + .04 * sin(v * 7)) + r * cos(u * TAU),
                    .01 + .046 * sin(v * 5) + r * sin(u * TAU))
        grid(8, 18, lobe, .5)

    def tail(u, v):
        r = .031 * (1 - v)**2 + .003
        return -.43 - .98 * v, r * sin(u * TAU), r * cos(u * TAU)
    grid(8, 40, tail)

    part("Modal ray | eyes", (.008, .016, .05), 3)
    for side in (-1, 1):
        lens(.225, .149 * side, .081, .046, .044, .044)


# The smaller animals use a single draw call per species. The phase marks
# body, membrane, arm or eye. The shader schools the fish and pairs the squid.
SKIN, FIN, ARM, EYE = 0, .25, .5, 1


def squid():
    part("Pane squid", (.61, .28, .99), 5)

    def mantle(u, v):
        a = TAU * u
        r = .257 * sin(v * 2.44 + .006)**.82
        return r * sin(a), .99 - v, r * cos(a)
    grid(32, 25, mantle)
    lens(0, -.07, 0, .254, .22, .23)
    for side in (-1, 1):
        def wing(u, v):
            span = sin(v * pi)**.83
            return (side * (.03 + .71 * u * span), .92 - v * .94 - .19 * u,
                    -.035 - .17 * u * span)
        grid(12, 24, wing, FIN)
        lens(.143 * side, -.075, .17, .071, .076, .071, EYE)
    for i in range(10):
        a = TAU * i / 10
        length = 1.5 if i in (2, 8) else .74 + .18 * sin(7 * i)

        def arm(u, v):
            r = .028 * (1 - .92 * v)
            if length > 1:
                r += .028 * math.exp(-((v - .91) * 22)**2)
            spread = .111 + .24 * v
            return (spread * sin(a) + r * sin(TAU * u), -.18 - length * v,
                    spread * cos(a) + r * cos(TAU * u))
        grid(7, 24, arm, ARM)


def swimmers(whale):
    if whale:
        part("Branch whale", (.17, .42, .98), 10)
    else:
        part("Packet shoal", (.98, .36, .12), 7)

    def body(u, v):
        a = TAU * u
        if whale:
            r = .73 * sin(v * pi + .001 * (1 - 2*v))**.45 * (1 - v)**.92 + .048 * v
            return -1.55 + 2.98 * v, r * sin(a) + .11 * v, .88 * r * cos(a)
        r = .182 * sin(pi * v)**.72 * (1 - .64 * v) + .029 * v
        return -.43 + .82 * v, r * sin(a), .67 * r * cos(a)
    grid(32 if whale else 14, 42 if whale else 16, body)

    def flukes(u, v):
        k = 2 * u - 1
        extent = abs(k)
        width = .074 + v * (.27 + .21 * v)
        x = 1.31 + v * (.37 + .31 * extent) - .21 * extent * v * (1 - v)
        return x, width * k + v * .1, width * k * .65 + .08 * sin(v * pi)
    scale = 1 if whale else .26
    grid(16, 8, lambda u, v: tuple(p * scale for p in flukes(u, v)), FIN)

    def dorsal(u, v):
        return ((.14 + .48 * u + .13 * v) * scale, (.16 + .42 * v * sin(u*pi)**.54) * scale,
                .06 * scale * v)
    grid(14, 5, dorsal, FIN)
    for side in (-1, 1):
        def flipper(u, v):
            return ((-.62 + .61 * v + .45 * u * (1 - v)) * scale,
                    (-.11 - .83 * v**1.25) * scale,
                    side * (.31 + .62 * v - .11 * u) * scale)
        grid(9, 15, flipper, FIN)
        if whale:
            lens(-.99, .015, side * .386, .055, .052, .043, EYE)
        else:
            lens(-.235, .026, side * .082, .041, .041, .036, EYE)


def eel():
    part("Pointer eel", (.91, .21, .51), 13)

    def body(u, v):
        a = TAU * u
        r = .215 * (1 - .97 * v)
        return r * sin(a), .69 - v * 2.21, r * cos(a)
    grid(24, 72, body)
    lens(0, .77, 0, .279, .277, .258)
    for side in (-1, 1):
        def crest(u, v):
            r = (.17 + .225 * u + .04 * u * sin(61 * v)) * (1 - v)
            return side * r, .69 - 2.21 * v, -.09 * (1 - v)
        grid(5, 76, crest, FIN)

        def fan(u, v):
            spread = .18 + .52 * u * sin(pi * v)**.66
            return side * spread, .94 - .39 * v + .13 * u * u, -.13 * u
        grid(10, 18, fan, FIN)
        lens(.139 * side, .807, .209, .047, .049, .042, EYE)

        def feeler(u, v):
            return (side * (.12 + v * .56) + .012 * sin(u * TAU),
                    .93 + .23 * v + .07 * sin(v * 5), .1 + .012 * cos(u * TAU))
        grid(6, 14, feeler, ARM)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    jelly()
    ray()
    squid()
    swimmers(False)
    swimmers(True)
    eel()
    for index, (material, offset, coords, faces, params) in enumerate(parts):
        mesh = bpy.data.meshes.new(material.name)
        mesh.from_pydata(coords, [], faces, shade_flat=False)
        mesh.materials.append(material)
        obj = bpy.data.objects.new(material.name, mesh)
        obj["lumen_part"] = index
        obj.location.x = offset
        bpy.context.scene.collection.objects.link(obj)
        uv = mesh.uv_layers.new(name="Light")
        for loop in mesh.loops:
            uv.data[loop.index].uv = params[loop.vertex_index][1:]
        phase = mesh.attributes.new("Phase", "FLOAT", "POINT")
        phase.data.foreach_set("value", [p[0] for p in params])
        mesh.update()

    # Frame the full cast from the front when the file opens in Blender.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.shading.color_type = "MATERIAL"
                region = space.region_3d
                region.view_perspective = "ORTHO"
                region.view_rotation = (math.sqrt(.5), math.sqrt(.5), 0, 0)
                region.view_location = (6.4, 0, -.85)
                region.view_distance = 11


def export():
    vertices = bytearray()
    indices = bytearray()
    table = bytearray()
    count = 0
    objects = sorted((o for o in bpy.context.scene.objects if "lumen_part" in o), key=lambda o: o["lumen_part"])
    if [o["lumen_part"] for o in objects] != list(range(11)):
        raise ValueError("Expected the 11 original Lumen mesh parts")
    for obj in objects:
        # Object transforms arrange the studio only. The game places the
        # animals independently and always reads local mesh coordinates.
        mesh = obj.data
        uv = mesh.uv_layers["Light"].data
        phase = mesh.attributes["Phase"].data
        coords = [None] * len(mesh.vertices)
        for loop in mesh.loops:
            i = loop.vertex_index
            point = tuple(uv[loop.index].uv)
            if coords[i] is not None and coords[i] != point:
                raise ValueError(f"{obj.name} needs a split vertex at UV seam {i}")
            coords[i] = point
        mesh.calc_loop_triangles()
        # LMN1 uses 14 bytes per vertex. Store position in units of 1/8192,
        # a signed normal, wave phase and two normalised texture coordinates.
        for vert in mesh.vertices:
            seed = phase[vert.index].value
            u, v = coords[vert.index]
            x, z, y = vert.co
            nx, nz, ny = vert.normal
            vertices.extend(struct.pack("<3h3bB2H", *[round(f * 8192) for f in (x, y, -z)],
                                        *[round(f * 127) for f in (nx, ny, -nz)],
                                        round(seed * 255), round(u * 65535), round(v * 65535)))
        table.extend(struct.pack("<I", len(mesh.loop_triangles) * 3))
        for tri in mesh.loop_triangles:
            indices.extend(struct.pack("<3H", *(i + count for i in tri.vertices)))
        count += len(mesh.vertices)
    header = struct.pack("<4sII", b"LMN1", count, len(objects))
    OUT.write_bytes(header + table + vertices + indices)
    print(f"{OUT.name} • {count:,} vertices • {len(indices) // 6:,} triangles • {OUT.stat().st_size:,} bytes")


args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if args != ["--from-scene"]:
    build()
    if args:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[0]).resolve()), compress=True)
export()
