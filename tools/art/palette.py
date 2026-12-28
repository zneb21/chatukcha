"""The game's only colours. Every ramp runs dark to light; shadows lean plum and teal, highlights lean cream."""
RAMPS = {
    "ink": ["#1d1424", "#2e1f2f", "#47333b"],
    "wood": ["#47333b", "#79443b", "#8b5441", "#aa6e47", "#c88d59", "#d6a36c", "#e9c58f"],
    "wall": ["#8d7a7c", "#b39d94", "#cbb8a4", "#ecdcc0", "#f9efd5", "#fffaec"],
    "teal": ["#1d2b3c", "#28404e", "#2a565d", "#3b7a75", "#5fa595", "#9accb4"],
    "stone": ["#4a4a60", "#69707f", "#8b949c", "#aeb6b6", "#cfd3cb"],
    "moss": ["#24402f", "#3a6130", "#5a8a2f", "#86b13c", "#bcd45a"],
    "mango": ["#8a3b2c", "#bf5a26", "#e2812b", "#f4a93a", "#ffd470"],
    "cha": ["#7a2f2a", "#b34a26", "#dc6a2c", "#f08f48", "#f9bd80"],
    "pink": ["#8e4a68", "#c46a86", "#e493a4", "#f3b9bd", "#fbdcd6"],
    "berry": ["#3d1d3f", "#6d2350", "#a42d5c", "#d94a68", "#f58a86"],
    "ube": ["#33254f", "#553b7c", "#7f5ba8", "#ac8acb", "#d6bde4"],
    "cocoa": ["#2b1a22", "#452a2d", "#643f39", "#8a5e4c", "#b48768"],
    "skin": ["#5a2f33", "#7f4a3d", "#a3664a", "#c98a62", "#e3ad82", "#f4cda4"],
    "blue": ["#1f2747", "#2f4778", "#4672a8", "#7aa6cc", "#b9d8e4"],
    "red": ["#5c1b2c", "#8f2632", "#c43b3a", "#e66a52"],
    "lemon": ["#a8872e", "#d9bb3d", "#f2de66", "#fbf3ae"],
    "matcha": ["#4b5a2c", "#74853a", "#a0ad57", "#c9cf8b"],
    "hair": ["#1d1424", "#2e1f2f", "#443041", "#604858", "#846a78"],
    "brown": ["#2e1a24", "#4f2a2b", "#74403a", "#98593f", "#c07f55"],
    "white": ["#a99fb0", "#d4ccd0", "#f1ebe4", "#ffffff"],
}


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


RGB = {name: [rgb(c) for c in ramp] for name, ramp in RAMPS.items()}
ALL = sorted({c for ramp in RGB.values() for c in ramp})

if __name__ == "__main__":
    import json
    from pathlib import Path

    out = Path(__file__).resolve().parents[2] / "src/render/palette.json"
    out.write_text(json.dumps(RAMPS, indent=2) + "\n", encoding="utf-8")
