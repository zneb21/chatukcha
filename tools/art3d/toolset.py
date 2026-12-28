"""Turns the modelled tools into sprites: glass gets its tint and edge, and the sealer gets its display."""
import numpy as np
from PIL import Image
from pixels import RAMPS, paint

GLASS = (232, 244, 248, 84)
DIGITS = {"8": ["###", "#.#", "#.#", "###", "#.#", "#.#", "###"], "5": ["###", "#..", "###", "..#", "..#", "#.#", "###"], "o": ["##", "##"]}


def sprite(folder, name):
    return np.array(paint(np.load(folder / f"tools/{name}.npz"), "morning", edge=0.6))


def glass(folder, tilt):
    """An outline and a breath of blue where the shell is, then the parts of it that are solid enough to see."""
    shell, solid = sprite(folder, f"pitcher{tilt}-shell"), sprite(folder, f"pitcher{tilt}-fittings")
    on = shell[..., 3] > 0
    inner = on & np.roll(on, 1, 0) & np.roll(on, -1, 0) & np.roll(on, 1, 1) & np.roll(on, -1, 1)
    out = np.zeros_like(shell)
    # A standing pitcher is tinted by the game, underneath whatever is in it.
    out[on] = GLASS if tilt else 0
    out[on & ~inner] = (*RAMPS["slate"][2], 255)
    shine = np.roll(on & ~inner, 2, 1) & inner & ~np.roll(on & ~inner, -2, 1)
    out[shine & (np.arange(on.shape[0])[:, None] % 23 < 17)] = (*RAMPS["white"][8], 255)
    if tilt:
        # The game colours this part with whatever is being poured.
        rows = np.nonzero(on.any(1))[0]
        lip = np.nonzero(on.any(0))[0][0]
        level = np.nonzero(on[:, lip])[0].min()
        fill = np.zeros_like(shell)
        fill[inner & (np.arange(on.shape[0])[:, None] >= level + 1)] = (*RAMPS["white"][8], 255)
        assert rows[-1] > level
    front = solid[..., 3] > 0
    out[front] = solid[front]
    return {f"pitcher{tilt}": out} | ({f"pitcher{tilt}-fill": fill} if tilt else {})


def display(px, ready):
    """85 degrees, and a light that turns green when the cup is sealed."""
    ink, light = RAMPS["black"][1], RAMPS["grass" if ready else "red"][5]
    x, y = 25, 51
    for ch, dx, dy in (("8", 0, 0), ("5", 4, 0), ("o", 8, -1)):
        for j, row in enumerate(DIGITS[ch]):
            for i, c in enumerate(row):
                if c == "#":
                    px[y + dy + j, x + dx + i, :3] = ink
    px[y + 1 : y + 5, x + 14 : x + 18, :3] = light
    return px


def images(folder):
    out = {}
    for f in sorted((folder / "tools").glob("*.npz")):
        name = f.stem
        if name.startswith("pitcher"):
            continue
        out[name] = sprite(folder, name)
    out |= glass(folder, "") | glass(folder, "-60")
    for name, ready in (("sealer", False), ("sealer-down", True)):
        out[name] = display(out[name], ready)
    return {k: Image.fromarray(v) for k, v in out.items()}
