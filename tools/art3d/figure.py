"""Turns the sculpted customers into pixels, and gives them faces.

The sculptures have no features. Eyes, brows, mouths and beards are small pixel drawings, placed where that spot of
the head lands on screen, and they only touch bare skin, so fringes, glasses and hats stay in front of them.
"""
import math

import numpy as np
from PIL import Image

import pixels
import pose
from pixels import RAMPS, paint

HEAD, RX, RY, RZ = 115, 33, 31, 36
SMALL = 0.37
FACES = ["neutral", "blink", "talk", "happy", "laugh", "unsure", "sad", "wow", "sip"]
CUPS = {"hold": (-19, -44, 40), "sip": (-14, -50, 82)}

# o dark, w shine, l lid or lash, m inside of the mouth, t tongue, e teeth, . nothing. Drawn for a head 66 pixels wide.
EYES = {
    "open": ["..ooooo..", ".ooooooo.", ".oowwooo.", "ooowwoooo", "ooooooooo", "ooooooooo", "ooooooooo", ".oocccwo.", ".occccco.", "..ooooo.."],
    "shut": [".........", ".........", ".........", ".........", ".........", "o.......o", "oo.....oo", ".ooooooo.", "...ooo..."],
    "smile": [".........", ".........", "...ooo...", ".ooooooo.", "ooo...ooo", "oo.....oo", "o.......o"],
    "wide": ["..ooooo..", ".ooooooo.", "ooowwoooo", "oowwwoooo", "ooowwoooo", "ooooooooo", "ooooooooo", "ooooooooo", "ooocccwoo", ".occccco.", "..ooooo.."],
    "low": [".........", ".........", "ooooooooo", ".oowwooo.", "ooowwoooo", "ooooooooo", "ooooooooo", ".oocccoo.", "..ooooo.."],
}
MOUTHS = {
    "neutral": ["o.......o", ".oo...oo.", "...ooo..."],
    "talk": [".ooooo.", "ommmmmo", "ommttmo", ".ooooo."],
    "happy": ["oo.......oo", ".oo.....oo.", "..ooooooo..", "....ooo...."],
    "laugh": ["ooooooooooo", "oeeeeeeeeeo", ".ommmmmmmo.", ".ommtttmmo.", "..omtttmo..", "...ooooo..."],
    "unsure": [".......oo", "...oooo..", "ooo......"],
    "sad": ["...ooo...", ".oo...oo.", "o.......o"],
    "wow": ["..ooo..", ".ommmo.", "ommmmmo", "ommmmmo", ".omtmo.", "..ooo.."],
    "sip": [".ooo.", "ommmo", ".ooo."],
}
# Smaller and simpler, for the relaxed figures.
SOFT_EYES = {
    "open": [".ooo.", "owooo", "owooo", "ooooo", "ooooo", "ooooo", ".ooo."],
    "shut": ["......", "......", "......", "......", "o....o", ".oooo.", "......"],
    "smile": ["......", "......", "..oo..", ".oooo.", "oo..oo", "o....o", "......"],
    "wide": [".ooo.", "owooo", "owooo", "ooooo", "ooooo", "ooooo", "ooooo", ".ooo."],
    "low": [".....", ".....", "ooooo", "owooo", "ooooo", "ooooo", ".ooo."],
}
SOFT_MOUTHS = {
    "neutral": ["o.....o", ".ooooo."],
    "talk": [".oooo.", "ommmmo", ".otto."],
    "happy": ["o.......o", "oo.....oo", ".ooooooo."],
    "laugh": ["ooooooooo", "oeeeeeeeo", ".ommmmmo.", "..ottto..", "...ooo..."],
}
MOOD_EYES = {"blink": "shut", "happy": "open", "laugh": "smile", "wow": "wide", "sip": "smile", "unsure": "low"}
BROW = {"unsure": (2, -2), "sad": (2, 2), "wow": (3, 3), "laugh": (2, 2), "happy": (1, 1)}
SMALL_EYES = {"open": ["oo", "oo", "oo"], "shut": ["..", "..", "oo"], "smile": ["..", "oo", ".."], "wide": ["oo", "oo", "oo"], "low": ["..", "oo", "oo"]}


def yaw_of(look):
    return 15 if sum(map(ord, look["name"])) % 2 else -15


def surface(x, z):
    """The skin at this height and width, on a head that looks straight at us."""
    c = max(-1, min(1, (z - HEAD) / RZ))
    r = math.sqrt(1 - c * c) ** 0.86 * (1 - 0.13 * max(0, -c) ** 1.4)
    return x, 2 - RY * r * math.sqrt(max(0.02, 1 - (x / (RX * r + 1e-6)) ** 2)), z


class Face:
    """Places drawings on one rendered head."""

    def __init__(self, d, yaw, scale, tilt=0, place=None):
        self.place, self.back = place, None if place is None else np.linalg.inv(place)
        self.left, self.bottom, self.w, self.h = (int(v) for v in d["region"])
        self.pitch, self.yaw, self.scale = float(d["pitch"]), math.radians(yaw), scale
        self.tilt = math.radians(tilt)

    def turned(self, x, y, z):
        if self.place is not None:
            return pose.put(self.place, (x, y, z))
        c, s = math.cos(self.tilt), math.sin(self.tilt)
        y, z = 2 + (y - 2) * c - (z - HEAD + 20) * s, HEAD - 20 + (y - 2) * s + (z - HEAD + 20) * c
        c, s = math.cos(self.yaw), math.sin(self.yaw)
        return x * c - (y - 2) * s, x * s + (y - 2) * c + 2, z

    def at(self, x, y, z):
        x, y, z = (v * self.scale for v in self.turned(x, y, z))
        return x - self.left, self.h - (z * math.cos(self.pitch) + y * math.sin(self.pitch) - self.bottom)

    def local(self, p):
        """Which spot of the forward-looking head each pixel shows."""
        q = p / self.scale
        if self.back is not None:
            r = q @ self.back[:3, :3].T + self.back[:3, 3]
            return r[..., 0], r[..., 1], r[..., 2]
        c, s = math.cos(self.yaw), math.sin(self.yaw)
        x, y, z = q[..., 0] * c + (q[..., 1] - 2) * s, -q[..., 0] * s + (q[..., 1] - 2) * c, q[..., 2] - HEAD + 20
        c, s = math.cos(self.tilt), math.sin(self.tilt)
        return x, y * c + z * s + 2, -y * s + z * c + HEAD - 20


def stamp(a, free, rows, x, y, colours, flip=False, squeeze=0):
    """Draws rows of letters with their middle at x, y. Only where `free`."""
    rows = [r[::-1] if flip else r for r in rows]
    if squeeze:
        cut = len(rows[0]) // 2
        rows = [r[:cut] + r[cut + squeeze :] for r in rows]
    x0, y0 = round(x - len(rows[0]) / 2), round(y - len(rows) / 2)
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            u, v = x0 + i, y0 + j
            if ch in colours and 0 <= v < a.shape[0] and 0 <= u < a.shape[1] and free[v, u]:
                a[v, u, :3] = colours[ch]


def hair_ramp(look):
    ramp = look["hair"][0]
    return RAMPS["black" if ramp == "ink" else "ginger" if ramp in ("cha", "mango") else "steel" if ramp == "stone" else "brown"]


def head(d, look, yaw, scale=1.0, moods=FACES, place=None):
    """The head in every mood."""
    skin = f"skin{max(1, min(5, look['skin']))}"
    ramp = RAMPS[skin]
    big = scale > 0.8
    face = Face(d, yaw, scale, 0 if big else -15, place)
    calm_face = place is not None
    all_eyes, all_mouths = (SOFT_EYES, MOUTHS | SOFT_MOUTHS) if calm_face else (EYES, MOUTHS)
    got = {}

    def post(q):
        x, y, z = face.local(q["p"])
        bare = q["who"] == 1
        if not big:
            names = q["names"]
            bare = np.isin(q["who"], [i + 1 for i, n in enumerate(names) if n == f"{skin}:5.6:"]) & (np.abs(z - HEAD) < 40)
        front = bare & (y < 2)
        # Shade under the hair and cheeks that turn away in one clean step.
        above = np.zeros_like(bare)
        for k in range(1, 5 if big else 2):
            cover = np.roll(q["who"], (k, k // 2), (0, 1))
            above |= (cover != q["who"]) & (cover > 1) & (np.roll(q["level"], (k, k // 2), (0, 1)) > -90)
        hairy = look["style"] != "balding"
        # Faces stay clean: one crescent of shade on the far side, one glow on the near cheek and brow.
        n = q["n"]
        away = n[..., 0] * 0.72 - n[..., 2] * 0.5 - n[..., 1] * 0.1
        calm = 5.7 - 1.25 * (away > (0.7 if calm_face else 0.56)) + 0.9 * ((n[..., 0] < (-0.62 if calm_face else -0.42)) & (n[..., 2] > 0.02))
        calm += -1.2 * (above & (z > HEAD - 2) & hairy) - 0.9 * (z < HEAD - 33.5)
        q["level"][bare] = np.where(front, calm, np.maximum(q["level"], 3.2))[bare]
        if look["style"] == "tousled":
            # Locks on the shaded side stay apart instead of melting into one dark shape.
            for i, (name, bias) in enumerate(zip(d["names"], d["bias"])):
                if str(name).startswith("brown:1.5"):
                    lock = q["who"] == i + 1
                    q["level"][lock] = np.maximum(q["level"][lock], 1.35 + 0.95 * float(bias))
        got.update(bare=bare, x=x, y=y, z=z, light=q["light"], level=q["level"].copy())

    base = np.array(paint(d, post=post))
    bare, X, Z, Y = got["bare"], got["x"], got["z"], got["y"]
    front = bare & (Y < 0)
    hair = hair_ramp(look)
    dark = RAMPS["black"][2] if look["skin"] < 4 else RAMPS["brown"][0]
    iris = RAMPS[look["eyes"][0]][3] if "eyes" in look else RAMPS["brown"][3]
    lip = RAMPS["berry"][3 if look["skin"] > 2 else 2]

    def tint(mask, step):
        base[mask & (np.array(base[..., 3]) > 0), :3] = step

    # Beards lie flat on the skin, in two tones.
    beard = look.get("beard")
    low = Z - HEAD
    tone = lambda m, k=0: np.where(got["light"][m][:, None] > 0.4, hair[min(8, 3 + k)], hair[2 + k])
    stone = 2 if look["hair"][0] == "stone" else 0
    if beard == "full":
        m = front & (low < -15 + 0.011 * X**2) & ~((np.abs(X) < 7.5) & (np.abs(low + 21) < 4))
        base[m, :3] = tone(m, stone)
    if beard in ("moustache", "full", "handlebar"):
        reach = 12 if beard == "handlebar" else 9
        curve = -15.6 - 0.03 * X**2 if beard != "handlebar" else -16 - 0.05 * X**2 + 0.0006 * np.abs(X) ** 3.4
        m = front & (np.abs(X) < reach) & (np.abs(low - curve) < ((1.7 if calm_face else 2.4) if big else 2.2 if calm_face else 3))
        base[m, :3] = tone(m, max(stone, 2 * calm_face))
    if beard == "goatee":
        m = front & (np.abs(X) < 6) & (low < -26)
        base[m, :3] = tone(m, stone)
    # Cheeks.
    for s in (-1, 1):
        cx, _ = s * 20.5, 0
        m = front & (((X - cx) / (5.4 if calm_face else 6.4)) ** 2 + ((low + 15) / (2.7 if calm_face else 3.4)) ** 2 < 1)
        if big:
            warm = RAMPS["pink"][5] if look["skin"] >= 4 else RAMPS["berry"][6] if look["skin"] == 3 else RAMPS["berry"][5] if look["skin"] == 2 else ramp[3] if calm_face else RAMPS["red"][3]
            if look.get("blush") or look.get("lashes") or calm_face:
                tint(m, warm)
            else:
                rgb = ramp[np.clip(np.floor(got["level"] + 0.5), 1, 8).astype(int) - 1]
                base[m, :3] = rgb[m]
    if look.get("age") and big:
        for s in (-1, 1):
            stamp(base, front, ["oo..", "..oo"], *face.at(*surface(s * 14, HEAD - 14.5)), {"o": ramp[3]}, s > 0)
    if big:
        # The nose: one lit pixel cluster, one shaded.
        nx, ny = face.at(*surface(0, HEAD - 12))
        stamp(base, front, [".ll.", "sll.", ".sss"], nx, ny, {"l": ramp[7], "s": ramp[3]}, yaw < 0)

    out = {}
    clean = base.copy()
    for mood in moods:
        a = clean.copy()
        eyes = MOOD_EYES.get(mood, "open")
        lift = BROW.get(mood, (0, 0))
        for i, s in enumerate((-1, 1)):
            x, y = face.at(*surface(s * 13.5, HEAD - 5))
            far = (s > 0) == (yaw > 0)
            if big:
                colours = {"o": dark, "w": RAMPS["white"][8], "c": iris}
                stamp(a, front, all_eyes[eyes], x, y, colours, squeeze=1 if far and not calm_face and eyes != "smile" else 0)
                if look.get("lashes"):
                    stamp(a, front, ["oo.....", "..ooooo"], x + s * 2.4, y - (5 if eyes in ("open", "wide") else 0), {"o": dark}, s > 0)
                bx, by = face.at(*surface(s * 13.5, HEAD + 7))
                thick = [".oooooo", "oooo..."] if calm_face and not look.get("lashes") else ["..ooooooo", "ooooooooo", "ooo......"] if look.get("brows") == "thick" else ["..oooooo.", "ooo.....o"] if look.get("lashes") else ["..ooooooo", "oooo....."]
                if mood == "sad" or (mood == "unsure" and s < 0):
                    thick = [r[::-1] for r in thick]
                stamp(a, front, thick, bx, by - lift[i], {"o": hair[2 + (look["hair"][0] == "stone")]}, s > 0)
            else:
                stamp(a, front, SMALL_EYES[eyes], x, y, {"o": dark})
        x, y = face.at(*surface(0, HEAD - 20))
        if big:
            colours = {"o": lip if look.get("lips") else ramp[2] if look["skin"] > 1 else ramp[1], "m": RAMPS["berry"][1], "t": RAMPS["pink"][3], "e": RAMPS["white"][8]}
            stamp(a, front, all_mouths.get(look.get("mouth", "neutral") if mood in ("neutral", "blink") else mood, all_mouths["neutral"]), x, y, colours, yaw > 0)
        else:
            stamp(a, front, ["oo"] if mood != "talk" else ["oo", "oo"], x, y, {"o": ramp[2]})
        out[mood] = Image.fromarray(a)
    return out


def shadow_under(top, by=(2, 5)):
    """The body takes the shade of whatever is above it."""
    mask = np.array(top)[..., 3] > 0
    shade = np.zeros_like(mask)
    for k in range(1, by[1] + 1):
        shade |= np.roll(mask, (k, round(k * by[0] / by[1])), (0, 1))

    def post(q):
        q["level"] -= np.where(shade & (q["who"] > 0), 1.5, 0)

    return post


def spot(d, x, y, z, yaw):
    return Face(d, yaw, 1.0).at(x, y, z)


def person_images(folder, look):
    """Every part of a customer at the counter, and where a cup goes in the hand."""
    load = lambda part: np.load(folder / f"{look['name']}-{part}.npz")
    yaw = yaw_of(look)
    d = load("head")
    easy = bool(look.get("easy"))
    faces = head(d, look, yaw, place=pose.counter(yaw)[2] if easy else None)
    images = {"head": faces["neutral"]}
    plain = np.array(faces["neutral"])
    for mood, im in faces.items():
        if mood == "neutral":
            continue
        a = np.array(im)
        a[(a == plain).all(-1)] = 0
        images[mood] = Image.fromarray(a)
    images["body"] = paint(load("body"), post=shadow_under(faces["neutral"]))
    for part in ("arm-lean",) * easy + ("arm-rest", "arm-hold", "arm-sip"):
        images[part] = paint(load(part), edge=0.45)
    hands = {k: spot(d, *v, yaw * 0.5) for k, v in CUPS.items()}
    if easy:
        # Everything but the arms ends at the edge of the counter.
        images = {k: im if k.startswith("arm") else im.crop((0, 0, im.width, 216)) for k, im in images.items()}
        images["outline"] = outline([images[k] for k in ("body", "head", "arm-lean", "arm-rest")], open_bottom=216)
    return images, hands


def outline(parts, open_bottom=None):
    """One dark pixel round the whole silhouette, never between its parts. For comparing the two looks."""
    h = max(im.height for im in parts)
    on = np.zeros((h + 2, parts[0].width + 2), bool)
    for im in parts:
        on[1 : im.height + 1, 1:-1] |= np.array(im)[..., 3] > 0
    ring = (np.roll(on, 1, 0) | np.roll(on, -1, 0) | np.roll(on, 1, 1) | np.roll(on, -1, 1)) & ~on
    out = np.zeros((*on.shape, 4), np.uint8)
    out[ring] = (*RAMPS["brown"][0], 255)
    return Image.fromarray(out[1:-1, 1:-1])


def sitting_images(folder, look):
    """Whole small figures for the tables and the window bar."""
    images = {}
    easy = bool(look.get("easy"))
    size = pose.SEATED if easy else SMALL
    for facing, spin in (("r", 52), ("l", -52)):
        d = np.load(folder / f"{look['name']}-sit-{facing}.npz")
        for mood, im in head(d, look, spin * 0.65, size, ("neutral", "blink", "talk"), pose.seat(facing)[2] if easy else None).items():
            images[f"sit-{facing}" + ("" if mood == "neutral" else f"-{mood}")] = im
        d = np.load(folder / f"{look['name']}-sip-{facing}.npz")
        images[f"sip-{facing}"] = head(d, look, spin * 0.65, size, ("sip",), pose.seat(facing)[2] if easy else None)["sip"]
    images["sit-b"] = paint(np.load(folder / f"{look['name']}-sit-b.npz"))
    if easy:
        images |= {f"sit-{f}-outline": outline([images[f"sit-{f}"]]) for f in "rl"}
    return images
