"""The workbench: its backdrop, tools, ingredient tubs and interface icons."""
import math

import numpy as np

from paint import INDEX, Canvas, grow, move, shrink, smooth, value_noise

W, H = 704, 448
BENCH = 240  # back edge of the worktop


def cylinder(c, m, ramp, step, contrast=1.0):
    """Round metal or glaze: a bright band left of centre, a dark one on the right, and a thin reflected edge."""
    ys, xs = np.nonzero(m)
    x0, x1 = xs.min(), xs.max()
    t = (c.xx - x0) / max(1, x1 - x0)
    c.fill(m, ramp, step)
    for a, b, d in ((0, 0.08, -0.6), (0.16, 0.3, 1.1), (0.3, 0.42, 0.5), (0.66, 0.82, -0.9), (0.82, 0.94, -1.6), (0.94, 1.01, -0.5)):
        c.shade(m & (t >= a) & (t < b), d * contrast)


def rim(c, cx, y, rx, ry, ramp, step, inside=None):
    m = c.oval(cx, y, rx, ry)
    c.fill(m, ramp, step + 1)
    hole = c.oval(cx, y, rx - 2, ry - 1)
    c.fill(hole, *(inside or (ramp, step - 2)))
    return hole


def bench(time="morning"):
    c = Canvas(W, H, 23)
    wall = c.rect(0, 0, W, BENCH)
    c.fill(wall, "wall", 3)
    tw, th = 32, 18
    n = np.random.default_rng(3)
    for j in range(-1, BENCH // th + 1):
        for i in range(-1, W // tw + 2):
            x, y = i * tw - (j % 2) * tw // 2, j * th + 4
            tile = c.rect(x, y, x + tw - 2, y + th - 2)
            c.shade(tile, float(n.choice([-0.35, 0, 0, 0.3, 0.45])))
            c.shade(c.rect(x, y, x + tw - 3, y) & wall, 0.8)
            c.shade(c.rect(x + 3, y + 3, x + 9, y + 3) & wall, 0.8)
    grout = wall & (((c.yy - 4) % th == th - 1))
    for j in range(-1, BENCH // th + 1):
        row = (c.yy >= j * th + 4) & (c.yy < j * th + 4 + th - 1)
        grout |= wall & row & ((c.xx + (j % 2) * tw // 2) % tw == tw - 1)
    c.fill(grout, "wall", 1.6)
    # A band of teal and mango tiles, set in a kanok-inspired zigzag.
    band = c.rect(0, 184, W, 219)
    c.fill(band, "teal", 2)
    for i in range(-1, W // 24 + 1):
        x = i * 24
        leaf = c.blob([(x + 12, 188), (x + 20, 201), (x + 15, 214), (x + 12, 208), (x + 9, 214), (x + 4, 201)])
        c.fill(leaf, "mango", 2.6)
        c.shade(leaf & (c.xx > x + 12), -1)
        c.fill(c.oval(x + 12, 203, 2, 3), "teal", 1)
        c.fill(c.oval(x, 201, 3, 3), "cha", 2.6)
        c.shade(c.rect(x, 184, x, 219), -1)
    for y in (184, 219):
        c.fill(c.rect(0, y, W, y + 1), "wall", 1.6)
    top = c.rect(0, BENCH, W, H)
    c.wood(top, 3.4, 77, density=0.03)
    for y in (300, 372):
        c.shade(c.rect(0, y, W, y), -1.5)
        c.shade(c.rect(0, y + 1, W, y + 1), 0.7)
    c.wood(c.rect(0, BENCH, W, BENCH + 6), 4.8, 78)
    c.shade(c.rect(0, BENCH, W, BENCH), 1.3)
    c.shade(c.rect(0, BENCH - 6, W, BENCH - 1), -1.2)
    beams = c.none()
    if time != "evening":
        for x0, x1 in ((40, 110), (120, 190), (250, 320), (330, 400)):
            beams |= c.poly([(x0, 0), (x1, 0), (x1 + 270, H), (x0 + 270, H)])
        # Leaf shadows break up the light.
        for _ in range(46):
            x, y, a = c.rng.uniform(60, 640), c.rng.uniform(0, 260), c.rng.uniform(0, 6.28)
            beams &= ~c.poly([(x, y), (x + math.cos(a) * 13 + 4, y + math.sin(a) * 13), (x + math.cos(a) * 25, y + math.sin(a) * 25), (x + math.cos(a) * 13 - 4, y + math.sin(a) * 13 + 3)])
        c.shade(~beams, -0.5)
        c.shade(beams, 0.7)
    else:
        c.shade(top | wall, -1.1)
        c.shade(c.oval(352, 210, 260, 190), 0.8)
    return c


# Tools -------------------------------------------------------------------------------------------------------
TEAS = {"thai": ("cha", 1.6, "cha"), "green": ("moss", 1.4, "moss"), "black": ("cocoa", 1.2, "berry"), "tuki": ("berry", 0.8, "ube")}


def jar(c, tea):
    leaf, step, label = TEAS[tea]
    body = c.rect(3, 14, 48, 62, 4)
    cylinder(c, body, "wall", 3.6)
    c.fill(c.rect(9, 28, 42, 50), label, 2)
    c.fill(c.rect(11, 30, 40, 48), "wall", 5)
    icon = c.leaf
    icon(17, 44, -0.8, 13, leaf, step + 1)
    icon(29, 45, -1.9, 11, leaf, step + 2)
    hole = rim(c, 25.5, 13, 21, 7, "wall", 3.4)
    c.fill(hole, leaf, step - 0.6)
    heap = c.oval(25, 11, 17, 6) & (c.yy < 17)
    c.fill(heap, leaf, step)
    crumbs(c, heap, 60)


def crumbs(c, m, n):
    ys, xs = np.nonzero(m)
    for k in c.rng.integers(0, len(ys), n):
        c.shade(c.rect(xs[k], ys[k], xs[k] + int(c.rng.integers(0, 3)), ys[k]) & m, float(c.rng.choice([-1, 1, 1.4])))


def scoop(c, tea):
    handle = c.stroke([(22, 13), (45, 4)], 5, False, 4)
    c.fill(handle, "wood", 4)
    c.round_off(handle, 1, 1, 1)
    bowl = c.blob([(2, 9), (14, 6), (25, 10), (23, 20), (12, 23), (3, 17)])
    c.fill(bowl, "wood", 3)
    c.round_off(bowl, 1.2, 1.2, 2)
    if tea:
        leaf, step, _ = TEAS[tea]
        heap = c.blob([(3, 10), (8, 3), (16, 2), (23, 9), (13, 13)])
        c.fill(heap, leaf, step)
        crumbs(c, heap, 26)
    else:
        c.shade(c.oval(13, 11, 9, 3), -1.5)


def stand(c):
    """Brass stand with the ring that holds the cloth filter."""
    post = c.rect(68, 6, 72, 128)
    cylinder(c, post, "mango", 2, 0.8)
    foot = c.oval(56, 130, 40, 7)
    c.fill(foot, "wood", 2.4)
    c.shade(foot & ~move(foot, 0, 2), 1.4)
    arm = c.rect(40, 10, 71, 13)
    c.fill(arm, "mango", 2)
    c.shade(c.rect(40, 10, 71, 10), 1.4)


def filter_(c, tea, wet):
    """The long cloth sock that Thai tea is brewed through."""
    leaf, step, _ = TEAS[tea] if tea else ("wall", 3, None)
    bag = c.poly(smooth([(8, 8), (10, 26), (17, 44), (25, 54), (33, 44), (40, 26), (42, 8)], False))
    c.fill(bag, "wall", 3.4)
    for x, d in ((16, -0.8), (23, 0.7), (31, -0.9), (37, -1)):
        c.shade(c.stroke([(x, 9), (25 + (x - 25) * 0.4, 46)], 2, False, 1) & bag, d)
    c.shade(bag & ~move(bag, -2, 0), -1.2)
    if wet:
        stain = bag & (c.yy > 16 + 4 * np.sin(c.xx / 4))
        c.fill(stain, leaf, step + 1.6)
        c.shade(stain & ~move(stain, 2, 0), 0.8)
        c.shade(stain & ~move(stain, -3, 0), -1)
        c.shade(stain & (c.yy > 38), -0.8)
    hoop = c.oval(25, 8, 19, 5)
    c.fill(hoop, "mango", 2.4)
    c.shade(hoop & ~move(hoop, 1, 1), 1.3)
    c.fill(c.oval(25, 8, 16, 3), leaf if tea else "wall", step - 0.4 if tea else 1.6)
    handle = c.stroke([(43, 7), (66, 4)], 5)
    c.fill(handle, "wood", 3)
    c.round_off(handle, 1, 1, 1)


def kettle(c):
    spout = c.poly([(17, 38), (4, 20), (1, 20), (3, 16), (12, 17), (27, 30)])
    cylinder(c, spout, "teal", 3)
    body = c.blob([(16, 52), (18, 32), (30, 22), (48, 22), (60, 32), (62, 52), (54, 60), (24, 60)])
    cylinder(c, body, "teal", 2.6)
    lid = c.blob([(27, 24), (39, 18), (51, 24), (39, 26)])
    c.fill(lid, "teal", 3.6)
    c.fill(c.oval(39, 16, 3, 3), "mango", 3)
    h = c.stroke([(21, 28), (22, 8), (40, 2), (57, 8), (58, 28)], 4, True)
    c.fill(h, "wood", 3)
    c.round_off(h, 1, 1, 1)
    c.shade(c.rect(16, 56, 62, 60) & body, -0.8)
    for k in range(4):
        c.leaf(30 + k * 6, 47, -1.2 + k * 0.3, 7, "mango", 3, vein=False)


def tin(c):
    """Sweetened condensed milk, our own label."""
    body = c.rect(3, 6, 30, 42)
    cylinder(c, body, "stone", 3.4)
    label = c.rect(3, 11, 30, 37)
    cylinder(c, label, "cha", 2.6, 0.8)
    c.fill(c.oval(16, 24, 9, 8), "wall", 5)
    c.fill(c.blob([(11, 25), (12, 20), (16, 18), (20, 20), (22, 25), (16, 30)]), "blue", 2)
    c.fill(c.rect(13, 23, 14, 24) | c.rect(18, 23, 19, 24), "white", 3)
    hole = rim(c, 16.5, 6, 14, 4, "stone", 3)
    c.fill(hole, "wall", 4)


def steel(c, w=44, h=52):
    """A pulling pitcher. The game draws the tea ribbon from its lip."""
    body = c.poly([(8, 8), (8 + w, 8), (5 + w, 8 + h), (11, 8 + h)])
    cylinder(c, body, "stone", 3)
    for y in (16, 8 + h - 6):
        c.shade(body & (c.yy == y), -1.2)
        c.shade(body & (c.yy == y + 1), 0.9)
    lip = c.poly([(8, 5), (1, 3), (8, 14)])
    c.fill(lip, "stone", 4)
    grip = c.stroke([(8 + w - 1, 15), (8 + w + 12, 17), (8 + w + 11, 40), (4 + w, 44)], 4, True)
    c.fill(grip, "stone", 2)
    c.round_off(grip, 1.3, 1, 1)
    rim(c, 8 + w / 2, 8, w / 2, 5, "stone", 3)


def shaker(c):
    body = c.poly([(8, 30), (40, 30), (36, 76), (12, 76)])
    cylinder(c, body, "stone", 3)
    cap = c.poly([(8, 30), (12, 14), (36, 14), (40, 30)])
    cylinder(c, cap, "stone", 3.4)
    top = c.rect(16, 2, 32, 14, 3)
    cylinder(c, top, "mango", 2.6)
    c.shade(c.rect(8, 30, 40, 30), -2)
    c.shade(c.rect(8, 31, 40, 31), 1)
    c.text_rows(19, 48, [".###.....", "#...###..", "#.....##.", "#######.#", "#.#####.#", ".#.....#."], "ink", 1)


def bowl(c):
    body = c.blob([(3, 14), (9, 34), (24, 42), (46, 42), (61, 34), (67, 14)]) & (c.yy >= 13)
    cylinder(c, body, "teal", 2)
    c.shade(body & (value_noise(c.h, c.w, 6, 6, 4) > 0.75), 0.9)
    hole = rim(c, 35, 13, 32, 9, "teal", 2.6)
    c.fill(hole, "matcha", 1.6)
    foam = c.oval(33, 13, 24, 6)
    c.fill(foam, "matcha", 2.4)
    c.shade(foam & (value_noise(c.h, c.w, 3, 2, 9) > 0.62), 1)


def whisk(c):
    h = c.rect(12, 2, 20, 30, 2)
    c.wood(h, 5, 2, vertical=True)
    c.round_off(h, 1, 1, 2)
    for k in range(9):
        c.fill(c.stroke([(16 + (k - 4) * 0.7, 29), (16 + (k - 4) * 2.4, 44), (16 + (k - 4) * 1.6, 54)], 1, True), "wood", 5 + (k % 2))
    c.fill(c.rect(11, 28, 21, 31), "cocoa", 2)


def blender(c):
    base = c.poly([(12, 88), (56, 88), (62, 118), (6, 118)])
    cylinder(c, base, "cha", 2.4)
    knob = c.oval(34, 104, 8, 8)
    c.fill(knob, "wall", 5)
    c.shade(knob & ~move(knob, -1, -1), -1.6)
    c.fill(c.stroke([(34, 104), (39, 99)], 2), "ink", 1)
    c.fill(c.rect(6, 116, 62, 118), "ink", 1)
    lid = c.rect(8, 6, 60, 13, 2)
    c.fill(lid, "cha", 2)
    c.shade(c.rect(9, 7, 59, 8), 1.2)
    c.fill(c.rect(26, 1, 42, 6), "cha", 3)
    # The glass is open so the game can draw the drink inside.
    glass = c.poly([(9, 14), (59, 14), (53, 88), (15, 88)])
    edge = glass & ~shrink(glass)
    c.fill(edge, "white", 1)
    c.fill(c.stroke([(15, 20), (20, 80)], 2), "white", 3)
    grip = c.stroke([(58, 24), (69, 28), (66, 66), (55, 70)], 4, True)
    c.fill(grip, "cha", 2)
    c.round_off(grip, 1, 1, 1)


def carton(c, kind):
    ramp, step, art = {"milk": ("blue", 3, "white"), "lemonade": ("lemon", 2, "moss"), "cream": ("cha", 3, "wall"), "coconut": ("teal", 4, "wall")}[kind]
    front = c.rect(4, 18, 28, 62)
    side = c.poly([(28, 18), (37, 14), (37, 58), (28, 62)])
    c.fill(front, "wall", 5)
    c.fill(side, "wall", 3)
    c.fill(front & (c.yy > 34), ramp, step)
    c.fill(side & (c.yy > 32), ramp, step - 1.2)
    roof = c.poly([(4, 18), (9, 8), (32, 5), (37, 14), (28, 18)])
    c.fill(roof, ramp, step)
    c.shade(roof & (c.xx > 28), -1)
    c.fill(c.rect(9, 3, 32, 8), "wall", 5)
    c.shade(c.rect(9, 8, 32, 8), -1.5)
    if kind == "milk":
        c.fill(c.blob([(10, 50), (12, 42), (16, 36), (20, 42), (22, 50), (16, 55)]), "white", 3)
    elif kind == "lemonade":
        c.fill(c.oval(16, 47, 8, 7), "lemon", 3)
        for a in range(6):
            c.fill(c.stroke([(16, 47), (16 + math.cos(a) * 6, 47 + math.sin(a) * 6)], 1), "lemon", 1)
        c.leaf(20, 40, -0.6, 8, "moss", 2)
    else:
        for k in range(4):
            c.fill(c.stroke([(8, 42 + k * 5), (16, 39 + k * 5), (25, 42 + k * 5)], 2, True), "wall", 5)
    c.fill(c.rect(8, 22, 24, 28), ramp, step - 1)
    c.fill(c.rect(10, 24, 22, 25), "wall", 5)


SYRUPS = {
    "pink": ("pink", 2), "cocoa": ("cocoa", 2), "okinawa": ("wood", 2), "banana": ("lemon", 2), "matcha": ("matcha", 2), "rabbit": ("wall", 4), "hazelnut": ("cocoa", 3), "pistachio": ("moss", 3),
    "yuzu": ("mango", 3), "blueberry": ("blue", 1), "lychee": ("pink", 3), "peach": ("cha", 3), "strawberry": ("red", 2), "mulberry": ("berry", 1), "sakura": ("pink", 3),
}


def bottle(c, kind):
    """Syrup bottle with a pump. The label shows a small picture, so nobody has to read it."""
    ramp, step = SYRUPS[kind]
    body = c.blob([(3, 46), (3, 24), (8, 17), (18, 17), (23, 24), (23, 46)]) | c.rect(3, 26, 23, 47, 1)
    cylinder(c, body, ramp, step)
    c.fill(c.rect(9, 12, 17, 18), "ink", 1)
    c.fill(c.rect(11, 5, 15, 12), "stone", 3)
    c.fill(c.stroke([(3, 6), (15, 4)], 3), "ink", 1)
    label = c.rect(5, 28, 21, 43)
    c.fill(label, "wall", 5)
    c.shade(label & (c.xx > 17), -1)
    x, y = 13, 36
    if kind in ("cocoa", "hazelnut", "pistachio"):
        for dx, dy in ((-3, -1), (3, 1), (0, 4)):
            c.fill(c.oval(x + dx, y + dy - 1, 2.6, 2), ramp, step)
            c.shade(c.rect(x + dx, y + dy - 1, x + dx, y + dy - 1), -1.5)
    elif kind == "banana":
        c.fill(c.stroke([(8, 32), (10, 38), (18, 38)], 4, True, 2), "lemon", 1.4)
    elif kind == "matcha":
        for a in (-2.4, -1.5, -0.7):
            c.leaf(x, 41, a, 8, "moss", 2)
    elif kind == "rabbit":
        c.fill(c.oval(x, 38, 4, 3.4) | c.rect(10, 30, 11, 36) | c.rect(15, 30, 16, 36), "stone", 3)
        c.fill(c.rect(11, 38, 11, 38) | c.rect(15, 38, 15, 38), "ink", 1)
    elif kind == "okinawa":
        c.fill(c.poly([(8, 40), (8, 34), (13, 31), (18, 34), (18, 40)]), "wood", 1)
        c.fill(c.stroke([(8, 34), (13, 37), (18, 34)], 1), "wood", 4)
    elif kind in ("pink", "sakura"):
        for q in range(5):
            a = q * math.tau / 5 - 1.57
            c.fill(c.oval(x + math.cos(a) * 3, y + math.sin(a) * 3, 2, 2), "pink", 2 if kind == "sakura" else 1)
        c.fill(c.rect(x, y, x, y), "mango", 3)
    elif kind in ("yuzu", "peach"):
        c.fill(c.oval(x, y, 5, 5), ramp, step)
        c.shade(c.oval(x - 1, y - 1, 2, 2), 1)
        c.leaf(x, 31, -0.5, 5, "moss", 2)
    else:
        for dx, dy in ((-3, 0), (3, 0), (0, 4), (0, -3)):
            c.fill(c.oval(x + dx, y + dy, 2.4, 2.4), ramp, step)
            c.shade(c.rect(x + dx - 1, y + dy - 1, x + dx - 1, y + dy - 1), 1.6)


# kind: (ramp, step, shape). Shapes say how the contents are drawn.
TUBS = {
    "pearls": ("cocoa", 0.8, "balls"), "small": ("white", 1.6, "beads"), "jelly": ("cocoa", 2, "cubes"), "grass": ("ink", 1.2, "cubes"), "pudding": ("mango", 3, "cubes"),
    "bomb": ("red", 2, "balls"), "mochi": ("wall", 4, "cubes"), "berries": ("blue", 1, "balls"), "banana": ("lemon", 2, "slices"), "strawberry": ("red", 2, "slices"),
    "cheesecake": ("wall", 4, "cream"), "oreo": ("stone", 3, "cookie"), "ube": ("ube", 2.6, "cream"), "ichigo": ("pink", 2.4, "cream"), "hazelnut": ("cocoa", 3, "cream"), "brown": ("cocoa", 1.4, "cream"),
    "seasalt": ("white", 2.2, "cream"), "teacream": ("cha", 3.4, "cream"), "cheesesalt": ("lemon", 3, "cream"), "whipped": ("white", 3, "cream"), "pistachiocream": ("matcha", 2.6, "cream"),
    "sugar": ("mango", 3, "crumbs"), "biscoff": ("cha", 1.4, "crumbs"), "pistachio": ("moss", 2.6, "crumbs"), "cookiebits": ("ink", 1.4, "crumbs"), "kataifi": ("mango", 2.6, "threads"), "shell": ("cocoa", 1, "cream"),
    "lemon": ("lemon", 2, "slices"), "peach": ("cha", 3.4, "slices"), "lychee": ("pink", 4, "balls"), "mulberry": ("berry", 1, "balls"), "sakura": ("pink", 3, "petals"), "yuzu": ("mango", 3.4, "cream"),
}


def tub(c, kind):
    """A steel insert with one ingredient, seen slightly from above."""
    ramp, step, shape = TUBS[kind]
    body = c.poly([(1, 13), (44, 13), (41, 36), (4, 36)])
    cylinder(c, body, "stone", 2.6, 0.8)
    c.shade(body & (c.yy > 33), -1)
    frame = c.rect(0, 2, 45, 14, 2)
    c.fill(frame, "stone", 4)
    c.shade(c.rect(1, 13, 44, 14) & frame, -1.2)
    inside = c.rect(3, 4, 42, 12, 1)
    c.fill(inside, ramp, step - 1)
    heap = c.blob([(4, 11), (9, 4), (22, 0), (36, 3), (42, 11)]) & (c.yy < 13) | inside
    c.fill(heap, ramp, step - 0.8)
    r = c.rng
    spots = [(x + r.uniform(-1, 1), y + r.uniform(-1, 1)) for y in (3, 7, 11) for x in range(6 if y > 4 else 13, 42 if y > 4 else 34, 6)]
    if shape in ("balls", "beads"):
        size = 3 if shape == "balls" else 1.4
        if shape == "beads":
            spots = [(r.uniform(5, 41), r.uniform(3, 12)) for _ in range(80)]
        for i, (x, y) in enumerate(spots):
            honey = kind == "pearls" and i % 3 == 1
            m = c.oval(x, y, size, size) & grow(heap, 1)
            c.fill(m, "mango" if honey else ramp, 1.4 if honey else step)
            c.shade(m & ~move(m, -1, -1), -1)
            px, py = round(x - 1), round(y - 1)
            c.shade(c.rect(px, py, px, py), 2.6)
    elif shape == "cubes":
        for x, y in spots:
            m = c.rect(round(x) - 3, round(y) - 2, round(x) + 2, round(y) + 2) & grow(heap, 1)
            c.fill(m, ramp, step)
            c.shade(m & ~move(m, 0, 1), 1.2)
            c.shade(m & ~move(m, -1, 0), -1)
    elif shape == "slices":
        for x, y in spots:
            m = c.oval(x, y, 4, 3) & grow(heap, 1)
            c.fill(m, ramp, step - 0.6)
            c.fill(shrink(m), ramp if kind != "strawberry" else "pink", step + 1)
            c.shade(c.rect(round(x), round(y), round(x), round(y)), -1.4)
    elif shape in ("crumbs", "cookie"):
        crumbs(c, heap, 130 if shape == "crumbs" else 30)
        if shape == "cookie":
            for x, y in spots:
                if r.random() < 0.7:
                    c.fill(c.rect(round(x), round(y), round(x) + 1, round(y) + 1) & heap, "ink", 1)
    elif shape == "threads":
        for _ in range(60):
            x, y = r.uniform(4, 36), r.uniform(1, 12)
            c.shade(c.stroke([(x, y), (x + 4, y - 2), (x + 8, y + 1)], 1, True) & heap, float(r.choice([-1, 1.2])))
    elif shape == "petals":
        for x, y in spots:
            for a in range(5):
                c.fill(c.oval(x + math.cos(a * 1.26) * 2, y + math.sin(a * 1.26) * 1.6, 1.4, 1) & grow(heap, 1), ramp, step + a % 2)
    else:
        for y in (3, 7, 10):
            c.shade(c.stroke([(6 + (10 - y), y + 1), (16, y - 1), (28, y + 1), (40 - (10 - y), y - 1)], 2, True) & heap, 1.2)
            c.shade(c.stroke([(7 + (10 - y), y + 3), (17, y + 1), (29, y + 3), (39 - (10 - y), y + 1)], 1, True) & heap, -0.8)


def ice(c):
    body = c.poly([(3, 16), (63, 16), (57, 54), (9, 54)])
    cylinder(c, body, "blue", 2.6)
    rim(c, 33, 16, 30, 8, "blue", 3)
    for x, y in ((12, 13), (24, 9), (37, 10), (49, 13), (18, 17), (31, 16), (44, 18)):
        m = c.poly([(x - 5, y - 3), (x + 3, y - 6), (x + 7, y), (x - 1, y + 4)])
        c.fill(m, "blue", 4)
        c.shade(m & ~move(m, 1, 1), 1)
        c.fill(c.stroke([(x - 1, y - 3), (x + 2, y - 4)], 1), "white", 3)
        c.fill(m & ~move(m, -1, -1), "blue", 3)


def torch(c):
    can = c.rect(22, 18, 42, 60, 2)
    cylinder(c, can, "red", 2)
    c.fill(c.rect(22, 32, 42, 46), "mango", 3)
    flame = c.blob([(32, 34), (36, 40), (32, 45), (28, 40)])
    c.fill(flame, "red", 2)
    head = c.rect(24, 8, 40, 18, 2)
    cylinder(c, head, "ink", 1.6)
    c.fill(c.stroke([(26, 11), (6, 7)], 5), "stone", 3)
    c.shade(c.stroke([(26, 12), (6, 8)], 1), -1.4)
    c.fill(c.rect(2, 4, 7, 11), "mango", 2)
    c.fill(c.rect(27, 18, 31, 22), "ink", 0)


def sealer(c, down):
    foot = c.rect(4, 104, 84, 114, 3)
    cylinder(c, foot, "teal", 2)
    col = c.rect(58, 14, 78, 106)
    cylinder(c, col, "teal", 2.4)
    head = c.rect(10, 6, 80, 32, 4)
    c.fill(head, "teal", 2.8)
    c.round_off(head, 1, 1.4, 3)
    c.fill(c.rect(16, 13, 40, 25), "wall", 5)
    c.text_rows(20, 16, ["##.###.##", "#...#..#.", "#...#..#.", "##..#..##"], "ink", 1)
    c.fill(c.oval(50, 19, 3, 3), "moss" if down else "red", 3)
    drop = 14 if down else 0
    press = c.rect(14, 32 + drop, 52, 38 + drop, 1)
    c.fill(press, "stone", 3)
    c.shade(c.rect(14, 38 + drop, 52, 38 + drop), -1.6)
    c.fill(c.rect(28, 32, 38, 32 + drop), "stone", 1)
    lever = [(78, 18), (98, 4)] if not down else [(78, 18), (96, 42)]
    c.fill(c.stroke(lever, 4), "stone", 3)
    c.fill(c.oval(*lever[1], 6, 6), "cha", 2)
    c.shade(c.oval(lever[1][0] - 2, lever[1][1] - 2, 2, 2), 2)


def pitcher(c):
    """Glass serving pitcher; the drink inside is drawn by the game."""
    glass = c.poly([(8, 6), (50, 6), (47, 58), (11, 58)])
    c.fill(glass & ~shrink(glass), "white", 1)
    c.fill(c.poly([(8, 5), (1, 2), (9, 15)]), "white", 2)
    c.fill(glass & (c.yy < 8), "white", 3)
    c.fill(c.stroke([(11, 12), (13, 52)], 2), "white", 3)
    grip = c.stroke([(49, 14), (63, 16), (61, 42), (47, 46)], 4, True)
    c.fill(grip, "white", 1)
    c.round_off(grip, 1.6, 1, 1)
    for y in (22, 34, 46):
        c.fill(c.rect(40, y, 45, y), "white", 3)


def binn(c):
    body = c.poly([(3, 9), (31, 9), (28, 36), (6, 36)])
    cylinder(c, body, "stone", 2)
    for x in (11, 17, 23):
        c.shade(c.rect(x, 14, x, 32), -1.2)
    c.fill(c.rect(1, 6, 33, 9, 1), "stone", 4)
    c.fill(c.rect(13, 3, 21, 6), "stone", 3)


def hand(c, press):
    """The tutorial's guiding hand."""
    y = 3 if press else 0
    palm = c.blob([(9, 16 + y), (20, 12 + y), (30, 17 + y), (30, 31 + y), (24, 39 + y), (13, 38 + y), (5, 27 + y)])
    finger = c.rect(11, 2 + y, 17, 22 + y, 2)
    m = palm | finger
    c.fill(grow(m, 1), "ink", 1)
    c.fill(m, "white", 3)
    c.shade(m & ~move(m, -2, -2), -1.4)
    for x in (18, 23, 27):
        c.shade(c.rect(x, 14 + y, x, 21 + y), -1.6)
    if press:
        for a in (-2.5, -1.57, -0.6):
            c.fill(c.stroke([(14 + math.cos(a) * 5, 4 + math.sin(a) * 2), (14 + math.cos(a) * 9, 4 + math.sin(a) * 4)], 1), "mango", 3)


ICONS = {
    "coin": ["..#####..", ".#ooooo#.", "#oo###oo#", "#o#####o#", "#oo#o#oo#", "#oo###oo#", "#oo#oooo#", ".#ooooo#.", "..#####.."],
    "book": ["###...###", "#oo#.#oo#", "#ooo#ooo#", "#o#o#o#o#", "#ooo#ooo#", "#o#o#o#o#", "#ooo#ooo#", ".###.###."],
    "gear": ["...###...", ".#.#o#.#.", "#o#ooo#o#", ".#oo#oo#.", "#oo#.#oo#", ".#oo#oo#.", "#o#ooo#o#", ".#.#o#.#.", "...###..."],
    "pause": ["###.###", "#o#.#o#", "#o#.#o#", "#o#.#o#", "#o#.#o#", "#o#.#o#", "###.###"],
    "undo": ["...#.....", "..##.....", ".#o#####.", "#oooooo#.", ".#o####o#", "..##..#o#", "...#..#o#", "...####o#", "...#ooo#.", "...####.."],
    "lock": ["..####..", ".#oooo#.", ".#o##o#.", ".#o##o#.", "########", "#oooooo#", "#oo##oo#", "#oo##oo#", "#oooooo#", "########"],
    "check": ["........##", ".......#o#", "......#o#.", "##...#o#..", "#o#.#o#...", ".#o#o#....", "..#o#.....", "...#......"],
    "heart": [".##...##.", "#oo#.#oo#", "#ooo#ooo#", "#ooooooo#", ".#ooooo#.", "..#ooo#..", "...#o#...", "....#...."],
    "next": ["##...", "#o#..", "#oo#.", "#ooo#", "#oo#.", "#o#..", "##..."],
    "sound": ["...##..#.", "..#o#...#", "###o#.#.#", "#ooo#.#.#", "#ooo#.#.#", "###o#.#.#", "..#o#...#", "...##..#."],
    "people": ["..##...##..", ".#oo#.#oo#.", ".#oo#.#oo#.", "..##...##..", ".#oo#.#oo#.", "#oooo#oooo#", "#oooo#oooo#", "###########"],
    "shop": [".#########.", "#o#o#o#o#o#", "#o#o#o#o#o#", ".#.#.#.#.#.", ".#oooooooo#", ".#o###oooo#", ".#o#o#o##o#", ".#o#o#o##o#", ".##########"],
}


def icon(c, name):
    rows = ICONS[name]
    ramp, step = {"coin": ("mango", 3), "heart": ("red", 2), "check": ("moss", 3)}.get(name, ("wall", 5))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch == "#":
                c.fill(c.rect(i, j, i, j), "ink", 1)
            elif ch == "o":
                c.fill(c.rect(i, j, i, j), ramp, step - (1 if j > len(rows) * 0.6 else 0))


def sun(c, k):
    """Patience: a small sun whose kanok flames go out one by one."""
    for i in range(8):
        a = -math.pi / 2 + i * math.pi / 4
        on = i < k
        x, y = 14 + math.cos(a) * 9, 14 + math.sin(a) * 9
        flame = c.poly([(x + math.cos(a + 1.57) * 3, y + math.sin(a + 1.57) * 3), (x + math.cos(a + 0.35) * 5.5, y + math.sin(a + 0.35) * 5.5), (x + math.cos(a - 1.57) * 3, y + math.sin(a - 1.57) * 3)])
        c.fill(flame, "mango" if on else "stone", 2.4 if on else 1)
    face = c.oval(14, 14, 7, 7)
    c.fill(face, "mango" if k > 0 else "stone", 4 if k > 2 else 3 if k > 0 else 2)
    c.shade(face & ~move(face, -1, -1), -1)
    c.fill(c.rect(11, 12, 11, 14) | c.rect(17, 12, 17, 14), "ink", 1)
    if k > 3:
        c.fill(c.stroke([(11, 17), (14, 19), (17, 17)], 1, True), "ink", 1)
    else:
        c.fill(c.stroke([(11, 18), (14, 17), (17, 18)], 1, True), "ink", 1)


def tilted(canvas, degrees, pivot):
    """Turns a drawing without mixing pixels: enlarge it, turn it, then keep the most common tone in each cell."""
    k = 5
    h, w = canvas.h, canvas.w
    pad = int(max(h, w) * 0.5)
    out = Canvas(w + pad * 2, h + pad * 2)
    a = math.radians(degrees)
    votes = {}
    for j in range(k):
        for i in range(k):
            x = out.xx - pad + (i + 0.5) / k - 0.5 - pivot[0]
            y = out.yy - pad + (j + 0.5) / k - 0.5 - pivot[1]
            sx = np.round(x * math.cos(a) + y * math.sin(a) + pivot[0]).astype(int)
            sy = np.round(-x * math.sin(a) + y * math.cos(a) + pivot[1]).astype(int)
            ok = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h)
            cx, cy = np.clip(sx, 0, w - 1), np.clip(sy, 0, h - 1)
            code = np.where(ok & (canvas.ramp[cy, cx] >= 0), canvas.ramp[cy, cx].astype(int) * 16 + np.clip(np.floor(canvas.step[cy, cx] + 0.5), 0, 9).astype(int), -1)
            for v in np.unique(code):
                votes.setdefault(v, np.zeros(code.shape, np.int16))
                votes[v] += code == v
    keys = np.array(list(votes))
    best = keys[np.argmax(np.stack([votes[v] for v in keys]), axis=0)]
    on = best >= 0
    out.ramp[on] = best[on] // 16
    out.step[on] = best[on] % 16
    return out, pad


def outlined(fn, w, h, seed=1):
    """Draws a prop with a contour in the darkest shade of whatever it borders, lighter where the light comes from."""
    c = Canvas(w + 2, h + 2, seed)
    inner = Canvas(w, h, seed)
    fn(inner)
    c.ramp[1:-1, 1:-1], c.step[1:-1, 1:-1] = inner.ramp, inner.step
    on = c.ramp >= 0
    edge = grow(on) & ~on
    ramp, step = c.ramp.copy(), c.step.copy()
    for dy, dx, tone in ((1, 1, 0.9), (1, 0, 0.9), (0, 1, 0.9), (-1, 1, 0), (1, -1, 0), (-1, -1, 0), (0, -1, 0), (-1, 0, 0)):
        near = edge & np.roll(on, (-dy, -dx), (0, 1))
        c.ramp[near] = np.roll(ramp, (-dy, -dx), (0, 1))[near]
        c.step[near] = np.minimum(tone, np.roll(step, (-dy, -dx), (0, 1))[near])
    # Glass has no dark shade of its own, so it borrows one. Otherwise it fades into the pale bench.
    clear = edge & (c.ramp == INDEX["white"])
    c.fill(clear, "stone", 1)
    return c


def props():
    """Every prop as {name: canvas}."""
    out = {}
    add = lambda name, fn, w, h: out.__setitem__(name, outlined(fn, w, h, sum(map(ord, name))))
    for t in TEAS:
        add(f"jar-{t}", lambda c, t=t: jar(c, t), 52, 64)
        add(f"scoop-{t}", lambda c, t=t: scoop(c, t), 50, 26)
        add(f"filter-{t}", lambda c, t=t: filter_(c, t, False), 70, 58)
        add(f"filter-{t}-wet", lambda c, t=t: filter_(c, t, True), 70, 58)
    add("scoop", lambda c: scoop(c, None), 50, 26)
    add("filter", lambda c: filter_(c, None, False), 70, 58)
    add("stand", stand, 98, 140)
    add("kettle", kettle, 66, 64)
    add("tin", tin, 34, 46)
    add("steel", steel, 70, 64)
    add("shaker", shaker, 48, 80)
    add("bowl", bowl, 72, 46)
    add("whisk", whisk, 32, 58)
    add("blender", blender, 74, 122)
    for k in ("milk", "lemonade", "cream", "coconut"):
        add(f"carton-{k}", lambda c, k=k: carton(c, k), 42, 66)
    for k in TUBS:
        add(f"tub-{k}", lambda c, k=k: tub(c, k), 46, 38)
    for k in SYRUPS:
        add(f"bottle-{k}", lambda c, k=k: bottle(c, k), 27, 49)
    add("ice", ice, 68, 58)
    add("torch", torch, 46, 64)
    add("sealer", lambda c: sealer(c, False), 106, 118)
    add("sealer-down", lambda c: sealer(c, True), 106, 118)
    add("pitcher", pitcher, 68, 62)
    add("bin", binn, 36, 40)
    for p in (0, 1):
        c = Canvas(36, 46)
        hand(c, p)
        out[f"hand-{p}"] = c
    for k in ICONS:
        c = Canvas(12, 11)
        icon(c, k)
        out[f"icon-{k}"] = c
    for k in range(9):
        out[f"sun-{k}"] = outlined(lambda c, k=k: sun(c, k), 29, 29)
    for name, pivot in (("kettle", (39, 40)), ("tin", (16, 24)), ("steel", (30, 34)), ("pitcher", (30, 32)), ("carton-milk", (20, 34)), ("carton-lemonade", (20, 34)), ("carton-cream", (20, 34)), ("carton-coconut", (20, 34)), ("shaker", (24, 40)), ("torch", (30, 40))):
        for deg in (30, 60, 90) if name not in ("shaker", "torch") else (-25, 25):
            out[f"{name}{-deg:+d}"] = tilted(out[name], -deg, pivot)[0]
    return out


if __name__ == "__main__":
    from pathlib import Path

    from PIL import Image

    root = Path(__file__).resolve().parents[2]
    sheet = bench().image()
    x, y, row = 6, 4, 0
    for name, c in props().items():
        im = c.image()
        im = im.crop(im.getbbox())
        if x + im.width > W - 4:
            x, y, row = 6, y + row + 3, 0
        sheet.alpha_composite(im, (x, y)) if y + im.height < H else None
        x, row = x + im.width + 3, max(row, im.height)
    print("used", y + row)
    sheet.save(root / "notes/props.png")
