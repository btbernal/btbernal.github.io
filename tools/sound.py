"""
Composes the sound for a screen's film or reel in code, timed to its moments, and lays it into the MP4.

    python3 tools/sound.py noisefloor assets/films/noisefloor.mp4
    python3 tools/sound.py kidsstudio assets/films/kidsstudio.mp4
    python3 tools/sound.py familyhub assets/films/familyhub.mp4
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


def kidsstudio(secs):
    T = Track(secs)
    # warm C major 9 on paper; it opens up as the picture takes its colour, and settles on the mark
    T.add(0, pad(9.0, [hz(n) for n in ("C3", "G3", "D4", "E4")], a=1.2, r=1.8), .2)
    T.add(3.6, pad(3.4, [hz(n) for n in ("A3", "E4", "G4", "B4")], a=.8, r=1.2, bright=.4), .09)
    T.add(8.55, pad(secs - 8.55 + .6, [hz(n) for n in ("C3", "G3", "C4", "E4", "G4")], a=.3, r=1.2, bright=.2), .16)
    # who's playing: the two avatars land, one is pressed and its ring draws
    for at, n in ((.3, "E5"), (.42, "G5")):
        T.add(at, tone(hz(n), .5, d=.12, parts=((1, 1), (3, .05))), .06)
    T.add(.95, click(), .26); T.add(1.02, bell(hz("C6"), 1.8, d=.7), .08)
    T.add(1.45, whoosh(.75, up=True, cut=(500, 3000)), .06)            # the avatar glides up
    for i, n in enumerate(("C5", "D5", "E5", "G5", "A5", "C6")):       # the tiles deal in
        T.add(1.86 + i * .07, tone(hz(n), .45, d=.1, parts=((1, 1), (3, .05))), .055)
    T.add(2.85, click(), .26)                                           # Color by Number
    T.add(3.1, whoosh(.7, up=True, cut=(600, 3800)), .09)              # the tile opens into the picture
    # each colour: its swatch lifts with a note a step higher, and soft taps run along its sweep
    for (at, dur), n in zip(((3.75, .85), (4.5, .32), (4.85, .32), (5.2, .32), (5.55, .28), (5.85, .34)), ("C5", "E5", "G5", "A5", "C6", "D6")):
        T.add(at - .1, tick(2600, .05), .1); T.add(at - .08, bell(hz(n), 1.4, d=.45), .06)
        steps = max(3, int(dur / .09))
        for k in range(steps):
            T.add(at + dur * k / steps, tick(1400 + 90 * (k % 4), .04), .045)
    T.add(6.38, bell(hz("C6"), 2.2, d=.9), .09); T.add(6.46, bell(hz("G6"), 2.0, d=.8), .06)   # 100%
    T.add(6.45, whoosh(.6, up=False, cut=(400, 2600)), .06)             # the picture steps back
    # a letter traced: three soft pencil strokes, then a star
    for a, b in ((7.05, 7.42), (7.42, 7.76), (7.8, 8.03)):
        T.add(a, whoosh(b - a + .06, up=True, cut=(1800, 6000)), .05)
    T.add(8.03, bell(hz("E6"), 1.6, d=.6), .06)
    # memory: two cards flip, then the pair is found
    for at in (7.1, 7.42):
        T.add(at + .12, tick(1800, .05), .12)
    T.add(7.78, bell(hz("G5"), 1.8, d=.7), .07); T.add(7.84, bell(hz("C6"), 1.8, d=.7), .06)
    T.add(8.15, whoosh(.7, up=False, cut=(400, 3000)), .07)             # both gather into the mark
    T.add(8.6, tone(hz("C2"), 2.4, a=.03, d=1.2, parts=((1, 1), (2, .4))), .1)   # the mark lands
    T.add(8.62, bell(hz("C5"), 2.6, d=1.3), .1)
    for i, n in enumerate(("E5", "G5", "C6")):                         # its three dots
        T.add(8.87 + i * .09, tone(hz(n), .6, d=.15, parts=((1, 1), (2, .1))), .07)
    T.add(9.0, bell(hz("G5"), 1.6, d=.9), .05)                          # the name
    return T.x


def familyhub(secs):
    T = Track(secs)
    # a warm F major 9 at home; it lifts when the together day is found, and settles on the name
    T.add(0, pad(9.0, [hz(n) for n in ("F3", "C4", "G4", "A4")], a=1.4, r=1.8), .2)
    T.add(4.5, pad(3.6, [hz(n) for n in ("D4", "A4", "C5", "E5")], a=.8, r=1.4, bright=.3), .08)
    T.add(8.5, pad(secs - 8.5 + .6, [hz(n) for n in ("F3", "C4", "F4", "A4", "C5")], a=.3, r=1.2, bright=.2), .16)
    T.add(.35, bell(hz("A5"), 2.4, d=1.1), .07); T.add(.8, bell(hz("C6"), 2.0, d=.9), .04)   # the greeting
    T.add(2.2, whoosh(.6, up=False, cut=(400, 2600)), .05)
    for i, n in enumerate(("F5", "A5", "C6")):                         # today's cards deal in
        T.add(2.75 + i * .1, tone(hz(n), .45, d=.1, parts=((1, 1), (3, .05))), .055)
    for i in range(7):                                                  # work dots land on the week
        T.add(3.55 + i * .08, tick(1500 + 70 * (i % 3), .04), .05)
    for i in range(2):                                                  # the search steps across two days
        T.add(4.2 + i * .22, tick(2200, .05), .11)
    T.add(4.64, bell(hz("C6"), 2.4, d=1.0), .1); T.add(4.72, bell(hz("F6"), 2.2, d=.9), .07)   # found: it turns gold
    T.add(5.5, whoosh(.7, up=True, cut=(500, 3200)), .07)              # over to the lists
    for at, n in ((6.95, "A5"), (7.45, "C6")):                         # two items ticked off
        T.add(at, click(), .22); T.add(at + .06, tone(hz(n), .5, d=.12, parts=((1, 1), (2, .1))), .07)
    T.add(8.2, whoosh(.7, up=False, cut=(400, 3000)), .07)
    T.add(8.6, tone(hz("F2"), 2.4, a=.03, d=1.2, parts=((1, 1), (2, .4))), .1)   # the name lands
    T.add(8.64, bell(hz("F5"), 2.6, d=1.3), .1); T.add(8.98, bell(hz("A5"), 1.8, d=.9), .05)
    return T.x


def main():
    name, mp4 = sys.argv[1], sys.argv[2]
    secs = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]))
    x = noisefloor(secs) if name == "noisefloor" else kidsstudio(secs) if name == "kidsstudio" else familyhub(secs) if name == "familyhub" else visionlive(secs, json.load(open(sys.argv[3])))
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
