"""The cup on the app icon, with our tuk-tuk on its sleeve."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

REGION = (-32, -9, 64, 64)


def cup():
    from kit import ball, disc, lathe, tube
    from room import plate, round_rect

    rnd = [(-9, 4), (-3, 3), (3, 4.4), (9, 3.4), (-6, 7.4), (0, 7.8), (6, 7)]
    lathe("cocoa", 0, 0, 0, [(11.4, 0), (12.6, 1), (13.6, 8)])
    for x, z in rnd:
        ball("black", x, -math.sqrt(max(0, 12.6**2 - x * x)) + 0.6, z, 2)
    lathe("tea", 0, 0, 8, [(13.6, 0), (16.4, 25)])
    lathe("tea:7:", 0, 0, 33, [(16.4, 0), (17, 5)])
    lathe("white", 0, 0, 38, [(17, 0), (17.6, 5)])
    lathe("white", 0, 0, 43, [(19, 0), (19.6, 1), (19, 2.6), (17, 3), (15, 6.4), (10, 9), (4, 10), (0.4, 10.2)])
    tube("orange", [(3, -2, 50), (7, -2, 64), (14, -2, 66)], 2)
    y = -16.6
    disc("cream", 0, y - 1, 21, 11.4, 1)
    put = lambda m, a, b, c, d, r, k: plate(m, round_rect(a, 21 + b, c, 21 + d, r, 4), y - 2 - k, 1)
    put("tealdeep", -7, -6, 7, 7.4, 3, 0)
    put("blue", -5, 1.6, 5, 5.6, 1.4, 1)
    put("cream", -7, -1.4, 7, 0.2, 0.6, 1)
    for q in (-1, 1):
        disc("glowwarm", q * 4.6, y - 4, 21 - 3.6, 1.7, 1)


if __name__ == "__main__":
    from kit import capture, reset

    reset()
    cup()
    capture(Path(sys.argv[-1]) / "icon", REGION, {"morning": (0.62, 0.5, -0.66)})
