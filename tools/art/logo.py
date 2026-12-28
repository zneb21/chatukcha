"""The CHA TUK CHAK logo, and the big letters it shares with the neon signs."""
import numpy as np

from fonts import big_rows
from paint import Canvas, grow, move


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
