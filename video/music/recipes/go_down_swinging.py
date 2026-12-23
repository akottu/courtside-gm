"""Go Down Swinging, version B (the Deficit videos): one cut on bar lines, then sped up a little.
usage (from the repo root): python3 video/music/recipes/go_down_swinging.py "NEFFEX - Go Down Swinging.mp3" <out dir>
Makes go-down-swinging-2m.wav (119.5 s) and go-down-swinging-short.wav (60 s), both at -14 LUFS.
The original: 94.0 BPM, a beat every 0.6383 s, bar 0 at 1.3126 s; hook 1 at bar 7, verse 1 at 15, hook 2 at 23,
verse 2 at 31, the breakdown at 41, the final hook at 47, the outro at 63."""
import subprocess, sys, tempfile, os
import numpy as np, soundfile as sf

src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
norm = os.path.join(here, "..", "..", "tools", "normalize.sh")
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", f"{tmp}/o.wav"], check=True)
y, sr = sf.read(f"{tmp}/o.wav")
BAR, B0 = 4 * 0.6383, 1.3126
bar = lambda n: B0 + n * BAR
y = y[: int(174.9 * sr)]
# Cut verse 1 and hook 2 (bars 15-31): hook 1 runs into verse 2 the way it ran into verse 1. The join is a 12 ms
# equal-power crossfade just before the downbeat, so the downbeat's attack stays whole.
x = 0.012
A, B, n = int((bar(15) - x) * sr), int((bar(31) - x) * sr), int(x * sr)
f = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
y = np.concatenate([y[:A], y[A : A + n] * f[::-1] + y[B : B + n] * f, y[B + n :]])
sf.write(f"{tmp}/cut.wav", y, sr)
R = (len(y) / sr) / 119.5
fade = 119.5 - 2.5
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", f"{tmp}/cut.wav", "-af",
                f"rubberband=tempo={R}:pitchq=quality:transients=crisp,afade=t=out:st={fade}:d=2.5", f"{tmp}/2m.wav"], check=True)
subprocess.run(["bash", norm, f"{tmp}/2m.wav", f"{out}/go-down-swinging-2m.wav"], check=True, stdout=subprocess.DEVNULL)
# The Short: from bar 13 of the 2:00 version, 60 s, rising from 30% over its first bar.
m, _ = sf.read(f"{out}/go-down-swinging-2m.wav")
P2 = 0.6383 / R
s0 = B0 / R + 13 * 4 * P2
seg = m[int(s0 * sr) : int(s0 * sr) + 60 * sr].copy()
ramp = np.clip(np.arange(len(seg)) / (4 * P2 * sr), 0, 1) * 0.7 + 0.3
seg *= ramp[:, None]
k = int(2.5 * sr)
seg[-k:] *= np.linspace(1, 0, k)[:, None]
sf.write(f"{tmp}/short.wav", seg, sr)
subprocess.run(["bash", norm, f"{tmp}/short.wav", f"{out}/go-down-swinging-short.wav"], check=True, stdout=subprocess.DEVNULL)
print(f"speed x{R:.4f}, short from {s0:.2f} s")
