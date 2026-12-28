"""Customers, painted from the waist up. Each one is a list of choices; the drawing code gives them one hand and one light.

A person exports as a body, a head, and one small overlay per expression, plus two arm poses for holding and sipping.
"""
import importlib.util
import math
from pathlib import Path

import numpy as np

from paint import Canvas, grow, move, shrink, smooth, value_noise

ROOT = Path(__file__).resolve().parents[2]
W, H = 140, 184
CX = 70
FACES = ["neutral", "blink", "talk", "happy", "laugh", "unsure", "sad", "wow", "sip"]


class Person(Canvas):
    def __init__(self, look):
        super().__init__(W, H, sum(map(ord, look["name"])))
        self.look = look
        self.build = look.get("build", "regular")
        self.kid = self.build == "kid"
        self.s = {"slim": 33, "regular": 38, "broad": 48, "kid": 27}[self.build]
        self.fw = {"slim": 19, "regular": 20, "broad": 23, "kid": 20}[self.build]
        self.hy = 66 if not self.kid else 98  # middle of the face
        self.sy = self.hy + 44 if not self.kid else self.hy + 36  # shoulder line
        self.skin = look.get("skin", 3)

    def at(self, points, dx=0, dy=0):
        return [(CX + x + dx, self.hy + y + dy) for x, y in points]

    # Hair ----------------------------------------------------------------------------------------------------
    def hair(self, mask, seed=0, shine=True, flow=0.0):
        ramp, step = self.look["hair"]
        self.fill(mask, ramp, step)
        n = value_noise(H, W, 3.2, 26, 50 + seed)
        lean = np.clip(self.xx + (self.yy - self.hy) * flow, 0, W - 1).astype(int)
        strands = n[self.yy, lean]
        self.shade(mask & (strands > 0.7), 0.8)
        self.shade(mask & (strands < 0.27), -0.9)
        self.shade(mask & ~move(mask, 2, 2), 0.7)
        self.shade(mask & ~move(mask, -3, -2), -0.8)
        if shine:
            band = np.abs(self.yy - (self.hy - 21 + ((self.xx - CX + 5) / 13.0) ** 2)) < 1.7
            self.shade(mask & band & (strands > 0.4) & (self.xx < CX + 15), 1.3)

    def hair_back(self):
        style, fw = self.look.get("style", "short"), self.fw
        P = lambda pts: self.blob(self.at(pts))
        m = None
        if style == "long":
            m = P([(-fw - 4, -14), (-fw - 8, 18), (-fw - 9, 52), (-fw - 2, 74), (-6, 66), (6, 66), (fw + 4, 74), (fw + 10, 50), (fw + 8, 16), (fw + 4, -14), (0, -30)])
        elif style == "wavy-long":
            m = P([(-fw - 5, -12), (-fw - 11, 6), (-fw - 7, 22), (-fw - 13, 38), (-fw - 6, 54), (-8, 50), (8, 50), (fw + 8, 54), (fw + 12, 36), (fw + 7, 22), (fw + 11, 6), (fw + 4, -14), (0, -30)])
        elif style == "bob":
            m = P([(-fw - 5, -14), (-fw - 8, 8), (-fw - 7, 25), (-fw + 4, 29), (fw - 4, 29), (fw + 8, 25), (fw + 8, 8), (fw + 4, -14), (0, -30)])
        elif style in ("bun", "topbun"):
            y = -36 if style == "topbun" else -31
            m = self.oval(CX + (0 if style == "topbun" else 7), self.hy + y, 11, 9) | P([(-fw - 2, -10), (-fw - 2, 10), (fw + 2, 10), (fw + 2, -10), (0, -28)])
        elif style == "ponytail":
            m = P([(fw - 4, -20), (fw + 12, -16), (fw + 17, 6), (fw + 13, 32), (fw + 6, 44), (fw + 6, 22), (fw + 2, 2)])
        elif style == "braids":
            m = self.none()
            for sx in (-1, 1):
                for k in range(6):
                    m |= self.oval(CX + sx * (fw + 5), self.hy + 12 + k * 9, 6 - k * 0.4, 5.5)
        elif style in ("curly", "afro"):
            m = self.none()
            for a in np.linspace(math.pi * 0.92, math.pi * 2.08, 13):
                r = 25 if style == "curly" else 29
                m |= self.oval(CX + math.cos(a) * r, self.hy - 6 + math.sin(a) * (r - 1), 9, 9)
        if m is not None:
            self.hair(m, 1, shine=False)
            self.shade(m, -0.6)

    def hair_front(self):
        style, fw, hy = self.look.get("style", "short"), self.fw, self.hy
        P = lambda pts: self.blob(self.at(pts))
        top = [(-fw - 2, 1), (-fw - 4, -14), (-14, -29), (2, -36), (17, -28), (fw + 4, -13), (fw + 2, 1)]
        flow = 0.0
        if style == "none":
            return
        if style in ("short", "neat"):
            m = P(top + [(fw - 2, -9), (13, -15), (2, -13), (-10, -17), (-fw + 2, -9)])
        elif style == "fringe":
            m = P(top + [(fw - 1, -6), (12, -4), (7, -7), (1, -3), (-5, -6), (-11, -3), (-fw + 1, -5)])
            flow = 0.3
        elif style == "wavy":
            m = P([(-fw - 4, 8), (-fw - 7, -8), (-18, -31), (-3, -35), (2, -30), (14, -35), (fw + 5, -20), (fw + 6, 6), (fw, 4), (fw - 2, -8), (9, -18), (-1, -24), (-9, -14), (-fw + 1, -4)])
            flow = -0.5
        elif style == "swept":
            m = P([(-fw - 2, 0), (-fw - 4, -15), (-13, -32), (8, -37), (fw + 2, -28), (fw + 4, -12), (fw + 2, 0), (fw - 2, -10), (12, -20), (-4, -17), (-fw + 2, -10)])
            flow = 0.8
        elif style == "slick":
            m = P([(-fw - 1, -4), (-fw - 2, -17), (-10, -32), (10, -33), (fw + 2, -18), (fw + 1, -4), (fw - 2, -14), (8, -21), (-8, -21), (-fw + 2, -14)])
            flow = -0.9
        elif style in ("long", "wavy-long", "bob"):
            m = P([(-fw - 4, 20), (-fw - 6, -8), (-14, -29), (1, -36), (16, -29), (fw + 6, -8), (fw + 4, 20), (fw, 4), (fw - 4, -12), (3, -25), (-7, -16), (-fw + 1, -2), (-fw + 1, 10)])
            flow = -0.3
        elif style in ("bun", "topbun", "ponytail", "braids"):
            m = P(top + [(fw - 2, -10), (10, -20), (0, -22), (-10, -18), (-fw + 1, -9)])
            flow = 0.6 if style != "braids" else 0
        elif style in ("curly", "afro"):
            m = self.none()
            for a in np.linspace(math.pi * 1.06, math.pi * 1.94, 9):
                m |= self.oval(CX + math.cos(a) * (fw + 1), hy - 7 + math.sin(a) * 21, 7.5, 7)
            m |= P([(-fw, -14), (-10, -31), (10, -31), (fw, -14), (0, -18)])
        elif style == "mop":
            m = P(top[1:-1] + [(fw + 5, 4), (fw - 2, -3), (13, -8), (9, -2), (2, -8), (-4, -1), (-10, -7), (-15, -2), (-fw - 4, 4)])
        elif style == "balding":
            m = P([(-fw - 3, 4), (-fw - 5, -9), (-fw + 1, -20), (-fw + 3, -10), (-fw + 1, 2)]) | P([(fw + 3, 4), (fw + 5, -9), (fw - 1, -20), (fw - 3, -10), (fw - 1, 2)])
        elif style == "buzz":
            m = P([(-fw - 1, -4), (-fw - 1, -16), (-12, -28), (12, -28), (fw + 1, -16), (fw + 1, -4), (fw - 2, -13), (0, -19), (-fw + 2, -13)])
        # A hard shadow on the forehead keeps the hair from floating.
        self.shade(move(m, 1, 3) & ~m & self.face_mask, -0.9)
        self.hair(m, 2, flow=flow, shine=style not in ("curly", "afro", "buzz", "balding"))
        if style in ("curly", "afro"):
            for _ in range(46):
                ys, xs = np.nonzero(m)
                k = int(self.rng.integers(len(ys)))
                ring = self.oval(xs[k], ys[k], 3, 3) & ~self.oval(xs[k] + 1, ys[k] + 1, 2, 2) & m
                self.shade(ring, 0.8)

    # Head ----------------------------------------------------------------------------------------------------
    def face(self, mood):
        fw, hy, s = self.fw, self.hy, self.skin
        jaw = 26 if not self.kid else 22
        for sx in (-1, 1):
            ear = self.oval(CX + sx * (fw + 1), hy + 4, 4, 6)
            self.fill(ear, "skin", s - (0.5 if sx < 0 else 1.3))
            self.shade(self.oval(CX + sx * (fw + 1), hy + 4, 1.6, 3), -1)
        head = self.blob(self.at([(-fw + 1, -18), (-fw - 1, 2), (-fw + 2, 13), (-11, jaw - 4), (0, jaw), (11, jaw - 4), (fw - 2, 13), (fw + 1, 2), (fw - 1, -18), (0, -27)]))
        self.face_mask = head
        self.fill(head, "skin", s)
        # One clean shadow shape down the far side of the face.
        side = head & (self.xx > CX + fw - 7 + ((self.yy - hy) / 9.0) ** 2 * 0.4 - np.clip(self.yy - hy - 12, 0, 20) * 0.9)
        self.shade(side, -1 if s >= 2 else -0.6)
        self.shade(head & ~shrink(head) & (self.yy > hy + 6), -1.2)
        self.shade(self.oval(CX - 11, hy + 10, 4, 2) & head, 0.6)
        blush = (self.oval(CX - 12, hy + 12, 3.4, 1.6) | self.oval(CX + 11, hy + 12, 3.4, 1.6)) & head
        if mood in ("happy", "laugh", "wow", "sip") or self.look.get("blush"):
            self.fill(blush, "pink" if s >= 3 else "red", 2 if s >= 3 else 1)
        # Nose: a lit bridge and the shadow under it.
        self.shade(self.rect(CX - 1, hy + 4, CX, hy + 8), 0.7)
        self.shade(self.rect(CX + 1, hy + 5, CX + 2, hy + 8) | self.rect(CX - 1, hy + 9, CX + 2, hy + 9), -1.2)
        self.eyes(mood)
        self.mouth(mood)
        hair = self.look.get("beard")
        ramp = self.look["hair"][0]
        if hair == "moustache":
            self.shade(self.blob(self.at([(-7, 13), (0, 11), (7, 13), (6, 14), (0, 13), (-6, 14)])), -1.0)
        elif hair == "full":
            m = head & (self.yy > hy + 11 - np.abs(self.xx - CX) * 0.15) & ~self.oval(CX, hy + 16, 6, 3)
            self.fill(m, ramp, self.look["hair"][1])
            self.shade(m & (value_noise(H, W, 2, 3, 3) > 0.62), 0.8)
        elif hair == "handlebar":
            m = self.stroke(self.at([(-10, 14), (-5, 12), (0, 12), (5, 12), (10, 14)]), 3, True)
            self.fill(m, ramp, self.look["hair"][1])
            self.shade(m & ~move(m, 0, 1), 0.8)
        if self.look.get("age"):
            for sx in (-1, 1):
                self.shade(self.stroke(self.at([(sx * 6, 9), (sx * 9, 14)]), 1), -0.9)
                self.shade(self.stroke(self.at([(sx * 6, 7), (sx * 11, 8)]), 1), -0.7)

    def eyes(self, mood):
        hy = self.hy
        brow_ramp, brow_step = self.look["hair"]
        if self.look.get("style") == "none":
            brow_ramp, brow_step = "cocoa", 1
        big = 1 if self.kid else 0
        lash = self.look.get("lashes")
        for sx in (-1, 1):
            x = CX + sx * 9
            lift = {"happy": 1, "laugh": 2, "wow": 3, "unsure": 2 if sx > 0 else -1, "sad": 0}.get(mood, 0)
            tilt = {"sad": -2, "unsure": -1 if sx < 0 else 0, "wow": 0}.get(mood, 1)
            inner, outer = (x - sx * 4, hy - 7 - lift - (tilt < 0) * 2 + (tilt > 0) * 0), (x + sx * 5, hy - 7 - lift + (tilt < 0) * 1)
            self.fill(self.stroke([inner, (x, hy - 8 - lift), outer], 2 if self.look.get("brows") == "thick" else 1.6, True), brow_ramp, max(0, brow_step - 0.5))
            if mood in ("blink", "sip"):
                self.fill(self.stroke([(x - 4, hy + 2), (x, hy + 4), (x + 4, hy + 2)], 1, True), "ink", 1)
            elif mood in ("happy", "laugh"):
                self.fill(self.stroke([(x - 4, hy + 4), (x - 2, hy + 1), (x + 2, hy + 1), (x + 4, hy + 4)], 1.6), "ink", 1)
            else:
                tall = 4 + big if mood != "wow" else 5 + big
                white = self.oval(x, hy + 2, 4, tall - 1)
                self.fill(white, "white", 2)
                iris = self.oval(x + (0.5 if mood != "unsure" else 1.5), hy + 2, 2.2 if mood != "wow" else 1.8, tall - 1.2)
                self.fill(iris, *self.look.get("eyes", ("cocoa", 1)))
                self.fill(self.oval(x + (0.5 if mood != "unsure" else 1.5), hy + 1, 1, 1.6), "ink", 0)
                gx = round(x + (0 if mood != "unsure" else 1))
                self.fill(self.rect(gx - 1, hy, gx, hy + (0 if self.kid else 0)), "white", 3)
                lid = self.stroke([(x - 5, hy + 1), (x - 2, hy - tall + 2.6), (x + 2, hy - tall + 2.6), (x + 5, hy + 1)], 1)
                self.fill(lid, "ink", 1)
                if mood == "sad":
                    self.fill(self.rect(x - 4, hy - 1, x + 4, hy - 1), "skin", self.skin - 1)
            if lash:
                self.fill(self.stroke([(x + sx * 4, hy), (x + sx * 6, hy - 2)], 1), "ink", 1)

    def mouth(self, mood):
        y = self.hy + 16 - (1 if self.kid else 0)
        lip = self.look.get("lips")
        dark = ("berry", 0)
        if mood in ("neutral", "blink"):
            self.fill(self.stroke([(CX - 4, y), (CX, y + 1), (CX + 4, y - 1)], 1, True), "red" if lip else "skin", lip if lip else max(0, self.skin - 3))
            if lip:
                self.fill(self.rect(CX - 2, y + 1, CX + 2, y + 2), "red", lip)
        elif mood == "talk":
            m = self.oval(CX, y + 1, 4, 3)
            self.fill(m, *dark)
            self.fill(self.rect(CX - 3, y - 1, CX + 3, y - 1) & m, "white", 2)
            self.fill(self.rect(CX - 2, y + 3, CX + 2, y + 3), "red", 2)
        elif mood == "happy":
            self.fill(self.stroke([(CX - 7, y - 2), (CX - 4, y + 1), (CX, y + 2), (CX + 4, y + 1), (CX + 7, y - 2)], 1.5, True), "berry", 0)
        elif mood == "laugh":
            m = self.oval(CX, y - 2, 7, 7) & (self.yy >= y - 2)
            self.fill(m, *dark)
            self.fill(m & (self.yy <= y - 1), "white", 3)
            self.fill(m & self.oval(CX, y + 5, 4, 2), "red", 2.4)
        elif mood == "unsure":
            self.fill(self.stroke([(CX - 5, y + 1), (CX - 2, y - 1), (CX + 1, y + 1), (CX + 4, y - 1)], 1), "berry", 0)
        elif mood == "sad":
            self.fill(self.stroke([(CX - 5, y + 2), (CX, y - 1), (CX + 5, y + 2)], 1.4, True), "berry", 0)
        elif mood == "wow":
            self.fill(self.oval(CX, y + 1, 3, 4), *dark)
            self.fill(self.oval(CX, y + 3, 2, 1), "red", 2)
        elif mood == "sip":
            self.fill(self.oval(CX, y, 2, 1), "berry", 1)

    # Clothes -------------------------------------------------------------------------------------------------
    def body(self):
        s, y, k = self.s, self.sy, self.skin
        look = self.look
        neck_w = {"broad": 12, "kid": 7}.get(self.build, 9)
        neck = self.poly([(CX - neck_w, self.hy + 14), (CX + neck_w, self.hy + 14), (CX + neck_w + 2, y + 6), (CX - neck_w - 2, y + 6)])
        self.fill(neck, "skin", k - 0.6)
        self.shade(neck & (self.yy < self.hy + 34 - np.abs(self.xx - CX) * 0.5), -1)
        shape = self.blob([(CX - neck_w - 3, y - 6), (CX - s + 6, y + 1), (CX - s - 3, y + 14), (CX - s - 5, y + 46), (CX - s - 3, H + 14), (CX + s + 3, H + 14), (CX + s + 5, y + 46), (CX + s + 3, y + 14), (CX + s - 6, y + 1), (CX + neck_w + 3, y - 6), (CX, y - 1)])
        self.torso = shape
        kind, ramp, step = look["top"]
        self.cloth(shape, ramp, step, kind)
        getattr(self, "top_" + kind.replace("-", "_"))(shape, ramp, step, neck_w)

    def cloth(self, m, ramp, step, kind=""):
        s, y = self.s, self.sy
        self.fill(m, ramp, step)
        # Folds: long soft wedges from the shoulders and armpits.
        self.shade(m & (self.xx > CX + s * 0.62 + (self.yy - y) * 0.12), -0.9)
        self.shade(m & ~move(m, 3, 3), 0.7)
        for sx in (-1, 1):
            arm = self.stroke([(CX + sx * (s - 7), y + 22), (CX + sx * (s - 9), y + 44), (CX + sx * (s - 8), H)], 2, True)
            self.shade(arm & m, -1.4)
            if kind != "puffer":
                self.shade(self.stroke([(CX + sx * (s - 9), y + 24), (CX + sx * (s - 19), y + 33)], 3, False, 1) & m, -0.8)
                self.shade(self.stroke([(CX + sx * (s - 1), y + 40), (CX + sx * (s + 6), y + 45)], 2) & m, -0.8)
        self.shade(self.stroke([(CX - 13, y + 52), (CX - 3, y + 62), (CX - 1, H)], 3, True, 1) & m, -0.7)

    def neckline(self, depth, width, ramp="skin", step=None):
        y = self.sy
        m = self.blob([(CX - width, y - 9), (CX, y - 7), (CX + width, y - 9), (CX + width * 0.7, y + depth * 0.6), (CX, y + depth), (CX - width * 0.7, y + depth * 0.6)])
        self.fill(m, ramp, (self.skin if step is None else step) - (0.5 if ramp == "skin" else 0))
        if ramp == "skin":
            self.shade(m & (self.yy < self.hy + 34 - np.abs(self.xx - CX) * 0.5), -1)
        return m

    def top_tee(self, m, ramp, step, n):
        hole = self.neckline(7, n + 3)
        self.shade(grow(hole, 2) & ~hole & m, -0.8)
        self.print_(m)

    def print_(self, m):
        mark = self.look.get("print")
        y = self.sy
        if mark == "stripes":
            self.shade(m & ((self.yy - y) % 10 < 4), 1.6 if self.look["top"][2] < 3 else -1.6)
        elif mark == "flowers":
            for i in range(26):
                x, yy = int(self.rng.integers(CX - self.s, CX + self.s)), int(self.rng.integers(y + 10, H))
                f = (self.oval(x, yy, 3, 1) | self.oval(x, yy, 1, 3)) & m
                self.fill(f, ["pink", "mango", "white"][i % 3], 3)
                self.fill(self.rect(x, yy, x, yy) & m, "cha", 1)
        elif mark == "sun":
            self.fill(self.oval(CX, y + 36, 12, 12) & (self.yy < y + 38), "cha", 2)
            for k in range(3):
                self.fill(self.rect(CX - 12 + k * 2, y + 41 + k * 4, CX + 12 - k * 2, y + 42 + k * 4), "cha", 2)
        elif mark == "arcade":
            for r, row in enumerate(["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."]):
                for c, ch in enumerate(row):
                    if ch == "#":
                        self.fill(self.rect(CX - 11 + c * 2, y + 26 + r * 2, CX - 10 + c * 2, y + 27 + r * 2), "moss", 3)
        elif mark == "star":
            pts = [(CX + math.sin(a) * r, y + 36 - math.cos(a) * r) for i in range(10) for a, r in [(i * math.pi / 5, 13 if i % 2 == 0 else 5.5)]]
            self.fill(self.poly(pts), "mango", 3)

    def top_polo(self, m, ramp, step, n):
        self.neckline(9, n + 1)
        self.collar(ramp, step + 0.8, n, 14)
        self.shade(self.rect(CX - 3, self.sy + 9, CX + 3, self.sy + 34), 0.6)
        self.shade(self.rect(CX + 3, self.sy + 9, CX + 3, self.sy + 34), -1.4)
        for k in range(2):
            self.fill(self.rect(CX, self.sy + 16 + k * 10, CX + 1, self.sy + 17 + k * 10), "white", 1)

    def collar(self, ramp, step, n, drop):
        y = self.sy
        for sx in (-1, 1):
            flap = self.poly([(CX + sx * (n + 2), y - 10), (CX + sx * (n + 8), y - 2), (CX + sx * (n + 3), y + drop), (CX + sx * 1, y + 7)])
            self.fill(flap, ramp, step)
            self.outline(flap, ramp, step - 1.8, lit_gap=False)
            self.shade(flap & (self.xx < CX), 0.5)

    def top_blouse(self, m, ramp, step, n):
        self.neckline(13, n + 2)
        self.collar(ramp, step + 0.6, n, 12)
        self.shade(self.rect(CX, self.sy + 13, CX, H), -1.2)
        for k in range(5):
            self.fill(self.rect(CX + 2, self.sy + 18 + k * 13, CX + 3, self.sy + 19 + k * 13), "wall", 5)
        self.print_(m)

    def top_hoodie(self, m, ramp, step, n):
        y = self.sy
        hood = self.blob([(CX - n - 15, y + 2), (CX - n - 9, y - 12), (CX, y - 6), (CX + n + 9, y - 12), (CX + n + 15, y + 2), (CX + 9, y + 15), (CX, y + 18), (CX - 9, y + 15)])
        self.fill(hood, ramp, step + 0.4)
        self.outline(hood, ramp, step - 1.3, lit_gap=False)
        self.shade(hood & ~move(hood, 2, 2), 0.8)
        inner = self.neckline(8, n + 1, ramp, step - 1.4)
        self.fill(self.blob([(CX - n, y - 10), (CX, y - 8), (CX + n, y - 10), (CX, y + 3)]), "skin", self.skin - 1)
        for sx in (-1, 1):
            cord = self.stroke([(CX + sx * 6, y + 10), (CX + sx * 7, y + 22), (CX + sx * 6, y + 34)], 1, True)
            self.fill(cord, "white", 1)
            self.fill(self.rect(CX + sx * 6, y + 33, CX + sx * 6 + 1, y + 36), "stone", 3)
        pocket = self.stroke([(CX - 22, H), (CX - 17, y + 58), (CX + 17, y + 58), (CX + 22, H)], 1)
        self.shade(pocket & m, -1.3)
        self.print_(m & (self.yy > y + 22))

    def top_blazer(self, m, ramp, step, n):
        y = self.sy
        shirt, shade_ = self.look.get("shirt", ("white", 2))
        opening = self.poly([(CX - n - 4, y - 8), (CX + n + 4, y - 8), (CX + 3, H), (CX - 3, H)])
        self.fill(opening, shirt, shade_)
        self.shade(opening & (self.xx > CX + 3), -0.7)
        self.neckline(6, n + 1)
        tie = self.look.get("tie")
        self.collar(shirt, shade_ + 0.6, n - 1, 10)
        if tie:
            t = self.poly([(CX - 3, y + 6), (CX + 3, y + 6), (CX + 5, y + 44), (CX, y + 52), (CX - 5, y + 44)])
            self.fill(t, *tie)
            self.fill(self.poly([(CX - 4, y + 3), (CX + 4, y + 3), (CX + 2, y + 9), (CX - 2, y + 9)]), tie[0], tie[1] + 1)
            for x, yy in ((-1, 16), (2, 24), (-2, 32), (1, 40)):
                f = self.oval(CX + x, y + yy, 1.6, 1.6)
                self.fill(f, "lemon", 2)
                self.fill(self.rect(CX + x, y + yy, CX + x, y + yy), "cha", 2)
        for sx in (-1, 1):
            lapel = self.poly([(CX + sx * (n + 3), y - 9), (CX + sx * (n + 14), y + 6), (CX + sx * (n + 9), y + 14), (CX + sx * (n + 13), y + 19), (CX + sx * 3, y + 62), (CX + sx * (n - 1), y + 10)])
            self.fill(lapel, ramp, step + (0.6 if sx < 0 else 0))
            self.outline(lapel, ramp, step - 1.4, lit_gap=False)
        self.shade(self.stroke([(CX - 4, y + 62), (CX - 5, H)], 1), -1.4)
        self.fill(self.oval(CX + 7, y + 68, 1.5, 1.5), "mango" if ramp != "wall" else "wood", 2)

    def top_puffer(self, m, ramp, step, n):
        y = self.sy
        inner = self.look.get("hood", ("moss", 3))
        hood = self.blob([(CX - n - 16, y + 1), (CX - n - 12, y - 18), (CX, y - 8), (CX + n + 12, y - 18), (CX + n + 16, y + 1), (CX + 7, y + 16), (CX - 7, y + 16)])
        self.fill(hood, *inner)
        self.shade(hood & ~move(hood, 2, 2), 0.9)
        self.shade(hood & ~move(hood, -2, -2), -1.2)
        self.fill(self.blob([(CX - n, y - 12), (CX, y - 9), (CX + n, y - 12), (CX, y + 4)]), "skin", self.skin - 1)
        self.fill(self.rect(CX - 1, y + 14, CX + 1, H), inner[0], inner[1] - 1)
        for k in range(5):
            row = m & ~grow(hood, 1) & (np.abs(self.yy - (y + 14 + k * 16 + np.abs(self.xx - CX) * 0.12)) < 1)
            self.shade(row, -1.3)
            self.shade(move(row, 0, 2) & m & ~hood, 1.1)
        self.fill(self.stroke([(CX, y + 14), (CX, H)], 1), "mango", 2)

    def top_jacket(self, m, ramp, step, n):
        y = self.sy
        under = self.look.get("shirt", ("white", 2))
        opening = self.poly([(CX - n - 1, y - 8), (CX + n + 1, y - 8), (CX + 1, y + 34), (CX - 1, y + 34)])
        self.fill(opening, *under)
        self.neckline(4, n)
        for sx in (-1, 1):
            c = self.poly([(CX + sx * (n + 1), y - 13), (CX + sx * (n + 8), y - 4), (CX + sx * (n + 5), y + 8), (CX + sx * 2, y + 26), (CX + sx * (n - 2), y + 4)])
            self.fill(c, ramp, step + (0.7 if sx < 0 else 0.1))
            self.outline(c, ramp, step - 1.5, lit_gap=False)
        self.fill(self.rect(CX, y + 30, CX, H), "white", 1)
        self.fill(self.rect(CX - 1, y + 34, CX + 1, y + 38), "stone", 4)
        trim = self.look.get("trim")
        if trim:
            for sx in (-1, 1):
                band = self.stroke([(CX + sx * (n + 9), y + 3), (CX + sx * (self.s - 1), y + 12), (CX + sx * (self.s + 5), y + 50), (CX + sx * (self.s + 6), H)], 4, True)
                self.fill(band & m, *trim)

    def top_plaid(self, m, ramp, step, n):
        y = self.sy
        gx, gy = (self.xx - CX) % 14, (self.yy - y) % 14
        self.shade(m & (gx < 4), -1.0)
        self.shade(m & (gy < 4), -1.0)
        line = self.look.get("trim", ("mango", 3))
        self.fill(m & ((gx == 9) | (gy == 9)), *line)
        tee = self.blob([(CX - n - 3, y - 8), (CX + n + 3, y - 8), (CX + 11, y + 26), (CX + 13, H + 10), (CX - 13, H + 10), (CX - 11, y + 26)])
        self.cloth(tee, *self.look.get("shirt", ("white", 2)))
        self.neckline(6, n + 2)
        self.shade(grow(tee, 1) & ~tee & m, -1.5)
        self.print_(tee & (self.yy > y + 16))

    def top_cardigan(self, m, ramp, step, n):
        y = self.sy
        inside = self.blob([(CX - n - 5, y - 8), (CX + n + 5, y - 8), (CX + 8, y + 40), (CX + 5, H + 10), (CX - 5, H + 10), (CX - 8, y + 40)])
        self.cloth(inside, *self.look.get("shirt", ("wall", 4)))
        self.print_(inside)
        self.neckline(8, n + 2)
        knit = m & ~inside
        self.shade(knit & ((self.xx + (self.yy // 3) % 2) % 4 == 0), -0.8)
        edge = grow(inside, 3) & ~inside & m & (self.yy > y - 2)
        self.fill(edge, ramp, step + 1)
        self.shade(edge & (self.yy % 4 == 0), -1)

    def top_apron(self, m, ramp, step, n):
        self.top_polo(m, ramp, step, n)
        y = self.sy
        bib = self.poly([(CX - 19, y + 24), (CX + 19, y + 24), (CX + 28, y + 60), (CX + 30, H), (CX - 30, H), (CX - 28, y + 60)])
        self.cloth(bib, *self.look.get("trim", ("teal", 2)))
        for sx in (-1, 1):
            self.fill(self.stroke([(CX + sx * 17, y + 25), (CX + sx * (n + 5), y - 3)], 3), *self.look.get("trim", ("teal", 2)))
        self.outline(bib, self.look.get("trim", ("teal", 2))[0], 0.4, lit_gap=False)

    def top_silk(self, m, ramp, step, n):
        """A Thai silk blouse with a shoulder sash."""
        self.neckline(10, n + 3)
        y = self.sy
        self.shade(m & ((self.xx * 2 + self.yy) % 11 == 0), 1)
        sash = self.poly([(CX - self.s + 2, y - 2), (CX - self.s + 20, y - 7), (CX + 30, H), (CX - 2, H)]) & m
        self.fill(sash, *self.look.get("trim", ("mango", 2)))
        for k in range(-6, 30):
            d = self.poly([(CX - 34 + k * 7, y - 6 + k * 9), (CX - 30 + k * 7, y - 10 + k * 9), (CX - 26 + k * 7, y - 6 + k * 9), (CX - 30 + k * 7, y - 2 + k * 9)])
            self.fill(move(d, 8, 6) & sash, "red", 2)
        self.shade(sash & ~move(sash, 2, 0), 1)
        self.shade(sash & ~move(sash, -2, 0), -1.2)

    # Extras --------------------------------------------------------------------------------------------------
    def glasses(self):
        g = self.look.get("glasses")
        if not g:
            return
        shape, ramp, step = g
        hy = self.hy + 2
        for sx in (-1, 1):
            x = CX + sx * 9
            if shape == "round":
                m = self.oval(x, hy, 8, 8)
            elif shape == "square":
                m = self.rect(x - 8, hy - 5, x + 8, hy + 5, 1)
            else:
                m = self.blob([(x - sx * 9, hy - 4), (x, hy - 7), (x + sx * 10, hy - 5), (x + sx * 9, hy + 4), (x, hy + 6), (x - sx * 8, hy + 3)])
            rim = m & ~shrink(m)
            if shape in ("shades", "wrap"):
                tone = self.look.get("lens", ("ink", 1))
                self.fill(m, *tone)
                self.shade(m & (np.abs(self.xx - x + (self.yy - hy) + 3) < 2), 1.6)
                self.fill(rim, ramp, step)
            else:
                self.fill(rim, ramp, step)
                self.shade(shrink(m) & ~shrink(m, 2) & (self.xx - x + self.yy - hy < -7), 0.8)
            self.fill(self.stroke([(CX + sx * (self.fw + 1), hy - 1), (x + sx * 8, hy - 2)], 1), ramp, step)
        self.fill(self.rect(CX - 1, hy - 2, CX + 1, hy - 1), ramp, step)

    def hat(self):
        h = self.look.get("hat")
        if not h:
            return
        kind, ramp, step = h
        fw = self.fw
        P = lambda pts: self.blob(self.at(pts))
        if kind in ("cap", "trucker", "backcap"):
            crown = P([(-fw - 4, -11), (-fw - 4, -24), (-13, -37), (3, -40), (17, -36), (fw + 5, -23), (fw + 4, -11), (0, -14)])
            self.shade(move(crown, 0, 3) & self.face_mask & ~crown, -1)
            self.fill(crown, ramp, step)
            self.shade(crown & (self.xx > CX + 10), -0.9)
            self.shade(crown & ~move(crown, 3, 3), 0.9)
            for x in (-9, 8):
                self.shade(self.stroke(self.at([(x * 0.3, -39), (x, -28), (x * 1.3, -13)]), 1, True) & crown, -1)
            if kind == "trucker":
                self.shade(crown & (np.abs(self.xx - CX) > 13) & ((self.xx + self.yy) % 2 == 0), 0.9)
                patch = self.oval(CX, self.hy - 25, 10, 6)
                self.fill(patch, "red", 2)
                for x in (-6, -2, 2, 6):
                    self.fill(self.stroke(self.at([(x - 1, -22), (x, -28), (x + 1, -22)]), 1), "mango", 4)
            if kind == "backcap":
                band = P([(-fw - 3, -10), (-fw - 3, -16), (0, -19), (fw + 3, -16), (fw + 3, -10), (0, -13)])
                self.fill(band, ramp, step - 0.9)
                gap = self.oval(CX, self.hy - 17, 9, 5) & (self.yy < self.hy - 14)
                self.fill(gap, *self.look["hair"])
                self.fill(self.rect(CX - 9, self.hy - 15, CX + 9, self.hy - 14), ramp, step + 0.6)
            else:
                brim = P([(-fw - 5, -10), (-15, -17), (0, -19), (15, -17), (fw + 6, -10), (15, -7), (0, -6), (-15, -7)])
                self.shade(move(brim, 0, 4) & self.face_mask & ~brim & ~crown, -1)
                self.fill(brim, ramp, step + 0.5)
                self.shade(brim & (self.yy > self.hy - 10), -1.5)
                self.shade(brim & (self.xx > CX + 9), -0.7)
        elif kind == "helmet":
            shell = P([(-fw - 7, 2), (-fw - 7, -20), (-14, -40), (4, -42), (19, -38), (fw + 8, -19), (fw + 7, 2), (fw + 1, 0), (fw - 2, -12), (0, -15), (-fw + 2, -12), (-fw - 1, 0)])
            self.shade(move(shell, 0, 3) & self.face_mask & ~shell, -1)
            self.fill(shell, ramp, step)
            self.shade(shell & (self.xx > CX + 11), -1)
            self.fill(shell & (np.abs(self.xx - CX) < 4), "white", 2)
            self.shade(shell & ~move(shell, 3, 3), 1)
            for sx in (-1, 1):
                self.fill(self.stroke(self.at([(sx * (fw + 2), 0), (sx * (fw - 3), 18), (sx * 6, 27)]), 2, True), "ink", 1)
        elif kind == "beanie":
            m = P([(-fw - 3, -10), (-fw - 4, -26), (-10, -40), (8, -41), (fw + 4, -27), (fw + 3, -10), (0, -14)])
            self.shade(move(m, 0, 3) & self.face_mask & ~m, -1)
            self.fill(m, ramp, step)
            self.shade(m & (self.xx % 4 == 0), -0.9)
            self.shade(m & (self.xx > CX + 11), -0.9)
            cuff = m & (self.yy > self.hy - 20)
            self.shade(cuff, 0.8)
        elif kind == "hijab":
            m = P([(-fw - 5, -8), (-17, -31), (0, -36), (17, -31), (fw + 6, -8), (fw + 5, 18), (14, 34), (24, 52), (0, 62), (-24, 52), (-14, 34), (-fw - 4, 18)])
            window = P([(-fw + 1, -8), (-9, -20), (9, -20), (fw - 1, -8), (fw - 2, 10), (10, 23), (0, 26), (-10, 23), (-fw + 2, 10)])
            self.shade(move(~window, 1, 3) & window, -0.9)
            m &= ~window
            self.fill(m, ramp, step)
            for a, b in (((-12, 34), (10, 44)), ((-20, 26), (6, 34)), ((-18, 44), (4, 56)), ((-22, 8), (-16, 26))):
                self.shade(self.stroke(self.at([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 3), b]), 2, True, 1) & m, -1)
            self.shade(m & ~move(m, 3, 3), 0.9)
            self.shade(m & (self.xx > CX + 14), -0.9)
        elif kind == "straw":
            brim = self.oval(CX, self.hy - 15, fw + 21, 7)
            crown = P([(-17, -16), (-15, -34), (0, -39), (15, -34), (17, -16)])
            self.shade(self.face_mask & (self.yy < self.hy - 2) & (self.yy > self.hy - 13), -1)
            for part in (brim, crown):
                self.fill(part, ramp, step)
                self.shade(part & ((self.xx + self.yy * 2) % 5 == 0), -0.9)
                self.shade(part & ~move(part, 2, 2), 0.8)
            self.shade(brim & (self.yy > self.hy - 12), -1.2)
            self.fill(crown & (self.yy > self.hy - 23) & (self.yy < self.hy - 18), "red", 2)

    def extras(self, layer):
        y, n = self.sy, 9
        for x in self.look.get("extras", []):
            if layer == "body":
                if x == "lanyard":
                    for sx in (-1, 1):
                        strap = self.stroke([(CX + sx * 13, y - 5), (CX + sx * 9, y + 22), (CX, y + 46)], 3, True)
                        self.fill(strap, "red", 2)
                        self.fill(strap & ((self.yy // 3) % 3 == 0), "white", 3)
                    self.fill(self.rect(CX - 9, y + 47, CX + 9, H), "white", 3)
                    self.fill(self.rect(CX - 6, y + 52, CX + 1, y + 60), "blue", 2)
                    self.fill(self.rect(CX - 6, y + 63, CX + 6, y + 63), "stone", 2)
                    self.fill(self.rect(CX - 2, y + 44, CX + 2, y + 48), "stone", 3)
                elif x == "headphones-neck":
                    band = self.stroke([(CX - 21, y + 4), (CX - 17, y - 13), (CX + 17, y - 13), (CX + 21, y + 4)], 4, True) & ~self.oval(CX, y - 14, 12, 14)
                    self.fill(band, "ink", 1)
                    for sx in (-1, 1):
                        cup = self.oval(CX + sx * 20, y + 8, 7, 9)
                        self.fill(cup, "stone", 1)
                        self.round_off(cup, 1.3, 1, 2)
                        self.fill(self.oval(CX + sx * 20, y + 8, 3, 4), "blue", 2)
                elif x in ("guitar-blue", "guitar-wood"):
                    ramp, step = ("blue", 2) if x == "guitar-blue" else ("mango", 2)
                    # The neck rises behind the shoulder; the strap crosses the chest.
                    strap = self.stroke([(CX - self.s + 8, y - 3), (CX - 5, y + 30), (CX + self.s - 4, H)], 6)
                    self.fill(strap & self.torso, "cocoa", 1.6)
                    self.shade(strap & ~move(strap, 0, 1), 1.4)
                elif x == "scarf":
                    m = self.blob([(CX - 21, y - 9), (CX, y - 4), (CX + 21, y - 9), (CX + 23, y + 6), (CX, y + 15), (CX - 23, y + 6)])
                    self.cloth(m, "red", 2)
                    self.shade(m & ((self.xx // 5) % 2 == 0), 0.9)
                elif x == "towel":
                    m = self.blob([(CX - 23, y - 7), (CX, y + 1), (CX + 23, y - 7), (CX + 25, y + 34), (CX + 15, y + 35), (CX + 12, y + 8), (CX, y + 13), (CX - 12, y + 8), (CX - 15, y + 35), (CX - 25, y + 34)])
                    self.fill(m, "white", 2)
                    self.shade(m & ~move(m, -2, -2), -1)
                    self.fill(m & ((self.yy == y + 27) | (self.yy == y + 30)), "blue", 2)
                elif x == "pearls":
                    for a in np.linspace(0.25, math.pi - 0.25, 13):
                        bead = self.oval(CX + math.cos(a) * 15, y - 5 + math.sin(a) * 15, 1.6, 1.6)
                        self.fill(bead, "white", 2)
                        self.fill(self.rect(round(CX + math.cos(a) * 15), round(y - 6 + math.sin(a) * 15), round(CX + math.cos(a) * 15), round(y - 6 + math.sin(a) * 15)), "white", 3)
                elif x == "bag":
                    self.fill(self.stroke([(CX + 14, y - 3), (CX - self.s, H)], 4) & self.torso, "cha", 2)
                elif x == "badge":
                    self.fill(self.rect(CX + 13, y + 28, CX + 27, y + 36), "wall", 5)
                    self.fill(self.rect(CX + 15, y + 31, CX + 25, y + 32), "ink", 2)
                elif x == "laptop":
                    lid = self.poly([(CX + 12, y + 44), (CX + 58, y + 37), (CX + 62, H), (CX + 14, H)])
                    self.fill(lid, "stone", 3)
                    self.shade(lid & ~move(lid, 2, 2), 1)
                    self.shade(lid & (self.xx > CX + 52), -1)
                    o = self.oval(CX + 34, y + 57, 8, 7)
                    self.fill(grow(o, 1), "white", 3)
                    self.fill(o, "wood", 2)
                    self.fill(self.oval(CX + 34, y + 60, 4, 3), "wood", 6)
                    for dx in (-4, 4):
                        self.fill(self.rect(CX + 34 + dx, y + 55, CX + 34 + dx, y + 56), "ink", 0)
                    self.fill(self.rect(CX + 33, y + 58, CX + 35, y + 58), "ink", 0)
            else:
                hy, fw = self.hy, self.fw
                if x == "studs":
                    for sx in (-1, 1):
                        self.fill(self.rect(CX + sx * (fw + 2), hy + 9, CX + sx * (fw + 2) + 1, hy + 10), "white", 3)
                elif x == "hoops":
                    for sx in (-1, 1):
                        ring = self.oval(CX + sx * (fw + 3), hy + 14, 4, 5)
                        self.fill(ring & ~shrink(ring), "mango", 3)
                elif x == "earphones":
                    for sx in (-1, 1):
                        self.fill(self.oval(CX + sx * (fw + 1), hy + 6, 2, 2), "white", 3)
                        self.fill(self.stroke([(CX + sx * (fw + 1), hy + 8), (CX + sx * (fw - 1), hy + 32), (CX + sx * 5, y + 20)], 1, True), "white", 3)
                elif x == "flower":
                    for k in range(5):
                        a = k * math.tau / 5
                        self.fill(self.oval(CX - fw - 1 + math.cos(a) * 4, hy - 16 + math.sin(a) * 4, 3, 3), "white", 3)
                    self.fill(self.oval(CX - fw - 1, hy - 16, 2, 2), "mango", 3)
                elif x == "headset":
                    self.fill(self.stroke(self.at([(-fw - 3, 0), (-fw - 2, -26), (0, -37), (fw + 2, -26), (fw + 3, 0)]), 3, True), "stone", 1)
                    for sx in (-1, 1):
                        self.fill(self.oval(CX + sx * (fw + 3), hy + 4, 5, 7), "stone", 1)
                        self.fill(self.oval(CX + sx * (fw + 3) - 1, hy + 3, 3, 4), "pink", 2)
                    self.fill(self.stroke(self.at([(-fw - 3, 10), (-fw + 1, 19), (-9, 19)]), 1, True), "stone", 1)
                    self.fill(self.oval(CX - 9, hy + 19, 2, 1), "ink", 0)
                elif x == "band":
                    m = self.blob(self.at([(-fw - 2, -10), (-14, -23), (0, -27), (14, -23), (fw + 2, -10), (13, -17), (0, -20), (-13, -17)]))
                    self.fill(m, "red", 2)
                    self.shade(m & ((self.xx // 4) % 2 == 0), 1)
                elif x == "visor":
                    self.fill(self.blob(self.at([(-fw - 4, -11), (0, -18), (fw + 4, -11), (0, -6)])), "moss", 2)

    def behind(self):
        for x in self.look.get("extras", []):
            if x in ("guitar-blue", "guitar-wood"):
                y = self.sy
                neck = self.stroke([(CX + 26, y + 20), (CX + self.s + 12, y - 62)], 5)
                self.fill(neck, "cocoa", 2)
                self.shade(neck & (self.yy % 7 == 0), 2)
                head = self.poly([(CX + self.s + 7, y - 60), (CX + self.s + 17, y - 62), (CX + self.s + 21, y - 78), (CX + self.s + 11, y - 80)])
                self.fill(head, "blue" if x == "guitar-blue" else "mango", 2)
                self.round_off(head, 1, 1, 1)
                for k in range(3):
                    self.fill(self.rect(CX + self.s + 19 + k, y - 64 - k * 5, CX + self.s + 21 + k, y - 63 - k * 5), "stone", 4)
            elif x == "backpack":
                m = self.blob([(CX - self.s - 2, self.sy + 2), (CX - self.s + 6, self.sy - 14), (CX + self.s - 6, self.sy - 14), (CX + self.s + 2, self.sy + 2), (CX + self.s + 4, H), (CX - self.s - 4, H)])
                self.fill(m, "teal", 2)
                self.round_off(m, 1, 1, 3)
            elif x == "delivery":
                m = self.rect(CX - self.s - 3, self.sy - 24, CX + self.s + 3, H, 3)
                self.fill(m, "moss", 2)
                self.round_off(m, 1.2, 1.2, 3)
                self.fill(m & (self.yy < self.sy - 15), "moss", 1)

    # Assembly ------------------------------------------------------------------------------------------------
    def paint_body(self):
        self.behind()
        self.hair_back()
        self.body()
        if self.look.get("style") in ("long", "wavy-long", "braids"):
            # Locks that fall in front of the shoulders.
            for sx in (-1, 1):
                lock = self.blob(self.at([(sx * (self.fw + 1), 8), (sx * (self.fw + 8), 24), (sx * (self.fw + 7), 52), (sx * (self.fw - 1), 74), (sx * (self.fw - 5), 50), (sx * (self.fw - 2), 26)])) if self.look["style"] != "braids" else self.none()
                if self.look["style"] == "braids":
                    for k in range(7):
                        lock |= self.oval(CX + sx * (self.fw + 5 - k * 0.6), self.hy + 12 + k * 9, 6 - k * 0.4, 5.5)
                self.hair(lock, 5, shine=False, flow=0.1 * sx)
        self.extras("body")

    def paint_head(self, mood):
        self.face(mood)
        self.hair_front()
        if self.look.get("glasses", ("",))[0] in ("shades", "wrap"):
            self.glasses()
            self.hat()
        else:
            self.hat()
            self.glasses()
        self.extras("head")

    def paint_arm(self, pose):
        """The near arm, holding a cup at the chest or lifting it to drink. The cup itself is drawn by the game."""
        kind, ramp, step = self.look["top"]
        s, y = self.s, self.sy
        hand = (CX - 14, y + 34) if pose == "hold" else (CX - 9, self.hy + 27)
        elbow = (CX - s - 2, y + 62) if pose == "hold" else (CX - s - 6, y + 40)
        shoulder = (CX - s + 4, y + 16)
        bare = kind in ("tee", "polo", "apron")
        w = {"broad": 19, "kid": 11}.get(self.build, 15)
        upper = self.stroke([shoulder, elbow], w, False, w - 2)
        fore = self.stroke([elbow, hand], w - 3, False, w - 7)
        if bare:
            self.fill(fore | upper, "skin", self.skin)
            sleeve = self.stroke([shoulder, ((shoulder[0] + elbow[0]) / 2, (shoulder[1] + elbow[1]) / 2)], w + 3)
            self.fill(sleeve, ramp, step + 0.3)
            whole = fore | upper | sleeve
        else:
            whole = fore | upper
            self.fill(whole, ramp, step + 0.3)
            cuff = self.stroke([(hand[0] - (hand[0] - elbow[0]) * 0.22, hand[1] - (hand[1] - elbow[1]) * 0.22), (hand[0] - (hand[0] - elbow[0]) * 0.14, hand[1] - (hand[1] - elbow[1]) * 0.14)], w - 6)
            self.shade(cuff, -0.9)
        self.shade(whole & ~move(whole, 2, 2), 0.8)
        self.shade(whole & ~move(whole, -2, -2), -1.2)
        self.shade(whole & ~shrink(whole) & ~move(whole, 1, 1), 0.3)
        gloves = self.look.get("gloves")
        skin = gloves or ("skin", self.skin)
        hx, hyy = hand
        palm = self.oval(hx, hyy, 7, 6)
        self.fill(palm, *skin)
        for k in range(4):
            finger = self.stroke([(hx + 2, hyy - 5 + k * 3), (hx + 11, hyy - 5 + k * 3)], 3)
            self.fill(finger, skin[0], skin[1] + (0.4 if k < 2 else -0.2))
            self.shade(finger & ~move(finger, 0, -1), -1)
        if "bracelet" in self.look.get("extras", []) or "beads" in self.look.get("extras", []):
            t = 0.24
            bx, by = hx + (elbow[0] - hx) * t, hyy + (elbow[1] - hyy) * t
            b = self.oval(bx, by, 3, 6)
            self.fill(b & whole, "mango" if "bracelet" in self.look["extras"] else "cocoa", 3)
        return hand


def separate(person):
    """A dark contour where the figure meets the room, so nobody melts into the wall behind them."""
    on = person.ramp >= 0
    rim = grow(on) & ~on
    person.fill(rim & ~move(on, -1, -1) | rim & move(on, 1, 1), "ink", 1)
    person.fill(rim & (person.ramp < 0), "ink", 2)


def person_images(look):
    """Returns {part: image} plus where the hand holds the cup in each pose."""
    parts, hands = {}, {}
    body = Person(look)
    body.paint_body()
    separate(body)
    parts["body"] = body.image()
    base = None
    for mood in FACES:
        p = Person(look)
        p.torso = p.none()
        p.paint_head(mood)
        separate(p)
        im = np.array(p.image())
        if base is None:
            base = im
            parts["head"] = p.image()
        else:
            diff = (im != base).any(axis=2)
            out = np.zeros_like(im)
            out[diff] = im[diff]
            from PIL import Image

            parts[mood] = Image.fromarray(out)
    for pose in ("hold", "sip"):
        p = Person(look)
        hands[pose] = p.paint_arm(pose)
        separate(p)
        parts["arm-" + pose] = p.image()
    return parts, hands


CAST = [
    dict(name="remy", skin=4, build="slim", style="bun", hair=("stone", 4), age=True, glasses=("round", "mango", 1), top=("cardigan", "ube", 2), shirt=("wall", 4), print="flowers", extras=["pearls"], blush=True),
    dict(name="jonjon", skin=2, style="buzz", hair=("ink", 1), hat=("helmet", "moss", 3), top=("jacket", "moss", 2), trim=("lemon", 2), shirt=("ink", 2), extras=["delivery"], brows="thick"),
    dict(name="tan", skin=4, build="slim", style="bob", hair=("ink", 1), top=("blazer", "berry", 1), shirt=("wall", 4), lips=2, lashes=True, extras=["pearls"], glasses=("square", "berry", 2)),
    dict(name="kiko", skin=3, build="kid", style="mop", hair=("cocoa", 0), top=("tee", "red", 2), print="star", extras=["backpack"], blush=True),
    dict(name="pnok", skin=3, build="regular", style="topbun", hair=("ink", 1), age=True, top=("silk", "berry", 2), trim=("mango", 3), lips=2, lashes=True, extras=["flower", "hoops"]),
    dict(name="bea", skin=3, build="slim", style="ponytail", hair=("cocoa", 1), top=("hoodie", "ube", 2), extras=["headset"], lashes=True),
    dict(name="dodong", skin=1, build="broad", style="balding", hair=("stone", 3), beard="handlebar", age=True, top=("polo", "blue", 1), extras=["towel"], brows="thick"),
    dict(name="vince", skin=4, build="regular", style="slick", hair=("ink", 1), top=("blazer", "stone", 1), shirt=("ink", 1), brows="thick", extras=["badge"]),
    dict(name="zneb", skin=3, build="regular", style="neat", hair=("ink", 1), top=("polo", "ink", 1), glasses=("square", "ink", 0), extras=["lanyard", "laptop"]),
    dict(name="amihan", skin=2, build="regular", hat=("hijab", "teal", 3), style="none", hair=("cocoa", 1), top=("cardigan", "wall", 3), shirt=("pink", 3), lashes=True, lips=1),
    dict(name="paeng", skin=1, build="broad", style="afro", hair=("ink", 1), top=("tee", "mango", 3), print="sun", beard="full"),
    dict(name="mika", skin=3, build="slim", style="braids", hair=("cha", 1), top=("blouse", "lemon", 2), print="flowers", glasses=("round", "red", 2), blush=True),
    dict(name="greta", skin=5, build="regular", style="wavy-long", hair=("mango", 2), eyes=("blue", 2), hat=("straw", "wood", 5), top=("tee", "teal", 3), print="stripes", blush=True),
    dict(name="noel", skin=2, build="slim", style="curly", hair=("cocoa", 1), top=("plaid", "teal", 2), trim=("wall", 4), shirt=("wall", 4), extras=["bag"], beard="moustache"),
    dict(name="yaya", skin=1, build="broad", style="bun", hair=("ink", 2), top=("apron", "pink", 2), trim=("wall", 4), extras=["band"], blush=True),
    dict(name="coach", skin=2, build="broad", style="buzz", hair=("ink", 2), hat=("cap", "red", 2), top=("jacket", "red", 2), trim=("white", 2), shirt=("white", 2), brows="thick", beard="full"),
]


CROWD = [
    dict(skin=4, style="fringe", hair=("cocoa", 1), top=("hoodie", "teal", 3), blush=True),
    dict(skin=2, build="slim", style="wavy-long", hair=("ink", 1), top=("blouse", "pink", 3), lashes=True, extras=["hoops"]),
    dict(skin=3, style="short", hair=("ink", 1), top=("tee", "stone", 4), print="stripes", glasses=("square", "ink", 1)),
    dict(skin=1, build="slim", style="topbun", hair=("ink", 1), top=("cardigan", "mango", 2), shirt=("white", 2), lashes=True),
    dict(skin=4, build="broad", style="swept", hair=("cocoa", 1), top=("polo", "teal", 2), beard="moustache"),
    dict(skin=2, hat=("beanie", "mango", 2), style="short", hair=("ink", 1), top=("jacket", "blue", 1), shirt=("wall", 4)),
    dict(skin=5, build="slim", style="bob", hair=("cocoa", 2), top=("tee", "berry", 2), print="flowers", glasses=("round", "ink", 1), blush=True),
    dict(skin=3, style="wavy", hair=("cocoa", 0), top=("plaid", "moss", 2), trim=("wall", 4), shirt=("ink", 2)),
    dict(skin=4, hat=("hijab", "pink", 2), style="none", hair=("cocoa", 1), top=("blouse", "ube", 3), lashes=True),
    dict(skin=2, build="broad", style="balding", hair=("ink", 1), top=("blouse", "white", 2), glasses=("round", "mango", 1), age=True),
    dict(skin=3, build="kid", style="ponytail", hair=("cocoa", 1), top=("tee", "lemon", 2), print="sun", blush=True, extras=["backpack"]),
    dict(skin=3, build="slim", style="curly", hair=("ink", 2), top=("jacket", "mango", 2), shirt=("ube", 2), lashes=True, extras=["headphones-neck"]),
]
for i, look in enumerate(CROWD):
    look["name"] = f"crowd-{i + 1}"


def friends():
    """Friends are added only from a private folder until each of them has said yes."""
    file = ROOT / "friends/looks.py"
    if not file.exists():
        return []
    spec = importlib.util.spec_from_file_location("friends_looks", file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.FRIENDS


if __name__ == "__main__":
    from PIL import Image

    people = CAST + CROWD + friends()
    cols = 8
    rows = math.ceil(len(people) / cols)
    sheet = Image.new("RGBA", (cols * W, rows * H), "#cbb8a4")
    moods = ["neutral", "happy", "laugh", "talk", "unsure", "sad", "wow", "sip"]
    for i, look in enumerate(people):
        parts, _ = person_images(look)
        at = (i % cols * W, i // cols * H)
        mood = moods[i % len(moods)]
        for part in ["body", "head"] + ([mood] if mood != "neutral" else []) + (["arm-sip"] if mood == "sip" else []):
            sheet.alpha_composite(parts[part], at)
    sheet.save(ROOT / "notes/people.png")
