"""The storefront at golden hour, the logo and the tuk-tuk."""
import math

import numpy as np

from fonts import big_rows
from paint import Canvas, grow, move, shrink, smooth, value_noise

W, H = 704, 448


def triple(m):
    """Enlarges a bitmap three times and rounds its diagonals, the way pixel artists redraw small letters large."""
    p = np.pad(m, 1)
    h, w = m.shape
    c = lambda dy, dx: p[1 + dy : 1 + dy + h, 1 + dx : 1 + dx + w]
    A, B, C, D, E, F, G, HH, I = (c(y, x) for y in (-1, 0, 1) for x in (-1, 0, 1))
    out = np.zeros((h * 3, w * 3), bool)
    ok = (B != HH) & (D != F)
    cells = [
        np.where(ok & (D == B), D, E), np.where(ok & (((D == B) & (E != C)) | ((B == F) & (E != A))), B, E), np.where(ok & (B == F), F, E),
        np.where(ok & (((D == B) & (E != G)) | ((D == HH) & (E != A))), D, E), E, np.where(ok & (((B == F) & (E != I)) | ((HH == F) & (E != C))), F, E),
        np.where(ok & (D == HH), D, E), np.where(ok & (((D == HH) & (E != I)) | ((HH == F) & (E != G))), HH, E), np.where(ok & (HH == F), F, E),
    ]
    for i, cell in enumerate(cells):
        out[i // 3 :: 3, i % 3 :: 3] = cell
    return out


def word(text, gap=1):
    glyphs = [big_rows()[ch] for ch in text]
    first = min(top for _, top, _ in glyphs)
    h = max(top + len(rows) for rows, top, _ in glyphs) - first
    m = np.zeros((h, sum(len(r[0]) + gap for r, _, _ in glyphs)), bool)
    x = 0
    for rows, top, _ in glyphs:
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                m[top - first + j, x + i] |= ch == "#"
        x += len(rows[0]) + gap
    return m[:, :-gap]


def logo():
    """CHA TUK CHAK: tea-coloured letters with a cream rim, a poured drip and a kanok flame off the last K."""
    parts = [triple(word(t)) for t in ("CHA", "TUK", "CHAK")]
    gap = 14
    w = sum(p.shape[1] for p in parts) + gap * 2
    c = Canvas(w + 44, 84, 5)
    letters = c.none()
    x = 14
    for i, p in enumerate(parts):
        y = 12 + (4 if i == 1 else 0)
        letters[y : y + p.shape[0], x : x + p.shape[1]] |= p
        x += p.shape[1] + gap
    # Drips from the bottom of some strokes, at uneven lengths.
    ys, xs = np.nonzero(letters)
    base = {}
    for yy, xx in zip(ys, xs):
        base[xx] = max(base.get(xx, 0), yy)
    for xx, length in ((22, 8), (96, 12), (163, 7), (229, 11), (w - 22, 9)):
        near = min(base, key=lambda k: abs(k - xx))
        letters |= c.rect(near - 1, base[near] - 2, near + 1, base[near] + length) | c.oval(near, base[near] + length, 2, 2)
    body = grow(letters, 1)
    rim = grow(body, 3)
    deep = rim.copy()
    for k in range(1, 6):
        deep |= move(rim, 0, k)
    c.fill(grow(deep, 1), "ink", 1)
    c.fill(deep, "cha", 0.6)
    c.fill(rim, "wall", 5)
    c.fill(body, "red", 1)
    c.fill(letters, "cha", 2)
    wave = 34 + np.round(2.4 * np.sin(c.xx / 9))
    c.fill(letters & (c.yy < wave), "cha", 3)
    c.fill(letters & (c.yy < wave - 9 + np.round(1.5 * np.sin(c.xx / 6 + 2))), "mango", 3)
    c.shade(letters & ~move(letters, 1, 1), 1)
    from effects import kanok

    for dx, dy, a, s, ramp in ((0, 0, -0.9, 20, "mango"), (4, 8, -0.2, 15, "red")):
        m = Canvas(c.w, c.h)
        kanok(m, w + 12 + dx, 24 + dy, a, s, ramp, 3)
        on = m.ramp >= 0
        c.fill(grow(on) & ~on & (c.ramp < 0), "ink", 1)
        c.ramp[on], c.step[on] = m.ramp[on], m.step[on]
    return c


def tuktuk(k):
    """Side view, facing right. Two frames: the wheels turn and the body bobs."""
    c = Canvas(112, 78, 6)
    b = k % 2
    body = c.blob([(6, 46 + b), (8, 34 + b), (30, 32 + b), (60, 34 + b), (76, 36 + b), (92, 42 + b), (104, 50 + b), (102, 60 + b), (60, 63 + b), (10, 60 + b)])
    c.fill(body, "teal", 2.6)
    c.round_off(body, 1, 1.3, 3)
    c.fill(c.poly([(8, 49 + b), (102, 53 + b), (102, 56 + b), (8, 53 + b)]), "mango", 3)
    c.fill(c.poly([(8, 53 + b), (102, 56 + b), (102, 58 + b), (8, 55 + b)]), "cha", 2)
    seat = c.rect(14, 24 + b, 40, 38 + b, 3)
    c.fill(seat, "berry", 2)
    c.round_off(seat, 1, 1, 2)
    for x0, x1 in ((10, 12), (46, 47), (72, 84)):
        c.fill(c.stroke([(x0, 12 + b), (x1, 40 + b)], 3), "teal", 1)
    glass = c.poly([(72, 14 + b), (75, 14 + b), (87, 38 + b), (82, 38 + b)])
    c.fill(glass, "blue", 4)
    roof = c.blob([(2, 14 + b), (6, 6 + b), (40, 2 + b), (74, 5 + b), (84, 12 + b), (80, 15 + b), (6, 17 + b)])
    c.fill(roof, "mango", 3)
    c.round_off(roof, 1, 1.2, 2)
    fringe = c.rect(5, 15 + b, 80, 19 + b)
    c.fill(fringe & ((c.xx // 5) % 2 == 0), "cha", 2)
    c.fill(fringe & ((c.xx // 5) % 2 == 1), "wall", 4)
    lamp = c.oval(99, 46 + b, 5, 5)
    c.fill(lamp, "stone", 4)
    c.fill(c.oval(100, 46 + b, 3, 3), "mango", 4)
    from effects import kanok

    kanok(c, 22, 47 + b, -0.1, 18, "mango", 3)
    c.fill(c.stroke([(66, 38 + b), (74, 30 + b), (78, 31 + b)], 2), "ink", 1)
    for x, r in ((22, 10), (92, 10)):
        c.fill(c.oval(x, 65, r, r), "ink", 1)
        c.fill(c.oval(x, 65, r - 4, r - 4), "stone", 3)
        for q in range(3):
            a = q * math.pi / 3 + b * math.pi / 6
            c.fill(c.stroke([(x - math.cos(a) * 5, 65 - math.sin(a) * 5), (x + math.cos(a) * 5, 65 + math.sin(a) * 5)], 1), "stone", 1)
        c.fill(c.oval(x, 65, 1, 1), "mango", 3)
    on = c.ramp >= 0
    c.fill(grow(on) & ~on, "ink", 1)
    return c


def storefront():
    c = Canvas(W, H, 31)
    # Sky in brushed bands.
    bands = [("ube", 1), ("ube", 2), ("pink", 1), ("pink", 2), ("cha", 3), ("cha", 4), ("mango", 4)]
    c.fill(c.rect(0, 0, W, H), *bands[0])
    for i, (ramp, step) in enumerate(bands[1:]):
        edge = 22 + i * 33 + value_noise(H, W, 70, 1000, 40 + i)[0] * 26 - np.arange(W) * 0.03
        c.fill(c.yy > edge[None, :].astype(int), ramp, step)
    sun = c.oval(118, 214, 34, 34)
    c.fill(grow(sun, 6), "mango", 4)
    c.fill(sun, "lemon", 3)
    for x, y, s in ((60, 86, 1), (210, 48, 1.3), (330, 92, 0.8)):
        cloud = c.oval(x, y, 38 * s, 6 * s) | c.oval(x + 16 * s, y - 5 * s, 20 * s, 7 * s) | c.oval(x - 14 * s, y - 3 * s, 15 * s, 5 * s)
        c.fill(cloud, "pink", 3)
        c.shade(cloud & ~move(cloud, 0, -3), 1)
        c.shade(cloud & ~move(cloud, 0, 4), -1)
    # The far side of the street.
    x = -8
    for i, (w, h) in enumerate(((48, 84), (40, 112), (56, 76), (44, 98), (60, 70))):
        b = c.rect(x, 330 - h, x + w, 340)
        c.fill(b, "ube", 1)
        c.shade(b & (c.xx < x + 4), 1)
        for wy in range(330 - h + 9, 316, 16):
            for wx in range(x + 7, x + w - 8, 13):
                if c.rng.random() < 0.6:
                    c.fill(c.rect(wx, wy, wx + 5, wy + 7), "mango", 3)
        x += w + 2
    for px, py in ((46, 190), (206, 172)):
        trunk = c.stroke([(px + 8, 340), (px + 2, 262), (px, py)], 5, True, 3)
        c.fill(trunk, "ink", 2)
        for a in np.linspace(-3.0, 0.1, 9):
            tip = (px + math.cos(a) * 36, py + math.sin(a) * 22 + 12)
            c.fill(c.stroke([(px, py), (px + math.cos(a) * 20, py + math.sin(a) * 20 - 2), tip], 5, True, 1), "moss", 0.6 + (a < -1.6) * 0.8)

    # The shop: a cream shell that curves away on the left.
    shell = c.poly(smooth([(262, 346), (258, 250), (268, 150), (300, 116), (360, 104)], False) + [(W, 96), (W, 346)])
    c.plaster(shell, step=3.4, seed=8)
    c.shade(shell & (c.xx < 300), -0.9)
    c.shade(shell & (c.xx < 280), -0.8)
    crown = c.poly(smooth([(262, 160), (296, 112), (356, 96)], False) + [(W, 88), (W, 104)] + smooth([(360, 112), (304, 126), (272, 168)], False))
    c.fill(crown, "wall", 5)
    c.shade(crown & ~move(crown, 0, -4), -1.6)
    for off, tone in ((0, ("wall", 5)), (5, ("mango", 4))):
        c.fill(c.stroke([(270, 176 + off), (292, 146 + off), (352, 132 + off), (470, 142 + off), (590, 130 + off), (W, 134 + off)], 3 if off == 0 else 1, True), *tone, glow=True)

    # Warm room behind the glass.
    glass = c.poly(smooth([(272, 334), (270, 250), (280, 184), (304, 166), (360, 158)], False) + [(W, 158), (W, 334)])
    c.fill(glass, "mango", 3)
    c.fill(glass & (c.yy < 196), "mango", 4)
    c.fill(glass & (c.yy > 290), "cha", 3)
    c.fill(glass & c.rect(0, 262, W, 292) & (c.xx > 300), "wood", 4)
    c.shade(glass & (c.yy == 262), 1.6)
    for x, y in ((330, 186), (420, 186), (610, 186)):
        c.fill(c.rect(x, 158, x, y - 9) & glass, "cocoa", 1)
        c.fill(c.oval(x, y, 13, 10) & (c.yy <= y), "teal", 2)
        c.fill(c.oval(x, y + 2, 6, 2), "wall", 5)
    keep = Canvas(W, H, 8)
    keep.fill(keep.stroke([(372, 290), (370, 250), (376, 222)], 5, True, 3), "cocoa", 1.6)
    keep.foliage(376, 216, 38, 22, 190, (6, 10), steps=(0.4, 3))
    on = (keep.ramp >= 0) & glass
    c.ramp[on], c.step[on] = keep.ramp[on], keep.step[on]
    # People inside, as flat warm silhouettes.
    for x, y, s in ((444, 246, 1), (468, 252, 0.9), (636, 246, 1.05)):
        body = c.oval(x, y + 32 * s, 13 * s, 24 * s) | c.oval(x, y, 7 * s, 8 * s)
        c.fill(body & glass & (c.yy < 292), "cha", 1)
        c.shade(body & glass & ~move(body, 2, 2), 1)
    for x0, w in ((300, 26), (404, 14), (566, 34), (660, 12)):
        glare = c.poly([(x0 + 60, 158), (x0 + 60 + w, 158), (x0 + w - 20, 334), (x0 - 20, 334)]) & glass
        c.shade(glare, 1)
    for x in (300, 352, 408, 556, 612, 668):
        c.fill(c.rect(x, 160, x + 4, 336) & grow(glass, 2), "wall", 4)
        c.shade(c.rect(x + 4, 160, x + 4, 336) & grow(glass, 2), -1.8)
    c.fill(c.poly(smooth([(270, 212), (300, 202), (356, 198)], False) + [(W, 198), (W, 202)] + smooth([(356, 202), (300, 206), (270, 216)], False)), "wall", 4)

    # Door.
    c.fill(c.rect(478, 176, 548, 338), "cha", 2)
    c.round_off(c.rect(478, 176, 548, 338), 1, 1.4, 2)
    pane = c.rect(486, 184, 540, 326)
    c.fill(pane, "mango", 3)
    c.shade(pane & (c.yy < 226), 1)
    c.shade(c.poly([(520, 184), (536, 184), (502, 326), (486, 326)]) & pane, 1)
    c.fill(c.rect(532, 252, 535, 284), "wall", 5)
    board = c.rect(498, 236, 526, 252, 1)
    c.fill(board, "wall", 5)
    c.outline(board, "ink", 1, lit_gap=False)
    c.text_rows(503, 241, ["###.##..###.#..#", "#.#.#.#.#...##.#", "#.#.##..##..#.##", "#.#.#...#...#..#", "###.#...###.#..#"], "teal", 2)

    # Round sign on a bracket.
    from shop import TUK

    sx, sy = 512, 128
    c.fill(c.oval(sx + 2, sy + 3, 30, 30), "wood", 1)
    c.fill(c.oval(sx, sy, 30, 30), "wall", 5)
    c.fill(c.oval(sx, sy, 27, 27), "mango", 3)
    rays = (np.floor(np.arctan2(c.yy - sy, c.xx - sx) / (math.pi / 8)).astype(int) % 2) == 0
    c.shade(c.oval(sx, sy, 26, 26) & rays, 1)
    c.text_rows(sx - 14, sy - 9, TUK, "ink", 1)

    # Pavement with the shop's light spilling over it.
    walk = c.rect(0, 338, W, H)
    c.fill(walk, "ube", 1)
    c.shade(walk & (value_noise(H, W, 80, 5, 12) > 0.55), 0.7)
    slab = c.poly([(236, 338), (W, 338), (W, 392), (170, 392)])
    c.fill(slab, "wall", 1)
    for k in range(12):
        c.shade(c.stroke([(246 + k * 44, 338), (182 + k * 50, 392)], 1) & slab, -1)
    c.shade(c.rect(0, 364, W, 364) & slab, -1)
    kerb = c.poly([(170, 392), (W, 392), (W, 399), (164, 399)])
    c.fill(kerb, "wall", 3)
    c.shade(kerb & (c.yy > 396), -1.6)
    for x0, x1, lean in ((286, 398, -60), (412, 474, -40), (484, 544, -26), (560, 700, 10)):
        spill = c.poly([(x0, 338), (x1, 338), (x1 + lean * 1.1, H), (x0 + lean * 1.8, H)])
        c.fill(spill & slab, "mango", 4)
        c.fill(spill & kerb, "mango", 4)
        c.fill(spill & walk & (c.yy > 399) & ((c.yy // 2) % 3 != 0), "cha", 2)
    # Planters.
    for x, w in ((300, 44), (426, 40), (586, 60)):
        box = c.rect(x, 322, x + w, 344, 2)
        c.fill(box, "cha", 2)
        c.round_off(box, 1, 1.4, 2)
        for i in range(w // 7):
            for a in (-2.3, -1.57, -0.9):
                c.leaf(x + 4 + i * 7, 324, a + c.rng.uniform(-0.2, 0.2), 15 + c.rng.uniform(-3, 4), "moss", 1 + (a < -1.6) * 1.4)
    return c


if __name__ == "__main__":
    from pathlib import Path

    im = storefront().image()
    l = logo().image()
    im.alpha_composite(l, (250 - l.width // 2, 20))
    im.alpha_composite(tuktuk(0).image(), (60, 344))
    im.save(Path(__file__).resolve().parents[2] / "notes/front.png")
