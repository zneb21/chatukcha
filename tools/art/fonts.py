"""Builds the two bitmap fonts. "small" is drawn here by hand; "big" is Jersey 10 (OFL) plus our own peso sign."""
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets"

# Seven rows from the cap line to the baseline; two more rows are used by letters that hang below.
SMALL = """
A .###. #...# #...# ##### #...# #...# #...#
B ####. #...# #...# ####. #...# #...# ####.
C .###. #...# #.... #.... #.... #...# .###.
D ####. #...# #...# #...# #...# #...# ####.
E #### #... #... ###. #... #... ####
F #### #... #... ###. #... #... #...
G .###. #...# #.... #.### #...# #...# .####
H #...# #...# #...# ##### #...# #...# #...#
I ### .#. .#. .#. .#. .#. ###
J ..## ...# ...# ...# #..# #..# .##.
K #..# #..# #.#. ##.. #.#. #..# #..#
L #... #... #... #... #... #... ####
M #...# ##.## #.#.# #.#.# #...# #...# #...#
N #...# ##..# ##..# #.#.# #..## #..## #...#
O .###. #...# #...# #...# #...# #...# .###.
P ####. #...# #...# ####. #.... #.... #....
Q .###. #...# #...# #...# #.#.# #..#. .##.#
R ####. #...# #...# ####. #.#.. #..#. #...#
S .#### #.... #.... .###. ....# ....# ####.
T ##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..
U #...# #...# #...# #...# #...# #...# .###.
V #...# #...# #...# #...# #...# .#.#. ..#..
W #...# #...# #...# #.#.# #.#.# ##.## #...#
X #...# #...# .#.#. ..#.. .#.#. #...# #...#
Y #...# #...# .#.#. ..#.. ..#.. ..#.. ..#..
Z ##### ....# ...#. ..#.. .#... #.... #####
a .... .... .##. ...# .### #..# .###
b #... #... ###. #..# #..# #..# ###.
c ... ... .## #.. #.. #.. .##
d ...# ...# .### #..# #..# #..# .###
e .... .... .##. #..# #### #... .###
f .## #.. ### #.. #.. #.. #..
g .... .... .### #..# #..# #..# .### ...# .##.
h #... #... ###. #..# #..# #..# #..#
i # . # # # # #
j .# .. .# .# .# .# .# .# #.
k #... #... #..# #.#. ##.. #.#. #..#
l #. #. #. #. #. #. .#
m ..... ..... ####. #.#.# #.#.# #.#.# #.#.#
n .... .... ###. #..# #..# #..# #..#
o .... .... .##. #..# #..# #..# .##.
p .... .... ###. #..# #..# #..# ###. #... #...
q .... .... .### #..# #..# #..# .### ...# ...#
r ... ... #.# ##. #.. #.. #..
s .... .... .### #... .##. ...# ###.
t #.. #.. ### #.. #.. #.. .##
u .... .... #..# #..# #..# #..# .###
v ..... ..... #...# #...# #...# .#.#. ..#..
w ..... ..... #...# #.#.# #.#.# #.#.# .#.#.
x .... .... #..# #..# .##. #..# #..#
y .... .... #..# #..# #..# #..# .### ...# .##.
z .... .... #### ...# .##. #... ####
0 .##. #..# #..# #..# #..# #..# .##.
1 .# ## .# .# .# .# .#
2 .##. #..# ...# ..#. .#.. #... ####
3 ###. ...# ...# .##. ...# ...# ###.
4 ..#. .##. .##. #.#. #### ..#. ..#.
5 #### #... ###. ...# ...# #..# .##.
6 .##. #... #... ###. #..# #..# .##.
7 #### ...# ...# ..#. ..#. .#.. .#..
8 .##. #..# #..# .##. #..# #..# .##.
9 .##. #..# #..# .### ...# ...# .##.
. . . . . . . #
, .. .. .. .. .. .. .# .# #.
! # # # # # . #
? .##. #..# ...# ..#. .#.. .... .#..
: . . # . . . #
; .. .. .# .. .. .. .# .# #.
' # # . . . . .
" #.# #.# ... ... ... ... ...
- ... ... ... ### ... ... ...
+ ..... ..... ..#.. ..#.. ##### ..#.. ..#..
/ ..# ..# .#. .#. .#. #.. #..
( .# #. #. #. #. #. .#
) #. .# .# .# .# .# #.
% #...# #..#. ...#. ..#.. .#... .#..# #...#
& .##.. #..#. #.#.. .#... #.#.# #..#. .##.#
* ... #.# .#. #.# ... ... ...
= .... .... #### .... #### .... ....
_ .... .... .... .... .... .... ####
< ..# .#. .#. #.. .#. .#. ..#
> #.. .#. .#. ..# .#. .#. #..
ñ .#.# #.#. ###. #..# #..# #..# #..#
é ..#. .#.. .##. #..# #### #... .###
₱ .####. .#...# ###### .#...# ###### .#.... .#....
× ... ... ... #.# .#. #.# ...
… ..... ..... ..... ..... ..... ..... #.#.#
• .. .. .. ## ## .. ..
""".strip().splitlines()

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


def small():
    glyphs = {}
    for text in SMALL:
        ch, *rows = text.split(" ")
        glyphs[ch] = (rows, 1, len(rows[0]) + 1)
    save("small", glyphs, 11, 8, 3)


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


def big():
    glyphs = big_rows()
    save("big", glyphs, 16, glyphs["E"][1] + len(glyphs["E"][0]), 5)


if __name__ == "__main__":
    small()
    big()
