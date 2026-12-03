"""
An energetic, original track for a Courtside GM Reel, laid on the video's own beats.

  python3 hype.py OUT.wav DURATION DROP SERIES [KEY_SEMITONES] [SEED]

108 BPM, so each pick reveal (every 1.11 s) lands on a half bar. A riser builds through the
hook and drops at DROP (the draft starts); four-on-the-floor kick, claps, 16th hats, a
pumping offbeat bass and supersaw stabs on every reveal; a lead hook comes in at SERIES
(the series), with an impact on each section change and a hit-and-ring-out at the end.
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
out, DUR, DROP, SERIES = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
KEY = int(sys.argv[5]) if len(sys.argv) > 5 else 0
rng = np.random.default_rng(int(sys.argv[6]) if len(sys.argv) > 6 else 7)

BPM = 108
BEAT = 60 / BPM
T0 = DROP % BEAT  # the grid puts a downbeat on the drop
N = int(DUR * SR)
L = np.zeros(N)
R = np.zeros(N)
t_all = np.arange(N) / SR


def hz(semi):
    return 440.0 * 2 ** ((semi + KEY) / 12)


def place(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= N or i + len(sig) <= 0:
        return
    s = sig[max(0, -i):]
    i = max(0, i)
    e = min(N, i + len(s))
    buf[i:e] += gain * s[: e - i]


def both(sig, at, gain=1.0, pan=0.0):
    place(L, sig, at, gain * (1 - max(0, pan)))
    place(R, sig, at, gain * (1 + min(0, pan)))


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x)


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def kick():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / 0.22)
    click = filt(rng.standard_normal(n), "highpass", 3000) * np.exp(-t / 0.004) * 0.4
    return np.tanh(1.6 * (body + click))


def clap():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    noise = filt(rng.standard_normal(n), "bandpass", [900, 6000])
    e = np.zeros(n)
    for k, off in enumerate([0, 0.011, 0.022]):
        e += (t >= off) * np.exp(-(t - off).clip(0) / (0.012 if k < 2 else 0.16))
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.4
    return 0.7 * noise * e + tone


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    t = np.arange(n) / SR
    return filt(rng.standard_normal(n), "highpass", 7500) * np.exp(-t / (0.09 if open_ else 0.018))


def saw(f, n, detune=(0,), phase_rand=True):
    t = np.arange(n) / SR
    s = np.zeros(n)
    for d in detune:
        ff = f * 2 ** (d / 1200)
        p = rng.random() if phase_rand else 0
        s += 2 * ((ff * t + p) % 1) - 1
    return s / len(detune)


def supersaw_chord(notes, dur):
    n = int(dur * SR)
    s = sum(saw(hz(x), n, detune=(-18, -7, 0, 7, 18)) for x in notes)
    s = filt(s, "lowpass", 5200)
    return s * env(n, 0.004, dur * 0.45)


def riser(length):
    n = int(length * SR)
    t = np.arange(n) / SR
    x = t / length
    noise = rng.standard_normal(n)
    # sweep the noise up by blending two bands as it rises
    lo = filt(noise, "bandpass", [400, 2000])
    hi = filt(noise, "bandpass", [2500, 11000])
    sweep = (1 - x) * lo + x * hi
    f = hz(-12) * 2 ** (x * 2)  # two octaves up
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return (0.5 * sweep + 0.25 * tone) * (x ** 2.2)


def impact():
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.55)
    crash = filt(rng.standard_normal(n), "highpass", 4000) * np.exp(-t / 0.5) * 0.35
    return np.tanh(1.3 * boom) + crash


# A minor: Am - F - C - G (one chord per bar)
PROG = [[0, 3, 7], [-4, 0, 3], [-9, -5, -2], [-2, 2, 5]]
ROOTS = [-24, -28, -21, -26]
HOOK = [12, 15, 19, 15, 17, 15, 12, 10, 12, 15, 19, 22, 19, 17, 15, 12]  # lead, 8ths over two bars

beat_times = np.arange(T0, DUR, BEAT)
bar_of = lambda t: int(round((t - DROP) / (4 * BEAT))) % 4
END = DUR - 0.9  # the last hit; then it rings out

# Hook: filtered pulse and a riser into the drop.
both(riser(min(DROP, 4 * BEAT * 2)), DROP - min(DROP, 4 * BEAT * 2), 0.55)
for t in beat_times[beat_times < DROP]:
    both(filt(kick(), "lowpass", 400), t, 0.55)
    if int(round((t - T0) / BEAT)) % 2 == 1:
        both(hat(), t, 0.25)

# Kick track (also drives the sidechain pump).
duck = np.ones(N)
for t in beat_times[(beat_times >= DROP) & (beat_times < END)]:
    both(kick(), t, 0.95)
    i = int(t * SR)
    n = int(0.28 * SR)
    seg = 1 - 0.75 * np.exp(-np.arange(n) / SR / 0.09)
    e = min(N, i + n)
    duck[i:e] = np.minimum(duck[i:e], seg[: e - i])

music_L = np.zeros(N)
music_R = np.zeros(N)


def mplace(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    e = min(N, i + len(sig))
    music_L[i:e] += gain * (1 - max(0, pan)) * sig[: e - i]
    music_R[i:e] += gain * (1 + min(0, pan)) * sig[: e - i]


for k, t in enumerate(beat_times[(beat_times >= DROP) & (beat_times < END)]):
    b = int(round((t - DROP) / BEAT))
    if b % 2 == 1:
        both(clap(), t, 0.38)
    for s in range(4):  # 16th hats, accents on the offbeat
        both(hat(), t + s * BEAT / 4, 0.045 if s % 2 == 0 else 0.075, pan=0.3 if s % 2 else -0.3)
    both(hat(True), t + BEAT / 2, 0.06)
    chord = bar_of(t)
    # pumping offbeat bass, 8ths
    for s in (0.5,):
        n = int(BEAT * 0.48 * SR)
        f = hz(ROOTS[chord])
        bass = filt(saw(f, n, detune=(-6, 6)), "lowpass", 700) + 0.6 * np.sin(2 * np.pi * f * np.arange(n) / SR)
        mplace(bass * env(n, 0.003, 0.18), t + s * BEAT, 0.55)
    if b % 2 == 0:  # a stab on every reveal (every two beats)
        mplace(supersaw_chord([x + 12 for x in PROG[chord]], BEAT * 0.9), t, 0.32)
    if t >= SERIES:
        for j in range(2):  # the lead hook, 8ths
            idx = (b * 2 + j) % len(HOOK)
            n = int(BEAT * 0.45 * SR)
            note = saw(hz(HOOK[idx]), n, detune=(-9, 0, 9))
            note = filt(note, "lowpass", 4200) * env(n, 0.004, 0.16)
            mplace(note, t + j * BEAT / 2, 0.22, pan=0.2 if j else -0.2)

# A sustained pad bed under everything after the drop (sidechained).
for bt in np.arange(DROP, END, 4 * BEAT):
    n = int(4 * BEAT * SR)
    chord = bar_of(bt)
    pad = sum(saw(hz(x), n, detune=(-12, 0, 12)) for x in PROG[chord])
    pad = filt(pad, "lowpass", 1800) * np.minimum(1, np.arange(n) / SR / 0.05)
    mplace(pad, bt, 0.08)

L += music_L * duck
R += music_R * duck

# Impacts on the drop and the series, a riser into the series, the final hit.
both(impact(), DROP, 0.8)
if SERIES - DROP > 3:
    both(riser(2 * 4 * BEAT if SERIES - DROP > 8 * BEAT else SERIES - DROP - 0.5), SERIES - (2 * 4 * BEAT if SERIES - DROP > 8 * BEAT else SERIES - DROP - 0.5), 0.4)
    both(impact(), SERIES, 0.7)
both(impact(), END, 0.9)
both(supersaw_chord([x + 12 for x in PROG[0]] + [12], 1.2), END, 0.35)

mix = np.stack([L, R], axis=1)
mix = filt(mix.T, "highpass", 28).T
fade = np.ones(N)
fn = int(0.6 * SR)
fade[-fn:] = np.linspace(1, 0, fn)
mix *= fade[:, None]
mix = np.tanh(1.1 * mix / np.abs(mix).max())  # gentle saturation; loudness is set when muxing
mix /= np.abs(mix).max() / 0.95
wavfile.write(out, SR, (mix * 32767).astype(np.int16))
print(out, f"{DUR:.2f}s drop {DROP} series {SERIES}")
