"""Effects: wood, bubbles and small friendly noises. Nothing sharp, nothing sudden. Anything with a pitch is tuned to A, so the game can play it anywhere in the music's scale."""
import numpy as np
from synth import RATE, bandpass, ching, env, hz, khaen, kick, lowpass, noise, phin, pop, put, ranat, room, silence, thap, tone, toot, write


def tap():
    """A fingertip on a wooden bar."""
    x = silence(0.16)
    put(x, 0, ranat(hz("A4"), 0.15), 0.8)
    put(x, 0, pop(420, 0.05), 0.4)
    write("tap", x, 0.38)


def place():
    """Cup on wood: a soft knock, then the ice settling."""
    x = silence(0.45)
    put(x, 0, kick(), 0.45)
    put(x, 0, tone(330, 0.14, [(1, 0.8, 1), (2.3, 0.25, 0.5)], 0.035, 0.003), 0.9)
    for at, f in ((0.07, 1300), (0.12, 1650)):
        put(x, at, tone(f, 0.12, [(1, 0.5, 1), (1.5, 0.15, 0.6)], 0.025, 0.002), 0.18)
    write("place", x, 0.55)


def perfect():
    """A toy tuk-tuk goes toot-toot, and a wooden xylophone runs up to meet it."""
    x = silence(2.4)
    put(x, 0, toot(hz("A4"), 0.1), 0.5)
    put(x, 0.15, toot(hz("A4"), 0.2), 0.55)
    for i, note in enumerate(["A4", "C5", "D5", "E5", "G5", "A5"]):
        put(x, 0.34 + i * 0.075, ranat(hz(note), 0.7), 0.6)
    for note in ("A3", "E4", "C5"):
        put(x, 0.8, phin(hz(note), 1.3), 0.35)
    put(x, 0.8, khaen(hz("A4"), 0.8, 0.12), 0.25)
    put(x, 0.8, ching(), 0.4)
    write("perfect", room(x, 0.9, 0.16), 0.6)


def hiss(seconds, low, high, decay=None):
    n = int(seconds * RATE)
    x = bandpass(noise(seconds), low, high)
    return x * env(n, 0.004, decay) if decay else x


def loopable(x, overlap=0.12):
    """Crossfades the end into the start."""
    k = int(overlap * RATE)
    fade = np.linspace(0, 1, k)
    head = x[:k] * fade + x[-k:] * (1 - fade)
    return np.concatenate([head, x[k:-k]])


def bubbles(seconds, rate, low, high, level=0.5, seed=1):
    """Round little bubbles, each one sliding up as it leaves the liquid."""
    r = np.random.default_rng(seed)
    x = silence(seconds)
    for _ in range(int(seconds * rate)):
        n = int(0.045 * RATE)
        t = np.arange(n) / RATE
        f = r.uniform(low, high)
        put(x, r.uniform(0, seconds), np.sin(2 * np.pi * np.cumsum(f * (1 + 9 * t)) / RATE) * env(n, 0.002, 0.012), level * r.uniform(0.3, 1))
    return x


def kitchen():
    # Tea leaves: dry grains over a hand drum tap.
    x = silence(0.3)
    r = np.random.default_rng(3)
    for _ in range(70):
        put(x, r.beta(1.5, 4) * 0.2, hiss(0.016, 1200, 4500, 0.005), r.uniform(0.2, 1))
    put(x, 0.0, ranat(hz("A4"), 0.28), 1.6)
    write("scoop", x, 0.45)
    # Water and tea, as loops. Pitch is raised by the game as the cup fills.
    write("pour", loopable(hiss(1.3, 300, 1500) * 0.12 + bubbles(1.3, 60, 320, 820, 0.6)), 0.38, loop=True)
    write("steep", loopable(hiss(2.0, 200, 1200) * 0.05 + bubbles(2.0, 11, 220, 520, 0.7, 5)), 0.3, loop=True)
    # The perfect moment: two warm wooden notes, "it's ready".
    x = silence(1.3)
    put(x, 0, ranat(hz("E5"), 0.8), 0.7)
    put(x, 0.13, ranat(hz("A5"), 0.9), 0.7)
    put(x, 0.13, ching(), 0.35)
    write("ready", room(x, 0.6, 0.14), 0.45)
    # Lifting the filter: cloth, then a run of drips.
    x = silence(0.9)
    put(x, 0, hiss(0.2, 300, 1800, 0.07), 0.6)
    for i in range(6):
        put(x, 0.12 + i * i * 0.017, bubbles(0.08, 14, 700, 1300, 1, i), 0.8)
    write("lift", x, 0.55)
    # A pull: a plucked string sliding up, with liquid tumbling after it.
    x = silence(0.8)
    put(x, 0, phin(hz("A4"), 0.7, slide=-3), 0.8)
    put(x, 0, ranat(hz("A4"), 0.5), 0.35)
    put(x, 0.03, bubbles(0.4, 40, 300, 760, 1, 21), 0.3)
    write("pull", x, 0.5)
    x = silence(0.4)
    put(x, 0, pop(300, 0.11), 1)
    put(x, 0.05, pop(430, 0.08), 0.6)
    write("plop", x, 0.5)
    # Ice: small glassy notes, more wind chime than hail.
    x = silence(0.6)
    for at, f, v in ((0, 1320, 1), (0.05, 1760, 0.7), (0.11, 1568, 0.7), (0.19, 2093, 0.35)):
        put(x, at, tone(f, 0.24, [(1, 0.6, 1), (2.76, 0.08, 0.4)], 0.05, 0.002), v)
    write("ice", room(x, 0.4, 0.08), 0.36)
    # Shaking: a little seed shaker.
    x = silence(0.16)
    put(x, 0, hiss(0.12, 1400, 5200, 0.03), 0.8)
    put(x, 0.01, tone(880, 0.1, [(1, 0.4, 1)], 0.02, 0.003), 0.35)
    write("shake", x, 0.34)
    write("whisk", hiss(0.15, 700, 3000, 0.045) + 0.3 * pop(520, 0.15), 0.28)
    write("smear", lowpass(hiss(0.24, 200, 1000, 0.08), 1000) + 0.5 * bubbles(0.24, 40, 200, 380, 1, 12), 0.4)
    # The blender purrs like a cat rather than howling.
    t = np.arange(int(1.0 * RATE)) / RATE
    purr = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((132, 0.45), (264, 0.4), (396, 0.16))) * (0.75 + 0.25 * np.sin(2 * np.pi * 14 * t))
    write("blend", purr + 0.35 * loopable(bubbles(1.12, 26, 240, 560, 1, 31)), 0.32, loop=True)
    write("torch", loopable(hiss(1.3, 120, 700) * 0.8 * (1 + 0.25 * np.sin(np.arange(int(1.3 * RATE)) / RATE * 2 * np.pi * 5))), 0.26, loop=True)
    # Sealer: lever, kick drum, a bite of steam.
    x = silence(0.7)
    put(x, 0, ranat(hz("E4"), 0.2), 0.5)
    put(x, 0.09, kick(), 0.8)
    put(x, 0.1, pop(360, 0.1), 0.7)
    put(x, 0.14, hiss(0.3, 800, 3000, 0.08), 0.12)
    write("seal", x, 0.5)
    write("slide", hiss(0.34, 250, 1300) * np.sin(np.linspace(0, np.pi, int(0.34 * RATE))) ** 2, 0.22)
    x = silence(0.5)
    put(x, 0, hiss(0.3, 200, 1100, 0.1), 0.3)
    put(x, 0.06, bubbles(0.35, 40, 300, 900, 1, 15), 0.6)
    write("spill", x, 0.38)


def shop():
    # Door: a wooden chime, brushed once.
    x = silence(1.3)
    for i, note in enumerate(("E5", "A5", "D5", "C5")):
        put(x, i * 0.075, ranat(hz(note), 0.8), 0.6)
    put(x, 0, ching(), 0.25)
    write("door", room(x, 0.8, 0.16), 0.36)
    # Coins: a handful of wooden notes tumbling up into the tin.
    x = silence(1.0)
    for i, note in enumerate(["A4", "C5", "D5", "E5", "G5", "A5"]):
        put(x, i * 0.06, ranat(hz(note), 0.4), 0.6)
        put(x, i * 0.06, tone(hz(note) * 2, 0.2, [(1, 0.3, 1), (2.76, 0.06, 0.4)], 0.05, 0.002), 0.3)
    write("coins", room(x, 0.5, 0.1), 0.42)
    # Bought: pop, pop, toot.
    x = silence(1.0)
    put(x, 0, pop(330), 0.8)
    put(x, 0.1, pop(440), 0.8)
    put(x, 0.21, toot(hz("A4"), 0.2), 0.45)
    put(x, 0.21, ranat(hz("E5"), 0.6), 0.5)
    write("buy", room(x, 0.5, 0.12), 0.48)
    # A miss: two low wooden notes and a shrug. Nobody is cross.
    x = silence(0.8)
    put(x, 0, ranat(hz("D4"), 0.5), 0.6)
    put(x, 0.16, ranat(hz("C4"), 0.5), 0.6)
    put(x, 0.34, pop(210, 0.12), 0.6)
    write("oops", x, 0.36)
    x = silence(1.5)
    for i, note in enumerate(["A4", "C5", "E5"]):
        put(x, i * 0.1, ranat(hz(note), 0.7), 0.6)
        put(x, i * 0.1, phin(hz(note), 0.7), 0.25)
    write("happy", room(x, 0.7, 0.14), 0.42)
    write("page", hiss(0.22, 500, 2600) * np.sin(np.linspace(0, np.pi, int(0.22 * RATE))) ** 3, 0.18)
    # One syllable of speech: a soft hum with a rounded start.
    write("voice", khaen(hz("A3"), 0.09, 0.02) + 0.5 * tone(hz("A3"), 0.09, [(1, 0.5, 1)], 0.05, 0.01), 0.28)
    # Chapter card and gifts: the xylophone climbs, and the reeds breathe in underneath.
    x = silence(3.0)
    for i, note in enumerate(["A4", "C5", "D5", "E5", "G5", "A5", "C6"]):
        put(x, i * 0.1, ranat(hz(note), 0.8), 0.5)
    for note in ("A3", "E4", "A4", "C5"):
        put(x, 0.7, khaen(hz(note), 1.3, 0.2), 0.24)
        put(x, 0.7, phin(hz(note), 1.5), 0.25)
    put(x, 0.7, ching(), 0.35)
    write("fanfare", room(x, 1.0, 0.18), 0.5)


if __name__ == "__main__":
    tap()
    place()
    perfect()
    kitchen()
    shop()
