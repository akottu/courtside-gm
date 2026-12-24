"""Free Me (the Snake Draft videos): one 8-bar cut on bar lines, then sped up a hair.
usage (from the repo root): python3 video/music/recipes/free_me.py "NEFFEX - Free Me.mp3" <out dir> [A|B]
Makes free-me-2m.wav (120 s) and free-me-short.wav (60 s), both at -14 LUFS.
The original: 150.0 BPM, a beat every 0.39995 s, bar 0 at 0.048 s; verse 1 at bar 4 (its second half at 12),
the pre-hook at 20, the first hook at 28, the break at 44, verse 2 at 52, the second pre-hook at 60, the last
hook at 68, the end at 84. A cuts the second half of verse 1 (bars 12-20); B cuts verse 2 (bars 52-60).
The Short is its own edit: the first hook, then straight to the second pre-hook and the last hook."""
import subprocess, sys, tempfile, os
import numpy as np, soundfile as sf

src, out = sys.argv[1], sys.argv[2]
version = sys.argv[3] if len(sys.argv) > 3 else "A"
here = os.path.dirname(os.path.abspath(__file__))
norm = os.path.join(here, "..", "..", "tools", "normalize.sh")
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-ar", "44100", f"{tmp}/o.wav"], check=True)
y, sr = sf.read(f"{tmp}/o.wav")
BAR, B0 = 4 * 0.39995, 0.048
bar = lambda n: B0 + n * BAR
X = 0.012  # each join: a 12 ms equal-power crossfade just before the downbeat, so its attack stays whole


def join(parts):
    """Bar ranges [a, b) of the original, joined end to end."""
    n = int(X * sr)
    f = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    z = y[int((bar(parts[0][0]) - X) * sr) if parts[0][0] else 0 : int((bar(parts[0][1]) - X) * sr)]
    for a, b in parts[1:]:
        s = int((bar(a) - X) * sr)
        z = np.concatenate([z[:-n] if len(z) > n else z, z[-n:] * f[::-1] + y[s : s + n] * f, y[s + n : int((bar(b) - X) * sr)]])
    return z


def speed(z, seconds, name, fade, R=None):
    """Speed z up to `seconds` long (or by R, then cut to `seconds`), fade it, level it."""
    sf.write(f"{tmp}/{name}-cut.wav", z, sr)
    R = R or (len(z) / sr) / seconds
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", f"{tmp}/{name}-cut.wav", "-af",
                    f"rubberband=tempo={R}:pitchq=quality:transients=crisp", f"{tmp}/{name}.wav"], check=True)
    m, _ = sf.read(f"{tmp}/{name}.wav")
    m = m[: int(seconds * sr)].copy()
    m *= fade(len(m))[:, None]
    sf.write(f"{tmp}/{name}.wav", m, sr)
    subprocess.run(["bash", norm, f"{tmp}/{name}.wav", f"{out}/{name}.wav"], check=True, stdout=subprocess.DEVNULL)
    return R


cut = (12, 20) if version == "A" else (52, 60)
end_fade = lambda k: lambda n: np.r_[np.ones(n - int(k * sr)), np.linspace(1, 0, int(k * sr))]
R = speed(join([(0, cut[0]), (cut[1], 84)]), 120.0, "free-me-2m", end_fade(1.0))
# The Short: rising from 30% over its first bar, fading over the last 2.5 s.
def short_fade(n):
    ramp = np.clip(np.arange(n) / (BAR / R * sr), 0, 1) * 0.7 + 0.3
    return ramp * end_fade(2.5)(n)
speed(join([(28, 44), (60, 84)]), 60.0, "free-me-short", short_fade, R)
print(f"version {version}, speed x{R:.4f}")
