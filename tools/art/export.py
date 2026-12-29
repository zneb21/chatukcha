"""Paints everything and packs it for the game. Fails if any pixel is off the palette."""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

from palette import ALL

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/art3d"))
from pixels import RAMPS

# Written by Blender: see tools/art3d/room.py and bench.py.
RENDERS = ROOT / "notes/3d"
OUT = ROOT / "src/assets"
SHADOW = (46, 31, 47, 84)
GLASS = (232, 244, 248, 84)
KNOWN = {r << 16 | g << 8 | b for r, g, b in ALL} | {int(r) << 16 | int(g) << 8 | int(b) for ramp in RAMPS.values() for r, g, b in ramp}


def check(name, im):
    a = np.array(im.convert("RGBA")).astype(int)
    solid = a[a[..., 3] == 255]
    codes = set(np.unique(solid[:, 0] << 16 | solid[:, 1] << 8 | solid[:, 2]).tolist())
    assert codes <= KNOWN, f"{name}: colours off the palette"
    soft = a[(a[..., 3] > 0) & (a[..., 3] < 255)]
    assert len(soft) == 0 or ((soft == SHADOW).all(1) | (soft == GLASS).all(1)).all(), f"{name}: half-transparent pixels"


def slim(im):
    """Indexed colour with transparency: the same pixels at a fraction of the size."""
    a = np.array(im.convert("RGBA"))
    flat = a.reshape(-1, 4)
    colors, index = np.unique(flat, axis=0, return_inverse=True)
    if len(colors) > 256:
        return im
    p = Image.fromarray(index.reshape(a.shape[:2]).astype(np.uint8), "P")
    p.putpalette(colors[:, :3].tobytes())
    p.info["transparency"] = bytes(colors[:, 3].tolist())
    return p


def save(name, im):
    check(name, im)
    s = slim(im)
    s.save(OUT / f"{name}.png", optimize=True, **({"transparency": s.info["transparency"]} if "transparency" in s.info else {}))


def pack(name, images, width=1024):
    """Shelf-packs trimmed images. Each keeps its place on its original canvas, so layers line up without offsets."""
    frames, placed, x, y, row = {}, [], 1, 1, 0
    boxes = {k: im.getbbox() or (0, 0, 1, 1) for k, im in images.items()}
    for key in sorted(images, key=lambda k: boxes[k][1] - boxes[k][3]):
        b = boxes[key]
        w, h = b[2] - b[0], b[3] - b[1]
        if x + w + 1 > width:
            x, y, row = 1, y + row + 1, 0
        placed.append((key, x, y))
        frames[key] = {
            "frame": {"x": x, "y": y, "w": w, "h": h},
            "trimmed": True,
            "spriteSourceSize": {"x": b[0], "y": b[1], "w": w, "h": h},
            "sourceSize": {"w": images[key].width, "h": images[key].height},
        }
        x, row = x + w + 1, max(row, h)
    sheet = Image.new("RGBA", (width, y + row + 1))
    for key, px, py in placed:
        sheet.paste(images[key].crop(boxes[key]), (px, py))
    save(name, sheet)
    (OUT / f"{name}.json").write_text(json.dumps({"frames": frames, "meta": {"image": f"{name}.png", "scale": "1"}}, separators=(",", ":")), encoding="utf-8")
    return sheet.size


def room_job(time):
    import shop

    im = shop.room(RENDERS, time)
    save(f"room-{time}", im)
    # The counter again on its own, so customers can stand behind it.
    front = im.copy()
    front.paste((0, 0, 0, 0), (0, 0, im.width, shop.COUNTER - 1))
    images = {"counter": front}
    for name, styles in shop.SLOTS.items():
        for style in styles:
            shadow, piece = shop.layer(RENDERS, name, style, time)
            if shadow:
                images[f"{name}-{style}-shadow"] = shadow
            images[f"{name}-{style}"] = piece
    return f"decor-{time}", pack(f"decor-{time}", images)


def bench_job(time):
    import bench

    save(f"bench-{time}", bench.picture(RENDERS, time))
    return f"bench-{time}", (704, 448)


def props_job(_):
    import effects
    import pictures
    import props
    import toolset
    import tools

    images = {k: c.image() for k, c in props.props().items()}
    images |= toolset.images(RENDERS) | pictures.images(RENDERS)
    (ROOT / "src/render/tools.json").write_text(json.dumps(tools.points(), separators=(",", ":")) + "\n", encoding="utf-8")
    size = pack("props", images)
    return "props, effects", size, pack("effects", {k: c.image() for k, c in effects.effects().items()})


def front_job(_):
    import cast
    import figure
    import front
    import logo

    looks = {look["name"]: look for look in cast.CAST + cast.CROWD}
    people = lambda name, act: figure.sitting_images(RENDERS / "folk", looks[name])[act]
    save("front-day", front.picture(RENDERS, False, people))
    save("front-night", front.picture(RENDERS, True, people))
    import shops
    import stall

    save("stall", stall.backdrop(RENDERS))
    (ROOT / "src/render/stall.json").write_text(json.dumps({"spouts": stall.spouts(RENDERS)}, separators=(",", ":")) + "\n", encoding="utf-8")
    return "title", pack("title", {"logo": logo.logo().image(), **{k: front.ride(RENDERS, k) for k in ("tuktuk-0", "tuktuk-1", "hello-0", "hello-1")}, **shops.images(RENDERS), **stall.parts(RENDERS)}, 640)


def person_job(look, whole):
    import figure

    folder = RENDERS / "folk"
    parts, hands = figure.person_images(folder, look) if whole else ({}, {})
    parts |= figure.sitting_images(folder, look)
    return {f"{look['name']}-{k}": im for k, im in parts.items()}, {look["name"]: {k: [round(v[0]), round(v[1])] for k, v in hands.items()}} if hands else {}


def people_job(_):
    import cast

    done = []
    with ProcessPoolExecutor(6) as pool:
        for name, group in (("people", [(l, True) for l in cast.CAST] + [(l, True) for l in cast.CROWD]), ("friends", [(l, True) for l in cast.friends()])):
            if not group:
                continue
            images, hands = {}, {}
            for parts, hand in pool.map(person_job, *zip(*group)):
                images |= parts
                hands |= hand
            done.append((name, pack(name, images, 2048)))
            data = json.loads((OUT / f"{name}.json").read_text(encoding="utf-8"))
            data["meta"]["hands"] = hands
            (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    return done


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(room_job, t) for t in ("morning", "noon", "evening", "rain")] + [(bench_job, t) for t in ("morning", "evening")] + [(props_job, 0), (people_job, 0), (front_job, 0)]
    wanted = sys.argv[1:]
    with ProcessPoolExecutor() as pool:
        for f in [pool.submit(fn, arg) for fn, arg in jobs if not wanted or fn.__name__.split("_")[0] in wanted]:
            print(f.result())
