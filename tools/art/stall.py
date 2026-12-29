"""Paints the loading screen: the stall behind, and the moving parts that the game lays on top."""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "art3d"))


def backdrop(folder):
    from pixels import paint

    def calm(q):
        # The tiles stay quiet, so that the people and the glass stand out.
        tile = np.isin(q["who"], np.nonzero(q["names"] == "teal")[0] + 1) & (q["p"][..., 1] > 150)
        q["level"][tile] = np.clip(q["level"][tile], 2.0, 4.4)

    return paint(np.load(folder / "stall/back.npz"), "morning", post=calm)


def parts(folder):
    """Name to picture. The arm keeps its own canvas, described in Splash.ts."""
    import cast
    import figure
    from pixels import paint

    look = next(l for l in cast.CAST if l["name"] == "pnok")
    images, _ = figure.person_images(folder / "folk", look)
    out = {f"pnok-{k}": images[k] for k in ("body", "head", "blink", "happy", "laugh", "arm-lean", "arm-rest")}
    for f in sorted((folder / "stall").glob("*-?.npz")):
        out[f.stem] = paint(np.load(f), edge=0.45 if f.stem[0] in "pwm" else 1)
    return out


def spouts(folder):
    return json.loads((folder / "stall/spouts.json").read_text())
