"""Effects. Anything with a pitch is tuned to A, so the game can play it anywhere in the music's scale."""
import numpy as np
from synth import RATE, bandpass, ching, drive, env, gong, horn, hz, khaen, kick, lowpass, noise, phin, put, room, silence, string, thap, tone, wah, write


def tap():
    """A muted string and a knuckle on the drum."""
    x = silence(0.16)
    put(x, 0, thap(), 0.5)
    put(x, 0.004, string(hz("A4"), 0.12, 0.9, 0.93), 0.9)
    write("tap", drive(x, 1.6), 0.5)


def place():
    """Cup on wood: kick for weight, plastic snap, ice jumping a moment later."""
    x = silence(0.5)
    put(x, 0, kick(), 0.8)
    put(x, 0.002, bandpass(noise(0.04), 1800, 6000) * env(int(0.04 * RATE), 0.0005, 0.006), 0.6)
    for at, f in ((0.05, 3100), (0.085, 4200), (0.13, 3600)):
        put(x, at, tone(f, 0.1, [(1, 0.5, 1), (1.47, 0.3, 0.6)], 0.018, 0.0005), 0.25)
    write("place", x, 0.75)


def perfect():
    """Tuk-tuk horn, a driven phin run with the wah opening up, and a gong underneath."""
    x = silence(3.1)
    put(x, 0, horn(hz("A4"), 0.09), 0.5)
    put(x, 0.13, horn(hz("A4"), 0.17), 0.55)
    put(x, 0.3, gong(), 0.5)
    put(x, 0.3, kick(), 0.8)
    run = silence(3.1)
    for i, note in enumerate(["A4", "C5", "D5", "E5", "G5", "A5", "C6", "A5"]):
        put(run, 0.3 + i * 0.062, phin(hz(note), 1.1 if i == 7 else 0.3, slide=-2 if i == 7 else 0), 0.8)
    put(x, 0, wah(run, lambda t: (t - 0.3) * 1.6), 0.9)
    put(x, 0.8, ching(), 0.5)
    write("perfect", room(x, 0.9, 0.14), 0.75)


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
        put(x, r.beta(1.5, 4) * 0.2, hiss(0.012, 2500, 9000, 0.003), r.uniform(0.2, 1))
    put(x, 0.0, thap(), 0.4)
    write("scoop", x, 0.6)
    # Water and tea, as loops. Pitch is raised by the game as the cup fills.
    write("pour", loopable(hiss(1.3, 500, 3800) * 0.25 + bubbles(1.3, 95, 380, 1100, 0.6)), 0.5, loop=True)
    write("steep", loopable(hiss(2.0, 200, 1200) * 0.05 + bubbles(2.0, 16, 240, 620, 0.7, 5)), 0.4, loop=True)
    # The perfect moment: finger cymbals over a held reed.
    x = silence(1.4)
    put(x, 0, ching(), 1)
    put(x, 0.09, ching(), 0.6)
    put(x, 0, khaen(hz("A4"), 0.5), 0.5)
    put(x, 0, khaen(hz("E5"), 0.5), 0.4)
    write("ready", room(x, 0.6, 0.12), 0.6)
    # Lifting the filter: cloth, then a run of drips.
    x = silence(0.9)
    put(x, 0, hiss(0.2, 300, 1800, 0.07), 0.6)
    for i in range(6):
        put(x, 0.12 + i * i * 0.017, bubbles(0.08, 14, 700, 1300, 1, i), 0.8)
    write("lift", x, 0.55)
    # A pull: a phin string with the wah opening, and liquid falling behind it.
    x = silence(0.8)
    put(x, 0, wah(phin(hz("A4"), 0.7, slide=-3), lambda t: 0.15 + t * 2.4), 0.9)
    put(x, 0.02, hiss(0.4, 700, 3500, 0.14), 0.25)
    write("pull", x, 0.65)
    x = silence(0.5)
    put(x, 0, thap(True), 0.5)
    put(x, 0.0, bubbles(0.12, 26, 260, 420, 1, 8), 1.2)
    put(x, 0.05, bubbles(0.1, 20, 420, 640, 1, 9), 0.8)
    write("plop", x, 0.65)
    x = silence(0.6)
    for at, f, v in ((0, 2900, 1), (0.03, 3700, 0.7), (0.085, 3300, 0.8), (0.11, 4600, 0.4), (0.19, 3900, 0.4)):
        put(x, at, tone(f, 0.16, [(1, 0.5, 1), (1.51, 0.35, 0.7), (2.4, 0.15, 0.3)], 0.03, 0.0004), v)
    put(x, 0, hiss(0.06, 1500, 7000, 0.01), 0.5)
    write("ice", x, 0.55)
    # Shaking: ice in a tin, played like a maraca.
    x = silence(0.16)
    for at in (0, 0.012, 0.03):
        put(x, at, hiss(0.05, 2400, 9500, 0.013), 0.8)
    put(x, 0, tone(1850, 0.12, [(1, 0.4, 1), (1.37, 0.3, 0.7)], 0.02), 0.5)
    write("shake", x, 0.55)
    write("whisk", hiss(0.13, 1200, 5200, 0.04) + 0.3 * tone(520, 0.13, [(1, 0.4, 1)], 0.02), 0.4)
    write("smear", lowpass(hiss(0.24, 250, 1500, 0.08), 1400) + 0.4 * bubbles(0.24, 40, 200, 380, 1, 12), 0.5)
    t = np.arange(int(1.0 * RATE)) / RATE
    motor = sum(np.sign(np.sin(2 * np.pi * f * t)) * a for f, a in ((110, 0.4), (165, 0.25), (221, 0.2))) * (1 + 0.2 * np.sin(2 * np.pi * 23 * t))
    write("blend", lowpass(motor, 1500) + hiss(1.0, 900, 4500) * 0.12, 0.35, loop=True)
    write("torch", loopable(hiss(1.3, 160, 1500) * 0.7 * (1 + 0.3 * np.sin(np.arange(int(1.3 * RATE)) / RATE * 2 * np.pi * 9)) + hiss(1.3, 3000, 8000) * 0.1), 0.45, loop=True)
    # Sealer: lever, kick drum, a bite of steam.
    x = silence(0.7)
    put(x, 0, tone(320, 0.1, [(1, 0.6, 1), (2.76, 0.4, 0.5)], 0.03), 0.6)
    put(x, 0.09, kick(), 1)
    put(x, 0.12, hiss(0.4, 2500, 9000, 0.1), 0.25)
    write("seal", x, 0.75)
    write("slide", hiss(0.34, 300, 2200) * np.sin(np.linspace(0, np.pi, int(0.34 * RATE))) ** 2, 0.35)
    x = silence(0.5)
    put(x, 0, hiss(0.3, 300, 2000, 0.1), 0.5)
    put(x, 0.06, bubbles(0.35, 40, 300, 900, 1, 15), 0.6)
    write("spill", x, 0.5)


def shop():
    # Door: two tuned cymbal strikes and a khaen chord, like the first bar of a song.
    x = silence(1.3)
    put(x, 0, ching(), 0.8)
    for i, note in enumerate(("A4", "D5", "E5")):
        put(x, 0.06 + i * 0.05, khaen(hz(note), 0.24), 0.5)
    put(x, 0.24, ching(False), 0.8)
    write("door", room(x, 0.7, 0.14), 0.5)
    # Coins: metal hits running up the scale over a drum roll.
    x = silence(1.1)
    for i, note in enumerate(["A5", "C6", "D6", "E6", "G6", "A6"]):
        f = hz(note)
        put(x, i * 0.055, tone(f, 0.35, [(1, 0.6, 1), (2.76, 0.35, 0.5), (5.4, 0.15, 0.25)], 0.07, 0.0005), 0.7)
        put(x, i * 0.055, thap(i % 3 == 0), 0.35)
    put(x, 0.33, ching(), 0.35)
    write("coins", room(x, 0.5, 0.1), 0.55)
    x = silence(1.2)
    put(x, 0, thap(True), 0.7)
    put(x, 0.09, thap(), 0.6)
    put(x, 0.18, horn(hz("E5"), 0.16), 0.45)
    put(x, 0.2, kick(), 0.8)
    put(x, 0.2, ching(), 0.4)
    write("buy", room(x, 0.5, 0.1), 0.6)
    # A miss: the phin slides down and the drum shrugs.
    x = silence(0.9)
    put(x, 0, wah(phin(hz("E4"), 0.4), lambda t: 0.7 - t * 2), 0.8)
    put(x, 0.2, wah(phin(hz("C4"), 0.6, slide=1.5), lambda t: 0.5 - t), 0.8)
    put(x, 0.42, thap(True), 0.6)
    write("oops", x, 0.55)
    x = silence(1.6)
    for i, note in enumerate(["A4", "C5", "E5"]):
        put(x, i * 0.09, phin(hz(note), 0.7), 0.6)
    put(x, 0.18, ching(), 0.4)
    write("happy", room(x, 0.7, 0.12), 0.55)
    write("page", hiss(0.2, 900, 6000) * np.sin(np.linspace(0, np.pi, int(0.2 * RATE))) ** 3, 0.3)
    # One syllable of speech, played on the mouth organ.
    write("voice", khaen(hz("A3"), 0.075, 0.006), 0.4)
    # Chapter card and new recipe.
    x = silence(3.4)
    put(x, 0, gong(), 0.8)
    for i, note in enumerate(["A3", "E4", "A4", "C5", "D5", "E5", "G5", "A5"]):
        put(x, 0.35 + i * 0.09, phin(hz(note), 1.4 if i == 7 else 0.4, slide=-2 if i == 7 else 0), 0.55)
    for note in ("A3", "E4", "A4", "C5"):
        put(x, 1.07, khaen(hz(note), 0.9), 0.45)
    put(x, 1.07, kick(), 0.8)
    put(x, 1.07, ching(), 0.5)
    write("fanfare", room(x, 1.0, 0.15), 0.7)


if __name__ == "__main__":
    tap()
    place()
    perfect()
    kitchen()
    shop()
