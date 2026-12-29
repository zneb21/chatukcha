"""Builds the bitmap fonts from Baloo 2 (OFL), and the letters of the logo from Jersey 10 (OFL)."""
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/assets"

BIG_PESO = [
    "..######..",
    "..##...##.",
    "##########",
    "..##...##.",
    "##########",
    "..##...##.",
    "..######..",
    "..##......",
    "..##......",
    "..##......",
]


def save(name, glyphs, line, base, space):
    """glyphs: {char: (rows, top offset, advance)}. Writes a white sheet and the BMFont description Phaser reads."""
    width, x, y, row = 256, 1, 1, 0
    placed = {}
    for ch, (rows, top, adv) in glyphs.items():
        w, h = len(rows[0]), len(rows)
        if x + w + 1 > width:
            x, y, row = 1, y + row + 1, 0
        placed[ch] = (x, y, w, h, top, adv)
        x, row = x + w + 1, max(row, h)
    height = y + row + 1
    im = Image.new("RGBA", (width, height))
    for ch, (rows, _, _) in glyphs.items():
        gx, gy, *_ = placed[ch]
        for j, r in enumerate(rows):
            assert len(r) == len(rows[0]), (name, ch, rows)
            for i, c in enumerate(r):
                if c == "#":
                    im.putpixel((gx + i, gy + j), (255, 255, 255, 255))
    im.save(OUT / f"{name}.png", optimize=True)
    chars = "".join(
        f'<char id="{ord(c)}" x="{x}" y="{y}" width="{w}" height="{h}" xoffset="0" yoffset="{t}" xadvance="{a}"/>'
        for c, (x, y, w, h, t, a) in placed.items()
    )
    chars += f'<char id="32" x="0" y="0" width="0" height="0" xoffset="0" yoffset="0" xadvance="{space}"/>'
    (OUT / f"{name}.xml").write_text(
        f'<font><info face="{name}" size="{line}"/><common lineHeight="{line}" base="{base}" scaleW="{width}" scaleH="{height}"/>'
        f"<chars>{chars}</chars></font>",
        encoding="utf-8",
    )


@lru_cache
def big_rows():
    """Every large letter as {char: (rows, top offset, advance)}."""
    font = ImageFont.truetype(str(ROOT / "art/fonts/Jersey10.ttf"), 20)
    glyphs = {}
    for ch in [chr(c) for c in range(33, 127)] + list("ñéÑ×…"):
        im = Image.new("1", (32, 32))
        d = ImageDraw.Draw(im)
        d.fontmode = "1"
        d.text((4, 2), ch, 1, font=font)
        box = im.getbbox()
        if not box:
            continue
        rows = ["".join("#" if im.getpixel((x, y)) else "." for x in range(box[0], box[2])) for y in range(box[1], box[3])]
        glyphs[ch] = (rows, box[1] - 6, len(rows[0]) + 1)
    height = len(glyphs["E"][0])
    glyphs["₱"] = ((BIG_PESO + BIG_PESO[-1:] * 4)[:height], glyphs["E"][1], 11)
    return glyphs


def letters(size, weight, cut):
    """Baloo 2 as whole pixels, one letter at a time so that equal strokes get equal widths. {char: (rows, top, advance)}, with the top counted from the capital letters."""
    font = ImageFont.truetype(str(ROOT / "art/fonts/Baloo2.ttf"), size)
    font.set_variation_by_axes([weight])

    def draw(ch):
        im = Image.new("L", (size * 3, size * 3))
        ImageDraw.Draw(im).text((size, 4), ch, 255, font=font)
        return im.point(lambda v: 255 * (v > cut))

    line = draw("E").getbbox()[1]
    glyphs = {}
    for ch in [chr(c) for c in range(33, 127)] + list("ñéÑ×…₱"):
        im = draw(ch)
        x0, y0, x1, y1 = im.getbbox()
        rows = [["#" if im.getpixel((x, y)) else "." for x in range(x0, x1)] for y in range(y0, y1)]
        if ch in "ij":
            # The dot stands clear of its stem.
            gap = draw("x").getbbox()[1] - y0 - 1
            rows[gap] = ["."] * len(rows[gap])
        glyphs[ch] = (["".join(r) for r in rows], y0 - line, x1 - x0 + 1)
    return glyphs


def write(name, size, weight, cut, top, line, space):
    """`top` is the row where capital letters begin."""
    glyphs = letters(size, weight, cut)
    save(name, {c: (rows, top + y, adv) for c, (rows, y, adv) in glyphs.items()}, line, top + len(glyphs["E"][0]), space)
    return len(glyphs["E"][0])


def typed():
    """The same letters for the boxes people type their names in."""
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    font = instantiateVariableFont(TTFont(ROOT / "art/fonts/Baloo2.ttf"), {"wght": 700})
    options = subset.Options(flavor="woff", layout_features=["kern"])
    cut = subset.Subsetter(options)
    cut.populate(unicodes=[*range(32, 127), *range(0xC0, 0x180), 0x20B1])
    cut.subset(font)
    subset.save_font(font, str(ROOT / "src/assets/type.woff"), options)


if __name__ == "__main__":
    typed()
    print(write("small", 13, 700, 112, 0, 12, 4), write("big", 17, 700, 118, 2, 17, 5), write("huge", 24, 800, 118, 2, 24, 7))
