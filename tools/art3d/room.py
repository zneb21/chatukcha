"""Our tea shop, seen from behind its counter, and every piece of furniture that can stand in it.

The room follows the real place it is a fan of: cream plaster, a wavy ceiling edge with a ribbon of light, cool stone
floor, a rounded glass front with a window bar, and orange columns full of round holes.
"""
import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy
import kit
from kit import arc, ball, box, bush, capture, disc, lathe, leaf, mesh, quad, reset, shoot, tube, vine
from things import arc2, bun, cup, cushion, jar, stand, teapot, tin, tuktuk

W, H = 704, 448
SHEET = (-W // 2, 0, W, H)
BACK = 350
X0, X1 = -460, 460
COUNTER_Z, COUNTER_Y = 60, 92
SUNS = {"morning": (0.62, 0.42, -0.72), "noon": (0.34, 0.46, -0.95)}
LAMPS = [(-176, 200, 262), (0, 214, 256), (196, 200, 262)]
OUT = Path(sys.argv[-1])


def wave(x):
    """The lower edge of the ceiling."""
    return 251 + 15 * math.sin(x / 74 + 0.5) + 6 * math.sin(x / 31)


def round_rect(x0, z0, x1, z1, r, n=6):
    """The outline of a rectangle with round corners, as x, z pairs."""
    p = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        p += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cz + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return p


def plate(mat, outline, y, thick=1.0, bias=0.0):
    """A flat shape standing up, facing us."""
    n = len(outline)
    v = [(x, y, z) for x, z in outline] + [(x, y + thick, z) for x, z in outline]
    return mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat, False, bias)


def building():
    box("stonefloor", X0, -20, -4, X1 - X0, BACK + 30, 4)
    box("wall", X0, BACK, 0, X1 - X0, 6, 420)
    box("greystone", -166, BACK - 3, 0, 626, 5, 78)
    box("cream", -166, BACK - 5, 78, 626, 7, 3)
    box("cream", X0, BACK - 4, 0, X1 - X0, 3, 6)
    # The ceiling comes down towards us in two waves, each with light along its edge.
    for y, dz, mat in ((BACK - 26, 0, "ceiling"), (BACK - 60, 34, "ceiling2")):
        xs = [X0 + i * 8 for i in range((X1 - X0) // 8 + 1)]
        v = [(x, y, wave(x) + dz) for x in xs] + [(x, y, 440) for x in xs] + [(x, y + 30, wave(x) + dz) for x in xs]
        n = len(xs)
        mesh(v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [(i, 2 * n + i, 2 * n + i + 1, i + 1) for i in range(n - 1)], mat, True)
        tube("led", [(x, y - 1.6, wave(x) + dz + 5) for x in xs], 1.7)
    for x in (-300, -196, -78, 40, 170, 282):
        z = wave(x) + 34 + 27
        disc("spot", x, BACK - 61, z, 4, 0.4)
    # Small spotlights, and the ribbons of light that run down the walls in tall round arches.
    for x in (-128, 6, 112, 236):
        z = wave(x) + 30
        lathe("cream", x, BACK - 64, z, [(4.4, 0), (4.4, 13)], 16)
        lathe("spot", x, BACK - 64, z - 0.8, [(3.4, 0), (3.4, 0.8)], 16)
    for x0, x1, top in ARCHES:
        r = 46
        inside = [(x1, 84)] + [(x1 - r + r * math.cos(math.radians(a)), top - r + r * math.sin(math.radians(a))) for a in range(0, 91, 9)] + [(x0 + r + r * math.cos(math.radians(a)), top - r + r * math.sin(math.radians(a))) for a in range(90, 181, 9)] + [(x0, 84)]
        plate("wallwarm", inside, BACK - 2.4, 2.4)
        tube("led", [(x, BACK - 4, z) for x, z in inside], 1.7)


# Left, right and top of every arch on the back wall.
ARCHES = ((-168, 34, 238), (204, 338, 244))


# The glass, and what stands in front of it. src/render/street.ts draws the passers-by in the same panes.
GLASS = (-334, 14, -184, 226)
MULLIONS = (-286, -235)


def window(time):
    x0, z0, x1, z1 = GLASS
    y = BACK - 2
    glow = time in ("morning", "noon")
    plate("skyglow" if glow else "night" if time == "evening" else "stone", round_rect(*GLASS, 26), y, 1)
    clip = lambda x: z1 - 26 + math.sqrt(max(0, 26**2 - max(0, x0 + 26 - x, x - (x1 - 26)) ** 2))
    if glow:
        for cx, cz, r in ((46, 176, 8), (57, 179, 10), (69, 175, 8), (112, 186, 6), (121, 188, 8), (131, 185, 6)):
            disc("cloud", x0 + cx, y - 0.3, z0 + cz, r, 0.2)
            box("cloud", x0 + cx - r, y - 0.3, z0 + cz - r, 2 * r, 0.2, r * 0.8)
    # A quiet street behind a hedge: pale houses far away, slim trees close by.
    houses = ((0, 40, 104, "cream"), (40, 34, 122, "slate:7.2"), (74, 42, 92, "wall:6.6"), (116, 34, 112, "cream"))
    for i, (bx, bw, bh, m) in enumerate(houses):
        box(m, x0 + bx, y - 0.6, z0, bw, 0.6, bh)
        box("cream", x0 + bx - 1, y - 1, z0 + bh, bw + 2, 1, 3)
        for r in range(int((bh - 56) / 17)):
            for c in range(int(bw / 11)):
                lit = time == "evening" and (r * 3 + c + i) % 3
                box("glowwarm" if lit else "blue", x0 + bx + 4 + c * 11, y - 1, z0 + 60 + r * 17, 6, 0.4, 10)
        for a in range(bw // 5):
            box(("red", "white")[a % 2] if i % 2 else ("teal", "white")[a % 2], x0 + bx + a * 5, y - 1.6, z0 + 42, 5, 1, 8)
        box("glowwarm" if time == "evening" else "blue", x0 + bx + 4, y - 1, z0 + 14, bw - 8, 0.4, 24)
    dark = time == "evening"
    for i, (tx, h, lean) in enumerate(((20, 112, 5), (74, 128, -6), (132, 104, 4))):
        tube("bark", [(x0 + tx, y - 3, z0), (x0 + tx + lean * 0.4, y - 3, z0 + h * 0.6), (x0 + tx + lean, y - 3, z0 + h)], 1.8)
        for j, (dx, dz, r) in enumerate(((-15, 0.72, 12), (14, 0.78, 12), (-4, 0.9, 14), (9, 1.02, 11), (-12, 1.0, 9))):
            if x0 + 14 < x0 + tx + dx < x1 - 12:
                bush("leafnight" if dark else "treeleaf", x0 + tx + dx, y - 4, min(z0 + h * dz, z1 - 22), r, 42, 7.5, 5, 21 + i * 9 + j, 0.7)
    for i in range(13):
        bush("leafnight" if dark else "hedge", x0 + 8 + i * 11.4, y - 5, z0 + 50, 9, 48, 7, 5, 90 + i, 0.8)
        box("leafnight" if dark else "hedge", x0 + 2 + i * 11.4, y - 4, z0 + 12, 12, 1, 36, -0.8 + (i % 3) * 0.3)
    box("stone", x0, y - 1.8, z0, x1 - x0, 0.6, 12)
    ring = round_rect(*GLASS, 26)
    tube("cream", [(x, y - 5, z) for x, z in ring], 4, True)
    tube("led", [(x, y - 9, z) for x, z in round_rect(x0 - 7, z0 - 20, x1 + 7, z1 + 7, 32)], 1.7, True)
    for x in MULLIONS:
        box("steel", x - 1.2, y - 5, z0, 2.4, 3, clip(x) - z0)
    # The window bar: one long slab of wood on slim legs.
    box("slab", x0 - 14, BACK - 36, 58, x1 - x0 + 22, 26, 5)
    for x in (x0 + 8, x0 + 78, x1 - 8):
        box("steel", x, BACK - 26, 0, 3, 3, 58)


COLUMNS = (42, 172)
WIDE = 31


def columns():
    """Orange, and full of round holes."""
    y, w = BACK - 40, WIDE
    for x in COLUMNS:
        box("column", x, y, 0, w, 36, 246)
        for r in range(17):
            for c in range(2):
                hx, hz = x + 8.2 + c * 14.6, 10 + r * 14.4
                disc("columnhole", hx, y - 0.3, hz, 5.6, 0.3)
                # Light falls on the far wall of every hole, and on its lower lip.
                mesh([(hx + 5.2 * math.cos(math.radians(a)), y - 0.5, hz + 5.2 * math.sin(math.radians(a))) for a in range(190, 351, 16)] + [(hx + 4.4 * math.cos(math.radians(a)), y - 0.5, hz + 1.6 + 4.6 * math.sin(math.radians(a))) for a in range(350, 189, -16)], [tuple(range(22))], "column", False, 1.4)
    box("wallwarm", COLUMNS[0] + w, BACK - 1, 0, COLUMNS[1] - COLUMNS[0] - w, 1, 260)


def corner_plant():
    """A tall pale pot with broad leaves, like the ones by the real door."""
    x, y = 326, 316
    lathe("cream", x, y, 0, [(11, 0), (13, 44), (15, 44.4), (15, 49), (12, 49), (12, 44)])
    big_leaves(x - 16, x + 14, y, 46, 6, 58)


def niches():
    """Rounded shelves let into the wall, lit from inside."""
    for x0, z0, x1, z1 in NICHES:
        plate("cream", round_rect(x0 - 3, z0 - 3, x1 + 3, z1 + 3, 9), BACK - 3, 3)
        plate("nichelight", round_rect(x0, z0, x1, z1, 7), BACK - 3.6, 0.4)
        box("pale", x0 + 1, BACK - 12, z0, x1 - x0 - 2, 9, 2.4)


NICHES = [(214, 176, 258, 212), (264, 176, 326, 212), (214, 132, 276, 168), (282, 132, 326, 168)]


def front_counter():
    """Our own side of the bar, in pale stone with a wooden edge. Customers stand behind it."""
    z = COUNTER_Z
    box("barstone", X0, -160, z - 6, X1 - X0, 154 + COUNTER_Y, 6)
    box("slab", X0, COUNTER_Y - 9, z - 7, X1 - X0, 9, 8.6)
    # The edge towards us: our orange panel with its round holes, laid flat, and a pale nose.
    box("orange", X0, -84, z, X1 - X0, 21, 0.8)
    box("cream", X0, -63, z, X1 - X0, 3, 1.4)
    for i in range(int((X1 - X0) // 14)):
        lathe("hole", X0 + 7 + i * 14, -73, z + 0.8, [(5, 0), (5, 0.3)], 24)
    box("cream", X0, -120, z - 7, X1 - X0, 36, 9)


def shade_makers():
    """Off-screen: two window bars and a branch. They cut the sunlight into panes, and the camera cannot see them."""
    y = -24
    for x, w in ((-1180, 60), (-560, 30), (-420, 26), (-100, 26), (40, 30)):
        quad("iron", [(x, y, 60), (x + w, y, 60), (x + w - 130, y, 1500), (x - 130, y, 1500)])
    for x, z, r in ((-560, 470, 60), (-250, 330, 34)):
        bush("leaf", x, y, z, r, 90, 42, 22, 5)
    for ob in list(bpy.data.objects):
        if ob.pass_index > SHADE_FROM:
            ob.visible_camera = False


SHADE_FROM = 0


# Furniture ---------------------------------------------------------------------------------------------------
def shell(mat, x, y, z, r, h, face, spread=205, lean=0.22, dip=0.45):
    """A bucket seat's back: a curved sheet, highest in the middle and sloping down to the arms."""
    v, f, n = [], [], 18
    for i in range(n + 1):
        t = i / n * 2 - 1
        a = math.radians(face + 180 + t * spread / 2)
        top = h * (1 - dip * abs(t) ** 2.2)
        for q in (0, 0.5, 1):
            rr = r * (1 + lean * q)
            v.append((x + rr * math.cos(a), y + rr * math.sin(a), z + top * q))
        for q in (1, 0.5, 0):
            rr = r * (1 + lean * q) - 2.4
            v.append((x + rr * math.cos(a), y + rr * math.sin(a), z + top * q))
    for i in range(n):
        for k in range(6):
            f.append((i * 6 + k, i * 6 + (k + 1) % 6, (i + 1) * 6 + (k + 1) % 6, (i + 1) * 6 + k))
    f += [tuple(range(6)), tuple(range(n * 6, n * 6 + 6))[::-1]]
    mesh(v, f, mat, True)


STOOLS = (-288, -240, -192)


def stools(style):
    seat = {"green": "stoolgreen", "mango": "orange", "wood": "slab"}[style]
    foot = "gold" if style == "mango" else seat if style == "green" else "steel"
    for x in STOOLS:
        y = 276
        lathe(foot, x, y, 0, [(13, 0), (13, 1.2), (5, 3), (2, 5)])
        lathe(foot, x, y, 4, [(1.7, 0), (1.7, 46)])
        tube(foot, arc(x, y, 20, 8, 0.1, 0, 360, 20, 8), 0.8, True)
        tube(foot, [(x - 8, y, 20), (x + 8, y, 20)], 0.7)
        lathe(seat, x, y, 48, [(6, 0), (13, 2), (15, 5), (14.4, 7)])
        lathe("cushiongrey", x, y, 54.6, [(12.4, 0), (12.8, 1.4), (11, 2.2)])
        shell(seat, x, y, 51, 14, 21, 48, 170)


def window_plants(style):
    """Pots along the window bar."""
    for i, x in enumerate((-318, -264, -216, -190)):
        y, z = BACK - 22, 63
        lathe(("cream", "clay", "stoolgreen", "mango")[i], x, y, z, [(5.4, 0), (7.6, 10), (8.4, 10.2), (8.4, 12.6)])
        z += 12
        if style == "herbs":
            bush("leaf", x, y, z + 7, 9, 60, 10, 5, 30 + i)
        elif style == "cactus":
            h = (17, 11, 21, 13)[i]
            lathe("cactus", x, y, z - 1, [(3.6, 0), (4.8, 3), (4.8, h - 4), (4, h - 1.5), (0.4, h)], sides=9)
            if i % 2 == 0:
                tube("cactus", [(x + 4, y, z + 6), (x + 9, y, z + 7), (x + 9, y, z + 13)], 2)
            ball("blossom", x, y - 1, z + h, 2.2)
        else:
            blades("leaf", x, y, z - 2, 9, 16, 30, i)


def blades(mat, x, y, z, count, low, high, seed, wide=1.8):
    rnd = random.Random(seed)
    for _ in range(count):
        a, h = rnd.uniform(-5, 5), rnd.uniform(low, high)
        yy = y + a / 3
        quad(mat, [(x + a * 0.5 - wide, yy, z), (x + a * 0.5 + wide, yy, z), (x + a + wide, yy, z + h * 0.6), (x + a * 1.3, yy, z + h), (x + a - wide, yy, z + h * 0.6)], rnd.uniform(-0.8, 0.8))


TABLES = [(-208, 176, 33), (236, 186, 33)]


def tables(style):
    top = {"marble": "marble", "wood": "slab", "teal": "stoolgreen"}[style]
    for i, (x, y, r) in enumerate(TABLES):
        lathe("steel", x, y, 0.5, [(r * 0.5, 0), (r * 0.5, 1.6), (r * 0.42, 3), (3.4, 4.6), (3.4, 45)])
        lathe(top, x, y, 46, [(r - 1, 0), (r, 1.2), (r, 3.6)], 60)
        if i == 0:
            stand(x + 12, y + 8, 50, 11, "white")
            for bx, by in ((7, 6), (16, 10), (13, 3)):
                bun(x + bx, y + by, 64, 4.4)
            cup(x - 14, y - 4, 50)
        else:
            lathe("cream", x - 8, y + 6, 50, [(3, 0), (4.5, 5), (2.4, 10), (3, 12)])
            for a, m in ((-5, "white"), (0, "blossom"), (5, "mango")):
                tube("leafstem", [(x - 8, y + 6, 61), (x - 8 + a, y + 6, 72 - abs(a) / 2)], 0.6)
                ball(m, x - 8 + a, y + 5, 73 - abs(a) / 2, 2.6)
            cup(x + 12, y - 6, 50, "green")
            cup(x + 24, y + 5, 50, "blossom", 0.9)


CHAIRS = [(-262, 186, 0), (-154, 188, 180), (182, 198, 0), (290, 194, 180)]


def chairs(style):
    seat = {"orange": "orange", "bentwood": "slab", "green": "sage"}[style]
    legs = "steel" if style == "orange" else "bent" if style == "bentwood" else seat
    for x, y, face in CHAIRS:
        for sx in (-1, 1):
            for sy in (-1, 1):
                tube(legs, [(x + sx * 9, y + sy * 9, 32), (x + sx * 13, y + sy * 13, 0)], 1.2)
        lathe(seat, x, y, 31, [(10, 0), (15, 2), (16, 4), (15, 5.4)])
        shell(seat, x, y, 33, 15, 30, face, 215)


ISLAND = (0, 262)


def ellipse(rx, ry, a):
    return ISLAND[0] + rx * math.cos(a), ISLAND[1] + ry * math.sin(a)


def bench(style):
    """The long curved bench, wrapped round a bed of moss."""
    seat, back = {"cream": ("leather", "leather"), "rattan": ("leather", "rattan"), "velvet": ("moss", "moss")}[style]
    a0, a1, n = math.radians(180 - 14), math.radians(360 + 14), 10

    def segment(mat, i, inner, outer, z0, z1, puff):
        m, v, f = 6, [], []
        lo, hi = a0 + (a1 - a0) * i / n + 0.008, a0 + (a1 - a0) * (i + 1) / n - 0.008
        rows = [(outer, z0), (outer, z1 - puff), (outer - puff * 0.5, z1 - 0.8), (outer - puff * 1.4, z1), (inner + puff * 1.4, z1), (inner + puff * 0.5, z1 - 0.8), (inner, z1 - puff), (inner, z0)]
        for k in range(m + 1):
            a = lo + (hi - lo) * k / m
            v += [(*ellipse(q, q * 0.47, a), z) for q, z in rows]
        c = len(rows)
        for k in range(m):
            f += [(k * c + j, (k + 1) * c + j, (k + 1) * c + (j + 1) % c, k * c + (j + 1) % c) for j in range(c)]
        f += [tuple(range(c)), tuple(range(m * c, m * c + c))[::-1]]
        mesh(v, f, mat, False)

    for i in range(n):
        segment(seat, i, 104, 146, 12, 27, 4)
        segment(back, i, 96, 108, 24, 56, 4)
    arc_ = [a0 + (a1 - a0) * i / 60 for i in range(61)]
    base = [(*ellipse(136, 64, a), 0) for a in arc_]
    k = len(base)
    mesh(base + [(x, y, 12) for x, y, _ in base], [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], "underglow", True)
    tube("slab", [(*ellipse(143, 67, a), 12) for a in arc_], 1.6)
    lathe("cream", *ISLAND, 40, [(97, 0), (97, 15), (92, 15), (92, 6)], 64, squash=0.47)
    lathe("mossball", *ISLAND, 50, [(92, 0), (92, 1.4)], 64, squash=0.47)
    rnd = random.Random(6)
    for i in range(240):
        a, q = rnd.uniform(0, math.tau), math.sqrt(rnd.random()) * 86
        x, y = ellipse(q, q * 0.47, a)
        ball("mossball", x, y, 51, rnd.uniform(5, 9), 0.8, bias=rnd.choice([-0.8, 0, 0, 0.8]))
    for x, m, tilt in ((-112, "mango", 3), (112, "orange", -3)):
        cushion(m, x, ISLAND[1] - 25, 37, 10, tilt)


def planter(style):
    """The box between the orange columns."""
    x0, x1, y = COLUMNS[0] + WIDE + 1, COLUMNS[1] - 1, BACK - 34
    box("cream", x0, y, 0, x1 - x0, 32, 66)
    box("greystone", x0, y - 1, 64, x1 - x0, 34, 4)
    if style == "moss":
        rnd = random.Random(3)
        for i in range(70):
            ball("mossball", rnd.uniform(x0 + 6, x1 - 6), rnd.uniform(y + 4, y + 26), 70, rnd.uniform(5, 9), 0.9, bias=rnd.choice([-0.7, 0, 0.6]))
    elif style == "fern":
        for i in range(6):
            bush("leaf", x0 + 10 + i * 17, y + 10, 78, 9, 54, 20, 4.4, 60 + i, 0.8, 0.8)
    else:
        big_leaves(x0 + 8, x1 - 8, y + 14, 68, 9, 40)
        rnd = random.Random(5)
        for _ in range(16):
            ball(rnd.choice(["blossom", "mango", "white", "tangerine"]), rnd.uniform(x0 + 6, x1 - 6), y + rnd.uniform(-1, 6), rnd.uniform(72, 84), 3)
    if style == "moss":
        # Lamps hide in the moss and light the leaves from below.
        for i in range(4):
            lathe("glowwarm", x0 + 13 + i * (x1 - x0 - 26) / 3, y + 8, 70, [(3.4, 0), (4.6, 7), (0.1, 7.2)], 16)
            lathe("steel", x0 + 13 + i * (x1 - x0 - 26) / 3, y + 8, 62, [(3, 0), (4.6, 9)], 16)
        big_leaves(x0 + 8, x1 - 8, y + 16, 72, 8, 74)


def big_leaves(x0, x1, y, z, count, size):
    """Broad banana leaves on short stems."""
    rnd = random.Random(12)
    for i in range(count):
        x = x0 + (x1 - x0) * i / max(1, count - 1)
        s = size * rnd.uniform(0.7, 1.12)
        lean = (i / max(1, count - 1) - 0.5) * 0.44 + rnd.uniform(-0.1, 0.1)
        # A bare stalk, then a broad blade that bends over at the tip. One half is in the light.
        stalk = 0.3
        spine = lambda w: (lean * w * w * 1.25, w - 0.22 * abs(lean) * w * w)
        at = lambda u, w: (x + s * (spine(w)[0] + u), y - (7 if i % 2 else 0) - 4 * w, z + s * spine(w)[1])
        rows = [stalk + (1 - stalk) * k / 9 for k in range(10)]
        wide = [0.18 * math.sin(math.pi * (k / 9) ** 0.72) for k in range(10)]
        for side, up in ((-1, 1.3), (1, 0.0)):
            for k in range(9):
                # The foot of the leaf catches the lamp in the moss.
                glow = 0.9 if k < 2 else 0.4 if k < 4 else 0
                quad("bigleaf", [at(0, rows[k]), at(side * wide[k], rows[k]), at(side * wide[k + 1], rows[k + 1]), at(0, rows[k + 1])][:: -side], up + glow + (i % 3) * 0.25 - 0.3)
        tube("leafstem", [at(0, w / 10 * 0.96) for w in range(11)], 0.55)


def tree(style):
    """Slim trees that grow out of the island."""
    mat = {"olive": "treeleaf", "blossom": "blossom", "maple": "maple"}[style]
    for k, (x, y, h) in enumerate(((-84, 266, 112), (44, 262, 104), (-10, 288, 146))):
        z = 46
        rnd = random.Random(k + 4)
        for i, (dx, f) in enumerate(((-24, 0.84), (3, 1.0), (25, 0.78))):
            bend = lambda t: (x + dx * (0.12 + 0.88 * t ** 1.4) + 3 * math.sin(t * 5 + i), y - 2 * t, z + h * f * t)
            tube("bark", [bend(t / 10) for t in range(11)], 1.25)
            # Every twig carries its own flat cloud, with air between them.
            for j in range(5):
                t = 0.44 + j * 0.14
                side = -1 if (j + i) % 2 else 1
                sx, sy, sz = bend(t)
                ex, ez = sx + side * rnd.uniform(9, 17) * (1.25 - t * 0.6), sz + rnd.uniform(5, 10)
                tube("bark", [(sx, sy, sz), ((sx + ex) / 2, sy - 1, sz + 2), (ex, sy - 2, ez)], 0.6)
                bush(mat, ex, sy - 3, ez, 8.4, 30, 6.4, 4.6, 50 + i * 7 + j + k * 40, 0.42, 0.12)
            bush(mat, *bend(1.0), 8, 30, 6.4, 4.6, 400 + i + k * 9, 0.5, 0.12)


def rug(style):
    rings = {"sun": ("orange", "cream", "clay", "mango", "stoolgreen"), "teal": ("teal", "cream", "enamel", "mango", "tealdeep"), "pink": ("pink", "cream", "red", "blossom", "grape")}[style]
    x, y, r0 = -208, 178, 80
    lathe("white", x, y, 0, [(r0, 0), (r0, 0.3)], 80)
    for i, (k, m) in enumerate(zip((0.95, 0.78, 0.71, 0.5, 0.28), rings)):
        lathe(m, x, y, 0.4 * (i + 1), [(r0 * k, 0), (r0 * k, 0.3)], 80)
    for a in range(96):
        c, s = math.cos(a * math.tau / 96), math.sin(a * math.tau / 96)
        tube("cream", [(x + r0 * c, y + r0 * s, 0.5), (x + (r0 + 5) * c, y + (r0 + 5) * s, 0.5)], 0.6)
    for a in range(16):
        c, s = math.cos((a + 0.5) * math.tau / 16), math.sin((a + 0.5) * math.tau / 16)
        lathe(rings[3], x + r0 * 0.865 * c, y + r0 * 0.865 * s, 0.8, [(4, 0), (4, 0.3)], 4)


def lamps(style):
    for x, y, z in LAMPS:
        tube("steel", [(x, y, z + 14), (x, y, 520)], 0.8)
        shade = [(16, 0), (15.6, 3), (13.6, 7), (9, 11), (4.4, 13), (3.4, 16), (3.4, 19), (1.6, 21)]
        if style == "woven":
            shade = [(11, 0), (16, 5), (17, 9), (15, 14), (8.6, 18), (3, 20), (2.4, 22)]
        lathe({"dome": "orange", "stripe": "cream", "woven": "rattan"}[style], x, y, z, shade)
        if style == "stripe":
            for a in range(8):
                t = a * math.tau / 8
                tube("orange", [(x + r * 1.02 * math.cos(t), y + r * 1.02 * math.sin(t), z + h) for r, h in shade[:6]], 1.5)
        lathe("glowwarm", x, y, z - 1.2, [(7, 0), (9, 1.4)])


def shelf(style):
    """What stands in the lit niches."""
    y = BACK - 8
    rnd = random.Random(2)
    for i, (x0, z0, x1, z1) in enumerate(NICHES):
        x, z, k = x0 + 7, z0 + 2.4, 0
        while x < x1 - 6:
            if style == "jars":
                m = ("tea", "green", "blossom", "cocoa", "mango", "teal")[(i * 2 + k) % 6]
                if (i + k) % 3 == 2:
                    lathe("white", x + 1, y, z, [(4.6, 0), (4.6, 17), (2, 20), (2, 23)])
                    box(m, x - 2.6, y - 5, z + 5, 7, 0.6, 7)
                else:
                    jar(x, y, z, m, 4.6, 13)
                x += 12
            elif style == "plants":
                lathe(("cream", "clay", "stoolgreen")[k % 3], x + 1, y, z, [(4, 0), (5.6, 7), (6, 9)])
                bush("leaf", x + 1, y - 1, z + 14, 7, 36, 8, 4, 200 + i * 5 + k)
                if k % 2 == 0:
                    vine("leaf", x - 2, y - 6, z + 8, 20, 210 + i * 5 + k, 3)
                x += 16
            else:
                kind = (i + k) % 4
                if kind == 0:
                    tuktuk(x - 3, y - 4, z)
                    x += 26
                elif kind == 1:
                    lathe("gold", x, y, z, [(4, 0), (4, 2), (2, 3), (5, 7), (5.6, 11), (3, 16), (0.6, 21)])
                    x += 13
                elif kind == 2:
                    for q, m in enumerate(("red", "teal", "mango")):
                        box(m, x - 4 + q * 4.4, y - 4, z, 4, 8, 14 + q * 2)
                    x += 17
                else:
                    ball("blossom", x + 1, y, z + 6, 6)
                    x += 14
            k += 1


def sign(style):
    """A ring of light on the wall with our own tuk-tuk in it, drawn in one line like a neon tube, driving past."""
    line = {"mango": "led", "teal": "glowteal", "pink": "glowpink"}[style]
    x, y, z, r = -66, BACK - 7, 182, 37
    turn = lambda cx, cz, q, a0=0, a1=360, n=40: [(x + cx + q * math.cos(math.radians(a0 + (a1 - a0) * i / n)), y, z + (cz + q * math.sin(math.radians(a0 + (a1 - a0) * i / n))) / 0.866) for i in range(n + 1)]
    path = lambda *points: [(x + a, y, z + b / 0.866) for a, b in points]
    # Every tube has an orange edge, so that the light stands out from the pale wall.
    edge = {"mango": "orange:6:", "teal": "teal:5.4:", "pink": "pink:4.6:"}[style]

    def tube(mat, points, wide, closed=False):
        kit.tube(mat, points, wide, closed)
        kit.tube(edge, [(a, b + 3, c) for a, b, c in points], wide + 1.1, closed)

    tube(line, turn(0, 0, r)[:-1], 2.1, True)
    # The roof, the windscreen and the long body, then two wheels and a lamp.
    tube(line, path((-25, 17), (-20, 20), (16, 20), (22, 15), (-25, 15)), 1.5, True)
    tube(line, path((19, 14), (25, -2), (27, -9), (23, -12)), 1.5)
    tube(line, path((8, -12), (-10, -12)), 1.5)
    tube(line, path((-25, -12), (-27, -8), (-26, 1), (-6, 1), (-3, -5), (9, -5), (12, 1), (24, 1)), 1.5)
    tube(line, path((-22, 14), (-23, 2)), 1.3)
    tube(line, path((-4, 14), (-5, 2)), 1.3)
    for cx in (-17.5, 15.5):
        tube(line, turn(cx, -13, 6.6)[:-1], 1.5, True)
        disc(line, x + cx, y - 1, z - 15, 1.7, 1)


def mural(style):
    x, y, z, w, h = -160, BACK - 5, 146, 52, 70
    box("cream", x - 4, y, z - 4, w + 8, 5, h + 8)
    f = y - 0.6
    p = lambda m, pts: quad(m, [(x + a, f - 0.02 * p.n, z + b) for a, b in pts])
    p.n = 1

    def put(m, pts):
        p.n += 1
        p(m, pts)

    curve = lambda base, amp, freq, ph: [(i * w / 14, base + amp * math.sin(i / 14 * freq + ph)) for i in range(15)]
    if style == "sunset":
        for a, m in ((0, "blue"), (26, "grape"), (38, "blossom"), (50, "tea"), (62, "mango")):
            put(m, [(0, a), (w, a), (w, h), (0, h)])
        disc("glowwarm", x + 30, f - 0.4, z + 42, 9, 0.2)
        put("blue", [(0, 0), (w, 0), (w, 28), (0, 28)])
        for a, t in ((8, 22), (16, 30), (42, 26)):
            put("tealdeep", [(a - 7, 20), (a + 7, 20), (a, 20 + t)])
        for i in range(4):
            put("glowwarm", [(24 - i, 22 - i * 5), (37 + i, 22 - i * 5), (37 + i, 23.4 - i * 5), (24 - i, 23.4 - i * 5)])
    elif style == "tea":
        put("cream", [(0, 0), (w, 0), (w, h), (0, h)])
        disc("tangerine", x + 37, f - 0.2, z + 54, 8, 0.1)
        for base, amp, fr, ph, m in ((44, 7, 5, 0, "teal"), (32, 6, 6, 2, "green"), (20, 5, 7, 4, "leaf"), (9, 4, 6, 1, "tealdeep")):
            put(m, [(0, 0), (w, 0)] + curve(base, amp, fr, ph)[::-1])
    else:
        put("cream", [(0, 0), (w, 0), (w, h), (0, h)])
        for m, pts in (("tangerine", arc2(18, 52, 15)), ("tealdeep", arc2(38, 24, 17, 0, 180)), ("pink", arc2(40, 56, 9)), ("mango", [(6, 6), (26, 6), (26, 28), (6, 28)]), ("red", arc2(16, 28, 10, 0, 180))):
            put(m, pts)


def cat(style):
    fur = {"orange": "fur", "grey": "furgrey", "cream": "furcream"}[style]
    x, y, z = -92, 236, 27
    lathe(fur, x, y + 6, z, [(9, 0), (15, 3), (16, 7), (13, 12), (6, 15), (0.4, 15.6)], squash=0.72)
    ball(fur, x - 14, y, z + 8, 7.4, 0.88)
    for dx in (-19, -10):
        mesh([(x + dx - 3, y, z + 12), (x + dx + 3, y, z + 12), (x + dx, y - 2, z + 12), (x + dx, y, z + 19)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], fur)
    tube(fur, [(x + 13, y + 2, z + 4), (x + 9, y - 6, z + 3), (x, y - 9, z + 3), (x - 6, y - 9, z + 3)], 2.6)
    for dx in (-17, -11):
        box("black", x + dx - 1.4, y - 7.2, z + 8, 2.8, 0.6, 0.9)
    box("blossom", x - 14.8, y - 7.6, z + 6, 1.7, 0.6, 1.2)


def till(style):
    """A big touch screen for the orders, with its receipt printer and a plant."""
    x, y, t = -250, 66, COUNTER_Z
    box("steel", x - 15, y - 8, t, 30, 20, 2.4)
    box("steel", x - 5, y + 2, t, 10, 5, 18)
    lo, hi, w = t + 9, t + 54, 33
    fy = lambda q: y - 9 + (q - lo) * 0.3
    v = [(x - w, fy(lo), lo), (x + w, fy(lo), lo), (x + w, fy(hi), hi), (x - w, fy(hi), hi)]
    mesh(v + [(a, b + 4, c) for a, b, c in v], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)], "white")
    put = lambda m, a, b, w, h, k=0.4: quad(m, [(x + a, fy(lo + b) - k, lo + b), (x + a + w, fy(lo + b) - k, lo + b), (x + a + w, fy(lo + b + h) - k, lo + b + h), (x + a, fy(lo + b + h) - k, lo + b + h)])
    put("tealdeep", -30, 3, 60, 39)
    put("orange", -30, 35, 60, 7, 0.8)
    for i in range(3):
        put("cream", -27 + i * 11, 37.4, 8, 2.2, 1.2)
    # Drinks to tap, each a small cup on its own tile, and the bill beside them.
    for i, m in enumerate(("mango", "pink", "green", "tangerine", "cocoa", "red")):
        a, b = -27 + (i % 3) * 12.4, 5.4 + (1 - i // 3) * 14.6
        put("cream", a, b, 10.6, 12.6, 0.8)
        put(m, a + 3, b + 2, 4.6, 6, 1.2)
        put("white", a + 2.2, b + 8, 6.2, 1.8, 1.4)
    put("cream", 12, 11, 16, 22, 0.8)
    for i in range(4):
        put("tealdeep", 14, 15 + i * 4.4, 12 - i % 2 * 4, 1.3, 1.2)
    put("mango", 12, 5.4, 16, 4.4, 0.8)
    box("steel", x + 44, y - 9, t, 20, 20, 15)
    box("tealdeep", x + 46, y - 5, t + 15, 16, 4, 0.6)
    mesh([(x + 48, y - 3, t + 15), (x + 60, y - 3, t + 15), (x + 60, y - 1, t + 27), (x + 48, y - 1, t + 27)], [(0, 1, 2, 3)], "card", False)
    for i in range(3):
        box("steel", x + 50, y - 3.4 + i * 0.6, t + 17.5 + i * 3, 8 - i % 2 * 3, 0.4, 1)
    lathe("clay", x + 82, y, t, [(7.6, 0), (9.4, 13), (10.2, 13.2), (10.2, 15.4)])
    bush("leaf", x + 82, y, t + 23, 11, 70, 10, 5, 60)


def ware(style):
    """What always stands on our counter: the serving mat, the menu, cakes, and the things a barista reaches for."""
    t = COUNTER_Z
    # The mat where a finished drink lands.
    box("cream", -66, 4, t, 132, 58, 1)
    box("tealdeep", -63, 6.4, t + 1, 126, 53.4, 0.8)
    for i in range(10):
        box("teal", -56 + i * 11.6, 11, t + 1.8, 6, 44, 0.8)
    # The menu, on a wooden foot.
    x, y = -134, 64
    box("slab", x - 17, y - 5, t, 34, 12, 5)
    lean = lambda a, b, d=0.0: (x + a, y - 1 + b * 0.2 - d, t + 4 + b)
    face = lambda m, a, b, c, e, d: mesh([lean(a, b, d), lean(c, b, d), lean(c, e, d), lean(a, e, d)], [(0, 1, 2, 3)], m, False)
    face("orange", -15, 0, 15, 42, 0)
    face("card", -13, 2, 13, 40, 0.5)
    face("tealdeep", -10, 33, 10, 37, 0.9)
    for i, m in enumerate(("tea", "green", "blossom", "mango")):
        a, b = -10 + (i % 2) * 11, 20 - (i // 2) * 14
        face(m, a + 1.6, b, a + 7.4, b + 8, 0.9)
        face("tealdeep", a + 1.6, b + 8, a + 7.4, b + 9.6, 0.9)
    # A cake on its stand, and buns on a second one.
    stand(156, 62, t, 24)
    lathe("bread", 156, 62, t + 14, [(18, 0), (18, 5)])
    lathe("blossom", 156, 62, t + 19, [(18.4, 0), (18.4, 3)])
    lathe("cream", 156, 62, t + 22, [(18, 0), (18, 5), (16, 6.4)])
    for i in range(9):
        a = i * math.tau / 9
        ball("red", 156 + 13 * math.cos(a), 62 + 13 * math.sin(a), t + 30, 2.4)
    ball("red", 156, 62, t + 30, 2.4)
    # The tip jar.
    lathe("enamel", 197, 60, t, [(9, 0), (10, 3), (10, 15), (8, 18)])
    lathe("gold", 197, 60, t + 18, [(8, 0), (7, 1)])
    for dx, dy, m in ((-3, 0, "green"), (3, 2, "grape")):
        box(m, 197 + dx - 3, 60 + dy, t + 17, 6, 0.8, 9)
    mesh([(192, 49, t + 6), (202, 49, t + 6), (202, 49, t + 13), (192, 49, t + 13)], [(0, 1, 2, 3)], "card", False)
    # Nearer to us: tasting cups on a wooden tray, napkins, the bell, the notebook, and limes.
    box("slab", -258, -44, t, 92, 42, 3)
    for y0 in (-44, -5):
        box("slab", -258, y0, t + 3, 92, 3, 3)
    for i, m in enumerate(("tea", "green", "blossom", "mango")):
        cup(-244 + i * 21.4, -23, t + 3, m, 1.15)
    box("orange", -142, -36, t, 32, 25, 15)
    box("cream", -138.6, -32.6, t + 15, 25.2, 18, 3)
    box("white", -132, -25, t + 18, 12, 3, 4)
    lathe("slab", 96, 24, t, [(12, 0), (12, 3)])
    lathe("gold", 96, 24, t + 3, [(10.6, 0), (10.4, 3), (7, 7.6), (2, 9.4), (1.6, 11), (2.6, 12), (0.4, 13)])
    v = lambda a, b, c: (136 + a * 0.97 - b * 0.2, -46 + a * 0.2 + b * 0.97, c)
    leafs = lambda m, a0, b0, a1, b1, c: mesh([v(a0, b0, c), v(a1, b0, c), v(a1, b1, c), v(a0, b1, c)], [(0, 1, 2, 3)], m, False)
    leafs("orange", -2, -2, 62, 44, t + 1)
    leafs("card", 0, 0, 29, 42, t + 2.6)
    leafs("card", 31, 0, 60, 42, t + 2.6)
    for i in range(6):
        leafs("steel", 4, 6 + i * 6, 25 - i % 3 * 5, 7.6 + i * 6, t + 3)
    leafs("tea", 38, 8, 52, 24, t + 3)
    leafs("tealdeep", 36, 24, 54, 27, t + 3.2)
    tube("red", [v(64, 2, t + 3), v(74, 38, t + 3)], 1.4)
    lathe("teal", 254, -24, t, [(9, 0), (10, 2), (21, 11), (22, 13), (20, 13), (12, 6)])
    for i, (dx, dy, m) in enumerate(((-9, 3, "green"), (4, 6, "mango"), (-1, -5, "green"), (10, -2, "mango"), (1, 1, "green"))):
        ball(m, 254 + dx, -24 + dy, t + 13 + (4 if i == 4 else 0), 6.4)


def cups(style):
    y, t = 66, COUNTER_Z
    for i in range(3):
        for j in range(6 - i):
            lathe("white", 258 + i * 16, y + (i % 2) * 5, t + j * 5, [(6.6, 0), (5.4, 11)])
    lathe("cream", 228, y, t, [(9, 0), (9, 17)])
    lathe("orange", 228, y, t + 5, [(9.3, 0), (9.3, 5)])
    colours = {"party": ("red", "teal", "mango", "blossom", "white"), "teal": ("enamel", "teal", "white"), "mango": ("mango", "orange", "white")}[style]
    for i in range(11):
        a = i * 2.4
        tube(colours[i % len(colours)], [(228 + 4 * math.cos(a), y + 4 * math.sin(a), t + 12), (228 + 9 * math.cos(a), y + 7 * math.sin(a), t + 36 + (i * 5) % 6)], 1.1)


# Back to front. The second list holds the styles, in the order the game sells them.
SLOTS = [
    (mural, ["sunset", "tea", "shapes"]), (sign, ["mango", "teal", "pink"]), (shelf, ["jars", "plants", "treasures"]),
    (window_plants, ["herbs", "cactus", "snake"]), (planter, ["moss", "fern", "flower"]), (tree, ["olive", "blossom", "maple"]), (rug, ["sun", "teal", "pink"]), (bench, ["cream", "rattan", "velvet"]),
    (cat, ["orange", "grey", "cream"]), (tables, ["marble", "wood", "teal"]), (chairs, ["orange", "bentwood", "green"]),
    (stools, ["green", "mango", "wood"]), (lamps, ["dome", "stripe", "woven"]), (ware, ["shop"]), (till, ["classic"]), (cups, ["party", "teal", "mango"]),
]


def everything():
    return {ob.name for ob in bpy.data.objects if ob.type == "MESH"}


def base(time="morning"):
    global SHADE_FROM
    reset()
    building()
    window(time)
    columns()
    niches()
    corner_plant()
    front_counter()
    SHADE_FROM = len(kit.MATERIALS)
    shade_makers()


def bounds(names):
    """The part of the picture these objects cover."""
    c, s = math.cos(kit.PITCH), math.sin(kit.PITCH)
    v = [ob.matrix_world @ p.co for ob in bpy.data.objects if ob.name in names for p in ob.data.vertices]
    x = [p.x for p in v]
    y = [p.z * c + p.y * s for p in v]
    l, b = max(-W // 2, math.floor(min(x)) - 2), max(0, math.floor(min(y)) - 2)
    r, t = min(W // 2, math.ceil(max(x)) + 2), min(H, math.ceil(max(y)) + 2)
    return l, b, r - l, t - b


def main():
    import numpy as np

    OUT.mkdir(parents=True, exist_ok=True)
    only = os.environ.get("ONLY", "").split()
    if not only or "room" in only:
        for time in ("morning", "evening", "rain"):
            base(time)
            capture(OUT / f"room-{time}", SHEET, SUNS if time == "morning" else {})
    base()
    room = everything()
    seen = [ob for ob in bpy.data.objects if ob.type == "MESH" and ob.visible_camera]
    clear = {n: shoot("light", SHEET, scale=2, sun=v)[..., 0] for n, v in SUNS.items()}
    for fn, styles in SLOTS:
        slot = {"window_plants": "window"}.get(fn.__name__, fn.__name__)
        if only and slot not in only:
            continue
        for style in styles:
            kept = len(kit.MATERIALS)
            fn(style)
            mine = everything() - room
            # The piece alone, lit where it stands. Whatever is nearer than it cuts it out.
            for ob in seen:
                ob.is_holdout = True
            capture(OUT / f"{slot}-{style}", bounds(mine), SUNS)
            for ob in seen:
                ob.is_holdout = False
            # Its shadow: what lost its sun when it arrived.
            for name in mine:
                bpy.data.objects[name].visible_camera = False
            shade = {n: clear[n] - shoot("light", SHEET, scale=2, sun=v)[..., 0] > 0.12 for n, v in SUNS.items()}
            np.savez_compressed(OUT / f"{slot}-{style}-shadow", **{n: s.reshape(H, 2, W, 2).mean((1, 3)) >= 0.5 for n, s in shade.items()})
            for name in mine:
                bpy.data.objects.remove(bpy.data.objects[name])
            del kit.MATERIALS[kept:]


if __name__ == "__main__":
    main()
