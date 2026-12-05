"""
Composes the sound for a screen's film or reel in code, timed to its moments, and lays it into the MP4.

    python3 tools/sound.py noisefloor assets/films/noisefloor.mp4
    python3 tools/sound.py visionlive assets/sites/visionlive-reel.mp4 tools/sites/visionlive-events.json

Everything is synthesised: a soft pad underneath, and small sounds (ticks, chimes, a click, a
low swell) on the moments that matter. Quiet on purpose: the room screens are silent until the
visitor presses Sound, and then it should feel like the room, not an advert. Needs numpy and ffmpeg.
"""
import json, subprocess, sys, tempfile, os, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def env(n, a, d):
    """attack a seconds, then an exponential decay with time constant d"""
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)


def tone(f, dur, a=.004, d=.4, parts=((1, 1), (2, .25), (3, .08)), detune=0):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum(g * np.sin(2 * np.pi * f * k * (1 + detune * k) * t) for k, g in parts)
    return s * env(n, a, d)


def bell(f, dur=2.2, d=.9):   # glassy: a bright inharmonic partial that dies fast over a warm one
    return tone(f, dur, .002, d, ((1, 1), (2.76, .35), (5.4, .12))) * .8 + tone(f * 2, dur, .002, d * .35, ((1, .25),))


def tick(f=2400, dur=.08):
    n = int(dur * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) * .6 + rng.standard_normal(n) * .25) * np.exp(-t / .012)


def click():
    a, b = tick(1500, .06), tick(3800, .06)
    return a * .9 + b * .4


def lowpass(x, cut):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / cut) ** 4), len(x))


def whoosh(dur, up=True, cut=(500, 3500)):
    """filtered air; a rising one gets brighter as it goes, a falling one darker"""
    n = int(dur * SR); x = rng.standard_normal(n); k = np.linspace(0, 1, n)
    lo, hi = lowpass(x, cut[0]), lowpass(x, cut[1])
    m = k if up else 1 - k
    return (lo * (1 - m) + hi * m) * np.sin(np.pi * k) ** 2 * .5


def pad(dur, notes, a=1.6, r=2.0, bright=0.):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for f in notes:
        for dt in (-.0025, .0025):   # two slightly detuned voices: slow chorus
            s += np.sin(2 * np.pi * f * (1 + dt) * t) + bright * .3 * np.sin(2 * np.pi * 2 * f * (1 + dt) * t)
    s /= len(notes) * 2
    e = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r)
    return lowpass(s * np.clip(e, 0, 1), 1800)


def reverb(x, secs=2.4, mix=.28):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / (secs / 5)); ir = lowpass(ir, 4000); ir /= np.abs(ir).sum() ** .5 * 8
    L = len(x) + n; F = 1 << (L - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir, F), F)[:len(x)]
    return x * (1 - mix) + wet * mix * 3


class Track:
    def __init__(self, secs): self.x = np.zeros(int(secs * SR) + SR)
    def add(self, at, s, g=1.):
        i = int(at * SR); j = min(len(self.x), i + len(s))
        if i < len(self.x): self.x[i:j] += s[:j - i] * g


def hz(note):   # 'A3' style names, sharps only
    names = "C C# D D# E F F# G G# A A# B".split()
    o = int(note[-1]); i = names.index(note[:-1])
    return 440 * 2 ** ((i - 9) / 12 + (o - 4))


def noisefloor(secs):
    T = Track(secs)
    # a calm D major 9 bed; it opens up a little when the lit things appear, and settles on the mark
    T.add(0, pad(10.4, [hz(n) for n in ("D3", "A3", "E4", "F#4")]), .22)
    T.add(3.7, pad(6.7, [hz(n) for n in ("B3", "F#4", "C#5")], a=.9, bright=.4), .10)
    T.add(10.2, pad(secs - 10.2 + .6, [hz(n) for n in ("D3", "A3", "D4", "F#4", "A4")], a=.25, r=1.4, bright=.2), .17)
    # the day drifts in: soft plinks, most important first (same order and times as the film)
    for i, (at, n) in enumerate(zip([.35, .5, .62, .72, .8, .87, .93, .98], ("F#5", "A5", "E5", "D5", "B4", "A4", "F#4", "E4"))):
        T.add(at + .12, tone(hz(n), .5, d=.12, parts=((1, 1), (3, .05))), .07 - i * .004)
    T.add(2.75, whoosh(1.4, up=False, cut=(300, 2400)), .16)      # the noise sinks below the line
    for k, at in enumerate((3.75, 3.81, 3.87)):                    # three things light up
        T.add(at, bell(hz(("A5", "C#6", "E6")[k])), .09)
    T.add(4.65, whoosh(.8, up=True, cut=(600, 4200)), .12)        # the request grows into its card
    T.add(5.9, click(), .35)                                        # Hand it off
    for k, at in enumerate((6.85, 7.4, 7.8, 8.1)):                  # the steps tick off, each a step higher
        T.add(at + .05, tick(1900 + k * 260, .07), .22); T.add(at + .05, tone(hz(("D5", "E5", "F#5", "A5")[k]), .4, d=.09), .06)
    T.add(8.4, bell(hz("D6"), d=1.1), .11); T.add(8.52, bell(hz("A6"), d=1.1), .08)   # done
    T.add(9.4, whoosh(1.0, up=False, cut=(400, 3000)), .12)        # the card folds into the point
    T.add(10.35, tone(hz("D2"), 3.0, a=.03, d=1.4, parts=((1, 1), (2, .4))), .11)    # the point ignites
    T.add(10.38, bell(hz("D5"), 3.2, d=1.6), .13); T.add(10.42, bell(hz("F#5"), 3.2, d=1.6), .07)
    T.add(11.4, bell(hz("A5"), 2.5, d=1.2), .06)                    # the wordmark lands
    return T.x


def visionlive(secs, events):
    T = Track(secs)
    # a lighter bed in teal's key, E major 9, under the whole reel
    T.add(0, pad(secs, [hz(n) for n in ("E3", "B3", "F#4", "G#4")], a=2.5, r=2.5), .16)
    notes = ["B4", "C#5", "E5", "F#5", "G#5", "B5", "C#6"]
    k = 0
    for e in events:
        if e["kind"] == "scroll":
            T.add(e["t"], whoosh(max(.5, e["ms"] / 1000), up=False, cut=(300, 1600)), .07)
        elif e["kind"] == "click":
            T.add(e["t"], click(), .28)
        elif e["kind"] == "say" and e.get("words"):   # each caption gets a quiet note, climbing through the story
            T.add(e["t"] + .1, bell(hz(notes[min(k, len(notes) - 1)]), 1.8, d=.7), .06); k += 1
        elif e["kind"] == "cut":
            T.add(e["t"] - .3, whoosh(.9, up=True, cut=(500, 3000)), .08)
    return T.x


def main():
    name, mp4 = sys.argv[1], sys.argv[2]
    secs = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]))
    x = noisefloor(secs) if name == "noisefloor" else visionlive(secs, json.load(open(sys.argv[3])))
    x = reverb(x)[: int(secs * SR)]
    fade = int(.4 * SR); x[-fade:] *= np.linspace(1, 0, fade)
    x = x / max(1e-9, np.abs(x).max()) * .7                      # peaks at about -3 dB
    st = np.stack([x, np.roll(x, 220) * .96], 1)                    # a touch of width
    d = tempfile.mkdtemp(); w = os.path.join(d, "s.wav"), os.path.join(d, "o.mp4")
    with wave.open(w[0], "wb") as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((st * 32767).astype("<i2").tobytes())
    subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-i", mp4, "-i", w[0], "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                           "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", w[1]])
    os.replace(w[1], mp4)
    print(mp4, round(os.path.getsize(mp4) / 1024), "KB")


if __name__ == "__main__":
    main()
