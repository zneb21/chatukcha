"""Hand-timed effect frames. The language is Thai ornament and brush strokes: kanok curls, ribbons, cut-paper rays."""
import math

import numpy as np

from paint import Canvas, grow, move, shrink, smooth


def kanok(c, x, y, angle, size, ramp, step, curl=1):
    """One flame-shaped curl: a fat root that hooks into a sharp, flicked tip."""
    ca, sa = math.cos(angle), math.sin(angle)
    at = lambda u, v: (x + ca * u * size - sa * v * size * curl, y + sa * u * size + ca * v * size * curl)
    outer = [at(0, -0.18), at(0.3, -0.42), at(0.66, -0.34), at(0.86, 0.02), at(1.12, -0.12)]
    inner = [at(1.12, -0.12), at(0.94, 0.2), at(0.66, 0.2), at(0.44, 0.02), at(0.34, 0.24), at(0, 0.18)]
    m = c.poly(smooth(outer, False) + smooth(inner, False))
    c.fill(m, ramp, step)
    c.shade(m & ~move(m, 1, 1), 1)
    if size > 14:
        eye = at(0.36, -0.1)
        c.fill(c.oval(*eye, size * 0.09, size * 0.09), ramp, step - 1.6)
    return m


def burst(k, n=9):
    """Perfect drink: cut-paper rays snap open, then a crown of kanok flames flicks outward."""
    c = Canvas(176, 176, 3)
    t = k / (n - 1)
    cx = cy = 88
    a = np.arctan2(c.yy - cy, c.xx - cx)
    r = np.hypot(c.xx - cx, c.yy - cy)
    if k == 0:
        c.fill(r < 34, "white", 3)
        return c
    if k == 1:
        ray = (np.floor(a / (math.pi / 9)).astype(int) % 2) == 0
        c.fill((r < 70) & ray, "ink", 1)
        c.fill((r < 62) & ~ray, "mango", 4)
        return c
    outer = 58 + 28 * (1 - (1 - t) ** 3)
    hollow = outer * min(0.97, max(0, (t - 0.2) * 1.35))
    spin = t * 0.25
    ray = (np.floor((a + spin) / (math.pi / 9)).astype(int) % 2) == 0
    c.fill((r < outer * 0.86) & (r > hollow) & ray, "mango", 4 if t < 0.5 else 3)
    c.fill((r < outer * 0.7) & (r > hollow) & ~ray, "cha", 3)
    for i in range(9):
        size = 30 * math.sin(math.pi * min(1, t * 1.06 + 0.12)) + 2
        if size < 4:
            continue
        b = i * math.tau / 9 + spin
        kanok(c, cx + math.cos(b) * outer * 0.72, cy + math.sin(b) * outer * 0.72, b, size, ["red", "mango", "teal"][i % 3], 2, 1 if i % 2 else -1)
    return c


def flick(k, n=6):
    """The everyday accent, in place of a sparkle: three small flames that whip open and thin away."""
    c = Canvas(40, 40, 5)
    t = k / (n - 1)
    size = [6, 15, 17, 14, 9, 4][k]
    for i, (b, ramp) in enumerate(((-2.2, "mango"), (-1.35, "cha"), (-0.5, "mango"))):
        d = 3 + t * 12
        kanok(c, 20 + math.cos(b) * d, 26 + math.sin(b) * d, b, size * (1 if i == 1 else 0.8), ramp, 3, -1 if i == 0 else 1)
    return c


def splash(k, n=6):
    """A crown of liquid in greys; the game tints it with the drink's own colour."""
    c = Canvas(56, 34, 7)
    t = (k + 1) / n
    for i in range(7):
        b = -math.pi * (0.1 + 0.8 * i / 6)
        reach = 20 * math.sin(math.pi * min(1, t * 0.9))
        x0, x1 = 28 + math.cos(b) * 8, 28 + math.cos(b) * (8 + reach)
        y0, y1 = 31, 31 + math.sin(b) * reach * 1.15
        if t < 0.75:
            c.fill(c.stroke([(x0, y0), ((x0 + x1) / 2, y1 + 3), (x1, y1)], 5 * (1 - t) + 1, True, 1), "white", 2)
        drop = 2.4 * (1 - t) + 0.6
        c.fill(c.oval(x1 + math.cos(b) * t * 5, y1 + t * t * 16, drop, drop), "white", 3)
    base = c.oval(28, 31, 8 + t * 14, 2)
    c.fill(base & ~c.oval(28, 31, 5 + t * 14, 1) if t > 0.3 else base, "white", 2)
    return c


def steam(k, n=8):
    """Steam as a slow brushed curl, closed at the top like a kanok tip."""
    c = Canvas(26, 44, 9)
    p = k / n * math.tau
    pts = [(13 + math.sin(p + v * 4.2) * (2 + v * 6), 42 - v * 38) for v in np.linspace(0, 1, 7)]
    m = c.stroke(pts, 5, True, 1)
    c.fill(m, "white", 2)
    c.shade(m & ~move(m, 1, 0), 1)
    # The curl breaks into strokes as it rises.
    gap = (np.sin(c.yy * 0.5 + p) > 0.55) & (c.yy < 26)
    c.ramp[gap] = -1
    return c


def flame(k, n=6):
    """The torch flame: blue heart, long orange kanok tongue."""
    c = Canvas(64, 30, 11)
    p = k / n * math.tau
    w = 1 + 0.12 * math.sin(p)
    for size, ramp, step in ((54, "cha", 2), (42, "mango", 3), (26, "mango", 4), (15, "blue", 3)):
        s = size * w
        bend = math.sin(p + size) * 3
        m = c.poly(smooth([(62, 11), (62 - s * 0.4, 6 + bend * 0.3), (62 - s, 15 + bend), (62 - s * 0.5, 18 + bend * 0.5), (62, 18)], False, 8) + [(62, 11)])
        c.fill(m, ramp, step)
    for i in range(3):
        q = (k / n + i / 3) % 1
        c.fill(c.rect(round(22 - q * 18), round(13 - q * 8 + i * 3), round(23 - q * 18), round(13 - q * 8 + i * 3)), "mango", 4)
    return c


def streak(k, n=5):
    """Tuk-tuk headlight streaks for speed: long wedges that race through and are gone."""
    c = Canvas(180, 44, 13)
    t = k / (n - 1)
    for i, (y, length, ramp, step) in enumerate(((8, 90, "mango", 4), (16, 150, "white", 3), (25, 120, "cha", 3), (34, 80, "mango", 3))):
        head = -20 + (t * 1.35 + i * 0.06) * 180
        c.fill(c.poly([(head, y - 2), (head + 3, y), (head, y + 2), (head - length * (1 - t * 0.6), y)]), ramp, step)
    return c


def ring(k, n=5):
    """Dust from something landing: a torn, uneven ring."""
    c = Canvas(96, 26, 15)
    t = (k + 1) / n
    for i in range(12):
        a = i * math.tau / 12 + 0.2
        r = 16 + 28 * t
        s = (6 if i % 3 else 8) * (1 - t) + 1
        m = c.oval(48 + math.cos(a) * r, 15 + math.sin(a) * r * 0.24, s, s * 0.65)
        c.fill(m, "wall", 4 if math.sin(a) < 0 else 3)
        c.shade(m & ~move(m, -1, -1), -1)
    return c


SETS = {"burst": (burst, 9), "flick": (flick, 6), "splash": (splash, 6), "steam": (steam, 8), "flame": (flame, 6), "streak": (streak, 5), "dust": (ring, 5)}


def effects():
    out = {f"{name}-{k}": fn(k) for name, (fn, n) in SETS.items() for k in range(n)}
    for name, ramp in (("gold", "mango"), ("teal", "teal"), ("pink", "pink")):
        c = Canvas(16, 16)
        kanok(c, 2, 11, -0.5, 12, ramp, 3)
        out[f"petal-{name}"] = c
    return out


if __name__ == "__main__":
    from pathlib import Path

    from PIL import Image

    sheet = Image.new("RGBA", (1100, 420), "#8b5441")
    x, y, row = 2, 2, 0
    for name, c in effects().items():
        im = c.image()
        if "burst" in name:
            im = im.crop((20, 20, 156, 156))
        if x + im.width > 1098:
            x, y, row = 2, y + row + 2, 0
        if y + im.height < 420:
            sheet.alpha_composite(im, (x, y))
        x, row = x + im.width + 2, max(row, im.height)
    sheet.save(Path(__file__).resolve().parents[2] / "notes/fx.png")
