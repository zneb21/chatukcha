"""The small pictures on buttons and signs, modelled like the tools on the bench and seen almost from the front.

Each one stands in a square of 22 by 22 art pixels, with its middle at 0, 0 and its height running from about -9 to 9.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

SIZE = 22
PITCH = math.radians(14)
SUN = {"morning": (0.6, 0.62, -0.62)}
CREAM, GOLD, SPICE, GREEN = "wall:7.4:", "gold:5.4:", "orange:5.0:", "teal:5.2:"


def slab(mat, points, front=0.0, thick=4.0, bias=0.0):
    """A shape cut from a thick board. `points` run round its edge as x, height; `front` is how far it comes towards us."""
    from kit import mesh

    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) < 0:
        points = points[::-1]
    n = len(points)
    v = [(x, y - front, z) for y in (0, thick) for x, z in points]
    return mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat, False, bias)


def ring(r, n=28, x=0.0, z=0.0):
    return [(x + r * math.cos(i * math.tau / n), z + r * math.sin(i * math.tau / n)) for i in range(n)]


def tile(x0, z0, x1, z1, r=1.5):
    out = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a + 30 * i)), cz + r * math.sin(math.radians(a + 30 * i))) for i in range(4)]
    return out


def gear():
    teeth = []
    for i in range(8):
        a = i * math.tau / 8
        for da, r in ((-0.27, 7), (-0.25, 9.8), (0.25, 9.8), (0.27, 7)):
            teeth.append((r * math.cos(a + da), r * math.sin(a + da)))
    slab(SPICE, teeth, 0, 4)
    slab("orange:6.4:", ring(5.4), 1, 2)
    slab("teal:3:", ring(2.9), 1.6, 1)


def about():
    slab("teal:3:", ring(9.4), 0, 4)
    slab(GREEN, ring(8), 1, 2)
    slab(CREAM, tile(-1.7, -5.6, 1.8, 1.4, 0.6), 2, 1.5)
    slab(CREAM, tile(-3, -0.4, 0, 1.4, 0.4), 2, 1.5)
    slab("orange:6.4:", ring(2, 12, 0, 4.7), 2, 1.5)


def full():
    slab(GREEN, tile(-6, -5, 6, 5, 1.5), -1, 3)
    slab("blue:6.6:", tile(-4.4, -3.4, 4.4, 3.4, 0.6), -0.2, 1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            slab(SPICE, [(sx * x, sz * z) for x, z in ((9.6, 9), (2.6, 9), (2.6, 6), (4.6, 6), (6.6, 4), (6.6, 2), (9.6, 2))], 1.4, 3)


def pause():
    for x in (-7.4, 2):
        slab("orange:0.6:", tile(x - 1, -8.4, x + 6.4, 8.4, 1.8), -3, 1)
        slab(CREAM, tile(x, -7.4, x + 5.4, 7.4, 1.6), 0, 3)


def coin():
    slab("gold:3.4:", ring(9.6), 0, 4)
    slab(GOLD, ring(9), 0.6, 1)
    slab("gold:6.4:", ring(7.1), 1, 1)
    for points in (tile(-3.4, -5.4, -1, 5.4, 0.3), [(-3.4, 5.4), (2, 5.4), (4, 3.6), (4, 0.6), (2, -1.2), (-3.4, -1.2), (-3.4, 0.8), (1.3, 0.8), (1.8, 1.4), (1.8, 2.8), (1.3, 3.4), (-3.4, 3.4)]):
        slab("gold:2.4:", points, 1.6, 1)
    slab("gold:2.4:", tile(-5.6, 1.6, 5.8, 2.6, 0.2), 1.8, 1)


def book():
    slab("red:3:", tile(-8.6, -8.6, 7.6, 8.6, 1.4), -2.4, 2)
    slab(CREAM, tile(-7.6, -8, 8.4, 7.4, 0.6), -1.4, 3)
    slab("red:4.8:", tile(-8.6, -7, 6.8, 9, 1.4), 1.6, 2)
    slab("red:3.2:", tile(-8.6, -7, -6, 9, 0.8), 2, 1)
    slab("orange:6:", [(-2.4, -3.6), (3, -3.6), (3.9, 3), (-3.3, 3)], 2.4, 1)
    slab(CREAM, tile(-4, 3, 4.6, 5.4, 0.8), 2.8, 1)


def undo():
    from kit import tube

    arc = [(1 + 6.2 * math.cos(math.radians(a)), 0, -0.6 + 6 * math.sin(math.radians(a))) for a in range(-120, 121, 12)]
    tube(GREEN, arc, 2.1)
    slab(GREEN, [(-9.4, 4.8), (-1, 10), (-1.4, -0.6)], 2, 4)


def lock():
    from kit import tube

    tube("slate:5.6:", [(-4.6, 0, 0)] + [(4.6 * math.cos(math.radians(a)), 0, 3 + 5.4 * math.sin(math.radians(a))) for a in range(180, -1, -15)] + [(4.6, 0, 0)], 1.7)
    slab("orange:4.8:", tile(-8, -9, 8, 2, 2), 3, 6)
    slab("orange:6.2:", tile(-6.6, -1, 6.6, 1, 0.8), 3.4, 1)
    slab("wood:1.6:", ring(2, 12, 0, -2.8), 3.8, 1)
    slab("wood:1.6:", tile(-0.9, -6.4, 1, -3, 0.3), 3.8, 1)


def check():
    slab("grass:4.6:", [(-9.4, -0.4), (-6.2, 3), (-2.6, -1.4), (6, 8.6), (9.4, 5.4), (-2.4, -8.4)], 0, 5)


def heart():
    points = []
    for i in range(36):
        t = i * math.tau / 36
        points.append((0.58 * 16 * math.sin(t) ** 3, 0.58 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + 1))
    slab("red:4.4:", points, 0, 5)
    slab("red:6.8:", ring(1.9, 10, -4.4, 4.4), 0.8, 1)


def onward():
    slab("red:0.4:", [(-7, -9.6), (-7, 9.6), (9.6, 0)], -3, 1)
    slab(CREAM, [(-5.6, -7), (-5.6, 7), (6.8, 0)], 0, 3)


def sound():
    from kit import tube

    slab(GREEN, tile(-9, -3.6, -4.6, 3.6, 0.8), 0, 5)
    slab("teal:6:", [(-5, -3), (-5, 3), (1.6, 8.4), (1.6, -8.4)], 1, 6)
    for r in (4.4, 8.2):
        tube(SPICE, [(1.8 + r * math.cos(math.radians(a)), 0, r * math.sin(math.radians(a))) for a in range(-48, 49, 12)], 1.1)


def people():
    from kit import ball

    for x, z, skin, shirt, hair, front in ((4.6, 1.2, "skin2:5.6:", GREEN, "black:2.6:", -2), (-3.8, -0.4, "skin4:5.6:", SPICE, "brown:3:", 2)):
        slab(shirt, [(x - 5.4, -9), (x - 5, -4.4), (x - 2.6, z - 3), (x + 2.6, z - 3), (x + 5, -4.4), (x + 5.4, -9)], front, 4)
        ball(hair, x, -front + 1, z + 2.6, 5)
        ball(skin, x, -front - 1.4, z + 1.4, 4.2)
        for e in (-1.6, 1.6):
            slab("black:1:", tile(x + e - 0.5, z + 0.4, x + e + 0.5, z + 2.4, 0.1), front + 6, 1)


def shop():
    slab(CREAM, tile(-7.6, -9, 7.6, 3, 0.4), 0, 5)
    slab("teal:3.4:", tile(-5.6, -9, -0.4, -0.6, 0.4), 0.6, 1)
    slab("blue:6.4:", tile(1.6, -5, 5.8, -0.6, 0.4), 0.6, 1)
    for i in range(5):
        x = -9.5 + i * 3.8
        slab(CREAM if i % 2 else SPICE, [(x + 0.2, 9), (x + 3.6, 9), (x + 3.8, 2.4), (x + 1.9, 0.6), (x, 2.4)], 3.4, 4)


def trash():
    slab("teal:5:", [(-6.4, 4.4), (6.4, 4.4), (5, -9), (-5, -9)], 0, 6)
    for x in (-3, 0.2, 3.2):
        slab("teal:3:", tile(x - 0.7, -6.6, x + 0.7, 2.2, 0.3), 0.6, 1)
    slab(SPICE, tile(-8, 4.4, 8, 7, 0.9), 1, 8)
    slab(SPICE, tile(-2.6, 7, 2.6, 9, 0.7), 0, 4)


def day():
    """A tear-off calendar."""
    slab("teal:3:", tile(-8.6, -9, 8.6, 7.6, 1.4), -1, 3)
    slab(CREAM, tile(-7.6, -8, 7.6, 6, 1), 1, 2)
    slab("red:4.6:", tile(-8.6, 2.6, 8.6, 8, 1.4), 2, 3)
    for x in (-4.4, 4.4):
        slab("slate:6.4:", tile(x - 1.1, 5, x + 1.1, 10, 0.6), 3, 2)
    slab("orange:5.6:", ring(3, 14, 0, -3), 1.6, 1)


def brew():
    from kit import lathe, tube

    lathe("red:4.8:", 0, 0, -9, [(4, 0), (7, 3), (7.6, 7), (6, 11), (3, 13), (3, 13.6)])
    lathe("orange:6:", 0, 0, 4, [(3.4, 0), (3, 1.4), (1.4, 2), (1.8, 4), (0.4, 4.8)])
    tube("red:4.8:", [(6.6, 0, -3.6), (9, 0, -0.4), (9.8, 0, 3)], 1.5)
    tube("red:4:", [(-6.4, 0, 1.6), (-9.6, 0, 1.6), (-10, 0, -3), (-6.6, 0, -4.4)], 1.1)


def mix():
    from kit import lathe

    lathe("slate:6:", 0, 0, -9.4, [(4.4, 0), (5.8, 11)])
    lathe("slate:4:", 0, 0, 1.4, [(6.2, 0), (6.2, 1.4)])
    lathe("slate:7:", 0, 0, 2.8, [(5.8, 0), (4.6, 4), (2.6, 5), (2.6, 7)])
    slab(SPICE, tile(-5, -5.4, 5, -1.4, 0.4), 5.6, 1)


def build():
    from kit import lathe, tube

    lathe("tea:5:", 0, 0, -9.6, [(4.4, 0), (6, 10)])
    lathe("tea:7:", 0, 0, 0.4, [(6, 0), (6.4, 3)])
    lathe("white:7.4:", 0, 0, 3.4, [(7.4, 0), (7.4, 1.6), (5, 3)])
    tube("red:4.8:", [(1, 0, 5), (3.6, 0, 10.6)], 1.1)


def decor():
    from kit import ball, bush, lathe

    lathe(SPICE, 0, 0, -9.4, [(4, 0), (5.4, 6), (6.2, 6), (6.2, 8)])
    bush("grass:4.8:", 0, 0, 3, 7, 40, 7, 5, 3, 0.8)


ICONS = {f.__name__: f for f in (gear, about, full, pause, coin, book, undo, lock, check, heart, sound, people, shop, trash, day, brew, mix, build, decor)} | {"next": onward}


def images(folder):
    """The finished pictures as {name: image}."""
    import numpy as np
    from pixels import paint

    return {f"icon-{k}": paint(np.load(folder / f"icons/{k}.npz"), edge=0.9) for k in ICONS}


if __name__ == "__main__":
    from kit import capture, reset

    out = Path(sys.argv[-1]) / "icons"
    out.mkdir(parents=True, exist_ok=True)
    for name, make in ICONS.items():
        reset()
        make()
        capture(out / name, (-SIZE // 2, -SIZE // 2, SIZE, SIZE), SUN, PITCH)
