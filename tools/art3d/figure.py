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
FACES = ["neutral", "blink", "talk", "happy", "laugh", "unsure", "sad", "wow", "sip"]
CUPS = {"hold": (-19, -44, 40), "sip": (-14, -50, 82)}

# o dark, w shine, m inside of the mouth, t tongue, e teeth, . nothing.
EYES = {
    "open": [".ooo.", "owooo", "owooo", "ooooo", "ooooo", "ooooo", ".ooo."],
    "shut": ["......", "......", "......", "......", "o....o", ".oooo.", "......"],
    "smile": ["......", "......", "..oo..", ".oooo.", "oo..oo", "o....o", "......"],
    "wide": [".ooo.", "owooo", "owooo", "ooooo", "ooooo", "ooooo", "ooooo", ".ooo."],
    "low": [".....", ".....", "ooooo", "owooo", "ooooo", "ooooo", ".ooo."],
}
MOUTHS = {
    "neutral": ["o.....o", ".ooooo."],
    "talk": [".oooo.", "ommmmo", ".otto."],
    "happy": ["o.......o", "oo.....oo", ".ooooooo."],
    "laugh": ["ooooooooo", "oeeeeeeeo", ".ommmmmo.", "..ottto..", "...ooo..."],
    "unsure": [".......oo", "...oooo..", "ooo......"],
    "sad": ["...ooo...", ".oo...oo.", "o.......o"],
    "wow": ["..ooo..", ".ommmo.", "ommmmmo", "ommmmmo", ".omtmo.", "..ooo.."],
    "sip": [".ooo.", "ommmo", ".ooo."],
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
    """Places drawings on one rendered head. `place` says how the head was moved from its upright, forward-looking pose."""

    def __init__(self, d, place, scale=1.0):
        self.place, self.back, self.scale = place, np.linalg.inv(place), scale
        self.left, self.bottom, self.w, self.h = (int(v) for v in d["region"])
        self.pitch = float(d["pitch"])

    def at(self, x, y, z):
        x, y, z = (v * self.scale for v in pose.put(self.place, (x, y, z)))
        return x - self.left, self.h - (z * math.cos(self.pitch) + y * math.sin(self.pitch) - self.bottom)

    def local(self, p):
        """Which spot of the forward-looking head each pixel shows."""
        r = p / self.scale @ self.back[:3, :3].T + self.back[:3, 3]
        return r[..., 0], r[..., 1], r[..., 2]


def stamp(a, free, rows, x, y, colours, flip=False):
    """Draws rows of letters with their middle at x, y. Only where `free`."""
    rows = [r[::-1] if flip else r for r in rows]
    x0, y0 = round(x - len(rows[0]) / 2), round(y - len(rows) / 2)
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            u, v = x0 + i, y0 + j
            if ch in colours and 0 <= v < a.shape[0] and 0 <= u < a.shape[1] and free[v, u]:
                a[v, u, :3] = colours[ch]


def hair_ramp(look):
    ramp = look["hair"][0]
    return RAMPS["black" if ramp == "ink" else "ginger" if ramp in ("cha", "mango") else "steel" if ramp == "stone" else "brown"]


def head(d, look, yaw, place, scale=1.0, moods=FACES):
    """The head in every mood."""
    skin = f"skin{max(1, min(5, look['skin']))}"
    ramp = RAMPS[skin]
    big = scale > 0.8
    face = Face(d, place, scale)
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
        calm = 5.7 - 1.25 * (away > 0.7) + 0.9 * ((n[..., 0] < -0.62) & (n[..., 2] > 0.02))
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
    lip = RAMPS["red"][4]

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
        curve = -15.6 - 0.03 * X**2 if beard != "handlebar" else -16 - 0.05 * X**2 + 0.0011 * np.abs(X) ** 3.4
        m = front & (np.abs(X) < reach) & (np.abs(low - curve) < ((2.5 if beard == "handlebar" else 1.7) if big else 2.2))
        base[m, :3] = tone(m, 2)
    if beard == "goatee":
        m = front & (np.abs(X) < 6) & (low < -26)
        base[m, :3] = tone(m, stone)
    # Cheeks.
    for s in (-1, 1):
        cx, _ = s * 20.5, 0
        m = front & (((X - cx) / 5.4) ** 2 + ((low + 15) / 2.7) ** 2 < 1)
        if big:
            warm = RAMPS["pink"][5] if look["skin"] >= 4 else RAMPS["berry"][6] if look["skin"] == 3 else RAMPS["berry"][5] if look["skin"] == 2 else RAMPS["red"][5] if look["skin"] == 1.5 else RAMPS["red"][4]
            tint(m, warm)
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
            if big:
                colours = {"o": dark, "w": RAMPS["white"][8], "c": iris}
                stamp(a, front, EYES[eyes], x, y, colours)
                if look.get("lashes"):
                    # One small flick at the outer corner.
                    stamp(a, front, ["..oo", "ooo."], x + s * 3, y - 3, {"o": dark}, s < 0)
                bx, by = face.at(*surface(s * 13.5, HEAD + 7))
                brow = [".oooooo", "oooo..."]
                if mood == "sad" or (mood == "unsure" and s < 0):
                    brow = [r[::-1] for r in brow]
                stamp(a, front, brow, bx, by - lift[i], {"o": hair[2 + (look["hair"][0] == "stone")]}, s > 0)
            else:
                stamp(a, front, SMALL_EYES[eyes], x, y, {"o": dark})
        x, y = face.at(*surface(0, HEAD - 20))
        if big:
            colours = {"o": lip if look.get("lips") else ramp[2] if look["skin"] > 1 else ramp[1], "m": RAMPS["berry"][1], "t": RAMPS["pink"][3], "e": RAMPS["white"][8]}
            stamp(a, front, MOUTHS.get(look.get("mouth", "neutral") if mood in ("neutral", "blink") else mood, MOUTHS["neutral"]), x, y, colours, yaw > 0)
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


def under_head(arm, face, chin=130):
    """Hair over a shoulder is in the arm's layer too. Above the chin the head's own picture of it is enough."""
    a, h = np.array(arm), np.array(face)
    hair = (a[..., None, :3] == np.array(RAMPS["black"])).all(-1).any(-1)
    over = hair & (h[: a.shape[0], : a.shape[1], 3] > 0)
    over[chin:] = False
    a[over] = 0
    return Image.fromarray(a)


def person_images(folder, look):
    """Every part of a customer at the counter, and where a cup goes in the hand."""
    load = lambda part: np.load(folder / f"{look['name']}-{part}.npz")
    yaw = yaw_of(look)
    d = load("head")
    faces = head(d, look, yaw, pose.counter(yaw)[2])
    images = {"head": faces["neutral"]}
    plain = np.array(faces["neutral"])
    for mood, im in faces.items():
        if mood == "neutral":
            continue
        a = np.array(im)
        a[(a == plain).all(-1)] = 0
        images[mood] = Image.fromarray(a)
    images["body"] = paint(load("body"), post=shadow_under(faces["neutral"]))
    for part in ("arm-lean", "arm-rest", "arm-hold", "arm-sip", "walk-1", "walk-2", "walk-3"):
        images[part] = paint(load(part), edge=0.45)
        if look["style"] == "sleek":
            images[part] = under_head(images[part], images["head"])
    hands = {k: Face(d, pose.spin("z", yaw * 0.5, (0, 2, 0))).at(*v) for k, v in CUPS.items()}
    # Everything but the arms ends at the edge of the counter.
    images = {k: im if k.startswith("arm") else im.crop((0, 0, im.width, 216)) for k, im in images.items()}
    return images, hands


def driving_image(folder, look):
    """The one who drives the tuk-tuk, whole, with both hands on the handlebar."""
    return head(np.load(folder / f"{look['name']}-drive-r.npz"), look, 52 * 0.65, pose.seat("r")[2], pose.SEATED, ("neutral",))["neutral"]


def sitting_images(folder, look):
    """Whole small figures for the tables and the window bar."""
    load = lambda part: np.load(folder / f"{look['name']}-{part}.npz")
    images = {}
    shots = (("sit", ("neutral", "blink", "talk"), 0), ("lift", ("neutral",), 0), ("nod", ("neutral",), pose.NOD), ("show", ("neutral", "talk"), 0), ("sip", ("sip",), 0))
    for facing, spin in (("r", 52), ("l", -52)):
        for act, moods, nod in shots:
            for mood, im in head(load(f"{act}-{facing}"), look, spin * 0.65, pose.seat(facing, nod)[2], pose.SEATED, moods).items():
                images[f"{act}-{facing}" + ("" if mood in ("neutral", act) else f"-{mood}")] = im
    for act in ("sit", "nod"):
        images[f"{act}-b"] = paint(load(f"{act}-b"))
    return images
