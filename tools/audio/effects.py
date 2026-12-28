"""Effects. Anything with a pitch is tuned to A, so the game can play it anywhere in the music's scale."""
import numpy as np
from synth import RATE, bandpass, ching, drive, env, gong, horn, hz, kick, noise, phin, put, room, silence, string, thap, tone, wah, write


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


if __name__ == "__main__":
    tap()
    place()
    perfect()
