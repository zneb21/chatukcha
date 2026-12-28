"""App icons: the sculpted cup on a sunburst. Run tools/art3d/icon.py in Blender first."""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from palette import RGB

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/art3d"))
from pixels import paint

CUP = 64


def sunburst(grid):
    im = Image.new("RGB", (grid, grid))
    for y in range(grid):
        for x in range(grid):
            ray = int((math.atan2(y - grid / 2 - 0.5, x - grid / 2 + 0.5) + math.pi) / (math.pi / 8)) % 2
            im.putpixel((x, y), RGB["mango"][3 + ray])
    return im


def icon(cup, size, scale):
    """Everything is enlarged by whole numbers. What does not fit is cut off."""
    grid = math.ceil(size / scale)
    im = sunburst(grid)
    im.paste(cup, ((grid - CUP) // 2,) * 2, cup)
    return im.resize((grid * scale, grid * scale), Image.NEAREST).crop((0, 0, size, size))


if __name__ == "__main__":
    cup = paint(np.load(ROOT / "notes/3d/icon.npz"))
    # Phones cut the corners off a maskable icon, so its cup is smaller.
    for name, size, scale in (("icon-192", 192, 3), ("icon-512", 512, 8), ("icon-maskable", 512, 5), ("apple-touch-icon", 180, 3)):
        icon(cup, size, scale).save(ROOT / "public" / f"{name}.png", optimize=True)
    # Android draws its icon from two layers and crops them itself, so the cup sits in the safe middle.
    res = ROOT / "android/app/src/main/res/mipmap-xxxhdpi"
    res.mkdir(parents=True, exist_ok=True)
    sunburst(108).resize((432, 432), Image.NEAREST).save(res / "ic_launcher_background.png", optimize=True)
    layer = Image.new("RGBA", (432, 432))
    layer.paste(cup.resize((CUP * 4, CUP * 4), Image.NEAREST), (88, 88))
    layer.save(res / "ic_launcher_foreground.png", optimize=True)
