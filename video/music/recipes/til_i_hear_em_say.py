"""Til I Hear 'Em Say, version A (the Full GM videos): one cut on bar lines, at the original speed.
usage (from the repo root): python3 video/music/recipes/til_i_hear_em_say.py "NEFFEX - Til I Hear 'Em Say.mp3" <out dir>
Makes til-i-hear-em-say-2m.wav (120 s) and til-i-hear-em-say-short.wav (60 s), both at -14 LUFS.
The original: 88.0 BPM, a beat every 0.6818 s, bar 0 at 0.036 s; the verse at bar 4, the full beat at 8, the
first quiet stretch at 12, the first hook at 20, the second verse at 28 (cut here), the second quiet stretch at
36, the last hook at 44, the end at 52."""
import subprocess, sys, tempfile, os
import numpy as np, soundfile as sf

src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
norm = os.path.join(here, "..", "..", "tools", "normalize.sh")
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", f"{tmp}/o.wav"], check=True)
y, sr = sf.read(f"{tmp}/o.wav")
BAR, B0 = 4 * 0.6818, 0.036
bar = lambda n: B0 + n * BAR
# Cut the second verse and its full beat (bars 28-36): the first hook runs straight into the second quiet
# stretch. A 12 ms equal-power crossfade just before the downbeat keeps the downbeat's attack whole.
x = 0.012
A, B, n = int((bar(28) - x) * sr), int((bar(36) - x) * sr), int(x * sr)
f = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
y = np.concatenate([y[:A], y[A : A + n] * f[::-1] + y[B : B + n] * f, y[B + n :]])
y = y[: int(120.0 * sr)].copy()
k = int(1.5 * sr)
y[-k:] *= np.linspace(1, 0, k)[:, None]
sf.write(f"{tmp}/2m.wav", y, sr)
subprocess.run(["bash", norm, f"{tmp}/2m.wav", f"{out}/til-i-hear-em-say-2m.wav"], check=True, stdout=subprocess.DEVNULL)
# The Short: from bar 20 of the 2:00 version (the first hook), 60 s, rising from 30% over its first bar.
m, _ = sf.read(f"{out}/til-i-hear-em-say-2m.wav")
s0 = bar(20)
seg = m[int(s0 * sr) : int(s0 * sr) + 60 * sr].copy()
ramp = np.clip(np.arange(len(seg)) / (BAR * sr), 0, 1) * 0.7 + 0.3
seg *= ramp[:, None]
k = int(2.5 * sr)
seg[-k:] *= np.linspace(1, 0, k)[:, None]
sf.write(f"{tmp}/short.wav", seg, sr)
subprocess.run(["bash", norm, f"{tmp}/short.wav", f"{out}/til-i-hear-em-say-short.wav"], check=True, stdout=subprocess.DEVNULL)
print(f"short from {s0:.3f} s")
