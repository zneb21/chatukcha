"""Small synthesizer used for all of the game's sound: phin, khaen, bass, drums, ching and foley."""
import subprocess
import wave
from pathlib import Path
import numpy as np

RATE = 44100
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/audio"
rng = np.random.default_rng(27)


def silence(seconds):
    return np.zeros(int(seconds * RATE))


def env(n, attack, decay):
    t = np.arange(n) / RATE
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)


def tone(freq, seconds, partials, decay, attack=0.002):
    """Adds sine partials given as (ratio, level, decay share)."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    return sum(level * np.sin(2 * np.pi * freq * ratio * t) * env(n, attack, decay * share) for ratio, level, share in partials)


def drive(x, amount):
    """Tube-style overdrive: louder peaks fold over softly, more on one side than the other."""
    return np.tanh(x * amount + 0.15) - np.tanh(0.15)


def string(freq, seconds, bright=0.5, sustain=0.996, pick=0.18):
    """A plucked steel string: a burst of noise going round a loop that slowly dulls it."""
    size = max(8, int(RATE / freq))
    burst = rng.uniform(-1, 1, size)
    burst = bright * burst + (1 - bright) * (burst + np.roll(burst, 1) + np.roll(burst, 2)) / 3
    burst -= np.roll(burst, int(size * pick))
    loops = int(seconds * RATE / size) + 2
    out = np.empty((loops, size))
    for i in range(loops):
        out[i] = burst
        burst = sustain * 0.5 * (burst + np.roll(burst, 1))
    # The loop is a whole number of samples, so stretch it slightly to land exactly on the note.
    x = out.ravel()
    at = np.arange(int(seconds * RATE)) * freq * (size + 0.5) / RATE
    return np.interp(at, np.arange(len(x)), x, right=0) * 0.6


def bend(x, semitones, seconds):
    """Slides into the note from `semitones` away."""
    n = len(x)
    t = np.arange(n) / RATE
    speed = 2 ** (semitones * np.clip(1 - t / seconds, 0, 1) / 12)
    return np.interp(np.cumsum(speed), np.arange(n), x, right=0)


def phin(freq, seconds=0.9, slide=0.0):
    """The lead: an Isan lute, plucked with the thumb. Round and warm, never sharp."""
    x = string(freq, seconds, 0.35, 0.996)
    if slide:
        x = bend(x, slide, 0.09)
    return lowpass(drive(x * env(len(x), 0.003, seconds * 0.7), 1.3), 3600) * 1.1


def ranat(freq, seconds=0.6):
    """A wooden bar under a soft mallet, like the Thai xylophone."""
    x = tone(freq, seconds, [(1, 0.9, 1), (2, 0.12, 0.5), (3.93, 0.16, 0.22), (9.1, 0.04, 0.08)], 0.17, 0.003)
    knock = tone(freq * 0.5, 0.05, [(1, 0.3, 1)], 0.012, 0.002)
    x[: len(knock)] += knock
    return x


def pop(freq, seconds=0.09):
    """A round little pop, like a bubble or a cork."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    return np.sin(2 * np.pi * np.cumsum(freq * (1 + 1.1 * t / seconds)) / RATE) * env(n, 0.004, seconds * 0.3)


def toot(freq, seconds):
    """A toy tuk-tuk's horn: two friendly pipes a third apart."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    shape = np.minimum(1, t / 0.018) * np.minimum(1, (seconds - t) / 0.05)
    wave = lambda f: np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t) + 0.09 * np.sin(6 * np.pi * f * t)
    return (wave(freq) + 0.8 * wave(freq * 1.26)) * shape * 0.35


def brush(seconds=0.12):
    """A wire brush on a drum skin."""
    n = int(seconds * RATE)
    return bandpass(noise(seconds), 900, 4200) * np.minimum(1, np.arange(n) / RATE / 0.012) * np.exp(-np.arange(n) / RATE / (seconds * 0.3)) * 0.5


def khaen(freq, seconds, attack=0.045):
    """A bamboo mouth organ breathed into gently: two slightly unequal reeds."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    flutter = 1 + 0.07 * np.sin(2 * np.pi * 5.2 * t)
    x = np.zeros(n)
    for k in range(1, 8):
        level = (1.0 if k % 2 else 0.5) / k**1.5
        x += level * (np.sin(2 * np.pi * freq * k * t) + 0.7 * np.sin(2 * np.pi * freq * 1.003 * k * t + k))
    shape = np.minimum(1, t / min(attack, seconds / 3)) * np.minimum(1, (seconds - t) / min(0.07, seconds / 3))
    return x * flutter * shape * 0.2


def bass(freq, seconds=0.4):
    n = int(seconds * RATE)
    x = string(freq, seconds, 0.12, 0.998, 0.3) * 0.5 + tone(freq, seconds, [(1, 0.75, 1), (2, 0.55, 0.8), (3, 0.14, 0.5)], seconds * 0.8, 0.008)
    return lowpass(x * np.minimum(1, (n - np.arange(n)) / 900), 1400) * 0.75


def kick():
    n = int(0.28 * RATE)
    t = np.arange(n) / RATE
    return np.sin(2 * np.pi * np.cumsum(50 + 70 * np.exp(-t / 0.025)) / RATE) * env(n, 0.004, 0.085)


def snare():
    """A brush and a wood block rather than a crack."""
    x = brush(0.2)
    knock = tone(420, 0.08, [(1, 0.35, 1), (2.4, 0.12, 0.5)], 0.02, 0.002)
    x[: len(knock)] += knock
    return x


def hat(open_=False):
    s = 0.16 if open_ else 0.07
    n = int(s * RATE)
    return bandpass(noise(s), 3500, 8000) * env(n, 0.005, 0.05 if open_ else 0.018) * 0.35


def ching(ring=True):
    """Small thick finger cymbals, touched rather than struck."""
    parts = [(1, 0.6, 1), (1.008, 0.4, 0.9), (2.71, 0.1, 0.4)]
    return tone(1760, 0.8 if ring else 0.09, parts, 0.24 if ring else 0.02, 0.003) * 0.32


def thap(low=False):
    """Goblet hand drum, with the skin's quick drop in pitch."""
    n = int(0.25 * RATE)
    t = np.arange(n) / RATE
    f = 105 if low else 250
    return (np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * np.exp(-t / 0.02))) / RATE) * env(n, 0.001, 0.08 if low else 0.045)) * 0.7


def wah(x, wave, low=420, high=2300, width=0.55, block=1024):
    """A wah pedal. `wave` gives the pedal position from 0 to 1 at each time in seconds."""
    hop = block // 4
    window = np.hanning(block + 1)[:-1]
    padded = np.pad(x, (block, block * 2))
    starts = np.arange(0, len(padded) - block, hop)
    frames = padded[starts[:, None] + np.arange(block)] * window
    f = np.maximum(np.fft.rfftfreq(block, 1 / RATE), 1)
    centre = low * (high / low) ** np.clip(wave((starts - block / 2) / RATE), 0, 1)
    curve = 0.22 + 1.9 * np.exp(-((np.log2(f[None, :] / centre[:, None]) / width) ** 2))
    done = np.fft.irfft(np.fft.rfft(frames) * curve, block) * window
    out = np.zeros(len(padded))
    for i, at in enumerate(starts):
        out[at : at + block] += done[i]
    return out[block : block + len(x)] / 1.5


def lowpass(x, cutoff):
    f = np.fft.rfft(x)
    hz = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(f / (1 + (hz / cutoff) ** 4), len(x))


def bandpass(x, low, high):
    f = np.fft.rfft(x)
    hz = np.maximum(np.fft.rfftfreq(len(x), 1 / RATE), 1)
    return np.fft.irfft(f / (1 + (hz / high) ** 4) / (1 + (low / hz) ** 4), len(x))


def noise(seconds):
    return rng.normal(0, 1, int(seconds * RATE))


def put(track, at, sound, level=1.0):
    """Adds a sound at a time in seconds. Tails wrap round to the start, which is what makes loops seamless."""
    i = int(at * RATE)
    index = (i + np.arange(len(sound))) % len(track)
    np.add.at(track, index, sound * level)


def room(x, seconds=1.1, level=0.16, wrap=False):
    """A short, warm room."""
    n = int(seconds * RATE)
    impulse = lowpass(rng.normal(0, 1, n) * np.exp(-np.arange(n) / RATE / (seconds / 5)), 3200)
    impulse /= np.sqrt((impulse**2).sum())
    size = len(x) if wrap else len(x) + n
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(np.pad(impulse, (0, max(0, size - n)))[:size]), size)
    return (x if wrap else np.pad(x, (0, n))) + wet * level


def hz(note):
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    step = names[note[0]] + (1 if "#" in note else -1 if "b" in note else 0)
    return 440 * 2 ** ((step + 12 * (int(note[-1]) + 1) - 69) / 12)


def write(name, x, peak=0.8, loop=False, rate="96k"):
    """Loops get a tenth of a second of overlap on both ends, so the player can loop inside the file without a gap."""
    OUT.mkdir(parents=True, exist_ok=True)
    x = x / (np.abs(x).max() or 1) * peak
    if loop:
        k = RATE // 10
        x = np.concatenate([x[-k:], x, x[:k]])
    else:
        x = x[: np.max(np.nonzero(np.abs(x) > 0.0008)[0]) + 1]
        fade = min(400, len(x))
        x[-fade:] *= np.linspace(1, 0, fade)
    raw = OUT / f"{name}.wav"
    with wave.open(str(raw), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-c:a", "aac", "-b:a", rate, str(OUT / f"{name}.m4a")], check=True)
    raw.unlink()
