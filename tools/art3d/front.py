"""The shop from the street: a rounded glass corner, orange columns full of holes and a wavy ribbon of light. And our tuk-tuk.

Blender writes three renders: what lies behind the glass, everything else, and the tuk-tuk. `picture` puts them together.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

SHEET = (-352, 0, 704, 448)
GROW = 1.4  # the tuk-tuk is modelled small, then enlarged before the render
RIDE = (-86, -22, 172, 178)
FACE, KERB, PAVE = 290, 150, 4  # the glass, the edge of the pavement and its height
CORNER, ROUND = 14, 84
SILL, HEAD, TOP = 16, 146, 206
DOOR = (92, 160)
COLUMNS = (62, 166)
LAMPS = [(-40, 320, 120), (60, 320, 120), (130, 300, 130), (230, 320, 120), (330, 320, 120), (-170, 236, 150)]


def path(out=0.0, step=7):
    """The line of the glass seen from above, from the right edge round the corner to the back. `out` moves it towards the street."""
    r = ROUND + out
    pts = [(x, FACE - out) for x in range(460, CORNER, -step)]
    n = 16
    pts += [(CORNER + r * math.cos(math.radians(270 - 90 * i / n)), FACE + ROUND + r * math.sin(math.radians(270 - 90 * i / n))) for i in range(n + 1)]
    return pts


def wave(s, high=0):
    return HEAD + 9 + high + 7 * math.sin(s / 46 + 0.6 + high * 0.05) + 3.4 * math.sin(s / 19)


def lengths(pts):
    s, out = 0, [0]
    for a, b in zip(pts, pts[1:]):
        s += math.dist(a, b)
        out.append(s)
    return out


def ribbon(mat, pts, low, high, bias=0.0, smooth=True):
    """A wall that follows a line on the ground. `low` and `high` give its edges."""
    from kit import mesh

    n = len(pts)
    v = [(x, y, z) for (x, y), z in zip(pts, low)] + [(x, y, z) for (x, y), z in zip(pts, high)]
    return mesh(v, [(i + 1, i, n + i, n + i + 1) for i in range(n - 1)], mat, smooth, bias)


def behind():
    """Sky, the room behind the glass, and nothing that casts a shadow outside."""
    from room import shell
    from kit import ball, box, bush, cyl, disc, lathe, mesh, quad, tube
    from room import plate, round_rect
    from things import cup

    quad("skyglow", [(-460, 420, -120), (460, 420, -120), (460, 420, 640), (-460, 420, 640)])
    for cx, cz, s in ((-262, 214, 1.1), (-96, 176, 0.8), (-10, 238, 1.0), (196, 222, 1.3), (330, 240, 0.9)):
        for dx, dz, r in ((-22, 0, 9), (-8, 5, 13), (9, 3, 11), (23, 0, 7)):
            disc("cloud", cx + dx * s, 419, cz + dz * s, r * s, 0.2)
        for dx, r in ((-26, 6), (-15, 8), (-3, 9), (9, 9), (20, 7), (28, 5)):
            disc("cloudlow", cx + dx * s, 418.6, cz - 2 * s, r * s, 0.2)
    back = FACE + 74
    box("wallwarm", -80, back, 0, 560, 4, 186)
    box("greystone", -80, back - 2, 0, 560, 2, 52)
    box("stonefloor", -80, FACE - 1, PAVE - 4, 560, 80, 4)
    # Lit niches with jars, and the counter below them.
    for x0, x1 in ((186, 236), (244, 312)):
        plate("cream", round_rect(x0 - 3, 84, x1 + 3, 122, 8), back - 4, 2)
        plate("nichelight", round_rect(x0, 87, x1, 119, 6), back - 4.6, 0.4)
        for i, x in enumerate(range(x0 + 8, x1 - 4, 12)):
            m = ("tea", "green", "blossom", "mango", "teal")[(i + x0) % 5]
            lathe(m, x, back - 9, 88, [(4, 0), (4, 12)])
            lathe("wood", x, back - 9, 100, [(4.2, 0), (4.2, 3)])
    box("slab", 176, back - 40, 44, 160, 26, 5)
    box("orange", 178, back - 38, PAVE, 156, 22, 40)
    for i in range(12):
        disc("hole", 186 + i * 13, back - 38.4, 34, 3.8, 0.3)
        disc("hole", 186 + i * 13, back - 38.4, 21, 3.8, 0.3)
    for i, tea in enumerate(("tea", "green", "pink")):
        cup(200 + i * 18, back - 30, 49, tea)
    x, y = 262, FACE + 16
    # The same stool as inside.
    lathe("stoolgreen", x, y, PAVE, [(13, 0), (13, 1.2), (5, 3), (2, 5), (1.7, 5), (1.7, 44)])
    lathe("stoolgreen", x, y, 48, [(6, 0), (13, 2), (15, 5), (14.4, 7)])
    shell("stoolgreen", x, y, 51, 14, 21, 48, 170)
    # A round bench with a tree, by the rounded corner.
    lathe("leather", 4, FACE + 46, PAVE, [(40, 0), (42, 4), (42, 20), (39, 24), (24, 24)], squash=0.62)
    lathe("leather", 4, FACE + 54, PAVE + 20, [(27, 0), (28, 18), (24, 21), (20, 18)], squash=0.62)
    bush("moss", 4, FACE + 54, 42, 22, 90, 9, 7, 3, 0.35)
    for i, (dx, h) in enumerate(((-16, 62), (0, 78), (15, 58))):
        tube("bark", [(4 + dx * 0.2, FACE + 54, 40), (4 + dx * 0.7, FACE + 54, 40 + h * 0.6), (4 + dx, FACE + 54, 40 + h)], 1.2)
        bush("leaf", 4 + dx, FACE + 52, 44 + h, 14, 70, 10, 6, 40 + i, 0.8)
    for x in (-34, 60, 214, 300):
        tube("steel", [(x, FACE + 34, 128), (x, FACE + 34, 220)], 0.7)
        lathe("orange", x, FACE + 34, 112, [(14, 0), (13, 4), (8, 10), (3, 13), (3, 17)])
        lathe("glowwarm", x, FACE + 34, 110.6, [(7, 0), (9, 1.4)])


def chair(x, y, z, face):
    from kit import lathe, tube
    from room import shell

    for sx in (-1, 1):
        for sy in (-1, 1):
            tube("steel", [(x + sx * 8, y + sy * 8, z + 27), (x + sx * 11, y + sy * 11, z)], 1.1)
    lathe("orange", x, y, z + 26, [(9, 0), (13, 2), (14, 4), (13, 5)])
    shell("orange", x, y, z + 28, 13, 25, face, 215)


def street():
    """The road, the pavement and the houses across the corner."""
    from kit import box, bush, disc, lathe, mesh, quad, tube

    box("stone", -460, -90, -3, 920, KERB + 90, 3, -1.6)
    for i in range(10):
        quad("cream", [(-420 + i * 96, 62, 0.2), (-372 + i * 96, 62, 0.2), (-368 + i * 96, 70, 0.2), (-416 + i * 96, 70, 0.2)], -0.8)
    # The pavement runs up to the glass and on round the corner.
    edge = [p for p in path(-1) if p[1] <= 372]
    ring = [(-460, KERB), (460, KERB)] + edge + [(-460, 372)]
    mesh([(x, y, PAVE) for x, y in ring], [tuple(range(len(ring)))], "stonefloor", False, 0.4)
    box("cream", -460, KERB - 7, -3, 920, 7, PAVE + 3, -0.5)
    # A low hedge, and houses in the colours of the view from our own window.
    y = 366
    for i, (x, w, h, m) in enumerate(((-366, 52, 132, "enamel"), (-314, 44, 170, "blossom"), (-270, 60, 122, "mango"), (-210, 46, 156, "cream"), (-164, 50, 118, "tangerine"), (-114, 60, 146, "enamel"))):
        box(m, x, y, 0, w, 6, h)
        box("cream", x - 1, y - 2, h, w + 2, 9, 4)
        for r in range(int((h - 52) / 22)):
            for c in range(int(w / 15)):
                bx = x + 6 + c * 15
                box("cream", bx - 1, y - 1, 53 + r * 22, 9, 1, 14)
                box("homelight" if (r * 3 + c + i) % 3 else "blue", bx, y - 1.4, 54 + r * 22, 7, 0.6, 12)
        for a in range(w // 6):
            box(("red", "white")[a % 2] if i % 2 else ("teal", "white")[a % 2], x + a * 6, y - 8, 40, 6, 9, 5)
        box("homelight", x + 5, y - 1, 8, w - 10, 0.6, 30)
    for i in range(12):
        bush("leaf", -350 + i * 24, 344, 13, 15, 60, 9, 6, 60 + i, 0.7)
    box("cream", -460, 332, PAVE, 386, 5, 9)
    # A street tree in a round bed.
    x, y = -262, 262
    lathe("cream", x, y, PAVE, [(26, 0), (27, 8), (22, 8), (22, 5)])
    lathe("soil", x, y, PAVE + 4, [(22, 0), (22, 2)])
    for i, (dx, h) in enumerate(((-26, 104), (-6, 128), (18, 112), (34, 92))):
        tube("bark", [(x + dx * 0.1, y, 8), (x + dx * 0.35, y, h * 0.45), (x + dx, y - 2, h)], 1.8)
        for j in range(4):
            t = 0.55 + j * 0.16
            bush("leaf", x + dx * t + (j % 2 * 2 - 1) * 8, y - 3, h * t + 8, 15, 54, 10, 6, 80 + i * 5 + j, 0.75, 0.2)
    bush("leaf", x, y, 14, 18, 60, 9, 5, 33, 0.4)


def facade():
    from kit import ball, box, bush, disc, lathe, leaf, mesh, tube
    from room import big_leaves, plate, round_rect
    from things import cup, stand

    line = path()
    s = lengths(line)
    gap = lambda p: COLUMNS[0] < p[0] < COLUMNS[1] + 24 and p[1] <= FACE + 1
    # A stone sill, slim posts, a rail, and the glass between them.
    sill = path(4)
    solid = [p for p in sill if not gap(p)]
    for part in ([p for p in solid if p[0] > COLUMNS[1]], [p for p in solid if p[0] < COLUMNS[0] + 1]):
        ribbon("greystone", part, [PAVE] * len(part), [SILL] * len(part))
        inner = [(x + (0 if y < FACE else (CORNER - x) * 0.12), y + 6) for x, y in part]
        n = len(part)
        mesh([(x, y, SILL) for x, y in part] + [(x, y, SILL) for x, y in inner], [(i + 1, i, n + i, n + i + 1) for i in range(n - 1)], "cream", False)
        tube("cream", [(x, y, SILL) for x, y in part], 1.4)
        tube("cream", [(x, y, 104) for x, y in part], 1.5)
    marks = [434, 386, 338, 290, 242]
    posts = [(x, FACE - 1) for x in marks]
    r = ROUND + 1
    posts += [(36, FACE - 1)] + [(CORNER + r * math.cos(math.radians(a)), FACE + ROUND + r * math.sin(math.radians(a))) for a in (268, 246, 225, 205, 188)]
    for x, y in posts:
        box("cream", x - 1.8, y - 1.8, SILL, 3.6, 3.6, HEAD + 10 - SILL)
    # The plaster band over the glass. Its lower edge is a wave with light along it.
    out = path(17)
    so = lengths(out)
    low, mid = [wave(q) for q in so], [wave(q, 26) for q in so]
    ribbon("wall", out, low, [TOP - 3] * len(out), 0.6)
    n = len(out)
    mesh([(x, y, z) for (x, y), z in zip(out, low)] + [(x, y, HEAD + 6) for x, y in path(-2)[: n]], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "wall", True)
    tube("led", [(x, y - 0.8, z + 4) for (x, y), z in zip(path(18), low)], 1.7)
    tube("led", [(x, y - 0.8, z + 4) for (x, y), z in zip(path(18), mid)], 1.2)
    tube("cream", [(x, y, TOP - 2) for x, y in path(16)], 4.2)
    # A roof garden behind the rim.
    top, inner = path(14), path(-44)
    n = min(len(top), len(inner))
    mesh([(x, y, TOP - 1) for x, y in top[:n]] + [(x, y, TOP - 1) for x, y in inner[:n]], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "moss", False)
    for i, (x, y) in enumerate(path(-10, 15)):
        if x < 420 and y < 372:
            bush("leaf", x, y + 6, TOP + 6 + (i * 7 % 5) * 2, 15 + (i * 5 % 4) * 2, 46, 11, 7, 200 + i, 0.7)
    for i, x in enumerate((30, 118, 236, 330)):
        bush("mossball", x, FACE + 24, TOP + 14, 17, 60, 10, 8, 300 + i, 0.7)
    # Orange columns full of round holes, on both sides of the door.
    y, w = FACE - 24, 24
    for x in COLUMNS:
        box("orange", x, y, PAVE, w, 26, TOP - 6 - PAVE)
        for row in range(16):
            for c in range(2):
                hx, hz = x + 6.6 + c * 10.8, 13 + row * 12
                if hz > TOP - 14:
                    continue
                disc("hole", hx, y - 0.3, hz, 4.1, 0.3)
                mesh([(hx - 3.6, y - 0.5, hz - 1.6), (hx, y - 0.5, hz - 4.1), (hx + 3.6, y - 0.5, hz - 1.6), (hx, y - 0.5, hz - 2.6)], [(0, 1, 2, 3)], "orange", False, 1.2)
    # The door, its step and a striped mat.
    x0, x1 = DOOR
    for x in (x0 - 6, x1):
        box("slab", x, FACE - 5, PAVE, 6, 6, 136)
    box("slab", x0 - 6, FACE - 5, 134 + PAVE, x1 - x0 + 12, 6, 7)
    for x in (x0, (x0 + x1) / 2 - 2, x1 - 4):
        box("orange", x, FACE - 3, PAVE, 4, 4, 134)
    for z in (PAVE, 46, 130):
        box("orange", x0, FACE - 3, z, x1 - x0, 4, 9 if z == PAVE else 5)
    for x in ((x0 + x1) / 2 - 7, (x0 + x1) / 2 + 5):
        tube("cream", [(x, FACE - 7, 54), (x, FACE - 7, 86)], 1.2)
    plate("cream", round_rect(x0 + 8, 92, x0 + 30, 106, 3), FACE - 6, 1)
    for i, a in enumerate((11, 16, 21)):
        box("tealdeep", x0 + a, FACE - 7, 97, 3.4, 0.6, 4)
    box("cream", x0 - 12, FACE - 34, PAVE, x1 - x0 + 24, 30, 2)
    for i in range(6):
        box(("orange", "cream")[i % 2], x0 + 4 + i * 10, FACE - 58, PAVE, 10, 20, 0.8)
    # Our round sign: the sun and the tuk-tuk's face.
    cx, cz = (x0 + x1) / 2, 180
    fy = FACE - 22
    disc("cream", cx, fy - 2, cz, 34, 5)
    disc("mango", cx, fy - 3, cz, 30, 1)
    for i in range(8):
        a = i * math.tau / 8
        mesh([(cx, fy - 3.6, cz), (cx + 29.6 * math.cos(a), fy - 3.6, cz + 29.6 * math.sin(a)), (cx + 29.6 * math.cos(a + 0.39), fy - 3.6, cz + 29.6 * math.sin(a + 0.39))], [(0, 1, 2)], "lemon:5:", False)
    tube("led", [(cx + 32 * math.cos(q * math.tau / 60), fy - 4, cz + 32 * math.sin(q * math.tau / 60)) for q in range(60)], 1.4, True)
    put = lambda m, a, b, c, d, r, k: plate(m, round_rect(cx + a, cz + b, cx + c, cz + d, r, 4), fy - 5 - k, 1)
    put("tealdeep", -15, -13, 15, 17, 7, 0)
    put("cream", -12, 4, 12, 14, 4, 1)
    put("blue", -10, 5.4, 10, 12.8, 3, 2)
    put("cream", -15, -2, 15, 1.6, 1.4, 1)
    for q in (-1, 1):
        disc("glowwarm", cx + q * 10, fy - 7, cz - 6, 3.4, 1)
        put("black", q * 11.5 - 2.6, -19, q * 11.5 + 2.6, -12, 1.4, 0)
    put("black", -3.4, -20, 3.4, -6, 2.6, 2)
    # Planters under the glass.
    for x, w, seed in ((-2, 50, 1), (206, 62, 2), (300, 60, 3)):
        box("orange", x, FACE - 24, PAVE, w, 15, 15)
        box("cream", x - 1, FACE - 25, PAVE + 15, w + 2, 17, 2.4)
        for i in range(w // 9):
            bush("bigleaf" if i % 2 else "leaf", x + 6 + i * 9, FACE - 17, 28, 9, 36, 13, 6, seed * 20 + i, 0.8)
    for x in (58 - 20, 212):
        lathe("cream", x, FACE - 48, PAVE, [(8, 0), (11, 22), (12.6, 22.4), (12.6, 26), (10, 26), (10, 22)])
        big_leaves(x - 10, x + 10, FACE - 48, 28, 6, 44)
    # A table in the sun.
    x, y = 268, 214
    lathe("steel", x, y, PAVE, [(13, 0), (13, 1.6), (3, 4), (3, 36)])
    lathe("marble", x, y, PAVE + 37, [(25, 0), (26, 1.2), (26, 3.6)], 60)
    cup(x - 9, y - 4, PAVE + 40.6)
    cup(x + 9, y + 3, PAVE + 40.6, "green")
    chair(x - 42, y + 8, PAVE, 0)
    chair(x + 42, y + 8, PAVE, 180)
    # The board with today's tea.
    x, y = 14, 214
    lean = lambda a, b, d=0.0: (x + a, y - 13 + b * 0.3 - d, PAVE + b * 0.95)
    mesh([(x - 15, y + 12, PAVE), (x + 15, y + 12, PAVE), lean(15, 46), lean(-15, 46)], [(3, 2, 1, 0)], "wood", False, -1)
    for m, a, b0, b1, d in (("slab", 17, 0, 49, 0), ("board", 14, 6, 46, 0.6)):
        mesh([lean(-a, b0, d), lean(a, b0, d), lean(a, b1, d), lean(-a, b1, d)], [(0, 1, 2, 3)], m, False)
    mesh([lean(-6, 15, 1), lean(6, 15, 1), lean(8, 31, 1), lean(-8, 31, 1)], [(0, 1, 2, 3)], "tea", False, 0.8)
    mesh([lean(-8.6, 31, 1.2), lean(8.6, 31, 1.2), lean(8.6, 35, 1.2), lean(-8.6, 35, 1.2)], [(0, 1, 2, 3)], "chalk", False)
    tube("chalk", [lean(2, 34, 1.4), lean(5, 42, 1.4)], 0.9)
    for b, a in ((11, 9), (8, 5)):
        tube("chalk", [lean(-a, b, 1), lean(a, b, 1)], 0.6)


def lights():
    """A lamp post, and bulbs strung from it to the shop."""
    from kit import ball, lathe, tube

    x, y = -170, 236
    lathe("tealdeep", x, y, PAVE, [(9, 0), (9, 3), (4, 7), (2.4, 12), (2.4, 150)])
    lathe("tealdeep", x, y, 154, [(3, 0), (11, 6), (12, 8)])
    ball("glowwarm", x, y, 170, 9)
    lathe("tealdeep", x, y, 178, [(10, 0), (3, 6), (0.6, 10)])
    ends = ((x, y, 158), (CORNER - 58, FACE + 6, 196))
    rope = [tuple(ends[0][k] + (ends[1][k] - ends[0][k]) * t - (26 * math.sin(math.pi * t) if k == 2 else 0) for k in range(3)) for t in [i / 24 for i in range(25)]]
    tube("black", rope, 0.6)
    for i in range(2, 24, 3):
        a, b, c = rope[i]
        ball("glowwarm", a, b - 0.6, c - 4, 3)


def branches():
    """Out of sight: a tree across the road that dapples the pavement."""
    import bpy
    from kit import MATERIALS, bush

    kept = len(MATERIALS)
    for x, y, z, r in ((-520, -40, 330, 60), (-330, -120, 420, 44)):
        bush("leaf", x, y, z, r, 90, 42, 22, 5)
    for ob in bpy.data.objects:
        if ob.pass_index > kept:
            ob.visible_camera = False


def tuktuk(turn):
    """Our tuk-tuk, driving to the right. `turn` turns the wheels."""
    from kit import ball, box, disc, lathe, mesh, tube
    from room import plate, round_rect

    def hull(mat, outline, y0, y1, bias=0.0):
        n = len(outline)
        v = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
        mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat, False, bias)

    wide = 21
    hull("teal", [(-52, 13), (30, 13), (47, 16), (55, 22), (54, 31), (44, 37), (35, 39), (29, 16), (2, 16), (0, 41), (-48, 41), (-54, 34)], -wide, wide)
    for a, b, m in ((29, 32.6, "cream"), (25, 28, "orange")):
        hull(m, [(-53.6, a), (1.6, a), (1.6, b), (-53.8, b)], -wide - 0.6, -wide + 0.4)
    hull("orange", [(33, 26.6), (54.6, 25.4), (54.6, 28.4), (34, 30)], -wide - 0.6, -wide + 0.4)
    # The driver's seat.
    hull("red", [(1, 17), (15, 17), (16, 36), (6, 37), (4, 58), (0, 58)], -10, 10, -0.3)
    for x, lean in ((-5, 0), (34, -8)):
        for y in (-wide + 2, wide - 2):
            tube("tealdeep", [(x, y, 36), (x + lean, y, 106)], 1.5)
    mesh([(38, -wide + 4, 40), (38, wide - 4, 40), (26, wide - 4, 101), (26, -wide + 4, 101)], [(0, 1, 2, 3)], "glass", False)
    # The roof, in stripes, with a fringe.
    r0, r1, n = -12, 36, 4
    for i in range(n):
        x0, x1 = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
        arch = [(wide + 4) * (q / 5 - 1) for q in range(11)]
        top = lambda y: 114 - 7 * (y / (wide + 4)) ** 2
        v = [(x, y, top(y)) for x in (x0, x1) for y in arch]
        m = ("orange", "cream")[i % 2]
        mesh(v, [(q, 11 + q, 12 + q, q + 1) for q in range(10)], m, True)
        mesh([(x0, -wide - 4, 107), (x1, -wide - 4, 107), (x1, -wide - 4.6, 102), ((x0 + x1) / 2, -wide - 4.6, 99.4), (x0, -wide - 4.6, 102)], [(4, 3, 2, 1, 0)][::1], m, False, -0.4)
        mesh([(x0, -wide - 4.1, 107), (x1, -wide - 4.1, 107), (x1, -wide - 4.7, 102), ((x0 + x1) / 2, -wide - 4.7, 99.4), (x0, -wide - 4.7, 102)], [(0, 1, 2, 3, 4)], m, False, -0.4)
    tube("cream", [(r0, y, 114 - 7 * (y / (wide + 4)) ** 2) for y in arch], 1.3)
    tube("cream", [(r1, y, 114 - 7 * (y / (wide + 4)) ** 2) for y in arch], 1.3)
    ball("glowwarm", 54, -7, 30, 4)
    ball("cream", 52.6, -7, 30, 4.6)
    tube("iron", [(38, 0, 32), (32, 0, 57)], 1.3)
    tube("black", [(33, 10, 57), (32, 0, 58), (29, -9, 57), (24, -13, 55)], 1.5)
    for x, y in ((-34, -wide - 1), (42, -9), (-34, wide - 5)):
        lathe_wheel(x, y, turn)
    cargo()


def cargo():
    """The biggest iced tea in town, tied down in the back."""
    from kit import ball, box, disc, lathe, tube
    from room import plate, round_rect

    x, z = -29, 41
    box("slat", -51, -19, z, 45, 38, 2)
    for y in (-19.6, 18):
        for h in (6, 11):
            box("cream", -52, y, z + h, 46, 1.6, 2.4)
        for px in (-52, -30, -9):
            box("cream", px, y, z, 2.6, 1.8, 13)
    lathe("tea:4.6:", x, 0, z + 2, [(13, 0), (13.8, 1), (18, 36)])
    lathe("tea:6.6:", x, 0, z + 38, [(18, 0), (18.8, 8)])
    for a, h, m in ((-2.3, 20, 0), (-1.0, 26, 0.5), (-1.9, 31, 0.3), (-0.75, 14, 0)):
        k = 13.8 + 4.2 * (h - 1) / 35 - 1.4
        ball("tea:6.2:", x + k * math.cos(a), k * math.sin(a), z + 2 + h, 3.4, 0.9, bias=m)
    lathe("white", x, 0, z + 46, [(20.6, 0), (21, 2), (20, 4), (16.4, 6.6), (14.6, 7), (13, 10.4), (8.6, 12), (7.4, 14.6), (2.6, 16.6), (0.3, 16.8)])
    tube("red", [(x + 5, -3, z + 54), (x + 14, -3, z + 82), (x + 21, -3, z + 84)], 2.2)
    # A paper sleeve with a smiling sun.
    y = -16.4
    disc("cream", x, y - 1, z + 20, 9.4, 1.6)
    disc("mango", x, y - 2, z + 20, 7.4, 1)
    for q in (-1, 1):
        plate("black", round_rect(x + q * 2.8 - 0.8, z + 20.4, x + q * 2.8 + 0.8, z + 23.4, 0.5, 2), y - 3, 0.6)
    tube("black", [(x - 2.6, y - 2.8, z + 17.6), (x, y - 2.8, z + 16), (x + 2.6, y - 2.8, z + 17.6)], 0.7)


# Who drives it: a cap, a clean shirt and long trousers.
RIDER = dict(name="rider", skin=3, build="regular", style="short", hair=("ink", 1), hat=("trucker", "mango", 3), top=("polo", "wall", 5), trim=("teal", 2), legs=("navy", 2), blush=True)
SEAT = (8, 0, 38)


def rider(wave):
    """The driver, modelled into the cab, with both hands on the bar or one of them up to say hello."""
    import random

    import bpy
    import folk
    import pose
    from mathutils import Matrix

    lean, turned, tipped = pose.seat("r")
    before = folk.objects()
    folk.head(RIDER, random.Random("rider"))
    folk.shift(folk.objects() - before, tipped)
    done = folk.objects()
    folk.body(RIDER)
    folk.prints(RIDER)
    folk.shift(folk.objects() - done, lean)
    folk.legs(RIDER)
    # The hand goes up in front of the cup, clear of the cap.
    hello = ((-70, -10, 62), (-74 - wave * 7, -16, 112 - wave * 2), ((-0.12, -0.15, 1), (1, 0, 0.1), 0.34))
    folk.arm(RIDER, -1, lean, *(hello if wave else ((-50, -34, 34), (-20, -84, 50))))
    folk.arm(RIDER, 1, lean, (47, -34, 32), (22, -66, 44))
    folk.shift(folk.objects() - done, turned)
    at = Matrix.Translation([GROW * v for v in SEAT]) @ Matrix.Scale(pose.SEATED, 4)
    for name in folk.objects() - before:
        bpy.data.objects[name].data.transform(at)


def lathe_wheel(x, y, turn):
    from kit import disc, tube

    disc("black", x, y - 3, 11, 11, 7)
    disc("steel", x, y - 3.6, 11, 6.6, 1)
    for q in range(3):
        a = q * math.pi / 3 + turn
        tube("iron", [(x - 6 * math.cos(a), y - 4, 11 - 6 * math.sin(a)), (x + 6 * math.cos(a), y - 4, 11 + 6 * math.sin(a))], 0.7)
    disc("mango", x, y - 4.8, 11, 2, 1)


# Who sits inside: a look, a pose, and where the seat is.
GUESTS = (("crowd-7", "show-r", -24, FACE + 22, 27), ("crowd-8", "sit-l", 30, FACE + 22, 27), ("crowd-6", "sit-b", 262, FACE + 16, 55))


def picture(folder, night, people):
    """The street by day or by night. `people` gives the picture of a guest by look and pose."""
    import numpy as np
    from PIL import Image
    from pixels import noise, paint

    def room(q):
        inside = (q["p"][..., 1] < FACE + 80) & (q["who"] > 0)
        flat = np.isin(q["who"], np.nonzero(np.isin(q["names"], ["glowwarm", "nichelight"]))[0] + 1)
        # The room is lit evenly from its lamps, and gets one clear step darker below them.
        q["level"][inside & ~flat] += np.where(q["p"][..., 2] > 60, 1.6, 0.9)[inside & ~flat] if night else 0.2
        yy, xx = np.indices(inside.shape)
        if night:
            # A few stars, in pairs of sizes.
            sky = q["who"] == np.nonzero(q["names"] == "night")[0][0] + 1
            q["level"][sky & (noise(xx, yy, seed=71) > 0.9985)] += 4.5
            big = noise(xx, yy, seed=72) > 0.9996
            for dy, dx in ((0, 0), (0, 1), (1, 0), (0, -1), (-1, 0)):
                q["level"][sky & np.roll(big, (dy, dx), (0, 1))] += 6 if (dy, dx) == (0, 0) else 3
        shine = np.mod(xx + yy * 0.55, 108)
        q["level"][inside & ((shine < 13) | ((shine > 17) & (shine < 20)))] += 0.9

    time = "evening" if night else "morning"
    swap = {"skyglow": "night", "cloud": "navy:2.6:glow", "cloudlow": "navy:1.8:glow", "homelight": "glowwarm"} if night else {"homelight": "blue", "cloudlow": "blue:6.2:glow"}
    stool = {}

    def inside(q):
        room(q)
        stool["mask"] = np.isin(q["who"], np.nonzero(q["names"] == "stoolgreen")[0] + 1)

    back = paint(np.load(folder / "front-behind.npz"), time, swap, lamps=LAMPS, post=inside)
    # Whoever sits with their back to us has the stool between us and their legs.
    near = np.array(back)
    near[~stool["mask"]] = 0
    for look, act, x, y, z in GUESTS:
        back.alpha_composite(people(look, act), (x + 352 - 34, round(448 - y * 0.5 - z * 0.866) - 68))

    back.alpha_composite(Image.fromarray(near))

    def road(q):
        # The lamps light the pavement, not the road.
        if night:
            at = (q["who"] > 0) & (q["p"][..., 1] < KERB - 7) & (q["p"][..., 2] < 1)
            q["level"][at] = np.where(q["level"][at] > 4.4, 5.2, 1.2)

    back.alpha_composite(paint(np.load(folder / "front.npz"), time, swap, lamps=LAMPS, post=road))
    letters(back, night)
    return back


def letters(im, night):
    """White letters that stand off the plaster and glow, as on the real shop front."""
    import numpy as np
    from PIL import Image
    from pixels import RAMPS

    sys.path.insert(0, str(Path(__file__).parents[1] / "art"))
    import logo

    small = np.pad(logo.word("CTC", 2), 4)
    m = np.repeat(np.repeat(small, 2, 0), 2, 1)
    px = np.array(im)
    h, w = m.shape
    x0, y0 = 598 - w // 2, 158 - h // 2
    area = px[y0 : y0 + h, x0 : x0 + w]
    grow = lambda a, r: np.any([np.roll(a, (dy, dx), (0, 1)) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= r * r + 1], 0)
    if night:
        area[grow(m, 6), :3] = RAMPS["sun"][6]
        area[grow(m, 3), :3] = RAMPS["orange"][6]
    else:
        area[np.roll(m, (4, 3), (0, 1)), :3] = RAMPS["wall"][4]
    area[np.roll(m, (2, 1), (0, 1)), :3] = RAMPS["orange"][3]
    area[m, :3] = RAMPS["white"][8]
    area[m & ~np.roll(m, -1, 0), :3] = RAMPS["wall"][6]
    px[y0 : y0 + h, x0 : x0 + w] = area
    im.paste(Image.fromarray(px))


def ride(folder, name):
    """The tuk-tuk, with a face for its driver."""
    import figure
    import numpy as np
    import pose

    place = pose.move(*(GROW * v / pose.SEATED for v in SEAT)) @ pose.seat("r")[2]
    mood = "happy" if name.startswith("hello") else "neutral"
    return figure.head(np.load(folder / f"{name}.npz"), RIDER, 52 * 0.65, place, pose.SEATED, (mood,))[mood]


if __name__ == "__main__":
    import bpy
    from kit import capture, reset

    out = Path(sys.argv[-1])
    sun = {"morning": (0.62, 0.5, -0.66)}
    if "ride" not in sys.argv:
        reset()
        behind()
        capture(out / "front-behind", SHEET, sun)
        reset()
        street()
        facade()
        lights()
        branches()
        capture(out / "front", SHEET, sun)
    for name, k, wave in (("tuktuk-0", 0, 0), ("tuktuk-1", 1, 0), ("hello-0", 0, 1), ("hello-1", 0, 2)):
        reset()
        tuktuk(k * math.pi / 6)
        for ob in bpy.data.objects:
            if ob.type == "MESH":
                ob.scale = [GROW * v for v in ob.scale]
                ob.location = [GROW * v for v in ob.location]
        rider(wave)
        capture(out / name, RIDE, sun)
