"""The loading screen: a tea stall where P'Nok pulls the tea from high above, and a cat that keeps her company.

Usage: blender -b -P stall.py -- OUT [back] [pull] [cat]
"""
import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "art"))

SHEET = (-352, 0, 704, 448)
SUN = {"morning": (0.62, 0.5, -0.66)}
# The counter: its top is at height 0 here, `BACK` is the edge she stands behind, and its front hangs below.
RISE = 60  # where the front edge of the counter is on the sheet, from the bottom
DEEP = 124
WALL = DEEP + 70
STEPS = 10
# Her hand at each height of the pull: elbow, wrist and how far the pitcher is tipped. It never goes below the rim.
PULL = [((-66 + 2 * t, -22 - 3 * t, 70 + 52 * t), (-57 + 7 * t, -32, 121 + 62 * t), 47 + 13 * t) for t in (i / (STEPS - 1) for i in range(STEPS))]
# The milk comes from its own small jug, and she only tips it.
MILK = [((-66, -23, 80 + 5 * t), (-60, -32, 133 + 8 * t), 26 + 34 * t) for t in (i / 4 for i in range(5))]


# Where the big glass stands on the counter.
GLASS = (-48, 42)


def moved(before, m):
    import bpy

    for ob in bpy.data.objects:
        if ob.type == "MESH" and ob.name not in before:
            ob.data.transform(ob.matrix_world)
            ob.matrix_world.identity()
            ob.data.transform(m)


def put(model, x, y, z, size=1.0, turn=0.0):
    """Stands a model from another file on the counter or a shelf."""
    import bpy
    from mathutils import Matrix

    before = {o.name for o in bpy.data.objects}
    model()
    moved(before, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(size, 4))


def back():
    """Tiles, shelves, lamps and the big sun behind her, with the counter in front."""
    import things
    import tools
    from kit import ball, box, bush, disc, lathe, mesh, tube, vine
    from room import big_leaves, plate, round_rect

    # Everything is built around a counter top at z = 0, then lifted so that its front edge is RISE from the bottom.
    lift = RISE / math.cos(math.radians(30))
    rnd = random.Random(5)
    box("teal:2.4", -420, WALL, -60, 840, 4, 620)
    for row in range(-3, 16):
        for c in range(27):
            x = -420 + c * 32 + (16 if row % 2 else 0)
            box("teal", x + 0.7, WALL - 1.6, 4 + row * 22 + 0.7, 30.6, 2, 20.6, rnd.choice((-1.55, -1.3, -1.3, -1.3, -1.05)))
    # A band of cream tiles at the height of the counter.
    for c in range(54):
        box(("orange", "cream")[c % 2], -420 + c * 16 + 0.5, WALL - 2.4, 4.6, 15, 2, 15, -0.3)
    # The sun, with its rays, like the round sign over the door.
    cx, cz, y = 40, 186, WALL - 4
    disc("cream", cx, y, cz, 104, 4)
    disc("mango", cx, y - 1.4, cz, 97, 1)
    for i in range(16):
        a, b = i * math.tau / 16, (i + 0.5) * math.tau / 16
        mesh([(cx, y - 2, cz), (cx + 96 * math.cos(a), y - 2, cz + 96 * math.sin(a)), (cx + 96 * math.cos(b), y - 2, cz + 96 * math.sin(b))], [(0, 1, 2)], "lemon:5.4:", False)
    tube("led", [(cx + 101 * math.cos(q * math.tau / 90), y - 3, cz + 101 * math.sin(q * math.tau / 90)) for q in range(90)], 1.7, True)
    # Shelves on both sides, full of things to look at.
    jars = ("tea", "green", "blossom", "mango", "enamel", "red")
    for side, x0, x1 in ((-1, -352, -96), (1, 176, 352)):
        for z in (92, 150):
            box("slab", x0, WALL - 30, z, x1 - x0, 28, 5)
            box("orange", x0, WALL - 31, z + 0.6, x1 - x0, 1, 3.6)
            for x in range(x0 + 14, x1, 60):
                box("gold", x, WALL - 20, z - 9, 2.6, 18, 9)
    s = lambda z: z + 5
    for i in range(5):
        things.jar(-146 - i * 17, WALL - 16, s(92), jars[i], 7, 17)
    things.stand(-250, WALL - 16, s(92), 15)
    for a, b, h in ((-6, 0, 14), (6, -2, 14), (0, -4, 21)):
        things.bun(-250 + a, WALL - 16 + b, s(92) + h, 6.4)
    for i in range(4):
        things.tin(-284 - i * 16, WALL - 20, s(92), ("tealdeep", "red", "orange", "grape")[i], 20 - i % 2 * 4)
    things.teapot(-122, WALL - 16, s(150))
    for i, tea in enumerate(("tea", "pink", "green")):
        things.cup(-160 - i * 19, WALL - 16, s(150), tea, 1.3)
    things.tuktuk(-246, WALL - 20, s(150))
    lathe("clay", -272, WALL - 16, s(150), [(8, 0), (11, 14), (12, 14.5), (12, 17), (10, 17)])
    bush("leaf", -272, WALL - 16, s(150) + 26, 13, 60, 11, 7, 12, 0.8)
    for i in range(3):
        things.jar(-300 - i * 17, WALL - 16, s(150), jars[3 + i], 7, 15)
    for i in range(3):
        things.tin(186 + i * 15, WALL - 20, s(92), ("orange", "tealdeep", "red")[i], 18 + i % 2 * 5)
    things.cake(254, WALL - 16, s(92))
    for i in range(4):
        things.jar(286 + i * 17, WALL - 16, s(92), jars[(i + 2) % 6], 7, 17)
    for i in range(4):
        things.jar(190 + i * 16, WALL - 16, s(150), jars[(i + 4) % 6], 6.6, 14)
    lathe("cream", 264, WALL - 16, s(150), [(8, 0), (11, 13), (12, 13.5), (12, 16), (10, 16)])
    bush("bigleaf", 264, WALL - 16, s(150) + 24, 12, 54, 12, 7, 15, 0.8)
    for i, tea in enumerate(("mango", "green", "pink")):
        things.cup(296 + i * 19, WALL - 16, s(150), tea, 1.3)
    # Lamps, and plants that hang from the ceiling.
    for x in (-206, 262):
        tube("steel", [(x, 96, 262), (x, 96, 520)], 0.9)
        lathe("orange", x, 96, 226, [(30, 0), (28, 9), (17, 21), (6, 28), (4, 36)], 48)
        lathe("glowwarm", x, 96, 222, [(15, 0), (19, 4)])
    for i, (x, length) in enumerate(((-344, 150), (-326, 104), (-306, 74), (-120, 40), (160, 36), (318, 90), (336, 142), (350, 110))):
        vine("leaf", x, WALL - 34, 372, length + 60, 20 + i, 6)
    # The counter.
    box("barstone", -420, 0, -8, 840, DEEP, 8)
    tube("barstone", [(-420, 1, -4), (420, 1, -4)], 4)
    box("orange", -420, 6, -120, 840, 4, 114)
    for row in range(5):
        for i in range(56):
            x, z = -414 + i * 15 + (7.5 if row % 2 else 0), -22 - row * 15
            disc("hole", x, 5.8, z, 4.6, 0.3)
            mesh([(x - 4, 5.5, z - 1.8), (x, 5.5, z - 4.6), (x + 4, 5.5, z - 1.8), (x, 5.5, z - 2.9)], [(0, 1, 2, 3)], "orange", False, 1.1)
    # What she works with, to her left: from the kettle to the ice.
    put(tools.kettle, 158, 84, 0, 1.1)
    put(lambda: tools.jar("thai"), 226, 82, 0, 1.0)
    put(tools.tin, 206, 36, 0, 1.05)
    put(tools.ice, 268, 44, 0, 1.15)
    put(tools.steel, 146, 34, 0, 0.95, 180)
    for i, tea in enumerate(("green", "pink")):
        things.cup(314 + i * 24, 60, 0, tea, 2.0)
    things.cake(-312, 84, 0)
    # The cloth filter drips into its jug, and the big glass has a coaster.
    put(tools.stand, -226, 82, 0, 0.86)
    put(lambda: tools.sock("thai", True), -226, 82, tools.RING * 0.86, 0.86)
    lathe("slate:5.7", -226, 82, 6, [(12, 0), (14, 34), (15, 35), (15, 37)])
    lathe("tea:3.6:", -226, 82, 42.6, [(13, 0), (13, 0.4)])
    lathe("wood", GLASS[0], GLASS[1], 0, [(47, 0), (48, 1.5), (48, 3.4), (46, 4.4)])
    ball("orange", 98, 30, 6, 8)
    ball("grass", 113, 24, 5, 7)
    import bpy
    from mathutils import Matrix

    for ob in bpy.data.objects:
        if ob.type == "MESH":
            ob.data.transform(Matrix.Translation((0, 0, lift)))


def cat(k):
    """Sitting up, with a tail that sweeps from side to side. The middle of its seat is at 0, 0, 0."""
    from kit import ball, box, lathe, mesh, tube

    fur, pale = "ginger:5.4:", "wall:7.4:"
    lathe(fur, 0, 0, 0, [(15, 0), (19, 4), (19, 12), (15, 24), (11, 34), (9, 40), (0.1, 42)], squash=0.86)
    lathe(pale, 0, -6.4, 10, [(4, 0), (8, 5), (8, 14), (5, 23), (0.1, 26)], squash=0.95)
    for s in (-1, 1):
        ball(pale, s * 7, -15, 3.4, 5.2, 0.7)
        tube(fur, [(s * 8, -9, 22), (s * 7.4, -13, 5)], 4)
        for q in range(3):
            tube("ginger:3.6:", [(s * (17.6 - q * 1.6), -6, 12 + q * 7), (s * (10 - q), -14 + q * 1.4, 14 + q * 7)], 0.9)
    z = 53
    ball(fur, 0, -3, z, 17, 0.86)
    for s in (-1, 1):
        mesh([(s * 4, -4, z + 11), (s * 15, -4, z + 7), (s * 9, 2, z + 9), (s * 12.6, -3, z + 25)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], fur)
        mesh([(s * 6.6, -5, z + 12), (s * 13, -5, z + 10), (s * 11.6, -4.4, z + 20)], [(0, 1, 2)], "pink:5.4:")
        ball(pale, s * 4, -18, z - 4.6, 4.8, 0.78)
        if k == 4:
            tube("black:1:", [(s * 7.6 - 2.6, -19.4, z + 3), (s * 7.6, -20, z + 1.8), (s * 7.6 + 2.6, -19.4, z + 3)], 0.8)
        else:
            ball("black:1:", s * 7.6, -18, z + 2.6, 2.6, 1.25)
            ball("white:8:", s * 7.6 - 0.8, -20.4, z + 4, 0.9)
        for q in range(2):
            tube("wall:7.8:", [(s * 8, -18, z - 4 - q * 2), (s * 20, -16, z - 3 - q * 4)], 0.42)
    ball("pink:4:", 0, -21.6, z - 2, 1.8, 0.8)
    for x in (-5, 0, 5):
        tube("ginger:3.4:", [(x, -13, z + 12.6), (x * 0.9, -15.6, z + 8)], 1)
    # A small bell on a red collar.
    tube("red:4.6:", [(11 * math.cos(q * math.tau / 30), -2 + 10.4 * math.sin(q * math.tau / 30), 38.4) for q in range(30)], 1.7, True)
    ball("gold:6:", 0, -13.6, 36, 3)
    sway = (-1, -0.35, 0.35, 1, -1)[k]
    tail = [(13, 6, 5), (25, 4, 5), (34, 2, 10), (37 + sway * 2, 1, 20), (37 + sway * 8, 1, 30), (38 + sway * 15, 1, 37)]
    from folk import limb, soft

    limb(fur, soft(tail), 4.4, 3.6)
    limb("ginger:7.4:", soft(tail)[-14:], 3.8, 3.4)


def jug():
    """Cream enamel with an orange band and a cow's worth of milk."""
    from kit import lathe, mesh, tube

    coat, dark = "wall:7.2", "orange:5.4"
    lathe(coat, 0, 0, 0, [(15, 0), (18, 3), (20, 14), (19, 27), (15, 38), (16, 45), (17, 46), (15.6, 46.6), (13.6, 38), (0.1, 36)])
    lathe(dark, 0, 0, 13, [(20.2, 0), (20.4, 7)])
    lathe(dark, 0, 0, 45.4, [(17.4, 0), (17.4, 1.8)])
    mesh([(-15, -8, 45), (-15, 8, 45), (-28, 0, 49), (-15, 0, 32)], [(0, 2, 1), (0, 3, 2), (1, 2, 3)], coat)
    lathe("white:8.6:", 0, 0, 41, [(14.6, 0), (0.1, 0.4)])
    tube(dark, [(16, 0, 41), (28, 0, 42), (33, 0, 36), (32, 0, 20), (27, 0, 13), (18, 0, 12)], 2.6)


def hold(look, side, lean, elbow, wrist, tip, model=None, lip=(-32, 0, 52)):
    """An arm with a pitcher in its fist. Returns where the drink leaves the spout."""
    import bpy
    import folk
    from mathutils import Matrix, Vector

    folk.arm(look, side, lean, elbow, wrist)
    import tools

    before = {o.name for o in bpy.data.objects}
    (model or tools.steel)()
    # Its handle, at the right of the pitcher, lies in the hand.
    m = Matrix.Translation(Vector(wrist) + Vector((-2, -5, 1))) @ Matrix.Rotation(math.radians(-tip), 4, "Y") @ Matrix.Scale(0.92, 4) @ Matrix.Translation((-33, 0, -28))
    moved(before, m)
    return m @ Vector(lip)


def main():
    import json

    import folk
    import kit
    import pose
    import tools
    from cast import CAST
    from kit import capture, reset
    from mathutils import Matrix, Vector

    args = sys.argv[sys.argv.index("--") + 1 :]
    out, wanted = Path(args[0]) / "stall", args[1:]
    out.mkdir(parents=True, exist_ok=True)
    if not wanted or "back" in wanted:
        reset()
        back()
        capture(out / "back", SHEET, SUN)
    if not wanted or "cat" in wanted:
        for k in range(5):
            reset()
            cat(k)
            capture(out / f"cat-{k}", (-30, -14, 92, 88), SUN)
    if not wanted or "pull" in wanted:
        look = next(l for l in CAST if l["name"] == "pnok")
        reset()
        lean, turned, _ = pose.counter(folk.yaw_of(look))
        turn, spouts = Matrix(turned.tolist()), []
        for i, (elbow, wrist, tip) in enumerate(PULL):
            folk.clear(folk.objects())
            kit.MATERIALS.clear()
            at = turn @ hold(look, -1, lean, elbow, wrist, tip)
            folk.shift(folk.objects(), turned)
            capture(out / f"pull-{i}", (-150, -26, 176, 250), folk.SUNS, folk.PITCH, 3)
            spouts.append([round(at.x, 1), round(at.y * math.sin(folk.PITCH) + at.z * math.cos(folk.PITCH), 1)])
        for i, (elbow, wrist, tip) in enumerate(MILK):
            folk.clear(folk.objects())
            kit.MATERIALS.clear()
            at = turn @ hold(look, -1, lean, elbow, wrist, tip, model=jug, lip=(-28, 0, 49))
            folk.shift(folk.objects(), turned)
            capture(out / f"milk-{i}", (-150, -26, 176, 250), folk.SUNS, folk.PITCH, 3)
            spouts.append([round(at.x, 1), round(at.y * math.sin(folk.PITCH) + at.z * math.cos(folk.PITCH), 1)])
        for i, s in enumerate((0, 1)):
            folk.clear(folk.objects())
            kit.MATERIALS.clear()
            folk.arm(look, -1, lean, (-67, -16, 94), (-60 - s * 14, -26, 141 - s * 3), ((-0.12 - s * 0.25, -0.15, 1), (1, 0, 0.1), 0.34))
            folk.shift(folk.objects(), turned)
            capture(out / f"wave-{i}", (-150, -26, 176, 250), folk.SUNS, folk.PITCH, 3)
        (out / "spouts.json").write_text(json.dumps(spouts))


if __name__ == "__main__":
    main()
