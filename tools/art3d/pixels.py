"""Turns a rendered shop into pixel art: picks one owner per pixel, one step on a colour ramp, then draws the edges."""
import numpy as np
from PIL import Image

H = lambda s: np.array([[int(c[i : i + 2], 16) for i in (0, 2, 4)] for c in s.split()])
RAMPS = {
    "wood": H("1e1a2e 3c2331 5b3436 6f3d39 8a5340 ab6f48 c98f5a e5b77b f6d79c"),
    "dark": H("1a1528 2a1b2b 3c2331 4d2c34 5f3838 764638 935a40 b3764b d0975f"),
    "teal": H("141a2c 1a2b3c 20404e 28505a 335e62 3f7a72 5c9c86 85bd9f b5dcb9"),
    "wall": H("3f3346 5f5060 80706f a08c7c c0a98f dac6a6 eddcbd f8edd2 fffaea"),
    "sun": H("5f4a42 8a6a4e b08a58 cfa864 e6c27c f3d896 fbe8b0 fff3cc fffbe6"),
    "slate": H("2c3044 444a60 5f677c 7c8797 98a4af b2bdc4 cad3d6 dfe5e3 f3f5ee"),
    "leather": H("3d3644 5d5560 7f777c a09793 bcb2a8 d3cabd e5ddd0 f2ece0 fdfaf2"),
    "orange": H("5a2433 85342c b0481f d9651b ee8420 f8a130 fdbd50 ffd884 fff0c0"),
    "grass": H("1d3430 28503a 34703a 4b9038 6cb03c 93cb4c bbe068 dbf094 f4fbcf"),
    "black": H("120e1c 1e1729 2c2236 3d3045 514157 6a586c 87758a a899a8 cdc2cb"),
    "white": H("4a4260 6f6684 9790a8 bab3c0 d6d0d3 e8e2de f4efe7 fcf9f2 ffffff"),
    "berry": H("2a1230 47183f 6b2049 8f2a52 b33a5c d1546a e67c80 f4aaa0 fbd6c8"),
    "lemon": H("5a4230 8a6630 b48e34 d6b43f ecd256 f6e27a fbeea4 fdf6cb fffced"),
    "brown": H("1e1424 33202b 4d2d30 6a3e36 88533e a86c49 c58a5c dbab7c eecfa6"),
    "ginger": H("35162a 5c2429 84352a ab4a2a cb652f e38440 f1a65f f9c88b fee6bd"),
    "skin1": H("231528 3a1f2e 542d33 6d3e3a 865043 9e6450 b57c62 ca9a7d e0bea4"),
    "skin2": H("2c1a2e 4b2735 6b3a3b 8a4f43 a7674e c0805d d49c74 e5ba94 f3d9ba"),
    "skin3": H("382036 5b3040 804748 a35f4e bf7c5b d69a70 e6b58a f2cfa9 fae6cb"),
    "skin4": H("44263d 6c3b49 955553 b97260 d58f70 e8ac86 f3c6a1 fadcbf fff0de"),
    "skin5": H("4d2c45 7a4555 a7625f cb8171 e39f86 f2ba9e fad2b9 fee5d3 fff5ea"),
    "leaf": H("14222c 1c3835 27503a 3a6b3b 568a3c 7cab45 a9c957 d3e27f edf3b0"),
    "steel": H("1f1a30 37304a 544d66 736d82 948f9e b5b2b8 d3d0cf ece7dc fffaea"),
    "gold": H("3c2331 6f3d39 9a5a35 c17f38 e2a647 f2c766 fbe28f fff3bd fffbe6"),
    "red": H("2a1528 4b1b30 722637 98333c c04a44 dc6d55 ee9775 f8c09d fde2c6"),
    "tea": H("3a1828 63242c 8f3829 b9502a dc6d2d f08f42 f8b469 fcd49b fff0cc"),
    "pink": H("3f2340 6c3a55 95536c bb7283 d6939a e9b4b1 f5d2c9 fce9dd fffaf0"),
    "blue": H("1b2140 27365c 385580 4e79a0 6f9fba 97c2cc c1dfd9 e2f1e4 fbfdf2"),
    "navy": H("12142c 1a2044 243060 30437e 44609c 6684b6 94abce c6d3e4 eef3f8"),
    "grape": H("1e1734 33254f 553b7c 7f5ba8 9d79c0 bb9ad3 d6bde4 e9d9ef faf3f7"),
    "cocoa": H("1a1220 2b1a26 3d2530 52323a 6b4342 87584c a5745c c29778 dfbf9b"),
}
# A tone between the two darkest ones.
RAMPS["skin1.5"] = (np.array(RAMPS["skin1"]).astype(int) + np.array(RAMPS["skin2"]).astype(int)) // 2
# name: ramp, step in full sun, texture
LOOKS = {
    "column": ("orange", 5.9, None), "columnhole": ("orange", 3.1, None), "treeleaf": ("grass", 5.9, None), "hedge": ("grass", 3.6, None), "leafnight": ("teal", 2.4, None),
    "spot": ("sun", 8.0, "glow"), "stonefloor": ("slate", 5.0, "slabs"), "greystone": ("slate", 4.7, "concrete"), "ceiling": ("wall", 6.2, "stucco"), "ceiling2": ("wall", 5.5, "stucco"), "wallwarm": ("wall", 6.4, "plaster"), "led": ("sun", 8.0, "glow"), "underglow": ("sun", 7.0, "glow"),
    "nichelight": ("sun", 6.2, "glow"), "orange": ("orange", 5.0, None), "hole": ("orange", 1.9, None), "slab": ("wood", 6.5, "grain"), "benchtop": ("wall", 6.2, None), "barstone": ("wall", 6.4, "terrazzo"), "leather": ("leather", 6.5, None), "moss": ("grass", 3.2, None),
    "mossball": ("grass", 4.3, None), "bigleaf": ("grass", 4.6, None), "stoolgreen": ("grass", 3.4, None), "sage": ("leather", 5.2, None), "cushiongrey": ("slate", 4.6, None), "marble": ("pink", 6.0, "veins"),
    "floor": ("wood", 6.3, "planks"), "top": ("wood", 6.6, "grain"), "wood": ("wood", 6.0, "grain"), "slat": ("wood", 6.4, "slats"), "darkwood": ("dark", 6.2, "grain"),
    "bent": ("dark", 5.2, None), "pale": ("wood", 7.3, "grain"), "wall": ("wall", 6.2, "plaster"), "panel": ("teal", 4.4, "boards"), "teal": ("teal", 6.0, None), "tealdeep": ("teal", 4.2, None),
    "board": ("teal", 3.4, None), "chalk": ("wall", 7.6, None), "white": ("wall", 7.8, None), "steel": ("slate", 5.4, None), "gold": ("gold", 5.6, None), "leaf": ("grass", 4.4, None),
    "stem": ("dark", 4.8, None), "bark": ("dark", 6.0, "grain"), "clay": ("red", 5.4, None), "soil": ("cocoa", 2.6, "speck"), "tea": ("tea", 5.2, None), "green": ("leaf", 5.9, None), "pink": ("pink", 6.0, None),
    "ube": ("steel", 5.2, None), "straw": ("gold", 5.4, "weave"), "cane": ("gold", 6.2, "check"), "skirting": ("steel", 2.7, None), "cocoa": ("cocoa", 5.0, None), "red": ("red", 5.0, None),
    "cream": ("wall", 7.2, None), "blue": ("blue", 5.0, None), "enamel": ("teal", 6.4, None), "mango": ("orange", 6.0, None), "grape": ("grape", 5.4, None), "tile": ("wall", 7.0, "tiles"), "tileband": ("teal", 5.4, "tiles"),
    "rattan": ("sun", 4.6, "weave"), "cushion": ("wall", 6.8, "rib"), "velvet": ("teal", 5.0, "rib"), "blossom": ("pink", 5.6, None), "maple": ("tea", 5.0, None), "glowwarm": ("gold", 7.6, "glow"), "glowpink": ("pink", 6.6, "glow"),
    "glowtea": ("tea", 6.4, "glow"), "glowteal": ("teal", 7.4, "glow"), "night": ("blue", 0.8, None), "skyglow": ("blue", 5.0, "glow"), "cloud": ("blue", 7.2, "glow"), "cloudlow": ("blue", 6.2, "glow"), "bar": ("dark", 5.7, "calm"), "barlip": ("dark", 7.3, "calm"), "stone": ("slate", 5.2, None), "tangerine": ("tea", 4.8, None), "cactus": ("leaf", 4.8, None), "leafstem": ("leaf", 3.6, None), "striped": ("tea", 5.6, "stripes"), "black": ("steel", 1.0, None), "fur": ("tea", 5.4, "fur"), "furgrey": ("steel", 4.6, "fur"), "furcream": ("wall", 6.6, "fur"),
    "bread": ("gold", 4.9, "speck"), "sky": ("blue", 5.6, "sky"), "glass": ("blue", 6.8, None), "iron": ("steel", 2.6, None), "dome": ("teal", 6.0, None), "card": ("wall", 7.6, None),
}


def noise(*cells, seed=0):
    """The same cell always gives the same number from 0 to 1."""
    h = np.full(np.broadcast(*cells).shape, seed * 7919 + 17, np.int64)
    for c in cells:
        h = (h ^ np.asarray(c).astype(np.int64)) * 1103515245 + 12345 & 0x7FFFFFFF
        h ^= h >> 13
    return (h % 10007) / 10007


def clouds(u, v, seed, size=1.0):
    """Soft patches, from about -1 to 1. Cut into steps they look like hand-worked plaster."""
    total = 0.0
    for k, (wide, part) in enumerate(((1.0, 0.6), (0.45, 0.28), (0.2, 0.12))):
        a, b = u / (size * wide), v / (size * wide)
        i, j = np.floor(a), np.floor(b)
        s, t = a - i, b - j
        s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
        at = lambda di, dj: noise(i + di, j + dj, seed=seed + k)
        total = total + part * ((at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t)
    return total * 2 - 1


def strokes(along, across, seed, length=11):
    """Grain drawn as short dashes of uneven length, one pixel high."""
    row = np.floor(across)
    shift = noise(row, seed=seed) * 97
    size = length * (0.6 + noise(row, seed=seed + 1))
    a = noise(np.floor((along + shift) / size), row, seed=seed + 2)
    b = noise(np.floor((along + shift * 2) / (size * 2.7)), np.floor(across / 2), seed=seed + 3)
    return np.select([a > 0.86, a < 0.16], [0.8, -0.9], 0) + np.select([b > 0.8, b < 0.24], [0.6, -0.7], 0)


def texture(kind, p, n, who):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    flat = n[..., 2] > 0.7
    across = np.where(flat, y / 2, z * 0.866)
    if kind == "grain":
        return strokes(x, across, 3 + who % 11, 12)
    if kind == "slabs":
        u, v = np.mod(x + np.floor(y / 62) * 47, 94), np.mod(y, 62)
        t = (noise(np.floor((x + np.floor(y / 62) * 47) / 94), np.floor(y / 62), seed=41) - 0.5) * 0.9
        cloud = clouds(x + 400, y / 2 + 400, 43, 34)
        return np.where((u < 1) | (v < 2), -0.9, np.where((u < 2) | (v < 4), 0.5, t * 0.7 + np.select([cloud > 0.3, cloud < -0.34], [0.5, -0.5], 0)))
    if kind == "concrete":
        cloud = clouds(x + 400, z + 400, 45, 26)
        return np.where(cloud > 0.36, 0.4, 0) + np.where(np.mod(x, 70) < 1, -1.2, 0)
    if kind == "stucco":
        cloud = clouds(x * 0.6 + 400, z + y * 0.5 + 400, 47, 38)
        return np.where(cloud > 0.34, 0.5, 0)
    if kind == "terrazzo":
        return np.zeros_like(x)
    if kind == "veins":
        return np.where(np.abs(np.sin(x * 0.11 + np.sin(y * 0.09) * 1.6)) < 0.09, -1.3, np.where(np.abs(np.sin(x * 0.07 - y * 0.05)) < 0.07, 0.9, 0))
    if kind and kind.startswith("cloth"):
        fold = np.sin(x * 0.16 + z * 0.21 + 2.2 * np.sin(z * 0.06 + x * 0.03))
        here = np.sin(x * 0.11 - z * 0.07 + 1.3) > 0.45
        t = np.where((fold > 0.94) & here, -0.8, 0.0)
        if kind == "cloth-stripes":
            t += np.where(np.mod(z, 12) < 5, 2.6, 0)
        elif kind == "cloth-check":
            t += np.where((np.mod(np.floor(x / 6), 2) == np.mod(np.floor(z / 6), 2)), 1.4, 0)
        elif kind in ("cloth-flowers", "cloth-dots", "cloth-bamboo"):
            row = np.floor(z / 13)
            u, v = np.mod(x + row * 8, 16) - 8, np.mod(z, 13) - 6.5
            if kind == "cloth-flowers":
                t += np.where((np.abs(u) < 1.2) & (np.abs(v) < 1.2), -1.2, np.where((np.abs(u) < 3.4) & (np.abs(v) < 1.3) | (np.abs(v) < 3.4) & (np.abs(u) < 1.3), 2.6, 0))
            elif kind == "cloth-dots":
                t += np.where(np.hypot(u, v) < 2.4, 2.4, 0)
            else:
                t += np.where(np.abs(u + v * 0.35) < 1.0, -2.6, np.where((np.abs(u - 3 - v * 0.5) < 1) & (np.abs(v) < 4), -2.0, 0))
        if kind == "cloth-knit":
            t += np.where(np.mod(np.floor(x) + np.floor(z / 2) % 2, 3) == 0, -0.45, 0)
        elif kind == "cloth-cable":
            # Twisted ropes of wool with a groove between them.
            u = np.mod(x, 11)
            t = np.where(u < 1.2, -0.9, np.where((u > 3) & (u < 9) & (np.mod(z + np.abs(u - 6) * 1.1, 6) < 1.5), -0.55, 0.1))
        elif kind == "cloth-plaid":
            t += np.where(np.mod(x, 13) < 5, -0.9, 0) + np.where(np.mod(z, 13) < 5, -0.7, 0) + np.where((np.mod(x, 13) > 11.6) | (np.mod(z, 13) > 11.6), 2.4, 0)
        elif kind == "cloth-puff":
            t += np.select([np.mod(z, 13) < 1.6, np.mod(z, 13) > 10], [-1.6, 0.9], 0)
        elif kind == "cloth-rib":
            t += np.where(np.mod(x, 4) < 1.4, -0.8, 0)
        elif kind == "cloth-silk":
            t += np.where(np.sin(x * 0.12 - z * 0.16) > 0.93, 1.1, 0)
        elif kind == "cloth-denim":
            t += np.where(noise(np.floor(x), np.floor(z), seed=61) > 0.86, 0.6, 0)
        return t
    if kind == "strand":
        return np.where(np.sin(who * 1.7 + x * 0.9 + z * 0.12) > 0.9, -0.55, 0)
    if kind == "silk":
        # Long hair: a wavy band of shine round the crown, and a few fine lines that follow the fall.
        turn = np.arctan2(x, -y)
        shine = np.abs(z - 137 - 2.2 * np.sin(turn * 11) - 1.5 * np.sin(turn * 23)) < 2.4
        return np.where(shine, 1.3, np.where((np.sin(x * 0.75 + z * 0.1) > 0.965) & (z < 118), -0.7, 0))
    if kind == "stubble":
        return np.where(noise(np.floor(x), np.floor(z), np.floor(y / 2), seed=62) > 0.7, -0.6, 0.1)
    if kind == "calm":
        return strokes(x, across, 3 + who % 11, 20) * 0.62
    if kind == "planks":
        row = np.floor(y / 22)
        joint = np.floor((x + noise(row, seed=5) * 90) / 92)
        t = strokes(x, y / 2, 21, 15) + (noise(row, joint, seed=6) - 0.5) * 2.4
        gap = np.mod(y, 22) < 2
        end = np.mod(x + noise(row, seed=5) * 90, 92) < 1
        return np.where(gap, -2.0, np.where(end, -1.6, t))
    if kind == "slats":
        u = np.mod(x, 7)
        t = np.select([u < 1, u < 2, u < 5], [-3.6, -1.6, 0.2], -0.9) + np.where((u >= 2) & (u < 3), 0.9, 0)
        return np.where(flat, strokes(x, across, 9), t + (noise(np.floor(x / 7), seed=8) - 0.5) * 0.9 + np.where(noise(np.floor(x), np.floor(z / 7), seed=12) > 0.93, -0.8, 0))
    if kind == "boards":
        u = np.mod(x, 17)
        t = np.select([u < 1, u < 2], [-2.2, 1.0], 0) + (noise(np.floor(x / 17), seed=4) - 0.5) * 0.8
        return t + np.where(noise(np.floor(x), np.floor(z / 9), seed=14) > 0.965, -0.7, 0)
    if kind == "plaster":
        # Lime plaster, rubbed by hand: wide pale patches with clean borders.
        cloud = clouds(x * 0.7 + 400, z + 400, 51, 46)
        return np.where(cloud > 0.3, 0.5, 0)
    if kind == "tiles":
        row = np.floor(z / 13)
        u = np.mod(x + row % 2 * 15, 30)
        v = np.mod(z, 13)
        shade = (noise(row, np.floor((x + row % 2 * 15) / 30), seed=31) - 0.5) * 1.3
        return np.where(flat, 0, np.select([(u < 1) | (v < 1), (v > 11.8) | (u < 2)], [-1.4, 0.6], shade))
    if kind == "rib":
        return np.select([np.mod(x, 9) < 1, np.mod(x, 9) < 3], [-1.2, 0.6], 0)
    if kind == "stripe":
        return np.zeros_like(x)
    if kind == "speck":
        return np.select([noise(np.floor(x), np.floor(y / 2 + z), seed=16) > 0.8, noise(np.floor(x), np.floor(y / 2 + z), seed=17) > 0.8], [1, -1], 0)
    if kind == "weave":
        return np.where((np.floor(x / 3) + np.floor((z + y / 2) / 2)) % 2 == 0, 0.9, -1.1)
    if kind == "fur":
        return np.where(np.sin(x * 0.9 + np.sin(z * 0.6)) > 0.72, -1.2, 0)
    if kind == "check":
        return np.where((np.floor(x / 2) + np.floor(y / 4)) % 2 == 0, 0.7, -0.5)
    if kind == "sky":
        return np.zeros_like(x)
    return np.zeros_like(x)


SHINY = {"orange", "stoolgreen", "sage", "leather", "moss", "marble", "dome", "teal", "white", "cream", "steel", "glass", "gold", "tea", "green", "pink", "clay", "red", "cocoa", "ube", "blue", "enamel", "mango"}
VIEW = lambda pitch: np.array([0, -np.cos(pitch), np.sin(pitch)])


def light_of(d, cells, mine, p, time, suns, lamps):
    """How bright each pixel is, in ramp steps."""
    if f"light-{time}" in d:
        light = (cells(d[f"light-{time}"].astype(float)) * mine).sum(-1) / mine.sum(-1)
        level = np.select([light < 0.04, light < 0.2, light < 0.42, light < 0.66, light < 0.86], [-2.2, -1.35, -0.65, 0.0, 0.45], 0.9)
        return light, level
    if time == "rain":
        return np.full(p.shape[:2], 0.3), np.full(p.shape[:2], -1.0)
    # Evening: pools of lamplight that end in clear rings, and plum shade between them.
    near = np.full(p.shape[:2], 9.0)
    for x, y, z in lamps:
        down = np.maximum(z - p[..., 2], 1)
        near = np.minimum(near, np.hypot(p[..., 0] - x, (p[..., 1] - y) * 0.7) / (20 + down * 0.44) + (p[..., 2] > z + 6) * 3)
    return np.where(near < 1, 0.6, 0.1), np.select([near < 0.55, near < 0.85, near < 1.15], [0.2, -0.6, -1.5], -2.4)


def look_of(name):
    """A named material, or one spelled out as ramp:step:texture."""
    if name in LOOKS:
        return LOOKS[name]
    ramp, step, kind = (name + "::").split(":")[:3]
    return ramp, float(step or 5), kind or None


def paint(d, time="morning", swap=None, lamps=(), seed=0, edge=True, post=None):
    """Returns the picture. `swap` recolours materials, so one model gives several styles."""
    k = int(d["scale"])
    hh, ww = d["index"].shape
    h, w = hh // k, ww // k
    cells = lambda a: a[: h * k, : w * k].reshape(h, k, w, k, *a.shape[2:]).swapaxes(1, 2).reshape(h, w, k * k, *a.shape[2:])
    idx = cells(d["index"]).astype(int)
    names, bias = np.array([(swap or {}).get(str(n), str(n)) for n in d["names"]]), d["bias"]
    count = len(names) + 1
    # The owner of a pixel is whoever covers most of it. Thin things count double, so chair legs never break.
    area = np.bincount(idx.ravel(), minlength=count).astype(float)
    weight = np.where(area < 2600 * k, 2.1, 1.0)
    weight[0] = 1
    votes = np.stack([np.where(idx == idx[..., i : i + 1], weight[idx], 0).sum(-1) for i in range(k * k)], -1)
    pick = votes.argmax(-1)
    take = lambda a: np.take_along_axis(cells(a), pick.reshape(h, w, 1, *([1] * (a.ndim - 2))), 2)[:, :, 0].astype(float)
    who = np.take_along_axis(idx, pick[..., None], 2)[..., 0]
    mine = (idx == who[..., None]).astype(float)
    p, n = take(d["position"]), take(d["normal"])
    ao = (cells(d["ao"].astype(float)) * mine).sum(-1) / mine.sum(-1)
    # The shading of corners is soft and a little grainy. Averaging it gives each step a clean border.
    soft = sum(np.roll(ao, (dy, dx), (0, 1)) * (np.roll(who, (dy, dx), (0, 1)) == who) for dy in range(-2, 3) for dx in range(-2, 3))
    ao = soft / sum((np.roll(who, (dy, dx), (0, 1)) == who).astype(float) for dy in range(-2, 3) for dx in range(-2, 3))
    light, lit = light_of(d, cells, mine, p, time, None, lamps)

    level, ramp, keys = np.zeros((h, w)), np.zeros((h, w), int), list(RAMPS)
    glow = np.zeros((h, w), bool)
    shiny = np.zeros((h, w), bool)
    for name in set(names.tolist()):
        look = look_of(name)
        at = np.isin(who, np.nonzero(names == name)[0] + 1)
        if not at.any():
            continue
        ramp[at] = keys.index(look[0])
        level[at] = look[1] + texture(look[2], p, n, who + seed)[at]
        glow |= at & (look[2] == "glow")
        shiny |= at & (name in SHINY)
    level += np.concatenate([[0], bias])[who]
    # Light ribbons warm the plaster round them, in clear bands that turn from cream to yellow.
    led = np.isin(who, np.nonzero(names == "led")[0] + 1)
    plaster = np.isin(who, np.nonzero(np.isin(names, ["wall", "wallwarm", "ceiling", "ceiling2"]))[0] + 1)
    halo = np.zeros((h, w))
    if led.any():
        # A margin keeps the light of one side from coming back in at the other.
        led = np.pad(led, 24)
        near = np.full(led.shape, 99.0)
        for r in range(1, 23):
            ring = led.copy()
            for a in np.linspace(0, 2 * np.pi, 28, endpoint=False):
                ring |= np.roll(led, (round(r * np.sin(a)), round(r * np.cos(a))), (0, 1))
            near = np.where(ring & (near > r), r, near)
        near = near[24:-24, 24:-24]
        reach = 1.25 if time == "evening" else 1.0
        halo = np.select([near < 4 * reach, near < 9 * reach, near < 16 * reach], [2.0, 1.2, 0.5], 0) * plaster
        ramp[halo > 0] = keys.index("sun")
    # Pale surfaces hold a lot of bounced light, so their shade stays warm. The ceiling never sees the sun.
    pale = np.isin(who, np.nonzero(np.isin(names, ["wall", "wallwarm", "leather", "cream", "white", "barstone", "benchtop", "sage", "marble"]))[0] + 1)
    lit = np.where(pale, np.maximum(lit, -1.3), lit)
    lit = np.where(np.isin(who, np.nonzero(np.isin(names, ["ceiling", "ceiling2"]))[0] + 1), 0.0 if time != "evening" else -0.7, lit)
    # Sunlight falls in clear steps. Shade is not only darker: the ramps turn towards purple as they go down.
    level += np.where(glow, 0, np.where(halo > 0, np.maximum(lit, -0.6) + halo - 0.9, lit) + np.select([ao < 0.35, ao < 0.55, ao < 0.72], [-1.4, -0.8, -0.35], 0))
    level -= np.where((n[..., 2] < -0.3) & ~glow, 0.7, 0)
    half = VIEW(float(d["pitch"])) + np.array([-0.62, -0.42, 0.72])
    gleam = (n @ (half / np.linalg.norm(half))) > 0.965
    level += np.where(shiny & gleam & (light > 0.05), 1.5, 0)

    # Edges. The farther side of a border goes dark; an upper edge in the light catches a rim.
    depth = np.where(who > 0, p[..., 1] * np.cos(float(d["pitch"])) - p[..., 2] * np.sin(float(d["pitch"])), 1e5)
    rolled = lambda a, dy, dx: np.roll(a, (dy, dx), (0, 1))
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        other, far = rolled(who, dy, dx), rolled(depth, dy, dx)
        level -= np.where((other != who) & (far < depth - 1.5) & ~glow, 1.5, 0)
        if edge:
            # Against nothing (a sprite of its own) the outline sits inside the shape, on the shaded sides.
            level -= np.where((other == 0) & ((dy, dx) in ((-1, 0), (0, -1))), 2.2 * edge, 0)
    up = rolled(who, 1, 0)
    level -= np.where((up == who) & (np.abs(rolled(n, 1, 0) - n).sum(-1) > 0.7) & (n[..., 2] < 0.5) & (rolled(n, 1, 0)[..., 2] > 0.7), 0.8, 0)
    level += np.where((up != who) & (rolled(depth, 1, 0) > depth + 1.5) & (light > 0.15) & ~glow, 1.2, 0)

    if post:
        post(dict(who=who, names=names, p=p, n=n, ramp=ramp, level=level, keys=keys, light=light))
    # Chips of coloured stone in the counter.
    top = np.isin(who, np.nonzero(names == "barstone")[0] + 1)
    if top.any():
        cx, cy = np.floor(p[..., 0] / 2 + noise(np.floor(p[..., 1] / 4), seed=48) * 5), np.floor(p[..., 1] / 4)
        chip, hue = noise(cx, cy, seed=49), noise(cx, cy, seed=50)
        for i, (r, up) in enumerate((("orange", -0.6), ("grass", -0.4), ("pink", -0.6), ("slate", -1.4), ("wall", 1.2))):
            at = top & (chip > 0.955) & (hue >= i / 5) & (hue < (i + 1) / 5)
            ramp[at] = keys.index(r)
            level[at] += up
    step = np.clip(np.floor(level + 0.5), 0, 8).astype(int)
    rgb = np.stack([RAMPS[r] for r in keys])[ramp, step].astype(np.uint8)
    return Image.fromarray(np.dstack([rgb, np.where(who > 0, 255, 0).astype(np.uint8)]))


def place(im, region, size):
    """Puts a rendered region back at its place on the full sheet. The sheet's middle is x = 0 and its bottom is 0."""
    sheet = Image.new("RGBA", size)
    left, bottom, _, height = (int(v) for v in region)
    sheet.paste(im, (left + size[0] // 2, size[1] - bottom - height))
    return sheet
