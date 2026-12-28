"""Turns the modelled tools into sprites: glass gets its tint and edge, and the sealer gets its display."""
import numpy as np
from PIL import Image
from pixels import RAMPS, paint

GLASS = (232, 244, 248, 84)
DIGITS = {"8": ["###", "#.#", "#.#", "###", "#.#", "#.#", "###"], "5": ["###", "#..", "###", "..#", "..#", "#.#", "###"], "o": ["##", "##"]}


def sprite(folder, name):
    return np.array(paint(np.load(folder / f"tools/{name}.npz"), "morning", edge=0.6))


def glass(folder, tilt, kind="pitcher"):
    """An outline and a breath of blue where the shell is, then the parts of it that are solid enough to see."""
    shell, solid = sprite(folder, f"{kind}{tilt}-shell"), sprite(folder, f"{kind}{tilt}-fittings")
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
    return {f"{kind}{tilt}": out} | ({f"pitcher{tilt}-fill": fill} if tilt else {})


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


# A small picture on each syrup, so nobody has to read a label. Letters are colours: see INKS.
INKS = {"r": ("red", 4), "R": ("red", 5), "p": ("pink", 4), "P": ("pink", 6), "y": ("orange", 6), "Y": ("lemon", 5), "g": ("grass", 4), "G": ("leaf", 6), "c": ("cocoa", 3), "C": ("cocoa", 5), "b": ("blue", 3), "B": ("blue", 5), "m": ("berry", 3), "M": ("berry", 4), "o": ("tea", 5), "O": ("tea", 6), "k": ("black", 2), "w": ("slate", 7), "s": ("slate", 5)}
FRUIT = ["....g....", "...gg....", "..12221..", ".1222221.", ".1222221.", ".1122221.", "..11111.."]
NUT = [".........", "..122....", ".12221...", ".1222122.", "..1112221", "....12221", ".....111."]
FLOWER = ["...22....", "..2222...", "22.22.22.", "222yy222.", ".22yy22..", "..2222...", ".22..22.."]
DOTS = ["..g...g..", ".12...12.", ".11.g.11.", "...12....", "...11..12", ".12....11", ".11......"]
PICTURES = {
    "pink": (FLOWER, "pp"), "sakura": (FLOWER, "PP"), "cocoa": (NUT, "cC"), "hazelnut": (NUT, "Co"), "pistachio": (NUT, "gG"), "yuzu": (FRUIT, "yY"), "peach": (FRUIT, "oO"), "lychee": (DOTS, "pP"),
    "blueberry": (DOTS, "bB"), "mulberry": (DOTS, "mM"), "strawberry": (["..g.g.g..", "...ggg...", ".rRRRRR..", ".rRYRRR..", "..rRRYR..", "...rRR...", "....r...."], ""),
    "banana": ([".c.......", ".yY......", ".yYY.....", "..yYY....", "..yyYYYc.", "....yyy..", "........."], ""), "matcha": (["....G....", "...GGg...", "G..GGg..g", "GG.GGg.gg", ".GGGGggg.", "...Ggg...", "....g...."], ""),
    "rabbit": (["..ss.ss..", "..sw.ws..", "..ss.ss..", ".swwwwws.", ".swkwkws.", ".swwpwws.", "..sssss.."], ""), "okinawa": (["...CCC...", "..CoooC..", ".CoooooC.", ".cCCCCCc.", ".ccCCccc.", ".cccccc..", "........."], ""),
}


def picture(px, kind):
    rows, inks = PICTURES[kind]
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != ".":
                ramp, step = INKS[inks[int(ch) - 1] if ch in "12" else ch]
                px[39 + j, 12 + i, :3] = RAMPS[ramp][step]
    return px


def images(folder):
    out = {}
    for f in sorted((folder / "tools").glob("*.npz")):
        name = f.stem
        if name.startswith(("pitcher", "blender")):
            continue
        out[name] = sprite(folder, name)
    out |= glass(folder, "") | glass(folder, "-60") | glass(folder, "", "blender")
    # On the shelf nothing is poured into the blender, so its glass gets the tint here.
    idle, shell = out["blender"].copy(), sprite(folder, "blender-shell")
    idle[(shell[..., 3] > 0) & (idle[..., 3] == 0)] = GLASS
    out["blender-idle"] = idle
    for kind in PICTURES:
        out[f"bottle-{kind}"] = picture(out[f"bottle-{kind}"], kind)
    for name, ready in (("sealer", False), ("sealer-down", True)):
        out[name] = display(out[name], ready)
    return {k: Image.fromarray(v) for k, v in out.items()}
