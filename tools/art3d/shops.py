"""The small shopfronts on the "Your shops" screen: one that is open, and one that is still for lease.

Usage: blender -b -P shops.py -- OUT
"""
import math
import random
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).parent))

REGION = (-94, -4, 188, 206)
SUN = {"morning": (0.62, 0.5, -0.66)}
# The awning, door and columns are orange here. The game's other two shops only change this colour.
COLOURS = {"mango": {}, "teal": {"orange": "teal:5.2", "column": "teal:5.6", "columnhole": "teal:3.2", "mango": "teal:6.8"}, "pink": {"orange": "pink:5", "column": "pink:5.6", "columnhole": "pink:3.4", "mango": "pink:6.8"}}
WALL = 60


def front(is_open):
    import things
    from kit import ball, box, bush, disc, lathe, mesh, tube
    from room import big_leaves, plate, round_rect

    y = WALL
    box("stone", -92, y - 34, 0, 184, 40, 5)
    box("wall:6.8:plaster", -88, y, 5, 176, 20, 176)
    box("cream", -91, y - 3, 178, 182, 25, 7)
    # The board for the name.
    plate("orange", round_rect(-80, 142, 80, 174, 12), y - 6, 6)
    plate("cream", round_rect(-76, 145, 76, 171, 9), y - 7, 2)
    # The window, with the room behind it.
    pane = (-78, 34, 18, 128)
    plate("wall:7:plaster" if is_open else "teal:1.8", round_rect(*pane, 16), y - 1, 1)
    if is_open:
        x0, z0, x1, z1 = pane
        plate("sun:6.4:glow", round_rect(x0 + 4, z0 + 4, x1 - 4, z1 - 4, 13), y - 1.6, 0.4)
        for z in (92,):
            box("slab", x0 + 46, y - 5, z, 44, 4, 2.4)
            for i in range(4):
                things.jar(x0 + 52 + i * 10.6, y - 4, z + 2.4, ("tea", "green", "blossom", "enamel")[i], 3.8, 10)
        tube("steel", [(-54, y - 6, 128), (-54, y - 6, 112)], 0.7)
        lathe("orange", -54, y - 6, 100, [(11, 0), (9, 6), (3, 11), (2, 13)])
        lathe("glowwarm", -54, y - 6, 99, [(5, 0), (6, 1.2)])
        box("leather", -70, y - 7, 36, 50, 5, 22)
        for i in range(12):
            ball("mossball", -68 + i * 4.4, y - 7, 60, 4)
        for dx, h in ((-60, 28), (-44, 34), (-30, 26)):
            tube("bark", [(dx, y - 7, 58), (dx + 2, y - 7, 58 + h)], 0.8)
            for j in range(3):
                bush("treeleaf", dx + 2 + (j - 1) * 6, y - 8, 58 + h - 5 + (j % 2) * 5, 6, 24, 5, 4, 7 + j + int(h), 0.6)
        lathe("marble", -2, y - 9, 56, [(14, 0), (14, 2)])
        lathe("steel", -2, y - 9, 36, [(6, 0), (1.6, 2), (1.6, 20)])
        things.cup(-7, y - 11, 58, "tea", 0.9)
        things.cup(4, y - 11, 58, "green", 0.9)
    else:
        # Paper over half of the glass, and dust sheets behind it.
        plate("wall:5.4", [(-78, 50), (18, 50), (18, 66), (-10, 72), (-44, 64), (-78, 70)], y - 1.6, 0.4)
        plate("wall:4.4", [(-78, 50), (18, 50), (18, 54), (-78, 55)], y - 2, 0.4)
    ring = round_rect(*pane, 16)
    tube("cream", [(x, y - 4, z) for x, z in ring], 3, True)
    if is_open:
        tube("led", [(x, y - 6, z) for x, z in round_rect(-83, 29, 23, 133, 20)], 1.4, True)
    for x in (-30,):
        box("steel", x - 1, y - 4, 34, 2, 3, 94)
    # A box of plants under it.
    box("slab", -80, y - 22, 5, 100, 18, 20)
    if is_open:
        for i in range(8):
            bush("hedge" if i % 2 else "treeleaf", -72 + i * 12, y - 14, 29, 8, 42, 7, 5, 30 + i, 0.8)
        rnd = random.Random(4)
        for i in range(9):
            ball(("mango", "white", "blossom")[i % 3], -74 + i * 10.6, y - 20 + rnd.uniform(-1, 2), 32 + rnd.uniform(-3, 5), 2.4)
    else:
        rnd = random.Random(4)
        for i in range(9):
            tube("wood:4.6:", [(-72 + i * 11, y - 14, 24), (-72 + i * 11 + rnd.uniform(-5, 5), y - 15, 24 + rnd.uniform(6, 13))], 0.6)
    # The door.
    box("orange", 32, y - 3, 5, 50, 4, 126)
    plate("sun:5.8:glow" if is_open else "teal:1.8", round_rect(38, 44, 76, 124, 8), y - 4, 1)
    box("cream", 38, y - 4, 12, 38, 1, 24)
    tube("gold", [(42, y - 7, 60), (42, y - 7, 90)], 1.3)
    if is_open:
        plate("card", round_rect(49, 84, 71, 97, 3), y - 6, 1)
        for i in range(3):
            box("orange", 53 + i * 5, y - 6.6, 89, 3.4, 0.4, 3.4)
    # The awning: stripes that slope towards us and end in round flaps.
    count, wide = 13, 176 / 13
    for i in range(count):
        a = -88 + i * wide
        m = "cream" if i % 2 else "orange"
        mesh([(a, y - 2, 140), (a + wide, y - 2, 140), (a + wide, y - 32, 124), (a, y - 32, 124)], [(0, 3, 2, 1)], m)
        flap = [(a, y - 32, 124), (a + wide, y - 32, 124)] + [(a + wide / 2 + wide / 2 * math.cos(math.radians(q)), y - 32, 118 + 6 * math.sin(math.radians(q))) for q in range(0, -181, -30)]
        mesh(flap, [tuple(range(len(flap)))[::-1]], m, False, -0.4)
    if is_open:
        lathe("cream", 86, y - 22, 5, [(6, 0), (8, 22), (9, 22.4), (9, 25), (7, 25)])
        big_leaves(76, 96, y - 22, 28, 5, 34)
        box("orange", 34, y - 33, 5, 46, 20, 1)
        box("cream", 38, y - 30, 6, 38, 14, 0.4)


def main():
    from kit import capture, reset

    out = Path(sys.argv[sys.argv.index("--") + 1]) / "shops"
    out.mkdir(parents=True, exist_ok=True)
    for name in ("open", "lease"):
        reset()
        front(name == "open")
        capture(out / name, REGION, SUN)


def images(folder):
    """Every shopfront in every colour."""
    import numpy as np
    from pixels import paint

    return {f"shop-{name}-{colour}": paint(np.load(folder / "shops" / f"{name}.npz"), swap=swap) for name in ("open", "lease") for colour, swap in COLOURS.items()}


if __name__ == "__main__":
    main()
