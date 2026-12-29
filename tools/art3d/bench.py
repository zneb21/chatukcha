"""The workbench: the same plaster, light ribbon, orange panels and terrazzo as the shop, kept quiet behind the tools."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

W, H = 704, 448
SHEET = (-W // 2, 0, W, H)
WALL = 532  # 266 rows of worktop, seen from 30 degrees above
LEDGE = 34  # depth of the wooden prep ledge along the back
LAMPS = [(-190, 250, 250), (0, 230, 270), (190, 250, 250)]


def model():
    import kit
    from kit import box, disc, mesh, tube, vine

    x0, x1 = -460, 460
    box("benchtop", x0, -20, -6, x1 - x0, WALL + 20, 6)
    box("slab", x0, WALL - LEDGE, 0, x1 - x0, LEDGE, 8)
    # Our own edge of the counter: a rounded lip with a wooden nose.
    tube("benchtop", [(x0, 16, 0), (x1, 16, 0)], 3)
    box("slab", x0, -20, -8, x1 - x0, 33, 9)
    box("wall", x0, WALL, 0, x1 - x0, 6, 420)
    # The orange panel with round holes, laid on its side as a splashback.
    box("orange", x0, WALL - 4, 0, x1 - x0, 4, 32)
    box("cream", x0, WALL - 7, 32, x1 - x0, 7, 3)
    box("cream", x0, WALL - 6, 0, x1 - x0, 6, 2)
    for i in range((x1 - x0) // 13):
        x = x0 + 6 + i * 13
        disc("hole", x, WALL - 4.4, 17, 4.2, 0.3)
        mesh([(x - 3.6, WALL - 4.6, 15.4), (x, WALL - 4.6, 12.8), (x + 3.6, WALL - 4.6, 15.4), (x, WALL - 4.6, 14.4)], [(0, 1, 2, 3)], "orange", False, 0.8)
    edge = lambda x: 146 + 9 * math.sin(x / 74 + 0.5) + 4 * math.sin(x / 31)
    xs = [x0 + i * 8 for i in range((x1 - x0) // 8 + 1)]
    n = len(xs)
    v = [(x, WALL - 26, edge(x)) for x in xs] + [(x, WALL - 26, 440) for x in xs] + [(x, WALL, edge(x)) for x in xs]
    mesh(v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [(i, 2 * n + i, 2 * n + i + 1, i + 1) for i in range(n - 1)], "ceiling", True)
    tube("led", [(x, WALL - 27.6, edge(x) + 5) for x in xs], 1.7)
    for x, length, seed in ((-336, 74, 3), (-322, 50, 4), (322, 78, 5), (338, 54, 6), (178, 26, 8), (190, 38, 9)):
        # They hang from the ceiling, in front of the light ribbon.
        vine("leaf", x, WALL - 30, edge(x) + 110, length + 108, seed)
    return kit


def picture(folder, time):
    """The painted background. Sun patches keep their shape but only a third of their strength."""
    import numpy as np
    from pixels import noise, paint

    def calm(q):
        light = q["light"]
        sun = np.select([light < 0.04, light < 0.2, light < 0.42, light < 0.66, light < 0.86], [-1.3, -1.3, -0.65, 0.0, 0.45], 0.9)
        flat = np.isin(q["who"], np.nonzero(np.isin(q["names"], ["benchtop", "wall"]))[0] + 1)
        if time == "morning":
            q["level"][flat] -= sun[flat] * 0.8
        else:
            # At night the whole bench rests in one even light.
            q["level"][flat] = np.where(q["level"][flat] < 4, 5.4, 6.0)
        # The terrazzo again, with far fewer chips than the counter in the shop.
        top = np.isin(q["who"], np.nonzero(q["names"] == "benchtop")[0] + 1)
        cx, cy = np.floor(q["p"][..., 0] / 2 + noise(np.floor(q["p"][..., 1] / 4), seed=48) * 5), np.floor(q["p"][..., 1] / 4)
        chip, hue = noise(cx, cy, seed=49), noise(cx, cy, seed=50)
        for i, (ramp, up) in enumerate((("orange", 0.2), ("grass", 0.4), ("pink", 0), ("slate", 0))):
            at = top & (chip > 0.984) & (hue >= i / 4) & (hue < (i + 1) / 4)
            q["ramp"][at] = q["keys"].index(ramp)
            q["level"][at] += up

    return paint(np.load(folder / "bench.npz"), time, lamps=LAMPS, post=calm)


if __name__ == "__main__":
    import room
    from kit import capture, reset

    out = Path(sys.argv[-1])
    reset()
    kit = model()
    room.SHADE_FROM = len(kit.MATERIALS)
    room.shade_makers()
    capture(out / "bench", SHEET, {"morning": room.SUNS["morning"]})
