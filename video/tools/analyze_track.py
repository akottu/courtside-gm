"""Measure a track for the templates: its beat (period and phase) and where its sections start.
usage: python3 video/tools/analyze_track.py song.mp3 [approx_bpm]
Prints the beat period P and phase t0 (beat k falls at t0 + k*P), then, per 4-bar block, how loud it is,
how much bass and how bright, plus the biggest bass jumps (drops) and drop-outs (breakdowns) on beats.
Sections in the templates start on downbeats: pick them from the jumps, then check by ear."""
import sys, numpy as np, librosa

path = sys.argv[1]
start_bpm = float(sys.argv[2]) if len(sys.argv) > 2 else 120
y, sr = librosa.load(path, sr=22050)
onset = librosa.onset.onset_strength(y=y, sr=sr)
_, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr, start_bpm=start_bpm)
bt = librosa.frames_to_time(beats, sr=sr)
k = np.arange(len(bt))
guess = np.polyfit(k, bt, 1)[0]
# The period that best fits every beat (phase coherence), then the phase.
coh, P = max((abs(np.exp(2j * np.pi * bt / p).mean()), p) for p in np.linspace(guess * 0.97, guess * 1.03, 1201))
t0 = (np.angle(np.exp(2j * np.pi * bt / P).mean()) / (2 * np.pi) * P) % P
print(f"duration {len(y) / sr:.2f}s  bpm {60 / P:.3f}  P {P:.6f}  t0 {t0:.4f}  (fit {coh:.3f})")

hop = 256
S = np.abs(librosa.stft(y, hop_length=hop))
f = librosa.fft_frequencies(sr=sr)
tt = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop)
low = S[f < 150].sum(0)
rms = librosa.feature.rms(y=y, hop_length=hop)[0][: len(tt)]
cent = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=hop)[0][: len(tt)]
nb = int((tt[-1] - t0) / P)
per = np.array([[rms[(tt >= t0 + i * P) & (tt < t0 + (i + 1) * P)].mean(), low[(tt >= t0 + i * P) & (tt < t0 + (i + 1) * P)].mean()] for i in range(nb)])
mx = per.max(0)
print("\nblock  start    rms  bass  brightness(Hz)")
for b in range(0, nb, 16):
    a, e = t0 + b * P, t0 + min(b + 16, nb) * P
    m = (tt >= a) & (tt < e)
    r = per[b : b + 16].mean(0) / mx
    print(f"{b // 16:4d} {a:7.2f}   {r[0]:.2f}  {r[1]:.2f}  {cent[m].mean():6.0f}")
jumps = []
for i in range(2, nb - 2):
    before, after = per[i - 2 : i, 1].mean(), per[i : i + 2, 1].mean()
    jumps.append((np.log((after + 1e-6) / (before + 1e-6)), i))
print("\nbiggest bass jumps (beat, time, x):")
for v, i in sorted(jumps, reverse=True)[:8]:
    print(f"  beat {i:4d}  {t0 + i * P:7.2f}s  x{np.exp(v):.1f}")
print("biggest bass drop-outs:")
for v, i in sorted(jumps)[:8]:
    print(f"  beat {i:4d}  {t0 + i * P:7.2f}s  x{np.exp(v):.2f}")
