"""Interface icons, the patience sun and the guiding hand. Everything that stands on the bench is modelled in tools/art3d/tools.py."""
import math

import numpy as np

from paint import INDEX, Canvas, grow, move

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
    "about": ["..#####..", ".#ooooo#.", "#ooo#ooo#", "#ooooooo#", "#oo##ooo#", "#ooo#ooo#", "#ooo#ooo#", ".#o###o#.", "..#####.."],
    "full": ["####.####", "#oo#.#oo#", "#o##.##o#", "###...###", ".........", "###...###", "#o##.##o#", "#oo#.#oo#", "####.####"],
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
    """Every flat picture as {name: canvas}."""
    out = {}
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
    return out
