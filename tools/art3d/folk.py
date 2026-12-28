"""The customers as small sculptures. Heads face the viewer along -y; hair is built from separate locks.

Usage: blender -b -P folk.py -- OUT PART PARTS, where PART of PARTS splits the cast between several runs.
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "art"))
import bpy
import kit
import pose
from cast import everyone
from kit import arc, ball, capture, disc, lathe, mesh, reset, tube

SUNS = {"morning": (0.6, 0.55, -0.62)}
RX, RY, RZ = 33, 31, 36
HEAD = 115
BUST = (-88, -2, 176, 216)
PITCH = math.radians(9)
SMALL = 0.37
# Resting arms lie on the counter, in front of its edge, so their pictures reach further down.
LEANING = (-88, -26, 176, 240)
relaxed = False
RAMPS = {"ink": ("black", 2.6), "stone": ("steel", 3), "moss": ("grass", 1.8), "mango": ("orange", 3), "cha": ("tea", 2.8), "pink": ("pink", 3), "berry": ("berry", 2), "ube": ("grape", 2.4), "cocoa": ("brown", 2), "blue": ("blue", 2), "red": ("red", 2.4),
         "lemon": ("lemon", 3), "wall": ("wall", 2.6), "white": ("white", 4.6), "teal": ("teal", 2.6), "wood": ("wood", 1.8)}


def mat(pair, texture="", up=0.0):
    ramp, step = pair
    base = RAMPS[ramp]
    return f"{base[0]}:{base[1] + step * (0.6 if ramp in ('white', 'ink') else 0.95) + 0.4 + up:.1f}:{texture}"


def hair_mat(look):
    ramp, step = look["hair"]
    if ramp == "ink":
        return f"black:{3.0 + step * 0.5:.1f}:strand"
    if ramp == "cocoa" and step < 0:
        return "brown:1.5:strand"
    if ramp in ("cha", "mango"):
        return f"ginger:{4.0 + step * 0.4:.1f}:strand"
    if ramp == "stone":
        return f"steel:{4.4 + step * 0.35:.1f}:strand"
    return f"brown:{3.4 + step * 0.8:.1f}:strand"


def loft(m, rows, a0=0, a1=360, thick=0.0, n=36, bias=0.0):
    """A shape through ellipses: rows of (z, rx, ry, y). Angle 270 faces us. Open ones get a thickness."""
    closed = a1 - a0 >= 360
    k = n if closed else n + 1
    at = [math.radians(a0 + (a1 - a0) * i / n) for i in range(k)]
    v = [(rx * math.cos(a), y + ry * math.sin(a), z) for z, rx, ry, y in rows for a in at]
    f = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(len(rows) - 1) for i in range(k if closed else k - 1)]
    if closed:
        f += [tuple(range(k))[::-1], tuple(range((len(rows) - 1) * k, len(rows) * k))]
    ob = mesh(v, f, m, True, bias)
    if thick:
        mod = ob.modifiers.new("t", "SOLIDIFY")
        mod.thickness, mod.offset = thick, 1
    return ob


# Hair --------------------------------------------------------------------------------------------------------
def scalp(phi, theta, k=1.0):
    """A point over the skull. phi turns from the face (0) round to the back; theta falls from the crown."""
    p, t = math.radians(phi), math.radians(theta)
    return (k * RX * math.sin(t) * math.sin(p), 2 - k * RY * math.sin(t) * math.cos(p), HEAD + k * RZ * math.cos(t))


def lock(m, path, width, bias=0.0, flat=0.5, blunt=0.0):
    """A tapering lock along a path, flattened against the head."""
    v, f, k = [], [], 7
    n = len(path)
    for i, q in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(n - 1, i + 1)]
        d = [b[j] - a[j] for j in range(3)]
        o = (q[0], q[1] - 2, (q[2] - HEAD) * 0.5)
        size = lambda w: math.sqrt(sum(c * c for c in w)) or 1
        cross = lambda s, t: (s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0])
        side = cross(d, o)
        side = [c / size(side) for c in side]
        up = cross(side, d)
        up = [c / size(up) for c in up]
        t = i / (n - 1)
        w = width * max(0.05, min(1, 0.55 + t * 2.2)) * max(0.06, (1 - max(0, (t - 0.45) / 0.55) ** 1.7) * (1 - blunt) + blunt * (1 if t < 0.97 else 0.55))
        for s in range(k):
            e = s * math.tau / k
            v.append(tuple(q[j] + side[j] * math.cos(e) * w + up[j] * math.sin(e) * w * flat for j in range(3)))
    for i in range(n - 1):
        f += [(i * k + s, i * k + (s + 1) % k, (i + 1) * k + (s + 1) % k, (i + 1) * k + s) for s in range(k)]
    f += [tuple(range(k))[::-1], tuple(range((n - 1) * k, n * k))]
    mesh(v, f, m, True, bias)


def fall(phi0, theta0, phi1, theta1, lift=0.06, hang=0, flare=0.0, wave=0.0, steps=11):
    """A path over the skull that may go on hanging down from where it leaves it."""
    path = []
    for i in range(steps + 1):
        t = i / steps
        path.append(scalp(phi0 + (phi1 - phi0) * t, theta0 + (theta1 - theta0) * t, 1.05 + lift * math.sin(math.pi * min(1, t * 1.1))))
    if hang:
        x, y, z = path[-1]
        for i in range(1, 11):
            t = i / 10
            out = flare * t**1.5
            path.append((x * (1 + out) + wave * math.sin(t * 9 + phi1) * t, y + (y - 2) * out * 0.4, z - hang * t))
    return path


def sweep(phi0, theta0, phi1, theta1, peak, steps=11):
    """A lock that rises off the hairline and lands further back. `peak` is how high it stands in between."""
    path = []
    for i in range(steps + 1):
        t = i / steps
        path.append(scalp(phi0 + (phi1 - phi0) * t, theta0 + (theta1 - theta0) * t, 1.04 + peak * math.sin(math.pi * min(1, t * 0.9 + 0.06)) ** 0.8))
    return path


MODERN = ("tousled", "curtains", "crop", "capfringe")


def modern_hair(look, m, st, b, j):
    """Cuts built from broad locks, each with its own outline."""
    short = m.replace("strand", "stubble")
    near = -1 if yaw_of(look) > 0 else 1
    if st not in ("curtains", "tousled"):
        # Tapered sides and back.
        for s in (-1, 1):
            for i in range(9):
                p = 74 + i * 13
                lock(short, fall(s * p, 34, s * (p + 3), 88 + (i > 2) * 14 + j(2), 0.02), 8, -0.5, 0.35, 0.7)
    if st == "tousled":
        # Short and messy, close to the head: locks spill from an off-centre whorl, and every tip points its own way.
        part = 24
        tone = (0.9, -0.6, 0.3, -0.3)

        def spill(end, low, start, lift, flick, width, k, bend=0.0):
            path = fall(part + (end - part) * 0.12, start, end, low, lift)
            # The last part leaves the head, which breaks up the outline, and bends to one side.
            for i, (x, y, z) in enumerate(path):
                t = max(0, i / (len(path) - 1) - 0.5) / 0.5
                wide = 1 + 0.02 * min(1, abs(x) / RX)
                path[i] = (x * (wide + flick * t * t) + bend * t * t, 4 + (y - 4) * (1 + flick * 0.4 * t * t), z + 9 * flick * t * t)
            lock(m, path, width, tone[k % 4], 0.7)

        for i in range(16):
            p = 84 + i * 192 / 15
            spill(p, 84 + (i % 3) * 5 + 10 * (120 < p < 240), 16, 0.05, 0.0, 8, i)
        # Sides: blunt tufts, one above the other, that point out and down over the ears.
        for s in (-1, 1):
            lit = 1.7 if s > 0 else 0.4
            for layer, (turn, grow) in enumerate(((102, 1.0), (82, 1.06), (64, 0.9))):
                for i, (theta, out, drop) in enumerate(((28, 6, -4), (44, 9, 0), (59, 9, 4), (72, 4, 7))):
                    if layer == 2 and i > 1:
                        continue
                    x, y, z = scalp(s * turn, theta + layer * 2, 1.04)
                    x0, y0, z0 = scalp(s * turn * 0.7, theta - 26, 1.05)
                    tip = (x + s * out * grow, y - 1, z - drop)
                    mid = (x * 0.62 + x0 * 0.38 + s * out * 0.55, y, z * 0.62 + z0 * 0.38 + 2)
                    path = [tuple((1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2 for p0, p1, p2 in zip((x0, y0, z0), mid, tip)) for t in [q / 8 for q in range(9)]]
                    lock(m, path, 7.4, lit + (0.7, -0.7, 0.1)[(i + layer) % 3], 0.8, 0.12)
        # The fringe, in pointed pieces that nearly reach the brows.
        for i, (end, low, bend) in enumerate(((70, 72, 4), (60, 62, 5), (50, 59, 5), (40, 49, 4), (30, 46, 2), (18, 45, -3), (7, 53, -5), (-4, 54, -4), (-16, 62, -6), (-27, 58, -4), (-39, 68, -6), (-51, 64, -4), (-64, 72, -4))):
            spill(end, low, 12, 0.13, 0.03, 8, i, bend)
        # Top layer, shorter, so that light and dark pieces lie side by side.
        for i, (end, low, bend) in enumerate(((70, 50, 4), (54, 44, 4), (38, 34, 3), (8, 34, -3), (-10, 42, -5), (-26, 40, -4), (-42, 50, -5), (-58, 48, -4), (-76, 60, -4))):
            spill(end, low, 2, 0.15, 0.12, 7.4, i * 3 + 1, bend)
        # Two strays at the whorl.
        for x, z in ((3, 9), (-5, 6)):
            lock(m, [(13 + x * t * t, 3, HEAD + 39 + z * t) for t in (0, 0.25, 0.5, 0.75, 1)], 3.4, 0.4)
    elif st == "curtains":
        # Thick waves that part in the middle, lift, and fall to the temples. The ears stay free.
        for i in range(20):
            p = 80 + i * 200 / 19
            lock(m, fall(p * 0.9 + 18, 18, p, 100 + j(5), 0.15), 9, b())
        for s in (-1, 1):
            for layer in range(3):
                for i in range(7):
                    end = 24 + i * 10
                    path = fall(s * (1 + i * 2), 24 - layer * 7, s * end, 55 + i * 5.2 - layer * 9 + j(2), 0.3 - layer * 0.05)
                    # One soft wave along each lock.
                    path = [(x + s * 1.8 * math.sin(k * 0.95 + i), y, z + 1.2 * math.cos(k * 0.95 + i)) for k, (x, y, z) in enumerate(path)]
                    lock(m, path, 8.6, (0.5, -0.3, 0.1)[(i + layer) % 3])
    elif st == "crop":
        # Very short and dense, with a slightly uneven front.
        for row in range(6):
            for i in range(12):
                p = -66 + i * 12 + (row % 2) * 6
                edge = 47 + abs(p) * 0.24 - row * 10 + (i % 3) * 1.6
                lock(m, sweep(p * 0.9, edge - 17, p + 5, edge, 0.085), 6.2, (0.5, -0.4, 0.1)[(i + row) % 3], 0.7)
    elif st == "capfringe":
        # What shows under a cap: a full fringe, pushed to one side.
        for layer in range(2):
            for i in range(9):
                p = -62 + i * 15.5 + layer * 7
                lock(m, fall(p * 0.8, 44, p - near * 9, 85 + abs(p) * 0.07 + (i % 3) * 3, 0.16 + layer * 0.04), 7.6, (0.5, -0.3, 0.1)[i % 3])


def hair(look, rnd):
    st, m, hat = look["style"], hair_mat(look), look.get("hat", ("",))[0]
    if st == "none" or hat == "hijab":
        return
    if look.get("easy"):
        # Flat blocks of colour per lock, without fine strands.
        m = m.replace("strand", "")
    b = lambda: rnd.choice([-0.55, -0.2, 0.1, 0.45])
    j = lambda a: rnd.uniform(-a, a)
    if st != "balding":
        # Close-lying base, set back so the forehead stays free.
        ob = ball(m if st != "buzz" else m.replace("strand", "stubble"), 0, 5.5, HEAD + (4 if st != "buzz" else 3), 1, bias=-0.8 if st != "buzz" else 0)
        ob.data.transform(__import__("mathutils").Matrix.Diagonal((1, 1, 1, 1)))
        for q in ob.data.vertices:
            q.co = ((q.co.x) * RX * 1.035, 5.5 + (q.co.y - 5.5) * RY * 1.02, HEAD + 4 + (q.co.z - HEAD - (4 if st != "buzz" else 3)) * RZ * 1.0)
    if st == "buzz":
        return
    if st in MODERN:
        modern_hair(look, m, st, b, j)
        return
    if st == "balding":
        for s in (-1, 1):
            for i in range(9):
                p = 78 + i * 12
                lock(m, fall(s * p, 66 + j(4), s * (p + 6), 104 + j(5), 0.05), 6.5, b())
        for i in range(8):
            lock(m, fall(130 + i * 14, 62, 130 + i * 14, 112, 0.04), 7, b())
        return
    if st in ("curly", "afro"):
        size, out = (9.5, 1.3) if st == "afro" else (7.4, 1.1)
        for i in range(150 if st == "afro" else 130):
            t = math.degrees(math.acos(1 - 1.36 * (i + 0.5) / (150 if st == "afro" else 130)))
            p = (i * 137.508) % 360 - 180
            limit = 50 if abs(p) < 58 else 74 if abs(p) < 82 else 118
            if t < limit:
                x, y, z = scalp(p, t, out + j(0.05))
                ball(m, x, y, z + (3 if st == "afro" else 1), size * rnd.uniform(0.8, 1.15), bias=b())
        return
    # The back and sides first.
    long_ = {"long": 62, "wavy-long": 60, "bob": 20}.get(st, 0)
    if long_:
        for i in range(26):
            p = 74 + i * 212 / 25
            lock(m, fall(p * 0.9 + 18, 20, p, 92 + j(4), 0.07, long_ + j(7), 0.22 if st != "long" else 0.1, 2.6 if st == "wavy-long" else 0), 8.4, b(), 0.55, 0.25 if st == "bob" else 0)
    else:
        low = {"fringe": 100, "mop": 108, "wavy": 112, "slick": 98, "neat": 98}.get(st, 102)
        for i in range(24):
            p = 72 + i * 216 / 23
            lock(m, fall(p + j(10), 24, p + j(4), low + j(6), {"mop": 0.13, "wavy": 0.13, "short": 0.09}.get(st, 0.06), wave=0), 8.2, b())
    if st in ("bun", "topbun", "ponytail", "braids", "slick"):
        # Combed back from the face.
        for i in range(17):
            p = -84 + i * 168 / 16
            edge = (43 if st == "slick" else 48) + abs(p) * 0.36
            lock(m, fall(p, edge, p * 0.45, 6, 0.05)[::-1] if st == "slick" else fall(p * 0.35, 8, p, edge, 0.06), 6.6, b(), 0.45, 0.6)
        if st in ("bun", "topbun"):
            x, y, z = (0, 6, HEAD + 47) if st == "topbun" else (17, 16, HEAD + 38)
            ball(m, x, y, z, 12.5, 0.9)
            for i in range(9):
                a = i * math.tau / 9
                lock(m, [(x + math.cos(a + t * 1.6) * 13 * math.cos(t * 1.3 - 0.4), y - 3 + math.sin(a + t * 1.6) * 11 * math.cos(t * 1.3 - 0.4), z + 11 * math.sin(t * 1.3 - 0.4)) for t in [q / 6 for q in range(7)]], 5, b())
            tube(mat(("red", 2)), arc(x, y, z - 10, 10, 0.1, 0, 360, 16, 9), 2, True)
            for s in (-1, 1):
                lock(m, fall(s * 62, 52, s * 78, 98, 0.1, 12), 3, 0.2)
        elif st == "ponytail":
            for i in range(9):
                a = i * 0.7
                lock(m, [(22 + 24 * math.sin(t * 2.0) + math.cos(a) * 5, 18 + math.sin(a) * 4, HEAD + 34 + 12 * math.sin(t * 2.6) - 66 * t * t) for t in [q / 9 for q in range(10)]], 6.4, b())
            tube(mat(("pink", 3)), arc(24, 16, HEAD + 34, 7, 7, 0, 360, 14), 2.2, True)
            for i in range(5):
                lock(m, fall(-34 + i * 15, 22, -44 + i * 21, 66 + j(4), 0.1), 6.4, b())
        elif st == "braids":
            for s in (-1, 1):
                for i in range(7):
                    ball(m, s * (37 + i * 0.6), -4 - i * 0.6, HEAD - 14 - i * 9.4, 7.4 - i * 0.4, 0.95, bias=b())
                    ball(m, s * (32.5 + i * 0.6), -6 - i * 0.6, HEAD - 18.7 - i * 9.4, 6.2 - i * 0.35, 0.95, bias=b())
                tube(mat(("red", 2)), arc(s * 40, -9, HEAD - 80, 4, 0.1, 0, 360, 12, 4), 1.8, True)
                lock(m, [(s * 40, -9, HEAD - 80), (s * 41, -9, HEAD - 87), (s * 42, -9, HEAD - 95)], 4.6, 0.2)
            for i in range(6):
                lock(m, fall(-40 + i * 16, 18, -52 + i * 21, 64 + j(4), 0.1), 6.6, b())
        return
    # Then what falls over the forehead: (start angle, end angle, how low, width).
    part = {"long": -20, "wavy-long": 22, "bob": 14, "neat": -26, "swept": -34, "short": 6, "mop": 0, "wavy": 12, "fringe": 0}[st]
    rows = {"long": 9, "wavy-long": 9, "bob": 9, "neat": 11, "swept": 11, "short": 11, "mop": 13, "wavy": 11, "fringe": 12}[st]
    for layer in (0, 1):
        for i in range(rows):
            p = -78 + 156 * (i + 0.5 * layer) / (rows - 1)
            if st in ("long", "wavy-long", "bob"):
                # Swept to both sides of the parting, then down past the cheeks.
                away = p - part
                end = part + math.copysign(max(26, abs(away) * 1.15), away)
                low = 58 + abs(end - part) * 0.34
                lock(m, fall(part + away * 0.12, 6, end, min(88, low), 0.1), 7.2, b())
            elif st == "neat":
                lock(m, fall(part + (p - part) * 0.25, 12, p + (12 if p > part else -6), 52 + abs(p) * 0.36 + j(3), 0.13 if layer else 0.08), 6.6, b())
            elif st == "swept":
                lock(m, fall(part, 24, p + 16, 48 + abs(p) * 0.34 + j(3), 0.2 if layer else 0.12), 7, b())
            elif st == "short":
                lock(m, fall(p * 0.4 + j(8), 8, p + j(9), 57 + abs(p) * 0.3 + j(6), 0.12 + layer * 0.05), 6.6, b())
            elif st == "mop":
                lock(m, fall(p * 0.35 + j(10), 6, p + j(10), 66 + abs(p) * 0.26 + j(6), 0.16 + layer * 0.08), 7.2, b())
            elif st == "wavy":
                lock(m, fall(part + (p - part) * 0.2, 6, part + (p - part) * 1.12 + j(5), 58 + abs(p - part) * 0.34 + j(5), 0.2 + layer * 0.06), 7.4, b())
            else:
                lock(m, fall(p * 0.3, 4, p, 69 + abs(p) * 0.18, 0.1 + layer * 0.03), 6.8, b(), 0.5, 0.45)
    if st in ("long", "wavy-long", "bob"):
        for s in (-1, 1):
            for i in range(4):
                lock(m, fall(part, 14, s * (70 + i * 8), 84, 0.1, long_ * 0.92 + j(6), 0.16, 2.2 if st == "wavy-long" else 0), 6.4 - i * 0.4, b(), 0.55, 0.25 if st == "bob" else 0)


# Hats, glasses, jewellery -------------------------------------------------------------------------------------
def hat(look):
    if "hat" not in look:
        return
    kind, ramp, step = look["hat"]
    m = mat((ramp, step), "cloth")
    dome = lambda k=1.0, z=0: [(z + HEAD + 9, 36.5 * k, 35 * k, 4), (z + HEAD + 20, 35 * k, 34 * k, 4), (z + HEAD + 31, 29 * k, 28 * k, 5), (z + HEAD + 39, 18 * k, 17 * k, 5), (z + HEAD + 42.5, 4 * k, 4 * k, 5)]
    if kind == "hijab":
        # One soft hood that closes over the crown and narrows at the neck.
        rows = []
        for q in range(15):
            t = math.radians(150 - q * 10.6)
            rows.append((HEAD + 1 + 43 * math.cos(t), max(1.5, 41 * math.sin(t) ** 0.9), max(1.5, 39 * math.sin(t) ** 0.9), 6))
        loft(m, rows[:10], -50, 230, 2.5)
        loft(m, rows[9:])
        ring = [scalp(p, t, 1.12) for p, t in ((0, 38), (28, 44), (48, 62), (56, 86), (46, 112), (24, 132), (0, 140), (-24, 132), (-46, 112), (-56, 86), (-48, 62), (-28, 44))]
        tube(m, ring, 5.4, True)
        loft(m, [(HEAD + 6, 38, 36, 5), (HEAD + 20, 36, 34, 5), (HEAD + 32, 28, 27, 5), (HEAD + 40, 14, 14, 5), (HEAD + 42, 2, 2, 5)])
        for i, (z, r) in enumerate(((HEAD - 34, 27), (HEAD - 42, 33), (HEAD - 51, 37))):
            tube(m, [(r * math.cos(a), 1 + r * 0.72 * math.sin(a), z + 4 * math.sin(a * 2 + i)) for a in [q * math.tau / 24 for q in range(24)]], 6.4, True)
        return
    if kind == "straw":
        s = mat((ramp, step), "weave")
        loft(s, [(HEAD + 14, 33, 32, 4), (HEAD + 34, 30, 29, 4), (HEAD + 42, 24, 23, 4), (HEAD + 44, 3, 3, 4)])
        loft(mat(("red", 2), "cloth"), [(HEAD + 15, 34, 33, 4), (HEAD + 22, 33.4, 32.4, 4)])
        loft(s, [(HEAD + 12, 60, 50, 2), (HEAD + 15, 58, 48, 2), (HEAD + 16, 34, 33, 4)])
        return
    if kind == "beanie":
        loft(mat((ramp, step), "cloth-rib"), dome(1.02, 2))
        loft(mat((ramp, step), "cloth-rib", 0.6), [(HEAD + 7, 38, 37, 4), (HEAD + 9, 39.4, 38.4, 4), (HEAD + 19, 39, 38, 4), (HEAD + 21, 37, 36, 4)])
        ball(mat(("wall", 4)), 0, 5, HEAD + 49, 8)
        return
    if kind == "helmet":
        loft(mat((ramp, step)), [(HEAD - 4, 40, 38, 5), (HEAD + 12, 42, 41, 4), (HEAD + 28, 37, 36, 4), (HEAD + 40, 24, 23, 4), (HEAD + 46, 4, 4, 4)], -48, 228, 2)
        loft(mat((ramp, step)), [(HEAD + 17, 42.6, 41, 4), (HEAD + 28, 38, 37, 4), (HEAD + 40, 25, 24, 4), (HEAD + 47, 4, 4, 4)])
        loft(mat(("blue", 3)), [(HEAD + 9, 42, 42, 2), (HEAD + 21, 41.4, 41, 3)], 200, 340, 1.4)
        lock(mat(("white", 2)), [scalp(0, t, 1.31 - 0.0006 * t) for t in range(58, -8, -8)], 5, 0, 0.3, 1)
        return
    loft(m, dome())
    for p in (-60, 0, 60, 120, 180, 240):
        tube(mat((ramp, step), "", -1.0), [scalp(p, t, 1.115 + 0.05 * math.cos(math.radians(t))) for t in range(8, 74, 8)], 0.5)
    ball(mat((ramp, step), "", 0.4), 0, 5, HEAD + 43, 2.6, 0.7)
    bill = lambda sign, up: mesh([(x * 30, sign * (30 + 22 * math.sqrt(max(0, 1 - x * x))) + 4, HEAD + 10 + up - 5 * x * x - (3 if e == 0 else 0)) for e in (0, 1) for x in [q / 8 - 1 for q in range(17)]] + [(x * 32, 4 + sign * 33 * math.sqrt(max(0, 1 - (x * 0.86) ** 2)), HEAD + 12 - (3 if e == 0 else 0)) for e in (0, 1) for x in [q / 8 - 1 for q in range(17)]],
                                 [(17 + i, 18 + i, 52 + i, 51 + i) for i in range(16)] + [(i + 1, i, 34 + i, 35 + i) for i in range(16)] + [(i, i + 1, 18 + i, 17 + i) for i in range(16)], mat((ramp, step), "", 0.5), False)
    if kind == "backcap":
        bill(1, 0)
        tube(mat((ramp, step), "", -1.4), arc(0, -28, HEAD + 12, 11, 8, 20, 160, 10), 1.4)
    else:
        bill(-1, 0)
        if kind == "stitched":
            # A curl of coloured thread on the front panel.
            def on(a, z):
                r = 37.2 - max(0, z - 16) * 0.42 - max(0, z - 26) * 0.5
                return (r * math.sin(math.radians(a)), 4 - r * 0.965 * math.cos(math.radians(a)), HEAD + z)

            curl = lambda r, turn, n: [on(1.7 * (r - k * r / n * 0.75) * math.cos(turn + k * 0.62), 24 + 0.78 * (r - k * r / n * 0.75) * math.sin(turn + k * 0.62)) for k in range(n)]
            tube(mat(("red", 2)), curl(11, 0.4, 13), 2.2)
            tube(mat(("mango", 4)), curl(11.6, 3.4, 9), 1.5)
            for q, z, c in ((-20, 18, ("mango", 4)), (-14, 31, ("moss", 4)), (17, 17, ("red", 2)), (19, 27, ("moss", 4)), (0, 24, ("mango", 4))):
                ball(mat(c), *on(q, z), 2.3)
        if kind == "trucker":
            loft(mat(("wall", 4)), [(HEAD + 14, 36.8, 35.6, 3.6), (HEAD + 24, 34.6, 34, 3.6), (HEAD + 33, 28, 27.4, 4)], 228, 312, 1)
            ball(mat(("red", 2)), 0, -31, HEAD + 24, 5)


def glasses(look):
    if "glasses" not in look:
        return
    kind, ramp, step = look["glasses"]
    m = mat((ramp, step))
    y = lambda x: 2 - (RY + 2.4) * math.sqrt(max(0.1, 1 - (x / (RX + 2)) ** 2))
    z = HEAD - 4
    for s in (-1, 1):
        cx = s * 13.4
        if kind == "round":
            ring = [(cx + 9.2 * math.cos(a), 9 * math.sin(a)) for a in [q * math.tau / 24 for q in range(24)]]
        else:
            ring = [(cx + 10 * abs(math.cos(a)) ** 0.45 * math.copysign(1, math.cos(a)), (7.4 if kind == "square" else 7) * abs(math.sin(a)) ** 0.5 * math.copysign(1, math.sin(a)) + (0 if kind == "square" else s * 0)) for a in [q * math.tau / 28 for q in range(28)]]
        if kind in ("shades", "wrap"):
            lens = mat(look["lens"], "", -0.2)
            n = len(ring)
            mesh([(x, y(x) - 0.6, z + q) for x, q in ring], [tuple(range(n))], lens, False)
            mesh([(cx - 6, y(cx - 6) - 1.2, z - 3), (cx - 3, y(cx - 3) - 1.2, z - 3), (cx + 3, y(cx + 3) - 1.2, z + 5), (cx, y(cx) - 1.2, z + 5)], [(0, 1, 2, 3)], mat(look["lens"], "", 2.2), False)
        tube(m, [(x, y(x), z + q) for x, q in ring], 0.95 if kind != "shades" else 1.3, True)
        tube(m, [(s * 23, y(s * 23), z + 1), (s * 33, -4, z + 2), (s * 35, 4, z + 1)], 0.9)
    tube(m, [(-4.4, y(4), z + 1), (0, y(0), z + 2), (4.4, y(4), z + 1)], 0.9)


def head_extras(look):
    for x in look.get("extras", []):
        for s in (-1, 1):
            ear = (s * (RX + 2), 3, HEAD - 14)
            if x == "studs":
                ball(mat(("white", 3)), ear[0], ear[1] - 3, ear[2], 1.8)
            elif x == "hoops":
                tube(mat(("mango", 4)), arc(ear[0] + s, ear[1] - 3, ear[2] - 4, 4.6, 5.4, 0, 360, 16), 1.0, True)
            elif x == "earphones":
                ball(mat(("white", 3)), ear[0] - s, ear[1] - 5, ear[2] + 6, 2.4)
                tube(mat(("white", 2)), [(ear[0] - s, -3, ear[2] + 4), (s * 31, -10, HEAD - 38), (s * 12, -24, HEAD - 62), (0, -26, HEAD - 84)], 0.7)
            elif x == "headset":
                lathe(mat(("pink", 2)), s * 36, 3, HEAD - 12, [(2, 0), (6, 3), (7, 8), (6, 14), (2, 17)])
        if x == "headset":
            tube(mat(("stone", 1)), arc(0, 4, HEAD - 2, 38, 43, 0, 180, 24), 2.2)
            tube(mat(("stone", 1)), [(-36, 0, HEAD - 10), (-30, -22, HEAD - 22), (-14, -31, HEAD - 22)], 1.0)
            ball(mat(("ink", 0)), -13, -31, HEAD - 22, 2.2)
        elif x == "flower":
            c = scalp(-62, 52, 1.2)
            for i in range(6):
                a = i * math.tau / 6
                ball(mat(("white", 3)), c[0] + 5 * math.cos(a), c[1] - 2, c[2] + 5 * math.sin(a), 3.6, 1)
            ball(mat(("mango", 3)), c[0], c[1] - 5, c[2], 2.8)
        elif x == "band":
            tube(mat(("red", 2), "cloth-rib"), [scalp(p, 50 + abs(p) * 0.35, 1.17) for p in range(-96, 97, 12)], 4)


# Clothes ------------------------------------------------------------------------------------------------------
def torso_rows(w, grow=0.0):
    g = grow
    if relaxed:
        # Broad, rounded shoulders over a narrower waist.
        shape = [(-6, 0.84, 20), (10, 0.82, 20), (28, 0.85, 21), (44, 0.95, 22.5), (56, 1.0, 22), (66, 0.96, 19), (72, 0.8, 15.5), (77, 0.46, 12), (80, 0.29, 10)]
        return [(z, w * k + g, d + g, 3) for z, k, d in shape]
    return [(-6, w * 0.92 + g, 21 + g, 3), (18, w * 0.93 + g, 21 + g, 3), (40, w * 0.98 + g, 22 + g, 3), (58, w + g, 22 + g, 3), (68, w * 0.92 + g, 19 + g, 3), (74, w * 0.66 + g, 14 + g, 3), (78, w * 0.4 + g, 11 + g, 3), (80, 9 + g, 9 + g, 3)]


def front(w, x, z, off=1.0):
    """Just in front of the chest."""
    rows = torso_rows(w)
    for (z0, a, b, y), (z1, c, d, _) in zip(rows, rows[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            rx, ry = a + (c - a) * t, b + (d - b) * t
            return (x, y - ry * math.sqrt(max(0.02, 1 - (x / rx) ** 2)) - off, z)
    return (x, -22, z)


def patch(m, w, points, off=1.2, bias=0.0):
    """A flat piece of cloth lying on the chest."""
    fine = []
    for (a, b), (c, d) in zip(points, points[1:] + points[:1]):
        fine += [(a + (c - a) * t / 4, b + (d - b) * t / 4) for t in range(4)]
    mx, mz = sum(p[0] for p in fine) / len(fine), sum(p[1] for p in fine) / len(fine)
    v = [front(w, mx, mz, off)] + [front(w, x, z, off) for x, z in fine]
    n = len(fine)
    mesh(v, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], m, False, bias)


def build_of(look):
    return {"slim": 33, "broad": 43, "kid": 30}.get(look.get("build"), 37)


OPEN = ("jacket", "blazer", "cardigan", "puffer")
BARE = ("tee", "polo", "apron", "blouse")


def cloth_of(look):
    kind = look["top"][0]
    texture = {"plaid": "cloth-plaid", "puffer": "cloth-puff", "cardigan": "cloth-knit", "hoodie": "cloth", "silk": "cloth-silk"}.get(kind, "cloth")
    if look.get("print") in ("stripes", "flowers", "bamboo", "dots", "check"):
        texture = "cloth-" + look["print"]
    return mat(look["top"][1:], texture)


def body(look):
    kind, ramp, step = look["top"]
    w, m = build_of(look), cloth_of(look)
    skin = f"skin{max(1, min(5, look['skin']))}:5.2:"
    lighter = mat((ramp, step), "cloth", 0.8)
    trim = mat(look["trim"], "") if "trim" in look else lighter
    lathe(skin, 0, 3, 72, [(10, 0), (9.4, 8), (9.6, 18)])
    if kind in OPEN:
        shirt = mat(look.get("shirt", ("white", 2)), "cloth")
        loft(shirt, torso_rows(w, -1.5))
        gap = {"cardigan": 17, "blazer": 15}.get(kind, 13)
        loft(m, torso_rows(w, 0.4)[: 8 if relaxed else 7], 270 + gap, 630 - gap, 2.4)
        if "tie" in look:
            t = mat(look["tie"], "", 0.8)
            patch(t, w, [(-3, 72), (3, 72), (5, 34), (0, 24), (-5, 34)], 1)
            if "tie-dots" in look:
                for z, x in ((66, -1.4), (59, 1.6), (52, -1.8), (45, 1.4), (37, -1.2)):
                    ball(mat(look["tie-dots"]), *front(w, x, z, 2.2), 1.4)
            patch(mat(look["tie"], "", 1.6), w, [(-3.6, 77), (3.6, 77), (2.4, 71), (-2.4, 71)], 2.4)
        else:
            tube(mat(look.get("shirt", ("white", 2)), "", 0.9), arc(0, 2, 77, 11, 0.1, 180, 360, 14, 12), 1.8)
        for s in (-1, 1):
            if kind == "blazer":
                patch(lighter, w, [(s * 9, 78), (s * 18, 74), (s * 22, 58), (s * 17, 55), (s * 19, 51), (s * 9, 26), (s * 7, 50)], 4)
            elif kind == "cardigan":
                tube(lighter, [front(w, s * (9 + i * 0.6), 74 - i * 9, 3) for i in range(9)], 2.4)
            else:
                patch(trim, w, [(s * 6, 82), (s * 17, 77), (s * 19, 66), (s * 9, 62)], 5)
                tube(mat((ramp, step), "", -1.2), [front(w, s * 9, 62 - i * 9, 3) for i in range(8)], 0.6)
        if "hood" in look:
            tube(mat(look["hood"], "cloth"), arc(0, 6, 76, 23, 0.1, 150, 390, 22, 17), 6.5)
        for s in (-1, 1):
            tube(mat((ramp, step), "", -1.6), [front(w, s * (w * 0.5 + i * 2.2), 26 - i * 1.4, 3.2) for i in range(5)], 0.7)
        return
    loft(m, torso_rows(w))
    if kind in ("polo", "blouse", "silk", "plaid"):
        patch(skin, w, [(-6, 80), (6, 80), (0, 66)], 1)
        if relaxed:
            # One collar that stands round the neck and folds open at the front.
            loft(lighter, [(71, 21, 16, 2), (77, 16, 13.5, 2), (83, 12.6, 12, 3)], 270 + 24, 630 - 24, 2.6)
            for s in (-1, 1):
                patch(lighter, w, [(s * 7, 80), (s * 15, 75), (s * 18, 65), (s * 9, 60), (s * 3, 67)], 3.4)
        for s in () if relaxed else (-1, 1):
            patch(trim, w, [(s * 4, 83), (s * 15, 78), (s * 17, 68), (s * 7, 63), (s * 2, 68)], 2.6)
        tube(mat((ramp, step), "", -1.0), [front(w, 0, 64 - i * 8, 0.6) for i in range(8)], 0.7)
        for z in (60, 53) if kind == "polo" else (58, 45, 32, 19):
            ball(mat(("wall", 5)), *front(w, 2.6, z, 1.2), 1.5)
        if kind != "polo":
            patch(lighter, w, [(12, 55), (25, 55), (25, 42), (18.5, 38), (12, 42)], 1.4)
            tube(mat((ramp, step), "", -1.0), [front(w, 12 + i * 3.2, 52, 2) for i in range(5)], 0.6)
    elif kind == "hoodie":
        tube(lighter, arc(0, 4, 77, 19, 0.1, 150, 390, 22, 17), 6.4)
        for s in (-1, 1):
            tube(mat(("wall", 5)), [front(w, s * 6.5, 68 - i * 5, 3) for i in range(4 + (s > 0))], 1.0)
        patch(mat((ramp, step), "cloth", -0.7), w, [(-15, 28), (15, 28), (22, 6), (-22, 6)], 1.6)
    else:
        tube(lighter, arc(0, 2, 77.5, 11.5, 0.1, 160, 380, 16, 12.5), 2)
    if kind == "apron":
        bib = mat(look["trim"], "cloth")
        patch(bib, w, [(-17, 58), (17, 58), (21, 30), (24, -4), (-24, -4), (-21, 30)], 2)
        patch(mat(look["trim"], "", -0.8), w, [(-10, 26), (10, 26), (10, 10), (-10, 10)], 3)
        for s in (-1, 1):
            tube(bib, [front(w, s * 15, 57, 2), front(w, s * 14, 68, 2.4), (s * 12, 0, 80)], 1.8)


def prints(look):
    kind, w = look.get("print"), build_of(look)
    if kind == "star":
        patch(mat(("mango", 4)), w, [((13 if i % 2 == 0 else 5.6) * math.sin(i * math.pi / 5), 44 + (13 if i % 2 == 0 else 5.6) * math.cos(i * math.pi / 5)) for i in range(10)], 1.6)
    elif kind == "sun":
        patch(mat(("red", 2)), w, [(14 * math.cos(math.radians(a)), 40 + 14 * math.sin(math.radians(a))) for a in range(0, 181, 18)], 1.6)
        for i in range(3):
            patch(mat(("red", 2)), w, [(-14 + i * 2, 37 - i * 5), (14 - i * 2, 37 - i * 5), (14 - i * 2, 35 - i * 5), (-14 + i * 2, 35 - i * 5)], 1.6)


def body_extras(look):
    w = build_of(look)
    for x in look.get("extras", []):
        if x == "lanyard":
            for s in (-1, 1):
                tube(mat(("red", 2)), [front(w, s * (11 - i * 1.7), 74 - i * 6, 2) for i in range(7)], 1.5)
            patch(mat(("white", 3)), w, [(-8, 34), (8, 34), (8, 12), (-8, 12)], 4)
            patch(mat(("blue", 3)), w, [(-5.6, 31), (1, 31), (1, 22), (-5.6, 22)], 5)
            patch(mat(("stone", 2)), w, [(-5.6, 18.6), (5.6, 18.6), (5.6, 16.6), (-5.6, 16.6)], 5)
        elif x == "headphones-neck":
            tube(mat(("ink", 1)), arc(0, 4, 78, 19, 0.1, 150, 390, 20, 17), 2.8)
            for s in (-1, 1):
                p = front(w, s * 15, 66, 5)
                disc(mat(("stone", 1)), p[0], p[1], p[2], 8, 5)
                disc(mat(("blue", 3)), p[0], p[1] - 1, p[2], 4.6, 1)
        elif x.startswith("guitar"):
            c = mat(("blue", 2) if x == "guitar-blue" else ("mango", 2))
            tube(mat(("cocoa", 1)), [front(w, 22 - i * 7, 70 - i * 11, 3) for i in range(7)], 2.6)
            tube(mat(("cocoa", 2)), [(26, 24, 30), (64, 24, 140)], 3)
            mesh([(60 + a, 22 + d, 138 + b) for d in (0, 4) for a, b in ((0, 0), (9, -3), (17, 20), (6, 24))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], c)
            for i in range(3):
                for s in (0, 1):
                    ball(mat(("white", 2)), 61 + i * 2 + s * 14, 22, 144 + i * 6, 1.8)
        elif x == "backpack":
            loft(mat(("teal", 2), "cloth"), [(-6, w + 4, 16, 24), (50, w + 3, 16, 24), (74, w - 4, 12, 24), (82, w - 16, 6, 24)])
            for s in (-1, 1):
                tube(mat(("teal", 3)), [front(w, s * (w * 0.55), 72, 1), front(w, s * w * 0.62, 50, 2), front(w, s * w * 0.7, 20, 2)], 2.6)
        elif x == "delivery":
            kit.box(mat(("moss", 2)), -w - 8, 22, 6, 2 * w + 16, 30, 84)
        elif x == "scarf":
            tube(mat(("red", 2), "cloth-rib"), arc(0, 3, 78, 16, 0.1, 0, 360, 24, 15), 6, True)
        elif x == "towel":
            t = mat(("white", 2), "cloth")
            tube(t, arc(0, 4, 78, 16, 0.1, 160, 380, 18, 15), 5)
            for s in (-1, 1):
                patch(t, w, [(s * 11, 78), (s * 23, 74), (s * 24, 36), (s * 12, 34)], 4)
                patch(mat(("blue", 2)), w, [(s * 12, 42), (s * 24, 44), (s * 24, 41), (s * 12, 39)], 5)
        elif x == "pearls":
            for i in range(11):
                a = math.radians(200 + i * 14)
                q = front(w, 15 * math.cos(a), 74 + 11 * math.sin(a), 2.4)
                ball(mat(("white", 3)), *q, 2.1)
        elif x == "bag":
            tube(mat(("cha", 2)), [front(w, 18 - i * 6.4, 74 - i * 10, 2.6) for i in range(8)], 1.8)
        elif x == "badge":
            patch(mat(("wall", 5)), w, [(14, 56), (27, 56), (27, 49), (14, 49)], 5)
            patch(mat(("ink", 1)), w, [(16, 53.4), (25, 53.4), (25, 51.8), (16, 51.8)], 6)
        elif x == "laptop":
            y = -34
            mesh([(8, y, 24), (58, y - 4, 30), (62, y + 2, -8), (12, y + 6, -8), (8, y + 3, 24), (58, y - 1, 30), (62, y + 5, -8), (12, y + 9, -8)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (0, 4, 7, 3), (1, 2, 6, 5)], mat(("stone", 3)))
            disc(mat(("white", 3)), 35, y - 4, 11, 9.4, 1)
            disc(mat(("wood", 2)), 35, y - 5, 11, 8, 1)
            disc(mat(("wood", 5)), 35, y - 6, 8.4, 4.4, 1)
            for s in (-1, 1):
                disc(mat(("ink", 0)), 35 + s * 3.6, y - 7, 13.4, 1.2, 1)
            disc(mat(("ink", 0)), 35, y - 7, 9.6, 1.4, 1)


def limb(m, points, r0, r1):
    n = len(points) - 1
    v, f, k = [], [], 12
    # Round joints: the limb is a chain of balls hidden inside tubes.
    path = []
    for (a, b, c), (d, e, g) in zip(points, points[1:]):
        path += [(a + (d - a) * t / 6, b + (e - b) * t / 6, c + (g - c) * t / 6) for t in range(6)]
    path.append(points[-1])
    lock_ = []
    for i, q in enumerate(path):
        t = i / (len(path) - 1)
        lock_.append((q, r0 + (r1 - r0) * t))
    for i, (q, r) in enumerate(lock_):
        a, b = lock_[max(0, i - 1)][0], lock_[min(len(lock_) - 1, i + 1)][0]
        from mathutils import Vector

        d = (Vector(b) - Vector(a)).normalized()
        s = d.cross(Vector((0, 1, 0.2))).normalized()
        u = s.cross(d)
        v += [tuple(Vector(q) + (s * math.cos(e * math.tau / k) + u * math.sin(e * math.tau / k)) * r) for e in range(k)]
    for i in range(len(lock_) - 1):
        f += [(i * k + e, i * k + (e + 1) % k, (i + 1) * k + (e + 1) % k, (i + 1) * k + e) for e in range(k)]
    f += [tuple(range(k))[::-1], tuple(range(len(v) - k, len(v)))]
    mesh(v, f, m, True)


def hand(look, x, y, z, side):
    m = mat(look["gloves"]) if "gloves" in look else f"skin{max(1, min(5, look['skin']))}:5.4:"
    ball(m, x, y, z, 7, 0.9)
    for i in range(4):
        limb(m, [(x + side * 3, y - 3, z + 4.6 - i * 3), (x + side * 8, y - 5.6, z + 4.4 - i * 3), (x + side * 11, y - 3, z + 4 - i * 3)], 1.9, 1.6)


def arm(look, side, elbow, wrist, hold=False):
    kind = look["top"][0]
    w, m = build_of(look), cloth_of(look)
    shoulder = (side * (w - 7), 3, 61)
    skin = f"skin{max(1, min(5, look['skin']))}:5.2:"
    slim = 0.86 if look.get("build") in ("slim", "kid") else 1
    ball(m, *shoulder, 10.6 * slim)
    if kind in BARE:
        half = tuple(shoulder[i] + (elbow[i] - shoulder[i]) * 0.62 for i in range(3))
        limb(skin, [shoulder, elbow, wrist], 8 * slim, 5.4 * slim)
        limb(m, [shoulder, half], 11 * slim, 11.6 * slim)
        limb(mat(look["top"][1:], "", 0.9), [tuple(shoulder[i] + (elbow[i] - shoulder[i]) * 0.56 for i in range(3)), half], 11.9 * slim, 12 * slim)
    else:
        limb(m, [shoulder, elbow, wrist], 11.4 * slim, 8.4 * slim)
        end = tuple(wrist[i] + (elbow[i] - wrist[i]) * 0.14 for i in range(3))
        limb(mat(look.get("trim", look["top"][1:]), "cloth-rib", 0.5), [end, wrist], 9 * slim, 8.8 * slim)
    for x, c in (("bracelet", ("mango", 4)), ("beads", ("cocoa", 2))):
        if x in look.get("extras", []) and side < 0:
            q = tuple(wrist[i] + (elbow[i] - wrist[i]) * 0.1 for i in range(3))
            ball(mat(c), *q, 9.6 * slim, 0.5)
    if hold:
        hand(look, *wrist, -side)
    else:
        hand(look, *wrist, -side)


def soft(points, rounds=3):
    """Rounds the corner of a bent arm or leg."""
    for _ in range(rounds):
        cut = [points[0]]
        for a, b in zip(points, points[1:]):
            cut += [tuple(a[i] + (b[i] - a[i]) * t for i in range(3)) for t in (0.25, 0.75)]
        points = cut + [points[-1]]
    return points


def along(points, t0, t1):
    n = len(points) - 1
    return points[round(n * t0) : round(n * t1) + 1]


def open_hand(look, wrist, way, flat):
    """A relaxed hand. `way` is where it points and `flat` the direction its fingers lie side by side."""
    from mathutils import Vector

    m = mat(look["gloves"]) if "gloves" in look else f"skin{max(1, min(5, look['skin']))}:5.4:"
    d, f = Vector(way).normalized(), Vector(flat).normalized()
    p = Vector(wrist) + d * 5
    limb(m, [tuple(p - d * 5), tuple(p), tuple(p + d * 4)], 5.2, 6)
    for i in range(4):
        root = p + d * 5 + f * (i - 1.5) * 3.2
        tip = 9.5 - abs(i - 1.4) * 1.5
        limb(m, [tuple(root), tuple(root + d * tip * 0.6 + Vector((0, 0, 0.6))), tuple(root + d * tip - Vector((0, 0, 1.6)))], 2.1, 1.7)
    limb(m, [tuple(p - f * 4), tuple(p - f * 7.4 + d * 4), tuple(p - f * 6.6 + d * 8)], 2.2, 1.8)


def easy_arm(look, side, lean, elbow, wrist, fingers=None):
    """An arm that hangs from the shoulder and bends softly. Without `fingers` the hand is closed round something."""
    kind, w, m = look["top"][0], build_of(look), cloth_of(look)
    skin = f"skin{max(1, min(5, look['skin']))}:5.2:"
    slim = 0.88 if look.get("build") in ("slim", "kid") else 1.12 if look.get("build") == "broad" else 1
    shoulder = pose.put(lean, (side * (w - 5), 3, 57))
    path = soft([shoulder, elbow, wrist])
    ball(m, *shoulder, 11.6 * slim)
    if kind in BARE:
        limb(skin, path, 8.6 * slim, 5.6 * slim)
        # Short sleeves stand away from the arm and end in a turned hem.
        limb(m, along(path, 0, 0.36), 11.4 * slim, 12.2 * slim)
        limb(mat(look["top"][1:], "", 1.1), along(path, 0.33, 0.37), 12.5 * slim, 12.6 * slim)
    else:
        limb(m, path, 12.2 * slim, 8.6 * slim)
        limb(mat(look.get("trim", look["top"][1:]), "cloth-rib", 0.5), along(path, 0.88, 1), 9.2 * slim, 9 * slim)
    if fingers:
        open_hand(look, wrist, *fingers)
    else:
        hand(look, *wrist, -side)


def easy_legs(look):
    """Seated with the knees apart and one foot a little ahead."""
    m = "blue:3.8:cloth-denim" if look["top"][1] != "blue" else "wall:4.6:cloth"
    shoe = "white:6:" if look["top"][1] != "white" else "red:4.4:"
    for s in (-1, 1):
        step = -4 if s > 0 else 3
        limb(m, soft([(s * 11, 6, 4), (s * 17, -34, 7), (s * 15, -32 + step, -50)], 2), 14.5, 9)
        limb("white:4.6:", [(s * 15, -32 + step, -47), (s * 15, -32 + step, -56)], 6.6, 6.6)
        mesh_shoe(shoe, s * 15, -38 + step, -67)


def shift(names, m):
    from mathutils import Matrix

    for name in names:
        bpy.data.objects[name].data.transform(Matrix(m.tolist()))


def sculpt_relaxed(look, out):
    """The same shots as below, for people who lean, rest and slouch."""
    global relaxed
    relaxed = True
    name = look["name"]
    worn = {**look, "extras": [x for x in look.get("extras", []) if x != "laptop" and not x.startswith("guitar")]}

    def fresh():
        clear(objects())
        kit.MATERIALS.clear()

    lean, turned, tipped = pose.counter(yaw_of(look))
    across = ((52, -14, 12), (4, -37, -3), ((-1, -0.16, 0), (0, -0.3, 1)))
    arms = {
        "arm-lean": (1, *across),
        "arm-rest": (-1, (-55, -4, 28), (-37, -31, -1), ((0.35, -1, -0.25), (1, 0.3, 0))),
        "arm-hold": (-1, (-54, -12, 22), (-17, -36, 42)),
        "arm-sip": (-1, (-55, -22, 42), (-13, -42, 82)),
    }
    # Some people have a habit at the counter.
    habit = {
        "chin": ((-42, -30, 6), (3, -43, 69), ((0.1, 0.05, 1), (1, 0, -0.3))),
        "mouth": ((-46, -30, 8), (-11, -48, 82), ((1, 0, 0.2), (-0.2, 0, 1))),
        "folded": ((-52, -16, 12), (8, -44, 4), ((1, 0.1, 0), (0, -0.3, 1))),
    }.get(look.get("pose"))
    if habit:
        arms["arm-rest"] = (-1, *habit)
    for shot in ("body", "head", *arms):
        fresh()
        if shot == "body":
            body(worn)
            prints(worn)
            body_extras(worn)
            shift(objects(), turned @ lean)
        elif shot == "head":
            head(look, random.Random(name))
            shift(objects(), tipped)
        else:
            side, *bend = arms[shot]
            easy_arm(look, side, lean, *bend)
            shift(objects(), turned)
        capture(out / f"{name}-{shot}", LEANING, SUNS, PITCH, 3)
    for facing in "rlb":
        lean, turned, tipped = pose.seat(facing)
        for act in ("sit", "sip") if facing != "b" else ("sit",):
            fresh()
            head(look, random.Random(name))
            shift(objects(), tipped)
            done = objects()
            body(worn)
            prints(worn)
            body_extras(worn)
            shift(objects() - done, lean)
            easy_legs(look)
            near = -1 if facing == "r" else 1
            # The far hand lies on the knee. The near one keeps the drink.
            easy_arm(look, -near, lean, (-near * 47, -4, 30), (-near * 21, -22, 22), ((near * 0.25, -1, -0.12), (1, 0, 0)))
            low, up = ((near * 52, -14, 30), (near * 15, -41, 32)), ((near * 54, -28, 48), (near * 9, -48, 82))
            easy_arm(look, near, lean, *(low if act == "sit" else up))
            if facing != "b":
                x, y, z = (near * 5, -52, 80) if act == "sip" else (near * 7, -50, 30)
                lathe("tea:5:", x, y, z, [(6, 0), (8, 18)])
                lathe("white:7:", x, y, z + 18, [(8.4, 0), (8.4, 3)])
            shift(objects() - done, turned)
            for o in objects():
                bpy.data.objects[o].data.transform(__import__("mathutils").Matrix.Scale(pose.SEATED, 4))
            capture(out / f"{name}-{act}-{facing}", (-34, -40, 68, 108), SUNS, kit.PITCH, 4)
    relaxed = False


def face_shape(look):
    """The bare head: a soft egg with a small chin, ears and a hint of a nose."""
    m = f"skin{max(1, min(5, look['skin']))}:5.6:"
    v, f, n, k = [], [], 22, 40
    for i in range(n + 1):
        t = math.pi * i / n
        z = -math.cos(t)
        r = math.sin(t) ** 0.86
        jaw = 1 - 0.13 * max(0, -z) ** 1.4
        for a in range(k):
            e = a * math.tau / k
            v.append((RX * r * jaw * math.cos(e), 2 + RY * r * jaw * math.sin(e), HEAD + RZ * z * (1 if z > 0 else 0.97)))
    for i in range(n):
        f += [(i * k + a, i * k + (a + 1) % k, (i + 1) * k + (a + 1) % k, (i + 1) * k + a) for a in range(k)]
    mesh(v, f, m, True)
    ball(m, 0, 2 - RY, HEAD - 11, 2.9, 0.8, bias=0.4)
    for s in (-1, 1):
        ob = ball(m, s * (RX + 0.6), 4, HEAD - 5, 6.4, 1.25)
        ball(m, s * (RX + 2.6), 1.6, HEAD - 5, 3, 1.3, bias=-1.4)


def head(look, rnd):
    face_shape(look)
    skull = objects()
    hair(look, rnd)
    if "hat" in look:
        # Hair stays inside a hat.
        for name in objects() - skull:
            for q in bpy.data.objects[name].data.vertices:
                if q.co.z > HEAD + 9:
                    r = math.hypot(q.co.x, q.co.y - 4)
                    k = min(1, 30 * math.sqrt(max(0.05, 1 - ((q.co.z - HEAD - 9) / 36) ** 2)) / max(r, 1e-3))
                    q.co.x, q.co.y, q.co.z = q.co.x * k, 4 + (q.co.y - 4) * k, min(q.co.z, HEAD + 34)
    glasses(look)
    hat(look)
    head_extras(look)


def legs(look):
    """Seated: thighs forward, shins down."""
    m = {"ink": "blue:3.6:cloth-denim", "blue": "wall:4.6:cloth", "stone": "blue:3.0:cloth-denim"}.get(look["top"][1], ("blue:4.0:cloth-denim", "brown:3.6:cloth", "slate:3.2:cloth", "blue:2.8:cloth-denim")[look["skin"] % 4])
    shoe = "white:6:" if look["top"][1] != "white" else "red:4.4:"
    for s in (-1, 1):
        x = s * 13
        limb(m, [(x, 4, 2), (x * 1.05, -34, 4), (x, -37, -32), (x, -34, -62)], 14, 9.4)
        limb("white:4.6:", [(x, -34, -60), (x, -34, -68)], 7, 7)
        mesh_shoe(shoe, x, -39, -80)


def mesh_shoe(m, x, y, z):
    ob = ball(m, x, y, z + 8, 11, 0.75)
    for q in ob.data.vertices:
        q.co.y = y + (q.co.y - y) * 1.45
        q.co.z = max(q.co.z, z + 1)
    kit.box("white:7:", x - 10, y - 14, z, 20, 28, 3)


TILT = -15


def tilt(names):
    """Seated people look up a little, or we would only see their hair."""
    from mathutils import Matrix

    t = Matrix.Translation((0, 2, HEAD - 20)) @ Matrix.Rotation(math.radians(TILT), 4, "X") @ Matrix.Translation((0, -2, 20 - HEAD))
    for name in names:
        bpy.data.objects[name].data.transform(t)


def turn(names, degrees, about=(0, 2), scale=1.0, shift=(0, 0, 0)):
    from mathutils import Matrix

    r = Matrix.Translation((about[0], about[1], 0)) @ Matrix.Rotation(math.radians(degrees), 4, "Z") @ Matrix.Translation((-about[0], -about[1], 0))
    t = Matrix.Translation(shift) @ Matrix.Scale(scale, 4) @ r
    for name in names:
        bpy.data.objects[name].data.transform(t)


def objects():
    return {o.name for o in bpy.data.objects if o.type == "MESH"}


def clear(names):
    for name in names:
        bpy.data.objects.remove(bpy.data.objects[name])


# Each pose: where the head looks, where the body faces, and where elbows and wrists go.
def yaw_of(look):
    return 15 if sum(map(ord, look["name"])) % 2 else -15


def main():
    out, part, parts = Path(sys.argv[-3]), int(sys.argv[-2]), int(sys.argv[-1])
    only = __import__("os").environ.get("ONLY", "").split()
    out.mkdir(parents=True, exist_ok=True)
    reset()
    for look in [l for i, l in enumerate(everyone()) if i % parts == part and (not only or l["name"] in only)]:
        name = look["name"]
        if look.get("easy"):
            sculpt_relaxed(look, out)
            continue
        yaw = yaw_of(look)
        shots = [("body", None), ("head", None), ("arm-rest", None), ("arm-hold", None), ("arm-sip", None)]
        for shot, _ in shots:
            clear(objects())
            kit.MATERIALS.clear()
            rnd = random.Random(name)
            if shot == "body":
                body(look)
                prints(look)
                body_extras(look)
                w = build_of(look)
                arm(look, 1, (w + 9, 0, 28), (w + 1, -14, -4))
                turn(objects(), yaw * 0.5)
            elif shot == "head":
                head(look, rnd)
                turn(objects(), yaw)
            else:
                w = build_of(look)
                elbow, wrist = {"arm-rest": ((-w - 9, 0, 28), (-w - 1, -14, -4)), "arm-hold": ((-w - 10, -4, 30), (-17, -36, 42)), "arm-sip": ((-w - 15, -14, 44), (-13, -42, 82))}[shot]
                arm(look, -1, elbow, wrist, True)
                turn(objects(), yaw * 0.5)
            capture(out / f"{name}-{shot}", BUST, SUNS, PITCH, 3)
        for facing, spin in (("r", 52), ("l", -52), ("b", 142)):
            for act in ("sit", "sip") if facing != "b" else ("sit",):
                clear(objects())
                kit.MATERIALS.clear()
                head(look, random.Random(name))
                tilt(objects())
                turn(objects(), -spin * 0.35 if facing != "b" else -20)
                top = objects()
                body(look)
                prints(look)
                body_extras({**look, "extras": [x for x in look.get("extras", []) if x not in ("laptop",) and not x.startswith("guitar")]})
                legs(look)
                w = build_of(look)
                near = -1 if facing == "r" else 1
                arm(look, -near, (-near * (w + 7), -8, 30), (-near * 18, -40, 24))
                arm(look, near, *(((near * (w + 7), -8, 30), (near * 18, -40, 24)) if act == "sit" else ((near * (w + 8), -22, 46), (near * 9, -45, 84))))
                if facing != "b":
                    side = near if act == "sip" else -near
                    x, y, z = (near * 5, -50, 84) if act == "sip" else (side * 9, -52, 24)
                    lathe(("tea:5:", "grass:5:", "pink:6:")[len(name) % 3], x, y, z, [(6, 0), (8, 18)])
                    lathe("white:7:", x, y, z + 18, [(8.4, 0), (8.4, 3)])
                turn(objects(), spin, (0, 0), SMALL)
                capture(out / f"{name}-{act}-{facing}", (-34, -36, 68, 104), SUNS, kit.PITCH, 4)


if __name__ == "__main__":
    main()
