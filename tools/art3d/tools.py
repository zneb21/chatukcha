"""Everything that stands on the workbench, modelled at the same scale and seen from the same height as the shop.

Each tool stands with the middle of its base at 0, 0, 0. Tilted versions turn in space, so they stay the same object.
"""
import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

COS, SIN = math.cos(math.radians(30)), 0.5
SUN = {"morning": (0.62, 0.42, -0.72)}
STEEL, SHINE = "slate:5.7", "slate:7.4"

# kind: ramp, step, shape. The shapes say how the contents of a tub are modelled.
TUBS = {
    "pearls": ("cocoa", 2.2, "balls"), "small": ("wall", 7.4, "beads"), "jelly": ("cocoa", 3.6, "cubes"), "grass": ("black", 2.6, "cubes"), "pudding": ("sun", 5.6, "cubes"),
    "bomb": ("red", 4.6, "balls"), "mochi": ("wall", 7.6, "cubes"), "berries": ("berry", 3.4, "balls"), "banana": ("sun", 6.4, "slices"), "strawberry": ("red", 4.8, "slices"),
    "cheesecake": ("wall", 7.2, "cream"), "oreo": ("steel", 6, "cookie"), "ube": ("grape", 5.4, "cream"), "ichigo": ("pink", 6, "cream"), "hazelnut": ("cocoa", 5.6, "cream"), "brown": ("cocoa", 3.4, "cream"),
    "seasalt": ("white", 7, "cream"), "teacream": ("tea", 6.2, "cream"), "cheesesalt": ("sun", 7, "cream"), "whipped": ("white", 7.6, "cream"), "pistachiocream": ("leaf", 6.6, "cream"),
    "sugar": ("sun", 6.6, "crumbs"), "biscoff": ("tea", 4.6, "crumbs"), "pistachio": ("leaf", 5.4, "crumbs"), "cookiebits": ("black", 2.8, "crumbs"), "kataifi": ("gold", 5.6, "threads"), "shell": ("cocoa", 3, "cream"),
    "lemon": ("sun", 6.6, "slices"), "peach": ("tea", 6, "slices"), "lychee": ("pink", 7, "balls"), "mulberry": ("berry", 2.8, "balls"), "sakura": ("pink", 6.4, "slices"), "yuzu": ("sun", 6, "cream"),
}
CARTONS = {"milk": ("blue", 4.2), "lemonade": ("lemon", 5.2), "cream": ("orange", 5), "coconut": ("teal", 5)}
# Tools at the front of the counter are nearer to us, so they are modelled a little larger than those on the ledge.
SCALE = {"ice": 1.25, "carton": 1.2, "pitcher": 1.2, "torch": 1.25, "sealer": 1.12}


def cube(mat, x, y, z, w, d, h, turn=0.0, lean=0.0, bias=0.0):
    """A box around its own middle, turned on its foot and then leaned."""
    from kit import mesh

    v = []
    for k in (-0.5, 0.5):
        for j in (-0.5, 0.5):
            for i in (-0.5, 0.5):
                a, b, c = i * w, j * d, k * h
                a, c = a * math.cos(lean) + c * math.sin(lean), c * math.cos(lean) - a * math.sin(lean)
                v.append((x + a * math.cos(turn) - b * math.sin(turn), y + a * math.sin(turn) + b * math.cos(turn), z + c))
    return mesh(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat, False, bias)


def round_box(mat, x0, y0, z0, w, d, h, r=4, top=1.0, bias=0.0):
    """An upright box with round corners. `top` widens or narrows it towards the top."""
    from kit import mesh

    ring = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (r - w / 2, d / 2 - r, 90), (r - w / 2, r - d / 2, 180), (w / 2 - r, r - d / 2, 270)):
        ring += [(cx + r * math.cos(math.radians(a + 15 * i)), cy + r * math.sin(math.radians(a + 15 * i))) for i in range(7)]
    n = len(ring)
    cx, cy = x0 + w / 2, y0 + d / 2
    v = [(cx + a, cy + b, z0) for a, b in ring] + [(cx + a * top, cy + b * top, z0 + h) for a, b in ring]
    return mesh(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mat, False, bias)


def frame(mat, x0, y0, z0, w, d, h, wall):
    """Four walls and nothing on top."""
    from kit import box

    box(mat, x0, y0, z0, w, wall, h)
    box(mat, x0, y0 + d - wall, z0, w, wall, h)
    box(mat, x0, y0, z0, wall, d, h)
    box(mat, x0 + w - wall, y0, z0, wall, d, h)


def ice():
    from kit import lathe

    lathe(STEEL, 0, 0, 0, [(19, 0), (21, 2), (25, 30), (26.5, 31), (26.5, 33), (24.5, 33), (23.5, 24), (0.1, 24)])
    lathe("orange:5.4", 0, 0, 12, [(22.6, 0), (23.6, 7)])
    rnd = random.Random(4)
    for ring, count, z in ((16, 9, 28), (8, 5, 32), (0, 1, 36)):
        for i in range(count):
            a = i / count * math.tau + rnd.uniform(-0.2, 0.2)
            s = rnd.uniform(9, 11)
            cube("blue:7.2", ring * math.cos(a), ring * math.sin(a), z + rnd.uniform(-1, 1), s, s, s, rnd.uniform(0, 1.5), rnd.uniform(-0.35, 0.35), rnd.choice((-0.5, 0, 0.4)))


def tub(kind):
    from kit import ball, box, lathe, tube

    ramp, step, shape = TUBS[kind]
    w, d, h = 43, 27, 19
    round_box(STEEL, -w / 2 + 2, -d / 2 + 2, 0, w - 4, d - 4, h, 3, 1.06)
    round_box("slate:4.6", -w / 2 + 1.6, -d / 2 + 1.6, 0, w - 3.2, d - 3.2, 4, 3)
    frame(SHINE, -w / 2, -d / 2, h, w, d, 2, 2.4)
    mat = f"{ramp}:{step}"
    x0, y0, iw, id_ = -w / 2 + 2.4, -d / 2 + 2.4, w - 4.8, d - 4.8
    box(f"{ramp}:{max(0, step - 1.4)}", x0, y0, h - 3, iw, id_, 4)
    rnd = random.Random(sum(map(ord, kind)))
    hill = lambda x, y: h + 1.5 + 5.5 * max(0, 1 - (x / (iw / 2)) ** 2) * max(0, 1 - (y / (id_ / 2)) ** 2)
    if shape in ("balls", "beads"):
        r = 3.1 if shape == "balls" else 1.9
        for j in range(int(id_ / (r * 1.7))):
            for i in range(int(iw / (r * 1.9))):
                x, y = x0 + r + i * r * 1.9 + (j % 2) * r * 0.9, y0 + r + j * r * 1.7
                if x < -x0 - r * 0.6:
                    honey = kind == "pearls" and rnd.random() < 0.28
                    ball("tea:4.6" if honey else mat, x, y, hill(x, y) + rnd.uniform(-0.6, 0.6), r, bias=rnd.choice((-0.4, 0, 0.5)))
    elif shape == "cubes":
        for j in range(4):
            for i in range(6):
                x, y = x0 + 4 + i * 6.2 + rnd.uniform(-1, 1), y0 + 3.4 + j * 5.2 + rnd.uniform(-0.6, 0.6)
                cube(mat, x, y, hill(x, y) + 0.5, 6, 5.4, 5, rnd.uniform(-0.6, 0.6), rnd.uniform(-0.25, 0.25), rnd.choice((-0.5, 0, 0.5)))
    elif shape == "slices":
        for j in range(3):
            for i in range(5):
                x, y = x0 + 4.6 + i * 7.3 + (j % 2) * 2, y0 + 4 + j * 6.6
                z = hill(x, y) - 1 + j * 0.3
                lathe(mat, x, y, z, [(4.6, 0), (4.6, 2)], bias=rnd.choice((-0.4, 0, 0.4)))
                lathe(f"{ramp}:{step + 1.3}", x, y, z + 2, [(3.2, 0), (3.2, 0.3)])
    elif shape in ("crumbs", "threads", "cookie"):
        for _ in range(170 if shape != "threads" else 60):
            x, y = rnd.uniform(x0 + 2, -x0 - 2), rnd.uniform(y0 + 2, -y0 - 2)
            up = rnd.choice((-0.9, 0, 0, 0.9))
            if shape == "threads":
                tube(mat, [(x - 4, y, hill(x, y)), (x, y + 1.6, hill(x, y) + 2.6), (x + 4, y - 1, hill(x, y))], 0.8, bias=up)
            else:
                s = rnd.uniform(2.4, 4)
                dark = shape == "cookie" and rnd.random() < 0.3
                cube("black:2" if dark else mat, x, y, hill(x, y), s, s, s, rnd.uniform(0, 1.5), rnd.uniform(-0.5, 0.5), up)
    else:
        # Cream, left in soft folds by the spatula.
        for j in range(4):
            y = y0 + 3 + j * 5.4
            tube(mat, [(x0 + 2 + t * (iw - 4) / 12, y + 1.2 * math.sin(t * 0.9 + j), hill(x0 + 2 + t * (iw - 4) / 12, y) - 2 + 0.8 * math.sin(t * 0.8 + j * 2)) for t in range(13)], 3.8, bias=(0.3, -0.3)[j % 2])


def carton(kind):
    from kit import ball, box, disc, leaf, mesh, tube

    ramp, step = CARTONS[kind]
    w, d, h = 29, 22, 40
    x, y = -w / 2, -d / 2
    box("wall:7.4", x, y, 0, w, d, h)
    box(f"{ramp}:{step}", x - 0.3, y - 0.3, 0, w + 0.6, d + 0.6, 21)
    box(f"{ramp}:{step - 1}", x - 0.4, y - 0.4, h - 9, w + 0.8, d + 0.8, 4)
    top = h + 13
    v = [(x, y, h), (x + w, y, h), (x + w, y + d, h), (x, y + d, h), (x, 0, top), (x + w, 0, top)]
    mesh(v, [(0, 1, 5, 4), (2, 3, 4, 5)], f"{ramp}:{step}")
    mesh(v, [(0, 4, 3), (1, 2, 5)], f"{ramp}:{step - 1}")
    box("wall:7.8", x, -1.2, top - 1, w, 2.4, 6)
    f = y - 0.6
    if kind == "milk":
        mesh([(7 * math.sin(a) * (0.55 + 0.45 * math.cos(a / 2) ** 0 if a else 0), f, 10 - 7 * math.cos(a)) for a in [i * math.tau / 24 for i in range(24)]], [tuple(range(24))], "white:8")
        mesh([(-5.4, f - 0.1, 13), (5.4, f - 0.1, 13), (0, f - 0.1, 22)], [(0, 1, 2)], "white:8")
    elif kind == "lemonade":
        disc("lemon:7.6", 0, f, 11, 8.4, 0.3)
        disc("lemon:6", 0, f - 0.2, 11, 6.8, 0.2)
        for i in range(6):
            a = i * math.tau / 6
            tube("lemon:8", [(0, f - 0.3, 11), (6.6 * math.cos(a), f - 0.3, 11 + 6.6 * math.sin(a))], 0.6)
        mesh([(4, f - 0.5, 18), (8, f - 0.5, 22), (13, f - 0.5, 23), (10, f - 0.5, 18)], [(0, 1, 2, 3)], "grass:4.4")
    else:
        for k in range(3):
            tube("wall:7.6", [(-10 + t * 2, f, 5 + k * 5 + 1.6 * math.sin(t * 0.75)) for t in range(11)], 1)


PITCHER = dict(low=18, high=21, tall=54)


def pitcher(part):
    """The shell gives the outline of the glass. The fittings are the parts that are solid enough to see."""
    from kit import box, lathe, mesh, tube

    low, high, tall = PITCHER.values()
    if part == "shell":
        lathe("white:7", 0, 0, 0, [(low, 0), (high, tall)])
        mesh([(-high + 2, -7, tall), (-high + 2, 7, tall), (-high - 9, 0, tall + 1), (-high + 1, 0, tall - 13)], [(0, 2, 1), (0, 3, 2), (1, 2, 3)], "white:7")
        return
    ring = [(high * math.cos(math.radians(a)), high * math.sin(math.radians(a)), tall) for a in range(200, 521, 8)]
    tube("blue:8", [(-high - 9, 0, tall + 1), *ring, (-high - 9, 0, tall + 1)], 1.1)
    tube("blue:7", [((low - 0.5) * math.cos(a * math.tau / 40), (low - 0.5) * math.sin(a * math.tau / 40), 1) for a in range(40)], 1, True)
    tube("blue:7", [(high - 1, 0, tall - 7), (high + 9, 0, tall - 6), (high + 13, 0, tall - 13), (high + 11, 0, tall - 32), (high + 6, 0, tall - 40), (low + 1, 0, tall - 42)], 2.6)
    for z in (16, 27, 38):
        r = low + (high - low) * z / tall
        tube("white:8", [((r + 0.3) * math.cos(math.radians(a)), (r + 0.3) * math.sin(math.radians(a)), z) for a in (-62, -52, -42)], 0.7)


def torch():
    from kit import disc, lathe, tube

    lathe("red:4.8", 0, 0, 0, [(9, 0), (10, 1), (10, 30), (8, 34), (5, 36)])
    lathe("sun:5.6", 0, 0, 11, [(10.3, 0), (10.3, 11)])
    disc("red:5", 0, -10.7, 16, 3.6, 0.3)
    lathe("black:2.6", 0, 0, 35, [(6, 0), (7, 2), (7, 10), (5, 12)])
    tube("black:3.4", [(3, 0, 38), (11, 0, 36), (12, 0, 28)], 2)
    tube(SHINE, [(-4, 0, 44), (-14, 0, 45), (-23, 0, 42)], 2.6)
    tube("gold:5.6", [(-22, 0, 42.4), (-29, 0, 40)], 3.6)


def sealer(down):
    from kit import ball, box, lathe, tube

    body, dark = "teal:5", "teal:3.8"
    round_box(dark, -42, -21, 0, 84, 42, 7, 9)
    round_box(body, -40, -19, 7, 80, 38, 2, 8)
    lathe(SHINE, -15, 0, 9, [(18, 0), (18, 2.4), (15, 2.6)])
    round_box(body, 14, -11, 9, 24, 26, 62, 5)
    round_box(body, -36, -17, 66, 76, 34, 22, 8)
    round_box("teal:6.2", -33, -14, 88, 70, 28, 2.4, 7)
    box("wall:7.8", -29, -17.8, 71, 30, 1, 13)
    drop = 17 if down else 0
    lathe("slate:4", -15, 0, 60 - drop, [(5, 0), (5, 8 + drop)])
    lathe(STEEL, -15, 0, 54 - drop, [(17, 0), (18, 2), (18, 6), (12, 7)])
    end = (58, -4, 58) if down else (58, -4, 104)
    tube(SHINE, [(38, -4, 78), end], 2.4)
    ball("orange:5.6", *end, 6)


def tools():
    """name: (model, canvas width, canvas height, foot from the left, foot from the bottom, tilt)."""
    out = {"ice": (ice, 64, 72, 32, 18, 0)}
    for k in TUBS:
        out[f"tub-{k}"] = (lambda k=k: tub(k), 48, 44, 24, 9, 0)
    for k in CARTONS:
        for t in (0, 60):
            out[f"carton-{k}" + ("-60" if t else "")] = (lambda k=k: carton(k), *((46, 70, 23, 11) if not t else (92, 84, 46, 42)), t)
    for t in (0, 60):
        for part in ("shell", "fittings"):
            out[f"pitcher{'-60' if t else ''}-{part}"] = (lambda p=part: pitcher(p), *((72, 74, 33, 13) if not t else (112, 108, 56, 54)), t)
    out["torch"] = (torch, 52, 56, 34, 8, 0)
    out["torch-25"] = (torch, 76, 76, 46, 38, 25)
    out["sealer"] = (lambda: sealer(False), 114, 120, 46, 14, 0)
    out["sealer-down"] = (lambda: sealer(True), 114, 120, 46, 14, 0)
    grown = lambda name, model, *size, tilt: (model, *(math.ceil(v * SCALE.get(name.split("-")[0], 1)) for v in size), tilt)
    return {name: grown(name, *spec[:-1], tilt=spec[-1]) for name, spec in out.items()}


# The middle that a held tool turns about, and where its liquid leaves it, both in the tool's own upright space.
MIDDLE = {"carton": (0, 0, 26), "pitcher": (0, 0, 28), "torch": (0, 0, 22)}
TIPS = {"carton": (-14.5, 0, 56), "pitcher": (-30, 0, 55), "torch": (-30, 0, 40)}


def points():
    """Feet and pouring points in canvas pixels, for the game."""
    out = {}
    for name, (_, w, h, fx, fy, tilt) in tools().items():
        if name.endswith("-fittings"):
            continue
        name = name.replace("-shell", "")
        kind = name.split("-")[0]
        p = {"w": w, "h": h, "foot": [fx, h - fy]}
        if kind in TIPS and tilt:
            (x, _, z), (_, _, mz), a, s = TIPS[kind], MIDDLE[kind], math.radians(tilt), SCALE[kind]
            x, z = x * s, (z - mz) * s
            p["tip"] = [round(fx + x * math.cos(a) - z * math.sin(a)), round(h - fy - (z * math.cos(a) + x * math.sin(a)) * COS)]
        out[name] = p
    s, foot = SCALE["sealer"], out["sealer"]["foot"]
    out["sealer"]["plate"] = [round(foot[0] - 15 * s), round(foot[1] - 11.6 * COS * s)]
    return out


def main():
    import bpy
    import kit
    from kit import capture, reset
    from mathutils import Matrix, Vector

    out = Path(sys.argv[-1]) / "tools"
    out.mkdir(parents=True, exist_ok=True)
    part, parts = (int(v) for v in os.environ.get("PART", "0/1").split("/"))
    only = os.environ.get("ONLY", "").split()
    for i, (name, (model, w, h, fx, fy, tilt)) in enumerate(tools().items()):
        if i % parts != part or only and not any(name.startswith(o) for o in only):
            continue
        reset()
        model()
        kind = name.split("-")[0]
        turn = Matrix.Scale(SCALE.get(kind, 1), 4)
        if tilt:
            turn = turn @ Matrix.Rotation(math.radians(-tilt), 4, "Y") @ Matrix.Translation(-Vector(MIDDLE[kind]))
        elif kind == "carton":
            turn = turn @ Matrix.Rotation(math.radians(-24), 4, "Z")
        for ob in bpy.data.objects:
            if ob.type == "MESH":
                ob.matrix_world = turn @ ob.matrix_world
        capture(out / name, (-fx, -fy, w, h), SUN)
        print("tool", name)


if __name__ == "__main__":
    main()
