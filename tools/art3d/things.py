"""Small things that stand around in the shop, used by more than one scene."""
import math
import random

from kit import arc, ball, box, bush, disc, lathe, mesh, quad, tube


def cup(x, y, z, tea="tea", s=1.0):
    lathe(tea, x, y, z, [(4 * s, 0), (5.2 * s, 11 * s)])
    lathe("cream", x, y, z + 11 * s, [(5.4 * s, 0), (5.8 * s, 3 * s)])
    lathe("white", x, y, z + 14 * s, [(6.4 * s, 0), (6.4 * s, 1.4)])
    tube("red", [(x + 1, y, z + 14 * s), (x + 3.5 * s, y, z + 24 * s)], 0.8)


def tin(x, y, z, mat="tealdeep", h=17):
    box(mat, x, y, z, 11, 9, h)
    box("gold", x - 0.3, y - 0.3, z + h, 11.6, 9.6, 2)
    box("card", x + 2, y - 0.6, z + 5, 7, 0.6, 7)


def jar(x, y, z, mat, r=5, h=11):
    lathe(mat, x, y, z, [(r, 0), (r, h)])
    lathe("glass", x, y, z + h, [(r, 0), (r * 0.8, 2)])
    lathe("wood", x, y, z + h + 2, [(r, 0), (r, 2.5)])


def cake(x, y, z):
    lathe("bread", x, y, z, [(13, 0), (13, 5)])
    lathe("cream", x, y, z + 5, [(13.4, 0), (13.4, 2)])
    lathe("tea", x, y, z + 7, [(13, 0), (13, 5)])
    lathe("white", x, y, z + 12, [(13.6, 0), (13.6, 2), (11, 3)])
    for i in range(8):
        ball("red", x + 10 * math.cos(i * math.tau / 8), y + 10 * math.sin(i * math.tau / 8), z + 16, 1.7)


def stand(x, y, z, r=17, mat="white"):
    lathe(mat, x, y, z, [(8, 0), (5, 3), (3, 6), (4, 10), (r, 12), (r + 1, 14), (r - 1, 14)])


def bun(x, y, z, r=5, mat="bread"):
    ball(mat, x, y, z + r * 0.55, r, 0.7)


def tuktuk(x, y, z):
    box("tealdeep", x, y, z + 3, 21, 10, 6)
    box("red", x + 3, y + 1, z + 9, 9, 8, 3)
    box("teal", x + 14, y, z + 9, 6, 10, 4)
    for px in (x + 1, x + 17):
        box("iron", px, y, z + 9, 1, 1, 9)
    box("tea", x - 1, y - 1, z + 18, 22, 12, 3)
    for wx in (x + 4, x + 17):
        lathe("iron", wx, y - 1, z + 2.5, [(0.1, -2.6), (2.6, 0), (0.1, 2.6)])
    ball("gold", x + 21, y, z + 7, 1.3)


def teapot(x, y, z):
    lathe("pink", x, y, z, [(6, 0), (9.6, 4), (9.6, 9), (5, 13), (1.6, 14), (2.2, 16), (0.5, 17)])
    tube("pink", [(x + 8, y, z + 5), (x + 14, y, z + 9), (x + 15, y, z + 13)], 1.8)
    tube("pink", arc(x - 10, y, z + 7, 5, 5, 60, 300, 12), 1.1)


def quad_box(mat, x, y, z, w, d, h):
    """A padded back: a box with a rounded top."""
    pts = [(0, 0), (0, h - 4), (1.5, h - 1), (d / 2, h), (d - 1.5, h - 1), (d, h - 4), (d, 0)]
    v = [(x + s * w, y + a, z + b) for s in (0, 1) for a, b in pts]
    k = len(pts)
    mesh(v, [tuple(range(k)), tuple(range(k, 2 * k))[::-1]] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)], mat)


def cushion(mat, x, y, z, r, tilt):
    n = 8
    v, f = [], []
    for side in (0, 1):
        for i in range(n + 1):
            for j in range(n + 1):
                a, b = i / n * 2 - 1, j / n * 2 - 1
                puff = 4.5 * (1 - a**4) * (1 - b**4) ** 0.5
                pinch = 1 - 0.1 * (1 - abs(a)) - 0.1 * (1 - abs(b)) + 0.06
                v.append((x + a * r * pinch + b * tilt, y + (puff if side else -puff), z + b * r * pinch))
    m = (n + 1) ** 2
    for s in (0, 1):
        for i in range(n):
            for j in range(n):
                q = [s * m + i * (n + 1) + j, s * m + (i + 1) * (n + 1) + j, s * m + (i + 1) * (n + 1) + j + 1, s * m + i * (n + 1) + j + 1]
                f.append(tuple(q if s == 0 else q[::-1]))
    mesh(v, f, mat, True)


def arc2(x, y, r, a=0, b=360):
    return [(x + r * math.cos(math.radians(a + (b - a) * i / 28)), y + r * math.sin(math.radians(a + (b - a) * i / 28))) for i in range(29)]


def kettle(x, y, t):
    lathe("gold", x, y, t, [(9, 0), (12, 4), (13, 9), (11, 15), (6, 18), (2, 19), (2.4, 22), (0.5, 23)])
    tube("gold", [(x + 11, y - 2, t + 8), (x + 17, y - 4, t + 14), (x + 18, y - 5, t + 18)], 1.8)
    tube("darkwood", arc(x, y, t + 16, 10, 15, 15, 165, 14), 1.4)
