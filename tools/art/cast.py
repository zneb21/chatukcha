"""Who comes to the shop, and what they look like. Plain data, shared by the modelling and the painting code."""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

CAST = [
    dict(name="remy", pose="folded", drink="grape:5:", legs=("berry", 1), skin=4, build="slim", style="bun", hair=("stone", 4), age=True, glasses=("round", "mango", 1), top=("cardigan", "ube", 2), shirt=("wall", 4), print="flowers", extras=["pearls"], blush=True),
    dict(name="jonjon", pose="hip", legs=("stone", 1), skin=2, style="buzz", hair=("ink", 1), hat=("helmet", "moss", 3), top=("jacket", "moss", 2), trim=("lemon", 2), shirt=("ink", 2), extras=["delivery"]),
    dict(name="tan", pose="chin", legs=("berry", 1), skin=4, build="slim", style="bob", hair=("ink", 1), top=("blazer", "berry", 1), shirt=("wall", 4), lips=2, lashes=True, extras=["pearls"], glasses=("square", "berry", 2)),
    dict(name="kiko", pose="strap", drink="pink:6:", legs=("blue", 2), skin=3, build="kid", style="mop", hair=("cocoa", 0), top=("tee", "red", 2), print="star", extras=["backpack"], blush=True),
    dict(name="pnok", pose="hip", legs=("berry", 1), skin=3, build="regular", style="topbun", hair=("ink", 1), age=True, top=("silk", "berry", 2), trim=("mango", 3), lips=2, lashes=True, extras=["flower", "hoops"]),
    dict(name="bea", pose="phone", drink="grape:5:", skin=3, build="slim", style="ponytail", hair=("cocoa", 1), top=("hoodie", "ube", 2), extras=["headset"], lashes=True),
    dict(name="dodong", pose="strap", legs=("stone", 1), skin=1, build="broad", style="balding", hair=("stone", 3), beard="handlebar", age=True, top=("polo", "blue", 1), extras=["towel"]),
    dict(name="vince", pose="chin", legs=("stone", 1), skin=4, build="regular", style="slick", hair=("ink", 1), top=("blazer", "stone", 1), shirt=("ink", 1), extras=["badge"]),
    dict(name="zneb", skin=3, build="regular", style="tousled", hair=("cocoa", -1), top=("polo", "ink", 1), glasses=("square", "ink", 0), extras=["lanyard", "laptop"]),
    dict(name="amihan", pose="folded", drink="grass:5:", legs=("teal", 2), skin=2, build="regular", hat=("hijab", "teal", 3), style="none", hair=("cocoa", 1), top=("cardigan", "wall", 3), shirt=("pink", 3), lashes=True, lips=1),
    dict(name="paeng", pose="wave", legs=("teal", 1), skin=1, build="broad", style="afro", hair=("ink", 1), top=("tee", "mango", 3), print="sun", beard="full"),
    dict(name="mika", pose="phone", drink="pink:6:", skin=3, build="slim", style="braids", hair=("cha", 1), top=("blouse", "lemon", 2), print="flowers", glasses=("round", "red", 2), blush=True),
    dict(name="greta", pose="wave", drink="grass:5:", legs=("wall", 4), skin=5, build="regular", style="wavy-long", hair=("mango", 2), eyes=("blue", 2), hat=("straw", "wood", 5), top=("tee", "teal", 3), print="stripes", blush=True),
    dict(name="noel", pose="strap", legs=("navy", 2), skin=2, build="slim", style="curly", hair=("cocoa", 1), top=("plaid", "teal", 2), trim=("wall", 4), shirt=("wall", 4), extras=["bag"], beard="moustache"),
    dict(name="yaya", pose="hip", skin=1, build="broad", style="bun", hair=("ink", 2), top=("apron", "pink", 2), trim=("wall", 4), extras=["band"], blush=True),
    dict(name="coach", pose="folded", drink="grass:5:", legs=("ink", 1), skin=2, build="broad", style="buzz", hair=("ink", 2), hat=("trucker", "red", 2), top=("jacket", "red", 2), trim=("white", 2), shirt=("white", 2), beard="full"),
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
HABITS = ("strap", None, "phone", "chin", None, "wave", "hip", "folded", "phone", None, "strap", "chin")
for i, look in enumerate(CROWD):
    look["pose"] = HABITS[i]
    look["drink"] = ("tea:5:", "grass:5:", "pink:6:")[i % 3]
    look["legs"] = (("blue", 2), ("moss", 1), ("stone", 1), ("teal", 1))[i % 4]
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


def everyone():
    return CAST + CROWD + friends()
