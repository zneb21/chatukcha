"""How customers carry themselves. Used by the sculptor (folk.py) and by the painter (figure.py), so faces land on heads."""
import math

import numpy as np

HEAD = 115
SEATED = 0.44
NOD = 11


def move(x=0, y=0, z=0):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


def spin(axis, degrees, about=(0, 0, 0)):
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    r = np.eye(4)
    i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    r[i, i], r[i, j], r[j, i], r[j, j] = c, -s, s, c
    return move(*about) @ r @ move(*(-v for v in about))


def put(m, p):
    return tuple((m @ np.array([*p, 1.0]))[:3])


def counter(yaw):
    """At the counter: weight on one arm, chest a little forward, head tipped the other way."""
    lean = spin("y", 4) @ spin("x", 5)
    turn = spin("z", yaw * 0.5, (0, 2, 0))
    neck = np.array(put(turn @ lean, (0, 3, 78))) - np.array(put(turn, (0, 3, 78)))
    head = move(*neck) @ spin("z", yaw, (0, 2, 0)) @ spin("y", -5, (0, 2, HEAD - 34))
    return lean, turn, head


def seat(facing, nod=0):
    """On a chair: back a little rounded, face up so that hair does not hide it. `nod` tips the head down."""
    way = {"r": 52, "l": -52, "b": 142}[facing]
    lean = spin("x", 7)
    neck = np.array(put(lean, (0, 3, 78))) - np.array((0, 3, 78))
    look = -way * 0.35 if facing != "b" else -20
    head = spin("z", way) @ move(*neck) @ spin("z", look, (0, 2, 0)) @ spin("x", nod - 15, (0, 2, HEAD - 20))
    return lean, spin("z", way), head
