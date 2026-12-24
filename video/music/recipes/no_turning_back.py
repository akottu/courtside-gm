"""No Turning Back (the Sunk Cost videos): one cut on bar lines, then sped up a hair.
usage (from the repo root): python3 video/music/recipes/no_turning_back.py "NEFFEX - No Turning Back.mp3" <out dir>
Makes no-turning-back-2m.wav (120 s) and no-turning-back-short.wav (60 s), both at -14 LUFS.
The original: 120 BPM, a bar every 2.0 s, bar 0 at 0.024 s; the drop at bar 8, the hi-hat verse at 12, the part
cut here at 28-44, the loud verse at 44, the break at 52, the build at 56, the final at 60, the end at 76."""
import subprocess, sys, tempfile, os
import numpy as np, soundfile as sf

src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
norm = os.path.join(here, "..", "..", "tools", "normalize.sh")
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", f"{tmp}/o.wav"], check=True)
y, sr = sf.read(f"{tmp}/o.wav")
BAR, B0 = 2.0, 0.024
bar = lambda n: B0 + n * BAR
# Cut bars 28-44: the hi-hat verse runs straight into the loud verse. A 12 ms equal-power crossfade just before
# the downbeat keeps the downbeat's attack whole.
x = 0.012
A, B, n = int((bar(28) - x) * sr), int((bar(44) - x) * sr), int(x * sr)
f = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
y = np.concatenate([y[:A], y[A : A + n] * f[::-1] + y[B : B + n] * f, y[B + n :]])
# Keep up to the last hit (bar 76 of the original, now bar 60) and two seconds of its ring.
y = y[: int((bar(76) - 32 + 2.5) * sr)]
sf.write(f"{tmp}/cut.wav", y, sr)
R = (len(y) / sr) / 120.0
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", f"{tmp}/cut.wav", "-af",
                f"rubberband=tempo={R}:pitchq=quality:transients=crisp,afade=t=out:st=118.2:d=1.8", f"{tmp}/2m.wav"], check=True)
subprocess.run(["bash", norm, f"{tmp}/2m.wav", f"{out}/no-turning-back-2m.wav"], check=True, stdout=subprocess.DEVNULL)
# The Short: from bar 28 of the 2:00 version (the loud verse), 60 s, rising from 30% over its first bar.
m, _ = sf.read(f"{out}/no-turning-back-2m.wav")
BAR2 = BAR / R
s0 = B0 / R + 28 * BAR2
seg = m[int(s0 * sr) : int(s0 * sr) + 60 * sr].copy()
ramp = np.clip(np.arange(len(seg)) / (BAR2 * sr), 0, 1) * 0.7 + 0.3
seg *= ramp[:, None]
k = int(2.5 * sr)
seg[-k:] *= np.linspace(1, 0, k)[:, None]
sf.write(f"{tmp}/short.wav", seg, sr)
subprocess.run(["bash", norm, f"{tmp}/short.wav", f"{out}/no-turning-back-short.wav"], check=True, stdout=subprocess.DEVNULL)
print(f"speed x{R:.4f}, bar {BAR2:.5f} s, short from {s0:.3f} s")
