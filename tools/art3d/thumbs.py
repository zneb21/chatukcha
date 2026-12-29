"""Small pictures of everything the supplier sells, modelled to fit whole in their frames."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

W, H, FOOT = 54, 56, 6


def pitcher():
    """Full of tea, since clear glass alone says little at this size."""
    import tools
    from kit import lathe

    low, high, tall = tools.PITCHER.values()
    at = lambda z: low + (high - low) * z / tall
    lathe("tea:4.8:", 0, 0, 1, [(at(1) - 0.6, 0), (at(40) - 0.6, 39)])
    lathe("tea:6.6:", 0, 0, 40, [(at(40) - 0.8, 0), (0.1, 0.4)])
    tools.pitcher("fittings")


def bell():
    from kit import ball, lathe

    lathe("wood:4:", 0, 0, 0, [(21, 0), (21, 4), (19, 6)])
    lathe("gold:5.6:", 0, 0, 6, [(18, 0), (18, 2), (16.6, 9), (12, 15), (5, 18), (1, 18.4)])
    lathe("gold:4.4:", 0, 0, 24, [(2, 0), (2, 4)])
    ball("red:5:", 0, 0, 30, 4)


def marked():
    """A cup with its pouring lines."""
    from kit import lathe

    lathe("blue:7.4:", 0, 0, 0, [(12, 0), (12.6, 1), (17, 44)])
    lathe("tea:4.8:", 0, 0, 2, [(12.9, 0), (15.5, 24)])
    for z in (14, 26, 36):
        r = 13.4 + 4 * z / 44
        lathe("red:4.6:", 0, 0, z, [(r, 0), (r, 1.8)])
    lathe("white:8:", 0, 0, 43, [(17.6, 0), (17.8, 2), (16, 2.4)])


def spatula():
    """A broad blade with a swirl of cream on it."""
    from kit import lathe
    from room import plate

    lathe("wood:4.6:", 0, 0, 30, [(2.6, 0), (3, 4), (3.4, 20), (2.4, 24)])
    lathe("gold:5.4:", 0, 0, 27, [(3, 0), (3, 4)])
    plate("orange:5:", [(-3, 29), (3, 29), (10, 22), (11, 2), (8, 0), (-8, 0), (-11, 2), (-10, 22)], -1, 3)
    lathe("white:7.6:", 0, -5, 2, [(0.2, 0), (8, 1), (9, 4), (6.4, 7), (7, 9), (4.4, 12), (4.6, 14), (0.4, 19)])


def fan():
    from kit import ball, disc, lathe, tube
    from room import plate

    lathe("teal:4.6:", 0, 0, 0, [(15, 0), (15, 3), (5, 6), (3, 8), (3, 22)])
    disc("wall:7:", 0, 2, 40, 21, 4)
    for i in range(4):
        a = i * math.tau / 4 + 0.35
        at = lambda r, b: (r * math.cos(a + b), 40 + r * math.sin(a + b))
        plate("orange:5.2:", [at(3, -0.6), at(18, -0.28), at(18.6, 0.2), at(15, 0.55), at(3, 0.7)], -1, 1.4)
    tube("teal:5.4:", [(21 * math.cos(i * math.tau / 40), -3, 40 + 21 * math.sin(i * math.tau / 40)) for i in range(40)], 1.7, True)
    ball("gold:5.6:", 0, -4, 40, 4.4)


def radio():
    from kit import box, disc, tube

    box("orange:5:", -23, -8, 3, 46, 16, 29)
    box("wall:7:", -20.6, -9, 5.6, 41.2, 1.4, 23.6)
    for x in (-10.4, 10.4):
        disc("teal:3:", x, -10.4, 15, 8, 1)
        disc("teal:5.4:", x, -11.4, 15, 3.4, 1)
    box("blue:6.6:", -9, -10, 25, 18, 1, 3)
    for x in (-19, 19):
        box("teal:3:", x - 2, -6, 0, 4, 10, 3)
    tube("slate:6:", [(-17, 0, 32), (-17, 0, 41), (17, 0, 41), (17, 0, 32)], 1.7)


def neon():
    from kit import box, tube

    box("teal:2.6:", -24, 0, 4, 48, 4, 40)
    box("teal:4.6:", -25, -1, 3, 50, 3, 2.4)
    box("teal:4.6:", -25, -1, 42.6, 50, 3, 2.4)
    heart = [(13 * math.sin(t) ** 3, -3, 25 + 0.92 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in (i * math.tau / 40 for i in range(40))]
    tube("pink:6.6:", heart, 1.7, True)
    for s in (-1, 1):
        tube("sun:7:", [(s * 19, -3, 14), (s * 19, -3, 35)], 1.3)


def helper():
    """An apron and a cap on a peg: there is a place waiting for somebody."""
    from kit import box, lathe, tube
    from room import plate

    plate("teal:4.8:", [(-9, 36), (9, 36), (12, 25), (17, 23), (18, 2), (-18, 2), (-17, 23), (-12, 25)], -2, 3)
    plate("orange:5.2:", [(-9, 17), (9, 17), (9, 7), (-9, 7)], -4, 2)
    plate("wall:7:", [(-9, 17), (9, 17), (9, 15.2), (-9, 15.2)], -5, 1)
    tube("wall:7:", [(-8, -1, 36), (-6, 0, 47), (6, 0, 47), (8, -1, 36)], 1.2)
    box("wood:4:", -23, 2, 46, 46, 3, 4)
    lathe("gold:5.6:", 0, -3, 46, [(2.4, 0), (2.4, 4)])


def models():
    """upgrade: (model, size)."""
    import tools as t

    return {
        "filter": (lambda: t.sock("thai", False), 0.78, (-8, 38)), "pitchers": (pitcher, 0.74, (0, 0)), "bell": (bell, 1.1, (0, 0)), "jars": (lambda: t.jar("thai"), 0.96, (0, 0)),
        "kettle": (t.kettle, 0.67, (6, 0)), "balance": (t.steel, 0.82, (0, 0)), "whisk": (t.whisk, 1.0, (0, 0)), "torch": (t.torch, 1.05, (8, 0)), "guide": (marked, 1.0, (0, 0)),
        "ladle": (spatula, 0.92, (0, 0)), "sealer": (lambda: t.sealer(False), 0.5, (-9, 0)), "fan": (fan, 0.86, (0, 0)), "music": (radio, 1.05, (0, 0)), "sign": (neon, 0.98, (0, 0)), "helper": (helper, 0.98, (0, 0)),
    }


if __name__ == "__main__":
    import bpy
    import tools
    from kit import capture, reset
    from mathutils import Matrix

    out = Path(sys.argv[-1]) / "tools"
    for name, (model, size, (x, z)) in models().items():
        reset()
        model()
        turn = Matrix.Scale(size, 4) @ Matrix.Translation((x, 0, z))
        for ob in bpy.data.objects:
            if ob.type == "MESH":
                ob.matrix_world = turn @ ob.matrix_world
        capture(out / f"thumb-{name}", (-W // 2, -FOOT, W, H), tools.SUN)
        print("thumb", name)
