"""Turns the shop's renders into the layers the game stacks: rooms, furniture and shadows, for each time of day."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixels import RAMPS, paint, place

SHEET = (704, 448)
COUNTER = 350
TIMES = ("morning", "noon", "evening", "rain")
LAMPS = [(-176, 200, 262), (0, 214, 256), (196, 200, 262)]
SLOTS = {
    "mural": ["sunset", "tea", "shapes"], "neon": ["sunshine", "sip", "later"], "sign": ["mango", "teal", "pink"], "shelf": ["jars", "plants", "treasures"], "planter": ["moss", "fern", "flower"], "window": ["herbs", "cactus", "snake"],
    "tree": ["olive", "blossom", "maple"], "rug": ["sun", "teal", "pink"], "bench": ["cream", "rattan", "velvet"], "cat": ["orange", "grey", "cream"],
    "tables": ["marble", "wood", "teal"], "chairs": ["orange", "bentwood", "green"], "stools": ["green", "mango", "wood"], "lamps": ["dome", "stripe", "woven"], "ware": ["shop"], "till": ["classic"], "cups": ["party", "teal", "mango"],
}
NEON = {"sunshine": ("HELLO,", "SUNSHINE", "sun", "sun"), "sip": ("SIP SIP", "HOORAY", "pink", "pink"), "later": ("TEA YOU", "LATER", "grass", "grass")}
SHADOW = (46, 31, 47, 84)


def lettering(sheet, style, time):
    """Neon tubes, drawn pixel by pixel on top of the board."""
    sys.path.insert(0, str(Path(__file__).parents[1] / "art"))
    import logo

    a, b, ra, rb = NEON[style]
    px = np.array(sheet)
    for text, ramp, x, y in ((a, ra, 431, 104), (b, rb, 431, 124)):
        parts = [logo.word(w) for w in text.split()]
        gap = np.zeros((parts[0].shape[0], 5), bool)
        glyphs = np.hstack([p for part in parts for p in (part.astype(bool), gap)][:-1])
        h, w = glyphs.shape
        x = 474 - w // 2
        grown = np.pad(glyphs, 3)
        halo = np.zeros_like(grown)
        for dy in range(-1, 2):
            for dx in range(-1, 2):
                if abs(dx) + abs(dy) < 4:
                    halo |= np.roll(grown, (dy, dx), (0, 1))
        area = px[y - 3 : y + h + 3, x - 3 : x + w + 3]
        area[halo] = 255
        area[halo, :3] = RAMPS["orange"][5] if ramp == "sun" else RAMPS[ramp][4]
        area[np.roll(grown, 1, 0), :3] = RAMPS[ramp][3]
        area[grown, :3] = RAMPS[ramp][8]
    return Image.fromarray(px)


def layer(folder, name, style, time):
    key = f"{name}-{style}"
    if name == "neon":
        return None, lettering(Image.new("RGBA", SHEET), style, time)
    d = np.load(folder / f"{key}.npz")
    piece = place(paint(d, time, lamps=LAMPS), d["region"], SHEET)
    shadow = None
    if time in ("morning", "noon"):
        px = np.zeros((SHEET[1], SHEET[0], 4), np.uint8)
        px[np.load(folder / f"{key}-shadow.npz")[time]] = SHADOW
        px[np.array(piece)[..., 3] > 0] = 0
        shadow = Image.fromarray(px)
    return shadow, piece


def room(folder, time):
    d = np.load(folder / f"room-{'morning' if time == 'noon' else time}.npz")
    return paint(d, time, lamps=LAMPS)


def shop(folder, time, pieces):
    out = room(folder, time)
    for name, style in pieces.items():
        for im in layer(folder, name, style, time):
            if im:
                out.alpha_composite(im)
    return out


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    for t in sys.argv[2:] or TIMES:
        shop(folder, t, {k: v[0] for k, v in SLOTS.items() if k == "neon" or (folder / f"{k}-{v[0]}.npz").exists()}).save(f"notes/shop-{t}.png")
        room(folder, t).save(f"notes/bare-{t}.png")
