"""The plain counter used by the device check scene, and the app icons."""
import random
from pathlib import Path
from PIL import Image
from palette import RGB

ROOT = Path(__file__).resolve().parents[2]


def counter():
    random.seed(4)
    im = Image.new("RGB", (704, 448))
    px = im.load()
    for y in range(448):
        for x in range(704):
            lit = ((x + y * 0.8) % 300) < 120 and 40 < x + y * 0.8 < 900
            if y < 230:
                px[x, y] = RGB["wall"][3 if lit else 2]
            elif y < 300:
                px[x, y] = RGB["teal"][2 if lit else 1] if x % 22 else RGB["teal"][0]
            elif y < 304:
                px[x, y] = RGB["wood"][6 if lit else 5]
            else:
                px[x, y] = RGB["wood"][4 if lit else 3]
    for _ in range(1500):
        y = random.randrange(306, 448)
        x, n = random.randrange(704), random.randrange(4, 34)
        step = random.choice([-1, -1, 1])
        for i in range(n):
            if x + i < 704:
                old = px[x + i, y]
                ramp = RGB["wood"]
                if old in ramp:
                    px[x + i, y] = ramp[max(2, min(6, ramp.index(old) + step))]
    im.quantize(64).save(ROOT / "public/assets/counter.png", optimize=True)


if __name__ == "__main__":
    counter()
