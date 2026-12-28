"""Pixel painter. A canvas stores a material and a brightness step for every pixel, never a mixed colour.

Light and shadow only move a pixel along its own colour ramp, so everything stays on the palette and hard-edged.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

from palette import RGB

NAMES = list(RGB)
INDEX = {name: i for i, name in enumerate(NAMES)}
TABLE = np.zeros((len(NAMES), 8, 3), np.uint8)
LAST = np.array([len(RGB[n]) - 1 for n in NAMES])
for i, name in enumerate(NAMES):
    for s in range(8):
        TABLE[i, s] = RGB[name][min(s, len(RGB[name]) - 1)]


def smooth(points, closed=True, detail=10):
    """A curve that passes through every point."""
    p = [np.array(q, float) for q in points]
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[min(max(i + k, 0), n - 1)] for k in (-1, 0, 1, 2))
        for k in range(detail):
            t = k / detail
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)))
    if not closed:
        out.append(tuple(p[-1]))
    return out


def move(mask, dx, dy):
    """The mask shifted by whole pixels."""
    out = np.zeros_like(mask)
    h, w = mask.shape
    if abs(dx) >= w or abs(dy) >= h:
        return out
    out[max(0, dy) : h + min(0, dy), max(0, dx) : w + min(0, dx)] = mask[max(0, -dy) : h - max(0, dy), max(0, -dx) : w - max(0, dx)]
    return out


def grow(mask, n=1):
    for _ in range(n):
        mask = mask | move(mask, 1, 0) | move(mask, -1, 0) | move(mask, 0, 1) | move(mask, 0, -1)
    return mask


def shrink(mask, n=1):
    return ~grow(~mask, n)


def value_noise(h, w, sx, sy, seed):
    """Smooth noise from 0 to 1 with cells of sx by sy pixels."""
    rng = np.random.default_rng(seed)
    grid = rng.random((int(h / sy) + 3, int(w / sx) + 3))
    y, x = np.arange(h) / sy, np.arange(w) / sx
    y0, x0 = y.astype(int), x.astype(int)
    fy, fx = y - y0, x - x0
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None, :]
    g = lambda a, b: grid[np.ix_(y0 + a, x0 + b)]
    return (g(0, 0) * (1 - fx) + g(0, 1) * fx) * (1 - fy) + (g(1, 0) * (1 - fx) + g(1, 1) * fx) * fy


class Canvas:
    def __init__(self, w, h, seed=1):
        self.w, self.h = w, h
        self.ramp = np.full((h, w), -1, np.int8)
        self.step = np.zeros((h, w), np.float32)
        self.glow = np.zeros((h, w), bool)
        self.rng = np.random.default_rng(seed)
        self.yy, self.xx = np.mgrid[0:h, 0:w]

    # Masks -------------------------------------------------------------------------------------------------
    def none(self):
        return np.zeros((self.h, self.w), bool)

    def _draw(self, fn):
        im = Image.new("1", (self.w, self.h))
        fn(ImageDraw.Draw(im))
        return np.array(im)

    def rect(self, x0, y0, x1, y1, cut=0):
        """Corners included. `cut` steps the corners in."""
        m = (self.xx >= x0) & (self.xx <= x1) & (self.yy >= y0) & (self.yy <= y1)
        if cut:
            ex = np.minimum(self.xx - x0, x1 - self.xx)
            ey = np.minimum(self.yy - y0, y1 - self.yy)
            m &= ex + ey >= cut
        return m

    def poly(self, points):
        return self._draw(lambda d: d.polygon([(round(x), round(y)) for x, y in points], fill=1))

    def blob(self, points):
        return self.poly(smooth(points))

    def oval(self, cx, cy, rx, ry):
        return ((self.xx - cx) / (rx + 0.25)) ** 2 + ((self.yy - cy) / (ry + 0.25)) ** 2 <= 1

    def stroke(self, points, width=1, curve=False, taper=None):
        """A line. `taper` gives the width at the far end."""
        pts = smooth(points, False, 14) if curve else points
        m = self.none()
        total = max(1, len(pts) - 1)
        for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
            n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
            for k in range(n + 1):
                t = k / n
                w = width if taper is None else width + (taper - width) * (i + t) / total
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                if w <= 1.5:
                    xi, yi = round(x), round(y)
                    if 0 <= xi < self.w and 0 <= yi < self.h:
                        m[yi, xi] = True
                else:
                    r = w / 2
                    ax, bx, ay, by = max(0, int(x - r)), min(self.w, int(x + r) + 2), max(0, int(y - r)), min(self.h, int(y + r) + 2)
                    if ax < bx and ay < by:
                        m[ay:by, ax:bx] |= (self.xx[ay:by, ax:bx] - x) ** 2 + (self.yy[ay:by, ax:bx] - y) ** 2 <= r * r
        return m

    # Paint -------------------------------------------------------------------------------------------------
    def fill(self, mask, ramp, step=2.0, glow=False):
        self.ramp[mask] = INDEX[ramp]
        self.step[mask] = step[mask] if isinstance(step, np.ndarray) else step
        self.glow[mask] = glow
        return mask

    def shade(self, mask, by):
        """Lighter or darker along each pixel's own ramp. Things that glow are left alone."""
        self.step[mask & ~self.glow] += by[mask & ~self.glow] if isinstance(by, np.ndarray) else by

    def round_off(self, mask, light=1.0, dark=1.0, size=2):
        """Gives a flat shape volume: a lit edge up and left, a shaded one down and right."""
        self.shade(mask & ~move(mask, size, size), light)
        self.shade(mask & ~move(mask, -size, -size), -dark)

    def outline(self, mask, ramp, step=0.0, lit_gap=True):
        """An inner outline. By default it is left open where the light falls."""
        rim = mask & ~shrink(mask)
        if lit_gap:
            rim &= ~(mask & ~move(mask, 1, 1)) | ~move(mask, -1, -1)
        self.fill(rim, ramp, step)

    def strokes(self, mask, count, length=(4, 22), by=(-0.9, 0.9), vertical=False, thick=1):
        """Short grain strokes, the way wood is painted in good pixel art."""
        ys, xs = np.nonzero(mask)
        if not len(ys):
            return
        for k in self.rng.integers(0, len(ys), count):
            y, x = ys[k], xs[k]
            n = int(self.rng.integers(*length))
            d = by[0] if self.rng.random() < 0.58 else by[1]
            for t in range(thick if self.rng.random() < 0.3 else 1):
                yy, xx = (slice(y, y + n), x + t) if vertical else (y + t, slice(x, x + n))
                if (x + t if vertical else y + t) < (self.w if vertical else self.h):
                    hit = mask[yy, xx]
                    self.step[yy, xx] += np.where(hit, d, 0)

    def wood(self, mask, step=3.5, seed=0, vertical=False, density=0.02, ramp="wood"):
        """Timber: slow bands of tone, then strokes, then a few knots."""
        n = value_noise(self.h, self.w, 5 if vertical else 90, 90 if vertical else 5, 100 + seed)
        self.fill(mask, ramp, np.where(n > 0.66, step + 0.6, np.where(n < 0.3, step - 0.6, step)).astype(np.float32))
        self.strokes(mask, int(mask.sum() * density), vertical=vertical)

    def plaster(self, mask, ramp="wall", step=3.0, seed=0):
        """Painted wall: broad, barely different patches with stepped edges."""
        n = value_noise(self.h, self.w, 46, 26, 300 + seed) * 0.7 + value_noise(self.h, self.w, 9, 6, 301 + seed) * 0.3
        self.fill(mask, ramp, np.where(n > 0.74, step + 0.3, step).astype(np.float32))

    def flecks(self, mask, ramps, amount=0.02, seed=0):
        """Terrazzo: small chips of other materials."""
        ys, xs = np.nonzero(mask)
        for k in self.rng.integers(0, len(ys), int(len(ys) * amount)):
            y, x = ys[k], xs[k]
            ramp, step = ramps[int(self.rng.integers(len(ramps)))]
            for dy, dx in [(0, 0), (0, 1), (1, 0), (1, 1), (0, 2)][: int(self.rng.integers(1, 6))]:
                if y + dy < self.h and x + dx < self.w and mask[y + dy, x + dx]:
                    self.ramp[y + dy, x + dx], self.step[y + dy, x + dx] = INDEX[ramp], step

    def leaf(self, x, y, angle, size, ramp, step, vein=True):
        """One leaf, pointed at the tip, lit on its upper half."""
        c, s = math.cos(angle), math.sin(angle)
        for u in np.arange(0, size + 0.01, 0.5):
            half = math.sin(math.pi * min(1, (u + 0.6) / (size + 0.9)) ** 0.8) * size * 0.27
            for v in np.arange(-half, half + 0.01, 0.5):
                xi, yi = round(x + c * u - s * v), round(y + s * u + c * v)
                if 0 <= xi < self.w and 0 <= yi < self.h:
                    up = (v < 0) == (c > 0)
                    tone = step + (0.5 if up else -0.5)
                    if vein and size >= 8 and abs(v) < 0.4:
                        tone = step - 0.9
                    self.ramp[yi, xi], self.step[yi, xi], self.glow[yi, xi] = INDEX[ramp], tone, False

    def foliage(self, cx, cy, rx, ry, count, size=(6, 11), ramp="moss", droop=0.4, steps=(0.4, 3.4)):
        """A plant crown: dark leaves first, then lighter ones nearer the upper left."""
        for i in range(count):
            t = i / count
            a, r = self.rng.uniform(0, 2 * math.pi), math.sqrt(self.rng.random()) * (1 - 0.25 * t)
            x, y = cx + math.cos(a) * r * rx - t * rx * 0.12, cy + math.sin(a) * r * ry - t * ry * 0.2
            out = math.atan2(y - cy + droop * ry, x - cx) + self.rng.uniform(-0.6, 0.6)
            facing = 0.5 - 0.35 * (x - cx) / rx - 0.45 * (y - cy) / ry
            step = steps[0] + (steps[1] - steps[0]) * np.clip(t * 0.65 + facing * 0.45, 0, 1)
            self.leaf(x, y, out, self.rng.uniform(*size), ramp, round(step))

    def moss(self, mask, step=2.0, count=None):
        """Soft clumps of moss: little domes, each lit from the upper left."""
        self.fill(mask, "moss", step - 1.4)
        ys, xs = np.nonzero(mask)
        order = self.rng.integers(0, len(ys), count or int(len(ys) * 0.085))
        for k in order[np.argsort(ys[order])]:
            r = self.rng.uniform(2, 4.6)
            dome = self.oval(xs[k], ys[k], r * 1.2, r) & grow(mask, 2)
            tone = step + self.rng.choice([-0.7, 0, 0.5])
            self.fill(dome, "moss", tone)
            self.shade(dome & ~move(dome, 1, 1), 1.0)
            self.shade(dome & ~move(dome, -1, -1), -1.0)

    def text_rows(self, x, y, rows, ramp, step, glow=False):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != "." and c != " " and 0 <= x + i < self.w and 0 <= y + j < self.h:
                    self.ramp[y + j, x + i], self.step[y + j, x + i], self.glow[y + j, x + i] = INDEX[ramp], step, glow

    # Output ------------------------------------------------------------------------------------------------
    def image(self):
        on = self.ramp >= 0
        ramp = np.where(on, self.ramp, 0)
        step = np.clip(np.floor(self.step + 0.5).astype(int), 0, LAST[ramp])
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., :3] = TABLE[ramp, step]
        out[..., 3] = on * 255
        out[~on] = 0
        return Image.fromarray(out)
