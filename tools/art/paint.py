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

    def image(self):
        on = self.ramp >= 0
        ramp = np.where(on, self.ramp, 0)
        step = np.clip(np.floor(self.step + 0.5).astype(int), 0, LAST[ramp])
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., :3] = TABLE[ramp, step]
        out[..., 3] = on * 255
        out[~on] = 0
        return Image.fromarray(out)
