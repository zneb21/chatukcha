"""The game's music: cozy molam. A soft phin and a wooden ranat, breathing khaen reeds, round bass and brushes, all in five-note scales."""
import numpy as np
from synth import RATE, bass, ching, hat, hz, khaen, kick, lowpass, phin, put, ranat, room, silence, snare, thap, write

DRUMS = {
    "kick": "x..x..x...x..x..",
    "snare": "....x..-.-..x..-",
    "hat": "x-x-x-xox-x-x-x-",
    "ching": "....o.......o...",
    "chap": "x.......x.......",
    "high": "..x..x.x..x..xx.",
    "low": "x.......x..x....",
}
FILL = {"kick": "x..x..x.x.......", "snare": "....x..xx.x-xxxx", "hat": "x-x-x-xo........", "ching": "............o...", "chap": "x.......x.......", "high": "..x..x.xxxx.x...", "low": "x.......x...x..."}
HIT = {"x": 1.0, "-": 0.4, "o": 1.0}
# What is left of the band in the quiet part.
HUSH = {"ching", "chap", "low"}


def breathe(lead, bars):
    """Plays the tune twice. The second time the reeds take it over quietly, then everybody comes back with company."""
    half = bars * 16
    first = [(s, n, k, b, "phin") for s, n, k, b in lead]
    quiet = [(half + (s + half // 2) % half, n, k, b, "khaen") for s, n, k, b in lead if (s + half // 2) % half < half // 2]
    back = [(half + (s + half // 2) % half, n, k, b, "both") for s, n, k, b in lead if (s + half // 2) % half >= half // 2]
    return first + quiet + back


def groove(bpm, bars, bass_lines, stabs, lead, drums=True, swing=0.16, pedal=2.0):
    """Everything sits on a 16-step bar. bass_lines and stabs repeat; lead is a list of (step, note, steps, slide)."""
    step = 60 / bpm / 4
    lead = breathe(lead, bars)
    x, guitar = silence(bars * 32 * step), silence(bars * 32 * step)
    when = lambda s: (s + (swing if s % 2 else 0)) * step
    loose = np.random.default_rng(5)
    for bar in range(bars * 2):
        at = bar * 16
        hush = bars <= bar < bars + bars // 2
        if drums:
            pattern = FILL if bar % 8 == 7 else DRUMS
            sounds = {"kick": kick, "snare": snare, "hat": hat, "ching": ching, "chap": lambda: ching(False), "high": thap, "low": lambda: thap(True)}
            levels = {"kick": 0.42, "snare": 0.26, "hat": 0.13, "ching": 0.16, "chap": 0.2, "high": 0.15, "low": 0.2}
            for name, row in pattern.items():
                if hush and name not in HUSH:
                    continue
                for i, c in enumerate(row):
                    if c != ".":
                        sound = hat(True) if name == "hat" and c == "o" else sounds[name]()
                        put(x, when(at + i) + loose.uniform(0, 0.006), sound, levels[name] * HIT[c] * loose.uniform(0.85, 1.05))
        for s, note, length in bass_lines[bar % len(bass_lines)]:
            put(x, when(at + s), bass(hz(note), length * step * 0.92), 0.3 if hush else 0.4)
        for s, notes, length in stabs[bar % len(stabs)]:
            for note in notes:
                put(x, when(at + s), khaen(hz(note), max(0.16, length * step * 1.3)), 0.12)
    for s, note, length, slide, voice in lead:
        if voice == "khaen":
            put(guitar, when(s), khaen(hz(note) / 2, max(0.3, length * step * 1.1), 0.07), 0.42)
            put(guitar, when(s), ranat(hz(note), 0.7), 0.2)
            continue
        put(guitar, when(s), phin(hz(note), max(0.35, length * step * 1.5), slide), 0.5)
        put(guitar, when(s), ranat(hz(note), 0.7), 0.42)
        # A second xylophone answers an octave below, half a beat late.
        if voice == "both" and length > 1:
            put(guitar, when(s + 2), ranat(hz(note) / 2, 0.6), 0.26)
    # The pedal barely moves: a slow sway instead of a bite.
    beat = 60 / bpm
    put(x, 0, guitar * (0.9 + 0.1 * np.sin(2 * np.pi * np.arange(len(guitar)) / RATE / (beat * pedal * 2))))
    # A short slap echo on the lead, three steps behind.
    put(x, 3 * step, lowpass(guitar, 1800), 0.18)
    return lowpass(room(x, 0.9, 0.16, wrap=True), 7000)


def phrase(bar, text, slide=()):
    """Reads "0:A4:2 3:C5:1" as step, note and length within a bar. Notes at steps in `slide` are bent into."""
    out = []
    for part in text.split():
        s, note, length = part.split(":")
        out.append((bar * 16 + int(s), note, int(length), -2 if int(s) in slide else 0))
    return out


BASS = [
    [(0, "A1", 3), (3, "A1", 1), (6, "C2", 2), (8, "D2", 2), (11, "E2", 1), (12, "G2", 2), (14, "E2", 2)],
    [(0, "A1", 3), (3, "A2", 1), (6, "G2", 1), (7, "E2", 2), (10, "D2", 2), (13, "C2", 1), (14, "G1", 2)],
]
AM = ["A3", "E4", "G4", "A4"]
DM = ["A3", "D4", "E4", "A4"]
STABS = [[(2, AM, 1), (5, AM, 1), (10, DM, 2)], [(2, AM, 1), (7, DM, 3), (13, AM, 1)]]


def title():
    hook = phrase(0, "0:A4:2 2:C5:1 3:D5:3 6:E5:2 8:D5:1 9:C5:1 10:D5:2 12:A4:3", (3, 12)) + phrase(1, "0:G4:1 1:A4:3 6:C5:1 7:D5:1 8:E5:4 13:D5:1 14:C5:2", (8,))
    answer = phrase(0, "0:E5:2 2:G5:1 3:A5:3 7:G5:1 8:E5:2 10:D5:1 11:E5:1 12:C5:3", (3,)) + phrase(1, "0:D5:1 1:C5:1 2:A4:4 8:G4:1 9:A4:1 10:C5:1 11:D5:1 12:A4:4", (2,))
    shift = lambda notes, bars: [(s + bars * 16, n, k, b) for s, n, k, b in notes]
    high = phrase(0, "0:A5:1 1:A5:1 3:G5:1 4:A5:2 7:C6:1 8:A5:1 9:G5:1 10:E5:2 13:G5:1 14:A5:2", (4,)) + phrase(1, "0:E5:1 1:D5:1 2:E5:1 3:G5:1 4:E5:1 5:D5:1 6:C5:1 7:D5:1 8:A4:6", (8,))
    lead = shift(hook, 0) + shift(answer, 2) + shift(hook, 4) + shift(high, 6) + shift(answer, 10) + shift(high, 12) + shift(answer, 14)
    write("music-title", groove(88, 16, BASS, STABS, lead), 0.6, loop=True, rate="72k")


def shifted(notes, bars):
    return [(s + bars * 16, n, k, b) for s, n, k, b in notes]


def day():
    """Chapter 1: a small band finding its feet. Laid-back, with room to think."""
    lines = [[(0, "D2", 4), (6, "F2", 2), (8, "G2", 3), (12, "A2", 3)], [(0, "D2", 4), (6, "C2", 2), (8, "A1", 4), (13, "C2", 2)]]
    stabs = [[(4, ["D4", "F4", "A4"], 2), (12, ["C4", "G4", "A4"], 2)], [(4, ["D4", "F4", "C5"], 2), (11, ["A3", "E4", "G4"], 3)]]
    a = phrase(0, "0:D5:3 3:F5:1 4:G5:4 10:F5:1 11:D5:1 12:C5:4", (4,)) + phrase(1, "2:A4:2 4:C5:2 6:D5:6 14:C5:1 15:D5:1", (6,))
    b = phrase(0, "0:A5:2 2:G5:2 4:F5:2 6:G5:1 7:F5:1 8:D5:5", (0,)) + phrase(1, "0:C5:2 2:D5:1 3:F5:3 8:D5:2 10:C5:1 11:A4:4", (3,))
    write("music-day", groove(80, 16, lines, stabs, shifted(a, 0) + shifted(b, 4) + shifted(a, 8) + shifted(b, 10) + shifted(a, 14), swing=0.22, pedal=4), 0.6, loop=True, rate="72k")


def funk():
    """Chapter 2 and after hours: the band has locked in."""
    lines = [[(0, "E2", 1), (1, "E2", 1), (3, "G2", 1), (4, "A2", 2), (7, "E2", 1), (10, "D2", 1), (11, "E2", 1), (14, "B1", 2)], [(0, "E2", 1), (3, "E3", 1), (6, "D3", 1), (7, "B2", 2), (10, "A2", 1), (11, "G2", 1), (12, "A2", 1), (14, "G2", 2)]]
    em = ["B3", "E4", "G4", "D5"]
    stabs = [[(2, em, 1), (3, em, 1), (9, em, 1)], [(2, em, 1), (6, ["A3", "E4", "A4"], 1), (13, em, 1), (15, em, 1)]]
    a = phrase(0, "0:E5:1 1:G5:1 3:A5:2 6:G5:1 7:E5:1 9:D5:1 10:E5:3", (3,)) + phrase(1, "0:B4:1 1:D5:1 3:E5:2 6:D5:1 7:B4:1 9:A4:1 10:B4:4", (10,))
    b = phrase(0, "0:B5:3 4:A5:1 5:G5:1 6:A5:3 10:G5:1 11:E5:1 12:G5:3", (0, 6)) + phrase(1, "0:E5:1 1:D5:1 2:E5:1 3:G5:1 4:A5:1 5:G5:1 6:E5:2 9:D5:1 10:E5:5", (10,))
    write("music-groove", groove(92, 16, lines, stabs, shifted(a, 2) + shifted(b, 6) + shifted(a, 8) + shifted(b, 12) + shifted(b, 14), swing=0.12), 0.6, loop=True, rate="72k")


def rain():
    """Chapter 3: brushes gone quiet, long reeds, a lonely lead."""
    lines = [[(0, "A1", 7), (10, "E2", 5)], [(0, "F1", 7), (10, "C2", 5)], [(0, "D2", 7), (10, "A1", 5)], [(0, "E2", 7), (10, "G1", 5)]]
    stabs = [[(0, ["A3", "E4", "C5"], 13)], [(0, ["A3", "C4", "E4"], 13)], [(0, ["A3", "D4", "F4"], 13)], [(0, ["G3", "D4", "E4"], 13)]]
    a = phrase(0, "0:E5:6 8:D5:2 10:C5:4", (0,)) + phrase(1, "0:A4:8 12:C5:2 14:D5:2") + phrase(2, "0:F5:5 6:E5:2 8:D5:6", (0,)) + phrase(3, "0:E5:4 6:D5:1 7:C5:1 8:B4:7")
    write("music-rain", groove(68, 12, lines, stabs, shifted(a, 0) + shifted(a, 8), drums=False, swing=0.1, pedal=8), 0.6, loop=True, rate="72k")


def rush():
    """Chapter 4: everyone is in the queue and the drummer is smiling."""
    lines = [[(0, "G1", 1), (2, "G2", 1), (3, "G1", 1), (5, "A#1", 1), (6, "C2", 2), (8, "D2", 1), (10, "D3", 1), (11, "C3", 1), (13, "A#2", 1), (14, "G2", 1)]]
    gm = ["G3", "D4", "F4", "A#4"]
    stabs = [[(2, gm, 1), (6, gm, 1), (10, gm, 1), (14, gm, 1)], [(2, gm, 1), (6, gm, 1), (9, gm, 1), (12, ["F3", "C4", "F4"], 2)]]
    a = phrase(0, "0:G5:1 1:G5:1 2:F5:1 3:D5:1 4:F5:2 6:G5:2 8:A#5:1 9:G5:1 10:F5:1 11:D5:1 12:C5:3", (6,)) + phrase(1, "0:D5:1 1:F5:1 2:D5:1 3:C5:1 4:A#4:2 6:C5:1 7:D5:1 8:G4:6", (8,))
    b = phrase(0, "0:D6:2 2:C6:1 3:A#5:1 4:C6:2 6:A#5:1 7:G5:1 8:A#5:2 10:G5:1 11:F5:1 12:G5:4", (0,)) + phrase(1, "0:F5:1 1:G5:1 2:F5:1 3:D5:1 4:C5:1 5:D5:1 6:F5:1 7:D5:1 8:G5:6", (8,))
    write("music-rush", groove(98, 16, lines, stabs, shifted(a, 0) + shifted(a, 2) + shifted(b, 6) + shifted(a, 8) + shifted(b, 12), swing=0.06, pedal=1), 0.6, loop=True, rate="72k")


def festival():
    """Chapter 5: the whole street is playing."""
    lines = [[(0, "D2", 2), (3, "D2", 1), (4, "F2", 2), (6, "G2", 2), (8, "A2", 2), (11, "G2", 1), (12, "F2", 2), (14, "C2", 2)], [(0, "D2", 2), (3, "D3", 1), (6, "C3", 1), (7, "A2", 1), (8, "G2", 2), (10, "A2", 2), (12, "C3", 2), (14, "C2", 2)]]
    dm = ["D4", "A4", "D5", "F5"]
    stabs = [[(0, dm, 2), (3, dm, 1), (8, ["C4", "G4", "C5", "E5"], 2), (11, dm, 1)], [(0, dm, 2), (6, dm, 1), (10, ["A3", "E4", "A4", "C5"], 3)]]
    a = phrase(0, "0:D5:1 1:F5:1 2:G5:1 3:A5:3 6:G5:1 7:A5:1 8:C6:3 12:A5:2 14:G5:2", (3, 8)) + phrase(1, "0:A5:3 4:G5:1 5:F5:1 6:D5:2 8:F5:1 9:G5:1 10:F5:1 11:D5:4", (0,))
    b = phrase(0, "0:D6:4 4:C6:1 5:A5:1 6:C6:2 8:A5:1 9:G5:1 10:A5:1 11:C6:1 12:A5:4", (0,)) + phrase(1, "0:G5:2 2:A5:1 3:G5:1 4:F5:1 5:D5:1 6:C5:1 7:D5:1 8:D5:7", (8,))
    x = groove(100, 16, lines, stabs, shifted(a, 0) + shifted(a, 2) + shifted(b, 4) + shifted(a, 8) + shifted(b, 10) + shifted(b, 12) + shifted(a, 14), swing=0.1)
    write("music-festival", x, 0.6, loop=True, rate="72k")


def heat(name, bpm, bars, chords, swing, wet=False):
    """The layer a hot streak adds. It has the same length as its tune and is played on top of it, in step."""
    step = 60 / bpm / 4
    bars *= 2
    x, guitar = silence(bars * 16 * step), silence(bars * 16 * step)
    when = lambda s: (s + (swing if s % 2 else 0)) * step
    loose = np.random.default_rng(9)
    for bar in range(bars):
        at = bar * 16
        chord = [hz(n) for n in chords[bar % len(chords)]]
        for i in range(0, 16, 4 if wet else 2):
            put(x, when(at + i), ching(i % 8 == 4), 0.13)
        if not wet:
            for i, c in enumerate("x.xx.xx.x.xxx.x." if bar % 2 else "x..x..x.x..x.xx."):
                if c == "x":
                    put(x, when(at + i) + loose.uniform(0, 0.005), thap(), 0.2 * loose.uniform(0.7, 1.1))
        # A second xylophone runs up and down the chord an octave above the band.
        steps = (2, 6, 10, 14) if wet else (1, 3, 4, 6, 9, 11, 12, 14)
        for k, s in enumerate(steps):
            order = k if bar % 2 else len(steps) - 1 - k
            put(guitar, when(at + s), ranat(chord[order % len(chord)] * (2 if order >= len(chord) else 1), 0.5), 0.5)
        if bar % 4 == 3:
            for f in chord[:3]:
                put(x, when(at + 12), khaen(f * 2, step * 3.6), 0.14)
    put(x, 0, guitar)
    write(name, lowpass(room(x, 0.9, 0.18, wrap=True), 6000), 0.4, loop=True, rate="48k")


def heats():
    heat("heat-day", 80, 16, [["D4", "F4", "A4"], ["C4", "F4", "A4"], ["D4", "G4", "A4"], ["C4", "D4", "A4"]], 0.22)
    heat("heat-groove", 92, 16, [["E4", "G4", "B4"], ["D4", "E4", "A4"]], 0.12)
    heat("heat-rain", 68, 12, [["A3", "C4", "E4"], ["A3", "C4", "D4"], ["A3", "D4", "E4"], ["G3", "D4", "E4"]], 0.1, wet=True)
    heat("heat-rush", 98, 16, [["G4", "A#4", "D5"], ["F4", "A#4", "C5"]], 0.06)
    heat("heat-festival", 100, 16, [["D4", "F4", "A4"], ["C4", "G4", "A4"], ["D4", "G4", "C5"], ["A3", "D4", "G4"]], 0.1)


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor

    with ProcessPoolExecutor() as pool:
        for job in [pool.submit(f) for f in (title, day, funk, rain, rush, festival, heats)]:
            job.result()
