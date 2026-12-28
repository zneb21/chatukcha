"""The shop room, painted straight on like a stage: glass front on the left, bench in the middle, shelves on the right.

Every piece of furniture is its own layer, so the game can start with a bare room and fill it as the player decorates.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image

from paint import Canvas, grow, move, shrink, smooth, value_noise

ROOT = Path(__file__).resolve().parents[2]
W, H = 704, 448
CEILING, FLOOR, COUNTER = 78, 262, 350
LAMPS = (300, 446)
GLASS = 226  # right edge of the window

TUK = [
    "....#################.......",
    "...####################.....",
    "...##...............##.##...",
    "...##...............##..##..",
    "...##..............##....##.",
    "...##..............##....##.",
    "...##..#####.......##.....##",
    "...##..#####......###.....##",
    ".################.##########",
    "############################",
    "#########################..#",
    "############################",
    "##....###############....##.",
    "#..##..#############..##..#.",
    "..####...............####...",
    "..####...............####...",
    "...##.................##....",
]


def light_beams(c, time):
    """Where direct sun falls. Window bars cut it into slanted panes."""
    if time == "evening" or time == "rain":
        return c.none()
    m = c.none()
    lean = 0.62 if time == "morning" else 0.95
    for x0, x1 in ((-150, -96), (-88, -34), (-26, 28), (52, 106), (114, 168)):
        # On the wall the light runs down and to the right; it breaks onto the floor and the counter.
        m |= c.poly([(x0 + 130, 60), (x1 + 130, 60), (x1 + 130 + 300 * lean, 60 + 390), (x0 + 130 + 300 * lean, 60 + 390)])
    return m & (c.yy > 96)


# The fixed room ----------------------------------------------------------------------------------------------
def street(c, time):
    """Outside the glass: low shops, a tree, sky."""
    glass = c.rect(0, 84, GLASS, 252)
    sky = {"morning": ("blue", 4.0), "noon": ("blue", 4.0), "evening": ("pink", 2.4), "rain": ("stone", 3.0)}[time]
    c.fill(glass, *sky)
    if time == "evening":
        for i, (ramp, step) in enumerate([("ube", 2), ("pink", 1), ("pink", 2), ("cha", 3), ("mango", 4)]):
            edge = 96 + i * 17 + (value_noise(H, W, 34, 1000, 7 + i)[0] * 9).astype(int)
            c.fill(glass & (c.yy >= edge[None, :]), ramp, step)
    else:
        for x, y, r in ((40, 112, 15), (58, 107, 19), (80, 113, 14), (168, 101, 12), (184, 98, 15), (201, 103, 11)):
            c.fill(glass & c.oval(x, y, r, r * 0.55), "white", 2 if time == "rain" else 3)
    night = time == "evening"
    base = -1 if night else 0
    # Row of shophouses.
    x = -6
    for i, (w, h, ramp, step) in enumerate([(44, 74, "wall", 3), (38, 92, "pink", 3), (52, 66, "teal", 4), (40, 84, "mango", 3), (46, 72, "wall", 2), (40, 90, "cha", 3)]):
        top = 252 - 26 - h
        body = c.rect(x, top, x + w, 236) & glass
        c.fill(body, ramp, step + base * 1.6)
        c.shade(body & (c.xx > x + w - 6), -0.8)
        c.fill(c.rect(x - 1, top - 3, x + w + 1, top) & glass, ramp, step - 1 + base)
        for wy in range(top + 9, 214, 21):
            for wx in range(x + 6, x + w - 9, 14):
                pane = c.rect(wx, wy, wx + 7, wy + 11) & glass
                lit = night and c.rng.random() < 0.62
                c.fill(pane, "mango" if lit else "teal", 4 if lit else 1.4, glow=lit)
                c.fill(c.rect(wx - 1, wy + 12, wx + 8, wy + 12) & glass, "wall", 3 + base)
                if not lit:
                    c.shade(pane & (c.xx - wx + c.yy - wy < 6), 1)
        stripe = ((c.xx - x) // 5) % 2 == 0
        awning = c.rect(x + 1, 216, x + w - 2, 225) & glass
        c.fill(awning & stripe, "white", 2 + base)
        c.fill(awning & ~stripe, ["berry", "teal", "cha", "moss", "blue", "red"][i], 2 + base * 0.6)
        x += w + 1
    # A street tree in front.
    c.fill(c.stroke([(150, 252), (149, 210), (153, 176)], 5, True, 3) & glass, "cocoa", 1.6 + base * 0.6)
    keep = c.ramp.copy(), c.step.copy()
    c.foliage(152, 158, 36, 27, 210, (5, 8), steps=(0.2 + base * 0.5, 3.2 + base))
    c.ramp[~glass], c.step[~glass] = keep[0][~glass], keep[1][~glass]
    c.fill(c.rect(0, 237, GLASS, 252), "stone", 3 + base)
    c.strokes(c.rect(0, 238, GLASS, 252), 60, (6, 30), (-0.8, 0.7))


def glass_front(c, time):
    """The rounded glass wall in front of the street."""
    pane = c.rect(0, 84, GLASS, 252)
    for x0, w in ((14, 16), (36, 5), (92, 22), (120, 6), (176, 14)):
        glare = c.poly([(x0 + 40, 84), (x0 + 40 + w, 84), (x0 + w - 24, 252), (x0 - 24, 252)]) & pane
        c.shade(glare, 0.7 if time != "evening" else 0.4)
    if time == "rain":
        for _ in range(130):
            x, y, n = int(c.rng.integers(0, GLASS)), int(c.rng.integers(86, 240)), int(c.rng.integers(3, 15))
            c.shade(c.rect(x, y, x, y + n) & pane, 1.2)
            c.fill(c.rect(x, y + n, x + 1, y + n + 1) & pane, "white", 3)
    # Slim cream frames, closer together where the wall curves away.
    for x in (6, 34, 74, 126, GLASS - 5):
        f = c.rect(x, 78, x + 5, 254)
        c.fill(f, "wall", 4)
        c.shade(c.rect(x + 4, 78, x + 5, 254), -1.6)
        c.shade(c.rect(x, 78, x, 254), 1)
    for y in (84, 118):
        c.fill(c.rect(0, y, GLASS, y + 3), "wall", 4)
        c.shade(c.rect(0, y + 3, GLASS, y + 3), -1.8)
    c.wood(c.rect(0, 246, GLASS, 262), 4, 3)
    c.shade(c.rect(0, 246, GLASS, 247), 1)
    c.shade(c.rect(0, 258, GLASS, 262), -1.4)


def room(time):
    c = Canvas(W, H, 11)
    wall = c.rect(0, CEILING, W, FLOOR)
    c.plaster(wall, step=3.1)
    # Tongue-and-groove dado in deep teal, as in a good old tea room.
    dado = c.rect(GLASS + 1, 196, W, FLOOR)
    c.fill(dado, "teal", 2.1)
    grooves = dado & ((c.xx - GLASS) % 13 == 0)
    c.shade(grooves, -1.4)
    c.shade(dado & ((c.xx - GLASS) % 13 == 1), 0.7)
    c.strokes(dado, 260, (3, 14), (-0.6, 0.6), vertical=True)
    rail = c.rect(GLASS + 1, 190, W, 197)
    c.wood(rail, 4, 5)
    c.shade(c.rect(GLASS + 1, 190, W, 191), 1.2)
    c.shade(c.rect(GLASS + 1, 197, W, 199), -1.4)
    skirting = c.rect(GLASS + 1, FLOOR - 9, W, FLOOR)
    c.fill(skirting, "teal", 1.2)
    c.shade(c.rect(GLASS + 1, FLOOR - 9, W, FLOOR - 9), 1.4)

    # Ceiling with the shop's signature ribbon of light.
    ceiling = c.rect(0, 0, W, CEILING)
    c.plaster(ceiling, step=2.0, seed=4)
    for k in range(-14, 30):
        x = 352 + (k - 7.5) * 26
        c.shade(c.stroke([(352 + (x - 352) * 2.5, 0), (x, CEILING)], 1) & ceiling, -0.7)
    ribbon = [(-20, 30), (90, 62), (210, 40), (330, 20), (450, 48), (560, 66), (650, 38), (730, 14)]
    for off, width, flat in ((0, 15, 0), (26, 9, 1)):
        line = [(x, y * 0.72 + off * (0.7 + 0.3 * math.sin(x / 90))) for x, y in ribbon]
        c.shade(c.stroke([(x, y + 7) for x, y in line], width + 13, True) & ceiling, 0.9)
        c.shade(c.stroke([(x, y + 4) for x, y in line], width + 5, True) & ceiling, 0.9)
        tray = c.stroke(line, width, True) & ceiling
        c.fill(tray, "wall", 1.4)
        c.fill(c.stroke([(x, y + width / 2 - 1) for x, y in line], 4, True) & ceiling, "wall", 5, glow=True)
        c.fill(c.stroke([(x, y + width / 2 + 1) for x, y in line], 1, True) & ceiling, "mango", 4, glow=True)
    cove = c.rect(0, CEILING - 5, W, CEILING + 2)
    c.fill(cove, "wall", 4)
    c.shade(c.rect(0, CEILING + 1, W, CEILING + 2), -1.6)
    c.shade(c.rect(0, CEILING + 3, W, CEILING + 7) & ~c.rect(0, 0, GLASS, H), -0.9)

    street(c, time)
    c.outside = c.rect(0, 84, GLASS, 245)
    glass_front(c, time)

    # Orange arch with lit shelves on the right.
    arch = c.rect(560, 128, W, FLOOR) | c.oval(640, 132, 80, 44)
    arch &= c.yy > CEILING + 8
    c.fill(arch, "cha", 2)
    n = value_noise(H, W, 26, 18, 9)
    c.shade(arch & (n > 0.62), 0.25)
    c.shade(arch & ~move(arch, 3, 3), 1)
    niche = shrink(arch, 11) & (c.xx < 693) & (c.yy < 246)
    c.fill(niche, "wood", 2.0)
    c.shade(niche & ~move(niche, 5, 5), -1.2)
    for y in (142, 176, 210):
        halo = niche & (c.yy > y - 26) & (c.yy < y)
        c.shade(halo & (c.yy < y - 14), 1.5)
        c.shade(halo & (c.yy >= y - 14), 0.8)
        c.fill(niche & (c.yy == y - 27), "mango", 4, glow=True)
        board = niche & (c.yy >= y) & (c.yy < y + 5)
        c.wood(board, 5, y)
        c.shade(board & (c.yy == y), 1)
        c.shade(niche & (c.yy >= y + 5) & (c.yy < y + 8), -1)
    c.shade(arch & ~shrink(arch, 1), -1.6)

    # Pale floor in long perspective boards.
    floor = c.rect(0, FLOOR + 1, W, COUNTER + 4)
    c.fill(floor, "wall", 3)
    rows = [FLOOR + 1, 270, 281, 296, 317, 345, 370]
    for j, (y0, y1) in enumerate(zip(rows, rows[1:])):
        for k in range(-20, 20):
            # Pale terrazzo tiles, drawn in perspective.
            at = lambda y: 34 + 34 * (y - FLOOR) / (COUNTER - FLOOR)
            tile = c.poly([(352 + k * at(y0), y0), (352 + (k + 1) * at(y0), y0), (352 + (k + 1) * at(y1), y1), (352 + k * at(y1), y1)]) & floor
            c.shade(tile, 0.3 if (j + k) % 2 else -0.35)
            c.shade(c.stroke([(352 + k * at(y0), y0), (352 + k * at(y1), y1)], 1) & floor, -0.9)
        c.shade(c.rect(0, y0, W, y0) & floor, -0.9)
    c.flecks(floor, [("wood", 5), ("pink", 3), ("teal", 4), ("stone", 3), ("mango", 3)], 0.011)
    c.shade(c.rect(0, FLOOR + 1, W, FLOOR + 4), -1.5)
    c.shade(c.rect(0, FLOOR + 5, W, FLOOR + 7), -0.6)
    return c


def counter(c):
    """The counter we stand behind, seen from above its near edge."""
    top = c.rect(0, COUNTER, W, H)
    c.wood(top, 2.7, 40, density=0.03)
    for y in (COUNTER + 30, COUNTER + 63):
        c.shade(c.rect(0, y, W, y), -1.5)
        c.shade(c.rect(0, y + 1, W, y + 1), 0.7)
    for y0, y1, xs in ((COUNTER + 6, COUNTER + 30, (180, 520)), (COUNTER + 31, COUNTER + 63, (60, 330, 640)), (COUNTER + 64, H, (210, 470))):
        for x in xs:
            c.shade(c.rect(x, y0, x, y1), -1.4)
    lip = c.rect(0, COUNTER, W, COUNTER + 5)
    c.wood(lip, 4.6, 41)
    c.shade(c.rect(0, COUNTER, W, COUNTER), 1.4)
    c.shade(c.rect(0, COUNTER + 5, W, COUNTER + 6), -2)
    c.fill(c.rect(0, COUNTER - 2, W, COUNTER - 1), "ink", 1)
    for x, y in ((120, 398), (431, 428), (598, 374), (288, 371)):
        ring = c.oval(x, y, 15, 7) & ~c.oval(x, y, 13, 5.6)
        c.shade(ring & (value_noise(H, W, 7, 5, x) > 0.35), -0.7)


# Furniture ---------------------------------------------------------------------------------------------------
def bench(c, style):
    ramp, step = {"cream": ("wall", 4), "rattan": ("wood", 5), "velvet": ("teal", 2.4)}[style]
    back = c.blob([(252, 238), (262, 206), (300, 196), (380, 192), (460, 196), (500, 206), (512, 238), (512, 262), (380, 254), (252, 262)])
    c.fill(back, ramp, step - 0.6)
    for x in range(268, 506, 17):
        c.shade(back & (c.xx == x), -1.1)
        c.shade(back & (c.xx == x + 1), 0.6)
    c.round_off(back, 1, 1.2, 3)
    seat = c.blob([(244, 252), (300, 240), (380, 236), (464, 240), (520, 252), (522, 262), (380, 252), (242, 262)])
    c.fill(seat, ramp, step + 0.5)
    front = c.poly(smooth([(242, 261), (300, 252), (380, 249), (464, 252), (522, 261)], False) + smooth([(516, 286), (462, 280), (380, 277), (302, 280), (248, 286)], False))
    c.fill(front, ramp, step - 0.9)
    for x in range(250, 516, 6):
        c.shade(front & (c.xx == x), -1.0)
    c.shade(front & ~move(front, 0, 3), -0.9)
    c.shade(front & ~move(front, 0, -4), -1.0)
    if style == "rattan":
        for m in (back, front):
            c.shade(m & ((c.xx + c.yy) % 6 < 2), -0.7)
    for x, r, s in ((276, "mango", 2.6), (300, "cha", 2.2), (476, "teal", 3)):
        pillow = c.blob([(x - 11, 224), (x, 220), (x + 11, 223), (x + 12, 236), (x + 10, 247), (x, 245), (x - 11, 247), (x - 13, 236)])
        c.fill(pillow, r, s)
        c.round_off(pillow, 1, 1, 2)
        c.shade(pillow & ((c.xx + c.yy) % 9 == 0), -0.8)


def planter(c, style):
    """The moss bed that runs along the top of the bench."""
    box = c.poly(smooth([(262, 200), (300, 190), (380, 186), (460, 190), (502, 200)], False) + smooth([(502, 210), (460, 201), (380, 197), (300, 201), (262, 210)], False))
    c.fill(box, "stone", 3)
    c.shade(box & ~move(box, 0, -4), -1.3)
    bed = c.blob([(264, 196), (290, 184), (330, 180), (380, 176), (430, 180), (474, 184), (500, 196), (470, 194), (380, 188), (296, 194)])
    c.moss(bed, 2.2)
    if style == "fern":
        for x in range(276, 496, 24):
            y = 186 + abs(x - 380) * 0.06
            for a in np.linspace(-2.7, -0.4, 9):
                tip = (x + math.cos(a) * 19, y + math.sin(a) * 15 + 4)
                c.fill(c.stroke([(x, y), (x + math.cos(a) * 11, y + math.sin(a) * 13), tip], 2, True, 1), "moss", 1.4 + (a < -1.6) * 1.3)
    if style == "flower":
        for _ in range(26):
            x = int(c.rng.uniform(272, 492))
            y = int(184 + abs(x - 380) * 0.07 - c.rng.uniform(0, 7))
            ramp = ["pink", "white", "lemon"][int(c.rng.integers(3))]
            c.fill(c.oval(x, y, 2.4, 2), ramp, 3)
            c.fill(c.rect(x, y, x, y), "mango", 2)


def tree(c, style):
    """The olive tree that rises out of the planter."""
    x = 356
    for pts, w, t in (([(x, 190), (x - 3, 166), (x + 4, 140), (x - 2, 116)], 7, 4), ([(x, 150), (x + 16, 134), (x + 32, 120)], 4, 2), ([(x + 2, 140), (x - 16, 126), (x - 28, 112)], 4, 2)):
        limb = c.stroke(pts, w, True, t)
        c.fill(limb, "cocoa", 2.6)
        c.round_off(limb, 1, 1, 1)
    ramp, steps = {"olive": ("moss", (0.2, 3.4)), "blossom": ("pink", (0.6, 4)), "maple": ("cha", (0.4, 4))}[style]
    for cx, cy, rx, ry, n in ((x + 2, 112, 34, 22, 190), (x - 34, 116, 25, 17, 110), (x + 38, 120, 27, 17, 120), (x - 6, 97, 30, 13, 90)):
        c.foliage(cx, cy, rx, ry, n, (5, 9), ramp, steps=steps)


def table(c, x, y, style):
    top_ramp, step = {"marble": ("pink", 3.4), "wood": ("wood", 4.4), "teal": ("teal", 3)}[style]
    c.shade(c.none(), 0)
    leg = c.rect(x - 2, y + 4, x + 2, y + 34)
    foot = c.oval(x, y + 35, 13, 4)
    for m in (foot, leg):
        c.fill(m, "mango" if style != "wood" else "cocoa", 1.2)
        c.round_off(m, 1.4, 0.8, 1)
    rim = c.oval(x, y + 3, 29, 9)
    c.fill(rim, top_ramp, step - 1.6)
    top = c.oval(x, y, 29, 9)
    c.fill(top, top_ramp, step)
    if style == "marble":
        c.shade(top & (np.abs(value_noise(H, W, 15, 6, x) - 0.5) < 0.05), 1)
        c.shade(top & (np.abs(value_noise(H, W, 11, 5, x + 1) - 0.5) < 0.035), -1)
    else:
        c.strokes(top, 40, (3, 12), (-0.8, 0.8))
    c.shade(top & ~move(top, 0, 1), 1.2)


def tables(c, style):
    table(c, 300, 274, style)
    table(c, 446, 274, style)


def chair(c, x, y, ramp, step, flip=1):
    """Round-backed cafe chair, three-quarter back view."""
    for dx, dy in ((-9, 0), (9, 0), (-7, -5), (7, -5)):
        c.fill(c.stroke([(x + dx, y + 2 + dy), (x + dx * 1.35, y + 27 + dy)], 2), ramp, step - 1)
    seat = c.oval(x, y + 1, 13, 5)
    c.fill(seat, ramp, step + 0.6)
    c.shade(seat & ~move(seat, 0, -2), -1.4)
    hoop = [(x - 12 * flip, y), (x - 14 * flip, y - 20), (x - 2 * flip, y - 30), (x + 9 * flip, y - 20), (x + 10 * flip, y - 2)]
    back = c.stroke(hoop, 3, True)
    c.fill(c.stroke([(x - 2 * flip, y - 28), (x - 1 * flip, y - 2)], 2), ramp, step - 0.6)
    c.fill(c.stroke([(x - 8 * flip, y - 24), (x - 6 * flip, y - 2)], 1), ramp, step - 0.8)
    c.fill(c.stroke([(x + 4 * flip, y - 24), (x + 4 * flip, y - 2)], 1), ramp, step - 0.8)
    c.fill(back, ramp, step)
    c.round_off(back, 1, 1, 1)


def chairs(c, style):
    ramp, step = {"orange": ("cha", 2.4), "bentwood": ("cocoa", 2), "green": ("moss", 2)}[style]
    for x, f in ((262, 1), (338, -1), (408, 1), (484, -1)):
        chair(c, x, 294, ramp, step, f)


def stools(c, style):
    ramp, step = {"green": ("moss", 2.2), "mango": ("mango", 2.8), "wood": ("wood", 4)}[style]
    for x in (36, 88, 140, 192):
        for dx in (-8, 8):
            c.fill(c.stroke([(x + dx * 0.7, 272), (x + dx * 1.3, 318)], 2), "mango" if style != "mango" else "cocoa", 1)
        c.fill(c.stroke([(x - 9, 303), (x + 9, 303)], 2), "mango" if style != "mango" else "cocoa", 2)
        side = c.rect(x - 14, 266, x + 14, 274, 3)
        c.fill(side, ramp, step - 0.9)
        seat = c.oval(x, 266, 14, 5)
        c.fill(seat, ramp, step + 0.4)
        c.shade(seat & ~move(seat, 1, 1), 1)
        c.shade(side & (c.xx > x + 7), -0.8)


def window_plants(c, style):
    """Pots along the window ledge."""
    for i, x in enumerate((20, 64, 112, 164, 208)):
        pot = c.poly([(x - 9, 236), (x + 9, 236), (x + 7, 249), (x - 7, 249)])
        ramp = ["cha", "wall", "teal", "pink", "mango"][i]
        c.fill(pot, ramp, 2.6)
        c.round_off(pot, 1, 1, 2)
        c.fill(c.rect(x - 10, 234, x + 10, 237), ramp, 3.4)
        if style == "herbs":
            c.foliage(x, 225, 14, 11, 60, (4, 7))
        elif style == "cactus":
            body = c.oval(x, 223, 6, 12)
            c.fill(body, "moss", 1.6)
            c.round_off(body, 1, 1, 2)
            c.shade(body & ((c.xx - x) % 3 == 0), 0.9)
            c.fill(c.oval(x, 211, 2, 2), "pink", 3)
        else:
            for a in np.linspace(-2.6, -0.5, 7):
                c.leaf(x, 235, a, 20 + 5 * math.sin(a * 3), "moss", 1 + (a < -1.5) * 1.2)


NEON = [(["HELLO,", "SUNSHINE"], "sunshine"), (["SIP", "SIP HOORAY"], "sip"), (["TEA YOU", "LATER"], "later")]


def neon(c, style):
    """Handwritten glass tubing, lit."""
    from fonts import big_rows

    lines = next(l for l, key in NEON if key == style)
    ramp = {"sunshine": "mango", "sip": "pink", "later": "moss"}[style]
    x0, y0 = 418, 119
    glow = c.none()
    put = []
    for k, line in enumerate(lines):
        x = x0 + k * 3
        for ch in line:
            if ch == " ":
                x += 6
                continue
            rows, top, adv = big_rows()[ch]
            for j, row in enumerate(rows):
                for i, px in enumerate(row):
                    if px == "#":
                        put.append((x + i, y0 + k * 22 + top + j))
            x += adv
    board = c.rect(410, 114, 494, 161, 4)
    c.fill(move(board, 2, 3), "wall", 1.4)
    c.fill(board, "teal", 0.6)
    c.shade(board & ~shrink(board, 1), 1)
    c.fill(c.rect(416, 119, 417, 120) | c.rect(487, 119, 488, 120), "mango", 3)
    letters = c.none()
    for x, y in put:
        letters[y, x] = True
    c.halo = (grow(letters, 7), grow(letters, 3))
    c.shade(c.halo[1] & board & ~letters, 1.3)
    c.fill(letters, ramp, 3, glow=True)
    c.fill(letters & move(letters, 1, 0) & move(letters, 0, 1), "wall", 5, glow=True)


def sign(c, style):
    """The round tuk-tuk sign."""
    x, y, r = 528, 128, 27
    back = c.oval(x, y, r, r)
    ramp = {"mango": "mango", "teal": "teal", "pink": "pink"}[style]
    c.fill(c.oval(x + 2, y + 3, r, r), "wood", 1)
    c.fill(back, "wall", 5)
    c.fill(c.oval(x, y, r - 3, r - 3), ramp, 2.8)
    face = c.oval(x, y, r - 5, r - 5)
    rays = (np.arctan2(c.yy - y, c.xx - x) / (math.pi / 8)).astype(int) % 2 == 0
    c.shade(face & rays, 0.8)
    c.text_rows(x - 14, y - 9, TUK, "ink", 1)
    c.shade(back & ~move(back, -2, -2), -1)


def mural(c, style):
    """Framed picture between the window and the tree."""
    x0, y0, x1, y1 = 240, 104, 306, 168
    c.fill(c.rect(x0 + 3, y0 + 4, x1 + 4, y1 + 5), "wall", 1.4)
    frame = c.rect(x0, y0, x1, y1)
    c.wood(frame, 2.4, 60)
    c.round_off(frame, 1.2, 1, 1)
    art = c.rect(x0 + 5, y0 + 5, x1 - 5, y1 - 5)
    if style == "sunset":
        for i, (ramp, step) in enumerate([("ube", 2), ("berry", 2), ("cha", 2), ("mango", 3)]):
            c.fill(art & (c.yy >= y0 + 5 + i * 9), ramp, step)
        c.fill(art & c.oval(276, 142, 13, 13), "mango", 4)
        c.fill(art & (c.yy > 146), "blue", 1)
        c.shade(art & (c.yy > 146) & ((c.yy % 4) == 0) & (np.abs(c.xx - 276) < 14), 2.4)
        for x, h in ((252, 24), (259, 16), (292, 20)):
            c.fill(art & c.poly([(x - 5, 147), (x, 147 - h), (x + 5, 147)]), "ink", 1)
    elif style == "tea":
        c.fill(art, "teal", 3.6)
        for k in range(6):
            band = art & (c.yy > 126 + k * 7 + 5 * np.sin((c.xx + k * 23) / 9))
            c.fill(band, "moss", 3.4 - k * 0.55)
        c.fill(art & c.oval(290, 120, 6, 6), "lemon", 3)
    else:
        c.fill(art, "pink", 4)
        for x, y, r, ramp in ((262, 128, 13, "mango"), (285, 146, 15, "teal"), (288, 122, 9, "cha"), (258, 152, 8, "berry")):
            c.fill(art & c.oval(x, y, r, r), ramp, 2.4)
            c.shade(art & c.oval(x, y, r, r) & (c.xx < x), 0.9)
    c.shade(art & ((c.xx - x0) + (c.yy - y0) < 26), 0.6)


def lamps(c, style):
    for x in LAMPS:
        c.fill(c.rect(x, 0, x, 88 - 24), "ink", 1)
        if style == "dome":
            shade_ = (c.oval(x, 84, 20, 19)) & (c.yy <= 84)
            c.fill(shade_, "teal", 2.6)
            c.round_off(shade_, 1, 1, 3)
            c.fill(c.rect(x - 20, 84, x + 20, 86), "teal", 1.2)
            c.fill(c.rect(x - 3, 62, x + 3, 66), "mango", 2)
        elif style == "stripe":
            shade_ = c.poly([(x - 6, 64), (x + 6, 64), (x + 21, 85), (x - 21, 85)])
            seg = ((np.arctan2(c.yy - 48, c.xx - x) * 7.5).astype(int)) % 3
            for k, ramp in enumerate(("cha", "mango", "teal")):
                c.fill(shade_ & (seg == k), ramp, 2.8)
            c.round_off(shade_, 0.8, 1, 3)
        else:
            shade_ = c.oval(x, 76, 15, 13)
            c.fill(shade_, "wood", 5)
            c.shade(shade_ & (((c.yy - 76) % 4) == 0), -1.3)
            c.shade(shade_ & (((c.xx - x) % 5) == 0), -0.7)
            c.round_off(shade_, 0.8, 1, 2)
        y = 87 if style != "woven" else 88
        c.fill(c.oval(x, y, 7, 3), "wall", 5, glow=True)


def shelf(c, style):
    """Things on the lit shelves."""
    for row, y in enumerate((142, 176, 210)):
        x = 592 if row == 0 else 577
        while x < 676:
            kind = int(c.rng.integers(5)) if style != "jars" else 0
            if style == "plants":
                kind = [2, 0, 2][int(c.rng.integers(3))]
            if style == "treasures":
                kind = [1, 3, 4, 3][int(c.rng.integers(4))]
            ramp = ["cha", "teal", "mango", "pink", "moss", "wall", "berry"][int(c.rng.integers(7))]
            if kind == 0:  # tea jar
                body = c.rect(x, y - 15, x + 9, y - 1, 1)
                c.fill(body, "white", 1)
                c.fill(c.rect(x + 1, y - 10, x + 8, y - 2), ["cocoa", "moss", "cha", "matcha"][int(c.rng.integers(4))], 1.6)
                c.fill(c.rect(x + 1, y - 17, x + 8, y - 15), "wood", 4)
                c.fill(c.rect(x + 2, y - 8, x + 6, y - 5), "wall", 5)
                c.fill(c.rect(x + 1, y - 13, x + 1, y - 4), "white", 3)
                x += 13
            elif kind == 1:  # tins
                for k in range(2):
                    tin = c.rect(x, y - 9 - k * 10, x + 11, y - 1 - k * 10)
                    c.fill(tin, ramp, 2.4 - k * 0.6)
                    c.round_off(tin, 1, 1, 1)
                    c.fill(c.rect(x + 3, y - 7 - k * 10, x + 8, y - 4 - k * 10), "wall", 4)
                x += 15
            elif kind == 2:  # trailing plant
                c.fill(c.poly([(x, y - 9), (x + 11, y - 9), (x + 9, y - 1), (x + 2, y - 1)]), ramp, 2.6)
                c.foliage(x + 5, y - 13, 9, 6, 34, (4, 6))
                for dx in (0, 9):
                    for d in range(0, 11, 3):
                        c.leaf(x + dx, y - 8 + d, 1.6 + dx * 0.03, 4, "moss", 2 + (d < 5))
                x += 16
            elif kind == 3:  # stacked cups
                for k in range(4):
                    c.fill(c.poly([(x, y - 5 - k * 4), (x + 9, y - 5 - k * 4), (x + 8, y - 1 - k * 4), (x + 1, y - 1 - k * 4)]), ramp, 3.3 - k % 2)
                x += 13
            else:  # little tuk-tuk
                body = c.rect(x, y - 8, x + 14, y - 3, 1)
                c.fill(body, "mango", 3)
                c.fill(c.rect(x + 1, y - 14, x + 12, y - 13), "cha", 2)
                for dx in (1, 7, 12):
                    c.fill(c.rect(x + dx, y - 13, x + dx, y - 8), "ink", 1)
                for dx in (3, 12):
                    c.fill(c.oval(x + dx, y - 2, 1.6, 1.6), "ink", 0)
                x += 19


def rug(c, style):
    a, b, d = {"sun": ("cha", "wall", "mango"), "teal": ("teal", "wall", "moss"), "pink": ("pink", "white", "berry")}[style]
    for r, (ramp, step) in ((1.0, (b, 3.4)), (0.93, (a, 2)), (0.74, (b, 3.8)), (0.62, (d, 2.4)), (0.4, (b, 3.6)), (0.26, (a, 1.6))):
        c.fill(c.oval(373, 316, 118 * r, 27 * r), ramp, step)
    whole = c.oval(373, 316, 118, 27)
    c.shade(whole & ((c.xx + c.yy * 2) % 7 == 0), -0.6)
    for x in range(258, 490, 4):
        y = 316 + 27 * math.sqrt(max(0, 1 - ((x - 373) / 118) ** 2))
        c.fill(c.rect(x, round(y), x, round(y) + 3), b, 3)


def cat(c, style):
    """Chai, asleep on the bench."""
    ramp, step = {"orange": ("cha", 3), "grey": ("stone", 2.4), "cream": ("wall", 4)}[style]
    x, y = 392, 234
    body = c.blob([(x - 18, y + 9), (x - 17, y - 2), (x - 5, y - 9), (x + 10, y - 8), (x + 20, y + 1), (x + 20, y + 9), (x, y + 11)])
    c.fill(body, ramp, step)
    c.round_off(body, 0.9, 1.1, 2)
    head = c.oval(x - 13, y + 3, 8, 7)
    ears = c.poly([(x - 20, y - 1), (x - 20, y - 8), (x - 14, y - 4)]) | c.poly([(x - 12, y - 4), (x - 7, y - 8), (x - 6, y - 1)])
    c.fill(ears | head, ramp, step + 0.3)
    c.shade(head & ~move(head, -1, -2), -1)
    for k in range(4):
        c.shade(body & (np.abs(c.xx - (x + 2 + k * 5) - (c.yy - y) * 0.25) < 1) & (c.yy < y + 1), -1.2)
    tail = c.stroke([(x + 19, y + 7), (x + 8, y + 11), (x - 5, y + 9)], 4, True, 3)
    c.fill(tail, ramp, step - 0.5)
    c.shade(tail & ~move(tail, 0, 1), 1)
    for dx in (-17, -11):
        c.fill(c.rect(x + dx, y + 3, x + dx + 2, y + 3), "ink", 1)
    c.fill(c.rect(x - 14, y + 5, x - 13, y + 5), "pink", 2)


def till(c, style):
    """Counter dressing on the left: a small tablet till and tip jar."""
    x = 92
    c.shade(c.none(), 0)
    base = c.oval(x, 372, 17, 5)
    c.fill(base, "stone", 2)
    c.fill(c.rect(x - 2, 352, x + 2, 371), "stone", 3)
    back = c.poly([(x - 25, 322), (x + 21, 318), (x + 25, 352), (x - 21, 357)])
    c.fill(back, "stone", 1)
    c.fill(shrink(back, 2), "wall", 4)
    screen = shrink(back, 4)
    c.fill(screen, "teal", 3)
    for i in range(3):
        for j in range(2):
            c.fill(c.rect(x - 17 + i * 12, 327 + j * 12 - i, x - 9 + i * 12, 335 + j * 12 - i) & screen, ["mango", "pink", "cha", "moss", "berry", "lemon"][i + j * 3], 3)
    c.shade(back & ~move(back, 1, 1), 1)
    j = 146
    jar = c.rect(j - 11, 344, j + 11, 374, 3)
    c.fill(jar, "white", 1)
    c.fill(c.rect(j - 9, 360, j + 9, 372, 2), "mango", 2)
    for _ in range(16):
        cx, cy = int(c.rng.integers(j - 8, j + 6)), int(c.rng.integers(357, 370))
        c.fill(c.rect(cx, cy, cx + 3, cy + 1), ["mango", "stone"][int(c.rng.integers(2))], 4)
    c.fill(c.rect(j - 12, 342, j + 12, 345), "white", 3)
    c.fill(c.rect(j - 7, 350, j + 7, 356), "wall", 5)
    c.fill(c.rect(j - 4, 353, j + 4, 353), "ink", 2)
    c.fill(c.rect(j - 9, 348, j - 8, 370), "white", 3)


def cups(c, style):
    """Cup stacks and a straw jar on the right of the counter."""
    for x, n, w in ((604, 9, 26), (634, 7, 26)):
        for k in reversed(range(n)):
            y = 378 - k * 5
            cup = c.poly([(x - w // 2, y - 7), (x + w // 2, y - 7), (x + w // 2 - 2, y), (x - w // 2 + 2, y)])
            c.fill(cup, "white", 1.6)
            c.fill(c.rect(x - w // 2 + 4, y - 5, x - w // 2 + 5, y), "white", 3)
            c.shade(c.rect(x - w // 2, y - 6, x + w // 2, y - 6) & cup, -1)
            c.fill(c.rect(x - w // 2, y - 7, x + w // 2, y - 7), "white", 3)
            c.shade(cup & (c.xx > x + 6), -1)
    ramps = {"party": ["cha", "teal", "pink", "mango", "moss"], "teal": ["teal"], "mango": ["mango", "cha"]}[style]
    x = 566
    for i in range(11):
        dx = -8 + i * 1.6
        s = c.stroke([(x + dx * 0.7, 372), (x + dx * 1.7, 326 + (i * 7) % 9)], 2)
        c.fill(s, ramps[i % len(ramps)], 2.6 + i % 2)
    jar = c.rect(x - 12, 350, x + 12, 378, 3)
    c.wood(jar, 3.4, 70)
    c.round_off(jar, 1.2, 1.4, 3)
    for y in (357, 370):
        c.shade(jar & (c.yy == y), -1.5)


# Which layer goes on top of which, from back to front. `ground` marks pieces that cast a shadow on the floor.
SLOTS = [
    ("mural", mural, ["sunset", "tea", "shapes"], None),
    ("neon", neon, ["sunshine", "sip", "later"], None),
    ("sign", sign, ["mango", "teal", "pink"], None),
    ("shelf", shelf, ["jars", "plants", "treasures"], None),
    ("window", window_plants, ["herbs", "cactus", "snake"], None),
    ("tree", tree, ["olive", "blossom", "maple"], None),
    ("rug", rug, ["sun", "teal", "pink"], None),
    ("bench", bench, ["cream", "rattan", "velvet"], (10, 8)),
    ("planter", planter, ["moss", "fern", "flower"], None),
    ("cat", cat, ["orange", "grey", "cream"], (4, 3)),
    ("tables", tables, ["marble", "wood", "teal"], (14, 5)),
    ("chairs", chairs, ["orange", "bentwood", "green"], (12, 5)),
    ("stools", stools, ["green", "mango", "wood"], (14, 5)),
    ("lamps", lamps, ["dome", "stripe", "woven"], None),
    ("till", till, ["classic"], (9, 5)),
    ("cups", cups, ["party", "teal", "mango"], (9, 5)),
]
TIMES = ("morning", "noon", "evening", "rain")


def grade(c, beams, time):
    """Applies the time of day to whatever is on the canvas."""
    on = (c.ramp >= 0) & ~getattr(c, "outside", c.none())
    if time in ("morning", "noon"):
        c.shade(on & ~beams & (c.yy > CEILING), -0.55)
        c.shade(on & beams, 0.75)
    elif time == "evening":
        c.shade(on, -1.0)
        pool = c.none()
        for x in LAMPS:
            pool |= c.poly([(x - 16, 88), (x + 16, 88), (x + 78, COUNTER), (x - 78, COUNTER)])
        c.shade(on & pool, 0.8)
        c.shade(on & (c.yy < CEILING + 34) & (c.xx > GLASS), 0.5)
    else:
        c.shade(on & (c.yy > CEILING), -0.7)


def render(time, pieces):
    """The room plus the chosen pieces, all lit together. Used for previews; the game stacks the exported layers."""
    c = room(time)
    counter(c)
    beams = light_beams(c, time)
    grade(c, beams, time)
    out = c.image()
    for name, style in pieces.items():
        for im in layer(name, style, time)[0]:
            out.alpha_composite(im)
    return out


def layer(name, style, time):
    """One piece of furniture with its shadow. The shadow is a flat plum shape with holes, never see-through."""
    fn, _, ground = next((f, s, g) for n, f, s, g in SLOTS if n == name)
    c = Canvas(W, H, sum(map(ord, name + style)))
    fn(c, style)
    grade(c, light_beams(c, time), time)
    images = []
    on = c.ramp >= 0
    if ground and time != "evening":
        cast = c.none()
        for k in range(1, ground[0]):
            cast |= move(on, k, round(k * ground[1] / ground[0]))
        cast &= ~on
        images.append(shadow_image(cast))
    images.append(c.image())
    return images, getattr(c, "halo", None)


def shadow_image(mask):
    out = np.zeros((*mask.shape, 4), np.uint8)
    out[mask] = (46, 31, 47, 84)
    return Image.fromarray(out)


if __name__ == "__main__":
    import sys

    full = {n: s[0] for n, _, s, _ in SLOTS}
    for t in sys.argv[1:] or TIMES:
        render(t, full).save(ROOT / f"notes/room-{t}.png")
        render(t, {}).save(ROOT / f"notes/bare-{t}.png")
