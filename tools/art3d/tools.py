"""Everything that stands on the workbench, modelled at the same scale and seen from the same height as the shop.

Each tool stands with the middle of its base at 0, 0, 0. Tilted versions turn in space, so they stay the same object.
"""
import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

COS, SIN = math.cos(math.radians(30)), 0.5
SUN = {"morning": (0.62, 0.42, -0.72)}
STEEL, SHINE = "slate:5.7", "slate:7.4"

# kind: ramp, step, shape. The shapes say how the contents of a tub are modelled.
TUBS = {
    "pearls": ("cocoa", 2.2, "balls"), "small": ("wall", 7.4, "beads"), "jelly": ("cocoa", 3.6, "cubes"), "grass": ("black", 2.6, "cubes"), "pudding": ("sun", 5.6, "cubes"),
    "bomb": ("red", 4.6, "balls"), "mochi": ("wall", 7.6, "cubes"), "berries": ("berry", 3.4, "balls"), "banana": ("sun", 6.4, "slices"), "strawberry": ("red", 4.8, "slices"),
    "cheesecake": ("wall", 7.2, "cream"), "oreo": ("steel", 6, "cookie"), "ube": ("grape", 5.4, "cream"), "ichigo": ("pink", 6, "cream"), "hazelnut": ("cocoa", 5.6, "cream"), "brown": ("cocoa", 3.4, "cream"),
    "seasalt": ("white", 7, "cream"), "teacream": ("tea", 6.2, "cream"), "cheesesalt": ("sun", 7, "cream"), "whipped": ("white", 7.6, "cream"), "pistachiocream": ("leaf", 6.6, "cream"),
    "sugar": ("sun", 6.6, "crumbs"), "biscoff": ("tea", 4.6, "crumbs"), "pistachio": ("leaf", 5.4, "crumbs"), "cookiebits": ("black", 2.8, "crumbs"), "kataifi": ("gold", 5.6, "threads"), "shell": ("cocoa", 3, "cream"),
    "lemon": ("sun", 6.6, "slices"), "peach": ("tea", 6, "slices"), "lychee": ("pink", 7, "balls"), "mulberry": ("berry", 2.8, "balls"), "sakura": ("pink", 6.4, "slices"), "yuzu": ("sun", 6, "cream"),
}
CARTONS = {"milk": ("blue", 4.2), "lemonade": ("lemon", 5.2), "cream": ("orange", 5), "coconut": ("teal", 5)}
# Tools at the front of the counter are nearer to us, so they are modelled a little larger than those on the ledge.
SCALE = {"ice": 1.25, "carton": 1.2, "pitcher": 1.2, "torch": 1.25, "sealer": 1.12, "jar": 1.12, "kettle": 1.15, "tin": 1.2, "steel": 1.2, "shaker": 1.15, "bowl": 1.05, "basin": 2.1, "whisk": 1.6, "blender": 1.2, "stirrer": 1.1, "spoon": 1.1, "scoop": 1.15}
# Tea leaves: their colour, and the colour of the band round the jar.
LEAVES = {"thai": (("tea", 3.4), "orange:5.2"), "green": (("grass", 3.4), "grass:4.6"), "black": (("cocoa", 2.4), "red:4"), "tuki": (("berry", 3), "grape:4.6")}
SYRUPS = {
    "pink": ("pink", 4.6), "cocoa": ("cocoa", 3), "okinawa": ("cocoa", 4.2), "banana": ("lemon", 5), "matcha": ("leaf", 5), "rabbit": ("wall", 6.4), "hazelnut": ("cocoa", 5), "pistachio": ("leaf", 6),
    "yuzu": ("orange", 6), "blueberry": ("blue", 3), "lychee": ("pink", 6), "peach": ("tea", 5.6), "strawberry": ("red", 4.6), "mulberry": ("berry", 3), "sakura": ("pink", 5.4),
}


def cube(mat, x, y, z, w, d, h, turn=0.0, lean=0.0, bias=0.0):
    """A box around its own middle, turned on its foot and then leaned."""
    from kit import mesh

    v = []
    for k in (-0.5, 0.5):
        for j in (-0.5, 0.5):
            for i in (-0.5, 0.5):
                a, b, c = i * w, j * d, k * h
                a, c = a * math.cos(lean) + c * math.sin(lean), c * math.cos(lean) - a * math.sin(lean)
                v.append((x + a * math.cos(turn) - b * math.sin(turn), y + a * math.sin(turn) + b * math.cos(turn), z + c))
    return mesh(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat, False, bias)


def round_box(mat, x0, y0, z0, w, d, h, r=4, top=1.0, bias=0.0):
    """An upright box with round corners. `top` widens or narrows it towards the top."""
    from kit import mesh

    ring = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (r - w / 2, d / 2 - r, 90), (r - w / 2, r - d / 2, 180), (w / 2 - r, r - d / 2, 270)):
        ring += [(cx + r * math.cos(math.radians(a + 15 * i)), cy + r * math.sin(math.radians(a + 15 * i))) for i in range(7)]
    n = len(ring)
    cx, cy = x0 + w / 2, y0 + d / 2
    v = [(cx + a, cy + b, z0) for a, b in ring] + [(cx + a * top, cy + b * top, z0 + h) for a, b in ring]
    return mesh(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mat, False, bias)


def frame(mat, x0, y0, z0, w, d, h, wall):
    """Four walls and nothing on top."""
    from kit import box

    box(mat, x0, y0, z0, w, wall, h)
    box(mat, x0, y0 + d - wall, z0, w, wall, h)
    box(mat, x0, y0, z0, wall, d, h)
    box(mat, x0 + w - wall, y0, z0, wall, d, h)


def ice():
    from kit import lathe

    lathe(STEEL, 0, 0, 0, [(19, 0), (21, 2), (25, 30), (26.5, 31), (26.5, 33), (24.5, 33), (23.5, 24), (0.1, 24)])
    lathe("orange:5.4", 0, 0, 12, [(22.6, 0), (23.6, 7)])
    rnd = random.Random(4)
    for ring, count, z in ((16, 9, 28), (8, 5, 32), (0, 1, 36)):
        for i in range(count):
            a = i / count * math.tau + rnd.uniform(-0.2, 0.2)
            s = rnd.uniform(9, 11)
            cube("blue:7.2", ring * math.cos(a), ring * math.sin(a), z + rnd.uniform(-1, 1), s, s, s, rnd.uniform(0, 1.5), rnd.uniform(-0.35, 0.35), rnd.choice((-0.5, 0, 0.4)))


def tub(kind):
    from kit import ball, box, lathe, tube

    ramp, step, shape = TUBS[kind]
    w, d, h = 43, 27, 19
    round_box(STEEL, -w / 2 + 2, -d / 2 + 2, 0, w - 4, d - 4, h, 3, 1.06)
    round_box("slate:4.6", -w / 2 + 1.6, -d / 2 + 1.6, 0, w - 3.2, d - 3.2, 4, 3)
    frame(SHINE, -w / 2, -d / 2, h, w, d, 2, 2.4)
    mat = f"{ramp}:{step}"
    x0, y0, iw, id_ = -w / 2 + 2.4, -d / 2 + 2.4, w - 4.8, d - 4.8
    box(f"{ramp}:{max(0, step - 1.4)}", x0, y0, h - 3, iw, id_, 4)
    rnd = random.Random(sum(map(ord, kind)))
    hill = lambda x, y: h + 1.5 + 5.5 * max(0, 1 - (x / (iw / 2)) ** 2) * max(0, 1 - (y / (id_ / 2)) ** 2)
    if shape in ("balls", "beads"):
        r = 3.1 if shape == "balls" else 1.9
        for j in range(int(id_ / (r * 1.7))):
            for i in range(int(iw / (r * 1.9))):
                x, y = x0 + r + i * r * 1.9 + (j % 2) * r * 0.9, y0 + r + j * r * 1.7
                if x < -x0 - r * 0.6:
                    honey = kind == "pearls" and rnd.random() < 0.28
                    ball("tea:4.6" if honey else mat, x, y, hill(x, y) + rnd.uniform(-0.6, 0.6), r, bias=rnd.choice((-0.4, 0, 0.5)))
    elif shape == "cubes":
        for j in range(4):
            for i in range(6):
                x, y = x0 + 4 + i * 6.2 + rnd.uniform(-1, 1), y0 + 3.4 + j * 5.2 + rnd.uniform(-0.6, 0.6)
                cube(mat, x, y, hill(x, y) + 0.5, 6, 5.4, 5, rnd.uniform(-0.6, 0.6), rnd.uniform(-0.25, 0.25), rnd.choice((-0.5, 0, 0.5)))
    elif shape == "slices":
        for j in range(3):
            for i in range(5):
                x, y = x0 + 4.6 + i * 7.3 + (j % 2) * 2, y0 + 4 + j * 6.6
                z = hill(x, y) - 1 + j * 0.3
                lathe(mat, x, y, z, [(4.6, 0), (4.6, 2)], bias=rnd.choice((-0.4, 0, 0.4)))
                lathe(f"{ramp}:{step + 1.3}", x, y, z + 2, [(3.2, 0), (3.2, 0.3)])
    elif shape in ("crumbs", "threads", "cookie"):
        for _ in range(170 if shape != "threads" else 60):
            x, y = rnd.uniform(x0 + 2, -x0 - 2), rnd.uniform(y0 + 2, -y0 - 2)
            up = rnd.choice((-0.9, 0, 0, 0.9))
            if shape == "threads":
                tube(mat, [(x - 4, y, hill(x, y)), (x, y + 1.6, hill(x, y) + 2.6), (x + 4, y - 1, hill(x, y))], 0.8, bias=up)
            else:
                s = rnd.uniform(2.4, 4)
                dark = shape == "cookie" and rnd.random() < 0.3
                cube("black:2" if dark else mat, x, y, hill(x, y), s, s, s, rnd.uniform(0, 1.5), rnd.uniform(-0.5, 0.5), up)
    else:
        # Cream, left in soft folds by the spatula.
        for j in range(4):
            y = y0 + 3 + j * 5.4
            tube(mat, [(x0 + 2 + t * (iw - 4) / 12, y + 1.2 * math.sin(t * 0.9 + j), hill(x0 + 2 + t * (iw - 4) / 12, y) - 2 + 0.8 * math.sin(t * 0.8 + j * 2)) for t in range(13)], 3.8, bias=(0.3, -0.3)[j % 2])


def carton(kind):
    from kit import ball, box, disc, leaf, mesh, tube

    ramp, step = CARTONS[kind]
    w, d, h = 29, 22, 40
    x, y = -w / 2, -d / 2
    box("wall:7.4", x, y, 0, w, d, h)
    box(f"{ramp}:{step}", x - 0.3, y - 0.3, 0, w + 0.6, d + 0.6, 21)
    box(f"{ramp}:{step - 1}", x - 0.4, y - 0.4, h - 9, w + 0.8, d + 0.8, 4)
    top = h + 13
    v = [(x, y, h), (x + w, y, h), (x + w, y + d, h), (x, y + d, h), (x, 0, top), (x + w, 0, top)]
    mesh(v, [(0, 1, 5, 4), (2, 3, 4, 5)], f"{ramp}:{step}")
    mesh(v, [(0, 4, 3), (1, 2, 5)], f"{ramp}:{step - 1}")
    box("wall:7.8", x, -1.2, top - 1, w, 2.4, 6)
    f = y - 0.6
    if kind == "milk":
        mesh([(7 * math.sin(a) * (0.55 + 0.45 * math.cos(a / 2) ** 0 if a else 0), f, 10 - 7 * math.cos(a)) for a in [i * math.tau / 24 for i in range(24)]], [tuple(range(24))], "white:8")
        mesh([(-5.4, f - 0.1, 13), (5.4, f - 0.1, 13), (0, f - 0.1, 22)], [(0, 1, 2)], "white:8")
    elif kind == "lemonade":
        disc("lemon:7.6", 0, f, 11, 8.4, 0.3)
        disc("lemon:6", 0, f - 0.2, 11, 6.8, 0.2)
        for i in range(6):
            a = i * math.tau / 6
            tube("lemon:8", [(0, f - 0.3, 11), (6.6 * math.cos(a), f - 0.3, 11 + 6.6 * math.sin(a))], 0.6)
        mesh([(4, f - 0.5, 18), (8, f - 0.5, 22), (13, f - 0.5, 23), (10, f - 0.5, 18)], [(0, 1, 2, 3)], "grass:4.4")
    else:
        for k in range(3):
            tube("wall:7.6", [(-10 + t * 2, f, 5 + k * 5 + 1.6 * math.sin(t * 0.75)) for t in range(11)], 1)


PITCHER = dict(low=18, high=21, tall=54)


def pitcher(part):
    """The shell gives the outline of the glass. The fittings are the parts that are solid enough to see."""
    from kit import box, lathe, mesh, tube

    low, high, tall = PITCHER.values()
    if part == "shell":
        lathe("white:7", 0, 0, 0, [(low, 0), (high, tall)])
        mesh([(-high + 2, -7, tall), (-high + 2, 7, tall), (-high - 9, 0, tall + 1), (-high + 1, 0, tall - 13)], [(0, 2, 1), (0, 3, 2), (1, 2, 3)], "white:7")
        return
    ring = [(high * math.cos(math.radians(a)), high * math.sin(math.radians(a)), tall) for a in range(200, 521, 8)]
    tube("blue:8", [(-high - 9, 0, tall + 1), *ring, (-high - 9, 0, tall + 1)], 1.1)
    tube("blue:7", [((low - 0.5) * math.cos(a * math.tau / 40), (low - 0.5) * math.sin(a * math.tau / 40), 1) for a in range(40)], 1, True)
    tube("blue:7", [(high - 1, 0, tall - 7), (high + 9, 0, tall - 6), (high + 13, 0, tall - 13), (high + 11, 0, tall - 32), (high + 6, 0, tall - 40), (low + 1, 0, tall - 42)], 2.6)
    for z in (16, 27, 38):
        r = low + (high - low) * z / tall
        tube("white:8", [((r + 0.3) * math.cos(math.radians(a)), (r + 0.3) * math.sin(math.radians(a)), z) for a in (-62, -52, -42)], 0.7)


def torch():
    from kit import disc, lathe, tube

    lathe("red:4.8", 0, 0, 0, [(9, 0), (10, 1), (10, 30), (8, 34), (5, 36)])
    lathe("sun:5.6", 0, 0, 11, [(10.3, 0), (10.3, 11)])
    disc("red:5", 0, -10.7, 16, 3.6, 0.3)
    lathe("black:2.6", 0, 0, 35, [(6, 0), (7, 2), (7, 10), (5, 12)])
    tube("black:3.4", [(3, 0, 38), (11, 0, 36), (12, 0, 28)], 2)
    tube(SHINE, [(-4, 0, 44), (-14, 0, 45), (-23, 0, 42)], 2.6)
    tube("gold:5.6", [(-22, 0, 42.4), (-29, 0, 40)], 3.6)


def sealer(down):
    from kit import ball, box, lathe, tube

    body, dark = "teal:5", "teal:3.8"
    round_box(dark, -42, -21, 0, 84, 42, 7, 9)
    round_box(body, -40, -19, 7, 80, 38, 2, 8)
    lathe(SHINE, -15, 0, 9, [(18, 0), (18, 2.4), (15, 2.6)])
    round_box(body, 14, -11, 9, 24, 26, 62, 5)
    round_box(body, -36, -17, 66, 76, 34, 22, 8)
    round_box("teal:6.2", -33, -14, 88, 70, 28, 2.4, 7)
    box("wall:7.8", -29, -17.8, 71, 30, 1, 13)
    drop = 17 if down else 0
    lathe("slate:4", -15, 0, 60 - drop, [(5, 0), (5, 8 + drop)])
    lathe(STEEL, -15, 0, 54 - drop, [(17, 0), (18, 2), (18, 6), (12, 7)])
    end = (58, -4, 58) if down else (58, -4, 104)
    tube(SHINE, [(38, -4, 78), end], 2.4)
    ball("orange:5.6", *end, 6)


def heap(leaf, x, y, z, r, count, seed):
    """A little hill of dry leaves."""
    ramp, step = leaf
    rnd = random.Random(seed)
    from kit import ball

    ball(f"{ramp}:{step - 0.8}", x, y, z, r, 0.32)
    for _ in range(count):
        a, k = rnd.uniform(0, math.tau), math.sqrt(rnd.random()) * 0.95
        s = rnd.uniform(2, 3.4)
        cube(f"{ramp}:{step}", x + r * k * math.cos(a), y + r * k * math.sin(a), z + r * 0.34 * math.sqrt(1 - k * k), s * 1.7, s, s * 0.7, rnd.uniform(0, 3), rnd.uniform(-0.5, 0.5), rnd.choice((-0.9, 0, 0, 1)))


def jar(tea):
    from kit import disc, lathe, mesh

    leaf, band = LEAVES[tea]
    lathe("wall:7", 0, 0, 0, [(17, 0), (20, 2), (21, 8), (21, 38), (19, 42), (20.5, 43), (20.5, 46), (18, 46), (17.4, 40), (0.1, 39)])
    lathe(band, 0, 0, 10, [(21.4, 0), (21.4, 3)])
    lathe(band, 0, 0, 33, [(21.4, 0), (21.4, 3)])
    disc("wall:8", 0, -21.4, 23, 7.6, 0.3)
    # Two leaves on the label.
    for s, lean in ((-1, 0.5), (1, 0.5)):
        mesh([(0, -22, 17.6), (s * 3.6, -22, 19), (s * 6, -22, 23), (s * 6.2, -22, 27.6), (s * 2.6, -22, 26), (s * 0.4, -22, 22)], [(0, 1, 2, 3, 4, 5)], f"{leaf[0]}:{leaf[1] + (1 if s > 0 else 0.2)}")
    heap(leaf, 0, 0, 42, 17, 90, len(tea))


def scoop(tea):
    from kit import ball, lathe, tube

    tube("wood:5", [(10, 0, 2), (24, 0, 6), (34, 0, 10)], 2.4)
    lathe("wood:5.4", 0, 0, -6, [(5, 0), (11, 4), (13, 10), (11.4, 10), (9, 5), (0.1, 4)])
    if tea:
        heap(LEAVES[tea][0], 0, 0, 3, 11, 46, 7)


RING = 129


def stand():
    """A wooden foot, a brass post and the ring that carries the cloth filter."""
    from kit import ball, lathe, tube

    lathe("wood:4.6", 0, 0, 0, [(36, 0), (37, 1.6), (37, 4), (35, 6)])
    lathe("wood:6", 0, 0, 6, [(33, 0), (33, 0.4)])
    lathe("gold:5", 33, 9, 5, [(5, 0), (5, 2), (2.6, 4)])
    tube("gold:5", [(33, 9, 6), (33, 9, RING + 6)], 2.3)
    ball("gold:5.6", 33, 9, RING + 8, 3.6)
    tube("gold:5", [(33, 9, RING), (19, 5, RING)], 1.8)
    tube("gold:5.6", [(19.6 * math.cos(a * math.tau / 40), 19.6 * math.sin(a * math.tau / 40), RING) for a in range(40)], 1.5, True)


def sock(tea, wet):
    """The long cloth filter that Thai tea is brewed through. The middle of its hoop is at 0, 0, 0."""
    from kit import lathe, tube

    shape = [(18, 0), (17.6, -10), (16, -22), (12.6, -34), (8, -43), (3, -48), (0.1, -49)]
    lathe("wall:6.6:cloth", 0, 0, 0, shape[::-1])
    if wet:
        ramp, step = LEAVES[tea][0]
        stain = [(r + 0.5, z) for r, z in [(17.2, -13), *shape[2:]]]
        lathe(f"{ramp}:{step + 1.4}:cloth", 0, 0, 0, stain[::-1])
    tube("gold:5.4", [(18.2 * math.cos(a * math.tau / 40), 18.2 * math.sin(a * math.tau / 40), 1.4) for a in range(40)], 1.5, True)
    tube("wood:5", [(17, -5, 1.4), (30, -12, 2.4), (42, -18, 3.4)], 2.6)
    if tea:
        heap(LEAVES[tea][0], 0, 0, -3, 16.4, 80, 3)
    else:
        lathe("wall:4.6", 0, 0, -2, [(17, 0), (17, 0.4)])


def kettle():
    from kit import ball, lathe, tube

    lathe("teal:5", 0, 0, 0, [(20, 0), (24, 3), (26, 12), (23, 25), (15, 33), (13, 34)])
    lathe("teal:3.8", 0, 0, 0, [(21.5, 0), (24.4, 3), (24.8, 5)])
    lathe("teal:6", 0, 0, 33.6, [(14, 0), (14, 1.6), (9, 5), (0.1, 6.4)])
    ball("gold:5.8", 0, 0, 42.5, 3.4)
    tube("teal:5.2", [(-20, 0, 11), (-29, 0, 16), (-34, 0, 27), (-41, 0, 34)], 4)
    tube("teal:6", [(-39.6, 0, 33), (-42.4, 0, 35.6)], 4.6)
    tube("teal:4", [(-15, 0, 29), (-19, 0, 45), (-13, 0, 56)], 1.8)
    tube("teal:4", [(15, 0, 29), (19, 0, 45), (13, 0, 56)], 1.8)
    tube("wood:5", [(-14, 0, 55), (-7, 0, 59.6), (7, 0, 59.6), (14, 0, 55)], 3.2)


def tin():
    """Condensed milk with the shop's own label."""
    from kit import disc, lathe, mesh

    lathe(STEEL, 0, 0, 0, [(13, 0), (13.6, 1), (13, 2), (13, 31), (13.8, 32), (13.8, 33.4), (12.4, 33.4), (12, 31), (0.1, 31)])
    lathe("wall:8", 0, 0, 31.2, [(12, 0), (12, 0.4)])
    lathe("orange:5.4", 0, 0, 4, [(13.5, 0), (13.5, 24)])
    lathe("wall:7.6", 0, 0, 24, [(13.8, 0), (13.8, 2)])
    disc("wall:8", 0, -13.7, 14.6, 7.4, 0.3)
    mesh([(4 * math.sin(a), -14.4, 13 - 4 * math.cos(a)) for a in [i * math.tau / 20 for i in range(20)]], [tuple(range(20))], "blue:4.6")
    mesh([(-3.4, -14.5, 15), (3.4, -14.5, 15), (0, -14.5, 21)], [(0, 1, 2)], "blue:4.6")


def steel():
    """The pitcher for pulling tea."""
    from kit import lathe, mesh, tube

    lathe(STEEL, 0, 0, 0, [(17, 0), (18, 2), (21, 48), (22, 49), (22, 50.6), (20.4, 50.6), (17, 8), (0.1, 7)])
    for z in (9, 40):
        lathe("slate:4.2", 0, 0, z, [(18.6 + z * 0.052, 0), (18.6 + z * 0.052, 1.4)])
    mesh([(-20, -8, 50), (-20, 8, 50), (-32, 0, 52), (-20, 0, 36)], [(0, 2, 1), (0, 3, 2), (1, 2, 3)], SHINE)
    tube("slate:6.6", [(20, 0, 43), (31, 0, 43), (34, 0, 37), (32, 0, 19), (27, 0, 13), (18, 0, 13)], 2.6)


def shaker():
    from kit import disc, lathe

    lathe(STEEL, 0, 0, 0, [(12.4, 0), (13.4, 1.6), (17, 41), (17.4, 42)])
    lathe("slate:6.6", 0, 0, 42, [(17.8, 0), (17.8, 2.4), (16.6, 5), (11, 15), (10, 17)])
    lathe("orange:5.4", 0, 0, 58, [(10.4, 0), (10.4, 9), (9, 11.4), (0.1, 12)])
    disc("wall:7.8", 0, -16.6, 22, 7, 0.3)
    disc("orange:5.2", 0, -17, 22, 4, 0.3)


def bowl(full):
    from kit import lathe

    lathe("teal:5", 0, 0, 0, [(11, 0), (11.4, 3), (19, 6), (25, 13), (27, 23), (27, 24.4), (25, 24.4), (23, 14), (16, 8), (0.1, 7)])
    if full:
        lathe("leaf:5.6", 0, 0, 18, [(24, 0), (0.1, 0.3)])
        rnd = random.Random(2)
        for _ in range(26):
            a, k = rnd.uniform(0, math.tau), 21 * math.sqrt(rnd.random())
            lathe("leaf:7", k * math.cos(a), k * math.sin(a), 18.4, [(rnd.uniform(1, 2.2), 0), (0.1, 0.5)])


def whisk():
    """Bamboo: a stout handle and a crown of fine tines."""
    from kit import lathe, tube

    lathe("gold:5.4", 0, 0, 22, [(5, 0), (4.6, 4), (4.6, 24), (4, 25), (0.1, 25.4)])
    lathe("red:3", 0, 0, 20, [(5.4, 0), (5.4, 2.4)])
    for i in range(18):
        a = i * math.tau / 18
        x, y = math.cos(a), math.sin(a)
        tube("gold:7" if i % 2 else "gold:6", [(4.4 * x, 4.4 * y, 21), (8 * x, 8 * y, 10), (8.4 * x, 8.4 * y, 4), (6 * x, 6 * y, 0)], 0.75)


BLENDER = dict(low=15, high=21, foot=30, tall=88)


def blender(part):
    from kit import ball, disc, lathe, tube

    low, high, foot, tall = BLENDER.values()
    if part == "shell":
        lathe("white:7", 0, 0, foot, [(low, 0), (high, tall - foot)])
        return
    lathe("orange:5.2", 0, 0, 0, [(25, 0), (26, 2), (24, 17), (19, 25), (17, 27)])
    lathe("black:2.4", 0, 0, 0, [(26.2, 0), (26.6, 2)])
    lathe("slate:6", 0, 0, 26.4, [(17, 0), (17, 3.6), (15, 4)])
    disc("wall:7.6", 0, -25.2, 11, 6.6, 0.4)
    disc("orange:3.4", 0, -25.8, 11, 3.2, 0.6)
    tube("wall:8", [(0, -26.6, 11), (2, -26.6, 13)], 0.8)
    tube("blue:7", [((low + 0.4) * math.cos(a * math.tau / 40), (low + 0.4) * math.sin(a * math.tau / 40), foot + 1) for a in range(40)], 1, True)
    lathe("orange:5.2", 0, 0, tall, [(high + 1, 0), (high + 1, 4), (high - 2, 6), (7, 6.4)])
    lathe("orange:4", 0, 0, tall + 6, [(7, 0), (7, 5), (0.1, 5.4)])
    tube("orange:5.6", [(high - 1, 0, tall - 5), (high + 10, 0, tall - 7), (high + 11, 0, tall - 16), (high + 6, 0, foot + 14), (low + 2, 0, foot + 10)], 2.6)


def spoon(x=0.0, z=0.0, lean=0.0):
    from kit import ball, tube

    end = (x + lean * 58, 0, z + 60)
    tube(SHINE, [(x, 0, z + 6), end], 1.2)
    ball(SHINE, *end, 2.4)
    ob = ball("slate:6.4", x, 0, z + 5, 6, 1.4)
    for q in ob.data.vertices:
        q.co.y *= 0.35


def stirrer():
    """Long spoons waiting in a steel cup."""
    from kit import lathe

    spoon(-3, 4, -0.1)
    spoon(4, 4, 0.14)
    lathe(STEEL, 0, 0, 0, [(10, 0), (11, 1), (12.4, 28), (13, 29), (13, 30), (11.6, 30), (10.4, 8), (0.1, 7)])
    lathe("orange:5.4", 0, 0, 12, [(12, 0), (12.3, 6)])


def bottle(kind):
    from kit import lathe, tube

    ramp, step = SYRUPS[kind]
    lathe(f"{ramp}:{step}", 0, 0, 0, [(10, 0), (11, 1.4), (11, 26), (9, 31), (4.6, 34), (4.4, 36)])
    lathe("wall:7.8", 0, 0, 6, [(11.3, 0), (11.3, 17)])
    lathe("black:3", 0, 0, 36, [(5, 0), (5, 4), (2, 5)])
    tube("slate:6", [(0, 0, 40), (0, 0, 46)], 1.6)
    tube("black:3.6", [(3, 0, 47), (-5, 0, 47), (-9, -1, 45)], 2)


def cloth():
    """A striped tea towel, folded twice."""
    from kit import box, mesh

    for i, (w, d) in enumerate(((52, 30), (51, 29), (50, 28))):
        for k in range(10):
            box("orange:4.6:" if k % 3 == 1 else "wall:7.4:", -w / 2 + k * w / 10, -d / 2, i * 2.6, w / 10, d, 2.3)
    # One corner is turned back.
    mesh([(26, -14, 7.8), (12, -14, 7.8), (26, 2, 7.8), (14, -3, 12)], [(0, 1, 3), (0, 3, 2), (1, 2, 3)], "orange:5.6:")


def plant():
    from kit import bush, lathe

    lathe("orange", 0, 0, 0, [(9, 0), (12.5, 15), (13.6, 15), (13.6, 19), (11.6, 19), (11, 16)])
    lathe("cocoa:2.6:", 0, 0, 16, [(11.4, 0), (11.4, 0.6)])
    bush("leaf", 0, 0, 27, 11, 60, length=14, width=8, seed=4)


def fruit():
    from kit import ball, lathe

    lathe("tealdeep", 0, 0, 0, [(9, 0), (10, 2.4), (19, 9), (23, 15), (21.4, 15), (17, 10)])
    for x, y, z, r, mat in ((-9, 5, 17, 8, "orange:5:"), (8, 6, 17, 8, "orange:5:"), (0, -6, 17, 7.6, "leaf:5.4:"), (0, 3, 25, 8, "orange:5.4:"), (13, -5, 17, 6.4, "leaf:5.4:"), (-13, -4, 17, 6.4, "lemon:6:")):
        ball(mat, x, y, z, r)


def tools():
    """name: (model, canvas width, canvas height, foot from the left, foot from the bottom, tilt)."""
    out = {"ice": (ice, 64, 72, 32, 18, 0)}
    for k in TUBS:
        out[f"tub-{k}"] = (lambda k=k: tub(k), 48, 44, 24, 9, 0)
    for k in CARTONS:
        for t in (0, 60):
            out[f"carton-{k}" + ("-60" if t else "")] = (lambda k=k: carton(k), *((46, 70, 23, 11) if not t else (92, 84, 46, 42)), t)
    for t in (0, 60):
        for part in ("shell", "fittings"):
            out[f"pitcher{'-60' if t else ''}-{part}"] = (lambda p=part: pitcher(p), *((72, 74, 33, 13) if not t else (112, 108, 56, 54)), t)
    out["torch"] = (torch, 52, 56, 34, 8, 0)
    out["torch-25"] = (torch, 76, 76, 46, 38, 25)
    out["sealer"] = (lambda: sealer(False), 114, 120, 46, 14, 0)
    out["sealer-down"] = (lambda: sealer(True), 114, 120, 46, 14, 0)
    for t in LEAVES:
        out[f"jar-{t}"] = (lambda t=t: jar(t), 50, 74, 25, 15, 0)
        out[f"scoop-{t}"] = (lambda t=t: scoop(t), 72, 40, 26, 16, 0)
        for wet in (False, True):
            out[f"filter-{t}" + ("-wet" if wet else "")] = (lambda t=t, wet=wet: sock(t, wet), 78, 74, 24, 58, 0)
    out["scoop"] = (lambda: scoop(None), 72, 40, 26, 16, 0)
    out["filter"] = (lambda: sock(None, False), 78, 74, 24, 58, 0)
    out["stand"] = (stand, 84, 150, 42, 23, 0)
    out["kettle"] = (kettle, 88, 78, 52, 16, 0)
    out["kettle-30"] = (kettle, 120, 112, 60, 56, 30)
    out["tin"] = (tin, 34, 46, 17, 9, 0)
    out["tin-60"] = (tin, 64, 60, 32, 30, 60)
    out["steel"] = (steel, 76, 72, 35, 14, 0)
    out["steel-60"] = (steel, 112, 108, 56, 54, 60)
    out["shaker"] = (shaker, 42, 78, 21, 11, 0)
    for name, t in (("shaker-held", 0.001), ("shaker-left", 25), ("shaker-right", -25)):
        out[name] = (shaker, 90, 88, 45, 44, t)
    out["bowl"] = (lambda: bowl(True), 60, 50, 30, 15, 0)
    out["basin"] = (lambda: bowl(False), 60, 50, 30, 15, 0)
    out["whisk"] = (whisk, 24, 54, 12, 8, 0)
    out["blender-shell"] = (lambda: blender("shell"), 72, 116, 32, 16, 0)
    out["blender-fittings"] = (lambda: blender("fittings"), 72, 116, 32, 16, 0)
    out["stirrer"] = (stirrer, 40, 70, 18, 9, 0)
    out["spoon"] = (spoon, 20, 66, 10, 8, 0)
    for k in SYRUPS:
        out[f"bottle-{k}"] = (lambda k=k: bottle(k), 30, 56, 16, 9, 0)
    # Nobody needs these to make a drink. They make the bench look lived in.
    out["dress-cloth"] = (cloth, 66, 44, 33, 20, 0)
    out["dress-plant"] = (plant, 62, 72, 31, 14, 0)
    out["dress-fruit"] = (fruit, 58, 58, 29, 18, 0)
    grown = lambda name, model, *size, tilt: (model, *(math.ceil(v * SCALE.get(name.split("-")[0], 1)) for v in size), tilt)
    return {name: grown(name, *spec[:-1], tilt=spec[-1]) for name, spec in out.items()}


# The middle that a held tool turns about, and where its liquid leaves it, both in the tool's own upright space.
MIDDLE = {"carton": (0, 0, 26), "pitcher": (0, 0, 28), "torch": (0, 0, 22), "kettle": (0, 0, 24), "tin": (0, 0, 16), "steel": (0, 0, 26), "shaker": (0, 0, 34)}
TIPS = {"carton": (-14.5, 0, 56), "pitcher": (-30, 0, 55), "torch": (-30, 0, 40), "kettle": (-43, 0, 36), "tin": (-13, 0, 33), "steel": (-32, 0, 52)}


def points():
    """Feet and pouring points in canvas pixels, for the game."""
    out = {}
    for name, (_, w, h, fx, fy, tilt) in tools().items():
        if name.endswith("-fittings"):
            continue
        name = name.replace("-shell", "")
        if name == "blender":
            out["blender-idle"] = {"w": w, "h": h, "foot": [fx, h - fy]}
        kind = name.split("-")[0]
        p = {"w": w, "h": h, "foot": [fx, h - fy]}
        if kind in TIPS and tilt:
            (x, _, z), (_, _, mz), a, s = TIPS[kind], MIDDLE[kind], math.radians(tilt), SCALE[kind]
            x, z = x * s, (z - mz) * s
            p["tip"] = [round(fx + x * math.cos(a) - z * math.sin(a)), round(h - fy - (z * math.cos(a) + x * math.sin(a)) * COS)]
        out[name] = p
    # The middle of an open top above the foot, and how wide it is.
    for name, wide, z in (("steel", 20.4, 50), ("basin", 24, 17)):
        s = SCALE[name]
        out[name]["rim"] = [round(z * COS * s), round(wide * s)]
    s, foot = SCALE["sealer"], out["sealer"]["foot"]
    out["sealer"]["plate"] = [round(foot[0] - 15 * s), round(foot[1] - 11.6 * COS * s)]
    return out


def main():
    import bpy
    import kit
    from kit import capture, reset
    from mathutils import Matrix, Vector

    out = Path(sys.argv[-1]) / "tools"
    out.mkdir(parents=True, exist_ok=True)
    part, parts = (int(v) for v in os.environ.get("PART", "0/1").split("/"))
    only = os.environ.get("ONLY", "").split()
    for i, (name, (model, w, h, fx, fy, tilt)) in enumerate(tools().items()):
        if i % parts != part or only and not any(name.startswith(o) for o in only):
            continue
        reset()
        model()
        kind = name.split("-")[0]
        turn = Matrix.Scale(SCALE.get(kind, 1), 4)
        if tilt:
            turn = turn @ Matrix.Rotation(math.radians(-tilt), 4, "Y") @ Matrix.Translation(-Vector(MIDDLE[kind]))
        elif kind == "carton":
            turn = turn @ Matrix.Rotation(math.radians(-24), 4, "Z")
        for ob in bpy.data.objects:
            if ob.type == "MESH":
                ob.matrix_world = turn @ ob.matrix_world
        capture(out / name, (-fx, -fy, w, h), SUN)
        print("tool", name)


if __name__ == "__main__":
    main()
