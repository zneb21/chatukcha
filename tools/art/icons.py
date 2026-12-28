"""App icons: the shop's cup on a mango sunburst, scaled up by whole numbers only."""
from pathlib import Path
from PIL import Image
from palette import RGB

OUT = Path(__file__).resolve().parents[2] / "public"
CUP = [
    "......................",
    "..WWWWWWWWWWWWWWWWWW..",
    ".WwwwwwwwwwwwwwwwwwwW.",
    "...gLLLLLLLLLLLLLLg...",
    "...gLLwLLLwwLLLLLlg...",
    "...gwLLLLLLwLLLwLlg...",
    "...gwOLwwOLLLLwOOog...",
    "....wOOLwOOwLOwOog....",
    "....wOOOwwOOwwwOog....",
    "....wOOIIIIIIOOoog....",
    "....wOIOIOOIOIOoog....",
    "....wOIIIIIIIIOoog....",
    ".....OIOIIIIOIOog.....",
    ".....OOIOOOOIOoog.....",
    ".....OOOIIIIOOoog.....",
    ".....OOOOOOOOooog.....",
    "......ObObbOObog......",
    "......bbbbmbbbbg......",
    "......bmbbbbbmbg......",
    ".......gggggggg.......",
]


def icon(size, pad=0, cup=True):
    grid = 32
    im = Image.new("RGB", (grid, grid), RGB["mango"][3])
    for y in range(grid):
        for x in range(grid):
            import math

            a = math.atan2(y - 17.5, x - 15.5)
            if int((a + math.pi) / (math.pi / 8)) % 2:
                im.putpixel((x, y), RGB["mango"][4])
    key = {"W": ("white", 3), "w": ("white", 2), "g": ("ink", 1), "L": ("cha", 4), "l": ("cha", 3), "O": ("cha", 2), "o": ("cha", 1), "I": ("ink", 1), "b": ("cocoa", 0), "m": ("mango", 2)}
    for j, row in enumerate(CUP if cup else []):
        for i, c in enumerate(row):
            if c in key:
                ramp, step = key[c]
                im.putpixel((5 + i, 6 + j), RGB[ramp][step])
    k = (size - pad * 2) // grid
    big = im.resize((grid * k, grid * k), Image.NEAREST)
    out = Image.new("RGB", (size, size), RGB["mango"][3])
    out.paste(big, ((size - grid * k) // 2,) * 2)
    return out


for name, size, pad in (("icon-192", 192, 0), ("icon-512", 512, 0), ("icon-maskable", 512, 64), ("apple-touch-icon", 180, 0)):
    icon(size, pad).save(OUT / f"{name}.png", optimize=True)


def layers():
    """Android draws its icon from two layers and crops them itself, so the cup sits in the safe middle."""
    from PIL import ImageDraw

    res = OUT.parent / "android/app/src/main/res/mipmap-xxxhdpi"
    res.mkdir(parents=True, exist_ok=True)
    full = icon(512)
    burst = icon(512, cup=False)
    burst.resize((432, 432), Image.NEAREST).save(res / "ic_launcher_background.png", optimize=True)
    front = Image.new("RGBA", (432, 432))
    for y in range(32):
        for x in range(32):
            at = (x * 16 + 8, y * 16 + 8)
            if full.getpixel(at) != burst.getpixel(at):
                ImageDraw.Draw(front).rectangle((56 + x * 10, 56 + y * 10, 65 + x * 10, 65 + y * 10), fill=full.getpixel(at))
    front.save(res / "ic_launcher_foreground.png", optimize=True)


layers()
